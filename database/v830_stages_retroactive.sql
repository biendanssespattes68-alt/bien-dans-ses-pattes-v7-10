-- Historical attendance and independent participation certificates.
-- No bookings, accounts, passes or payments are created or modified.
BEGIN;
ALTER TABLE public.stage_participants_v829
 ADD COLUMN participant_source text NOT NULL DEFAULT 'registration',
 ADD COLUMN recorded_by uuid REFERENCES auth.users(id),
 ALTER COLUMN email DROP NOT NULL,
 DROP CONSTRAINT stage_participants_v829_check,
 ADD CONSTRAINT stage_participant_source_v830 CHECK (
  (participant_source='registration' AND email IS NOT NULL AND (client_id IS NOT NULL OR consent_at IS NOT NULL))
  OR (participant_source='manual_pupil' AND client_id IS NOT NULL)
  OR (participant_source='manual_self' AND client_id IS NULL AND dog_id IS NULL)
  OR (participant_source='manual_external' AND client_id IS NULL AND consent_at IS NOT NULL)
 );
CREATE UNIQUE INDEX stage_self_once_v830 ON public.stage_participants_v829(stage_id) WHERE participant_source='manual_self';
ALTER TABLE public.stage_documents_v829
 ADD COLUMN document_kind text NOT NULL DEFAULT 'bilan_certificat',
 DROP CONSTRAINT stage_documents_v829_assessment_check,
 ADD CONSTRAINT stage_document_kind_v830 CHECK (
  (document_kind='bilan_certificat' AND length(btrim(assessment)) BETWEEN 1 AND 12000)
  OR (document_kind='certificat' AND assessment='')
 );

