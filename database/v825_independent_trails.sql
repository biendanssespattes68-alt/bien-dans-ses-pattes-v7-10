-- Additive migration. Existing real sessions, GPX, records and financial data remain untouched.
ALTER TABLE public.training_records ADD COLUMN IF NOT EXISTS location text, ADD COLUMN IF NOT EXISTS traceur_name text;
ALTER TABLE public.personal_training_records_v815 ADD COLUMN IF NOT EXISTS traceur_name text;

-- A private internal day container keeps the current participant FK and student RPC working.
-- It is not a reservation, and cannot be converted into a billable attendance.
CREATE OR REPLACE FUNCTION public.v825_guard_pedagogy_session()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.source='pedagogy_v825' AND
    (NEW.source IS DISTINCT FROM OLD.source OR NEW.space_id IS DISTINCT FROM OLD.space_id OR NEW.external_id IS DISTINCT FROM OLD.external_id OR NEW.start_at IS DISTINCT FROM OLD.start_at OR NEW.end_at IS DISTINCT FROM OLD.end_at) THEN
   RAISE EXCEPTION 'Support pédagogique non modifiable';
 END IF;
 IF TG_OP='UPDATE' AND OLD.source IS DISTINCT FROM 'pedagogy_v825' AND NEW.source='pedagogy_v825' THEN
   RAISE EXCEPTION 'Une réservation existante ne peut pas être convertie';
 END IF;
 IF NEW.source='pedagogy_v825' AND
    (NEW.status <> 'completed' OR NEW.visibility <> 'private' OR NEW.sms_reminder_enabled OR NEW.activity IS DISTINCT FROM 'mantrailing' OR NEW.capacity IS DISTINCT FROM 1 OR NEW.external_id IS NULL) THEN
   RAISE EXCEPTION 'Support pédagogique privé, terminé, sans rappel';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER aa_v825_guard_pedagogy_session BEFORE INSERT OR UPDATE ON public.sessions FOR EACH ROW EXECUTE FUNCTION public.v825_guard_pedagogy_session();
REVOKE ALL ON FUNCTION public.v825_guard_pedagogy_session() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.v825_guard_pedagogy_participant()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v_source text; v_old_source text;
BEGIN
 SELECT source INTO v_source FROM public.sessions WHERE id=NEW.session_id AND space_id=NEW.space_id;
 IF TG_OP='UPDATE' THEN
  SELECT source INTO v_old_source FROM public.sessions WHERE id=OLD.session_id AND space_id=OLD.space_id;
  IF v_old_source='pedagogy_v825' AND (NEW.session_id IS DISTINCT FROM OLD.session_id OR NEW.client_id IS DISTINCT FROM OLD.client_id OR NEW.dog_id IS DISTINCT FROM OLD.dog_id OR NEW.space_id IS DISTINCT FROM OLD.space_id) THEN RAISE EXCEPTION 'Identité pédagogique non modifiable'; END IF;
 END IF;
 IF v_source='pedagogy_v825' AND
    (NEW.status <> 'present' OR NEW.package_id IS NOT NULL OR NEW.gift_voucher_id IS NOT NULL OR NEW.session_deducted OR NEW.calendar_managed OR NEW.dog_id IS NULL) THEN
   RAISE EXCEPTION 'Piste hors réservation : aucun forfait, bon cadeau ou réservation';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER aa_v825_guard_pedagogy_participant BEFORE INSERT OR UPDATE ON public.session_participants FOR EACH ROW EXECUTE FUNCTION public.v825_guard_pedagogy_participant();
REVOKE ALL ON FUNCTION public.v825_guard_pedagogy_participant() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.save_independent_trail_v825(p_space_id uuid,p_client_id uuid,p_dog_id uuid,p_record jsonb)
RETURNS SETOF public.training_records LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
 v public.training_records; v_saved public.training_records; v_session uuid; v_participant uuid; v_key text;
