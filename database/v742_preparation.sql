-- V7.42 | PROPOSITION À TESTER SUR UNE BASE DE RECETTE AVANT PRODUCTION.
-- Ne pas exécuter contre la base active sans validation. Aucun fichier client dans Git.
BEGIN;
SET LOCAL lock_timeout='5s';
-- Synchroniser l'instantané initial avec les décomptes existants.
LOCK TABLE public.session_participants,public.packages IN SHARE ROW EXCLUSIVE MODE;
CREATE SCHEMA bdsp_v742_private;
REVOKE ALL ON SCHEMA bdsp_v742_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA bdsp_v742_private TO authenticated;

CREATE TABLE bdsp_v742_private.package_movement (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  package_id uuid NOT NULL, space_id uuid NOT NULL, client_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('baseline','created','balance','state','deduction','restoration')),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  transaction_id bigint NOT NULL DEFAULT txid_current(),
  actor_user_id uuid,
  before_total integer, after_total integer NOT NULL,
  before_used integer, after_used integer NOT NULL,
  before_remaining integer, after_remaining integer NOT NULL,
  before_expiry date, after_expiry date,
  before_active boolean, after_active boolean,
  participant_id uuid, session_start timestamptz, session_title text
);
ALTER TABLE bdsp_v742_private.package_movement ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bdsp_v742_private.package_movement FROM PUBLIC, anon, authenticated;
CREATE INDEX ON bdsp_v742_private.package_movement (package_id, space_id, client_id, id DESC);
CREATE INDEX ON bdsp_v742_private.package_movement (participant_id) WHERE participant_id IS NOT NULL;

-- Instantané initial, pas une reconstitution des heures historiques.
INSERT INTO bdsp_v742_private.package_movement
(package_id,space_id,client_id,action,after_total,after_used,after_remaining,after_expiry,after_active)
SELECT p.id,p.space_id,p.client_id,'baseline',p.total_sessions,p.used_sessions,p.remaining_sessions,p.expiry_date,p.active
FROM public.packages p JOIN public.spaces s ON s.id=p.space_id WHERE s.slug='bdsp';

CREATE FUNCTION bdsp_v742_private.capture_package_movement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_action text;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.spaces s WHERE s.id=NEW.space_id AND s.slug='bdsp') THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN
   INSERT INTO bdsp_v742_private.package_movement
    (package_id,space_id,client_id,action,actor_user_id,after_total,after_used,after_remaining,after_expiry,after_active)
   VALUES (NEW.id,NEW.space_id,NEW.client_id,'created',auth.uid(),NEW.total_sessions,NEW.used_sessions,NEW.remaining_sessions,NEW.expiry_date,NEW.active);
 ELSE
   IF ROW(OLD.total_sessions,OLD.used_sessions,OLD.remaining_sessions,OLD.expiry_date,OLD.active)
      IS NOT DISTINCT FROM ROW(NEW.total_sessions,NEW.used_sessions,NEW.remaining_sessions,NEW.expiry_date,NEW.active) THEN RETURN NEW; END IF;
   v_action := CASE WHEN ROW(OLD.total_sessions,OLD.used_sessions,OLD.remaining_sessions)
      IS DISTINCT FROM ROW(NEW.total_sessions,NEW.used_sessions,NEW.remaining_sessions) THEN 'balance' ELSE 'state' END;
   INSERT INTO bdsp_v742_private.package_movement
     (package_id,space_id,client_id,action,actor_user_id,before_total,after_total,before_used,after_used,before_remaining,after_remaining,before_expiry,after_expiry,before_active,after_active)
   VALUES (NEW.id,NEW.space_id,NEW.client_id,v_action,auth.uid(),OLD.total_sessions,NEW.total_sessions,OLD.used_sessions,NEW.used_sessions,OLD.remaining_sessions,NEW.remaining_sessions,OLD.expiry_date,NEW.expiry_date,OLD.active,NEW.active);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bdsp_v742_private.capture_package_movement() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER v742_capture_package_movement AFTER INSERT OR UPDATE ON public.packages
FOR EACH ROW EXECUTE FUNCTION bdsp_v742_private.capture_package_movement();

