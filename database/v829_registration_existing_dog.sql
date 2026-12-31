-- V8.29: reuse a uniquely identified active dog of the approved client.
-- Preserve existing dog attributes, client identity, and history.
CREATE OR REPLACE FUNCTION public.integrate_inscription(p_request_id uuid, p_existing_client_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    r public.inscription_requests%ROWTYPE;
    v_space_id uuid;
    v_person_id uuid;
    v_client_id uuid;
    v_dog_id uuid;
    v_matches integer;
    v_dog_count integer;
BEGIN

    IF auth.uid() IS DISTINCT FROM
        'fd861b25-c47e-444a-adc3-4785d6c41d0b'::uuid
    THEN
        RAISE EXCEPTION 'Accès non autorisé';
    END IF;

    PERFORM pg_advisory_xact_lock(73264);

    SELECT * INTO r
    FROM public.inscription_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Demande introuvable';
    END IF;

    IF r.statut <> 'pending' THEN
        RAISE EXCEPTION 'Demande déjà traitée';
    END IF;

    IF r.consentement_rgpd IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Consentement manquant';
    END IF;

    SELECT id INTO v_space_id
    FROM public.spaces
    WHERE slug = lower(trim(r.structure));

    IF v_space_id IS NULL THEN
        RAISE EXCEPTION 'Structure introuvable';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.space_memberships
        WHERE space_id = v_space_id
        AND user_id = auth.uid()
        AND role = 'admin'
        AND active = true
    ) THEN
        RAISE EXCEPTION 'Accès à la structure refusé';
    END IF;

    SELECT COUNT(*) INTO v_matches
    FROM public.find_inscription_matches(p_request_id);

    IF p_existing_client_id IS NULL
       AND v_matches > 0 THEN

        RETURN jsonb_build_object(
            'status', 'needs_review',
            'matches', v_matches
        );

    END IF;

    IF p_existing_client_id IS NOT NULL THEN

        SELECT m.person_id INTO v_person_id
        FROM public.find_inscription_matches(
            p_request_id
        ) m
        WHERE m.client_id = p_existing_client_id
        AND m.active = true;

        IF v_person_id IS NULL THEN
            RAISE EXCEPTION
                'Identité existante non valide';
        END IF;

    ELSE

        INSERT INTO public.persons
        DEFAULT VALUES
        RETURNING id INTO v_person_id;

    END IF;

    SELECT id INTO v_client_id
    FROM public.clients
    WHERE person_id = v_person_id
    AND space_id = v_space_id;

    IF v_client_id IS NOT NULL THEN

        IF EXISTS (
            SELECT 1 FROM public.clients
            WHERE id = v_client_id
            AND (active IS DISTINCT FROM true OR archived_at IS NOT NULL OR access_disabled_by_archive)
        ) THEN
            RAISE EXCEPTION
                'Fiche inactive : vérification nécessaire';
        END IF;

    ELSE

        INSERT INTO public.clients (
            space_id,
            person_id,
            firstname,
            lastname,
            email,
            phone,
            address,
            postal_code,
            city,
            active
        )
        VALUES (
            v_space_id,
            v_person_id,
            r.prenom,
            r.nom,
            r.email,
            r.telephone,
            r.adresse,
            r.code_postal,
            r.ville,
            true
        )
        RETURNING id INTO v_client_id;

    END IF;

    IF NULLIF(trim(r.nom_chien), '') IS NOT NULL THEN

        SELECT COUNT(*) INTO v_dog_count
        FROM public.dogs
        WHERE client_id = v_client_id
        AND lower(trim(name)) =
            lower(trim(r.nom_chien));

        IF v_dog_count > 1 THEN
            RAISE EXCEPTION 'Plusieurs chiens portent ce nom : vérification nécessaire';
        ELSIF v_dog_count = 1 THEN
            SELECT id INTO v_dog_id
            FROM public.dogs
            WHERE client_id = v_client_id
              AND lower(trim(name)) = lower(trim(r.nom_chien))
              AND active = true
            FOR UPDATE;
            IF v_dog_id IS NULL THEN
                RAISE EXCEPTION 'Chien inactif : vérification nécessaire';
            END IF;
        ELSE
        INSERT INTO public.dogs (
            client_id,
            name,
            breed,
            sex,
            birth_date,
            active
        )
        VALUES (
            v_client_id,
            r.nom_chien,
            r.race_chien,
            r.sexe_chien,
            r.naissance_chien,
            true
        )
        RETURNING id INTO v_dog_id;
        END IF;

    END IF;

    UPDATE public.inscription_requests
    SET
        statut = 'approved',
        date_validation = now(),
        validated_by = auth.uid(),
        integrated_client_id = v_client_id,
        integrated_dog_id = v_dog_id
    WHERE id = p_request_id;

    RETURN jsonb_build_object(
        'status', 'approved',
        'client_id', v_client_id,
        'person_id', v_person_id,
        'dog_id', v_dog_id,
        'structure', r.structure
    );

END;
$function$;

