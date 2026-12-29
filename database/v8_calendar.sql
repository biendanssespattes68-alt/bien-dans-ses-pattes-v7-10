BEGIN;
CREATE OR REPLACE FUNCTION public.sync_bdsp_individual_calendar_session_v8(p_external_id text,p_title text,p_start_at timestamptz,p_end_at timestamptz,p_client_id uuid,p_dog_id uuid,p_source_updated_at timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_id uuid; v_existing boolean; v_space uuid;
BEGIN
 SELECT id INTO STRICT v_space FROM public.spaces WHERE slug='bdsp';
 IF NOT EXISTS (SELECT 1 FROM public.dogs d JOIN public.clients c ON c.id=d.client_id WHERE d.id=p_dog_id AND d.active AND c.id=p_client_id AND c.active AND c.archived_at IS NULL AND c.space_id=v_space) THEN RAISE EXCEPTION 'Binôme non valide'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_space::text||':'||p_external_id,0));
 SELECT EXISTS(SELECT 1 FROM public.sessions WHERE space_id=v_space AND source='google_calendar' AND external_id=p_external_id) INTO v_existing;
 v_id:=public.sync_bdsp_calendar_session(p_external_id,p_title,p_start_at,p_end_at,1,ARRAY[p_client_id],p_source_updated_at);
 IF NOT v_existing THEN UPDATE public.sessions SET activity='individual' WHERE id=v_id AND space_id=v_space; END IF;
 UPDATE public.session_participants SET dog_id=p_dog_id WHERE session_id=v_id AND space_id=v_space AND client_id=p_client_id AND calendar_managed AND dog_id IS NULL AND NOT session_deducted;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.sync_bdsp_individual_calendar_session_v8(text,text,timestamptz,timestamptz,uuid,uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sync_bdsp_individual_calendar_session_v8(text,text,timestamptz,timestamptz,uuid,uuid,timestamptz) TO service_role;
COMMIT;
