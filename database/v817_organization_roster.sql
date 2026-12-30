-- Private multi-structure directory. No sign-in, membership, client or consent
-- changes: chart roles are descriptive and grant no application access.
BEGIN;
CREATE TABLE public.organization_profiles_v817 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 person_id uuid UNIQUE REFERENCES public.persons(id) ON DELETE SET NULL,
 source_client_id uuid UNIQUE REFERENCES public.clients(id) ON DELETE SET NULL,
 first_name text NOT NULL CHECK(length(btrim(first_name)) BETWEEN 1 AND 100 AND first_name !~ '[[:cntrl:]]'),
 last_name text CHECK(last_name IS NULL OR (length(btrim(last_name)) BETWEEN 1 AND 100 AND last_name !~ '[[:cntrl:]]')),
 CHECK(source_client_id IS NULL OR person_id IS NOT NULL)
);
CREATE TABLE public.organization_affiliations_v817 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 profile_id uuid NOT NULL REFERENCES public.organization_profiles_v817(id) ON DELETE CASCADE,
 space_id uuid NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
 section text NOT NULL CHECK(section IN ('lead','technical','committee','member','student')),
 roles text[] NOT NULL CHECK(cardinality(roles) BETWEEN 1 AND 8 AND array_position(roles,NULL) IS NULL),
 qualifications text[] NOT NULL DEFAULT '{}' CHECK(cardinality(qualifications)<=8 AND array_position(qualifications,NULL) IS NULL),
 display_order integer NOT NULL DEFAULT 0 CHECK(display_order BETWEEN 0 AND 10000),
 active boolean NOT NULL DEFAULT true,
 UNIQUE(space_id,profile_id)
);
CREATE INDEX organization_affiliation_profile_v817 ON public.organization_affiliations_v817(profile_id);
CREATE TABLE public.organization_portraits_v817 (
 id uuid PRIMARY KEY REFERENCES public.organization_profiles_v817(id) ON DELETE CASCADE,
 photo_base64 text NOT NULL CHECK(length(photo_base64) BETWEEN 24 AND 700000 AND length(photo_base64)%4=0 AND photo_base64 ~ '^/9j/[A-Za-z0-9+/]*={0,2}$')
);
-- A roster link must point to the real person on an existing BDSP client.
CREATE FUNCTION public.organization_check_client_v817() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 BEGIN
 IF NEW.source_client_id IS NOT NULL AND NOT EXISTS (
   SELECT 1 FROM public.clients c JOIN public.spaces s ON s.id=c.space_id
   WHERE c.id=NEW.source_client_id AND c.person_id=NEW.person_id AND s.slug='bdsp'
 ) THEN RAISE EXCEPTION 'Dossier élève incompatible'; END IF;
 RETURN NEW;
 END $$;
CREATE TRIGGER organization_check_client_v817 BEFORE INSERT OR UPDATE OF source_client_id,person_id ON public.organization_profiles_v817 FOR EACH ROW EXECUTE FUNCTION public.organization_check_client_v817();
REVOKE ALL ON FUNCTION public.organization_check_client_v817() FROM PUBLIC,anon,authenticated;
-- The account owner must still administer both scopes. Nothing is visible to
-- anonymous users, students, or other staff; chart roles are not access roles.
CREATE FUNCTION public.organization_owner_v817() RETURNS boolean
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT auth.uid()='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid
 AND (SELECT count(DISTINCT s.slug) FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
      WHERE m.user_id=auth.uid() AND m.active AND m.role='admin' AND s.slug IN ('bdsp','ucrpd'))=2
 $$;
REVOKE ALL ON FUNCTION public.organization_owner_v817() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.organization_owner_v817() TO authenticated;
ALTER TABLE public.organization_profiles_v817 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_affiliations_v817 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_portraits_v817 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.organization_profiles_v817,public.organization_affiliations_v817,public.organization_portraits_v817 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.organization_profiles_v817,public.organization_affiliations_v817 TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.organization_portraits_v817 TO authenticated;
CREATE POLICY organization_profiles_owner_v817 ON public.organization_profiles_v817 FOR ALL TO authenticated USING ((SELECT public.organization_owner_v817())) WITH CHECK ((SELECT public.organization_owner_v817()));
CREATE POLICY organization_affiliations_owner_v817 ON public.organization_affiliations_v817 FOR ALL TO authenticated
 USING ((SELECT public.organization_owner_v817()) AND EXISTS(SELECT 1 FROM public.spaces s WHERE s.id=space_id AND s.slug IN ('bdsp','ucrpd')))
 WITH CHECK ((SELECT public.organization_owner_v817()) AND EXISTS(SELECT 1 FROM public.spaces s WHERE s.id=space_id AND s.slug IN ('bdsp','ucrpd')));
CREATE POLICY organization_portraits_owner_v817 ON public.organization_portraits_v817 FOR ALL TO authenticated USING ((SELECT public.organization_owner_v817())) WITH CHECK ((SELECT public.organization_owner_v817()));
COMMIT;
