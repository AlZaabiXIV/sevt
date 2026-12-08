import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.8 — UACS: a spoken play request must execute media playback.
// Drives the real Plexla assistant input against a controlled library.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/apps/plexla.html';
const PORT = 9459, CONNECTOR_PORT = 9609;
const FIX = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');

let pass = 0, fail = 0;
const obs = [];
const log = (id, ok, ev) => { obs.push({ id, ok: !!ok, evidence: String(ev).slice(0, 600) }); if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };

const movie = {
  ratingKey: 1001, key: '/library/metadata/1001', type: 'movie', title: 'World War Z', year: 2013,
  duration: 40000, thumb: '/library/metadata/1001/thumb/1', art: '', summary: 'A former UN investigator searches for the origin of a zombie pandemic.',
  addedAt: Date.now(), librarySectionID: 1, viewOffset: 0,
  Media: [{ id: 'm1', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/1/file.mkv' }] }]
};
const movie2 = Object.assign({}, movie, { ratingKey: 1002, key: '/library/metadata/1002', title: 'Rampage', year: 2018 });

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1'); const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/health') return json({ ok: true, upstream: 'online', version: '2.2.4-avrc' });
  if (p === '/plex/library/sections') return json({ MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
  if (/sections\/1\/all$/.test(p)) return json({ MediaContainer: { size: 2, Metadata: [movie, movie2] } });
  if (/metadata\/1001$/.test(p)) return json({ MediaContainer: { Metadata: [movie] } });
  if (/metadata\/1002$/.test(p)) return json({ MediaContainer: { Metadata: [movie2] } });
  if (p === '/plex/hubs/search') {
    const q = String(u.searchParams.get('query') || '').toLowerCase();
    const pool = [movie, movie2].filter((m) => m.title.toLowerCase().indexOf(q.split(' ')[0]) !== -1 || q.indexOf(m.title.toLowerCase()) !== -1);
    return json({ MediaContainer: { Hub: [{ type: 'movie', Metadata: pool }] } });
  }
  if (p.includes('/thumb')) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(path.join(FIX, 'thumb.png'))); }
  if (p.includes('/transcode/universal/start.m3u8')) { res.setHeader('Content-Type', 'application/vnd.apple.mpegurl'); return res.end(fs.readFileSync(path.join(FIX, 'hls', 'index.m3u8'))); }
  const seg = /(seg\d+\.ts)$/.exec(p);
  if (seg) { res.setHeader('Content-Type', 'video/mp2t'); return res.end(fs.readFileSync(path.join(FIX, 'hls', seg[1]))); }
  if (p === '/plex/availability') return json({ status: 'available' });
  json({ MediaContainer: { Metadata: [], Directory: [] } });
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(process.cwd(), '.vs038-uacs');
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const errors = [];
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description }; return m.result && m.result.result ? m.result.result.value : undefined; };
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

const ask = async (text) => {
  await ev(`(function(){
    var i=document.getElementById('siniPlexInput'); if(!i) return 'no-input';
    i.value=${JSON.stringify(text)};
    var b=document.getElementById('siniPlexSend') || document.querySelector('[data-sini-send]');
    if(b){ b.click(); return 'sent'; }
    i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    return 'enter';
  })()`);
};
const player = () => ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video');
  return {hidden:p.hidden,w:v.videoWidth,paused:v.paused,t:Number(v.currentTime.toFixed(2)),title:(document.getElementById('playerTitle')||{}).textContent};})()`);
const chatText = () => ev(`(function(){var l=document.getElementById('siniPlexLog');return l?l.innerText:'';})()`);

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

  const hasUi = await ev(`!!document.getElementById('siniPlexInput')`);
  log('UACS-01 assistant input is available in Plexla', hasUi === true, 'input=' + hasUi);

  // 1. Plain play
  await ask('play World War Z');
  await sleep(3000);
  const p1 = await player();
  log('UACS-02 "play World War Z" starts the actual movie', p1 && !p1.hidden && p1.w > 0 && !p1.paused && /World War Z/.test(p1.title || ''),
    JSON.stringify(p1));
  const c1 = await chatText();
  log('UACS-03 the assistant acknowledges the real action', /Playing/i.test(c1), c1.slice(-120));

  // 2. Filler wording
  await ev(`document.getElementById('playerBack').click()`); await sleep(600);
  await ask('watch the movie world war z for me');
  await sleep(3000);
  const p2 = await player();
  log('UACS-04 natural filler wording still resolves playback', p2 && !p2.hidden && p2.w > 0, JSON.stringify(p2));
  await ev(`document.getElementById('playerBack').click()`); await sleep(600);

  // 3. "play it again"
  await ask('play World War Z');
  await sleep(2200);
  await ev(`document.getElementById('playerBack').click()`); await sleep(500);
  await ask('play it again');
  await sleep(2500);
  const p3 = await player();
  log('UACS-05 contextual "play it again" replays the same title', p3 && !p3.hidden && p3.w > 0, JSON.stringify(p3));
  await ev(`document.getElementById('playerBack').click()`); await sleep(500);

  // 4. Information question must not start playback
  await ask('what is World War Z about?');
  await sleep(2500);
  const p4 = await player();
  log('UACS-06 an information question does not start playback', p4 && p4.hidden === true, JSON.stringify(p4));

  // 5. Unknown title is reported, not played
  await ask('play a movie that does not exist anywhere');
  await sleep(3000);
  const p5 = await player();
  const c5 = await chatText();
  log('UACS-07 an unknown title reports a real search failure', p5 && p5.hidden === true && /couldn't find|could not find|authorized libraries/i.test(c5), c5.slice(-160));

  // 6. Playback control on the active session
  await ask('play Rampage');
  await sleep(2600);
  await ask('pause');
  await sleep(700);
  const paused = await player();
  await ask('resume');
  await sleep(700);
  const resumed = await player();
  log('UACS-08 pause and resume act on the real session', paused.paused === true && resumed.paused === false,
    JSON.stringify({ paused: paused.paused, resumed: resumed.paused }));
  await ask('stop the movie');
  await sleep(800);
  const stopped = await player();
  log('UACS-09 stop closes playback', stopped.hidden === true, JSON.stringify(stopped));

  log('UACS-10 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'stage038-uacs-results.json'),
    JSON.stringify({ at: new Date().toISOString(), pass, fail, observations: obs }, null, 2));
  try { chrome.kill(); } catch (e) {}
  try { server.close(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
