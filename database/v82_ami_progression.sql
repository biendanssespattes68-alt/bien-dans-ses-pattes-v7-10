-- V8.2: preserve legacy exams; record evidence of a NEW AMI decision.
-- No historical record is migrated to an AMI level and no qualification is granted.
alter table public.certifications
  add column if not exists ami_grid_reference text,
  add column if not exists ami_score integer,
  add column if not exists ami_min_score integer,
  add column if not exists ami_eliminatory boolean,
  add column if not exists ami_traceur_name text,
  add column if not exists ami_exam_location text,
  add column if not exists ami_recognition_status text,
  add column if not exists ami_submission_date date,
  add column if not exists ami_recognition_date date;

create or replace function public.v82_guard_ami_exam()
returns trigger language plpgsql set search_path='' as $$
declare
  is_ami boolean;
  old_ami boolean;
  evidence_changed boolean := true;
  decision_changed boolean := true;
begin
  -- BDSP only: the other independent structures retain their workflow.
  if not exists(select 1 from public.spaces s where s.id=new.space_id and s.slug='bdsp')
  then return new; end if;
  is_ami := lower(trim(coalesce(new.issuing_organization,'')))='ami'
    or lower(coalesce(new.issuing_organization,'')) like '%alliance mantrailing%';

  if tg_op='UPDATE' then
    old_ami := lower(trim(coalesce(old.issuing_organization,'')))='ami'
      or lower(coalesce(old.issuing_organization,'')) like '%alliance mantrailing%';
    -- EMP and other historical completed awards are immutable as results.
    if not old_ami and old.result in ('passed','failed') then
      if (new.issuing_organization,new.certification_name,new.level,new.result,new.exam_date,new.client_id,new.dog_id,new.space_id)
        is distinct from (old.issuing_organization,old.certification_name,old.level,old.result,old.exam_date,old.client_id,old.dog_id,old.space_id)
      then raise exception 'Diplôme historique conservé : aucune conversion ni nouvelle validation EMP.'; end if;
      return new;
    end if;
    evidence_changed := (new.ami_grid_reference,new.ami_score,new.ami_min_score,new.ami_eliminatory,new.ami_traceur_name,new.ami_exam_location)
       is distinct from (old.ami_grid_reference,old.ami_score,old.ami_min_score,old.ami_eliminatory,old.ami_traceur_name,old.ami_exam_location);
    decision_changed := (new.result,new.level,new.client_id,new.dog_id,new.space_id,new.exam_date,new.issuing_organization)
       is distinct from (old.result,old.level,old.client_id,old.dog_id,old.space_id,old.exam_date,old.issuing_organization);
    if old_ami and old.result in ('passed','failed') and evidence_changed and
       (auth.uid() is distinct from 'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid
       or nullif(trim(new.correction_reason),'') is null
       or trim(new.correction_reason) is not distinct from trim(old.correction_reason))
    then raise exception 'Modification de la grille : nouveau motif de correction obligatoire (propriétaire).'; end if;
  end if;

  if not is_ami then
    if upper(trim(coalesce(new.level,''))) ~ '^(MT[[:space:]]*[1-5]|MT[[:space:]]*OP|IT($|[[:space:]])|EMP)'
       or lower(coalesce(new.issuing_organization,'')) ~ '(^|[^a-z])emp([^a-z]|$)'
       or lower(coalesce(new.certification_name,'')) ~ '(mantrailing|instinct[[:space:]]+test|(^|[^a-z])emp([^a-z]|$))'
    then raise exception 'Nouveaux examens mantrailing : référentiel AMI uniquement.'; end if;
    return new;
  end if;

  if new.level is null or upper(trim(new.level)) not in ('MT1','MT2','MT3','MT4','MT5') then
     raise exception 'Choisir un niveau AMI MT1 à MT5.'; end if;
  if new.ami_score is not null and new.ami_score < 0 or new.ami_min_score is not null and new.ami_min_score < 1 then
     raise exception 'Score ou seuil de la grille invalide.'; end if;

  if new.result in ('passed','failed') and (decision_changed or evidence_changed) then
    if new.dog_id is null or new.exam_date is null or new.exam_date > (now() at time zone 'Europe/Paris')::date
       or nullif(trim(new.ami_grid_reference),'') is null
       or nullif(trim(new.ami_traceur_name),'') is null
       or nullif(trim(new.ami_exam_location),'') is null
       or new.ami_eliminatory is null then
      raise exception 'Renseigner le binôme, la date passée, le traceur, le lieu et la grille officielle avant décision.';
    end if;
    if new.ami_eliminatory=false and (new.ami_score is null or new.ami_min_score is null) then
      raise exception 'Indiquer le score et le seuil de la grille officielle.';
    end if;
    if new.result='passed' and (new.ami_eliminatory is distinct from false
       or new.ami_score is null or new.ami_min_score is null or new.ami_score<new.ami_min_score) then
      raise exception 'Réussite impossible : score insuffisant ou critère éliminatoire.';
    end if;
    if new.result='failed' and new.ami_eliminatory=false and new.ami_score>=new.ami_min_score then
      raise exception 'Résultat incohérent avec le score et les critères renseignés.';
    end if;
  end if;

  if new.ami_recognition_status is not null and new.ami_recognition_status not in ('not_submitted','submitted','recognized') then
    raise exception 'Statut de reconnaissance inconnu.';end if;
  if new.ami_recognition_status in ('submitted','recognized') and
     (new.result<>'passed' or new.ami_submission_date is null or new.exam_date is null
      or new.ami_submission_date<new.exam_date or new.ami_submission_date>(now() at time zone 'Europe/Paris')::date) then
    raise exception 'Transmission à déclarer après réussite, avec une date valide.';
  end if;
  if new.ami_recognition_status='recognized' and
     (new.ami_recognition_date is null or new.ami_recognition_date<new.ami_submission_date
      or new.ami_recognition_date>(now() at time zone 'Europe/Paris')::date) then
    raise exception 'Date de reconnaissance officielle manquante ou invalide.';
  end if;
  return new;
