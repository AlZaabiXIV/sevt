// Stage 03.7 — DPS live presence integration.
// Creates an isolated account, registers a browser and a vehicle, heartbeats
// the browser, reads the authoritative device list and proves the UTC
// timestamp classification. Then waits out the real expiry window so the
// online -> offline -> online transition is measured, not simulated.
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE";
const BASE = "https://hambdrilihbarknynxic.supabase.co";
const RUN = Date.now().toString(36);
const EMAIL = "sevt.stage037.dps+" + RUN + "@example.com";
const PASS = "Stage037!Dps#2026";
const SECRET_BROWSER = "secretDPS-0123456789abcdefghij";
const SECRET_CAR = "secretCAR-0123456789abcdefghij";
const CONTROLLER = "controller-phone-dps-" + RUN;

let pass = 0, fail = 0;
const log = (id, ok, ev) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };
const str = (x) => String(x).replace(/"/g, '');

async function api(path, { method = 'GET', token, body } = {}) {
  const h = { 'Content-Type': 'application/json', apikey: ANON };
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch(BASE + path, { method, headers: h, body: body == null ? undefined : JSON.stringify(body) });
  const t = await r.text();
  let j = null;
  try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
  return { status: r.status, body: j, text: t };
}
const rpc = (name, args, token) => api('/rest/v1/rpc/' + name, { method: 'POST', token, body: args });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The Android classification, implemented exactly as Udcs.seenMillis does.
function parseUtc(iso) {
  const t = Date.parse(String(iso || ''));
  return Number.isFinite(t) ? t : 0;
}
// The previous Android behaviour: the same text parsed as Dubai local time.
function parseAsLocal(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!m) return 0;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - 4 * 3600 * 1000;
}

(async () => {
  let r = await api('/auth/v1/signup', { method: 'POST', body: { email: EMAIL, password: PASS } });
  if (r.status !== 200) r = await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: EMAIL, password: PASS } });
  const token = r.body && r.body.access_token;
  log('DPS-00 isolated account established', !!token, 'status=' + r.status);

  const regBrowser = await rpc('itdm_register_device', { p_key: 'dps-main-pc-' + RUN, p_name: 'Main PC', p_type: 'desktop', p_platform: 'win', p_secret: SECRET_BROWSER }, token);
  const regCar = await rpc('itdm_register_device', { p_key: 'dps-tesla-' + RUN, p_name: 'My Tesla', p_type: 'vehicle', p_platform: 'tesla', p_secret: SECRET_CAR }, token);
  const browser = Array.isArray(regBrowser.body) ? regBrowser.body[0] : regBrowser.body;
  const car = Array.isArray(regCar.body) ? regCar.body[0] : regCar.body;
  log('DPS-01 browser and vehicle registered', !!browser.id && !!car.id && browser.id !== car.id, 'two distinct ids');

  for (const d of [browser, car]) {
    const code = str((await rpc('itdm_create_code', { p_device_id: d.id }, token)).body);
    await rpc('itdm_redeem_code', { p_code: code, p_controller_key: CONTROLLER }, token);
  }
  const listed0 = await rpc('itdm_list_devices_v2', { p_controller_key: CONTROLLER }, token);
  log('DPS-02 the controller sees every authorized device', Array.isArray(listed0.body) && listed0.body.length >= 2, 'count=' + (Array.isArray(listed0.body) ? listed0.body.length : 'n/a'));

  // Browser heartbeat, as the website sends while command-ready.
  const hb = await rpc('itdm_heartbeat', { p_key: 'dps-main-pc-' + RUN, p_secret: SECRET_BROWSER }, token);
  let list = await rpc('itdm_list_devices_v2', { p_controller_key: CONTROLLER }, token);
  const row = (list.body || []).filter((d) => d.id === browser.id)[0];
  const seen = row && row.last_seen_at;
  log('DPS-03 heartbeat is persisted and returned', hb.body === true && !!seen, String(seen));

  const utcMs = parseUtc(seen);
  const skew = Math.abs(utcMs - Date.now());
  log('DPS-04 the timestamp is UTC and current', utcMs > 0 && skew < 20000, 'skew=' + Math.round(skew / 1000) + 's');

  // Root-cause proof: the shipped website classifies this value as online,
  // while the previous Android parser mis-read the same text.
  const websiteOnline = utcMs > 0 && (Date.now() - utcMs) < 90000;
  const oldAndroidAge = Date.now() - parseAsLocal(seen);
  log('DPS-05 the UTC-aware classification reports the device online', websiteOnline === true, 'age=' + Math.round((Date.now() - utcMs) / 1000) + 's');
  log('DPS-06 the previous local-time parse mis-reports the same device offline',
    oldAndroidAge > 90000, 'diagnosed age=' + Math.round(oldAndroidAge / 1000) + 's (expected ≈ +4h)');

  const ready1 = await rpc('itdm_target_ready', { p_device_id: browser.id }, token);
  log('DPS-07 a heartbeating target is command-ready', ready1.body === true, 'ready=' + ready1.body);

  // Real expiry window (90 s) rather than a simulated one.
  console.log('  waiting 95 s for the authoritative expiry window…');
  await sleep(95000);
  const list2 = await rpc('itdm_list_devices_v2', { p_controller_key: CONTROLLER }, token);
  const row2 = (list2.body || []).filter((d) => d.id === browser.id)[0];
  const ready2 = await rpc('itdm_target_ready', { p_device_id: browser.id }, token);
  log('DPS-08 after the window the target is no longer command-ready', ready2.body === false, 'ready=' + ready2.body);
  log('DPS-09 the device is still registered while offline (not removed)', !!row2 && row2.id === browser.id, 'present=' + !!row2);

  const hb2 = await rpc('itdm_heartbeat', { p_key: 'dps-main-pc-' + RUN, p_secret: SECRET_BROWSER }, token);
  const ready3 = await rpc('itdm_target_ready', { p_device_id: browser.id }, token);
  log('DPS-10 reconnection restores readiness without re-authorization', hb2.body === true && ready3.body === true, 'ready=' + ready3.body);

  const rename = await rpc('itdm_rename_device', { p_id: browser.id, p_name: 'Main PC (renamed)' }, token);
  const list3 = await rpc('itdm_list_devices_v2', { p_controller_key: CONTROLLER }, token);
  const row3 = (list3.body || []).filter((d) => d.id === browser.id)[0];
  log('DPS-11 rename propagates to the authoritative list', rename.body === true && row3 && row3.name === 'Main PC (renamed)', row3 && row3.name);

  console.log('SUMMARY ' + (pass + fail) + ' checks, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
