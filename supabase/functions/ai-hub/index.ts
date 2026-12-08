// SEVT Stage 03.4-R3 — Universal AI Integration Hub gateway.
// Stores one encrypted credential per provider-account configuration and
// performs model discovery, genuine model tests and supported balance reads.
// Secrets required: AI_ENCRYPTION_KEY (64 hex chars), SUPABASE_* (provided).
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ENC_HEX = (Deno.env.get("AI_ENCRYPTION_KEY") || "").trim();
const SEVT_ORIGIN = (Deno.env.get("SEVT_ORIGIN") || "https://alzaabixiv.github.io").replace(/\/+$/, "");

type Proto = "openai" | "anthropic" | "gemini" | "ollama" | "none";
type Provider = { base: string; proto: Proto; models?: string };

// Only entry points that are publicly documented are listed. Providers whose
// endpoint needs per-account data use "custom" and require an explicit base URL.
const PROVIDERS: Record<string, Provider> = {
  openai: { base: "https://api.openai.com/v1", proto: "openai" },
  anthropic: { base: "https://api.anthropic.com", proto: "anthropic", models: "/v1/models" },
  deepseek: { base: "https://api.deepseek.com/v1", proto: "openai" },
  gemini: { base: "https://generativelanguage.googleapis.com/v1beta", proto: "gemini" },
  xai: { base: "https://api.x.ai/v1", proto: "openai" },
  mistral: { base: "https://api.mistral.ai/v1", proto: "openai" },
  cohere: { base: "https://api.cohere.com", proto: "none" },
  nvidia: { base: "https://integrate.api.nvidia.com/v1", proto: "openai" },
  perplexity: { base: "https://api.perplexity.ai", proto: "openai" },
  ai21: { base: "https://api.ai21.com/studio/v1", proto: "openai" },
  reka: { base: "https://api.reka.ai/v1", proto: "openai" },
  groq: { base: "https://api.groq.com/openai/v1", proto: "openai" },
  cerebras: { base: "https://api.cerebras.ai/v1", proto: "openai" },
  openrouter: { base: "https://openrouter.ai/api/v1", proto: "openai" },
  together: { base: "https://api.together.xyz/v1", proto: "openai" },
  fireworks: { base: "https://api.fireworks.ai/inference/v1", proto: "openai" },
  deepinfra: { base: "https://api.deepinfra.com/v1/openai", proto: "openai" },
  sambanova: { base: "https://api.sambanova.ai/v1", proto: "openai" },
  hyperbolic: { base: "https://api.hyperbolic.xyz/v1", proto: "openai" },
  novita: { base: "https://api.novita.ai/v3/openai", proto: "openai" },
  nebius: { base: "https://api.studio.nebius.ai/v1", proto: "openai" },
  chutes: { base: "https://llm.chutes.ai/v1", proto: "openai" },
  featherless: { base: "https://api.featherless.ai/v1", proto: "openai" },
  nanogpt: { base: "https://nano-gpt.com/api/v1", proto: "openai" },
  huggingface: { base: "https://router.huggingface.co/v1", proto: "openai" },
  githubmodels: { base: "https://models.inference.ai.azure.com", proto: "openai" },
  baseten: { base: "https://inference.baseten.co/v1", proto: "openai" },
  friendliai: { base: "https://api.friendli.ai/serverless/v1", proto: "openai" },
  moonshot: { base: "https://api.moonshot.cn/v1", proto: "openai" },
  zhipu: { base: "https://open.bigmodel.cn/api/paas/v4", proto: "openai" },
  minimax: { base: "https://api.minimax.chat/v1", proto: "openai" },
  qwen: { base: "https://dashscope.aliyuncs.com/compatible-mode/v1", proto: "openai" },
  bytedance: { base: "https://ark.cn-beijing.volces.com/api/v3", proto: "openai" },
  venice: { base: "https://api.venice.ai/api/v1", proto: "openai" },
  abliteration: { base: "https://api.abliteration.ai/v1", proto: "openai" },
  lmstudio: { base: "http://127.0.0.1:1234/v1", proto: "openai" },
  ollama: { base: "http://127.0.0.1:11434", proto: "ollama" },
};

