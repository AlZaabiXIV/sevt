// PLEXLA/SEVT AI Assistant credential and provider proxy.
// Deploy with Supabase Edge Functions. Secrets required:
//   AI_ENCRYPTION_KEY=64 hex characters (32 bytes)
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (provided by Supabase)
//   SEVT_ORIGIN=https://alzaabixiv.github.io
//
// The raw provider key is encrypted at rest with AES-256-GCM and is never returned
// to a client. The function derives the account from the verified Supabase JWT.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ENC_HEX = (Deno.env.get("AI_ENCRYPTION_KEY") || "").trim();
const SEVT_ORIGIN = (Deno.env.get("SEVT_ORIGIN") || "https://alzaabixiv.github.io").replace(/\/+$/, "");

const PROVIDERS: Readonly<Record<string, string>> = Object.freeze({
  openai: "https://api.openai.com/v1",
  deepseek: "https://api.deepseek.com/v1",
  anthropic: "https://api.anthropic.com",
  gemini: "https://generativelanguage.googleapis.com/v1beta",
});
function providerBase(name: string): string | null {
  return Object.prototype.hasOwnProperty.call(PROVIDERS, name) ? PROVIDERS[name] : null;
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
function b64(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)); }
function fromB64(s: string) { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); }
function hexBytes(s: string) {
  if (!/^[0-9a-fA-F]{64}$/.test(s)) return null;
  return Uint8Array.from(s.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
}
async function aesKey() {
  const bytes = hexBytes(ENC_HEX);
  if (!bytes) return null;
  return await crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
async function encrypt(plain: string) {
  const key = await aesKey();
  if (!key) throw new Error("encryption key not configured");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plain));
  return { ciphertext: b64(new Uint8Array(ct)), iv: b64(iv) };
}
async function decrypt(ciphertext: string, iv: string) {
  const key = await aesKey();
  if (!key) throw new Error("encryption key not configured");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
  return new TextDecoder().decode(pt);
}

const RATE = new Map<string, number[]>();
function rateOk(uid: string) {
  const now = Date.now();
  const arr = (RATE.get(uid) || []).filter((t) => now - t < 60000);
  if (arr.length >= 30) { RATE.set(uid, arr); return false; }
  arr.push(now); RATE.set(uid, arr); return true;
}

function providerError(status: number) {
  // Never relay upstream bodies: they can contain request echoes or credentials.
  return { error: "provider_error", status, message: "The AI provider rejected the request." };
}

serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method not allowed" }, origin);
  if (!SUPABASE_URL || !ANON || !SERVICE) return json(503, { error: "backend not configured" }, origin);

  const authMatch = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "");
  const token = authMatch ? authMatch[1].trim() : "";
  if (!token) return json(401, { error: "authentication required" }, origin);

  const anon = createClient(SUPABASE_URL, ANON, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data: userData, error: userErr } = await anon.auth.getUser(token);
  const user = userData && userData.user;
  if (userErr || !user || !user.id) return json(401, { error: "invalid authentication" }, origin);
  if (!rateOk(user.id)) return json(429, { error: "rate limit exceeded" }, origin);

  let body: any;
  try {
    const raw = await req.text();
    if (raw.length > 250000) return json(413, { error: "request too large" }, origin);
    body = JSON.parse(raw || "{}");
  } catch { return json(400, { error: "invalid json" }, origin); }

  const admin = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
  const action = String(body.action || "");

  if (action === "status") {
    const { data, error } = await admin.from("ai_credentials").select("provider,model").eq("user_id", user.id).maybeSingle();
    if (error) return json(500, { error: "status unavailable" }, origin);
    return json(200, {
      ok: true,
      configured: !!data,
      provider: data ? data.provider : "",
      model: data ? data.model : "",
    }, origin);
  }

  if (action === "save") {
    const provider = String(body.provider || "");
    const model = String(body.model || "").slice(0, 120);
    const baseUrl = String(body.baseUrl || "").replace(/\/+$/, "");
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    if (!providerBase(provider)) return json(400, { error: "provider not supported for secure storage" }, origin);
    if (!model) return json(400, { error: "model required" }, origin);
    if (apiKey && apiKey.length > 4096) return json(400, { error: "credential too long" }, origin);

    const { data: existing } = await admin.from("ai_credentials").select("ciphertext,iv,provider").eq("user_id", user.id).maybeSingle();
    if (!apiKey && !existing) return json(400, { error: "credential required" }, origin);
    if (existing && !apiKey && existing.provider !== provider) {
      return json(400, { error: "a new credential is required when changing providers" }, origin);
    }

    let ciphertext = existing ? existing.ciphertext : "";
    let iv = existing ? existing.iv : "";
    if (apiKey) {
      try { const enc = await encrypt(apiKey); ciphertext = enc.ciphertext; iv = enc.iv; }
      catch { return json(503, { error: "credential encryption is not configured" }, origin); }
    }
    const { error } = await admin.from("ai_credentials").upsert({
      user_id: user.id, provider, model, base_url: baseUrl, ciphertext, iv, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) return json(500, { error: "credential save failed" }, origin);
    return json(200, { ok: true, configured: true, provider, model }, origin);
  }

  if (action === "delete") {
    const { error } = await admin.from("ai_credentials").delete().eq("user_id", user.id);
    if (error) return json(500, { error: "credential delete failed" }, origin);
    return json(200, { ok: true, configured: false }, origin);
  }

  if (action === "chat") {
    const { data, error } = await admin.from("ai_credentials").select("*").eq("user_id", user.id).maybeSingle();
    if (error || !data) return json(404, { error: "credential not configured" }, origin);
    const provider = String(data.provider || "");
    const base = (data.base_url && /^https?:\/\//i.test(String(data.base_url)) ? String(data.base_url).replace(/\/+$/, "") : providerBase(provider));
    if (!base) return json(400, { error: "provider not supported" }, origin);
    if (!ENC_HEX) return json(503, { error: "credential backend not configured" }, origin);
    let key: string;
    try { key = await decrypt(data.ciphertext, data.iv); }
    catch { return json(500, { error: "credential decrypt failed" }, origin); }

    const payload = body.payload;
    if (!payload || typeof payload !== "object") return json(400, { error: "payload required" }, origin);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      let url = "", headers: Record<string, string> = { "Content-Type": "application/json", "Accept": "application/json" }, init: RequestInit;
      if (provider === "anthropic") {
        url = base + "/v1/messages";
        headers["x-api-key"] = key;
        headers["anthropic-version"] = "2023-06-01";
      } else if (provider === "gemini") {
        url = base + "/models/" + encodeURIComponent(String(data.model || body.model || "")) + ":generateContent";
        headers["x-goog-api-key"] = key;
      } else {
        // Any OpenAI-compatible provider (including aggregators and local
        // servers activated through the AI Hub) uses this path.
        url = base + "/chat/completions";
        headers.Authorization = "Bearer " + key;
      }
      init = { method: "POST", headers, body: JSON.stringify(payload), signal: controller.signal, redirect: "error", credentials: "omit" };
      const r = await fetch(url, init);
      const text = await r.text();
      if (!r.ok) return json(502, providerError(r.status), origin);
      return new Response(text, { status: 200, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
    } catch (e) {
      return json(504, { error: "provider timeout or network failure" }, origin);
    } finally { clearTimeout(timer); }
  }

  return json(400, { error: "unknown action" }, origin);
});
