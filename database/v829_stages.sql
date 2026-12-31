-- BDSP activity, not a fourth structure. Separate register; never creates
-- a Reservio appointment, a pupil login, a dog, a payment or a pass deduction.
BEGIN;
CREATE TABLE public.stages_v829 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 space_id uuid NOT NULL REFERENCES public.spaces(id),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 160),
 start_at timestamptz NOT NULL,
 end_at timestamptz NOT NULL CHECK(end_at>start_at),
 location text NOT NULL CHECK(length(btrim(location)) BETWEEN 1 AND 300),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=3000),
 capacity integer NOT NULL CHECK(capacity BETWEEN 1 AND 80),
 token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,space_id)
);
CREATE TABLE public.stage_participants_v829 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 stage_id uuid NOT NULL,
 space_id uuid NOT NULL,
 client_id uuid REFERENCES public.clients(id),
 dog_id uuid REFERENCES public.dogs(id),
 firstname text NOT NULL CHECK(length(btrim(firstname)) BETWEEN 1 AND 100),
 lastname text NOT NULL CHECK(length(btrim(lastname)) BETWEEN 1 AND 100),
 email text NOT NULL CHECK(length(email)<=254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 dog_name text NOT NULL DEFAULT '' CHECK(length(dog_name)<=120),
 experience text NOT NULL DEFAULT '' CHECK(length(experience)<=1000),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','present','absent','refused')),
 consent_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 modified_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(stage_id,space_id) REFERENCES public.stages_v829(id,space_id),
 UNIQUE(stage_id,email,dog_name),
 UNIQUE(id,stage_id,space_id),
 CHECK(client_id IS NOT NULL OR consent_at IS NOT NULL),
 CHECK(dog_id IS NULL OR client_id IS NOT NULL)
);
CREATE UNIQUE INDEX stage_existing_dog_v829 ON public.stage_participants_v829(stage_id,client_id,dog_id) WHERE client_id IS NOT NULL AND dog_id IS NOT NULL;
CREATE INDEX stage_participant_owner_v829 ON public.stage_participants_v829(client_id,stage_id);
CREATE TABLE public.stage_documents_v829 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 participant_id uuid NOT NULL,
 stage_id uuid NOT NULL,
 space_id uuid NOT NULL,
 stage_title text NOT NULL,
 stage_start timestamptz NOT NULL,
 stage_end timestamptz NOT NULL,
 stage_location text NOT NULL,
 participant_name text NOT NULL,
 dog_name text NOT NULL,
 assessment text NOT NULL CHECK(length(btrim(assessment)) BETWEEN 1 AND 12000),
 certificate_caption text NOT NULL CHECK(length(certificate_caption)<=280),
 signed_by uuid NOT NULL REFERENCES auth.users(id),
 signed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 signature_png text NOT NULL CHECK(length(signature_png) BETWEEN 24 AND 1000000 AND signature_png ~ '^[A-Za-z0-9+/]+={0,2}$' AND substring(decode(signature_png,'base64') FROM 1 FOR 8)=decode('89504e470d0a1a0a','hex')),
 FOREIGN KEY(participant_id,stage_id,space_id) REFERENCES public.stage_participants_v829(id,stage_id,space_id)
);
CREATE INDEX stage_document_participant_v829 ON public.stage_documents_v829(participant_id,signed_at DESC);
ALTER TABLE public.stages_v829 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_participants_v829 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_documents_v829 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.stages_v829,public.stage_participants_v829,public.stage_documents_v829 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.stages_v829,public.stage_participants_v829,public.stage_documents_v829 TO authenticated;
GRANT INSERT(space_id,title,start_at,end_at,location,description,capacity,published) ON public.stages_v829 TO authenticated;
GRANT UPDATE(title,start_at,end_at,location,description,published) ON public.stages_v829 TO authenticated;

