-- Private existing profile storage, narrow RPCs for student access. No data migration.
BEGIN;
CREATE OR REPLACE FUNCTION public.get_profile_photo_targets_v8(p_space_id uuid,p_client_id uuid)
RETURNS TABLE(kind text,target_id uuid,display_name text,photo_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 WITH owned AS (
  SELECT c.* FROM public.clients c
  WHERE c.id=p_client_id AND c.space_id=p_space_id
    AND auth.uid() IS NOT NULL
    AND (public.can_access_own_client(c.id) OR EXISTS (
      SELECT 1 FROM public.space_memberships m WHERE m.space_id=c.space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active
    ))
 )
 SELECT 'person'::text,c.person_id,concat_ws(' ',c.firstname,c.lastname),p.photo_path
 FROM owned c LEFT JOIN public.person_profile_photos p ON p.person_id=c.person_id
 WHERE c.person_id IS NOT NULL AND public.can_manage_person_photo(c.person_id)
 UNION ALL
 SELECT 'dog'::text,d.id,d.name,d.photo_url FROM owned c JOIN public.dogs d ON d.client_id=c.id
 WHERE d.active AND public.can_manage_dog_photo(d.id)
$$;
REVOKE ALL ON FUNCTION public.get_profile_photo_targets_v8(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_profile_photo_targets_v8(uuid,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.set_profile_photo_v8(p_space_id uuid,p_client_id uuid,p_kind text,p_target_id uuid,p_path text,p_previous_path text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_old text; v_prefix text;
BEGIN
 IF p_kind NOT IN ('person','dog') OR auth.uid() IS NULL THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE='42501'; END IF;
 -- Serialize concurrent replacements for the same target, then recheck permissions and old value.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_kind||':'||p_target_id::text,0));
 SELECT t.photo_path INTO v_old FROM public.get_profile_photo_targets_v8(p_space_id,p_client_id) t WHERE t.kind=p_kind AND t.target_id=p_target_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE='42501'; END IF;
 IF v_old IS DISTINCT FROM p_previous_path THEN RAISE EXCEPTION 'La photo a changé. Actualise le profil.' USING ERRCODE='40001'; END IF;
 v_prefix:=CASE p_kind WHEN 'person' THEN 'persons/' ELSE 'dogs/' END||p_target_id::text||'/';
 IF p_path IS NOT NULL AND (
   p_path !~ ('^'||v_prefix||'[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$')
   OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='profile-photos' AND o.name=p_path)
 ) THEN RAISE EXCEPTION 'Fichier photo invalide'; END IF;
 IF p_kind='person' THEN
   IF p_path IS NULL THEN DELETE FROM public.person_profile_photos WHERE person_id=p_target_id;
   ELSE INSERT INTO public.person_profile_photos(person_id,photo_path,updated_by) VALUES(p_target_id,p_path,auth.uid())
     ON CONFLICT(person_id) DO UPDATE SET photo_path=excluded.photo_path,updated_at=now(),updated_by=auth.uid();
   END IF;
 ELSE UPDATE public.dogs SET photo_url=p_path WHERE id=p_target_id; END IF;
 RETURN true;
END
$$;
REVOKE ALL ON FUNCTION public.set_profile_photo_v8(uuid,uuid,text,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_profile_photo_v8(uuid,uuid,text,uuid,text,text) TO authenticated;
COMMIT;