CREATE FUNCTION public.stage_manual_add_v830(p_stage uuid,p_source text,p_client uuid,p_dog uuid,p_first text,p_last text,p_email text,p_dog_name text,p_consent boolean,p_present boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE s public.stages_v829%ROWTYPE; c public.clients%ROWTYPE; fn text; ln text; mail text; dn text:=''; v uuid; consent_time timestamptz;
BEGIN
 SELECT * INTO s FROM public.stages_v829 WHERE id=p_stage FOR UPDATE;
 IF NOT FOUND OR NOT public.stage_admin_v829(s.space_id) THEN RAISE EXCEPTION 'Accès non autorisé'; END IF;
 IF s.end_at>now() OR p_present IS DISTINCT FROM true THEN RAISE EXCEPTION 'Stage terminé et présence réelle confirmée requis'; END IF;
 IF p_source='manual_pupil' THEN
  SELECT * INTO STRICT c FROM public.clients WHERE id=p_client AND space_id=s.space_id AND active AND archived_at IS NULL;
  fn:=c.firstname; ln:=c.lastname; mail:=nullif(lower(btrim(c.email)),'');
  IF p_dog IS NOT NULL THEN SELECT name INTO STRICT dn FROM public.dogs WHERE id=p_dog AND client_id=c.id AND active; END IF;
  IF EXISTS(SELECT 1 FROM public.stage_participants_v829 p WHERE p.stage_id=s.id AND p.client_id=c.id AND (p.dog_id IS NULL OR p_dog IS NULL OR p.dog_id=p_dog)) THEN RAISE EXCEPTION 'Ce participant existe déjà'; END IF;
 ELSIF p_source='manual_self' THEN
  IF p_client IS NOT NULL OR p_dog IS NOT NULL THEN RAISE EXCEPTION 'Identité non valide'; END IF;
  fn:='Stéphane'; ln:='Jeannerey';
  SELECT lower(btrim(u.email)) INTO mail FROM auth.users u WHERE u.id=auth.uid();
  dn:=btrim(coalesce(p_dog_name,''));
  IF EXISTS(SELECT 1 FROM public.stage_participants_v829 p WHERE p.stage_id=s.id AND p.participant_source='manual_self') THEN RAISE EXCEPTION 'Ce participant existe déjà'; END IF;
 ELSIF p_source='manual_external' THEN
  IF p_client IS NOT NULL OR p_dog IS NOT NULL OR p_consent IS DISTINCT FROM true THEN RAISE EXCEPTION 'Accord du participant extérieur requis'; END IF;
  fn:=btrim(p_first); ln:=btrim(p_last); mail:=nullif(lower(btrim(p_email)),''); dn:=btrim(coalesce(p_dog_name,''));
  consent_time:=clock_timestamp(); -- time of administrative confirmation, not original consent
  IF EXISTS(SELECT 1 FROM public.stage_participants_v829 p WHERE p.stage_id=s.id AND ((mail IS NOT NULL AND p.email=mail) OR (lower(p.firstname)=lower(fn) AND lower(p.lastname)=lower(ln)))) THEN RAISE EXCEPTION 'Ce participant existe déjà'; END IF;
 ELSE RAISE EXCEPTION 'Type de participant non valide';
 END IF;
 IF (SELECT count(*) FROM public.stage_participants_v829 WHERE stage_id=s.id AND status IN ('confirmed','present'))>=s.capacity THEN RAISE EXCEPTION 'Stage complet'; END IF;
 INSERT INTO public.stage_participants_v829(stage_id,space_id,client_id,dog_id,firstname,lastname,email,dog_name,status,consent_at,participant_source,recorded_by)
 VALUES(s.id,s.space_id,p_client,p_dog,fn,ln,mail,dn,'present',consent_time,p_source,auth.uid()) RETURNING id INTO v;
 RETURN v;
END $$;

-- Existing pupil's optional dog can be recorded before the first signature.
CREATE FUNCTION public.stage_manual_dog_v830(p_entry uuid,p_dog uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE e public.stage_participants_v829%ROWTYPE; dn text:='';
BEGIN
 SELECT * INTO e FROM public.stage_participants_v829 WHERE id=p_entry FOR UPDATE;
 IF NOT FOUND OR NOT public.stage_admin_v829(e.space_id) OR e.participant_source<>'manual_pupil' THEN RAISE EXCEPTION 'Accès non autorisé'; END IF;
 IF EXISTS(SELECT 1 FROM public.stage_documents_v829 WHERE participant_id=e.id) THEN RAISE EXCEPTION 'Document déjà signé'; END IF;
 IF p_dog IS NOT NULL THEN SELECT name INTO STRICT dn FROM public.dogs WHERE id=p_dog AND client_id=e.client_id AND active; END IF;
 UPDATE public.stage_participants_v829 SET dog_id=p_dog,dog_name=dn,modified_at=clock_timestamp() WHERE id=e.id;
 RETURN true;
END $$;

CREATE FUNCTION public.stage_certificate_sign_v830(p_entry uuid,p_caption text,p_signature uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE e public.stage_participants_v829%ROWTYPE; s public.stages_v829%ROWTYPE; sig text; v uuid;
BEGIN
 SELECT * INTO e FROM public.stage_participants_v829 WHERE id=p_entry FOR UPDATE;
 IF NOT FOUND OR NOT public.stage_admin_v829(e.space_id) OR e.status<>'present' THEN RAISE EXCEPTION 'Présence confirmée et accès administrateur requis'; END IF;
 SELECT * INTO STRICT s FROM public.stages_v829 WHERE id=e.stage_id;
 IF s.end_at>now() THEN RAISE EXCEPTION 'Le stage doit être terminé'; END IF;
 SELECT a.png_base64 INTO STRICT sig FROM public.report_signature_assets_v827 a WHERE a.id=p_signature AND a.space_id=s.space_id AND a.owner_user_id=auth.uid();
 INSERT INTO public.stage_documents_v829(participant_id,stage_id,space_id,stage_title,stage_start,stage_end,stage_location,participant_name,dog_name,assessment,certificate_caption,signed_by,signature_png,document_kind)
 VALUES(e.id,s.id,s.space_id,s.title,s.start_at,s.end_at,s.location,e.firstname||' '||e.lastname,e.dog_name,'',btrim(coalesce(p_caption,'')),auth.uid(),sig,'certificat') RETURNING id INTO v;
 RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.stage_manual_add_v830(uuid,text,uuid,uuid,text,text,text,text,boolean,boolean),public.stage_manual_dog_v830(uuid,uuid),public.stage_certificate_sign_v830(uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.stage_manual_add_v830(uuid,text,uuid,uuid,text,text,text,text,boolean,boolean),public.stage_manual_dog_v830(uuid,uuid),public.stage_certificate_sign_v830(uuid,text,uuid) TO authenticated;
COMMIT;
