// Stage 03.3 — ITDM device-bound authorization, live against Supabase.
// A temporary account is created, two devices register, and same-account
// impersonation must be rejected. Removed by migration 0013 afterwards.
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE";
const BASE = "https://hambdrilihbarknynxic.supabase.co";
const RUN = Date.now().toString(36);
const EMAIL = "sevt.stage033.itdm+" + RUN + "@example.com";
const PASS = "Stage033!Itdm#2026";
const SA = "secretAAAA-0123456789abcdefghijk";
const SB = "secretBBBB-0123456789abcdefghijk";

let pass = 0, fail = 0;
function log(id, ok, ev) { if (ok) { pass++; console.log("[PASS] " + id + " :: " + ev); } else { fail++; console.log("[FAIL] " + id + " :: " + ev); } }
const str = (x) => String(x).replace(/"/g, "");

async function api(path, { method = "GET", token, body } = {}) {
  const h = { "Content-Type": "application/json", apikey: ANON };
  if (token) h.Authorization = "Bearer " + token;
  const r = await fetch(BASE + path, { method, headers: h, body: body == null ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
  return { status: r.status, body: j, text: t };
}
const rpc = (name, args, token) => api("/rest/v1/rpc/" + name, { method: "POST", token, body: args });

(async () => {
  let r = await api("/auth/v1/signup", { method: "POST", body: { email: EMAIL, password: PASS } });
  if (r.status !== 200) r = await api("/auth/v1/token?grant_type=password", { method: "POST", body: { email: EMAIL, password: PASS } });
  const token = r.body && r.body.access_token;
  const uid = r.body && r.body.user && r.body.user.id;
  log("ITDM-00 account", !!token && !!uid, "status=" + r.status);

  const a = await rpc("itdm_register_device", { p_key: "dev-a-033-" + RUN, p_name: "Main PC", p_type: "desktop", p_platform: "win", p_secret: SA }, token);
  const b = await rpc("itdm_register_device", { p_key: "dev-b-033-" + RUN, p_name: "My Tesla", p_type: "vehicle", p_platform: "tesla", p_secret: SB }, token);
  const devA = Array.isArray(a.body) ? a.body[0] : a.body;
  const devB = Array.isArray(b.body) ? b.body[0] : b.body;
  log("ITDM-01 two devices with distinct ids", a.status === 200 && b.status === 200 && devA.id !== devB.id, "A/B distinct");

  const badReg = await rpc("itdm_register_device", { p_key: "dev-b-033-" + RUN, p_name: "Hijack", p_type: "vehicle", p_secret: SA }, token);
  log("ITDM-02 re-register with the wrong secret is rejected", badReg.status >= 400, "status=" + badReg.status + " body=" + String(badReg.text).slice(0, 80));

  const noSecret = await rpc("itdm_register_device", { p_key: "dev-c-033-" + RUN, p_name: "No secret", p_type: "desktop", p_secret: "" }, token);
  log("ITDM-03 registration without a secret is rejected", noSecret.status >= 400, "status=" + noSecret.status);

  // Readiness before any heartbeat: false.
  const ready0 = await rpc("itdm_target_ready", { p_device_id: devB.id }, token);
  const hb = await rpc("itdm_heartbeat", { p_key: "dev-b-033-" + RUN, p_secret: SB }, token);
  const ready1 = await rpc("itdm_target_ready", { p_device_id: devB.id }, token);
  log("ITDM-04 readiness requires a real heartbeat", ready0.body === false && hb.body === true && ready1.body === true, "before=" + ready0.body + " after=" + ready1.body);

  const badHb = await rpc("itdm_heartbeat", { p_key: "dev-b-033-" + RUN, p_secret: SA }, token);
  log("ITDM-05 heartbeat with the wrong secret is refused", badHb.body === false, "result=" + badHb.body);

  const code = await rpc("itdm_create_code", { p_device_id: devB.id }, token);
  const c = str(code.body);
  const red = await rpc("itdm_redeem_code", { p_code: c, p_controller_key: "controller-phone-033" }, token);
  log("ITDM-06 controller grant created", red.status === 200 && /^\d{6}$/.test(c), "code ok");

  const cmdId = crypto.randomUUID();
  const ins = await api("/rest/v1/nav_requests", { method: "POST", token,
    body: { id: cmdId, user_id: uid, kind: "voice", label: "{}", target_device_id: devB.id,
            expires_at: new Date(Date.now() + 30000).toISOString() } });
  log("ITDM-07 command addressed to Tesla", ins.status === 201 || ins.status === 200, "status=" + ins.status);

  // Impersonation: A presents B's UUID but A's own secret.
  const imp = await rpc("itdm_claim_command", { p_id: cmdId, p_device_id: devB.id, p_secret: SA }, token);
  log("ITDM-08 same-account impersonation is rejected", str(imp.body) === "not-authorized", "result=" + imp.body);

  // A presents its own id (not the target) with its own secret.
  const wrong = await rpc("itdm_claim_command", { p_id: cmdId, p_device_id: devA.id, p_secret: SA }, token);
  log("ITDM-09 non-target device cannot claim", str(wrong.body) === "wrong-target", "result=" + wrong.body);

  const claim = await rpc("itdm_claim_command", { p_id: cmdId, p_device_id: devB.id, p_secret: SB }, token);
  log("ITDM-10 intended device claims with its secret", str(claim.body) === "claimed", "result=" + claim.body);

  const again = await rpc("itdm_claim_command", { p_id: cmdId, p_device_id: devB.id, p_secret: SB }, token);
  log("ITDM-11 duplicate claim is not a second execution", str(again.body) === "already-claimed-by-me", "result=" + again.body);

  const execImp = await rpc("itdm_mark_executed", { p_id: cmdId, p_device_id: devB.id, p_secret: SA }, token);
  const execOk = await rpc("itdm_mark_executed", { p_id: cmdId, p_device_id: devB.id, p_secret: SB }, token);
  log("ITDM-12 forged execution acknowledgement rejected", execImp.body === false && execOk.body === true, "forged=" + execImp.body + " true=" + execOk.body);

  // Offline protection: a registered device that never heartbeated is not ready,
  // and the resulting command is cancelled rather than deferred.
  const cReg = await rpc("itdm_register_device", { p_key: "dev-c-033-" + RUN, p_name: "Offline Tablet", p_type: "tablet", p_platform: "web", p_secret: "secretCCCC-0123456789abcdefghijk" }, token);
  const devC = Array.isArray(cReg.body) ? cReg.body[0] : cReg.body;
  const readyC = await rpc("itdm_target_ready", { p_device_id: devC.id }, token);
  const cmd2 = crypto.randomUUID();
  await api("/rest/v1/nav_requests", { method: "POST", token,
    body: { id: cmd2, user_id: uid, kind: "voice", label: "{}", target_device_id: devC.id,
            expires_at: new Date(Date.now() + 30000).toISOString() } });
  const cancel = await rpc("itdm_cancel_command", { p_id: cmd2 }, token);
  const claimCancelled = await rpc("itdm_claim_command", { p_id: cmd2, p_device_id: devC.id, p_secret: "secretCCCC-0123456789abcdefghijk" }, token);
  log("ITDM-13 a never-connected target is not ready and its command cannot execute",
      readyC.body === false && cancel.body === true && str(claimCancelled.body) !== "claimed",
      "ready=" + readyC.body + " cancel=" + cancel.body + " claim=" + claimCancelled.body);

  // Revocation.
  const rev = await rpc("itdm_revoke_device", { p_device_id: devB.id }, token);
  const claimRev = await rpc("itdm_claim_command", { p_id: cmdId, p_device_id: devB.id, p_secret: SB }, token);
  log("ITDM-14 revoked device cannot claim", rev.body === true && str(claimRev.body) === "not-authorized", "claim=" + claimRev.body);

  console.log("SUMMARY " + (pass + fail) + " checks, " + fail + " FAIL");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
