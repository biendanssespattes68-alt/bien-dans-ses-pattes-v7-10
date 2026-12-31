-- Only the existing service-role calendar synchronization may call this wrapper.
BEGIN;
CREATE OR REPLACE FUNCTION public.sync_bdsp_calendar_quantities_v829(
 p_external_id text,p_title text,p_start_at timestamptz,p_end_at timestamptz,
 p_capacity integer,p_client_ids uuid[],p_quantities integer[],p_source_updated_at timestamptz
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_id uuid; v_space uuid; v_expected integer; v_count integer; v_idx integer;
BEGIN
 IF p_client_ids IS NULL OR p_quantities IS NULL OR cardinality(p_client_ids)<>cardinality(p_quantities)
   OR EXISTS(SELECT 1 FROM unnest(p_quantities) q WHERE q IS NULL OR q<1 OR q>p_capacity)
 THEN RAISE EXCEPTION 'Quantités invalides'; END IF;
 SELECT coalesce(sum(q),0) INTO v_expected FROM unnest(p_quantities) q;
 IF v_expected>p_capacity OR p_title !~ ('\('||v_expected::text||'/'||p_capacity::text||'\)\s*$')
 THEN RAISE EXCEPTION 'Réservations incohérentes'; END IF;
 SELECT id INTO STRICT v_space FROM public.spaces WHERE slug='bdsp';
 v_id:=public.sync_bdsp_calendar_session(p_external_id,p_title,p_start_at,p_end_at,p_capacity,p_client_ids,p_source_updated_at);
 -- Do not change a session if the legacy synchronizer rejected an older event.
 IF NOT EXISTS(SELECT 1 FROM public.sessions WHERE id=v_id AND space_id=v_space AND calendar_source_updated_at=p_source_updated_at AND status='planned' AND start_at>now()) THEN RETURN v_id; END IF;
 FOR v_idx IN 1..cardinality(p_client_ids) LOOP
  IF p_quantities[v_idx]=1 THEN
   UPDATE public.session_participants p SET dog_id=d.id
   FROM public.dogs d WHERE p.session_id=v_id AND p.space_id=v_space AND p.client_id=p_client_ids[v_idx]
    AND p.calendar_managed AND p.status='confirmed' AND NOT p.session_deducted AND p.dog_id IS NULL
    AND d.client_id=p.client_id AND d.active
    AND (SELECT count(*) FROM public.dogs a WHERE a.client_id=p.client_id AND a.active)=1
    AND (SELECT count(*) FROM public.session_participants a WHERE a.session_id=v_id AND a.client_id=p.client_id AND a.status='confirmed')=1;
  END IF;
 END LOOP;
 SELECT count(*) INTO v_count FROM public.session_participants WHERE session_id=v_id AND space_id=v_space AND status='confirmed';
 IF v_count<>v_expected OR EXISTS(SELECT 1 FROM public.session_participants WHERE session_id=v_id AND space_id=v_space AND status='confirmed' AND dog_id IS NULL)
 OR EXISTS(SELECT 1 FROM unnest(p_client_ids,p_quantities) q(client_id,quantity) WHERE q.quantity<>(SELECT count(*) FROM public.session_participants p WHERE p.session_id=v_id AND p.client_id=q.client_id AND p.status='confirmed'))
 THEN UPDATE public.sessions SET calendar_sync_status='review_required',calendar_sync_error='Réservations Reservio : '||v_expected||' place(s). '||v_count||' participation(s) enregistrée(s) ; chiens ou réservations multiples à vérifier. Aucun décompte automatique.' WHERE id=v_id AND space_id=v_space;
 END IF;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.sync_bdsp_calendar_quantities_v829(text,text,timestamptz,timestamptz,integer,uuid[],integer[],timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sync_bdsp_calendar_quantities_v829(text,text,timestamptz,timestamptz,integer,uuid[],integer[],timestamptz) TO service_role;
COMMIT;
