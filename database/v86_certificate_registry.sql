-- V8.6: read-only administrative metadata. No changes to grants on tables,
-- files, certificates, RLS or account associations.
BEGIN;
CREATE FUNCTION public.get_certificate_registry_v86(p_space_id uuid)
RETURNS TABLE(
 certification_id uuid, space_id uuid, client_id uuid, dog_id uuid,
 holder_name text, dog_name text, certification_name text,
 issuing_organization text, level text, exam_date date,
 result text, client_active boolean, has_pdf boolean, pdf_added_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
BEGIN
 IF auth.uid() IS DISTINCT FROM 'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid
 OR NOT EXISTS (
   SELECT 1 FROM public.space_memberships m
   WHERE m.space_id=p_space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active
 ) THEN
   RAISE EXCEPTION 'Accès au registre non autorisé' USING ERRCODE='42501';
 END IF;
 RETURN QUERY
 SELECT e.id,e.space_id,e.client_id,e.dog_id,
   concat_ws(' ',c.firstname,c.lastname),d.name,e.certification_name,
   e.issuing_organization,e.level,e.exam_date,e.result,
   (c.active AND c.archived_at IS NULL),o.id IS NOT NULL,o.created_at
 FROM public.certifications e
 JOIN public.clients c ON c.id=e.client_id AND c.space_id=e.space_id
 LEFT JOIN public.dogs d ON d.id=e.dog_id AND d.client_id=c.id
 LEFT JOIN storage.objects o ON o.bucket_id='student-certificates'
   AND o.name=e.space_id::text||'/'||e.client_id::text||'/'||e.id::text||'/'||coalesce(e.dog_id::text,'conducteur')||'/certificate.pdf'
 WHERE e.space_id=p_space_id AND e.result='passed' AND (e.dog_id IS NULL OR d.id IS NOT NULL)
 ORDER BY e.exam_date DESC NULLS LAST,e.id;
END;
$$;
REVOKE ALL ON FUNCTION public.get_certificate_registry_v86(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_certificate_registry_v86(uuid) TO authenticated;
COMMIT;
