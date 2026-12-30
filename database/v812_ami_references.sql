-- Private AMI reference library. All PDF bytes are uploaded separately, never
-- included in this migration or the public Pages repository.
BEGIN;
CREATE TABLE public.ami_reference_sources_v812 (
 space_id uuid NOT NULL REFERENCES public.spaces(id),
 doc_key text NOT NULL CHECK (doc_key IN ('mt3','charte','passerelles','formation')),
 source_url text CHECK (source_url LIKE 'https://www.canva.com/%'),
 PRIMARY KEY(space_id,doc_key)
);
CREATE TABLE public.ami_reference_versions_v812 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 space_id uuid NOT NULL REFERENCES public.spaces(id),
 doc_key text NOT NULL CHECK (doc_key IN ('mt3','charte','passerelles','formation')),
 file_name text NOT NULL CHECK (length(file_name) BETWEEN 5 AND 240 AND lower(right(file_name,4))='.pdf' AND file_name !~ '[[:cntrl:]]' AND position('/' in file_name)=0 AND position(chr(92) in file_name)=0),
 size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 5 AND 20971520),
 sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
 chunk_count integer NOT NULL CHECK (chunk_count=(size_bytes+262143)/262144),
 created_at timestamptz NOT NULL DEFAULT now(),
 published boolean NOT NULL DEFAULT false,
 published_at timestamptz
);
CREATE INDEX ami_reference_versions_v812_scope_idx ON public.ami_reference_versions_v812(space_id,doc_key,published_at DESC);
CREATE TABLE public.ami_reference_chunks_v812 (
 version_id uuid NOT NULL REFERENCES public.ami_reference_versions_v812(id),
 ordinal integer NOT NULL CHECK(ordinal>=0 AND ordinal<80),
 data text NOT NULL CHECK(length(data) BETWEEN 4 AND 349528 AND data ~ '^[A-Za-z0-9+/]+={0,2}$'),
 PRIMARY KEY(version_id,ordinal)
);
ALTER TABLE public.ami_reference_sources_v812 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ami_reference_versions_v812 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ami_reference_chunks_v812 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ami_reference_sources_v812,public.ami_reference_versions_v812,public.ami_reference_chunks_v812 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ami_reference_sources_v812,public.ami_reference_versions_v812,public.ami_reference_chunks_v812 TO authenticated;
GRANT INSERT(space_id,doc_key,file_name,size_bytes,sha256,chunk_count) ON public.ami_reference_versions_v812 TO authenticated;
GRANT UPDATE(published) ON public.ami_reference_versions_v812 TO authenticated;
GRANT INSERT(version_id,ordinal,data) ON public.ami_reference_chunks_v812 TO authenticated;
-- Access mirrors the existing BDSP owner-only workspace. No student, instructor,
-- other structure or other administrator inherits access.
CREATE POLICY ami_source_owner_v812 ON public.ami_reference_sources_v812 FOR SELECT TO authenticated USING (
 (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS (
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=ami_reference_sources_v812.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'));
CREATE POLICY ami_version_owner_v812 ON public.ami_reference_versions_v812 FOR ALL TO authenticated USING (
 (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS (
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=ami_reference_versions_v812.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'))
 WITH CHECK (
 (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS (
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=ami_reference_versions_v812.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'));
CREATE POLICY ami_chunk_read_v812 ON public.ami_reference_chunks_v812 FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.ami_reference_versions_v812 v WHERE v.id=version_id));
CREATE POLICY ami_chunk_insert_v812 ON public.ami_reference_chunks_v812 FOR INSERT TO authenticated WITH CHECK (
 EXISTS (SELECT 1 FROM public.ami_reference_versions_v812 v WHERE v.id=version_id AND NOT v.published AND ordinal<v.chunk_count));
-- Serialize each insertion with publication; no adding bytes after validation.
CREATE FUNCTION public.ami_reference_chunk_guard_v812() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 DECLARE v public.ami_reference_versions_v812%ROWTYPE;
 BEGIN
 SELECT * INTO v FROM public.ami_reference_versions_v812 WHERE id=NEW.version_id FOR UPDATE;
 IF NOT FOUND OR v.published OR NEW.ordinal>=v.chunk_count THEN RAISE EXCEPTION 'Version indisponible ou déjà validée'; END IF;
 IF octet_length(decode(NEW.data,'base64'))<>least(262144,v.size_bytes-NEW.ordinal*262144) THEN RAISE EXCEPTION 'Bloc PDF invalide'; END IF;
 RETURN NEW;
 END $$;
CREATE TRIGGER ami_reference_chunk_guard_v812 BEFORE INSERT ON public.ami_reference_chunks_v812 FOR EACH ROW EXECUTE FUNCTION public.ami_reference_chunk_guard_v812();
CREATE FUNCTION public.ami_reference_publish_guard_v812() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 DECLARE b bytea; n integer;
 BEGIN
 IF OLD.published OR NOT NEW.published THEN RAISE EXCEPTION 'Version déjà validée ou transition invalide'; END IF;
 SELECT count(*)::integer,string_agg(decode(c.data,'base64'),''::bytea ORDER BY c.ordinal) INTO n,b
 FROM public.ami_reference_chunks_v812 c WHERE c.version_id=OLD.id;
 IF n<>OLD.chunk_count OR b IS NULL OR octet_length(b)<>OLD.size_bytes OR substring(b from 1 for 5)<>convert_to('%PDF-','UTF8') OR encode(sha256(b),'hex')<>OLD.sha256 THEN
 RAISE EXCEPTION 'PDF incomplet ou empreinte incorrecte'; END IF;
 NEW.published_at=now();
 RETURN NEW;
 END $$;
CREATE TRIGGER ami_reference_publish_guard_v812 BEFORE UPDATE OF published ON public.ami_reference_versions_v812 FOR EACH ROW EXECUTE FUNCTION public.ami_reference_publish_guard_v812();
REVOKE ALL ON FUNCTION public.ami_reference_chunk_guard_v812(),public.ami_reference_publish_guard_v812() FROM PUBLIC,anon,authenticated;
COMMIT;