// Shared provider directory consumed by the website and the Android
// companion, so no device keeps a contradictory hardcoded list.
// `models` are the documented defaults; authenticated discovery replaces them.
const CATALOG = [
  ["openai", "OpenAI", ["gpt-4o", "gpt-4o-mini", "gpt-4.1", "o3-mini"]],
  ["anthropic", "Anthropic", ["claude-sonnet-4-20250514", "claude-3-7-sonnet-latest", "claude-3-5-haiku-latest"]],
  ["deepseek", "DeepSeek", ["deepseek-chat", "deepseek-reasoner"]],
  ["gemini", "Google Gemini", ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.0-flash"]],
  ["openrouter", "OpenRouter", ["openai/gpt-4o", "anthropic/claude-sonnet-4", "deepseek/deepseek-chat"]],
  ["together", "Together AI", ["meta-llama/Llama-3.3-70B-Instruct-Turbo", "Qwen/Qwen2.5-72B-Instruct-Turbo"]],
  ["fireworks", "Fireworks AI", ["accounts/fireworks/models/llama-v3p3-70b-instruct"]],
  ["cerebras", "Cerebras", ["llama-3.3-70b", "llama3.1-8b"]],
  ["xai", "xAI", ["grok-3", "grok-3-mini"]],
  ["mistral", "Mistral AI", ["mistral-large-latest", "mistral-small-latest"]],
  ["groq", "Groq", ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"]],
  ["deepinfra", "DeepInfra", ["meta-llama/Meta-Llama-3.1-70B-Instruct", "mistralai/Mixtral-8x7B-Instruct-v0.1"]],
  ["sambanova", "SambaNova", ["Meta-Llama-3.3-70B-Instruct", "Meta-Llama-3.1-8B-Instruct"]],
  ["hyperbolic", "Hyperbolic", ["meta-llama/Meta-Llama-3.1-70B-Instruct"]],
  ["novita", "Novita AI", ["meta-llama/llama-3.1-70b-instruct", "deepseek/deepseek-r1"]],
  ["nebius", "Nebius AI", ["meta-llama/Meta-Llama-3.1-70B-Instruct"]],
  ["venice", "Venice.ai", ["venice-uncensored", "llama-3.3-70b", "qwen-2.5-coder-32b"]],
  ["abliteration", "Abliteration.ai", ["abliterated-model"]],
  ["perplexity", "Perplexity", ["sonar", "sonar-pro", "sonar-reasoning"]],
  ["ai21", "AI21 Labs", ["jamba-1.5-large", "jamba-1.5-mini"]],
  ["reka", "Reka AI", ["reka-core", "reka-flash"]],
  ["nvidia", "NVIDIA NIM", ["meta/llama-3.1-70b-instruct", "mistralai/mixtral-8x7b-instruct-v0.1"]],
  ["qwen", "Alibaba Qwen", ["qwen-max", "qwen-plus", "qwen-turbo"]],
  ["zhipu", "Z.ai / Zhipu", ["glm-4-plus", "glm-4-air", "glm-4-flash"]],
  ["moonshot", "Moonshot AI", ["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k"]],
  ["minimax", "MiniMax", ["abab6.5s-chat", "abab6.5-chat"]],
  ["bytedance", "ByteDance", ["doubao-pro-32k", "doubao-lite-32k"]],
  ["githubmodels", "GitHub Models", ["gpt-4o", "gpt-4o-mini", "Phi-3.5-MoE-instruct"]],
  ["baseten", "Baseten", ["llama-3-70b"]],
  ["friendliai", "FriendliAI", ["meta-llama-3.1-70b-instruct"]],
  ["chutes", "Chutes", ["deepseek-ai/DeepSeek-V3"]],
  ["featherless", "Featherless AI", ["meta-llama/Meta-Llama-3.1-8B-Instruct"]],
  ["nanogpt", "NanoGPT", ["gpt-4o-mini"]],
  ["huggingface", "Hugging Face", ["meta-llama/Llama-3.3-70B-Instruct"]],
  ["ollama", "Ollama (this or another PC)", []],
  ["lmstudio", "LM Studio (this or another PC)", []],
  ["custom", "Custom Provider", []],
].map((x) => ({ id: x[0] as string, name: x[1] as string, models: x[2] as string[], catalog: false }));

const CATALOG_ONLY: [string, string][] = [
  ["cohere", "Cohere"], ["ibm", "IBM watsonx"], ["azure", "Azure AI"], ["bedrock", "AWS Bedrock"],
  ["vertex", "Google Vertex AI"], ["cloudflare", "Cloudflare Workers AI"], ["oracle", "Oracle Cloud"],
  ["databricks", "Databricks"], ["clarifai", "Clarifai"], ["nlpcloud", "NLP Cloud"],
  ["replicate", "Replicate"], ["portkey", "Portkey"], ["requesty", "Requesty"], ["eden", "Eden AI"],
  ["vercel", "Vercel AI Gateway"], ["publicai", "PublicAI"], ["synthetic", "Synthetic"],
  ["uncensoredllm", "UncensoredLLM.ai"], ["baidu", "Baidu"], ["tencent", "Tencent"],
  ["sarvam", "Sarvam AI"], ["meta", "Meta"], ["microsoft", "Microsoft AI"], ["opencodezen", "OpenCode Zen"],
  ["llamacpp", "llama.cpp"], ["vllm", "vLLM"], ["localai", "LocalAI"], ["jan", "Jan"],
  ["koboldcpp", "KoboldCpp"], ["sglang", "SGLang"], ["textgenwebui", "text-generation-webui"],
];
CATALOG.splice(CATALOG.length - 1, 0, ...CATALOG_ONLY.map((x) => ({ id: x[0], name: x[1], models: [] as string[], catalog: true })));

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
  if (arr.length >= 40) { RATE.set(uid, arr); return false; }
  arr.push(now); RATE.set(uid, arr); return true;
}

function classify(status: number): string {
  if (status === 400) return "Invalid request";
  if (status === 401) return "Authentication failed";
  if (status === 402) return "Payment or credits required";
  if (status === 403) return "Access restricted";
  if (status === 404) return "Endpoint or model unavailable";
  if (status === 429) return "Rate limit or quota exceeded";
  if (status >= 500) return "Provider error";
  return "Provider request failed (HTTP " + status + ")";
}

function cfgBase(cfg: any): string | null {
  const custom = String(cfg.base_url || "").replace(/\/+$/, "");
  if (custom) {
    if (!/^https?:\/\//i.test(custom)) return null;
    if (/^http:\/\//i.test(custom) && !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?/i.test(custom)) return null;
    return custom;
  }
  const p = PROVIDERS[String(cfg.provider || "")];
  return p ? p.base : null;
}
function cfgProto(cfg: any): Proto {
  const explicit = String(cfg.protocol || "");
  if (explicit === "openai" || explicit === "anthropic" || explicit === "gemini" || explicit === "ollama") return explicit;
  const p = PROVIDERS[String(cfg.provider || "")];
  return p ? p.proto : "none";
}

// ---- Outbound destination policy ------------------------------------------
// The public gateway must never become an unrestricted proxy into the host's
// network. Custom endpoints are restricted to public HTTPS destinations, and
// redirects are refused (fetchJson uses redirect:"error").
const BLOCKED_V4: [RegExp, string][] = [
  [/^10\./, "private"], [/^127\./, "loopback"], [/^0\./, "reserved"],
  [/^169\.254\./, "link-local or cloud metadata"], [/^192\.168\./, "private"],
  [/^172\.(1[6-9]|2\d|3[01])\./, "private"], [/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, "carrier-grade NAT"],
  [/^(22[4-9]|23\d|24\d|25[0-5])\./, "reserved"], [/^198\.1[89]\./, "benchmark"],
  [/^192\.0\.2\./, "documentation"], [/^198\.51\.100\./, "documentation"], [/^203\.0\.113\./, "documentation"],
];
function blockedAddress(ip: string): string | null {
  const v = ip.trim().toLowerCase();
  if (!v) return "unresolved address";
  if (v.includes(":")) {
    if (v === "::" || v === "::1") return "loopback";
    if (/^fe[89ab]/.test(v)) return "link-local";
    if (/^f[cd]/.test(v)) return "private";
    if (/^ff/.test(v)) return "multicast";
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return blockedAddress(mapped[1]);
    return null;
  }
  for (const [re, why] of BLOCKED_V4) if (re.test(v)) return why;
  return null;
}
async function validateOutbound(base: string): Promise<string | null> {
  let u: URL;
  try { u = new URL(base); } catch { return "Invalid base URL"; }
  if (u.protocol !== "https:") return "Remote AI endpoints must use HTTPS";
  if (u.username || u.password) return "Credentials are not allowed inside the URL";
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const literal = blockedAddress(host);
  if (literal) return "Destination is not a public address (" + literal + ")";
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return null;
  try {
    const a = await Deno.resolveDns(host, "A");
    const aaaa = await Deno.resolveDns(host, "AAAA").catch(() => [] as string[]);
    const all = [...a, ...aaaa];
    if (!all.length) return "Destination could not be resolved";
    for (const ip of all) {
      const bad = blockedAddress(ip);
      if (bad) return "Destination resolves to a non-public address (" + bad + ")";
    }
  } catch {
    return "Destination could not be resolved";
  }
  return null;
}

function authHeaders(proto: Proto, key: string): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (proto === "anthropic") { h["x-api-key"] = key; h["anthropic-version"] = "2023-06-01"; }
  else if (proto === "gemini") h["x-goog-api-key"] = key;
  else if (key) h.Authorization = "Bearer " + key;
  return h;
}

async function withTimeout<T>(p: (signal: AbortSignal) => Promise<T>, ms = 20000): Promise<T> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await p(c.signal); } finally { clearTimeout(t); }
}

