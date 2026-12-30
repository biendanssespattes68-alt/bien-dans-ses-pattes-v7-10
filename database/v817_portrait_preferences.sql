-- An explicit refusal applies to the shared profile in both charts.
-- Do not infer consent for publication or modify existing client consents.
BEGIN;
ALTER TABLE public.organization_profiles_v817
 ADD COLUMN portrait_opt_out boolean NOT NULL DEFAULT false;
CREATE FUNCTION public.organization_respect_portrait_v817() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 DECLARE refused boolean;
 BEGIN
 SELECT p.portrait_opt_out INTO refused FROM public.organization_profiles_v817 p WHERE p.id=NEW.id FOR SHARE;
 IF NOT FOUND OR refused THEN RAISE EXCEPTION 'Cette personne ne souhaite pas de portrait.'; END IF;
 RETURN NEW;
 END $$;
CREATE TRIGGER organization_respect_portrait_v817
 BEFORE INSERT OR UPDATE ON public.organization_portraits_v817
 FOR EACH ROW EXECUTE FUNCTION public.organization_respect_portrait_v817();
CREATE FUNCTION public.organization_remove_refused_portrait_v817() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 BEGIN
 IF NEW.portrait_opt_out THEN DELETE FROM public.organization_portraits_v817 WHERE id=NEW.id; END IF;
 RETURN NEW;
 END $$;
CREATE TRIGGER organization_remove_refused_portrait_v817
 AFTER UPDATE OF portrait_opt_out ON public.organization_profiles_v817
 FOR EACH ROW WHEN (NEW.portrait_opt_out AND OLD.portrait_opt_out IS DISTINCT FROM NEW.portrait_opt_out)
 EXECUTE FUNCTION public.organization_remove_refused_portrait_v817();
REVOKE ALL ON FUNCTION public.organization_respect_portrait_v817(),public.organization_remove_refused_portrait_v817() FROM PUBLIC,anon,authenticated;
COMMIT;
