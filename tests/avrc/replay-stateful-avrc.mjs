import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.8-R1 — stateful transcoder reproduction.
// The stub models a Plex server with a single transcode slot: a closed session
// keeps the slot until it is explicitly stopped, and a new session for another
// media evicts the oldest one. This reproduces the owner's exact sequence:
// A fails, B plays, then A plays again.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/apps/plexla.html';
const PORT = 9469, CONNECTOR_PORT = 9613;
const FIX = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');

let pass = 0, fail = 0; const obs = [];
const log = (id, ok, ev) => { obs.push({ id, ok: !!ok, evidence: String(ev).slice(0, 700) }); if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };

const A = { ratingKey: 2001, key: '/library/metadata/2001', type: 'movie', title: 'Movie A', year: 2020, duration: 40000,
  thumb: '/library/metadata/2001/thumb/1', addedAt: Date.now(), librarySectionID: 1, viewOffset: 0,
  Media: [{ id: 'a1', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/1/a.mkv' }] }] };
const B = Object.assign({}, A, { ratingKey: 2002, key: '/library/metadata/2002', title: 'Movie B', Media: [{ id: 'b1', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/2/b.mkv' }] }] });

// ---- stateful transcoder model ----
const SLOTS = 1;
let active = [];               // [{session,key,at}]
let honourStop = true;         // when false, stop requests are ignored (a real server limitation)
const events = [];
const decisions = new Map();
function slotFor(session, key) {
  // Plex semantics modelled here: restarting the SAME session identifier is an
  // update of that session; a NEW identifier is a second client and needs a
  // free slot. With one slot, the second client is refused until the holder is
  // stopped or evicted by a different media request.
  const sameId = active.find((x) => x.session === session);
  if (sameId) { sameId.key = key; sameId.at = Date.now(); return { ok: true, reused: true }; }
  if (active.length >= SLOTS) {
    const oldest = active[0];
    // A request for a different media evicts the stale holder; the same media
    // with a new identifier is refused instead of opening a second stream.
    if (oldest.key !== key) {
      active = [];
      events.push({ ev: 'evict', key: oldest.key, session: oldest.session, at: Date.now() });
    } else {
      events.push({ ev: 'refuse', key, heldBy: oldest.key, session: oldest.session, at: Date.now() });
      return { ok: false, reused: false };
    }
  }
  active.push({ session, key, at: Date.now() });
  return { ok: true, reused: false };
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1'); const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };

  if (p === '/health') return json({ ok: true, upstream: 'online', version: '2.2.4-avrc' });
  if (p === '/plex/library/sections') return json({ MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
  if (/sections\/1\/all$/.test(p)) return json({ MediaContainer: { size: 2, Metadata: [A, B] } });
  if (/metadata\/2001$/.test(p)) return json({ MediaContainer: { Metadata: [A] } });
  if (/metadata\/2002$/.test(p)) return json({ MediaContainer: { Metadata: [B] } });
  if (/metadata\/\d+\/children$/.test(p)) return json({ MediaContainer: { Metadata: [] } });
  if (p.includes('/thumb')) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(path.join(FIX, 'thumb.png'))); }

  if (p.includes('/transcode/universal/stop')) {
    const sid = String(u.searchParams.get('session') || '');
    events.push({ ev: honourStop ? 'stop' : 'stop-ignored', session: sid, at: Date.now() });
    if (honourStop) active = active.filter((x) => x.session !== sid);
    return json({ ok: true });
  }
  if (p.endsWith('/transcode/universal/decision')) {
    decisions.set(u.searchParams.get('session'), u.search);
    return json({ MediaContainer: {} });
  }
  if (p.includes('/transcode/universal/start.m3u8')) {
    if (decisions.get(u.searchParams.get('session')) !== u.search) {
      res.statusCode = 400;
      return res.end('session lacking decision');
    }
    const key = String(u.searchParams.get('path') || '');
    const sid = String(u.searchParams.get('session') || '');
    const r = slotFor(sid, key);
    events.push({ ev: r.ok ? 'start' : 'start-refused', key, session: sid, reused: r.reused, at: Date.now() });
    if (!r.ok) { res.statusCode = 503; res.setHeader('Content-Type', 'text/plain'); return res.end('no transcode slot'); }
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    return res.end(fs.readFileSync(path.join(FIX, 'hls', 'index.m3u8')));
  }
  const seg = /(seg\d+\.ts)$/.exec(p);
  if (seg) { res.setHeader('Content-Type', 'video/mp2t'); return res.end(fs.readFileSync(path.join(FIX, 'hls', seg[1]))); }
  if (p === '/plex/availability') return json({ status: 'available' });
  json({ MediaContainer: { Metadata: [], Directory: [] } });
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(process.cwd(), '.vs038r1-stateful');
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const errors = [];
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description }; return m.result && m.result.result ? m.result.result.value : undefined; };
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

const playKey = async (key) => {
  await ev(`(function(){
    var b=document.querySelector('.poster[data-key="${key}"] .poster-play') || document.querySelector('[data-play="${key}"]');
    if(b){ b.click(); return; }
    var c=document.querySelector('.poster[data-key="${key}"]'); if(c){ var r=c.getBoundingClientRect();
      c.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:Math.round(r.left+10),clientY:Math.round(r.top+10)})); }
  })()`);
  await sleep(700);
  await ev(`(function(){var b=document.querySelector('#ctxMenu [data-action="play"]'); if(b) b.click();})()`);
  await sleep(2200);
};
const state = () => ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video');
  return {hidden:p.hidden,w:v.videoWidth,paused:v.paused,t:Number(v.currentTime.toFixed(1)),error:!document.getElementById('plError').hidden};})()`);
const close = async (how) => {
  if (how === 'escape') await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}))`);
  else await ev(`(function(){var b=document.getElementById('playerBack'); if(b) b.click();})()`);
  await sleep(600);
};

(async () => {
  await new Promise((r) => server.listen(CONNECTOR_PORT, '127.0.0.1', r));
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160));
  }; });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: APP }); await sleep(1200);
  await ev(`localStorage.clear();
    localStorage.setItem('plexla.bridge','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'a@b.c'}}));
    sessionStorage.setItem('plexla.session', JSON.stringify({uid:'u',at:Date.now()}));`);
  await send('Page.navigate', { url: APP }); await sleep(7000);

  // --- 1. The reported failure, when the server ignores the stop request ---
  honourStop = false;
  active = [];
  events.length = 0;
  await playKey(2001);                  // A plays
  const a1 = await state();
  await close('back');                  // stop is ignored by the server
  await playKey(2001);                  // A again
  await sleep(3000);
  const a2 = await state();
  await close('back');
  await playKey(2002);                  // B
  const b1 = await state();
  await close('back');
  await playKey(2001);                  // A again after B
  const a3 = await state();
  await close('back');
  log('RPL-10 a server that ignores the release no longer blocks the same title',
    a1.w > 0 && a2.w > 0 && a2.error === false && b1.w > 0 && a3.w > 0,
    JSON.stringify({ a1, a2, b1, a3, sessions: events.filter((e) => e.ev.indexOf('start') === 0).slice(0, 4) }));

  // --- 2. With a server that honours the stop, the replay must work ---
  honourStop = true;
  active = [];
  events.length = 0;
  let ok = 0; const failures = [];
  for (let i = 0; i < 10; i++) {
    await playKey(2001);
    const s1 = await state();
    const t1 = s1 && s1.t;
    await sleep(700);
    const s2 = await state();
    const playing = s1 && s1.w > 0 && !s1.hidden && s1.error === false && s2.t > t1;
    await close(i % 2 ? 'escape' : 'back');
    if (playing) ok++; else failures.push({ i: i + 1, s1, s2 });
  }
  log('RPL-11 ten same-title cycles succeed when the session is released',
    ok === 10, 'ok=' + ok + '/10 ' + JSON.stringify(failures.slice(0, 2)));

  // --- 3. Immediate replay (no pause for the release) ---
  await playKey(2001);
  await close('escape');
  await playKey(2001);
  const immediate = await state();
  log('RPL-12 replay immediately after Escape still starts', immediate && immediate.w > 0 && immediate.error === false, JSON.stringify(immediate));
  await close('back');

  // --- 4. No orphaned audio ---
  const silent = await state();
  log('RPL-13 no background audio after closure', silent.hidden === true && silent.paused === true, JSON.stringify(silent));

  log('RPL-14 the client always requested a release on close',
    events.filter((e) => e.ev === 'stop' || e.ev === 'stop-ignored').length >= 10,
    'stops=' + events.filter((e) => e.ev === 'stop' || e.ev === 'stop-ignored').length);

  log('RPL-15 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'stage038-r1-playback-results.json'),
    JSON.stringify({ at: new Date().toISOString(), pass, fail, observations: obs, serverEvents: events }, null, 2));
  try { chrome.kill(); } catch (e) {}
  try { server.close(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
