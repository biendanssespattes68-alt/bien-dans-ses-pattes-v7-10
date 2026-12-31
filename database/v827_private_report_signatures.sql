-- Private, versioned signature scans and per-report validation. No public image URL.
BEGIN;
CREATE TABLE public.report_signature_assets_v827 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 space_id uuid NOT NULL REFERENCES public.spaces(id),
 owner_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
 png_base64 text NOT NULL CHECK(length(png_base64) BETWEEN 24 AND 1000000 AND png_base64 ~ '^[A-Za-z0-9+/]+={0,2}$' AND substring(decode(png_base64,'base64') FROM 1 FOR 8)=decode('89504e470d0a1a0a','hex')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(space_id,owner_user_id,id)
);
CREATE INDEX report_signature_assets_scope_v827 ON public.report_signature_assets_v827(space_id,owner_user_id,created_at DESC);
CREATE TABLE public.report_validations_v827 (
 space_id uuid NOT NULL REFERENCES public.spaces(id),
 owner_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
 report_key text NOT NULL CHECK(report_key ~ '^[0-9a-f]{64}$'),
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[0-9a-f]{64}$'),
 signature_id uuid NOT NULL,
 signed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(space_id,owner_user_id,report_key),
 FOREIGN KEY(space_id,owner_user_id,signature_id) REFERENCES public.report_signature_assets_v827(space_id,owner_user_id,id)
);
ALTER TABLE public.report_signature_assets_v827 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_validations_v827 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_signature_assets_v827,public.report_validations_v827 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.report_signature_assets_v827,public.report_validations_v827 TO authenticated;
GRANT INSERT(space_id,png_base64) ON public.report_signature_assets_v827 TO authenticated;
GRANT INSERT(space_id,report_key,fingerprint,signature_id) ON public.report_validations_v827 TO authenticated;
GRANT UPDATE(fingerprint,signature_id,signed_at) ON public.report_validations_v827 TO authenticated;
GRANT DELETE ON public.report_validations_v827 TO authenticated;
CREATE POLICY report_signature_owner_v827 ON public.report_signature_assets_v827 FOR ALL TO authenticated
 USING(owner_user_id=(SELECT auth.uid()) AND (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS(SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id WHERE m.space_id=report_signature_assets_v827.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'))
 WITH CHECK(owner_user_id=(SELECT auth.uid()) AND (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS(SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id WHERE m.space_id=report_signature_assets_v827.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'));
CREATE POLICY report_validation_owner_v827 ON public.report_validations_v827 FOR ALL TO authenticated
 USING(owner_user_id=(SELECT auth.uid()) AND (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS(SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id WHERE m.space_id=report_validations_v827.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'))
 WITH CHECK(owner_user_id=(SELECT auth.uid()) AND (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid AND EXISTS(SELECT 1 FROM public.space_memberships m JOIN public.spaces s ON s.id=m.space_id WHERE m.space_id=report_validations_v827.space_id AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active AND s.slug='bdsp'));
-- Owner policy also applies to the target assets, the composite FK prevents foreign scans.
CREATE OR REPLACE FUNCTION public.save_report_validation_v827(p_space_id uuid,p_report_key text,p_fingerprint text,p_signature_id uuid,p_previous_signed_at timestamptz)
RETURNS SETOF public.report_validations_v827 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v public.report_validations_v827;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.report_signature_assets_v827 a WHERE a.space_id=p_space_id AND a.id=p_signature_id AND a.owner_user_id=auth.uid()) THEN RAISE EXCEPTION 'Signature privée indisponible'; END IF;
 SELECT * INTO v FROM public.report_validations_v827 WHERE space_id=p_space_id AND owner_user_id=auth.uid() AND report_key=p_report_key FOR UPDATE;
 IF FOUND THEN
  IF v.fingerprint=p_fingerprint AND v.signature_id=p_signature_id THEN RETURN NEXT v; RETURN; END IF;
  IF v.signed_at IS DISTINCT FROM p_previous_signed_at THEN RAISE EXCEPTION 'Validation modifiée : actualise le bilan'; END IF;
  UPDATE public.report_validations_v827 SET fingerprint=p_fingerprint,signature_id=p_signature_id,signed_at=clock_timestamp()
   WHERE space_id=p_space_id AND owner_user_id=auth.uid() AND report_key=p_report_key RETURNING * INTO v;
 ELSE
  IF p_previous_signed_at IS NOT NULL THEN RAISE EXCEPTION 'Validation retirée : actualise le bilan'; END IF;
  INSERT INTO public.report_validations_v827(space_id,report_key,fingerprint,signature_id)
   VALUES(p_space_id,p_report_key,p_fingerprint,p_signature_id)
   ON CONFLICT DO NOTHING RETURNING * INTO v;
  IF NOT FOUND THEN RAISE EXCEPTION 'Validation concurrente : actualise le bilan'; END IF;
 END IF;
 RETURN NEXT v;
END $$;
CREATE OR REPLACE FUNCTION public.remove_report_validation_v827(p_space_id uuid,p_report_key text,p_signed_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 DELETE FROM public.report_validations_v827 WHERE space_id=p_space_id AND owner_user_id=auth.uid() AND report_key=p_report_key AND signed_at=p_signed_at;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.save_report_validation_v827(uuid,text,text,uuid,timestamptz),public.remove_report_validation_v827(uuid,text,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_report_validation_v827(uuid,text,text,uuid,timestamptz),public.remove_report_validation_v827(uuid,text,timestamptz) TO authenticated;
COMMIT;
