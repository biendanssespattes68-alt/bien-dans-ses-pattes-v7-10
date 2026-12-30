-- Private, durable GPX inbox, separate from assigned training tracks.
-- Existing Storage objects and training records are not modified.
CREATE TABLE public.gpx_inbox_v819 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id uuid NOT NULL REFERENCES public.spaces(id),
  owner_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  file_name text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 255 AND file_name ~* '[.]gpx$' AND file_name !~ '[[:cntrl:]]'),
  file_hash text NOT NULL CHECK (file_hash ~ '^[0-9a-f]{64}$'),
  byte_size integer NOT NULL CHECK (byte_size BETWEEN 1 AND 2000000),
  content_base64 text NOT NULL CHECK (octet_length(content_base64) <= 2666668),
  received_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gpx_inbox_unique_v819 UNIQUE (space_id, owner_user_id, file_hash),
  CONSTRAINT gpx_inbox_integrity_v819 CHECK (
    octet_length(decode(content_base64, 'base64')) = byte_size
    AND encode(sha256(decode(content_base64, 'base64')), 'hex') = file_hash
  )
);
CREATE INDEX gpx_inbox_scope_v819 ON public.gpx_inbox_v819 (space_id, owner_user_id, received_at DESC, id);
ALTER TABLE public.gpx_inbox_v819 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gpx_inbox_v819 FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.gpx_inbox_v819 TO authenticated;
GRANT INSERT (space_id, file_name, file_hash, byte_size, content_base64) ON public.gpx_inbox_v819 TO authenticated;
CREATE POLICY gpx_inbox_owner_admin_v819 ON public.gpx_inbox_v819 FOR ALL TO authenticated
 USING (
  owner_user_id = (SELECT auth.uid()) AND EXISTS (
   SELECT 1 FROM public.space_memberships m
   WHERE m.space_id = gpx_inbox_v819.space_id AND m.user_id = (SELECT auth.uid())
     AND m.active AND m.role = 'admin'
  )
 )
 WITH CHECK (
  owner_user_id = (SELECT auth.uid()) AND EXISTS (
   SELECT 1 FROM public.space_memberships m
   WHERE m.space_id = gpx_inbox_v819.space_id AND m.user_id = (SELECT auth.uid())
     AND m.active AND m.role = 'admin'
  )
 );