async function fetchJson(url: string, init: RequestInit) {
  const r = await fetch(url, { ...init, redirect: "error", credentials: "omit" });
  const text = await r.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  return { status: r.status, ok: r.ok, data, text };
}

function extractText(proto: Proto, data: any): string {
  if (!data) return "";
  if (proto === "anthropic") {
    const blocks = data.content || [];
    return blocks.filter((b: any) => b && b.type === "text").map((b: any) => b.text || "").join("\n").trim();
  }
  if (proto === "gemini") {
    const c = data.candidates && data.candidates[0];
    const parts = (c && c.content && c.content.parts) || [];
    return parts.map((p: any) => p.text || "").join("").trim();
  }
  if (proto === "ollama") return String((data.message && data.message.content) || data.response || "").trim();
  const m = data.choices && data.choices[0] && data.choices[0].message;
  return String((m && m.content) || "").trim();
}

async function callModel(proto: Proto, base: string, key: string, model: string, prompt: string, maxTokens = 16) {
  const h = authHeaders(proto, key);
  let url = "", body: any;
  if (proto === "anthropic") {
    url = base + "/v1/messages";
    body = { model, max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] };
  } else if (proto === "gemini") {
    url = base + "/models/" + encodeURIComponent(model) + ":generateContent";
    body = { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: maxTokens } };
  } else if (proto === "ollama") {
    url = base + "/api/chat";
    body = { model, messages: [{ role: "user", content: prompt }], stream: false, options: { num_predict: maxTokens } };
  } else if (proto === "openai") {
    url = base + "/chat/completions";
    body = { model, messages: [{ role: "user", content: prompt }], max_tokens: maxTokens };
  } else {
    return { ok: false, status: 400, error: "This provider needs a dedicated adapter that is not implemented yet" };
  }
  const res = await withTimeout((signal) => fetchJson(url, { method: "POST", headers: h, body: JSON.stringify(body), signal }));
  if (!res.ok) return { ok: false, status: res.status, error: classify(res.status) };
  const text = extractText(proto, res.data);
  if (!text) return { ok: false, status: 502, error: "Provider returned no usable model output" };
  return { ok: true, status: 200, text };
}