BEGIN
 -- Respect the existing owner-only private session policies; do not broaden them.
 IF auth.uid() IS NULL OR auth.uid()<>'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid OR NOT EXISTS(
  SELECT 1 FROM public.space_memberships m WHERE m.space_id=p_space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active
 ) THEN RAISE EXCEPTION 'Accès administrateur propriétaire requis'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clients c JOIN public.dogs d ON d.client_id=c.id WHERE c.id=p_client_id AND c.space_id=p_space_id AND c.active AND d.id=p_dog_id AND d.active) THEN
  RAISE EXCEPTION 'Binôme actif introuvable dans cette structure';
 END IF;
 v:=jsonb_populate_record(NULL::public.training_records,p_record);
 IF v.id IS NULL OR v.training_date IS NULL OR v.training_date>(now() AT TIME ZONE 'Europe/Paris')::date OR v.trail_number IS NULL OR v.trail_number<1 THEN RAISE EXCEPTION 'Date passée ou du jour et numéro de piste requis'; END IF;
 IF (v.gpx_dog_path IS NOT NULL AND v.gpx_dog_path !~ ('^'||p_space_id::text||'/[0-9a-f-]{36}/dog\.gpx$')) OR
    (v.gpx_runner_path IS NOT NULL AND v.gpx_runner_path !~ ('^'||p_space_id::text||'/[0-9a-f-]{36}/runner\.gpx$')) THEN RAISE EXCEPTION 'Chemin GPX invalide'; END IF;
 v_key:=p_client_id::text||'/'||p_dog_id::text||'/'||v.training_date::text;
 INSERT INTO public.sessions(space_id,title,activity,start_at,end_at,capacity,status,source,external_id,visibility,sms_reminder_enabled)
 VALUES(p_space_id,'Suivi pédagogique hors réservation','mantrailing',v.training_date::timestamp AT TIME ZONE 'Europe/Paris',(v.training_date+1)::timestamp AT TIME ZONE 'Europe/Paris',1,'completed','pedagogy_v825',v_key,'private',false)
 ON CONFLICT(space_id,source,external_id) DO NOTHING;
 SELECT id INTO v_session FROM public.sessions WHERE space_id=p_space_id AND source='pedagogy_v825' AND external_id=v_key AND status='completed' AND visibility='private';
 IF v_session IS NULL THEN RAISE EXCEPTION 'Support pédagogique non confirmé'; END IF;
 INSERT INTO public.session_participants(space_id,session_id,client_id,dog_id,status,package_id,gift_voucher_id,session_deducted,calendar_managed)
 VALUES(p_space_id,v_session,p_client_id,p_dog_id,'present',NULL,NULL,false,false)
 ON CONFLICT(session_id,dog_id) DO NOTHING;
 SELECT id INTO v_participant FROM public.session_participants WHERE space_id=p_space_id AND session_id=v_session AND client_id=p_client_id AND dog_id=p_dog_id AND status='present' AND package_id IS NULL AND gift_voucher_id IS NULL AND NOT session_deducted;
 IF v_participant IS NULL THEN RAISE EXCEPTION 'Rattachement non confirmé'; END IF;
 -- A retry with the same draft ID is idempotent. Explicit column whitelist.
 INSERT INTO public.training_records(id,participant_id,instructor_id,training_date,trail_number,distance_meters,duration_seconds,trail_age_minutes,location,traceur_name,weather,temperature,wind_direction,wind_speed,blind_type,objectives,result,difficulties_observed,instructor_feedback,next_objectives,private_notes,gpx_dog_path,gpx_runner_path,gpx_dog_distance_m,gpx_runner_distance_m,gpx_dog_duration_s,gpx_runner_duration_s,gpx_dog_speed_kmh,gpx_runner_speed_kmh,gpx_dog_start_at,gpx_runner_start_at,gpx_trail_age_s)
 VALUES(v.id,v_participant,auth.uid(),v.training_date,v.trail_number,v.distance_meters,v.duration_seconds,v.trail_age_minutes,v.location,v.traceur_name,v.weather,v.temperature,v.wind_direction,v.wind_speed,v.blind_type,v.objectives,v.result,v.difficulties_observed,v.instructor_feedback,v.next_objectives,v.private_notes,v.gpx_dog_path,v.gpx_runner_path,v.gpx_dog_distance_m,v.gpx_runner_distance_m,v.gpx_dog_duration_s,v.gpx_runner_duration_s,v.gpx_dog_speed_kmh,v.gpx_runner_speed_kmh,v.gpx_dog_start_at,v.gpx_runner_start_at,v.gpx_trail_age_s)
 ON CONFLICT(id) DO NOTHING;
 SELECT * INTO v_saved FROM public.training_records WHERE id=v.id AND participant_id=v_participant AND instructor_id=auth.uid();
 IF v_saved.id IS NULL OR v_saved.training_date IS DISTINCT FROM v.training_date OR v_saved.trail_number IS DISTINCT FROM v.trail_number OR v_saved.gpx_dog_path IS DISTINCT FROM v.gpx_dog_path OR v_saved.gpx_runner_path IS DISTINCT FROM v.gpx_runner_path THEN RAISE EXCEPTION 'Conflit de piste : aucun remplacement effectué'; END IF;
 RETURN NEXT v_saved;
