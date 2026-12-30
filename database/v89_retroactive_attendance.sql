-- V8.9: use the date of the actual BDSP mantrailing session, not the
-- date on which the administrator catches up the attendance journal.
BEGIN;
CREATE OR REPLACE FUNCTION public.manage_package_deduction()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $$
DECLARE
 v_session_day date;
 v_bdsp_mantrailing boolean:=false;
 v_session public.sessions%ROWTYPE;
BEGIN
 IF TG_OP='UPDATE' AND OLD.session_deducted THEN
  IF NEW.package_id IS DISTINCT FROM OLD.package_id OR NEW.status<>'present' THEN
   UPDATE public.packages SET used_sessions=used_sessions-1
   WHERE id=OLD.package_id AND used_sessions>0;
   IF NOT FOUND THEN RAISE EXCEPTION 'Restitution impossible'; END IF;
   NEW.session_deducted:=false;
  ELSE
   NEW.session_deducted:=true;RETURN NEW;
  END IF;
 END IF;
 NEW.session_deducted:=false;
 IF NEW.status='present' AND NEW.package_id IS NOT NULL THEN
  v_session_day:=current_date;
  SELECT se.* INTO v_session
  FROM public.sessions se JOIN public.spaces sp ON sp.id=se.space_id
  WHERE se.id=NEW.session_id AND se.space_id=NEW.space_id AND sp.slug='bdsp' AND se.activity='mantrailing';
  IF FOUND THEN
   v_bdsp_mantrailing:=true;
   IF v_session.status<>'planned' OR v_session.start_at>now() THEN
    RAISE EXCEPTION 'Séance non éligible au décompte';
   END IF;
   v_session_day:=(v_session.start_at AT TIME ZONE 'Europe/Paris')::date;
  END IF;
  UPDATE public.packages p SET used_sessions=p.used_sessions+1
  WHERE p.id=NEW.package_id AND p.client_id=NEW.client_id AND p.space_id=NEW.space_id
    AND p.active AND p.used_sessions<p.total_sessions
    AND EXISTS(SELECT 1 FROM public.clients c WHERE c.id=NEW.client_id AND c.space_id=NEW.space_id AND c.active)
    AND (NOT v_bdsp_mantrailing OR p.purchase_date<=v_session_day)
    AND (p.expiry_date IS NULL OR p.expiry_date>=v_session_day);
  IF NOT FOUND THEN RAISE EXCEPTION 'Forfait indisponible, épuisé ou non valide à la date de la séance'; END IF;
  NEW.session_deducted:=true;
 END IF;
 RETURN NEW;
END;
$$;

-- An explicitly confirmed regularization of a single participation.
-- The old automatic deduction/history triggers remain authoritative.
CREATE FUNCTION public.regularize_bdsp_mantrailing_v89(
 p_participant_id uuid,p_package_id uuid,p_expected_status text,
 p_expected_dog_id uuid,p_expected_start_at timestamptz,p_expected_remaining integer
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE
 v_part public.session_participants%ROWTYPE;
 v_session public.sessions%ROWTYPE;
 v_pack public.packages%ROWTYPE;
 v_day date;
BEGIN
 IF auth.uid() IS DISTINCT FROM 'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid THEN
  RAISE EXCEPTION 'Accès non autorisé' USING ERRCODE='42501';
 END IF;
 SELECT * INTO v_part FROM public.session_participants WHERE id=p_participant_id FOR UPDATE NOWAIT;
 IF NOT FOUND OR NOT EXISTS(
  SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
  WHERE m.user_id=auth.uid() AND m.space_id=v_part.space_id AND m.role='admin' AND m.active AND s.slug='bdsp'
 ) THEN RAISE EXCEPTION 'Participation introuvable ou accès non autorisé' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_session FROM public.sessions WHERE id=v_part.session_id AND space_id=v_part.space_id FOR SHARE NOWAIT;
 IF NOT FOUND OR v_session.status<>'planned' OR v_session.activity IS DISTINCT FROM 'mantrailing'
    OR v_session.start_at>now() THEN RAISE EXCEPTION 'Séance non éligible au décompte'; END IF;
 IF v_session.start_at IS DISTINCT FROM p_expected_start_at OR v_part.dog_id IS DISTINCT FROM p_expected_dog_id
    OR v_part.status IS DISTINCT FROM p_expected_status THEN
  RAISE EXCEPTION 'Participation modifiée : actualise la séance' USING ERRCODE='40001';
 END IF;
 IF v_part.session_deducted OR v_part.gift_voucher_id IS NOT NULL
    OR v_part.status NOT IN ('pending','confirmed','present')
    OR (v_part.status='present' AND v_part.package_id IS NOT NULL) THEN
  RAISE EXCEPTION 'Cette participation est déjà traitée ou non éligible';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clients c JOIN public.dogs d ON d.client_id=c.id
   WHERE c.id=v_part.client_id AND c.space_id=v_part.space_id AND c.active AND c.archived_at IS NULL
   AND d.id=v_part.dog_id AND d.active) THEN RAISE EXCEPTION 'Binôme non valide'; END IF;
 SELECT p.* INTO v_pack FROM public.packages p JOIN public.services sv ON sv.id=p.service_id AND sv.space_id=p.space_id
  WHERE p.id=p_package_id AND p.space_id=v_part.space_id AND p.client_id=v_part.client_id
  AND p.active AND sv.active AND sv.id IN (
   '03e1c125-32d8-47f7-beb1-2949bd5defd5','c256beb6-f2be-472e-9bb0-554212a22ce2','b7f675a9-9f72-4558-8c1c-1ff3b9095aba')
  FOR UPDATE OF p NOWAIT;
 IF NOT FOUND THEN RAISE EXCEPTION 'Forfait incompatible ou indisponible'; END IF;
 v_day:=(v_session.start_at AT TIME ZONE 'Europe/Paris')::date;
 IF v_pack.purchase_date>v_day OR (v_pack.expiry_date IS NOT NULL AND v_pack.expiry_date<v_day)
    OR v_pack.used_sessions>=v_pack.total_sessions THEN RAISE EXCEPTION 'Forfait non valide à la date de la séance ou solde épuisé'; END IF;
 IF v_pack.remaining_sessions IS DISTINCT FROM p_expected_remaining THEN
  RAISE EXCEPTION 'Solde modifié : actualise la séance' USING ERRCODE='40001';
 END IF;
 UPDATE public.session_participants SET status='present',package_id=p_package_id,gift_voucher_id=NULL
 WHERE id=v_part.id AND space_id=v_part.space_id;
 IF NOT EXISTS(SELECT 1 FROM public.session_participants WHERE id=v_part.id AND space_id=v_part.space_id
   AND status='present' AND package_id=p_package_id AND session_deducted) THEN RAISE EXCEPTION 'Décompte non confirmé'; END IF;
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.regularize_bdsp_mantrailing_v89(uuid,uuid,text,uuid,timestamptz,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.regularize_bdsp_mantrailing_v89(uuid,uuid,text,uuid,timestamptz,integer) TO authenticated;
COMMIT;
