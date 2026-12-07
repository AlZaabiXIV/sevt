// Stage 03.2 — ITDM live verification against the deployed Supabase project.
// Creates a temporary account, registers two devices, and proves target-bound,
// exclusive command claiming. The account is removed by migration 0011.
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE";
const BASE = "https://hambdrilihbarknynxic.supabase.co";
const EMAIL = "sevt.stage032.itdm@example.com";
const PASS = "Stage032!Itdm#2026";

let pass = 0, fail = 0;
function log(id, ok, ev) { if (ok) { pass++; console.log("[PASS] " + id + " :: " + ev); } else { fail++; console.log("[FAIL] " + id + " :: " + ev); } }

async function api(path, { method = "GET", token, body } = {}) {
  const h = { "Content-Type": "application/json", apikey: ANON };
  if (token) h.Authorization = "Bearer " + token;
  const r = await fetch(BASE + path, { method, headers: h, body: body == null ? undefined : JSON.stringify(body) });
  const t = await r.text();
  let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
  return { status: r.status, body: j, text: t };
}
const rpc = (name, args, token) => api("/rest/v1/rpc/" + name, { method: "POST", token, body: args });

(async () => {
  // 0. Ensure a clean, known account.
  let r = await api("/auth/v1/signup", { method: "POST", body: { email: EMAIL, password: PASS } });
  if (r.status !== 200) {
    const s = await api("/auth/v1/token?grant_type=password", { method: "POST", body: { email: EMAIL, password: PASS } });
    r = s;
  }
  const token = r.body && r.body.access_token;
  const uid = r.body && r.body.user && r.body.user.id;
  log("ITDM-00 temporary account authenticated", !!token && !!uid, "status=" + r.status);

  // 1. Register two distinct devices.
  const a = await rpc("itdm_register_device", { p_key: "dev-mainpc-03stage", p_name: "Main PC", p_type: "desktop", p_platform: "win" }, token);
  const b = await rpc("itdm_register_device", { p_key: "dev-tesla-03stage", p_name: "My Tesla", p_type: "vehicle", p_platform: "tesla" }, token);
  const devA = Array.isArray(a.body) ? a.body[0] : a.body;
  const devB = Array.isArray(b.body) ? b.body[0] : b.body;
  log("ITDM-01 two devices register with distinct ids", a.status === 200 && b.status === 200 && devA.id !== devB.id,
      "A=" + (devA && devA.id || '').slice(0, 8) + " B=" + (devB && devB.id || '').slice(0, 8));

  // Re-register A: id must stay stable (identity persistence).
  const a2 = await rpc("itdm_register_device", { p_key: "dev-mainpc-03stage", p_name: "Main PC 2", p_type: "desktop" }, token);
  const devA2 = Array.isArray(a2.body) ? a2.body[0] : a2.body;
  log("ITDM-02 re-registering keeps the identity and updates the name", devA2.id === devA.id && devA2.name === "Main PC 2", "id stable=" + (devA2.id === devA.id));

  // 2. Authorization code bound to the phone controller.
  const code = await rpc("itdm_create_code", { p_device_id: devB.id }, token);
  log("ITDM-03 device code issued", code.status === 200 && /^\d{6}$/.test(String(code.body).replace(/"/g, "")), "code length ok");
  const c = String(code.body).replace(/"/g, "");
  const bad = await rpc("itdm_redeem_code", { p_code: "000000", p_controller_key: "controller-phone-03" }, token);
  log("ITDM-04 wrong code rejected", bad.status >= 400, "status=" + bad.status);
  const red = await rpc("itdm_redeem_code", { p_code: c, p_controller_key: "controller-phone-03" }, token);
  log("ITDM-05 code redeems into a grant bound to the device", red.status === 200, "status=" + red.status);
  const red2 = await rpc("itdm_redeem_code", { p_code: c, p_controller_key: "controller-other-03" }, token);
  log("ITDM-06 code cannot be replayed", red2.status >= 400, "status=" + red2.status);

  // 3. Listing shows grant state per controller.
  const listPhone = await rpc("itdm_list_devices", { p_controller_key: "controller-phone-03" }, token);
  const listOther = await rpc("itdm_list_devices", { p_controller_key: "controller-unpaired-03" }, token);
  const rowsP = Array.isArray(listPhone.body) ? listPhone.body : [];
  const rowsO = Array.isArray(listOther.body) ? listOther.body : [];
  const phoneGranted = rowsP.find((x) => x.id === devB.id);
  const otherGranted = rowsO.find((x) => x.id === devB.id);
  log("ITDM-07 controller sees only granted targets", !!phoneGranted && phoneGranted.granted === true && !!otherGranted && otherGranted.granted === false,
      "phone=" + (phoneGranted && phoneGranted.granted) + " other=" + (otherGranted && otherGranted.granted));

  // 4. Command addressed to the Tesla device.
  const cmdId = crypto.randomUUID();
  const ins = await api("/rest/v1/nav_requests", {
    method: "POST", token,
    body: { id: cmdId, user_id: uid, kind: "voice", label: JSON.stringify({ command: "Play the movie.", targetDeviceId: devB.id }),
            target_device_id: devB.id, controller_device_id: devA.id, interaction_id: "itdm-test-1",
            expires_at: new Date(Date.now() + 60000).toISOString() }
  });
  log("ITDM-08 command stored with an explicit target device", ins.status === 201 || ins.status === 200, "status=" + ins.status);

  // 5. Only the target may claim, exactly once.
  const claimA = await rpc("itdm_claim_command", { p_id: cmdId, p_device_id: devA.id }, token);
  log("ITDM-09 non-target device cannot claim", String(claimA.body).replace(/"/g, "") === "wrong-target", "result=" + claimA.body);
  const claimB = await rpc("itdm_claim_command", { p_id: cmdId, p_device_id: devB.id }, token);
  log("ITDM-10 intended target claims the command", String(claimB.body).replace(/"/g, "") === "claimed", "result=" + claimB.body);
  const claimAgain = await rpc("itdm_claim_command", { p_id: cmdId, p_device_id: devB.id }, token);
  log("ITDM-11 repeat claim is not a second execution", String(claimAgain.body).replace(/"/g, "") === "already-claimed-by-me", "result=" + claimAgain.body);

  // 6. Execution recorded only by the target.
  const execB = await rpc("itdm_mark_executed", { p_id: cmdId, p_device_id: devB.id }, token);
  const execA = await rpc("itdm_mark_executed", { p_id: cmdId, p_device_id: devA.id }, token);
  log("ITDM-12 only the target can mark execution", execB.body === true && execA.body === false, "B=" + execB.body + " A=" + execA.body);

  // 7. Expiry.
  const expId = crypto.randomUUID();
  await api("/rest/v1/nav_requests", { method: "POST", token,
    body: { id: expId, user_id: uid, kind: "voice", label: "{}", target_device_id: devB.id,
            expires_at: new Date(Date.now() - 60000).toISOString() } });
  const claimExp = await rpc("itdm_claim_command", { p_id: expId, p_device_id: devB.id }, token);
  log("ITDM-13 expired command cannot be claimed", String(claimExp.body).replace(/"/g, "") === "expired", "result=" + claimExp.body);

  // 8. Revocation.
  const rev = await rpc("itdm_revoke_device", { p_device_id: devB.id }, token);
  const afterRev = await rpc("itdm_list_devices", { p_controller_key: "controller-phone-03" }, token);
  const stillListed = (Array.isArray(afterRev.body) ? afterRev.body : []).some((x) => x.id === devB.id);
  const claimRev = await rpc("itdm_claim_command", { p_id: expId, p_device_id: devB.id }, token);
  log("ITDM-14 revoked device disappears and cannot claim", rev.body === true && !stillListed && String(claimRev.body).replace(/"/g, "") === "not-authorized",
      "listed=" + stillListed + " claim=" + claimRev.body);

  console.log("SUMMARY " + (pass + fail) + " checks, " + fail + " FAIL");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