-- Lier le mouvement créé par le déclencheur V7.41 de présence à la séance,
-- dans la même transaction, sans modifier le système de décompte/SMS existant.
CREATE FUNCTION bdsp_v742_private.link_package_movement(p_package uuid,p_client uuid,p_space uuid,p_participant uuid,p_session uuid,p_action text,p_delta integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_id bigint;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.spaces s WHERE s.id=p_space AND s.slug='bdsp') THEN RETURN; END IF;
 SELECT m.id INTO v_id FROM bdsp_v742_private.package_movement m
 WHERE m.package_id=p_package AND m.client_id=p_client AND m.space_id=p_space
   AND m.transaction_id=txid_current() AND m.action='balance' AND m.participant_id IS NULL
   AND m.after_used-m.before_used=p_delta AND m.after_total=m.before_total
 ORDER BY m.id DESC LIMIT 1 FOR UPDATE;
 IF v_id IS NULL THEN RAISE EXCEPTION 'V7.42 : mouvement de présence introuvable'; END IF;
 UPDATE bdsp_v742_private.package_movement m SET action=p_action,participant_id=p_participant,
  session_start=s.start_at,session_title=s.title FROM public.sessions s
 WHERE m.id=v_id AND s.id=p_session AND s.space_id=p_space;
 IF NOT FOUND THEN RAISE EXCEPTION 'V7.42 : séance introuvable'; END IF;
END $$;
REVOKE ALL ON FUNCTION bdsp_v742_private.link_package_movement(uuid,uuid,uuid,uuid,uuid,text,integer) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION bdsp_v742_private.capture_participation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.session_deducted IS TRUE AND
    (NEW.session_deducted IS NOT TRUE OR NEW.package_id IS DISTINCT FROM OLD.package_id) THEN
   PERFORM bdsp_v742_private.link_package_movement(OLD.package_id,OLD.client_id,OLD.space_id,OLD.id,OLD.session_id,'restoration',-1);
 END IF;
 IF NEW.session_deducted IS TRUE THEN
   IF TG_OP='INSERT' THEN
     PERFORM bdsp_v742_private.link_package_movement(NEW.package_id,NEW.client_id,NEW.space_id,NEW.id,NEW.session_id,'deduction',1);
   ELSIF OLD.session_deducted IS NOT TRUE OR NEW.package_id IS DISTINCT FROM OLD.package_id THEN
     PERFORM bdsp_v742_private.link_package_movement(NEW.package_id,NEW.client_id,NEW.space_id,NEW.id,NEW.session_id,'deduction',1);
   END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bdsp_v742_private.capture_participation() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER v742_capture_participation AFTER INSERT OR UPDATE ON public.session_participants
FOR EACH ROW EXECUTE FUNCTION bdsp_v742_private.capture_participation();

