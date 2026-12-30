-- A back-view-only preference is separate from total refusal. Manual
-- attestation is required; the database does not detect faces in images.
BEGIN;
ALTER TABLE public.organization_profiles_v817
 ADD COLUMN portrait_back_only boolean NOT NULL DEFAULT false,
 ADD CONSTRAINT organization_portrait_modes_v817 CHECK(NOT(portrait_opt_out AND portrait_back_only));
ALTER TABLE public.organization_portraits_v817
 ADD COLUMN back_view_confirmed boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.organization_respect_portrait_v817() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 DECLARE refused boolean; back_only boolean;
 BEGIN
 SELECT p.portrait_opt_out,p.portrait_back_only INTO refused,back_only
 FROM public.organization_profiles_v817 p WHERE p.id=NEW.id FOR SHARE;
 IF NOT FOUND OR refused THEN RAISE EXCEPTION 'Cette personne ne souhaite pas de portrait.'; END IF;
 IF back_only AND NOT NEW.back_view_confirmed THEN RAISE EXCEPTION 'Une photo de dos sans visage visible doit être confirmée.'; END IF;
 RETURN NEW;
 END $$;
CREATE FUNCTION public.organization_remove_nonmatching_portrait_v817() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 BEGIN
 IF NEW.portrait_back_only THEN
   DELETE FROM public.organization_portraits_v817 WHERE id=NEW.id AND NOT back_view_confirmed;
 END IF;
 RETURN NEW;
 END $$;
CREATE TRIGGER organization_remove_nonmatching_portrait_v817
 AFTER UPDATE OF portrait_back_only ON public.organization_profiles_v817
 FOR EACH ROW WHEN (NEW.portrait_back_only AND OLD.portrait_back_only IS DISTINCT FROM NEW.portrait_back_only)
 EXECUTE FUNCTION public.organization_remove_nonmatching_portrait_v817();
REVOKE ALL ON FUNCTION public.organization_remove_nonmatching_portrait_v817() FROM PUBLIC,anon,authenticated;
COMMIT;
