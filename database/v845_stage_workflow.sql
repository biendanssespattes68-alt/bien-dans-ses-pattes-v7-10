-- V8.45: existing pupils may be enrolled explicitly before a stage; link confirmed existing pedagogical tracks.
-- No new session, login, package debit, payment, document, or attendance is created by a link.
BEGIN;
CREATE FUNCTION public.stage_admin_add_v845(p_stage uuid,p_client uuid,p_dog uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE s public.stages_v829%ROWTYPE; c public.clients%ROWTYPE; dn text:=''; mail text; v uuid;
BEGIN
 SELECT * INTO s FROM public.stages_v829 WHERE id=p_stage FOR UPDATE;
 IF NOT FOUND OR NOT public.stage_admin_v829(s.space_id) THEN RAISE EXCEPTION 'Accès non autorisé'; END IF;
 IF s.start_at<=now() THEN RAISE EXCEPTION 'Le stage a déjà commencé'; END IF;
 SELECT * INTO STRICT c FROM public.clients WHERE id=p_client AND space_id=s.space_id AND active AND archived_at IS NULL;
 IF p_dog IS NOT NULL THEN SELECT name INTO STRICT dn FROM public.dogs WHERE id=p_dog AND client_id=c.id AND active; END IF;
 mail:=nullif(lower(btrim(c.email)),'');
 -- A repeated exact confirmation is idempotent; never silently claim a pending or external request.
 SELECT id INTO v FROM public.stage_participants_v829 WHERE stage_id=s.id AND client_id=c.id AND dog_id IS NOT DISTINCT FROM p_dog AND status='confirmed';
 IF FOUND THEN RETURN v; END IF;
 IF EXISTS(SELECT 1 FROM public.stage_participants_v829 p WHERE p.stage_id=s.id AND
   ((p.client_id=c.id AND (p.dog_id IS NULL OR p_dog IS NULL OR p.dog_id=p_dog))
    OR (p.client_id IS NULL AND mail IS NOT NULL AND p.email=mail))) THEN
  RAISE EXCEPTION 'Une inscription existe déjà : vérifie la liste des participants';
 END IF;
 IF (SELECT count(*) FROM public.stage_participants_v829 WHERE stage_id=s.id AND status IN ('confirmed','present'))>=s.capacity THEN RAISE EXCEPTION 'Stage complet'; END IF;
 INSERT INTO public.stage_participants_v829(stage_id,space_id,client_id,dog_id,firstname,lastname,email,dog_name,status,participant_source,recorded_by)
 VALUES(s.id,s.space_id,c.id,p_dog,c.firstname,c.lastname,mail,dn,'confirmed','manual_pupil',auth.uid()) RETURNING id INTO v;
 RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.stage_admin_add_v845(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.stage_admin_add_v845(uuid,uuid,uuid) TO authenticated;

CREATE TABLE public.stage_trails_v845 (
 training_record_id uuid PRIMARY KEY REFERENCES public.training_records(id) ON DELETE CASCADE,
 participant_id uuid NOT NULL,
 stage_id uuid NOT NULL,
 space_id uuid NOT NULL,
 linked_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
 linked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(participant_id,stage_id,space_id) REFERENCES public.stage_participants_v829(id,stage_id,space_id) ON DELETE CASCADE
);
CREATE INDEX stage_trails_scope_v845 ON public.stage_trails_v845(space_id,stage_id,participant_id);
ALTER TABLE public.stage_trails_v845 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.stage_trails_v845 FROM PUBLIC,anon,authenticated;
GRANT SELECT,DELETE ON public.stage_trails_v845 TO authenticated;
GRANT INSERT(training_record_id,participant_id,stage_id,space_id) ON public.stage_trails_v845 TO authenticated;
CREATE POLICY stage_trails_read_v845 ON public.stage_trails_v845 FOR SELECT TO authenticated
 USING(public.stage_admin_v829(space_id));
CREATE POLICY stage_trails_delete_v845 ON public.stage_trails_v845 FOR DELETE TO authenticated
 USING(public.stage_admin_v829(space_id));
CREATE POLICY stage_trails_insert_v845 ON public.stage_trails_v845 FOR INSERT TO authenticated
 WITH CHECK(linked_by=(SELECT auth.uid()) AND public.stage_admin_v829(space_id) AND EXISTS(
 SELECT 1 FROM public.stage_participants_v829 e
 JOIN public.stages_v829 s ON s.id=e.stage_id AND s.space_id=e.space_id
 JOIN public.training_records t ON t.id=stage_trails_v845.training_record_id
 JOIN public.session_participants p ON p.id=t.participant_id AND p.space_id=e.space_id
 WHERE e.id=stage_trails_v845.participant_id AND e.stage_id=stage_trails_v845.stage_id AND e.space_id=stage_trails_v845.space_id
 AND e.status='present' AND e.client_id=p.client_id AND e.dog_id IS NOT NULL AND e.dog_id=p.dog_id AND p.status='present'
 AND s.start_at<=now()
 AND t.training_date BETWEEN (s.start_at AT TIME ZONE 'Europe/Paris')::date AND (s.end_at AT TIME ZONE 'Europe/Paris')::date
 AND t.training_date<=(now() AT TIME ZONE 'Europe/Paris')::date
 ));
COMMIT;