-- Lecture limitée au forfait du client actif ou à l'administrateur de sa structure.
-- Identifiant de l'auteur réservé à l'administration ; aucun renseignement financier.
CREATE FUNCTION bdsp_v742_private.package_history(p_space_id uuid,p_package_id uuid)
RETURNS TABLE(action text,recorded_at timestamptz,session_start timestamptz,session_title text,
 before_remaining integer,after_remaining integer,before_total integer,after_total integer,
 before_expiry date,after_expiry date,before_active boolean,after_active boolean,actor_user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH allowed AS (
  SELECT p.id,p.client_id,p.space_id,EXISTS(SELECT 1 FROM public.space_memberships m WHERE m.space_id=p.space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active) is_admin
  FROM public.packages p JOIN public.clients c ON c.id=p.client_id AND c.space_id=p.space_id
  JOIN public.spaces s ON s.id=p.space_id AND s.slug='bdsp'
  WHERE auth.uid() IS NOT NULL AND p.space_id=p_space_id AND p.id=p_package_id
    AND (public.can_access_own_client(p.client_id) OR EXISTS(SELECT 1 FROM public.space_memberships m WHERE m.space_id=p.space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active))
 ), history AS (
  SELECT m.action,m.recorded_at,m.session_start,m.session_title,m.before_remaining,m.after_remaining,m.before_total,m.after_total,m.before_expiry,m.after_expiry,m.before_active,m.after_active,CASE WHEN a.is_admin THEN m.actor_user_id END actor_user_id,m.id AS sort_id
  FROM allowed a JOIN bdsp_v742_private.package_movement m ON m.package_id=a.id AND m.client_id=a.client_id AND m.space_id=a.space_id
  UNION ALL
  SELECT 'legacy_session',NULL::timestamptz,s.start_at,s.title,NULL::integer,NULL::integer,NULL::integer,NULL::integer,NULL::date,NULL::date,NULL::boolean,NULL::boolean,NULL::uuid,0::bigint
  FROM allowed a JOIN public.session_participants sp ON sp.package_id=a.id AND sp.client_id=a.client_id AND sp.space_id=a.space_id
  JOIN public.sessions s ON s.id=sp.session_id AND s.space_id=sp.space_id
  WHERE sp.session_deducted IS TRUE AND NOT EXISTS(SELECT 1 FROM bdsp_v742_private.package_movement m WHERE m.participant_id=sp.id AND m.package_id=a.id AND m.client_id=a.client_id AND m.space_id=a.space_id AND m.action='deduction')
 ) SELECT h.action,h.recorded_at,h.session_start,h.session_title,h.before_remaining,h.after_remaining,h.before_total,h.after_total,h.before_expiry,h.after_expiry,h.before_active,h.after_active,h.actor_user_id
 FROM history h ORDER BY coalesce(h.recorded_at,h.session_start) DESC NULLS LAST,h.sort_id DESC;
$$;
REVOKE ALL ON FUNCTION bdsp_v742_private.package_history(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION bdsp_v742_private.package_history(uuid,uuid) TO authenticated;
CREATE FUNCTION public.get_package_history_v742(p_space_id uuid,p_package_id uuid)
RETURNS TABLE(action text,recorded_at timestamptz,session_start timestamptz,session_title text,
 before_remaining integer,after_remaining integer,before_total integer,after_total integer,
 before_expiry date,after_expiry date,before_active boolean,after_active boolean,actor_user_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT * FROM bdsp_v742_private.package_history(p_space_id,p_package_id) $$;
REVOKE ALL ON FUNCTION public.get_package_history_v742(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_package_history_v742(uuid,uuid) TO authenticated;

-- Certificats officiels : PDF privé, un objet immuable par certification obtenue.
-- Pas de génération de faux certificats. Aucun contenu n'est ajouté par la migration.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('student-certificates','student-certificates',false,10485760,ARRAY['application/pdf']);
CREATE FUNCTION bdsp_v742_private.certificate_access(p_path text,p_upload boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS (
 SELECT 1 FROM public.certifications e JOIN public.clients c ON c.id=e.client_id AND c.space_id=e.space_id
 LEFT JOIN public.dogs d ON d.id=e.dog_id AND d.client_id=c.id
 WHERE p_path=e.space_id::text||'/'||e.client_id::text||'/'||e.id::text||'/'||coalesce(e.dog_id::text,'conducteur')||'/certificate.pdf'
 AND (e.dog_id IS NULL OR d.id IS NOT NULL)
 AND ((EXISTS (SELECT 1 FROM public.space_memberships m WHERE m.space_id=e.space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active) AND (NOT p_upload OR e.result='passed'))
   OR (NOT p_upload AND e.result='passed' AND public.can_access_own_client(c.id)))
 );
$$;
REVOKE ALL ON FUNCTION bdsp_v742_private.certificate_access(text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION bdsp_v742_private.certificate_access(text,boolean) TO authenticated;
CREATE POLICY v742_certificate_select ON storage.objects FOR SELECT TO authenticated
 USING (bucket_id='student-certificates' AND bdsp_v742_private.certificate_access(name,false));
CREATE POLICY v742_certificate_insert ON storage.objects FOR INSERT TO authenticated
 WITH CHECK (bucket_id='student-certificates' AND bdsp_v742_private.certificate_access(name,true));
-- Restrict even if a separate legacy policy is permissive.
CREATE POLICY v742_certificate_select_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
 USING (CASE WHEN bucket_id='student-certificates' THEN bdsp_v742_private.certificate_access(name,false) ELSE true END);
CREATE POLICY v742_certificate_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (CASE WHEN bucket_id='student-certificates' THEN bdsp_v742_private.certificate_access(name,true) ELSE true END);
CREATE POLICY v742_certificate_anon_select_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO anon
 USING (bucket_id<>'student-certificates');
CREATE POLICY v742_certificate_anon_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO anon
 WITH CHECK (bucket_id<>'student-certificates');
CREATE POLICY v742_certificate_update_guard ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon,authenticated
 USING (bucket_id<>'student-certificates') WITH CHECK (bucket_id<>'student-certificates');
CREATE POLICY v742_certificate_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE TO anon,authenticated
 USING (bucket_id<>'student-certificates');

-- Tant qu'un PDF signé/scanné existe, empêcher son transfert à un autre élève.
CREATE FUNCTION bdsp_v742_private.protect_certificate_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='student-certificates' AND o.name=OLD.space_id::text||'/'||OLD.client_id::text||'/'||OLD.id::text||'/'||coalesce(OLD.dog_id::text,'conducteur')||'/certificate.pdf') THEN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Certificat PDF archivé : suppression interdite'; END IF;
  IF ROW(OLD.id,OLD.space_id,OLD.client_id,OLD.dog_id) IS DISTINCT FROM ROW(NEW.id,NEW.space_id,NEW.client_id,NEW.dog_id) THEN
   RAISE EXCEPTION 'Certificat PDF archivé : changement de titulaire interdit';
  END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bdsp_v742_private.protect_certificate_owner() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER v742_protect_certificate_owner BEFORE UPDATE OR DELETE ON public.certifications
FOR EACH ROW EXECUTE FUNCTION bdsp_v742_private.protect_certificate_owner();

CREATE FUNCTION bdsp_v742_private.my_certificates(p_space_id uuid)
RETURNS TABLE(certification_id uuid,client_id uuid,space_id uuid,dog_id uuid,holder_name text,dog_name text,certification_name text,issuing_organization text,level text,exam_date date,result text,attempt_number integer,examiner_name text,certificate_number text,expiry_date date,registered_at timestamptz,has_pdf boolean,pdf_added_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT e.id,c.id,e.space_id,e.dog_id,concat_ws(' ',c.firstname,c.lastname),d.name,e.certification_name,e.issuing_organization,e.level,e.exam_date,e.result,e.attempt_number,e.examiner_name,e.certificate_number,e.expiry_date,e.created_at,
 o.id IS NOT NULL,o.created_at
 FROM public.certifications e JOIN public.clients c ON c.id=e.client_id AND c.space_id=e.space_id
 LEFT JOIN public.dogs d ON d.id=e.dog_id AND d.client_id=c.id
 LEFT JOIN storage.objects o ON o.bucket_id='student-certificates' AND o.name=e.space_id::text||'/'||e.client_id::text||'/'||e.id::text||'/'||coalesce(e.dog_id::text,'conducteur')||'/certificate.pdf' AND e.result='passed'
 WHERE auth.uid() IS NOT NULL AND e.space_id=p_space_id AND public.can_access_own_client(c.id)
 AND (e.dog_id IS NULL OR d.id IS NOT NULL)
 ORDER BY e.exam_date DESC NULLS LAST,e.id;
$$;
REVOKE ALL ON FUNCTION bdsp_v742_private.my_certificates(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION bdsp_v742_private.my_certificates(uuid) TO authenticated;
CREATE FUNCTION public.get_my_certifications_v742(p_space_id uuid)
RETURNS TABLE(certification_id uuid,client_id uuid,space_id uuid,dog_id uuid,holder_name text,dog_name text,certification_name text,issuing_organization text,level text,exam_date date,result text,attempt_number integer,examiner_name text,certificate_number text,expiry_date date,registered_at timestamptz,has_pdf boolean,pdf_added_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT * FROM bdsp_v742_private.my_certificates(p_space_id) $$;
REVOKE ALL ON FUNCTION public.get_my_certifications_v742(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_certifications_v742(uuid) TO authenticated;
COMMIT;
