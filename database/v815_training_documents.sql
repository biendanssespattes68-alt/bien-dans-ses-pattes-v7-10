-- Private BDSP training-document catalogue; original files use the existing
-- integrity-checked reference version/chunk tables. No private URLs in Git.
BEGIN;
CREATE TABLE public.training_documents_v815 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 space_id uuid NOT NULL REFERENCES public.spaces(id),
 course text NOT NULL CHECK(course IN ('instructeur','traceur','educateur')),
 doc_key text GENERATED ALWAYS AS ('course_'||course||'_'||replace(id::text,'-','')) STORED,
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 180 AND title !~ '[[:cntrl:]]'),
 source_url text CHECK(source_url IS NULL OR (length(source_url)<=2000 AND source_url ~ '^https://(www[.]canva[.]com|docs[.]google[.]com|drive[.]google[.]com)/[^[:space:][:cntrl:]]+$' AND position(chr(92) in source_url)=0)),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(space_id,doc_key)
);
CREATE INDEX training_documents_v815_scope_idx ON public.training_documents_v815(space_id,course,title,id);
ALTER TABLE public.training_documents_v815 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.training_documents_v815 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.training_documents_v815 TO authenticated;
GRANT INSERT(space_id,course,title,source_url), UPDATE(title,source_url) ON public.training_documents_v815 TO authenticated;
CREATE POLICY training_documents_owner_v815 ON public.training_documents_v815 FOR ALL TO authenticated USING (
 (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS (
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=training_documents_v815.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'))
 WITH CHECK (
 (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS (
 SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id
 WHERE m.space_id=training_documents_v815.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'));
CREATE FUNCTION public.training_documents_stamp_v815() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 BEGIN NEW.updated_at=clock_timestamp(); RETURN NEW; END $$;
CREATE TRIGGER training_documents_stamp_v815 BEFORE UPDATE ON public.training_documents_v815 FOR EACH ROW EXECUTE FUNCTION public.training_documents_stamp_v815();
REVOKE ALL ON FUNCTION public.training_documents_stamp_v815() FROM PUBLIC,anon,authenticated;
ALTER TABLE public.ami_reference_versions_v812
 DROP CONSTRAINT ami_reference_versions_v812_doc_key_check,
 ADD CONSTRAINT ami_reference_versions_v812_doc_key_check CHECK(
 doc_key IN ('mt3','charte','passerelles','formation') OR doc_key ~ '^course_(instructeur|traceur|educateur)_[0-9a-f]{32}$'
 );
CREATE FUNCTION public.training_reference_scope_v815() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 BEGIN
 IF NEW.doc_key LIKE 'course_%' AND NOT EXISTS (
 SELECT 1 FROM public.training_documents_v815 d WHERE d.space_id=NEW.space_id AND d.doc_key=NEW.doc_key)
 THEN RAISE EXCEPTION 'Document de formation absent ou hors structure'; END IF;
 RETURN NEW;
 END $$;
CREATE TRIGGER training_reference_scope_v815 BEFORE INSERT ON public.ami_reference_versions_v812 FOR EACH ROW EXECUTE FUNCTION public.training_reference_scope_v815();
REVOKE ALL ON FUNCTION public.training_reference_scope_v815() FROM PUBLIC,anon,authenticated;
COMMIT;
