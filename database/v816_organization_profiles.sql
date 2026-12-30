-- Extend the existing scoped organization positions without changing
-- organization membership or profile photo visibility permissions.
BEGIN;
ALTER TABLE public.organization_positions
 ADD COLUMN display_name text CHECK(display_name IS NULL OR (length(btrim(display_name)) BETWEEN 1 AND 120 AND display_name !~ '[[:cntrl:]]')),
 ADD COLUMN client_id uuid,
 ADD COLUMN qualifications text[] NOT NULL DEFAULT ARRAY[]::text[] CHECK(cardinality(qualifications)<=8 AND array_position(qualifications,NULL) IS NULL),
 ADD COLUMN show_profile_photo boolean NOT NULL DEFAULT false,
 ADD CONSTRAINT organization_position_client_scope_v816 FOREIGN KEY(client_id,space_id)
 REFERENCES public.clients(id,space_id) ON DELETE SET NULL (client_id);
CREATE INDEX organization_position_client_v816 ON public.organization_positions(client_id,space_id) WHERE client_id IS NOT NULL;
-- The existing composite parent FK already enforces scope. Add cycle detection.
CREATE FUNCTION public.organization_no_cycle_v816() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 BEGIN
 IF NEW.parent_id IS NULL THEN RETURN NEW; END IF;
 IF NEW.id=NEW.parent_id OR EXISTS(
 WITH RECURSIVE ancestors(id,parent_id) AS (
 SELECT p.id,p.parent_id FROM public.organization_positions p WHERE p.id=NEW.parent_id AND p.space_id=NEW.space_id
 UNION
 SELECT p.id,p.parent_id FROM public.organization_positions p JOIN ancestors a ON p.id=a.parent_id WHERE p.space_id=NEW.space_id)
 SELECT 1 FROM ancestors WHERE id=NEW.id
 ) THEN RAISE EXCEPTION 'Une fonction ne peut être placée sous sa propre branche'; END IF;
 RETURN NEW;
 END $$;
CREATE TRIGGER organization_no_cycle_v816 BEFORE INSERT OR UPDATE OF parent_id,space_id ON public.organization_positions FOR EACH ROW EXECUTE FUNCTION public.organization_no_cycle_v816();
REVOKE ALL ON FUNCTION public.organization_no_cycle_v816() FROM PUBLIC,anon,authenticated;
COMMIT;