-- The helpers only return whether the caller is entitled to the specified
-- BDSP space / client. No other user's data is returned.
CREATE FUNCTION public.stage_admin_v829(p_space uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$ SELECT auth.uid()='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS(SELECT 1 FROM public.spaces s JOIN public.space_memberships m ON m.space_id=s.id WHERE s.id=p_space AND s.slug='bdsp' AND m.user_id=auth.uid() AND m.role='admin' AND m.active) $$;
CREATE FUNCTION public.stage_pupil_v829(p_space uuid,p_client uuid DEFAULT NULL) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$ SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.spaces s JOIN public.space_memberships m ON m.space_id=s.id JOIN public.clients c ON c.space_id=s.id AND c.user_id=m.user_id WHERE s.id=p_space AND s.slug='bdsp' AND m.user_id=auth.uid() AND m.role='client' AND m.active AND c.active AND c.archived_at IS NULL AND (p_client IS NULL OR c.id=p_client)) $$;
REVOKE ALL ON FUNCTION public.stage_admin_v829(uuid),public.stage_pupil_v829(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.stage_admin_v829(uuid),public.stage_pupil_v829(uuid,uuid) TO authenticated;
CREATE POLICY stage_admin_access_v829 ON public.stages_v829 FOR ALL TO authenticated USING(public.stage_admin_v829(space_id)) WITH CHECK(public.stage_admin_v829(space_id));
CREATE POLICY stage_pupil_read_v829 ON public.stages_v829 FOR SELECT TO authenticated USING(public.stage_pupil_v829(space_id,NULL) AND (published OR EXISTS(SELECT 1 FROM public.stage_participants_v829 p WHERE p.stage_id=stages_v829.id AND public.stage_pupil_v829(p.space_id,p.client_id) AND p.client_id IS NOT NULL)));
CREATE POLICY stage_entries_read_v829 ON public.stage_participants_v829 FOR SELECT TO authenticated USING(public.stage_admin_v829(space_id) OR (client_id IS NOT NULL AND public.stage_pupil_v829(space_id,client_id)));
CREATE POLICY stage_documents_read_v829 ON public.stage_documents_v829 FOR SELECT TO authenticated USING(public.stage_admin_v829(space_id) OR EXISTS(SELECT 1 FROM public.stage_participants_v829 p WHERE p.id=participant_id AND p.client_id IS NOT NULL AND public.stage_pupil_v829(p.space_id,p.client_id)));

-- Public link is a random per-stage token, deliberately returns only planned
-- public information. No registry, email, assessment, or signature is public.
CREATE FUNCTION public.stage_public_info_v829(p_token uuid) RETURNS TABLE(title text,start_at timestamptz,end_at timestamptz,location text,description text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$ SELECT s.title,s.start_at,s.end_at,s.location,s.description FROM public.stages_v829 s WHERE s.token=p_token AND s.published AND s.start_at>now() $$;
CREATE FUNCTION public.stage_external_signup_v829(p_token uuid,p_first text,p_last text,p_email text,p_dog text,p_experience text,p_consent boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE s public.stages_v829%ROWTYPE; v_mail text:=lower(btrim(p_email)); v_dog text:=btrim(coalesce(p_dog,''));
BEGIN
 IF p_consent IS DISTINCT FROM true OR p_first IS NULL OR p_last IS NULL OR v_mail IS NULL OR p_experience IS NULL THEN RAISE EXCEPTION 'Formulaire incomplet'; END IF;
 SELECT * INTO s FROM public.stages_v829 WHERE token=p_token AND published AND start_at>now() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Inscriptions fermées'; END IF;
 IF (SELECT count(*) FROM public.stage_participants_v829 WHERE stage_id=s.id AND status IN ('confirmed','present'))>=s.capacity THEN RAISE EXCEPTION 'Stage complet'; END IF;
 -- Limit submissions per stage and per address; no account existence disclosure.
 IF (SELECT count(*) FROM public.stage_participants_v829 WHERE stage_id=s.id)>=greatest(s.capacity*5,50) THEN RAISE EXCEPTION 'Demandes à traiter ; contacte BDSP'; END IF;
 IF (SELECT count(*) FROM public.stage_participants_v829 WHERE stage_id=s.id AND email=v_mail)>=4 THEN RETURN true; END IF;
 INSERT INTO public.stage_participants_v829(stage_id,space_id,firstname,lastname,email,dog_name,experience,consent_at)
 VALUES(s.id,s.space_id,btrim(p_first),btrim(p_last),v_mail,v_dog,btrim(p_experience),now())
 ON CONFLICT(stage_id,email,dog_name) DO NOTHING;
 RETURN true;
END $$;
CREATE FUNCTION public.stage_pupil_signup_v829(p_stage uuid,p_client uuid,p_dog uuid,p_experience text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE s public.stages_v829%ROWTYPE; c public.clients%ROWTYPE; dn text:='';
BEGIN
 SELECT * INTO s FROM public.stages_v829 WHERE id=p_stage AND published AND start_at>now() FOR UPDATE;
 IF NOT FOUND OR NOT public.stage_pupil_v829(s.space_id,p_client) THEN RAISE EXCEPTION 'Inscription indisponible'; END IF;
 SELECT * INTO STRICT c FROM public.clients WHERE id=p_client AND space_id=s.space_id AND user_id=auth.uid() AND active AND archived_at IS NULL;
 IF p_dog IS NOT NULL THEN SELECT name INTO STRICT dn FROM public.dogs WHERE id=p_dog AND client_id=c.id AND active; END IF;
 IF (SELECT count(*) FROM public.stage_participants_v829 WHERE stage_id=s.id AND status IN ('confirmed','present'))>=s.capacity THEN RAISE EXCEPTION 'Stage complet'; END IF;
 -- Do not overwrite or automatically claim an external unverified request.
 IF EXISTS(SELECT 1 FROM public.stage_participants_v829 p WHERE p.stage_id=s.id AND p.email=lower(btrim(c.email)) AND p.dog_name=dn AND p.client_id IS DISTINCT FROM c.id) THEN RAISE EXCEPTION 'Une demande existe déjà. Contacte BDSP pour la rattacher.'; END IF;
 INSERT INTO public.stage_participants_v829(stage_id,space_id,client_id,dog_id,firstname,lastname,email,dog_name,experience)
 VALUES(s.id,s.space_id,c.id,p_dog,c.firstname,c.lastname,lower(btrim(c.email)),dn,btrim(coalesce(p_experience,'')))
 ON CONFLICT DO NOTHING;
 RETURN true;
END $$;
CREATE FUNCTION public.stage_status_v829(p_entry uuid,p_status text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE s public.stages_v829%ROWTYPE; e public.stage_participants_v829%ROWTYPE;
BEGIN
 SELECT * INTO e FROM public.stage_participants_v829 WHERE id=p_entry;
 IF NOT FOUND OR NOT public.stage_admin_v829(e.space_id) THEN RAISE EXCEPTION 'Accès non autorisé'; END IF;
 SELECT * INTO STRICT s FROM public.stages_v829 WHERE id=e.stage_id FOR UPDATE;
 SELECT * INTO STRICT e FROM public.stage_participants_v829 WHERE id=p_entry FOR UPDATE;
 IF p_status='confirmed' AND e.status='pending' THEN
  IF (SELECT count(*) FROM public.stage_participants_v829 WHERE stage_id=s.id AND status IN ('confirmed','present'))>=s.capacity THEN RAISE EXCEPTION 'Stage complet'; END IF;
 ELSIF p_status='refused' AND e.status IN ('pending','confirmed') AND s.start_at>now() THEN NULL;
 ELSIF p_status IN ('present','absent') AND e.status='confirmed' AND s.start_at<=now() THEN NULL;
 ELSE RAISE EXCEPTION 'Transition non autorisée'; END IF;
 UPDATE public.stage_participants_v829 SET status=p_status,modified_at=clock_timestamp() WHERE id=e.id;
 RETURN true;
END $$;
CREATE FUNCTION public.stage_sign_v829(p_entry uuid,p_assessment text,p_caption text,p_signature uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE e public.stage_participants_v829%ROWTYPE; s public.stages_v829%ROWTYPE; sig text; v uuid;
BEGIN
 SELECT * INTO e FROM public.stage_participants_v829 WHERE id=p_entry FOR UPDATE;
 IF NOT FOUND OR NOT public.stage_admin_v829(e.space_id) OR e.status<>'present' THEN RAISE EXCEPTION 'Présence confirmée et accès administrateur requis'; END IF;
 SELECT * INTO STRICT s FROM public.stages_v829 WHERE id=e.stage_id;
 IF s.end_at>now() THEN RAISE EXCEPTION 'Le stage doit être terminé'; END IF;
 SELECT a.png_base64 INTO STRICT sig FROM public.report_signature_assets_v827 a WHERE a.id=p_signature AND a.space_id=s.space_id AND a.owner_user_id=auth.uid();
 INSERT INTO public.stage_documents_v829(participant_id,stage_id,space_id,stage_title,stage_start,stage_end,stage_location,participant_name,dog_name,assessment,certificate_caption,signed_by,signature_png)
 VALUES(e.id,s.id,s.space_id,s.title,s.start_at,s.end_at,s.location,e.firstname||' '||e.lastname,e.dog_name,btrim(p_assessment),btrim(coalesce(p_caption,'')),auth.uid(),sig) RETURNING id INTO v;
 RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.stage_public_info_v829(uuid),public.stage_external_signup_v829(uuid,text,text,text,text,text,boolean),public.stage_pupil_signup_v829(uuid,uuid,uuid,text),public.stage_status_v829(uuid,text),public.stage_sign_v829(uuid,text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.stage_public_info_v829(uuid),public.stage_external_signup_v829(uuid,text,text,text,text,text,boolean) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.stage_pupil_signup_v829(uuid,uuid,uuid,text),public.stage_status_v829(uuid,text),public.stage_sign_v829(uuid,text,text,uuid) TO authenticated;
COMMIT;
