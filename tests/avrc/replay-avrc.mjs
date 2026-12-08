import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.8 — same-title replay (MPS) reproduction and acceptance.
// The stub can refuse the first N transcode attempts for a title, which is the
// observable effect of a stale Plex session or a transient connector failure.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/apps/plexla.html';
const PORT = 9457, CONNECTOR_PORT = 9607;
const FIX = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');
const OUT = path.join(process.cwd(), 'DONE', 'screenshots', 'stage038');
fs.mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0;
const obs = [];
const log = (id, ok, ev) => {
  obs.push({ id, ok: !!ok, evidence: String(ev).slice(0, 700) });
  if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); }
};

const movie = {
  ratingKey: 1001, key: '/library/metadata/1001', type: 'movie', title: 'AVRC Replay', year: 2026,
  duration: 12000, thumb: '/library/metadata/1001/thumb/1', art: '', summary: '',
  addedAt: Date.now(), librarySectionID: 1, viewOffset: 0,
  Media: [{ id: 'm1', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/1/file.mkv' }] }]
};

// per-key attempt accounting
const attempts = new Map();
let refuseFirst = 0;           // fail the first N attempts for every key
let refuseForever = false;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };

  if (p === '/health') return json({ ok: true, upstream: 'online', version: '2.2.4-avrc' });
  if (p === '/plex/library/sections') return json({ MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
  if (/sections\/1\/all$/.test(p)) return json({ MediaContainer: { size: 1, Metadata: [movie] } });
  if (/metadata\/1001$/.test(p)) return json({ MediaContainer: { Metadata: [movie] } });
  if (/metadata\/1001\/children$/.test(p)) return json({ MediaContainer: { Metadata: [] } });
  if (p.includes('/thumb')) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(path.join(FIX, 'thumb.png'))); }
  if (p.includes('/transcode/universal/start.m3u8')) {
    const key = String(u.searchParams.get('path') || 'unknown') + '|' + String(u.searchParams.get('session') || '');
    const byItem = String(u.searchParams.get('path') || 'unknown');
    const n = (attempts.get(byItem) || 0) + 1;
    attempts.set(byItem, n);
    if (refuseForever || n <= refuseFirst) {
      console.log('    transcode refused attempt', n, 'for', byItem);
      res.statusCode = 500; res.setHeader('Content-Type', 'text/plain');
      return res.end('transcode session unavailable');
    }
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    console.log('    transcode served attempt', n);
    return res.end(fs.readFileSync(path.join(FIX, 'hls', 'index.m3u8')));
  }
  const seg = /(seg\d+\.ts)$/.exec(p);
  if (seg) { res.setHeader('Content-Type', 'video/mp2t'); return res.end(fs.readFileSync(path.join(FIX, 'hls', seg[1]))); }
  if (p === '/plex/availability') return json({ status: 'available' });
  json({ MediaContainer: { Metadata: [], Directory: [] } });
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(process.cwd(), '.vs038-replay');
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const errors = [];
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description }; return m.result && m.result.result ? m.result.result.value : undefined; };
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(m.result.data, 'base64')); }

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

const playerState = () => ev(`(function(){
  var p=document.getElementById('player'),v=document.getElementById('video');
  var rc=p.getBoundingClientRect();
  return {hidden:p.hidden,pos:getComputedStyle(p).position,inView:rc.top<innerHeight&&rc.height>0,
    videoW:v.videoWidth,paused:v.paused,t:Number(v.currentTime.toFixed(2)),ready:v.readyState,
    spinner:!!document.querySelector('.pl-buffer, .player .spinner')};
})()`);

