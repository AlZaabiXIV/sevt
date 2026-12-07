// Stage 03.4-R2 — live device management: revoke, revoked filtering, remove.
// Creates a temporary account; migration 0019 removes it afterwards.
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE";
const BASE = "https://hambdrilihbarknynxic.supabase.co";
const RUN = Date.now().toString(36);
const EMAIL = "sevt.stage034r2.dev+" + RUN + "@example.com";
const PASS = "Stage034R2!Dev#2026";
const SA = "secretR2AAAA-0123456789abcdefghij";
const SB = "secretR2BBBB-0123456789abcdefghij";
let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };
const str = (x) => String(x).replace(/"/g, '');

async function api(path, { method = 'GET', token, body } = {}) {
  const h = { 'Content-Type': 'application/json', apikey: ANON };
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch(BASE + path, { method, headers: h, body: body == null ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
  return { status: r.status, body: j, text: t };
}
const rpc = (name, args, token) => api('/rest/v1/rpc/' + name, { method: 'POST', token, body: args });

(async () => {
  let r = await api('/auth/v1/signup', { method: 'POST', body: { email: EMAIL, password: PASS } });
  if (r.status !== 200) r = await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: EMAIL, password: PASS } });
  const token = r.body && r.body.access_token;
  const uid = r.body && r.body.user && r.body.user.id;
  log('DEV-00 temporary account', !!token && !!uid, 'status=' + r.status);

  const keyA = 'r2-dev-a-' + RUN, keyB = 'r2-dev-b-' + RUN;
  const a = await rpc('itdm_register_device', { p_key: keyA, p_name: 'Main PC', p_type: 'desktop', p_platform: 'win', p_secret: SA }, token);
  const b = await rpc('itdm_register_device', { p_key: keyB, p_name: 'My Tesla', p_type: 'vehicle', p_platform: 'tesla', p_secret: SB }, token);
  const devA = Array.isArray(a.body) ? a.body[0] : a.body;
  const devB = Array.isArray(b.body) ? b.body[0] : b.body;
  log('DEV-01 two devices register', a.status === 200 && b.status === 200 && devA.id !== devB.id, 'A=' + devA.id + ' B=' + devB.id);

  let l = await rpc('itdm_list_devices_v2', { p_controller_key: keyA }, token);
  const rows0 = Array.isArray(l.body) ? l.body : [];
  log('DEV-02 v2 list returns every registration with revoked state', l.status === 200 && rows0.length === 2 && rows0.every((x) => x.revoked === false), 'rows=' + rows0.length);

  const rv = await rpc('itdm_revoke_device', { p_device_id: devB.id }, token);
  log('DEV-03 revoke returns true', rv.status === 200 && rv.body === true, 'body=' + JSON.stringify(rv.body));

  l = await rpc('itdm_list_devices_v2', { p_controller_key: keyA }, token);
  const rows1 = Array.isArray(l.body) ? l.body : [];
  const bRow = rows1.find((x) => x.id === devB.id);
  const legacy = await rpc('itdm_list_devices', { p_controller_key: keyA }, token);
  const legacyRows = Array.isArray(legacy.body) ? legacy.body : [];
  log('DEV-04 revoked device is labelled in v2 and excluded from active targets', !!bRow && bRow.revoked === true && legacyRows.length === 1 && legacyRows[0].id === devA.id, JSON.stringify({ v2: rows1.map((x) => [x.name, x.revoked]), active: legacyRows.length }));

  const badRestore = await rpc('itdm_restore_device', { p_device_id: devB.id, p_key: keyA, p_secret: SB }, token);
  const wrongSecret = await rpc('itdm_restore_device', { p_device_id: devB.id, p_key: keyB, p_secret: SA }, token);
  const goodRestore = await rpc('itdm_restore_device', { p_device_id: devB.id, p_key: keyB, p_secret: SB }, token);
  const afterRestore = await rpc('itdm_list_devices_v2', { p_controller_key: keyA }, token);
  const bRestored = (Array.isArray(afterRestore.body) ? afterRestore.body : []).find(function (x) { return x.id === devB.id; });
  log('DEV-04a only the same browser (key + secret) can restore itself', badRestore.body === false && wrongSecret.body === false && goodRestore.body === true && !!bRestored && bRestored.revoked === false, JSON.stringify({ badRestore: badRestore.body, wrongSecret: wrongSecret.body, goodRestore: goodRestore.body, revoked: bRestored && bRestored.revoked }));
  const revokeAgain = await rpc('itdm_revoke_device', { p_device_id: devB.id }, token);

  const claim = await rpc('itdm_claim_command', { p_id: '00000000-0000-0000-0000-000000000001', p_device_id: devB.id, p_secret: SB }, token);
  log('DEV-05 a revoked device cannot claim a command', claim.body === 'not-authorized', 'body=' + JSON.stringify(claim.body));

  const code = await rpc('itdm_create_code', { p_device_id: devB.id }, token);
  log('DEV-06 a revoked device cannot be re-authorized by code', code.status >= 400, 'status=' + code.status);

  const selfRemove = await rpc('itdm_remove_device', { p_device_id: devA.id, p_controller_key: keyA }, token);
  log('DEV-07 the current browser cannot remove itself', selfRemove.status >= 400, 'status=' + selfRemove.status + ' ' + str(selfRemove.text).slice(0, 60));

  const rm = await rpc('itdm_remove_device', { p_device_id: devB.id, p_controller_key: keyA }, token);
  l = await rpc('itdm_list_devices_v2', { p_controller_key: keyA }, token);
  const rows2 = Array.isArray(l.body) ? l.body : [];
  log('DEV-08 Remove permanently deletes the obsolete registration', rm.body === true && rows2.length === 1 && rows2[0].id === devA.id, JSON.stringify({ removed: rm.body, rows: rows2.length }));

  const regAgain = await rpc('itdm_register_device', { p_key: keyB, p_name: 'Old Main PC', p_type: 'desktop', p_platform: 'win', p_secret: SB }, token);
  const again = Array.isArray(regAgain.body) ? regAgain.body[0] : regAgain.body;
  log('DEV-09 a removed browser registers as a new identity requiring authorization', regAgain.status === 200 && again.id !== devB.id && again.revoked === false, JSON.stringify({ old: devB.id, new: again.id }));

  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
