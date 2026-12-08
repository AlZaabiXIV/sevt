// SEVT secure identifier authentication (Stage 03).
// Deploy with:  supabase functions deploy auth-identifier --no-verify-jwt
//
// Purpose: allow sign-in with a registered email OR a unique username without
// exposing the private registered email address to unauthenticated callers.
// The public `email_for_username` RPC (SECURITY DEFINER, granted to `anon`)
// allowed anyone to enumerate usernames and read private emails. This function
// performs identifier resolution server-side with the service-role key, calls
// Supabase Auth directly, and returns only a session for a correct password.
//
// Responses are deliberately uniform: an unknown identifier, a wrong password
// and a malformed request all return the same generic 401 body. The function
// never returns an email address or confirms that an account exists.
//
// Secrets required (provided automatically by Supabase):
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
// Optional:
//   SEVT_ORIGIN=https://alzaabixiv.github.io

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SEVT_ORIGIN = (Deno.env.get("SEVT_ORIGIN") || "https://alzaabixiv.github.io").replace(/\/+$/, "");

// Rate limiting per client fingerprint. Attempts are counted atomically in the
// database (public.auth_rate_hit) because module memory does not survive isolate
// recycling; the in-memory map is only a fallback when that RPC is unreachable.
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX = 10;
const attempts = new Map<string, { at: number; n: number }>();
let admin: any = null;

async function rateLimitedDurable(fp: string): Promise<boolean> {
  try {
    if (!admin) admin = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin.rpc("auth_rate_hit", { p_fp: fp, p_window_ms: RATE_WINDOW_MS, p_max: RATE_MAX });
    if (error) throw new Error(error.message);
    return data === true;
  } catch {
    return rateLimited(fp);
  }
}

function cors(origin: string): Record<string, string> {
  const ok = origin === SEVT_ORIGIN || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (!ok) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
  };
}
function json(status: number, body: unknown, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function fingerprint(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for") || "";
  const ip = fwd.split(",")[0].trim() || "unknown";
  const ua = (req.headers.get("user-agent") || "").slice(0, 80);
  return ip + "|" + ua;
}

function rateLimited(fp: string): boolean {
  const now = Date.now();
  const cur = attempts.get(fp);
  if (!cur || now - cur.at > RATE_WINDOW_MS) {
    attempts.set(fp, { at: now, n: 1 });
    if (attempts.size > 5000) {
      for (const [k, v] of attempts) if (now - v.at > RATE_WINDOW_MS) attempts.delete(k);
    }
    return false;
  }
  cur.n += 1;
  return cur.n > RATE_MAX;
}

serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });

  if (req.method !== "POST") return json(405, { error: "method not allowed" }, origin);
  if (!SUPABASE_URL || !ANON || !SERVICE) return json(503, { error: "authentication service unavailable" }, origin);

  const fp = fingerprint(req);
  if (await rateLimitedDurable(fp)) return json(429, { error: "Too many attempts. Please wait and try again." }, origin);

  let body: { identifier?: string; password?: string } = {};
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid request." }, origin);
  }
  const identifier = String(body.identifier || "").trim();
  const password = String(body.password || "");
  if (!identifier || !password || identifier.length > 320 || password.length > 200) {
    return json(400, { error: "Invalid request." }, origin);
  }

  // Resolve the identifier to an email server-side. This value never leaves the
  // function: only a session is returned.
  let email = "";
  if (identifier.includes("@")) {
    email = identifier;
  } else {
    try {
      const admin = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await admin
        .from("profiles")
        .select("email")
        .ilike("username", identifier)
        .limit(1)
        .maybeSingle();
      if (!error && data && data.email) email = String(data.email);
    } catch {
      email = "";
    }
  }

  // Perform the password grant even when the identifier did not resolve, so
  // response timing does not reveal account existence.
  const candidate = email || "unknown-" + crypto.randomUUID() + "@invalid.sevt";
  let payload: Record<string, unknown> | null = null;
  try {
    const res = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: ANON, "Content-Type": "application/json" },
      body: JSON.stringify({ email: candidate, password }),
    });
    if (res.ok) payload = await res.json();
  } catch {
    payload = null;
  }

  if (!payload || !payload.access_token) {
    return json(401, { error: "Invalid username or password. Please try again." }, origin);
  }

  const user = (payload.user as Record<string, unknown>) || {};
  return json(200, {
    access_token: payload.access_token,
    refresh_token: payload.refresh_token,
    token_type: payload.token_type || "bearer",
    expires_in: payload.expires_in,
    user: { id: user.id, email: user.email || "" },
  }, origin);
});
