// Stage 03.1 — deployed authentication backend verification.
// These checks run against the REAL Supabase project (no mocks).
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE";
const BASE = "https://hambdrilihbarknynxic.supabase.co";
const FN = BASE + "/functions/v1/auth-identifier";
const ORIGIN = "https://alzaabixiv.github.io";

let pass = 0, fail = 0;
function log(id, ok, ev) { if (ok) { pass++; console.log("[PASS] " + id + " :: " + ev); } else { fail++; console.log("[FAIL] " + id + " :: " + ev); } }

async function call(identifier, password, ua) {
  const r = await fetch(FN, {
    method: "POST",
    headers: {
      "Content-Type": "application/json", "apikey": ANON, "Authorization": "Bearer " + ANON,
      "Origin": ORIGIN, "User-Agent": ua || "SEVT-Stage031-Verify"
    },
    body: JSON.stringify({ identifier, password })
  });
  const text = await r.text();
  let body = null; try { body = JSON.parse(text); } catch (e) {}
  return { status: r.status, text, body };
}

(async () => {
  // A01 — deployed (not 404)
  let r = await call("stage031-probe@example.invalid", "x");
  log("AUTH-D01 secure endpoint is deployed", r.status !== 404 && r.status !== 501, "status=" + r.status);

  // A02 — unknown email returns a uniform generic 401 (no disclosure)
  log("AUTH-D02 unknown email -> generic 401", r.status === 401 && /invalid username or password/i.test(r.text || "") && r.text.indexOf("@") === -1, "status=" + r.status + " body=" + r.text.slice(0, 90));

  // A03 — unknown username returns the same generic 401 wording
  const r3 = await call("stage031_probe_user", "x");
  log("AUTH-D03 unknown username -> identical generic 401", r3.status === 401 && r3.text === r.text, "status=" + r3.status);

  // A04 — malformed request is rejected without detail
  const r4 = await fetch(FN, { method: "POST", headers: { "Content-Type": "application/json", "apikey": ANON, "Authorization": "Bearer " + ANON, "Origin": ORIGIN }, body: "{}" });
  const t4 = await r4.text();
  log("AUTH-D04 malformed request rejected generically", (r4.status === 400 || r4.status === 401) && t4.indexOf("@") === -1, "status=" + r4.status + " body=" + t4.slice(0, 80));

  // A05 — CORS preflight permits the production origin
  const pre = await fetch(FN, { method: "OPTIONS", headers: { "Origin": ORIGIN, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type,apikey,authorization" } });
  log("AUTH-D05 CORS preflight allows production origin", pre.status === 204 && pre.headers.get("access-control-allow-origin") === ORIGIN, "status=" + pre.status + " acao=" + pre.headers.get("access-control-allow-origin"));

  // A06 — foreign origin is not granted
  const bad = await fetch(FN, { method: "OPTIONS", headers: { "Origin": "https://evil.example", "Access-Control-Request-Method": "POST" } });
  log("AUTH-D06 foreign origin receives no CORS grant", !bad.headers.get("access-control-allow-origin"), "acao=" + bad.headers.get("access-control-allow-origin"));

  // A07 — rate limiting engages for a unique client fingerprint
  const ua = "SEVT-RateLimit-Probe-" + Date.now();
  let sawLimit = false, codes = [];
  for (let i = 0; i < 14; i++) {
    const rr = await call("stage031_ratelimit_" + i, "x", ua);
    codes.push(rr.status);
    if (rr.status === 429) { sawLimit = true; break; }
  }
  log("AUTH-D07 rate limiting engages", sawLimit, "codes=" + codes.join(","));

  // A08 — legacy RPC exposure status (documents whether migration 0005 is applied)
  const legacy = await fetch(BASE + "/rest/v1/rpc/email_for_username", {
    method: "POST", headers: { "Content-Type": "application/json", "apikey": ANON, "Authorization": "Bearer " + ANON },
    body: JSON.stringify({ uname: "stage031_nonexistent_user" })
  });
  const lt = await legacy.text();
  const legacyOpen = legacy.status === 200;
  log("AUTH-D08 legacy identifier lookup is revoked for anon", !legacyOpen, "status=" + legacy.status + " body=" + lt.slice(0, 60));

  console.log("SUMMARY " + (pass + fail) + " checks, " + fail + " FAIL");
  console.log("LEGACY_RPC_EXPOSED=" + legacyOpen);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
