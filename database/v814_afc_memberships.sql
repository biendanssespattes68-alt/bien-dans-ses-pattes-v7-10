-- V8.14: BDSP uses verified AFC membership periods for NEW AMI decisions.
-- Existing AMI memberships, certificates, historical decisions and other
-- independent structures are unchanged. No membership is inferred or created.
BEGIN;
CREATE TABLE public.afc_memberships_v814 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 space_id uuid NOT NULL REFERENCES public.spaces(id),
 person_id uuid NOT NULL REFERENCES public.persons(id),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','not_valid')),
 membership_number text CHECK(membership_number IS NULL OR (length(btrim(membership_number)) BETWEEN 1 AND 120 AND membership_number !~ '[[:cntrl:]]')),
 valid_from date,
 valid_until date,
 verified_at timestamptz,
 verified_by uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(valid_from IS NULL OR valid_until IS NULL OR valid_from<=valid_until),
 CHECK(status<>'verified' OR (valid_from IS NOT NULL AND valid_until IS NOT NULL AND verified_at IS NOT NULL AND verified_by IS NOT NULL)),
 CHECK(status='verified' OR (verified_at IS NULL AND verified_by IS NULL))
);
CREATE INDEX afc_memberships_v814_space_person ON public.afc_memberships_v814(space_id,person_id,valid_until DESC);
-- Two verified overlapping periods are allowed (early renewals); identical
-- periods for a person are not. Existing periods can be invalidated explicitly.
CREATE UNIQUE INDEX afc_memberships_v814_verified_period ON public.afc_memberships_v814(space_id,person_id,valid_from,valid_until) WHERE status='verified';
ALTER TABLE public.afc_memberships_v814 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.afc_memberships_v814 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.afc_memberships_v814 TO authenticated;
GRANT INSERT(space_id,person_id,status,membership_number,valid_from,valid_until) ON public.afc_memberships_v814 TO authenticated;
GRANT UPDATE(status,membership_number,valid_from,valid_until) ON public.afc_memberships_v814 TO authenticated;
CREATE POLICY afc_owner_read_v814 ON public.afc_memberships_v814 FOR SELECT TO authenticated USING (
 (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid
 AND EXISTS(SELECT 1 FROM public.spaces s JOIN public.space_memberships m ON m.space_id=s.id
   WHERE s.id=afc_memberships_v814.space_id AND s.slug='bdsp' AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active)
 AND EXISTS(SELECT 1 FROM public.clients c WHERE c.space_id=afc_memberships_v814.space_id AND c.person_id=afc_memberships_v814.person_id)
);
CREATE POLICY afc_owner_insert_v814 ON public.afc_memberships_v814 FOR INSERT TO authenticated WITH CHECK (
 (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid
 AND EXISTS(SELECT 1 FROM public.spaces s JOIN public.space_memberships m ON m.space_id=s.id
   WHERE s.id=afc_memberships_v814.space_id AND s.slug='bdsp' AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active)
 AND EXISTS(SELECT 1 FROM public.clients c WHERE c.space_id=afc_memberships_v814.space_id AND c.person_id=afc_memberships_v814.person_id AND c.active AND c.archived_at IS NULL)
);
CREATE POLICY afc_owner_update_v814 ON public.afc_memberships_v814 FOR UPDATE TO authenticated USING (
 (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid
 AND EXISTS(SELECT 1 FROM public.spaces s JOIN public.space_memberships m ON m.space_id=s.id
   WHERE s.id=afc_memberships_v814.space_id AND s.slug='bdsp' AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active)
 AND EXISTS(SELECT 1 FROM public.clients c WHERE c.space_id=afc_memberships_v814.space_id AND c.person_id=afc_memberships_v814.person_id AND c.active AND c.archived_at IS NULL)
) WITH CHECK (
 (SELECT auth.uid())='fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid
 AND EXISTS(SELECT 1 FROM public.spaces s JOIN public.space_memberships m ON m.space_id=s.id
   WHERE s.id=afc_memberships_v814.space_id AND s.slug='bdsp' AND m.user_id=(SELECT auth.uid()) AND m.role='admin' AND m.active)
 AND EXISTS(SELECT 1 FROM public.clients c WHERE c.space_id=afc_memberships_v814.space_id AND c.person_id=afc_memberships_v814.person_id AND c.active AND c.archived_at IS NULL)
);
CREATE FUNCTION public.afc_track_verification_v814() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
 BEGIN
  IF auth.uid() IS DISTINCT FROM 'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid THEN
   RAISE EXCEPTION 'Vérification AFC réservée au propriétaire BDSP' USING ERRCODE='42501';
  END IF;
  IF TG_OP='UPDATE' AND (NEW.id,NEW.space_id,NEW.person_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.space_id,OLD.person_id,OLD.created_at) THEN
   RAISE EXCEPTION 'Titulaire AFC non modifiable';
  END IF;
  NEW.membership_number:=nullif(btrim(NEW.membership_number),'');
  NEW.updated_at:=now();
  IF NEW.status='verified' THEN
   IF NEW.valid_from IS NULL OR NEW.valid_until IS NULL OR NEW.valid_from>NEW.valid_until THEN
    RAISE EXCEPTION 'Indiquer les dates réelles de début et fin de validité AFC';
   END IF;
   IF TG_OP='UPDATE' AND (NEW.status,NEW.membership_number,NEW.valid_from,NEW.valid_until) IS NOT DISTINCT FROM (OLD.status,OLD.membership_number,OLD.valid_from,OLD.valid_until) THEN
    NEW.verified_at:=OLD.verified_at;NEW.verified_by:=OLD.verified_by;
   ELSE NEW.verified_at:=now();NEW.verified_by:=auth.uid();END IF;
  ELSE NEW.verified_at:=NULL;NEW.verified_by:=NULL;END IF;
  RETURN NEW;
 END $$;
REVOKE ALL ON FUNCTION public.afc_track_verification_v814() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER afc_track_verification_v814 BEFORE INSERT OR UPDATE ON public.afc_memberships_v814
 FOR EACH ROW EXECUTE FUNCTION public.afc_track_verification_v814();
CREATE TRIGGER afc_audit_v814 AFTER INSERT OR UPDATE ON public.afc_memberships_v814
 FOR EACH ROW EXECUTE FUNCTION public.record_audit_log();

-- This is the EXISTING registration guard invoked by certification triggers.
-- Its definer rights are necessary for the existing multi-structure workflow:
-- the examinator need not be allowed to read private membership records.
-- Restrict execution to the trigger; other examiners cannot call it as an RPC.
CREATE OR REPLACE FUNCTION public.check_ami_exam_registration()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 BEGIN
  IF (lower(coalesce(NEW.issuing_organization,'')) LIKE '%alliance mantrailing%'
       OR lower(trim(coalesce(NEW.issuing_organization,'')))='ami')
     AND NEW.result IN ('passed','failed') THEN
   IF TG_OP='UPDATE' THEN
    IF NEW.result IS NOT DISTINCT FROM OLD.result
      AND NEW.client_id IS NOT DISTINCT FROM OLD.client_id
      AND NEW.dog_id IS NOT DISTINCT FROM OLD.dog_id
      AND NEW.space_id IS NOT DISTINCT FROM OLD.space_id
      AND NEW.exam_date IS NOT DISTINCT FROM OLD.exam_date
      AND NEW.level IS NOT DISTINCT FROM OLD.level
      AND NEW.issuing_organization IS NOT DISTINCT FROM OLD.issuing_organization
    THEN RETURN NEW; END IF;
   END IF;
   IF EXISTS(SELECT 1 FROM public.spaces s WHERE s.id=NEW.space_id AND s.slug='bdsp') THEN
    IF auth.uid() IS NULL OR NOT EXISTS(
      SELECT 1 FROM public.space_memberships m WHERE m.space_id=NEW.space_id AND m.user_id=auth.uid() AND m.role='admin' AND m.active
    ) THEN RAISE EXCEPTION 'Validation AFC : administrateur BDSP non autorisé' USING ERRCODE='42501'; END IF;
    IF NOT EXISTS(
     SELECT 1 FROM public.clients c JOIN public.afc_memberships_v814 a
       ON a.person_id=c.person_id AND a.space_id=c.space_id
     WHERE c.id=NEW.client_id AND c.space_id=NEW.space_id AND c.active AND c.archived_at IS NULL
       AND a.status='verified' AND a.verified_at IS NOT NULL AND a.verified_by IS NOT NULL
       AND NEW.exam_date IS NOT NULL AND a.valid_from<=NEW.exam_date AND a.valid_until>=NEW.exam_date
     FOR SHARE OF a
    ) THEN RAISE EXCEPTION 'Examen AMI impossible à valider : adhésion AFC absente, non vérifiée ou non valable à la date de l’examen.'; END IF;
   ELSE
    -- Preserve the pre-existing AMI membership check for other structures.
    IF NOT EXISTS(
     SELECT 1 FROM public.clients c JOIN public.ami_memberships a ON a.person_id=c.person_id
     WHERE c.id=NEW.client_id AND c.space_id=NEW.space_id AND c.active=true
       AND a.status='registered' AND a.verified_at IS NOT NULL AND a.verified_by IS NOT NULL
       AND NEW.exam_date IS NOT NULL
       AND (a.registration_date IS NULL OR a.registration_date<=NEW.exam_date)
       AND (a.expiry_date IS NULL OR a.expiry_date>=NEW.exam_date)
    ) THEN RAISE EXCEPTION 'Examen AMI impossible à valider : inscription AMI absente, non vérifiée ou non valide à la date de examen.'; END IF;
   END IF;
  END IF;
  RETURN NEW;
 END $$;
REVOKE ALL ON FUNCTION public.check_ami_exam_registration() FROM PUBLIC,anon,authenticated;
COMMIT;