end;$$;
revoke all on function public.v82_guard_ami_exam() from public,anon,authenticated;
create trigger v82_guard_ami_exam before insert or update on public.certifications
for each row execute function public.v82_guard_ami_exam();

-- Read-only explicitly scoped personal training. Never include private notes or file paths.
create schema if not exists bdsp_v82_private;
revoke all on schema bdsp_v82_private from public,anon,authenticated;
grant usage on schema bdsp_v82_private to authenticated;
create or replace function bdsp_v82_private.my_training(p_space_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',t.id,'training_id',t.id,'space_id',p.space_id,'client_id',c.id,'dog_id',d.id,'dog_name',d.name,
   'session_id',p.session_id,'training_date',t.training_date,'trail_number',t.trail_number,
   'distance_meters',t.distance_meters,'duration_seconds',t.duration_seconds,'trail_age_minutes',t.trail_age_minutes,
   'environment',t.environment,'weather',t.weather,'exercise_type',t.exercise_type,'blind_type',t.blind_type,
   'difficulty',t.difficulty,'objectives',t.objectives,'result',t.result,
   'instructor_feedback',t.instructor_feedback,'next_objectives',t.next_objectives
 ) order by t.training_date desc,t.trail_number asc,t.id), '[]'::jsonb)
 from public.training_records t join public.session_participants p on p.id=t.participant_id
 join public.clients c on c.id=p.client_id and c.space_id=p.space_id
 join public.sessions s on s.id=p.session_id and s.space_id=p.space_id
 left join public.dogs d on d.id=p.dog_id and d.client_id=c.id
 where p.space_id=p_space_id and p.status='present'
   and public.can_access_own_client(c.id) and (p.dog_id is null or d.id is not null)
   and exists(select 1 from public.space_memberships m where m.user_id=auth.uid() and m.space_id=p_space_id and m.role='client' and m.active);
