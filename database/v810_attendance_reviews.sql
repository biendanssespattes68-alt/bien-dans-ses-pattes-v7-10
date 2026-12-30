-- V8.10: explicit non-package attendance decisions for BDSP.
-- A classification is not a payment and does not consume any session or gift.
BEGIN;
CREATE TABLE public.attendance_reviews_v810 (
 id uuid PRIMARY KEY REFERENCES public.session_participants(id) ON DELETE CASCADE,
 space_id uuid NOT NULL,
 session_id uuid NOT NULL,
 client_id uuid NOT NULL,
 dog_id uuid NOT NULL,
 disposition text CHECK(disposition IN ('unit','invitation','other')),
 note text,
 revision uuid NOT NULL DEFAULT gen_random_uuid(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor_id uuid,
 history jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(history)='array')
);
CREATE INDEX attendance_reviews_v810_space_session ON public.attendance_reviews_v810(space_id,session_id);
ALTER TABLE public.attendance_reviews_v810 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_reviews_v810 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.attendance_reviews_v810 TO authenticated;
CREATE POLICY attendance_reviews_v810_owner_read ON public.attendance_reviews_v810 FOR SELECT TO authenticated
 USING(auth.uid()='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS(
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=attendance_reviews_v810.space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active AND s.slug='bdsp'));