async function discoverModels(cfg: any, key: string) {
  const base = cfgBase(cfg);
  const proto = cfgProto(cfg);
  if (!base) return { ok: false, status: 400, error: "No base URL for this provider" };
  const h = authHeaders(proto, key);
  let url = "";
  if (proto === "ollama") url = base + "/api/tags";
  else if (proto === "anthropic") url = base + "/v1/models";
  else if (proto === "gemini") url = base + "/models";
  else url = base + "/models";
  const res = await withTimeout((signal) => fetchJson(url, { method: "GET", headers: h, signal }));
  if (!res.ok) return { ok: false, status: res.status, error: classify(res.status) };
  const d = res.data || {};
  let ids: string[] = [];
  if (Array.isArray(d.data)) ids = d.data.map((m: any) => m && (m.id || m.name)).filter(Boolean);
  else if (Array.isArray(d.models)) ids = d.models.map((m: any) => m && (String(m.name || "").replace(/^models\//, "") || m.id)).filter(Boolean);
  else if (Array.isArray(d.data)) ids = d.data;
  if (proto === "ollama" && ids.length === 0) ids = [];
  return { ok: true, models: ids.map((id: string) => ({ id })) };
}

async function readBalance(cfg: any, key: string) {
  const provider = String(cfg.provider || "");
  if (provider === "openrouter") {
    const r = await withTimeout((signal) => fetchJson("https://openrouter.ai/api/v1/credits", { method: "GET", headers: { Authorization: "Bearer " + key }, signal }));
    if (!r.ok) return { ok: false, status: r.status, reason: classify(r.status) };
    const d = r.data && r.data.data;
    if (!d) return { ok: false, status: 502, reason: "Unexpected balance response" };
    const remaining = Number(d.total_credits) - Number(d.total_usage);
    return { ok: true, balance: { amount: remaining, currency: "USD", kind: "remaining", source: "OpenRouter credits" } };
  }
  if (provider === "deepseek") {
    const r = await withTimeout((signal) => fetchJson("https://api.deepseek.com/user/balance", { method: "GET", headers: { Authorization: "Bearer " + key }, signal }));
    if (!r.ok) return { ok: false, status: r.status, reason: classify(r.status) };
    const infos = (r.data && r.data.balance_infos) || [];
    if (!infos.length) return { ok: false, status: 502, reason: "No balance returned" };
    return { ok: true, balance: { amount: Number(infos[0].total_balance), currency: infos[0].currency || "CNY", kind: "remaining", source: "DeepSeek balance" } };
  }
  if (provider === "venice") {
    const base = cfgBase(cfg) || "https://api.venice.ai/api/v1";
    const r = await withTimeout((signal) => fetchJson(base + "/billing/balance", { method: "GET", headers: { Authorization: "Bearer " + key }, signal }));
    if (r.ok && r.data) {
      const amount = r.data.balance ?? r.data.credits ?? r.data.amount;
      if (amount != null) return { ok: true, balance: { amount: Number(amount), currency: r.data.currency || "USD", kind: "remaining", source: "Venice balance" } };
    }
    return { ok: false, status: r.status, reason: "Balance unavailable through this API" };
  }
  return { ok: false, status: 200, reason: "Balance unavailable through this API" };
}

serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method not allowed" }, origin);
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "authentication required" }, origin);
  const userClient = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u, error: ue } = await userClient.auth.getUser(auth.slice(7));
  if (ue || !u || !u.user) return json(401, { error: "invalid session" }, origin);
  const user = u.user;
  if (!rateOk(user.id)) return json(429, { error: "rate limit" }, origin);

  let body: any = {};
  try {
    const raw = await req.text();
    if (raw.length > 250000) return json(413, { error: "request too large" }, origin);
    body = JSON.parse(raw || "{}");
  } catch { return json(400, { error: "invalid json" }, origin); }

  const admin = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
  const action = String(body.action || "");

  if (action === "providers") {
    return json(200, { ok: true, providers: Object.keys(PROVIDERS) }, origin);
  }

  if (action === "list") {
    const { data, error } = await admin.from("ai_configs")
      .select("id,name,provider,protocol,base_url,model,active,last_test,created_at,updated_at")
      .eq("user_id", user.id).order("created_at", { ascending: true });
    if (error) return json(500, { error: "config list failed", detail: error.message }, origin);
    return json(200, { ok: true, configs: data || [] }, origin);
  }

  if (action === "save") {
    const id = String(body.id || "");
    const name = String(body.name || "").trim().slice(0, 60) || "AI configuration";
    const provider = String(body.provider || "").trim().slice(0, 60);
    const protocol = String(body.protocol || "").trim();
    const baseUrl = String(body.baseUrl || "").trim().replace(/\/+$/, "").slice(0, 300);
    const model = String(body.model || "").trim().slice(0, 160);
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    if (!provider) return json(400, { error: "provider required" }, origin);
    if (!model) return json(400, { error: "model required" }, origin);
    if (apiKey && apiKey.length > 8192) return json(400, { error: "credential too long" }, origin);
    if (baseUrl) {
      const bad = await validateOutbound(baseUrl);
      if (bad) return json(400, { error: bad }, origin);
    }

    let row: any = { user_id: user.id, name, provider, protocol: protocol || (cfgProto({ provider }) === "none" ? "openai" : cfgProto({ provider })), base_url: baseUrl, model, updated_at: new Date().toISOString() };
    if (id) {
      const { data: existing } = await admin.from("ai_configs").select("ciphertext,iv").eq("id", id).eq("user_id", user.id).maybeSingle();
      if (!existing) return json(404, { error: "configuration not found" }, origin);
      if (apiKey) { const enc = await encrypt(apiKey); row.ciphertext = enc.ciphertext; row.iv = enc.iv; }
      else { row.ciphertext = existing.ciphertext; row.iv = existing.iv; }
      const { error } = await admin.from("ai_configs").update(row).eq("id", id).eq("user_id", user.id);
      if (error) return json(500, { error: "configuration save failed", detail: error.message }, origin);
      return json(200, { ok: true, id }, origin);
    }
    if (!apiKey && cfgProto({ provider }) !== "ollama") return json(400, { error: "credential required" }, origin);
    if (apiKey) { const enc = await encrypt(apiKey); row.ciphertext = enc.ciphertext; row.iv = enc.iv; }
    const { data, error } = await admin.from("ai_configs").insert(row).select("id").maybeSingle();
    if (error) return json(500, { error: "configuration save failed" }, origin);
    return json(200, { ok: true, id: data && data.id }, origin);
  }

  if (action === "delete") {
    const id = String(body.id || "");
    if (!id) return json(400, { error: "id required" }, origin);
    const { error } = await admin.from("ai_configs").delete().eq("id", id).eq("user_id", user.id);
    if (error) return json(500, { error: "delete failed" }, origin);
    return json(200, { ok: true }, origin);
  }

  async function loadCfg(id: string) {
    const { data, error } = await admin.from("ai_configs").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (error || !data) return null;
    return data;
  }

  if (action === "activate") {
    const id = String(body.id || "");
    const cfg = await loadCfg(id);
    if (!cfg) return json(404, { error: "configuration not found" }, origin);
    await admin.from("ai_configs").update({ active: false }).eq("user_id", user.id);
    await admin.from("ai_configs").update({ active: true }).eq("id", id).eq("user_id", user.id);
    // Keep the existing assistant chat path working: mirror the selected
    // configuration into the legacy single-credential store.
    const legacyProvider = cfgProto(cfg) === "openai" ? "openai" : (cfg.provider === "anthropic" ? "anthropic" : cfg.provider === "gemini" ? "gemini" : "openai");
    await admin.from("ai_credentials").upsert({
      user_id: user.id, provider: legacyProvider, model: cfg.model,
      base_url: cfgBase(cfg) || "", ciphertext: cfg.ciphertext || "", iv: cfg.iv || "",
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    return json(200, { ok: true }, origin);
  }

  if (action === "discover") {
    const cfg = await loadCfg(String(body.id || ""));
    if (!cfg) return json(404, { error: "configuration not found" }, origin);
    if (!ENC_HEX) return json(503, { error: "credential backend not configured" }, origin);
    let key = "";
    try { key = cfg.ciphertext ? await decrypt(cfg.ciphertext, cfg.iv) : ""; } catch { return json(500, { error: "credential decrypt failed" }, origin); }
    const res = await discoverModels(cfg, key);
    return json(res.ok ? 200 : 502, res, origin);
  }

  if (action === "catalog") {
    return json(200, { ok: true, providers: CATALOG }, origin);
  }

  // Transactional validation: never writes, never activates, and never
  // replaces the currently working provider if the candidate fails.
  if (action === "test_draft" || action === "discover_draft") {
    const provider = String(body.provider || "").trim();
    const protocol = String(body.protocol || "").trim();
    const model = String(body.model || "").trim().slice(0, 160);
    const custom = String(body.baseUrl || "").trim().replace(/\/+$/, "").slice(0, 300);
    if (!provider && !custom) return json(400, { error: "provider required" }, origin);
    if (action === "test_draft" && !model) return json(400, { error: "model required" }, origin);
    let base = custom || (PROVIDERS[provider] ? PROVIDERS[provider].base : "");
    if (!base) return json(400, { error: "No base URL for this provider" }, origin);
    const proto = protocol === "openai" || protocol === "anthropic" || protocol === "gemini" || protocol === "ollama"
      ? protocol as Proto
      : cfgProto({ provider, protocol });
    if (proto === "none") return json(400, { error: "This provider needs a documented adapter" }, origin);
    if (custom) {
      const bad = await validateOutbound(base);
      if (bad) return json(400, { error: bad }, origin);
    }
    let key = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    if (!key && body.id) {
      if (!ENC_HEX) return json(503, { error: "credential backend not configured" }, origin);
      const saved = await loadCfg(String(body.id));
      if (!saved) return json(404, { error: "configuration not found" }, origin);
      try { key = saved.ciphertext ? await decrypt(saved.ciphertext, saved.iv) : ""; } catch { return json(500, { error: "credential decrypt failed" }, origin); }
    }
    if (!key && proto !== "ollama") return json(400, { error: "API key required" }, origin);
    const started = Date.now();
    if (action === "discover_draft") {
      const res = await discoverModels({ provider, protocol: proto, base_url: custom }, key);
      return json(res.ok ? 200 : 502, { ...res, latencyMs: Date.now() - started }, origin);
    }
    const res = await callModel(proto, base, key, model, "Reply with the single word OK.");
    const result = { ok: !!(res as any).ok, at: new Date().toISOString(), latencyMs: Date.now() - started, error: (res as any).error || "", sample: (res as any).ok ? String((res as any).text).slice(0, 40) : "" };
    let balance: any = null;
    if ((res as any).ok) {
      try { balance = await readBalance({ provider, base_url: custom }, key); } catch { balance = { ok: false, reason: "Balance unavailable through this API" }; }
    }
    return json((res as any).ok ? 200 : 502, { ok: !!(res as any).ok, result, balance }, origin);
  }

  if (action === "test") {
    const cfg = await loadCfg(String(body.id || ""));
    if (!cfg) return json(404, { error: "configuration not found" }, origin);
    if (!ENC_HEX) return json(503, { error: "credential backend not configured" }, origin);
    let key = "";
    try { key = cfg.ciphertext ? await decrypt(cfg.ciphertext, cfg.iv) : ""; } catch { return json(500, { error: "credential decrypt failed" }, origin); }
    const base = cfgBase(cfg);
    if (!base) return json(400, { error: "No base URL for this provider" }, origin);
    const started = Date.now();
    const res = await callModel(cfgProto(cfg), base, key, String(cfg.model || ""), "Reply with the single word OK.");
    const result = { ok: !!(res as any).ok, at: new Date().toISOString(), latencyMs: Date.now() - started, error: (res as any).error || "", sample: (res as any).ok ? String((res as any).text).slice(0, 40) : "" };
    await admin.from("ai_configs").update({ last_test: result }).eq("id", cfg.id).eq("user_id", user.id);
    if (!(res as any).ok) return json(502, result, origin);
    return json(200, { ok: true, result }, origin);
  }

  if (action === "balance") {
    const cfg = await loadCfg(String(body.id || ""));
    if (!cfg) return json(404, { error: "configuration not found" }, origin);
    let key = "";
    try { key = cfg.ciphertext ? await decrypt(cfg.ciphertext, cfg.iv) : ""; } catch { return json(500, { error: "credential decrypt failed" }, origin); }
    const res = await readBalance(cfg, key);
    return json(200, res, origin);
  }

  return json(400, { error: "unknown action" }, origin);
});
