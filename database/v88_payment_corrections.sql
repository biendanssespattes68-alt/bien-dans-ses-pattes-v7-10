-- V8.8: dated, editable receipts; immutable history of future edits.
-- No data backfill, deletion, or change to the existing payment/package trigger.
BEGIN;
CREATE TABLE public.payment_revisions_v88 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 space_id uuid NOT NULL,
 payment_id uuid NOT NULL,
 changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor_id uuid,
 action text NOT NULL CHECK(action IN ('created','corrected','cancelled','deleted')),
 reason text,
 before_values jsonb,
 after_values jsonb
);
CREATE INDEX payment_revisions_v88_lookup ON public.payment_revisions_v88(space_id,payment_id,changed_at,id);
ALTER TABLE public.payment_revisions_v88 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_revisions_v88 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.payment_revisions_v88 TO authenticated;
CREATE POLICY payment_revisions_v88_owner_read ON public.payment_revisions_v88 FOR SELECT TO authenticated
 USING (auth.uid()='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS (
  SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
  WHERE m.space_id=payment_revisions_v88.space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active AND s.slug='bdsp'
 ));

-- Trigger only: RLS blocks all client writes to revision records.
CREATE FUNCTION bdsp_v742_private.capture_payment_revision_v88()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
 v_space uuid;
 v_id uuid;
 v_before jsonb;
 v_after jsonb;
 v_action text;
BEGIN
 IF TG_OP='DELETE' THEN
  v_space:=OLD.space_id;v_id:=OLD.id;v_action:='deleted';
 ELSE
  v_space:=NEW.space_id;v_id:=NEW.id;
  v_action:=CASE WHEN TG_OP='INSERT' THEN 'created' WHEN NEW.status='cancelled' AND OLD.status<>'cancelled' THEN 'cancelled' ELSE 'corrected' END;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.spaces s WHERE s.id=v_space AND s.slug='bdsp') THEN RETURN NULL; END IF;
 IF TG_OP<>'INSERT' THEN
  v_before:=jsonb_build_object('client_id',OLD.client_id,'package_id',OLD.package_id,'amount',OLD.amount,'payment_date',OLD.payment_date,'payment_method',OLD.payment_method,'status',OLD.status,'reference',OLD.reference);
 END IF;
 IF TG_OP<>'DELETE' THEN
  v_after:=jsonb_build_object('client_id',NEW.client_id,'package_id',NEW.package_id,'amount',NEW.amount,'payment_date',NEW.payment_date,'payment_method',NEW.payment_method,'status',NEW.status,'reference',NEW.reference);
 END IF;
 IF TG_OP='UPDATE' AND v_before IS NOT DISTINCT FROM v_after THEN RETURN NULL; END IF;
 INSERT INTO public.payment_revisions_v88(space_id,payment_id,actor_id,action,reason,before_values,after_values)
 VALUES(v_space,v_id,auth.uid(),v_action,nullif(left(coalesce(current_setting('v88.payment_reason',true),''),500),''),v_before,v_after);
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION bdsp_v742_private.capture_payment_revision_v88() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER payment_revision_history_v88
 AFTER INSERT OR UPDATE OR DELETE ON public.payments FOR EACH ROW
 EXECUTE FUNCTION bdsp_v742_private.capture_payment_revision_v88();

