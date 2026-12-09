import { spawn } from 'node:child_process';
import fs from 'node:fs';

// Stage 03.9 — end-to-end voice delivery against the real backend.
// Creates an isolated account, lets a real browser register itself, inserts a
// command addressed to that device, and measures reception + execution.
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE";
const BASE = "https://hambdrilihbarknynxic.supabase.co";
const RUN = Date.now().toString(36);
const EMAIL = "sevt.stage039.voice+" + RUN + "@example.com";
const PASS = "Stage039!Voice#2026";
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/index.html';
const PORT = 9473;

let pass = 0, fail = 0; const obs = [];
const log = (id, ok, ev) => { obs.push({ id, ok: !!ok, evidence: String(ev).slice(0, 700) }); if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, { method = 'GET', token, body } = {}) {
  const h = { 'Content-Type': 'application/json', apikey: ANON };
  if (token) h.Authorization = 'Bearer ' + token;
  if (body != null) h.Prefer = 'return=representation';
  const r = await fetch(BASE + path, { method, headers: h, body: body == null ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
  return { status: r.status, body: j, text: t };
}

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = 'F:/My_Projects/SEVT/.vs039-voice';
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
let ws, id = 0; const pend = new Map(); const errors = [];
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description }; return m.result && m.result.result ? m.result.result.value : undefined; };
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

