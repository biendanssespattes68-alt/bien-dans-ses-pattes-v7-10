-- Individual owner trails, deliberately independent of session_participants
-- and training_records. No attendance, booking or billing side effects.
BEGIN;
CREATE TABLE public.personal_training_records_v815 (
 LIKE public.training_records INCLUDING DEFAULTS INCLUDING CONSTRAINTS,
 space_id uuid NOT NULL REFERENCES public.spaces(id),
 owner_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
 dog_name text NOT NULL CHECK(length(btrim(dog_name)) BETWEEN 1 AND 80 AND dog_name !~ '[[:cntrl:]]'),
 location text CHECK(location IS NULL OR length(location)<=240)
);
ALTER TABLE public.personal_training_records_v815
 DROP COLUMN participant_id, DROP COLUMN instructor_id,
 ADD PRIMARY KEY(id),
 ADD CONSTRAINT personal_trail_number_v815 CHECK(trail_number IS NOT NULL AND trail_number>0),
 ADD CONSTRAINT personal_runner_path_v815 CHECK(gpx_runner_path IS NULL OR gpx_runner_path ~ ('^'||space_id::text||'/personal/[0-9a-f-]{36}/runner[.]gpx$')),
 ADD CONSTRAINT personal_dog_path_v815 CHECK(gpx_dog_path IS NULL OR gpx_dog_path ~ ('^'||space_id::text||'/personal/[0-9a-f-]{36}/dog[.]gpx$'));
CREATE INDEX personal_training_scope_v815 ON public.personal_training_records_v815(space_id,owner_user_id,training_date DESC,id);
ALTER TABLE public.personal_training_records_v815 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.personal_training_records_v815 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.personal_training_records_v815 TO authenticated;
GRANT INSERT(space_id,dog_name,location,training_date,trail_number,distance_meters,duration_seconds,trail_age_minutes,environment,weather,temperature,wind_direction,wind_speed,surface,exercise_type,blind_type,difficulty,objectives,result,dog_behavior,handler_behavior,scent_article,distractions,difficulties_observed,instructor_feedback,private_notes,next_objectives,gps_track_url,gpx_runner_path,gpx_dog_path,gpx_runner_distance_m,gpx_dog_distance_m,gpx_runner_duration_s,gpx_dog_duration_s,gpx_runner_speed_kmh,gpx_dog_speed_kmh,gpx_trail_age_s,gpx_runner_start_at,gpx_dog_start_at)
 ON public.personal_training_records_v815 TO authenticated;
GRANT UPDATE(dog_name,location,training_date,trail_number,distance_meters,duration_seconds,trail_age_minutes,environment,weather,temperature,wind_direction,wind_speed,surface,exercise_type,blind_type,difficulty,objectives,result,dog_behavior,handler_behavior,scent_article,distractions,difficulties_observed,instructor_feedback,private_notes,next_objectives,gps_track_url,gpx_runner_path,gpx_dog_path,gpx_runner_distance_m,gpx_dog_distance_m,gpx_runner_duration_s,gpx_dog_duration_s,gpx_runner_speed_kmh,gpx_dog_speed_kmh,gpx_trail_age_s,gpx_runner_start_at,gpx_dog_start_at)
 ON public.personal_training_records_v815 TO authenticated;
CREATE POLICY personal_training_owner_v815 ON public.personal_training_records_v815 FOR ALL TO authenticated USING (
 owner_user_id=(SELECT auth.uid()) AND (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS (
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=personal_training_records_v815.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'))
 WITH CHECK (
 owner_user_id=(SELECT auth.uid()) AND (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS (
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=personal_training_records_v815.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'));
CREATE FUNCTION public.personal_training_stamp_v815() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 BEGIN NEW.updated_at=clock_timestamp(); RETURN NEW; END $$;
CREATE TRIGGER personal_training_stamp_v815 BEFORE UPDATE ON public.personal_training_records_v815 FOR EACH ROW EXECUTE FUNCTION public.personal_training_stamp_v815();
REVOKE ALL ON FUNCTION public.personal_training_stamp_v815() FROM PUBLIC,anon,authenticated;
-- Existing GPX storage was already private and admin scoped. The additional
-- restrictive policy limits only the new "personal" path to the owner.
-- Existing student GPX paths and existing policies are untouched.
CREATE POLICY gpx_personal_owner_v815 ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
 USING (
 bucket_id<>'mantrailing-gpx' OR split_part(name,'/',2)<>'personal'
 OR ((SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS(
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id::text=split_part(objects.name,'/',1) AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp')))
 WITH CHECK (
 bucket_id<>'mantrailing-gpx' OR split_part(name,'/',2)<>'personal'
 OR ((SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS(
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id::text=split_part(objects.name,'/',1) AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp')));
COMMIT;