END $$;
REVOKE ALL ON FUNCTION public.save_independent_trail_v825(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_independent_trail_v825(uuid,uuid,uuid,jsonb) TO authenticated;

-- Preserve the exact existing student authorization predicate; add only shared fields.
CREATE OR REPLACE FUNCTION bdsp_v82_private.my_training(p_space_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',t.id,'training_id',t.id,'space_id',p.space_id,'client_id',c.id,'dog_id',d.id,'dog_name',d.name,
   'session_id',p.session_id,'training_date',t.training_date,'trail_number',t.trail_number,
   'distance_meters',t.distance_meters,'duration_seconds',t.duration_seconds,'trail_age_minutes',t.trail_age_minutes,
   'environment',t.environment,'weather',t.weather,'exercise_type',t.exercise_type,'blind_type',t.blind_type,
   'difficulty',t.difficulty,'objectives',t.objectives,'result',t.result,
   'instructor_feedback',t.instructor_feedback,'next_objectives',t.next_objectives,
   'location',coalesce(t.location,s.location),'traceur_name',t.traceur_name,'temperature',t.temperature,'wind_direction',t.wind_direction,'wind_speed',t.wind_speed
 ) order by t.training_date desc,t.trail_number asc,t.id), '[]'::jsonb)
 from public.training_records t join public.session_participants p on p.id=t.participant_id
 join public.clients c on c.id=p.client_id and c.space_id=p.space_id
 join public.sessions s on s.id=p.session_id and s.space_id=p.space_id
 left join public.dogs d on d.id=p.dog_id and d.client_id=c.id
 where p.space_id=p_space_id and p.status='present'
   and public.can_access_own_client(c.id) and (p.dog_id is null or d.id is not null)
   and exists(select 1 from public.space_memberships m where m.user_id=auth.uid() and m.space_id=p_space_id and m.role='client' and m.active);
$$;
REVOKE ALL ON FUNCTION bdsp_v82_private.my_training(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION bdsp_v82_private.my_training(uuid) TO authenticated;

-- Reservio contact review: create a dossier only, never invite, create a dog,
-- confirm attendance or debit a pass from calendar text. Duplicate guard covers archives.
CREATE OR REPLACE FUNCTION public.create_reservio_client_v825(p_space_id uuid,p_firstname text,p_lastname text,p_email text,p_phone text)
RETURNS SETOF public.clients LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v_email text; v_phone text; v_first text; v_last text;
BEGIN
 IF auth.uid() IS NULL OR auth.uid()<>'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid OR NOT EXISTS(
  SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
  WHERE m.space_id=p_space_id AND s.slug='bdsp' AND m.user_id=auth.uid() AND m.role='admin' AND m.active
 ) THEN RAISE EXCEPTION 'Accès propriétaire BDSP requis'; END IF;
 v_email:=lower(btrim(p_email)); v_phone:=regexp_replace(p_phone,'[^0-9]','','g');
 IF v_phone LIKE '0033%' THEN v_phone:='0'||substr(v_phone,5); ELSIF v_phone LIKE '33%' AND length(v_phone)=11 THEN v_phone:='0'||substr(v_phone,3); END IF;
 v_first:=btrim(p_firstname);v_last:=btrim(p_lastname);
 IF coalesce(v_first,'')='' OR coalesce(v_last,'')='' OR length(v_first)>100 OR length(v_last)>100 OR coalesce(v_email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' OR length(v_email)>254 OR coalesce(v_phone,'') !~ '^[0-9]{8,15}$' THEN RAISE EXCEPTION 'Vérifier identité, courriel et téléphone'; END IF;
 -- Serialize contact-review creations in BDSP to prevent race duplicates.
 PERFORM pg_advisory_xact_lock(hashtextextended('reservio_v825:'||p_space_id::text,0));
 IF EXISTS(SELECT 1 FROM public.clients c WHERE
  lower(btrim(coalesce(c.email,'')))=v_email OR
  (CASE WHEN regexp_replace(coalesce(c.phone,''),'[^0-9]','','g') LIKE '0033%' THEN '0'||substr(regexp_replace(c.phone,'[^0-9]','','g'),5)
        WHEN regexp_replace(coalesce(c.phone,''),'[^0-9]','','g') LIKE '33%' AND length(regexp_replace(c.phone,'[^0-9]','','g'))=11 THEN '0'||substr(regexp_replace(c.phone,'[^0-9]','','g'),3)
        ELSE regexp_replace(coalesce(c.phone,''),'[^0-9]','','g') END)=v_phone OR
  (lower(btrim(c.firstname))=lower(v_first) AND lower(btrim(c.lastname))=lower(v_last))
 ) THEN RAISE EXCEPTION 'Identité déjà connue ou ambiguë : vérifier le dossier existant, y compris les archives'; END IF;
 RETURN QUERY INSERT INTO public.clients(space_id,firstname,lastname,email,phone)
 VALUES(p_space_id,v_first,v_last,v_email,CASE WHEN v_phone ~ '^0[0-9]{9}$' THEN '+33'||substr(v_phone,2) ELSE btrim(p_phone) END) RETURNING *;
END $$;
REVOKE ALL ON FUNCTION public.create_reservio_client_v825(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_reservio_client_v825(uuid,text,text,text,text) TO authenticated;
