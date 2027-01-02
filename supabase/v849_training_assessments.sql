-- V8.49 — new private internal training tables only. No changes to existing rows.
begin;
create table public.training_candidates_v849 (
 id uuid primary key default gen_random_uuid(),
 space_id uuid not null references public.spaces(id),
 course text not null check (course in ('traceur','instructeur')),
 candidate_name text not null check (char_length(btrim(candidate_name)) between 1 and 120 and candidate_name !~ '[[:cntrl:]]'),
 started_on date not null,
 created_at timestamptz not null default now(),
 unique (space_id,id,course)
);
create table public.training_assessments_v849 (
 id uuid primary key default gen_random_uuid(),
 space_id uuid not null,
 candidate_id uuid not null,
 course text not null check(course in ('traceur','instructeur')),
 observed_on date not null,
 theory text not null check(theory in ('NA','EC','A','NO')),
 ratings text[] not null,
 evidence text not null check(char_length(btrim(evidence)) between 1 and 3000),
 next_steps text not null default '' check(char_length(next_steps)<=2000),
 sessions_completed integer,
 minimum_complete boolean not null default false,
 decision text not null check(decision in ('consolidation','non_validated','validated')),
 created_at timestamptz not null default now(),
 foreign key (space_id,candidate_id,course) references public.training_candidates_v849(space_id,id,course),
 check (array_ndims(ratings)=1 and array_lower(ratings,1)=1 and array_position(ratings,null) is null
   and ratings <@ array['NA','EC','A','NO']::text[]
   and cardinality(ratings)=case when course='traceur' then 10 else 19 end),
 check ((course='traceur' and sessions_completed is not null and sessions_completed between 0 and 10
    and minimum_complete=(sessions_completed=10)) or (course='instructeur' and sessions_completed is null)),
 check (decision<>'validated' or (theory='A' and minimum_complete and ratings <@ array['A']::text[]))
);
create index training_assessments_v849_candidate_idx on public.training_assessments_v849(space_id,candidate_id,observed_on desc,created_at desc);
alter table public.training_candidates_v849 enable row level security;
alter table public.training_assessments_v849 enable row level security;
revoke all on public.training_candidates_v849,public.training_assessments_v849 from public,anon,authenticated;
grant select,insert on public.training_candidates_v849,public.training_assessments_v849 to authenticated;
-- Column-level INSERT grants prevent spoofing the server timestamp.
revoke insert on public.training_candidates_v849,public.training_assessments_v849 from authenticated;
grant insert(id,space_id,course,candidate_name,started_on) on public.training_candidates_v849 to authenticated;
grant insert(id,space_id,candidate_id,course,observed_on,theory,ratings,evidence,next_steps,sessions_completed,minimum_complete,decision) on public.training_assessments_v849 to authenticated;
create policy training_candidates_owner_read_v849 on public.training_candidates_v849 for select to authenticated using (
 (select auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid and exists (
 select 1 from public.space_memberships m join public.spaces s on s.id=m.space_id
 where m.space_id=training_candidates_v849.space_id and m.user_id=(select auth.uid()) and m.role='admin' and m.active and s.slug='bdsp')
);
create policy training_candidates_owner_insert_v849 on public.training_candidates_v849 for insert to authenticated with check (
 (select auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid and exists (
 select 1 from public.space_memberships m join public.spaces s on s.id=m.space_id
 where m.space_id=training_candidates_v849.space_id and m.user_id=(select auth.uid()) and m.role='admin' and m.active and s.slug='bdsp')
 and started_on <= (now() at time zone 'Europe/Paris')::date
);
create policy training_assessments_owner_read_v849 on public.training_assessments_v849 for select to authenticated using (
 (select auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid and exists (
 select 1 from public.space_memberships m join public.spaces s on s.id=m.space_id
 where m.space_id=training_assessments_v849.space_id and m.user_id=(select auth.uid()) and m.role='admin' and m.active and s.slug='bdsp')
);
create policy training_assessments_owner_insert_v849 on public.training_assessments_v849 for insert to authenticated with check (
 (select auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid and exists (
 select 1 from public.space_memberships m join public.spaces s on s.id=m.space_id
 where m.space_id=training_assessments_v849.space_id and m.user_id=(select auth.uid()) and m.role='admin' and m.active and s.slug='bdsp')
 and observed_on <= (now() at time zone 'Europe/Paris')::date
 and exists (select 1 from public.training_candidates_v849 c where c.id=candidate_id and c.space_id=training_assessments_v849.space_id
 and c.course=training_assessments_v849.course and observed_on>=c.started_on
 and (training_assessments_v849.course<>'instructeur' or not minimum_complete or observed_on>= (c.started_on+interval '2 months')::date))
);
commit;
