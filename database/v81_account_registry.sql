-- V8.1: strictly read-only owner account registry. No invitation, linking,
-- consent or auth mutation. Match the existing prepare_client_account checks.
-- Keep privileged auth.users lookup out of the exposed API schema.
create schema if not exists bdsp_account_private;
revoke all on schema bdsp_account_private from public, anon, authenticated;
grant usage on schema bdsp_account_private to authenticated;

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

revoke all on function bdsp_account_private.client_account_registry(uuid) from public, anon, authenticated;
grant execute on function bdsp_account_private.client_account_registry(uuid) to authenticated;

create or replace function public.get_client_account_registry_v81(p_space_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select bdsp_account_private.client_account_registry(p_space_id);
$$;
revoke all on function public.get_client_account_registry_v81(uuid) from public, anon, authenticated;
grant execute on function public.get_client_account_registry_v81(uuid) to authenticated;