async function openByPlay() {
  await ev(`(function(){var b=document.querySelector('.poster-play'); if(b) b.click();})()`);
}
async function closeBy(kind) {
  if (kind === 'escape') await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}))`);
  else if (kind === 'back') await ev(`document.getElementById('playerBack').click()`);
  else await ev(`(function(){var v=document.getElementById('video');try{v.pause();}catch(e){};document.getElementById('playerBack').click();})()`);
  await sleep(600);
}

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
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'avrc-user',email:'a@b.c'}}));
    sessionStorage.setItem('plexla.session', JSON.stringify({uid:'avrc-user',at:Date.now()}));`);
  await send('Page.navigate', { url: APP }); await sleep(7000);

  const ready = await ev(`document.querySelectorAll('.poster').length`);
  log('RPL-01 controlled library renders', ready >= 1, 'posters=' + ready);
  if (!ready) return finish(1);

  // A movie that reached its end would resume at a finished position; start the
  // replay test from a clean local state so every cycle is a genuine replay.
  await ev(`(function(){Object.keys(localStorage).forEach(function(k){ if(k.indexOf('plexla.')===0 && k!=='plexla.bridge' && k!=='plexla.connector.dev') localStorage.removeItem(k); });})()`);

  // --- Ten same-title cycles, alternating the three close paths ---
  const kinds = ['escape', 'back', 'stop'];
  let cyclesOk = 0; const details = [];
  for (let i = 0; i < 10; i++) {
    await openByPlay();
    await sleep(2200);
    const a = await playerState();
    const t1 = a && a.t;
    await sleep(900);
    const b = await playerState();
    const playing = a && !a.hidden && a.pos === 'fixed' && a.videoW > 0 && b && b.t > t1;
    await closeBy(kinds[i % 3]);
    const c = await playerState();
    const closed = c && c.hidden === true && c.paused === true;
    if (playing && closed) cyclesOk++;
    else details.push({ cycle: i + 1, close: kinds[i % 3], playing, closed, a, b, c });
  }
  log('RPL-02 ten consecutive same-title replay cycles play and close cleanly', cyclesOk === 10, 'ok=' + cyclesOk + '/10 ' + JSON.stringify(details.slice(0, 2)));

  // --- Escape specifically, then immediate replay ---
  await openByPlay(); await sleep(2000);
  await closeBy('escape');
  await openByPlay(); await sleep(2500);
  const escReplay = await playerState();
  log('RPL-03 Escape then immediate replay plays the same title', escReplay && !escReplay.hidden && escReplay.videoW > 0 && !escReplay.paused, JSON.stringify(escReplay));
  await closeBy('back');

  // --- Rapid double play click ---
  await ev(`(function(){var b=document.querySelector('.poster-play'); if(b){b.click();b.click();b.click();}})()`);
  await sleep(2500);
  const rapid = await ev(`(function(){var vids=document.querySelectorAll('#player video');var v=document.getElementById('video');
    return {playerVideos:vids.length, paused:v.paused, w:v.videoWidth, hidden:document.getElementById('player').hidden};})()`);
  log('RPL-04 rapid repeated Play stays one session', rapid && rapid.playerVideos === 1 && !rapid.paused && rapid.w > 0, JSON.stringify(rapid));
  await closeBy('back');

  // --- Stale session: the first two transcode attempts are refused ---
  attempts.clear();
  refuseFirst = 2;
  await openByPlay();
  await sleep(9000);             // give bounded recovery time
  const recovered = await playerState();
  const recoveredUi = await ev(`(function(){return {error:!document.getElementById('plError').hidden, spinner:!!document.querySelector('.pl-buffer')};})()`);
  log('RPL-05 a refused transcode recovers instead of spinning forever',
    recovered && !recovered.hidden && recovered.videoW > 0 && recoveredUi && recoveredUi.error === false,
    JSON.stringify({ state: recovered, ui: recoveredUi }));
  await shot('replay-recovered');
  await closeBy('back');

  // --- Permanent failure must surface an actionable error ---
  attempts.clear();
  refuseFirst = 0; refuseForever = true;
  await openByPlay();
  await sleep(11000);
  const failed = await ev(`(function(){
    var p=document.getElementById('player'), v=document.getElementById('video');
    var txt=document.getElementById('plError').innerText;
    return {hidden:p.hidden, paused:v.paused, buffering:!!document.querySelector('.pl-buffer'),
      hasMessage:/Playback could not start|refused or dropped/i.test(txt),
      retry:!!document.querySelector('#plRetry')};
  })()`);
  log('RPL-06 a permanently failing stream reports an actionable error and offers retry',
    failed && failed.hasMessage && failed.retry === true, JSON.stringify(failed));
  await shot('replay-failure');
  refuseForever = false;

  // --- No orphaned audio after the last close ---
  await closeBy('back');
  const silent = await playerState();
  log('RPL-07 no background audio after closure', silent && silent.hidden === true && silent.paused === true, JSON.stringify(silent));

  log('RPL-08 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'stage038-replay-results.json'),
    JSON.stringify({ at: new Date().toISOString(), pass, fail, observations: obs }, null, 2));
  try { chrome.kill(); } catch (e) {}
  try { server.close(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
