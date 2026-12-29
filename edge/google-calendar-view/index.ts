import { createClient } from "npm:@supabase/supabase-js@2";

// ========================================
// CONFIGURATION CORS
// ========================================

const allowedOrigins = [
  "https://biendanssespattes68-alt.github.io",
  "http://127.0.0.1:8086",
  "http://localhost:8086"
];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";

  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  };

  if (allowedOrigins.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

// ========================================
// REPONSE HTTP
// ========================================

function reply(
  req: Request,
  data: unknown,
  status = 200
) {
  return Response.json(data, {
    status,
    headers: getCorsHeaders(req)
  });
}

// ========================================
// FONCTION PRINCIPALE
// ========================================

Deno.serve(async (req) => {

  // Pré-vérification CORS

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(req)
    });
  }

  if (req.method !== "POST") {
    return reply(
      req,
      { error: "Method not allowed" },
      405
    );
  }

  try {

    // ====================================
    // CONFIGURATION SUPABASE
    // ====================================

    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const clientId =
      Deno.env.get("GOOGLE_CLIENT_ID")!;

    const clientSecret =
      Deno.env.get("GOOGLE_CLIENT_SECRET")!;

    const authorization =
      req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return reply(
        req,
        { error: "Authentification requise" },
        401
      );
    }

    // ====================================
    // VERIFICATION UTILISATEUR
    // ====================================

    const jwt = authorization.slice(7);

    const userDb = createClient(url, anonKey, {
      global: {
        headers: {
          Authorization: authorization
        }
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const {
      data: { user },
      error: authError
    } = await userDb.auth.getUser(jwt);

    if (authError || !user) {
      return reply(
        req,
        { error: "Session invalide" },
        401
      );
    }

    // ====================================
    // VERIFICATION STRUCTURE BDSP
    // ====================================

    const { data: space, error: spaceError } =
      await userDb
        .from("spaces")
        .select("id")
        .eq("slug", "bdsp")
        .maybeSingle();

    if (spaceError) {
      console.error(
        "Space lookup:",
        spaceError.code
      );

      return reply(
        req,
        { error: "Verification structure impossible" },
        500
      );
    }

    if (!space) {
      return reply(
        req,
        { error: "Structure non autorisee" },
        403
      );
    }

    // ====================================
    // VERIFICATION DROITS ADMINISTRATEUR
    // ====================================

    const {
      data: memberships,
      error: membershipError
    } = await userDb
      .from("space_memberships")
      .select("space_id,role,active")
      .eq("space_id", space.id)
      .eq("user_id", user.id)
      .eq("role", "admin")
      .eq("active", true);

    if (membershipError) {
      console.error(
        "Membership lookup:",
        membershipError.code
      );

      return reply(
        req,
        { error: "Verification des droits impossible" },
        500
      );
    }

    if (!memberships?.length) {
      return reply(
        req,
        { error: "Accès administrateur requis" },
        403
      );
    }

    // ====================================
    // ACCES SERVEUR SECURISE
    // ====================================

    const serverDb = createClient(
      url,
      serviceKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    const {
      data: refreshToken,
      error: vaultError
    } = await serverDb.rpc("google_oauth_get_token");

    if (
      vaultError ||
      typeof refreshToken !== "string" ||
      !refreshToken
    ) {
      console.error(
        "Google token unavailable"
      );

      return reply(
        req,
        {
          connected: false,
          error: "Autorisation Google indisponible"
        },
        503
      );
    }

    // ====================================
    // RENOUVELLEMENT TOKEN GOOGLE
    // ====================================

    const tokenResponse = await fetch(
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token"
        })
      }
    );

    if (!tokenResponse.ok) {
      console.error(
        "Google token refresh failed:",
        tokenResponse.status
      );

      return reply(
        req,
        {
          connected: false,
          error: "Renouvellement Google impossible"
        },
        502
      );
    }

    const tokens = await tokenResponse.json();

    if (!tokens.access_token) {
      return reply(
        req,
        {
          connected: false,
          error: "Autorisation Google invalide"
        },
        502
      );
    }

    // ====================================
    // LECTURE GOOGLE AGENDA
    // ====================================

    const calendarId =
      "biendanssespattes68@gmail.com";

    const body = await req.json().catch(() => ({}));
    const dateKey = (d: Date) => new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Paris"}).format(d);
    const startDate = body.start_date ?? dateKey(new Date());
    const days = body.period_days ?? 30;
    if (typeof startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || ![1,7,30].includes(days)) {
      return reply(req,{error:"Période invalide"},400);
    }
    const startDay = new Date(startDate+"T12:00:00Z");
    if (!Number.isFinite(+startDay) || startDay.toISOString().slice(0,10)!==startDate) return reply(req,{error:"Date invalide"},400);
    const endDay = new Date(+startDay+days*86400000);
    // Paris midnight: determine the local UTC offset at the midnight instant, including DST.
    function parisMidnight(day: string) {
      const midnight = new Date(day+"T00:00:00Z");
      const parts = new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Paris",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(midnight);
      const hour=Number(parts.find(p=>p.type==="hour")?.value),minute=Number(parts.find(p=>p.type==="minute")?.value);
      return new Date(+midnight-(hour*60+minute)*60000).toISOString();
    }
    const timeMin=parisMidnight(startDate),timeMax=parisMidnight(endDay.toISOString().slice(0,10));

    const eventsUrl = new URL(
      "https://www.googleapis.com/calendar/v3/calendars/" +
      encodeURIComponent(calendarId) +
      "/events"
    );

    eventsUrl.search = new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      showDeleted: "false"
    }).toString();

    const events: unknown[] = [];

    let pageToken = "";

    do {

      if (pageToken) {
        eventsUrl.searchParams.set(
          "pageToken",
          pageToken
        );
      }

      const response = await fetch(
        eventsUrl,
        {
          headers: {
            Authorization:
              "Bearer " + tokens.access_token
          }
        }
      );

      if (!response.ok) {
        console.error(
          "Google Calendar API:",
          response.status
        );

        return reply(
          req,
          {
            connected: false,
            error: "Lecture Google Agenda impossible"
          },
          502
        );
      }

      const data = await response.json();

      for (const event of data.items || []) {
        events.push({
          id: event.id,
          summary: event.summary || "",
          start: event.start,
          end: event.end,
          location: event.location || "",
          description: event.description || "",
          status: event.status,
          attendees: event.attendees || [],
          htmlLink: event.htmlLink

        });
      }

      pageToken = data.nextPageToken || "";

    } while (
      pageToken &&
      events.length < 2000
    );

    // ====================================
    // REPONSE FINALE
    // ====================================

    return reply(
      req,
      {
        success: true,
        connected: true,
        space: "BDSP",
        read_only: true,
        checked_at: new Date().toISOString(),
        period_days: days,
        event_count: events.length,
        more_results: Boolean(pageToken),
        events
      },
      200
    );

  } catch (error) {

    console.error(
      "Google calendar view error:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return reply(
      req,
      {
        error: "Erreur interne de consultation"
      },
      500
    );
  }

});