import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const OWNER_ID =
  "fd861b25-c47e-444a-adc3-4785d6c41d0b";

const APP_URL =
  "https://biendanssespattes68-alt.github.io/bien-dans-ses-pattes-v7-10/";

const ALLOWED_ORIGINS = [
  "https://biendanssespattes68-alt.github.io",
  "http://127.0.0.1:8083",
  "http://127.0.0.1:8084",
  "http://127.0.0.1:8085",
];

Deno.serve(async (req) => {

  const origin = req.headers.get("origin") ?? "";

  const corsHeaders = {
    "Access-Control-Allow-Origin":
      ALLOWED_ORIGINS.includes(origin)
        ? origin
        : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods":
      "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };

  const respond = (body: object, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: corsHeaders,
    });

  if (origin && !ALLOWED_ORIGINS.includes(origin)) {
    return respond({
      error: "Origine non autorisée",
    }, 403);
  }

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return respond({
      error: "Méthode non autorisée",
    }, 405);
  }

  try {

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!url || !anonKey || !serviceKey) {
      return respond({
        error: "Configuration serveur incomplète",
      }, 500);
    }

    const authorization =
      req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return respond({
        error: "Connexion obligatoire",
      }, 401);
    }

    const token = authorization.slice(7);

    const userClient = createClient(url, anonKey, {
      global: {
        headers: {
          Authorization: authorization,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const {
      data: authData,
      error: authError,
    } = await userClient.auth.getUser(token);

    if (authError || !authData.user) {
      return respond({
        error: "Session invalide",
      }, 401);
    }

    if (authData.user.id !== OWNER_ID) {
      return respond({
        error: "Accès non autorisé",
      }, 403);
    }

    const body = await req.json().catch(() => null);

    const clientId = body?.client_id;
    const mode = body?.mode ?? "preview";

    if (
      typeof clientId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clientId)
    ) {
      return respond({
        error: "Identifiant élève invalide",
      }, 400);
    }

    if (!["preview", "activate", "resend"].includes(mode)) {
      return respond({
        error: "Mode non autorisé",
      }, 400);
    }

    const {
      data: prepared,
      error: prepareError,
    } = await userClient.rpc(
      "prepare_client_account",
      {
        p_client_id: clientId,
      },
    );

    if (prepareError || !prepared) {
      return respond({
        error:
          "Activation impossible : vérification nécessaire",
      }, 409);
    }

    if (/@(?:example\.(?:com|org|net)|[^@]+\.(?:invalid|test|localhost))$/i.test(prepared.email)) {
      return respond({success:false,status:"verification_required",message:"Adresse de démonstration : aucun envoi autorisé."},409);
    }

    const lastSentAt = Math.max(
      Date.parse(prepared.invited_at ?? "") || 0,
      Date.parse(prepared.confirmation_sent_at ?? "") || 0,
    );

    const remainingSeconds = Math.max(
      0,
      Math.ceil((lastSentAt + 120000 - Date.now()) / 1000),
    );

    if (mode === "preview") {

      return respond({
        success: true,
        status: prepared.status,
        email_confirmed: prepared.email_confirmed,
        account_linked: prepared.account_linked,
        invited_at: prepared.invited_at ?? null,
        confirmation_sent_at:
          prepared.confirmation_sent_at ?? null,
        last_sign_in_at:
          prepared.last_sign_in_at ?? null,
        retry_after_seconds: remainingSeconds,
        resend_available:
          prepared.status === "confirmation_pending" &&
          !!prepared.invited_at &&
          remainingSeconds === 0,
      });

    }

    if (prepared.status === "already_linked") {

      return respond({
        success: true,
        status: "already_linked",
        invitation_sent: false,
        account_linked: true,
        message:
          "Compte déjà associé. Aucun nouvel envoi.",
      });

    }

    // Production: seuls le propriétaire authentifié et les dossiers déjà
    // vérifiés par prepare_client_account peuvent déclencher une action.
    if (origin !== ALLOWED_ORIGINS[0]) {
      return respond({success:false,status:"verification_required",message:"Utiliser l’application en production pour toute activation."},403);
    }

    // Persist the administrator's explicit choice, for automatic linking on
    // the pupil's first verified login (never for a preview).
    const { data: intent, error: intentError } = await userClient.rpc(
      "record_access_intent_v829", { p_client_id: clientId }
    );
    if (intentError || intent !== true) {
      return respond({ success: false, status: "verification_required",
        message: "Autorisation d'accès non enregistrée. Vérifier le dossier." }, 409);
    }
    const adminClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const reserveInvitation = async () => {

      const {
        data,
        error,
      } = await adminClient.rpc(
        "reserve_account_invitation",
        {
          p_email: prepared.email,
        },
      );

      if (error || !data) {
        return {
          allowed: false,
          technical_error: true,
          retry_after_seconds: 0,
        };
      }

      return data;

    };

    // RENVOI D'UNE CONFIRMATION EXISTANTE

    if (prepared.status === "confirmation_pending") {

      if (
        !prepared.user_id ||
        !prepared.invited_at ||
        prepared.email_confirmed
      ) {
        return respond({
          success: false,
          status: "verification_required",
          message:
            "Compte non confirmé : vérification nécessaire.",
        }, 409);
      }

      if (remainingSeconds > 0) {

        return respond({
          success: false,
          status: "rate_limited",
          retry_after_seconds: remainingSeconds,
          message:
            `Patiente encore ${remainingSeconds} seconde(s).`,
        }, 429);

      }

      const reservation = await reserveInvitation();

      if (reservation.technical_error) {
        return respond({
          success: false,
          status: "verification_required",
          message:
            "Protection des envois indisponible.",
        }, 503);
      }

      if (!reservation.allowed) {

        return respond({
          success: false,
          status: "rate_limited",
          retry_after_seconds:
            reservation.retry_after_seconds,
          message:
            `Patiente encore ${reservation.retry_after_seconds} seconde(s).`,
        }, 429);

      }

      // Nouvelle vérification avant le renvoi.

      const {
        data: checked,
        error: checkError,
      } = await userClient.rpc(
        "prepare_client_account",
        {
          p_client_id: clientId,
        },
      );

      if (
        checkError ||
        !checked ||
        checked.status !== "confirmation_pending" ||
        checked.user_id !== prepared.user_id ||
        checked.email !== prepared.email ||
        checked.space_id !== prepared.space_id ||
        !checked.invited_at ||
        checked.email_confirmed
      ) {
        return respond({
          success: false,
          status: "verification_required",
          message:
            "Renvoi suspendu : état du compte modifié.",
        }, 409);
      }

      const checkedLastSentAt = Math.max(
        Date.parse(checked.invited_at ?? "") || 0,
        Date.parse(checked.confirmation_sent_at ?? "") || 0,
      );

      const checkedRemaining = Math.max(
        0,
        Math.ceil(
          (checkedLastSentAt + 120000 - Date.now()) / 1000
        ),
      );

      if (checkedRemaining > 0) {
        return respond({
          success: false,
          status: "rate_limited",
          retry_after_seconds: checkedRemaining,
          message:
            `Patiente encore ${checkedRemaining} seconde(s).`,
        }, 429);
      }



       const {
        error: resendError,
      } = await adminClient.auth.admin.inviteUserByEmail(
        checked.email,
        {
          redirectTo: APP_URL,
        },
      );

      if (resendError) {

        return respond({
          success: false,
          status: "verification_required",
          invitation_sent: false,
          retry_after_seconds: 120,
          message:
            "Renvoi non confirmé. Vérifier avant de réessayer.",
        }, 409);

      }

      return respond({
        success: true,
        status: "invitation_sent",
        invitation_sent: true,
        account_linked: false,
        resend: true,
        retry_after_seconds: 120,
        client_id: clientId,
        message:
          "Demande de renvoi acceptée. Vérifier la réception de l'e-mail.",
      });

    }

    // PREMIÈRE INVITATION

    if (prepared.status === "invitation_required") {

      if (mode === "resend") {
        return respond({
          success: false,
          status: "invitation_required",
          message:
            "Aucune invitation précédente à renvoyer.",
        }, 409);
      }

      const reservation = await reserveInvitation();

      if (reservation.technical_error) {
        return respond({
          success: false,
          status: "verification_required",
          message:
            "Protection des envois indisponible.",
        }, 503);
      }

      if (!reservation.allowed) {

        return respond({
          success: false,
          status: "rate_limited",
          retry_after_seconds:
            reservation.retry_after_seconds,
          message:
            `Patiente encore ${reservation.retry_after_seconds} seconde(s).`,
        }, 429);

      }

      const {
        data: checked,
        error: checkError,
      } = await userClient.rpc(
        "prepare_client_account",
        {
          p_client_id: clientId,
        },
      );

      if (
        checkError ||
        !checked ||
        checked.status !== "invitation_required" ||
        checked.email !== prepared.email ||
        checked.space_id !== prepared.space_id
      ) {
        return respond({
          success: false,
          status: "verification_required",
          message:
            "Invitation suspendue : état du compte modifié.",
        }, 409);
      }

      const {
        data: invitation,
        error: inviteError,
      } = await adminClient.auth.admin.inviteUserByEmail(
        checked.email,
        {
          redirectTo: APP_URL,
        },
      );

      if (inviteError || !invitation?.user) {

        return respond({
          success: false,
          status: "verification_required",
          retry_after_seconds: 120,
          message:
            "Envoi non confirmé. Vérifier avant de réessayer.",
        }, 409);

      }

      return respond({
        success: true,
        status: "invitation_sent",
        invitation_sent: true,
        account_linked: false,
        retry_after_seconds: 120,
        client_id: clientId,
        message:
          "Invitation envoyée. Association à finaliser après confirmation.",
      });

    }

    // ASSOCIATION D'UN COMPTE CONFIRMÉ

    if (
      prepared.status !== "existing_account" ||
      !prepared.user_id ||
      !prepared.email_confirmed
    ) {

      return respond({
        success: false,
        status: "verification_required",
        message:
          "Compte à vérifier avant association.",
      }, 409);

    }

    if (mode === "resend") {

      return respond({
        success: false,
        status: "email_already_confirmed",
        message:
          "Adresse déjà confirmée. Aucun renvoi nécessaire.",
      }, 409);

    }

    const userId = prepared.user_id;

    const {
      data: checked,
      error: checkError,
    } = await userClient.rpc(
      "prepare_client_account",
      {
        p_client_id: clientId,
      },
    );

    if (
      checkError ||
      !checked ||
      checked.user_id !== userId ||
      checked.email !== prepared.email ||
      checked.space_id !== prepared.space_id ||
      !checked.email_confirmed
    ) {

      return respond({
        success: false,
        status: "verification_required",
        message:
          "Association suspendue : vérification nécessaire.",
      }, 409);

    }

    const {
      data: activated,
      error: activationError,
    } = await userClient.rpc(
      "activate_client_account",
      {
        p_client_id: clientId,
        p_user_id: userId,
      },
    );

    if (activationError || !activated?.success) {

      return respond({
        success: false,
        status: "association_required",
        message:
          "Compte confirmé, association à vérifier.",
      }, 409);

    }

    return respond({
      success: true,
      status: "account_linked",
      invitation_sent: false,
      account_linked: true,
      client_id: clientId,
      space_id: activated.space_id,
      message: "Compte associé avec succès.",
    });

  } catch {

    return respond({
      error:
        "Erreur interne. Vérification nécessaire.",
    }, 500);

  }

});