-- The private routine is called by an invoker wrapper. It performs its own owner,
-- scope, identity and concurrency checks before any privileged write.
CREATE FUNCTION bdsp_v742_private.save_attendance_review_v810(
 p_participant_id uuid,p_action text,p_disposition text,p_note text,
 p_expected_status text,p_expected_dog_id uuid,p_expected_start_at timestamptz,p_expected_revision uuid
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
 v_p public.session_participants%ROWTYPE;
 v_s public.sessions%ROWTYPE;
 v_review public.attendance_reviews_v810%ROWTYPE;
 v_note text:=nullif(btrim(coalesce(p_note,'')),'');
 v_at timestamptz:=clock_timestamp();
 v_revision uuid:=gen_random_uuid();
 v_event jsonb;
 v_result jsonb;
BEGIN
 IF auth.uid() IS DISTINCT FROM 'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid THEN
  RAISE EXCEPTION 'Accès non autorisé' USING ERRCODE='42501';
 END IF;
 IF p_action IS NULL OR p_action NOT IN ('classify','reopen') OR p_participant_id IS NULL THEN RAISE EXCEPTION 'Action invalide'; END IF;
 SELECT * INTO v_p FROM public.session_participants WHERE id=p_participant_id FOR UPDATE NOWAIT;
 IF NOT FOUND OR NOT EXISTS(
  SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
  WHERE m.user_id=auth.uid() AND m.space_id=v_p.space_id AND m.role='admin' AND m.active AND s.slug='bdsp'
 ) THEN RAISE EXCEPTION 'Participation introuvable ou accès non autorisé' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_s FROM public.sessions WHERE id=v_p.session_id AND space_id=v_p.space_id FOR SHARE NOWAIT;
 IF NOT FOUND OR v_s.activity IS DISTINCT FROM 'mantrailing' OR v_s.status<>'planned' OR v_s.start_at>now() THEN
  RAISE EXCEPTION 'Séance non éligible'; END IF;
 IF v_p.status IS DISTINCT FROM p_expected_status OR v_p.dog_id IS DISTINCT FROM p_expected_dog_id OR v_s.start_at IS DISTINCT FROM p_expected_start_at THEN
  RAISE EXCEPTION 'Participation modifiée : actualise la séance' USING ERRCODE='40001'; END IF;
 SELECT * INTO v_review FROM public.attendance_reviews_v810 WHERE id=v_p.id FOR UPDATE;
 IF v_review.revision IS DISTINCT FROM p_expected_revision THEN
  RAISE EXCEPTION 'Classement modifié : actualise la séance' USING ERRCODE='40001'; END IF;
 IF length(coalesce(v_note,''))>450 THEN RAISE EXCEPTION 'Note trop longue'; END IF;
 IF p_action='reopen' THEN
  IF v_review.disposition IS NULL OR v_note IS NULL THEN RAISE EXCEPTION 'Classement actif et motif de réouverture nécessaires'; END IF;
  p_disposition:=NULL;
 ELSE
  IF p_disposition IS NULL OR p_disposition NOT IN ('unit','invitation','other') THEN RAISE EXCEPTION 'Choisis le type de participation'; END IF;
  IF v_p.status NOT IN ('pending','confirmed','present') OR v_p.session_deducted OR v_p.gift_voucher_id IS NOT NULL
     OR (v_p.status='present' AND v_p.package_id IS NOT NULL) THEN RAISE EXCEPTION 'Participation non éligible ou déjà couverte'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.clients c JOIN public.dogs d ON d.client_id=c.id
   WHERE c.id=v_p.client_id AND c.space_id=v_p.space_id AND c.active AND c.archived_at IS NULL
   AND d.id=v_p.dog_id AND d.active) THEN RAISE EXCEPTION 'Binôme non valide'; END IF;
  IF v_p.status<>'present' OR v_p.package_id IS NOT NULL THEN
   UPDATE public.session_participants SET status='present',package_id=NULL WHERE id=v_p.id AND space_id=v_p.space_id;
  END IF;
 END IF;
 v_event:=jsonb_build_object('at',v_at,'actor',auth.uid(),'action',p_action,'before',v_review.disposition,'after',p_disposition,'note',v_note);
 INSERT INTO public.attendance_reviews_v810(id,space_id,session_id,client_id,dog_id,disposition,note,revision,updated_at,actor_id,history)
 VALUES(v_p.id,v_p.space_id,v_p.session_id,v_p.client_id,v_p.dog_id,p_disposition,v_note,v_revision,v_at,auth.uid(),jsonb_build_array(v_event))
 ON CONFLICT(id) DO UPDATE SET space_id=EXCLUDED.space_id,session_id=EXCLUDED.session_id,client_id=EXCLUDED.client_id,dog_id=EXCLUDED.dog_id,
 disposition=EXCLUDED.disposition,note=EXCLUDED.note,revision=EXCLUDED.revision,updated_at=EXCLUDED.updated_at,actor_id=EXCLUDED.actor_id,
 history=public.attendance_reviews_v810.history||EXCLUDED.history;
 SELECT jsonb_build_object('id',id,'space_id',space_id,'disposition',disposition,'revision',revision) INTO v_result
 FROM public.attendance_reviews_v810 WHERE id=v_p.id;
 RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION bdsp_v742_private.save_attendance_review_v810(uuid,text,text,text,text,uuid,timestamptz,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION bdsp_v742_private.save_attendance_review_v810(uuid,text,text,text,text,uuid,timestamptz,uuid) TO authenticated;
CREATE FUNCTION public.save_attendance_review_v810(
 p_participant_id uuid,p_action text,p_disposition text,p_note text,
 p_expected_status text,p_expected_dog_id uuid,p_expected_start_at timestamptz,p_expected_revision uuid
) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$
 SELECT bdsp_v742_private.save_attendance_review_v810(p_participant_id,p_action,p_disposition,p_note,p_expected_status,p_expected_dog_id,p_expected_start_at,p_expected_revision);
$$;
REVOKE ALL ON FUNCTION public.save_attendance_review_v810(uuid,text,text,text,text,uuid,timestamptz,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_attendance_review_v810(uuid,text,text,text,text,uuid,timestamptz,uuid) TO authenticated;

-- An explicitly classified attendance cannot be charged unless reopened.
-- On a status or identity change, retire the classification and retain the history.
CREATE FUNCTION bdsp_v742_private.guard_attendance_review_v810()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.attendance_reviews_v810 a WHERE a.id=OLD.id AND a.disposition IS NOT NULL) THEN RETURN NEW; END IF;
 IF NEW.status='present' AND (NEW.package_id IS NOT NULL OR NEW.gift_voucher_id IS NOT NULL) THEN
  RAISE EXCEPTION 'Participation classée hors forfait : réouvre le classement avant tout décompte';
 END IF;
 IF NEW.status IS DISTINCT FROM OLD.status OR NEW.client_id IS DISTINCT FROM OLD.client_id OR NEW.dog_id IS DISTINCT FROM OLD.dog_id
    OR NEW.session_id IS DISTINCT FROM OLD.session_id OR NEW.space_id IS DISTINCT FROM OLD.space_id THEN
  UPDATE public.attendance_reviews_v810 a SET disposition=NULL,note=NULL,revision=gen_random_uuid(),updated_at=clock_timestamp(),actor_id=auth.uid(),
  history=history||jsonb_build_array(jsonb_build_object('at',clock_timestamp(),'actor',auth.uid(),'action','invalidated','before',a.disposition,'after',NULL,'note','Participation modifiée'))
  WHERE id=OLD.id AND disposition IS NOT NULL;
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION bdsp_v742_private.guard_attendance_review_v810() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER aa_guard_attendance_review_v810 BEFORE UPDATE ON public.session_participants FOR EACH ROW EXECUTE FUNCTION bdsp_v742_private.guard_attendance_review_v810();

-- A future/cancelled/rescheduled session cannot retain an obsolete closure.
CREATE FUNCTION bdsp_v742_private.invalidate_session_review_v810()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
 IF NEW.start_at IS DISTINCT FROM OLD.start_at OR NEW.status IS DISTINCT FROM OLD.status OR NEW.activity IS DISTINCT FROM OLD.activity THEN
  UPDATE public.attendance_reviews_v810 a SET disposition=NULL,note=NULL,revision=gen_random_uuid(),updated_at=clock_timestamp(),actor_id=auth.uid(),
  history=history||jsonb_build_array(jsonb_build_object('at',clock_timestamp(),'actor',auth.uid(),'action','invalidated','before',a.disposition,'after',NULL,'note','Séance modifiée'))
  WHERE space_id=OLD.space_id AND session_id=OLD.id AND disposition IS NOT NULL;
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION bdsp_v742_private.invalidate_session_review_v810() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER attendance_review_session_changed_v810 AFTER UPDATE OF start_at,status,activity ON public.sessions FOR EACH ROW EXECUTE FUNCTION bdsp_v742_private.invalidate_session_review_v810();
COMMIT;
