const redirectUri =
  "https://ckhudtypjjbyfebuabpx.supabase.co/functions/v1/google-calendar-sync";

const calendarId = "biendanssespattes68@gmail.com";

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function sha256(value: string) {
  return new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(value)
    )
  );
}

async function makeVerifier(state: string, token: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(token),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  return base64url(
    new Uint8Array(
      await crypto.subtle.sign(
        "HMAC",
        key,
        new TextEncoder().encode("pkce:" + state)
      )
    )
  );
}

function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer"
    }
  });
}

Deno.serve(async (req) => {
  try {
    const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
    const syncToken = Deno.env.get("GOOGLE_SYNC_TOKEN");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (
      !clientId || !clientSecret || !syncToken ||
      !supabaseUrl || !serviceKey
    ) {
      return reply({ error: "Missing configuration" }, 500);
    }

    const headers = {
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`,
      "Content-Type": "application/json"
    };

    const url = new URL(req.url);

    // Google OAuth callback
    if (req.method === "GET") {
      const state = url.searchParams.get("state");
      const code = url.searchParams.get("code");

      if (!state || !/^[A-Za-z0-9_-]{43}$/.test(state)) {
        return reply({ error: "Invalid state" }, 400);
      }

      const stateHash = base64url(await sha256(state));

      const stateUrl = new URL(
        `${supabaseUrl}/rest/v1/google_oauth_states`
      );

      stateUrl.searchParams.set(
        "state_hash", `eq.${stateHash}`
      );

      stateUrl.searchParams.set(
        "expires_at", `gt.${new Date().toISOString()}`
      );

      const consumed = await fetch(stateUrl, {
        method: "DELETE",
        headers: {
          ...headers,
          "Prefer": "return=representation"
        }
      });

      if (!consumed.ok) {
        return reply({ error: "State verification failed" }, 500);
      }

      const states = await consumed.json();

      if (!Array.isArray(states) || states.length !== 1) {
        return reply({
          error: "Invalid, expired or already used state"
        }, 400);
      }

      if (url.searchParams.has("error") || !code) {
        return reply({ error: "Google authorization cancelled" }, 400);
      }

      const verifier = await makeVerifier(state, syncToken);

      const tokenResponse = await fetch(
        "https://oauth2.googleapis.com/token",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            code,
            code_verifier: verifier,
            redirect_uri: redirectUri,
            grant_type: "authorization_code"
          })
        }
      );

      if (!tokenResponse.ok) {
        return reply({ error: "Google token exchange failed" }, 502);
      }

      const tokens = await tokenResponse.json();

      if (!tokens.refresh_token || !tokens.access_token) {
        return reply({ error: "Google token missing" }, 400);
      }

      // Verify the authorized primary calendar
      const primaryCheck = await fetch(
        "https://www.googleapis.com/calendar/v3/calendars/primary",
        {
          headers: {
            "Authorization": `Bearer ${tokens.access_token}`
          }
        }
      );

      if (!primaryCheck.ok) {
        return reply({ error: "Calendar verification failed" }, 403);
      }

      const primaryCalendar = await primaryCheck.json();

      if (
        typeof primaryCalendar.id !== "string" ||
        primaryCalendar.id.toLowerCase() !== calendarId.toLowerCase()
      ) {
        return reply({ error: "Wrong Google account" }, 403);
      }

      // Verify read access to the professional calendar
      const calendarCheck = await fetch(
        "https://www.googleapis.com/calendar/v3/calendars/" +
        encodeURIComponent(calendarId) +
        "/events?maxResults=1",
        {
          headers: {
            "Authorization": `Bearer ${tokens.access_token}`
          }
        }
      );

      if (!calendarCheck.ok) {
        return reply({ error: "Calendar access denied" }, 403);
      }

      // Store refresh token securely in Vault
      const stored = await fetch(
        `${supabaseUrl}/rest/v1/rpc/google_oauth_store_token`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            p_refresh_token: tokens.refresh_token
          })
        }
      );

      if (!stored.ok) {
        return reply({ error: "Secure token storage failed" }, 500);
      }

      return reply({
        success: true,
        service: "google-calendar-sync",
        google_connected: true,
        refresh_token_stored: true,
        calendar_read_access: true,
        sms_enabled: false
      });
    }

    // Protected server requests
    if (req.method !== "POST") {
      return reply({ error: "Method not allowed" }, 405);
    }

    if (req.headers.get("x-sync-token") !== syncToken) {
      return reply({ error: "Unauthorized" }, 401);
    }
    const body = await req.json().catch(() => ({}));

    // Read Google Calendar without importing data
  if (
  body.mode === "read-calendar" ||
  body.mode === "preview-participants" ||
  body.mode === "import-sessions" ||
  body.mode === "sync-sessions"
) {

      const vaultResponse = await fetch(
        `${supabaseUrl}/rest/v1/rpc/google_oauth_get_token`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({})
        }
      );

      if (!vaultResponse.ok) {
        return reply({ error: "Vault read failed" }, 500);
      }

      const refreshToken = await vaultResponse.json();

      if (typeof refreshToken !== "string" || !refreshToken) {
        return reply({ error: "Refresh token missing" }, 400);
      }

      const refreshResponse = await fetch(
        "https://oauth2.googleapis.com/token",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            refresh_token: refreshToken,
            grant_type: "refresh_token"
          })
        }
      );

      if (!refreshResponse.ok) {
        return reply({
          error: "Google token refresh failed",
          google_status: refreshResponse.status
        }, 502);
      }

      const tokens = await refreshResponse.json();

      if (!tokens.access_token) {
        return reply({ error: "Access token missing" }, 502);
      }

      const now = new Date();
      const end = new Date(
        now.getTime() + (body.mode === "sync-sessions" ? 30 : 7) * 24 * 60 * 60 * 1000
      );

      const eventsUrl = new URL(
        "https://www.googleapis.com/calendar/v3/calendars/" +
        encodeURIComponent(calendarId) +
        "/events"
      );

      eventsUrl.search = new URLSearchParams({
        timeMin: now.toISOString(),
        timeMax: end.toISOString(),
        singleEvents: "true",
        orderBy: "startTime",
        maxResults: "250",
        timeZone: "Europe/Paris"
      }).toString();

      const eventsResponse = await fetch(eventsUrl, {
        headers: {
          "Authorization": `Bearer ${tokens.access_token}`
        }
      });

      if (!eventsResponse.ok) {
        return reply({
          error: "Calendar read failed",
          google_status: eventsResponse.status
        }, 502);
      }

      const calendarData = await eventsResponse.json();
      const events = calendarData.items || [];
      if (body.mode === "sync-sessions") {
        if (!Array.isArray(calendarData.items)) return reply({error:"Incomplete calendar results"},409);
        const tokensSeen = new Set<string>();
        while (calendarData.nextPageToken && events.length < 2000) {
          const page = String(calendarData.nextPageToken);
          if (tokensSeen.has(page)) return reply({error:"Repeated calendar page"},409);
          tokensSeen.add(page); eventsUrl.searchParams.set("pageToken",page);
          const next = await fetch(eventsUrl,{headers:{Authorization:"Bearer "+tokens.access_token}});
          if (!next.ok) return reply({error:"Calendar page read failed"},502);
          const part = await next.json();
          if (!Array.isArray(part.items)) return reply({error:"Incomplete calendar page"},409);
          events.push(...part.items); calendarData.nextPageToken=part.nextPageToken;
        }
        eventsUrl.searchParams.delete("pageToken");
      }
      const syncing = body.mode === "sync-sessions";
      const rpc = async (name: string, args: Record<string, unknown>) => {
        const r = await fetch(`${supabaseUrl}/rest/v1/rpc/${name}`, {
          method: "POST", headers, body: JSON.stringify(args)
        });
        if (!r.ok) throw new Error("RPC rejected: " + name);
        return await r.json();
      };
      const known = new Set<string>();
      const outcomes: any[] = [];
      const flag = async (id: string, reason: string) => {
        if (known.has(id)) await rpc("flag_bdsp_calendar_session", {
          p_external_id: id, p_reason: reason
        });
        outcomes.push({ event_id: id, status: "review_required", reason });
      };
      if (syncing) {
        if (calendarData.nextPageToken || !Array.isArray(calendarData.items))
          return reply({error: "Incomplete calendar results"}, 409);
        const rows = await rpc("get_bdsp_calendar_sessions", {});
        for (const row of rows) known.add(row.external_id);
        // Verify missing known events directly; absence alone is not cancellation.
        for (const id of known) {
          if (events.some((e: any) => e.id === id)) continue;
          const direct = new URL(eventsUrl.toString());
          direct.search = "";
          direct.pathname += "/" + encodeURIComponent(id);
          const r = await fetch(direct, {headers: {Authorization: `Bearer ${tokens.access_token}`}});
          if (!r.ok) { await flag(id, "Evenement inaccessible ou absent"); continue; }
          const e = await r.json();
          if (e.id !== id) { await flag(id, "Identifiant incoherent"); continue; }
          events.push(e);
        }
      }
            if (body.mode === "preview-participants" || body.mode === "import-sessions" || syncing) {
        const importing = body.mode === "import-sessions";
        if (importing && (typeof body.target_start !== "string" ||
            !Number.isFinite(Date.parse(body.target_start)))) {
          return reply({ error: "Explicit target_start required" }, 400);
        }
        if (importing && calendarData.nextPageToken) {
          return reply({ error: "Incomplete calendar results" }, 409);
        }

        const spaceResponse = await fetch(
          `${supabaseUrl}/rest/v1/spaces?slug=eq.bdsp&select=id`,
          { headers }
        );

        if (!spaceResponse.ok) {
          return reply({ error: "BDSP space lookup failed" }, 500);
        }

        const spaces = await spaceResponse.json();

        if (spaces.length !== 1) {
          return reply({ error: "BDSP space not identified" }, 400);
        }

        const spaceId = spaces[0].id;

        const clientsUrl = new URL(
          `${supabaseUrl}/rest/v1/clients`
        );

        clientsUrl.searchParams.set("space_id", `eq.${spaceId}`);
        clientsUrl.searchParams.set("active", "eq.true");
        clientsUrl.searchParams.set("archived_at", "is.null");
        clientsUrl.searchParams.set(
          "select", "id,firstname,lastname,email,phone,dogs(id,name,active)"
        );

        const clientsResponse = await fetch(clientsUrl, {
          headers: { ...headers, "Prefer": "count=exact" }
        });

        if (!clientsResponse.ok) {
          return reply({ error: "Client lookup failed" }, 500);
        }

        const clients = await clientsResponse.json();
        const total = clientsResponse.headers.get("content-range")?.split("/").pop();
        if ((importing || syncing) && (!total || total === "*" || Number(total) !== clients.length)) {
          return reply({ error: "Incomplete client results" }, 409);
        }

        function normalizeEmail(value: string) {
          return (value || "").trim().toLowerCase();
        }

        function normalizePhone(value: string) {
          let phone = (value || "").replace(/\D/g, "");

          if (phone.startsWith("0033")) {
            phone = "0" + phone.slice(4);
          } else if (phone.startsWith("33")) {
            phone = "0" + phone.slice(2);
          }

          return phone;
        }

        const previews = [];
        const candidates: any[] = [];

        for (const event of events) {

          const title = event.summary || "";
          const description = event.description || "";

          if (syncing && event.status === "cancelled") {
            if (known.has(event.id)) {
              if (!Number.isFinite(Date.parse(event.updated))) {
                await flag(event.id, "Annulation sans date de modification");
              } else {
                const cancelled = await rpc("cancel_bdsp_calendar_session", {
                  p_external_id: event.id, p_source_updated_at: event.updated
                });
                outcomes.push({event_id: event.id, status: cancelled ? "cancelled" : "not_cancelled"});
              }
            }
            continue;
          }
          const collective=/^(?:Entra[iî]nement\s+)?mantrailing(?:\s+[^()\r\n]+)?\s*\(\d+\/\d+\)\s*$/i.test(title.trim());
          const individual=syncing && !/\b(?:tcec|ucrpd)\b/i.test(title) && /\(\d+\/1\)\s*$/.test(title) && /séance individuelle/i.test(description) && /\set\s/i.test(title);
          if (!event.start?.dateTime || event.status === "cancelled" ||
              !(collective || individual) ||
              !description.includes("https://app.reservio.com/")) {
            if (syncing && known.has(event.id)) await flag(event.id, "Format Reservio non reconnu");
            continue;
          }

          const occupancy = title.match(/\((\d+)\/(\d+)\)/);

          if (!occupancy) continue;

          const expected = Number(occupancy[1]);

          if (expected === 0 && !syncing) continue;

          const participants = [];
          const matchedIds = new Set<string>();
          const quantities = new Map<string, number>();

          for (const line of description.split(/\r?\n/)) {

            const parts = line.split(",").map(
              (part: string) => part.trim()
            );

            if (parts.length !== 3) continue;

            const multi=parts[0].match(/^(\d+)\s*[x×]\s+(.+)$/i);
            const quantity=multi?Number(multi[1]):1;
            const conductor=multi?multi[2]:parts[0];
            const email = normalizeEmail(parts[1]);
            const phone = normalizePhone(parts[2]);

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;

            const emailMatches = clients.filter(
              (client: any) =>
                normalizeEmail(client.email) === email
            );

            const phoneMatches = clients.filter(
              (client: any) =>
                phone.length >= 10 &&
                normalizePhone(client.phone) === phone
            );

            let status = "manual_review";

            const normalizeName = (value:string) => (value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim().split(/\s+/).sort().join(" ");
            const namesMatch = (client:any) => {
              const name=client.firstname+" "+client.lastname;
              if (normalizeName(conductor)===normalizeName(name)) return true;
              return (client.dogs||[]).some((dog:any)=>dog.active && normalizeName(conductor)===normalizeName(name+" et "+dog.name));
            };
            if (emailMatches.length===1 && phoneMatches.length===1 &&
                emailMatches[0].id===phoneMatches[0].id && namesMatch(emailMatches[0])) {
              const clientId = emailMatches[0].id;

              if (matchedIds.has(clientId)) {
                status = "duplicate";
              } else {
                matchedIds.add(clientId);
                quantities.set(clientId, quantity);
                status = Number.isSafeInteger(quantity)&&quantity>0&&quantity<=Number(occupancy[2])?"matched":"manual_review";
              }

            } else if (
              emailMatches.length > 1 ||
              phoneMatches.length > 1
            ) {
              status = "ambiguous";

            } else if (
              emailMatches.length === 0 &&
              phoneMatches.length === 0
            ) {
              status = "not_found";
            }

            participants.push({
              participant_number: participants.length + 1,
              quantity,
              email_matches: emailMatches.length,
              phone_matches: phoneMatches.length,
              status
            });
          }

          const matched = participants.filter(
            participant => participant.status === "matched"
          ).reduce((n,p)=>n+p.quantity,0);
          const extractedSeats = participants.reduce((n,p)=>n+p.quantity,0);

          if (syncing) {
            const capacity = Number(occupancy[2]);
            if (!event.id || event.status !== "confirmed" ||
                !Number.isFinite(Date.parse(event.updated)) ||
                !Number.isFinite(Date.parse(event.start.dateTime)) ||
                !Number.isFinite(Date.parse(event.end?.dateTime)) ||
                Date.parse(event.start.dateTime) <= Date.now() ||
                Date.parse(event.end.dateTime) <= Date.parse(event.start.dateTime) ||
                !Number.isSafeInteger(capacity) || capacity <= 0 || expected > capacity ||
                expected !== extractedSeats || matched !== expected) {
              await flag(event.id, "Horaires ou inscriptions a verifier");
              continue;
            }
            try {
              let id;
              if (individual && !collective) {
                if (matched!==1) { await flag(event.id,"Binôme individuel à vérifier"); continue; }
                const client=clients.find((c:any)=>c.id===Array.from(matchedIds)[0]);
                const norm=(value:string)=>(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
                const titleName=norm(title.replace(/\(\d+\/1\)\s*$/,""));
                const dogs=(client?.dogs||[]).filter((d:any)=>d.active && [norm(d.name),norm(d.name).split(" ")[0]].some(n=>n&&titleName===norm(client.firstname)+" et "+n));
                if(dogs.length!==1){await flag(event.id,"Binôme individuel à vérifier");continue;}
                id=await rpc("sync_bdsp_individual_calendar_session_v8",{
                  p_external_id:event.id,p_title:title,p_start_at:event.start.dateTime,p_end_at:event.end.dateTime,
                  p_client_id:client.id,p_dog_id:dogs[0].id,p_source_updated_at:event.updated
                });
              } else {
                id = await rpc("sync_bdsp_calendar_quantities_v829", {
                  p_external_id: event.id, p_title: title,
                  p_start_at: event.start.dateTime, p_end_at: event.end.dateTime,
                  p_capacity: capacity, p_client_ids: Array.from(matchedIds),
                  p_quantities: Array.from(matchedIds, id=>quantities.get(id)),
                  p_source_updated_at: event.updated
                });
              }
              outcomes.push({event_id: event.id, session_id: id, status: "processed", participants: matched});
            } catch {
              await flag(event.id, "Synchronisation refusee par la base");
            }
            continue;
          }

          if (importing && Date.parse(event.start.dateTime) === Date.parse(body.target_start)) {
            candidates.push({ event, title, expected, capacity: Number(occupancy[2]),
              valid: expected === extractedSeats && matched === expected && expected === participants.length,
              clientIds: Array.from(matchedIds) });
          }

          previews.push({
            title,
            start: event.start.dateTime,
            expected_participants: expected,
            extracted_participants: extractedSeats,
            extracted_conductors: participants.length,
            matched_participants: matched,
            count_consistent: expected === extractedSeats,
            identity_checks_passed:
              expected === extractedSeats &&
              matched === expected,
            participants
          });
        }

        if (syncing) return reply({success: true, mode: "sync-sessions", space: "BDSP", outcomes, sms_activation_changed: false});
        if (importing) {
          if (candidates.length !== 1) {
            return reply({ error: "Target session not uniquely identified", candidates: candidates.length }, 409);
          }
          const c = candidates[0];
          const event = c.event;
          if (!c.valid || !event.id || event.status !== "confirmed" ||
              !event.end?.dateTime || !Number.isFinite(Date.parse(event.end.dateTime)) ||
              Date.parse(event.end.dateTime) <= Date.parse(event.start.dateTime) ||
              Date.parse(event.start.dateTime) <= Date.now() ||
              !Number.isSafeInteger(c.capacity) || c.capacity < c.expected) {
            return reply({ error: "Session validation failed", database_import: false, sms_enabled: false }, 409);
          }
          const imported = await fetch(`${supabaseUrl}/rest/v1/rpc/import_bdsp_calendar_session`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              p_external_id: event.id,
              p_title: c.title,
              p_start_at: event.start.dateTime,
              p_end_at: event.end.dateTime,
              p_location: null, // Agenda location is not a verified meeting point.
              p_capacity: c.capacity,
              p_client_ids: c.clientIds
            })
          });
          if (!imported.ok) {
            const failure = await imported.json().catch(() => ({}));
            return reply({ error: "Session import rejected", database_status: imported.status,
              database_code: failure.code || null,
              already_imported: failure.message === "Seance deja importee", sms_enabled: false }, 409);
          }
          const sessionId = await imported.json();
          return reply({ success: true, mode: "import-sessions", space: "BDSP",
            session_id: sessionId, title: c.title, start: event.start.dateTime,
            imported_participants: c.clientIds.length, participant_status: "pending",
            database_import: true, sms_enabled: false });
        }

        return reply({
          success: true,
          mode: "preview-participants",
          space: "BDSP",
          sessions_found: previews.length,
          more_calendar_results: Boolean(calendarData.nextPageToken),
          sessions: previews,
          database_import: false,
          sms_enabled: false
        });
      }


      return reply({
        success: true,
        service: "google-calendar-sync",
        mode: "read-calendar",
        token_refresh_success: true,
        period_days: 7,
        event_count: events.length,
        more_results: Boolean(calendarData.nextPageToken),
        events: events.map((event: any) => ({
          title: event.summary || "",
          start: event.start,
          end: event.end,
          has_description: Boolean(event.description),
          has_location: Boolean(event.location)
        })),
        database_import: false,
        sms_enabled: false
      });
    }

   
    if (body.mode !== undefined && body.mode !== "oauth-init") return reply({error: "Unknown mode"}, 400);
    // Remove expired OAuth states
    const cleanupUrl = new URL(
      `${supabaseUrl}/rest/v1/google_oauth_states`
    );

    cleanupUrl.searchParams.set(
      "expires_at", `lte.${new Date().toISOString()}`
    );

    const cleanup = await fetch(cleanupUrl, {
      method: "DELETE",
      headers
    });

    if (!cleanup.ok) {
      return reply({ error: "State cleanup failed" }, 500);
    }

    const state = base64url(
      crypto.getRandomValues(new Uint8Array(32))
    );

    const verifier = await makeVerifier(state, syncToken);
    const challenge = base64url(await sha256(verifier));
    const stateHash = base64url(await sha256(state));

    const result = await fetch(
      `${supabaseUrl}/rest/v1/google_oauth_states`,
      {
        method: "POST",
        headers: {
          ...headers,
          "Prefer": "return=minimal"
        },
        body: JSON.stringify({
          state_hash: stateHash,
          expires_at: new Date(
            Date.now() + 10 * 60 * 1000
          ).toISOString()
        })
      }
    );

    if (!result.ok) {
      return reply({ error: "Unable to initialize OAuth" }, 500);
    }

    const authUrl = new URL(
      "https://accounts.google.com/o/oauth2/v2/auth"
    );

    authUrl.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/calendar.readonly",
      access_type: "offline",
      prompt: "consent",
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
      login_hint: calendarId
    }).toString();

    return reply({
      service: "google-calendar-sync",
      mode: "oauth-init",
      authorization_url: authUrl.toString(),
      expires_in_minutes: 10,
      sms_enabled: false
    });

  } catch {
    return reply({ error: "Internal server error" }, 500);
  }
});
