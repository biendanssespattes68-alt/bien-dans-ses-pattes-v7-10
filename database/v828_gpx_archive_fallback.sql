-- Private GPX emergency archive, only from an already verified inbox original.
-- Storage remains the primary path. Never insert into storage.objects manually.
BEGIN;
CREATE TABLE public.gpx_archive_fallback_v828 (
 object_path text PRIMARY KEY,
 space_id uuid NOT NULL REFERENCES public.spaces(id),
 owner_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
 file_hash text NOT NULL CHECK(file_hash ~ '^[0-9a-f]{64}$'),
 byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 2000000),
 content_base64 text NOT NULL CHECK(length(content_base64)<=2666672),
 archived_at timestamptz NOT NULL DEFAULT now(),
 CHECK(octet_length(decode(content_base64,'base64'))=byte_size),
 CHECK(encode(sha256(decode(content_base64,'base64')),'hex')=file_hash),
 CHECK(object_path IN (
  space_id::text||'/'||substr(file_hash,1,8)||'-'||substr(file_hash,9,4)||'-4'||substr(file_hash,14,3)||'-8'||substr(file_hash,18,3)||'-'||substr(file_hash,21,12)||'/dog.gpx',
  space_id::text||'/'||substr(file_hash,1,8)||'-'||substr(file_hash,9,4)||'-4'||substr(file_hash,14,3)||'-8'||substr(file_hash,18,3)||'-'||substr(file_hash,21,12)||'/runner.gpx',
  space_id::text||'/personal/'||substr(file_hash,1,8)||'-'||substr(file_hash,9,4)||'-4'||substr(file_hash,14,3)||'-8'||substr(file_hash,18,3)||'-'||substr(file_hash,21,12)||'/dog.gpx',
  space_id::text||'/personal/'||substr(file_hash,1,8)||'-'||substr(file_hash,9,4)||'-4'||substr(file_hash,14,3)||'-8'||substr(file_hash,18,3)||'-'||substr(file_hash,21,12)||'/runner.gpx'
 ))
);
CREATE INDEX gpx_archive_fallback_scope_v828 ON public.gpx_archive_fallback_v828(space_id,archived_at);
ALTER TABLE public.gpx_archive_fallback_v828 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gpx_archive_fallback_v828 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.gpx_archive_fallback_v828 TO authenticated;
GRANT INSERT(object_path,space_id,file_hash,byte_size,content_base64) ON public.gpx_archive_fallback_v828 TO authenticated;
CREATE POLICY gpx_fallback_select_v828 ON public.gpx_archive_fallback_v828 FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=gpx_archive_fallback_v828.space_id AND m.user_id=(SELECT auth.uid()) AND m.active AND m.role='admin'
 AND (split_part(object_path,'/',2)<>'personal' OR (s.slug='bdsp' AND (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND owner_user_id=(SELECT auth.uid())))));
CREATE POLICY gpx_fallback_insert_v828 ON public.gpx_archive_fallback_v828 FOR INSERT TO authenticated
 WITH CHECK(owner_user_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=gpx_archive_fallback_v828.space_id AND m.user_id=(SELECT auth.uid()) AND m.active AND m.role='admin'
 AND (split_part(object_path,'/',2)<>'personal' OR (s.slug='bdsp' AND (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid)))
 AND EXISTS(SELECT 1 FROM public.gpx_inbox_v819 g WHERE g.space_id=gpx_archive_fallback_v828.space_id AND g.owner_user_id=(SELECT auth.uid()) AND g.file_hash=gpx_archive_fallback_v828.file_hash AND g.byte_size=gpx_archive_fallback_v828.byte_size AND g.content_base64=gpx_archive_fallback_v828.content_base64));
CREATE OR REPLACE FUNCTION public.archive_gpx_fallback_v828(p_space_id uuid,p_object_path text,p_file_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g public.gpx_inbox_v819; v public.gpx_archive_fallback_v828;
BEGIN
 SELECT * INTO v FROM public.gpx_archive_fallback_v828 WHERE object_path=p_object_path AND space_id=p_space_id;
 IF FOUND THEN
  IF v.file_hash<>p_file_hash THEN RAISE EXCEPTION 'Archive GPX incompatible'; END IF;
  RETURN true;
 END IF;
 SELECT * INTO g FROM public.gpx_inbox_v819 WHERE space_id=p_space_id AND owner_user_id=auth.uid() AND file_hash=p_file_hash;
 IF NOT FOUND THEN RAISE EXCEPTION 'Original GPX absent de la réception'; END IF;
 INSERT INTO public.gpx_archive_fallback_v828(object_path,space_id,file_hash,byte_size,content_base64)
 VALUES(p_object_path,p_space_id,g.file_hash,g.byte_size,g.content_base64) ON CONFLICT DO NOTHING;
 SELECT * INTO v FROM public.gpx_archive_fallback_v828 WHERE object_path=p_object_path AND space_id=p_space_id;
 IF NOT FOUND OR v.file_hash<>g.file_hash OR v.byte_size<>g.byte_size THEN RAISE EXCEPTION 'Archive GPX de secours non confirmée'; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.archive_gpx_fallback_v828(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.archive_gpx_fallback_v828(uuid,text,text) TO authenticated;
COMMIT;
