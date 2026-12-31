-- V8.29: record explicit owner request for pupil access. A confirmed pupil
-- may finish linking on login; no invitation or access for traceurs by default.
create schema if not exists bdsp_account_private;
revoke all on schema bdsp_account_private from public, anon, authenticated;
grant usage on schema bdsp_account_private to authenticated;
create table if not exists bdsp_account_private.activation_intents_v829 (
 client_id uuid primary key references public.clients(id),
 email text not null,
 person_id uuid not null references public.persons(id),
 requested_by uuid not null references auth.users(id),
 requested_at timestamptz not null default now(),
 completed_at timestamptz
);
alter table bdsp_account_private.activation_intents_v829 enable row level security;
revoke all on bdsp_account_private.activation_intents_v829 from public, anon, authenticated;
create or replace function bdsp_account_private.record_access_intent_v829(p_client_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare c public.clients%rowtype; a jsonb;
begin
 -- This existing procedure checks owner, admin membership, approved request,
 -- matching confirmed identity, archive status and account conflicts.
 a:=public.prepare_client_account(p_client_id);
 select * into strict c from public.clients where id=p_client_id;
 if a->>'status' not in ('invitation_required','confirmation_pending','existing_account','already_linked') then
   raise exception 'État du compte non admissible';
 end if;
 if a->>'status'='already_linked' then return true; end if;
 insert into bdsp_account_private.activation_intents_v829(client_id,email,person_id,requested_by)
 values(c.id,lower(trim(c.email)),c.person_id,auth.uid())
 on conflict(client_id) do update set email=excluded.email,person_id=excluded.person_id,
 requested_by=excluded.requested_by,requested_at=now(),completed_at=null;
 return true;
end $$;
revoke all on function bdsp_account_private.record_access_intent_v829(uuid) from public,anon,authenticated;
grant execute on function bdsp_account_private.record_access_intent_v829(uuid) to authenticated;
create or replace function public.record_access_intent_v829(p_client_id uuid)
returns boolean language sql security invoker set search_path='' as $$
 select bdsp_account_private.record_access_intent_v829(p_client_id)
$$;
revoke all on function public.record_access_intent_v829(uuid) from public,anon,authenticated;
grant execute on function public.record_access_intent_v829(uuid) to authenticated;

create or replace function bdsp_account_private.claim_access_v829()
returns integer language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); mail text; c record; n integer:=0;
begin
 if u is null then raise exception 'Connexion obligatoire' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(73264);
 select lower(trim(email)) into mail from auth.users
 where id=u and email_confirmed_at is not null and deleted_at is null
 and (banned_until is null or banned_until<=now()) and not is_anonymous;
 if mail is null or (select count(*) from auth.users where lower(trim(email))=mail)<>1 then return 0; end if;
 -- Never expand an existing professional account by email association.
 if exists(select 1 from public.space_memberships where user_id=u and role<>'client') then return 0; end if;
 for c in
 select p.client_id,p.person_id,a.space_id,p.requested_by
 from bdsp_account_private.activation_intents_v829 p
 join public.clients a on a.id=p.client_id and a.person_id=p.person_id
 join public.spaces s on s.id=a.space_id
 where p.completed_at is null and p.email=mail and lower(trim(a.email))=mail
 and a.active and a.archived_at is null and not a.access_disabled_by_archive
 and (a.user_id is null or a.user_id=u)
 and exists(select 1 from public.space_memberships m where m.user_id=p.requested_by and m.space_id=a.space_id and m.role='admin' and m.active)
 and exists(select 1 from public.inscription_requests r where r.integrated_client_id=a.id and r.statut='approved'
  and r.consentement_rgpd and r.validated_by is not null and r.date_validation is not null
  and lower(trim(r.structure))=s.slug and lower(trim(r.email))=mail)
 for update of p,a
 loop
   if exists(select 1 from public.clients x where x.id<>c.client_id and
     ((lower(trim(x.email))=mail and x.person_id is distinct from c.person_id)
       or (x.user_id=u and (x.space_id=c.space_id or x.person_id is distinct from c.person_id))
       or (x.space_id=c.space_id and x.person_id=c.person_id)))
     or exists(select 1 from public.space_memberships m where m.user_id=u and m.space_id=c.space_id and (m.role<>'client' or not m.active))
   then continue; end if;
   insert into public.space_memberships(space_id,user_id,role,active) values(c.space_id,u,'client',true)
     on conflict(space_id,user_id) do nothing;
   if not exists(select 1 from public.space_memberships m where m.user_id=u and m.space_id=c.space_id and m.role='client' and m.active)
   then continue; end if;
   update public.clients set user_id=u where id=c.client_id and user_id is null;
   update bdsp_account_private.activation_intents_v829 set completed_at=now() where client_id=c.client_id;
   n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function bdsp_account_private.claim_access_v829() from public,anon,authenticated;
grant execute on function bdsp_account_private.claim_access_v829() to authenticated;
create or replace function public.claim_access_v829()
returns integer language sql security invoker set search_path='' as $$
 select bdsp_account_private.claim_access_v829()
$$;
revoke all on function public.claim_access_v829() from public,anon,authenticated;
grant execute on function public.claim_access_v829() to authenticated;

-- Preserve all existing identity protections. The only new exception is a
-- self-link of a previously empty user_id using a matching, owner-approved
-- access intent and a confirmed account. No change to private notes or IDs.
create or replace function public.protect_client_identity()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.id is distinct from old.id or new.space_id is distinct from old.space_id then
   raise exception 'Modification de la structure ou de l’identifiant interdite';
 end if;
 if new.user_id is distinct from old.user_id or new.private_notes is distinct from old.private_notes or new.reservio_id is distinct from old.reservio_id then
   if not exists(select 1 from public.space_memberships m where m.space_id=old.space_id and m.user_id=auth.uid() and m.role='admin' and m.active)
   and not (
     old.user_id is null and auth.uid() is not null and new.user_id=auth.uid()
     and (to_jsonb(new)-'user_id'-'updated_at')=(to_jsonb(old)-'user_id'-'updated_at')
     and old.active and old.archived_at is null and not old.access_disabled_by_archive
     and exists(select 1 from bdsp_account_private.activation_intents_v829 i
       join auth.users u on u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()) and not u.is_anonymous
       join public.space_memberships m on m.user_id=u.id and m.space_id=old.space_id and m.role='client' and m.active
       where i.client_id=old.id and i.person_id=old.person_id and i.completed_at is null and i.email=lower(trim(old.email)) and i.email=lower(trim(u.email)))
   ) then raise exception 'Modification reservee a un administrateur'; end if;
 end if;
 new.updated_at:=now();
 return new;
end $$;
