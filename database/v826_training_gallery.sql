-- Add a separate, owner-only course for the certifying instructor path.
-- AMI PDF remains in its existing slot ('formation'); no file duplication.
BEGIN;
ALTER TABLE public.training_documents_v815
 DROP CONSTRAINT training_documents_v815_course_check,
 ADD CONSTRAINT training_documents_v815_course_check CHECK(course IN ('instructeur','certifiant','traceur','educateur'));
ALTER TABLE public.training_documents_v815
 DROP CONSTRAINT training_documents_v815_source_url_check,
 ADD CONSTRAINT training_documents_v815_source_url_check CHECK(
  source_url IS NULL OR (length(source_url)<=2000 AND position(chr(92) in source_url)=0 AND (
   source_url ~ '^https://(www[.]canva[.]com|docs[.]google[.]com|drive[.]google[.]com)/[^[:space:][:cntrl:]]+$'
   OR source_url IN (
    'https://www.bien-dans-ses-pattes.com/centre-de-formation/formation-instructeur',
    'https://www.bien-dans-ses-pattes.com/centre-de-formation/programme-p%C3%A9dagogique',
    'https://www.bien-dans-ses-pattes.com/centre-de-formation/formation-traceur',
    'https://www.bien-dans-ses-pattes.com/formation-%C3%A9ducateur-canin'
   )
  ))
 );
ALTER TABLE public.ami_reference_versions_v812
 DROP CONSTRAINT ami_reference_versions_v812_doc_key_check,
 ADD CONSTRAINT ami_reference_versions_v812_doc_key_check CHECK(
  doc_key IN ('mt3','charte','passerelles','formation') OR doc_key ~ '^course_(instructeur|certifiant|traceur|educateur)_[0-9a-f]{32}$'
 );

-- The upload policy requires a pending metadata row. Only after the object's
-- confirmed arrival may the administrator-owner automatically approve it.
-- Invoker rights preserve all existing table and storage RLS policies.
CREATE OR REPLACE FUNCTION public.approve_own_gallery_upload_v826(p_space_id uuid,p_album_id uuid,p_media_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE f public.media_files; a public.media_albums;
BEGIN
 IF auth.uid() IS NULL OR auth.uid()<>'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid OR NOT EXISTS(
  SELECT 1 FROM public.space_memberships m WHERE m.space_id=p_space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active
 ) THEN RAISE EXCEPTION 'Accès propriétaire administrateur requis'; END IF;
 SELECT * INTO a FROM public.media_albums WHERE id=p_album_id AND space_id=p_space_id AND active FOR SHARE;
 IF a.id IS NULL THEN RAISE EXCEPTION 'Album absent ou archivé'; END IF;
 SELECT * INTO f FROM public.media_files WHERE id=p_media_id AND space_id=p_space_id AND album_id=p_album_id AND uploaded_by=auth.uid() AND withdrawn_at IS NULL FOR UPDATE;
 IF f.id IS NULL OR f.storage_type<>'supabase' OR f.media_type NOT IN ('photo','video') OR f.file_size IS NULL OR f.file_size<1 OR f.file_path IS DISTINCT FROM p_space_id::text||'/'||p_album_id::text||'/'||auth.uid()::text||'/'||p_media_id::text THEN
  RAISE EXCEPTION 'Dépôt absent ou hors périmètre';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='mantrailing-media' AND o.name=f.file_path AND (o.metadata->>'size' IS NULL OR o.metadata->>'size'=f.file_size::text)) THEN RAISE EXCEPTION 'Fichier non confirmé dans le stockage'; END IF;
 IF f.moderation_status='approved' THEN RETURN true; END IF;
 IF f.moderation_status<>'pending' THEN RAISE EXCEPTION 'Média déjà modéré'; END IF;
 UPDATE public.media_files
 SET moderation_status='approved', publication_authorized=(a.visibility='members' AND f.client_id IS NULL)
 WHERE id=f.id AND space_id=p_space_id AND album_id=p_album_id AND uploaded_by=auth.uid() AND withdrawn_at IS NULL AND moderation_status='pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'Validation non confirmée'; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.approve_own_gallery_upload_v826(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.approve_own_gallery_upload_v826(uuid,uuid,uuid) TO authenticated;
COMMIT;