$$;
revoke all on function bdsp_v82_private.my_training(uuid) from public,anon,authenticated;
grant execute on function bdsp_v82_private.my_training(uuid) to authenticated;
create or replace function public.get_my_training_v82(p_space_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$select bdsp_v82_private.my_training(p_space_id);$$;
revoke all on function public.get_my_training_v82(uuid) from public,anon,authenticated;
grant execute on function public.get_my_training_v82(uuid) to authenticated;

-- Recognise reserved example domains as non-invitable test records.
create or replace function bdsp_account_private.client_account_registry(p_space_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if auth.uid() is distinct from 'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid
     or not exists (
       select 1 from public.space_memberships m
       where m.space_id = p_space_id and m.user_id = auth.uid()
         and m.role = 'admin' and m.active = true
     )
  then
    raise exception 'Accès non autorisé' using errcode = '42501';
  end if;

  with scoped as (
    select c.id, c.space_id, c.firstname, c.lastname, c.email, c.person_id,
      c.user_id, c.active, c.archived_at, c.access_disabled_by_archive,
      lower(trim(c.email)) as normalized_email, s.slug
    from public.clients c join public.spaces s on s.id = c.space_id
    where c.space_id = p_space_id
  ), checked as (
    select c.*, u.id as auth_id, u.email_confirmed_at, u.invited_at,
      u.last_sign_in_at, u.match_count,
      case
        when not c.active or c.archived_at is not null or c.access_disabled_by_archive then 'inactive'
        when c.person_id is null then 'identity_missing'
        when c.normalized_email is null or c.normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then 'email_invalid'
        when c.normalized_email ~ '@(example\.(com|org|net)|[^@]+\.(invalid|test|localhost))$' then 'email_reserved'
        when c.user_id is null and not exists (
          select 1 from public.inscription_requests r
          where r.integrated_client_id = c.id and r.statut = 'approved'
            and r.consentement_rgpd = true and r.validated_by is not null and r.date_validation is not null
            and lower(trim(r.structure)) = c.slug and lower(trim(r.email)) = c.normalized_email
        ) then 'registration_required'
        when exists (
          select 1 from public.clients other
          where other.id <> c.id and lower(trim(other.email)) = c.normalized_email
            and other.person_id is distinct from c.person_id
        ) then 'email_shared'
        when u.match_count > 1 then 'account_conflict'
        when c.user_id is not null and c.user_id is distinct from u.id then 'account_conflict'
        when u.id is not null and exists (
          select 1 from public.clients other where other.user_id = u.id and other.id <> c.id
            and (other.space_id = c.space_id or other.person_id is distinct from c.person_id)
        ) then 'identity_conflict'
        when u.id is not null and exists (
          select 1 from public.space_memberships m
          where m.user_id = u.id and m.space_id = c.space_id
            and (m.role is distinct from 'client' or m.active is distinct from true)
        ) then 'role_conflict'
        when u.id is not null and exists (
          select 1 from public.space_memberships m where m.user_id = u.id and m.role is distinct from 'client'
        ) and not exists (
          select 1 from public.clients other where other.user_id = u.id and other.person_id = c.person_id
        ) then 'role_conflict'
        when c.user_id is not null and not exists (
          select 1 from public.space_memberships m
          where m.space_id = c.space_id and m.user_id = c.user_id and m.role = 'client' and m.active = true
        ) then 'role_conflict'
        when u.deleted_at is not null or u.banned_until > now() then 'account_blocked'
        when u.id is null then 'invitation_required'
        when u.email_confirmed_at is null then 'confirmation_pending'
        when c.user_id = u.id then 'already_linked'
        else 'existing_account'
      end as status
    from scoped c
    left join lateral (
      select a.id, a.email_confirmed_at, a.invited_at, a.last_sign_in_at,
        a.deleted_at, a.banned_until, count(*) over() as match_count
      from auth.users a where lower(trim(a.email)) = c.normalized_email
      order by a.id limit 1
    ) u on true
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'space_id', space_id, 'firstname', firstname, 'lastname', lastname,
    'email', email, 'status', status,
    'invited_at', case when status in ('already_linked','confirmation_pending','existing_account') then invited_at end,
    'confirmed_at', case when status in ('already_linked','existing_account') then email_confirmed_at end,
    'last_sign_in_at', case when status = 'already_linked' then last_sign_in_at end
  ) order by lower(coalesce(lastname,'')),lower(coalesce(firstname,'')),id), '[]'::jsonb)
  into result from checked;
  return result;
end;
$$;