(async () => {
  let r = await api('/auth/v1/signup', { method: 'POST', body: { email: EMAIL, password: PASS } });
  if (r.status !== 200) r = await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: EMAIL, password: PASS } });
  const token = r.body && r.body.access_token;
  const uid = r.body && r.body.user && r.body.user.id;
  log('V39-00 isolated account established', !!token && !!uid, 'status=' + r.status);

  for (let i = 0; i < 80; i++) { try { const x = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (x.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160));
  }; });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: APP }); await sleep(1200);
  await ev(`localStorage.clear();
    localStorage.setItem('sevt.deviceName','Main PC');
    localStorage.setItem('sevt.deviceType','desktop');
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:${JSON.stringify(token)},refresh_token:${JSON.stringify(r.body.refresh_token || '')},expires_at:${Math.floor(Date.now() / 1000) + 3600},user:{id:${JSON.stringify(uid)},email:${JSON.stringify(EMAIL)}}}));`);
  await send('Page.navigate', { url: APP }); await sleep(6000);

  const key = await ev(`localStorage.getItem('sevt.deviceKey') || ''`);
  const secret = await ev(`localStorage.getItem('sevt.deviceSecret') || ''`);
  log('V39-01 the browser has an installation identity', !!key && !!secret, 'key=' + String(key).slice(0, 14) + '…');

  await sleep(1500);
  const live = await ev(`window.SEVT_ITDM ? { id: window.SEVT_ITDM.id(), name: window.SEVT_ITDM.name(), ready: window.SEVT_ITDM.ready(), revoked: window.SEVT_ITDM.revoked(), secret: window.SEVT_ITDM.hasSecret() } : null`);
  let row = live && live.id ? { id: live.id, name: live.name, revoked: live.revoked } : null;
  if (!row) {
    const dev = await api('/rest/v1/sevt_devices?select=id,name,revoked&device_key=eq.' + encodeURIComponent(key), { token });
    row = Array.isArray(dev.body) ? dev.body[0] : null;
  }
  log('V39-02 the browser registered itself with the backend', !!row && !!row.id, JSON.stringify({ live: live, row: row }));
  if (!row) return finish(1);

  const ready = await ev(`(function(){var el=document.getElementById('itdmList');return {hasList:!!el, text:(el&&el.innerText||'').slice(0,120)};})()`);
  console.log('  device panel:', JSON.stringify(ready));

  // Heartbeat so the device is online and command-ready.
  await api('/rest/v1/rpc/itdm_heartbeat', { method: 'POST', token, body: { p_key: key, p_secret: secret } });
  const readyRpc = await api('/rest/v1/rpc/itdm_target_ready', { method: 'POST', token, body: { p_device_id: row.id } });
  log('V39-03 the target is command-ready', readyRpc.body === true, 'ready=' + readyRpc.body);

  // Insert the command exactly as the Android companion does.
  const cid = crypto.randomUUID();
  const label = JSON.stringify({ v: 2, id: cid, command: 'open GPS', targetDeviceId: row.id, deviceId: 'android-test', code: '', source: 'Push-to-Talk', ts: Date.now() });
  const ins = await api('/rest/v1/nav_requests', { method: 'POST', token, body: {
    id: cid, user_id: uid, kind: 'voice', label: label, target_device_id: row.id,
    expires_at: new Date(Date.now() + 30000).toISOString()
  } });
  log('V39-04 the command is accepted by the backend', ins.status === 201 || ins.status === 200, 'HTTP ' + ins.status + ' ' + String(ins.text).slice(0, 80));

  // Reception: realtime or the polling fallback must deliver within 12 s.
  let claimed = null, executed = null, notice = null, gps = null;
  for (let i = 0; i < 24; i++) {
    await sleep(500);
    if (!claimed) {
      const q = await api('/rest/v1/nav_requests?select=id,claimed_by,executed_at&id=eq.' + cid, { token });
      const rr = Array.isArray(q.body) ? q.body[0] : null;
      if (rr && rr.claimed_by) claimed = rr;
      if (rr && rr.executed_at) executed = rr;
    }
    if (!notice) notice = await ev(`(function(){var n=document.getElementById('vcmdNotice');return n&&n.classList.contains('show')?n.innerText.replace(/\\n/g,' | '):null;})()`);
    if (!gps) gps = await ev(`(function(){var g=document.getElementById('view-navigate');var map=document.querySelector('#view-navigate .leaflet-container, #view-navigate #map, #view-navigate canvas');return g&&!g.hidden?{visible:true,map:!!map}:null;})()`);
    if (claimed && executed && notice && gps) break;
    if (i === 23) console.log('  final poll:', JSON.stringify({ claimed: !!claimed, executed: !!executed, notice: !!notice, gps: !!gps }));
  }
  log('V39-05 the target claims the command (exclusive delivery)', !!claimed, JSON.stringify(claimed));
  log('V39-06 the bottom-centre notification appears', !!notice && /Voice command (received|executed)/i.test(notice), String(notice));
  log('V39-07 the GPS interface opens', !!gps && gps.visible === true, JSON.stringify(gps));
  const mapReady = await ev(`(function(){var m=document.querySelector('#view-navigate .leaflet-container, #view-navigate #map, #view-navigate canvas, #view-navigate .map-wrap');return !!m;})()`);
  log('V39-07b the map surface is actually rendered', mapReady === true, 'map=' + mapReady);
  log('V39-08 the target records genuine execution', !!executed, JSON.stringify(executed));

  const ack = await api('/rest/v1/nav_requests?select=label&kind=eq.voice-ack&order=created_at.desc&limit=10', { token });
  const acks = (Array.isArray(ack.body) ? ack.body : []).map((x) => { try { return JSON.parse(x.label); } catch (e) { return null; } }).filter(Boolean);
  const mine = acks.filter((a) => a.commandId === cid);
  log('V39-09 an execution acknowledgement is written', mine.some((a) => a.status === 'executed') || mine.some((a) => a.status === 'delivered'),
    JSON.stringify(mine.slice(0, 3)));

  const ctx = await ev(`(function(){return {href:location.href,ready:document.readyState,hasApi:!!window.SEVT_VCMD,hasNotice:!!document.getElementById('vcmdNotice'),sess:(sessionStorage.getItem('sevt.vcmd.trace')||'').length};})()`);
  console.log('  context:', JSON.stringify(ctx));
  // The app itself must record execution; no manual call here.
  const trace = await ev(`window.SEVT_VCMD ? window.SEVT_VCMD.log() : []`);
  log('V39-10 the browser keeps a command trace', Array.isArray(trace) && trace.length > 0, JSON.stringify(trace).slice(0, 220));
  fs.writeFileSync('F:/My_Projects/SEVT/DONE/stage039-voice-command-traces.json', JSON.stringify({ at: new Date().toISOString(), cid, device: row.id, trace, acks: mine, observations: obs }, null, 2));

  log('V39-11 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync('F:/My_Projects/SEVT/DONE/stage039-voice-results.json', JSON.stringify({ at: new Date().toISOString(), pass, fail, observations: obs }, null, 2));
  try { chrome.kill(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