CREATE FUNCTION public.save_payment_v88(
 p_space_id uuid,p_payment_id uuid,p_action text,p_client_id uuid,p_package_id uuid,
 p_amount numeric,p_payment_date date,p_payment_method text,p_status text,p_reference text,p_reason text,
 p_expected jsonb,p_expected_package jsonb,p_preserve_paid boolean
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE
 v_old public.payments%ROWTYPE;
 v_pack public.packages%ROWTYPE;
 v_ref text:=nullif(btrim(coalesce(p_reference,'')),'');
 v_reason text:=nullif(btrim(coalesce(p_reason,'')),'');
 v_received numeric;
 v_after numeric;
 v_new_status text;
 v_result jsonb;
BEGIN
 IF auth.uid() IS DISTINCT FROM 'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid OR NOT EXISTS(
  SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
  WHERE m.space_id=p_space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active AND s.slug='bdsp'
 ) THEN RAISE EXCEPTION 'Accès non autorisé' USING ERRCODE='42501'; END IF;
 IF p_action IS NULL OR p_action NOT IN ('create','correct','cancel') OR p_payment_id IS NULL OR p_client_id IS NULL THEN RAISE EXCEPTION 'Opération invalide'; END IF;
 -- Serializes all new UI writes for this structure, including independent payment rows.
 PERFORM pg_advisory_xact_lock(hashtextextended('payment-v88:'||p_space_id::text,0));
 IF NOT EXISTS(SELECT 1 FROM public.clients c WHERE c.id=p_client_id AND c.space_id=p_space_id) THEN RAISE EXCEPTION 'Dossier introuvable'; END IF;
 IF p_action='create' THEN
  IF EXISTS(SELECT 1 FROM public.payments p WHERE p.id=p_payment_id) THEN RAISE EXCEPTION 'Règlement déjà enregistré : actualise le journal'; END IF;
  IF p_status IS DISTINCT FROM 'received' THEN RAISE EXCEPTION 'Un nouveau règlement doit correspondre à un encaissement reçu'; END IF;
 ELSE
  SELECT * INTO v_old FROM public.payments p WHERE p.id=p_payment_id AND p.space_id=p_space_id FOR UPDATE;
  IF NOT FOUND OR v_old.client_id IS DISTINCT FROM p_client_id OR v_old.package_id IS DISTINCT FROM p_package_id THEN RAISE EXCEPTION 'Règlement introuvable ou identité modifiée'; END IF;
  IF v_old.status NOT IN ('received','pending') THEN RAISE EXCEPTION 'Un règlement annulé ou remboursé est conservé en lecture seule'; END IF;
  IF p_expected IS NULL OR p_expected <> jsonb_build_object('client_id',v_old.client_id,'package_id',v_old.package_id,'amount',v_old.amount,'payment_date',v_old.payment_date,'payment_method',v_old.payment_method,'status',v_old.status,'reference',v_old.reference) THEN
   RAISE EXCEPTION 'Règlement modifié ailleurs : actualise le journal' USING ERRCODE='40001';
  END IF;
  IF v_reason IS NULL THEN RAISE EXCEPTION 'Motif de correction obligatoire'; END IF;
 END IF;
 IF length(coalesce(v_reason,''))>450 OR length(coalesce(v_ref,''))>150 THEN RAISE EXCEPTION 'Référence ou motif trop long'; END IF;
 IF p_action='cancel' THEN
  -- Cancel the original bookkeeping entry without changing its original details.
  p_amount:=v_old.amount;p_payment_date:=v_old.payment_date;p_payment_method:=v_old.payment_method;v_ref:=v_old.reference;v_new_status:='cancelled';
 ELSE
  IF p_amount IS NULL OR p_amount<=0 OR p_amount>99999999.99 OR p_amount<>round(p_amount,2)
     OR p_payment_date IS NULL OR p_payment_date>(now() AT TIME ZONE 'Europe/Paris')::date
     OR p_payment_method IS NULL OR p_payment_method NOT IN ('cash','cheque','transfer','card','online','other')
     OR p_status IS NULL OR p_status NOT IN ('received','pending') THEN RAISE EXCEPTION 'Montant, date, mode ou état invalide'; END IF;
  v_new_status:=p_status;
  IF EXISTS(SELECT 1 FROM public.payments p WHERE p.space_id=p_space_id AND p.id<>p_payment_id AND p.status<>'cancelled' AND (
   (v_ref IS NOT NULL AND lower(btrim(p.reference))=lower(v_ref))
   OR (v_new_status='received' AND p.status='received' AND p.client_id=p_client_id AND p.package_id IS NOT DISTINCT FROM p_package_id
    AND p.payment_date=p_payment_date AND p.payment_method=p_payment_method AND p.amount=p_amount
    AND (v_ref IS NULL OR nullif(btrim(p.reference),'') IS NULL OR lower(btrim(p.reference))=lower(v_ref)))
  )) THEN RAISE EXCEPTION 'Règlement similaire ou référence déjà enregistrée : vérifie le journal'; END IF;
 END IF;
 IF p_package_id IS NOT NULL THEN
  SELECT * INTO v_pack FROM public.packages p WHERE p.id=p_package_id AND p.space_id=p_space_id AND p.client_id=p_client_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Le forfait ne correspond pas au dossier'; END IF;
  SELECT coalesce(sum(p.amount) FILTER(WHERE p.status='received'),0) INTO v_received FROM public.payments p WHERE p.space_id=p_space_id AND p.package_id=p_package_id;
  IF p_expected_package IS NULL OR p_expected_package <> jsonb_build_object('paid',v_pack.paid,'price',v_pack.purchase_price,'received',v_received) THEN
   RAISE EXCEPTION 'État du forfait modifié ailleurs : actualise le journal' USING ERRCODE='40001';
  END IF;
  v_after:=v_received-CASE WHEN p_action<>'create' AND v_old.status='received' THEN v_old.amount ELSE 0 END+CASE WHEN v_new_status='received' THEN p_amount ELSE 0 END;
  -- A marked-paid historical package may have incomplete ledger history.
  -- Maintain that existing marker only on explicit request; never grant a new paid marker.
  IF coalesce(p_preserve_paid,false) AND (v_pack.paid IS DISTINCT FROM true OR v_after>=v_pack.purchase_price) THEN
   RAISE EXCEPTION 'La conservation du statut historique ne s’applique plus : actualise le journal';
  END IF;
 ELSE
  IF coalesce(p_preserve_paid,false) THEN RAISE EXCEPTION 'Aucun forfait à conserver'; END IF;
 END IF;
 PERFORM set_config('v88.payment_reason',coalesce(v_reason,'')||CASE WHEN coalesce(p_preserve_paid,false) THEN ' [Marque réglé historique conservée]' ELSE '' END,true);
 IF p_action='create' THEN
  INSERT INTO public.payments(id,space_id,client_id,package_id,amount,payment_date,payment_method,status,reference,recorded_by)
  VALUES(p_payment_id,p_space_id,p_client_id,p_package_id,p_amount,p_payment_date,p_payment_method,v_new_status,v_ref,auth.uid());
 ELSE
  UPDATE public.payments p SET amount=p_amount,payment_date=p_payment_date,payment_method=p_payment_method,status=v_new_status,reference=v_ref
  WHERE p.id=p_payment_id AND p.space_id=p_space_id;
 END IF;
 IF p_package_id IS NOT NULL AND coalesce(p_preserve_paid,false) THEN
  UPDATE public.packages SET paid=true WHERE id=p_package_id AND space_id=p_space_id AND client_id=p_client_id AND paid IS DISTINCT FROM true;
 END IF;
 SELECT jsonb_build_object('id',p.id,'space_id',p.space_id,'client_id',p.client_id,'package_id',p.package_id,'status',p.status,'amount',p.amount,'payment_date',p.payment_date,'payment_method',p.payment_method) INTO v_result
 FROM public.payments p WHERE p.id=p_payment_id AND p.space_id=p_space_id;
 PERFORM set_config('v88.payment_reason','',true);
 RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.save_payment_v88(uuid,uuid,text,uuid,uuid,numeric,date,text,text,text,text,jsonb,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_payment_v88(uuid,uuid,text,uuid,uuid,numeric,date,text,text,text,text,jsonb,jsonb,boolean) TO authenticated;
COMMIT;
