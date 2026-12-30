-- V8.18: member-only chart projection + explicit, one-time dual-account approval.
-- Existing owner-only roster policies and all personal dossier policies remain unchanged.
BEGIN;
CREATE SCHEMA IF NOT EXISTS bdsp_org_private;
REVOKE ALL ON SCHEMA bdsp_org_private FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA bdsp_org_private TO authenticated;

CREATE TABLE bdsp_org_private.dual_access_approvals (
 profile_id uuid PRIMARY KEY REFERENCES public.organization_profiles_v817(id) ON DELETE CASCADE,
 source_client_id uuid NOT NULL UNIQUE REFERENCES public.clients(id) ON DELETE CASCADE,
 target_space_id uuid NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
 approved_by uuid NOT NULL,
 approved_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz
);
ALTER TABLE bdsp_org_private.dual_access_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bdsp_org_private.dual_access_approvals FROM PUBLIC,anon,authenticated;

CREATE FUNCTION bdsp_org_private.member_chart(p_space_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (
   SELECT 1 FROM public.spaces s
   JOIN public.space_memberships m ON m.space_id=s.id
   JOIN public.clients c ON c.space_id=s.id AND c.user_id=m.user_id
   WHERE s.id=p_space_id AND s.slug IN ('bdsp','ucrpd')
   AND m.user_id=auth.uid() AND m.role='client' AND m.active
   AND c.active AND c.archived_at IS NULL AND NOT c.access_disabled_by_archive
 ) THEN RAISE EXCEPTION 'Accès à cet organigramme non autorisé' USING ERRCODE='42501'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object(
   'space_id',a.space_id,'first_name',p.first_name,'section',a.section,
   'roles',a.roles,'qualifications',a.qualifications,
   'display_order',a.display_order,
   'photo_base64',CASE WHEN NOT p.portrait_opt_out AND
     (NOT p.portrait_back_only OR ph.back_view_confirmed) THEN ph.photo_base64 ELSE NULL END
 ) ORDER BY a.display_order,p.first_name,a.id),'[]'::jsonb) INTO result
 FROM public.organization_affiliations_v817 a
 JOIN public.organization_profiles_v817 p ON p.id=a.profile_id
 LEFT JOIN public.organization_portraits_v817 ph ON ph.id=p.id
 WHERE a.space_id=p_space_id AND a.active;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION bdsp_org_private.member_chart(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION bdsp_org_private.member_chart(uuid) TO authenticated;
CREATE FUNCTION public.get_member_chart_v818(p_space_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT bdsp_org_private.member_chart(p_space_id)
$$;
REVOKE ALL ON FUNCTION public.get_member_chart_v818(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_member_chart_v818(uuid) TO authenticated;

-- One-time approval is separate from the chart's descriptive roles. No implicit
-- invitations, no reactivation and no access to another person's existing dossier.
CREATE FUNCTION bdsp_org_private.activate_approved_dual(p_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r record; n integer:=0; normalized text;
BEGIN
 IF auth.uid() IS NULL OR p_user IS NULL OR
   (auth.uid() IS DISTINCT FROM p_user AND NOT public.organization_owner_v817())
 THEN RAISE EXCEPTION 'Accès non autorisé' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(73264);
 FOR r IN
   SELECT ap.profile_id,ap.source_client_id,ap.target_space_id,c.person_id,
     c.firstname,c.lastname,c.email,c.space_id AS source_space
   FROM bdsp_org_private.dual_access_approvals ap
   JOIN public.organization_profiles_v817 p ON p.id=ap.profile_id AND p.source_client_id=ap.source_client_id
   JOIN public.clients c ON c.id=ap.source_client_id AND c.person_id=p.person_id
   JOIN public.spaces bs ON bs.id=c.space_id AND bs.slug='bdsp'
   JOIN public.spaces us ON us.id=ap.target_space_id AND us.slug='ucrpd'
   JOIN public.organization_affiliations_v817 ba ON ba.profile_id=p.id AND ba.space_id=bs.id AND ba.active
   JOIN public.organization_affiliations_v817 ua ON ua.profile_id=p.id AND ua.space_id=us.id AND ua.active
   WHERE ap.completed_at IS NULL AND c.user_id=p_user AND c.active
   AND c.archived_at IS NULL AND NOT c.access_disabled_by_archive
   FOR UPDATE OF ap,c
 LOOP
   normalized:=lower(trim(r.email));
   IF normalized IS NULL OR normalized !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN CONTINUE; END IF;
   IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=p_user AND lower(trim(u.email))=normalized
       AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until<=now()))
     OR (SELECT count(*) FROM auth.users u WHERE lower(trim(u.email))=normalized)<>1
     OR NOT EXISTS (SELECT 1 FROM public.space_memberships m WHERE m.space_id=r.source_space AND m.user_id=p_user AND m.role='client' AND m.active)
     OR EXISTS (SELECT 1 FROM public.space_memberships m WHERE m.user_id=p_user AND m.role<>'client')
     OR EXISTS (SELECT 1 FROM public.clients x WHERE x.id<>r.source_client_id AND
       ((x.user_id=p_user AND x.person_id IS DISTINCT FROM r.person_id) OR
       (lower(trim(x.email))=normalized AND x.person_id IS DISTINCT FROM r.person_id)))
     OR EXISTS (SELECT 1 FROM public.clients x WHERE x.space_id=r.source_space AND x.id<>r.source_client_id
       AND (x.person_id=r.person_id OR x.user_id=p_user))
   THEN CONTINUE; END IF;
   -- Existing access is left intact. Pending approvals never override a
   -- revoked membership, a manually-created dossier, or an identity conflict.
   IF EXISTS (SELECT 1 FROM public.clients x WHERE x.space_id=r.target_space_id AND
     (x.person_id=r.person_id OR x.user_id=p_user OR lower(trim(x.email))=normalized))
     OR EXISTS (SELECT 1 FROM public.space_memberships m WHERE m.space_id=r.target_space_id AND m.user_id=p_user)
   THEN CONTINUE; END IF;
   INSERT INTO public.clients(space_id,person_id,user_id,firstname,lastname,email)
   VALUES(r.target_space_id,r.person_id,p_user,r.firstname,r.lastname,r.email);
   INSERT INTO public.space_memberships(space_id,user_id,role,active)
   VALUES(r.target_space_id,p_user,'client',true);
   UPDATE bdsp_org_private.dual_access_approvals SET completed_at=now() WHERE profile_id=r.profile_id;
   n:=n+1;
 END LOOP;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION bdsp_org_private.activate_approved_dual(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION bdsp_org_private.activate_own_approved_dual()
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT bdsp_org_private.activate_approved_dual(auth.uid())
$$;
REVOKE ALL ON FUNCTION bdsp_org_private.activate_own_approved_dual() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION bdsp_org_private.activate_own_approved_dual() TO authenticated;
CREATE FUNCTION public.activate_my_approved_dual_v818()
RETURNS integer LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT bdsp_org_private.activate_own_approved_dual()
$$;
REVOKE ALL ON FUNCTION public.activate_my_approved_dual_v818() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.activate_my_approved_dual_v818() TO authenticated;

CREATE FUNCTION bdsp_org_private.approve_dual(p_profile_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r record;
BEGIN
 IF auth.uid() IS NULL OR NOT public.organization_owner_v817() THEN
   RAISE EXCEPTION 'Accès administrateur non autorisé' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(73264);
 SELECT p.id,p.source_client_id,c.user_id,c.person_id,us.id AS target_space
 INTO r FROM public.organization_profiles_v817 p
 JOIN public.clients c ON c.id=p.source_client_id AND c.person_id=p.person_id
 JOIN public.spaces bs ON bs.id=c.space_id AND bs.slug='bdsp'
 JOIN public.organization_affiliations_v817 ba ON ba.profile_id=p.id AND ba.space_id=bs.id AND ba.active
 JOIN public.organization_affiliations_v817 ua ON ua.profile_id=p.id AND ua.active
 JOIN public.spaces us ON us.id=ua.space_id AND us.slug='ucrpd'
 WHERE p.id=p_profile_id AND c.active AND c.archived_at IS NULL AND NOT c.access_disabled_by_archive
 AND c.person_id IS NOT NULL AND (c.user_id IS NULL OR c.user_id<>auth.uid());
 IF NOT FOUND THEN RAISE EXCEPTION 'Double appartenance ou identité BDSP à vérifier.'; END IF;
 IF EXISTS (SELECT 1 FROM public.clients x JOIN public.space_memberships m ON m.space_id=x.space_id AND m.user_id=x.user_id
   WHERE x.space_id=r.target_space AND x.person_id=r.person_id AND x.user_id=r.user_id AND x.active
   AND x.archived_at IS NULL AND NOT x.access_disabled_by_archive AND m.active AND m.role='client')
 THEN RETURN 'already_linked'; END IF;
 IF EXISTS (SELECT 1 FROM public.clients x WHERE x.space_id=r.target_space AND
   (x.person_id=r.person_id OR x.user_id=r.user_id))
   OR EXISTS (SELECT 1 FROM public.space_memberships m WHERE m.space_id=r.target_space AND m.user_id=r.user_id)
 THEN RETURN 'conflict'; END IF;
 INSERT INTO bdsp_org_private.dual_access_approvals(profile_id,source_client_id,target_space_id,approved_by)
 VALUES(r.id,r.source_client_id,r.target_space,auth.uid())
 ON CONFLICT(profile_id) DO NOTHING;
 IF EXISTS (SELECT 1 FROM bdsp_org_private.dual_access_approvals ap WHERE ap.profile_id=r.id AND ap.completed_at IS NOT NULL)
 THEN RETURN 'already_consumed'; END IF;
 IF r.user_id IS NOT NULL AND bdsp_org_private.activate_approved_dual(r.user_id)>0 THEN RETURN 'linked'; END IF;
 RETURN 'pending';
END $$;
REVOKE ALL ON FUNCTION bdsp_org_private.approve_dual(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION bdsp_org_private.approve_dual(uuid) TO authenticated;
CREATE FUNCTION public.approve_org_dual_access_v818(p_profile_id uuid)
RETURNS text LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT bdsp_org_private.approve_dual(p_profile_id)
$$;
REVOKE ALL ON FUNCTION public.approve_org_dual_access_v818(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.approve_org_dual_access_v818(uuid) TO authenticated;
COMMIT;
