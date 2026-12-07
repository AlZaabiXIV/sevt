import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4 — Persistent Trailer Mode (PTM) and Universal Media Seeking (UMSS).
// Timing is controlled from Node against the real Plexla bundle.
const MOCK = 9561, SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const MP4 = fs.readFileSync(path.join(process.cwd(), 'tests', '_art', 'preview.mp4'));

function movie(k, t, y) { return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, summary: '', thumb: '', art: '', genres: [{ tag: 'Drama' }], viewOffset: 0, addedAt: Date.now() - k, librarySectionID: 1, Media: [{ videoResolution: '1080' }] }; }
const sections = { MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } };
const movies = { MediaContainer: { Metadata: [movie(101, 'Alpha Film', 2024), movie(102, 'Beta Film', 2020), movie(103, 'Gamma Film', 2019), movie(104, 'No Trailer Film', 2018), movie(105, 'Delta Film', 2017)] } };
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0];
  const j = (o) => { try { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); } catch (e) {} };
  if (p.indexOf('/rest/v1/') === 0) return j([]);
  if (p === '/plex/library/sections') return j(sections);
  if (p === '/plex/library/onDeck') return j({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/sections/1/all') return j(movies);
  if (p === '/plex/hubs/search') return j({ MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') {
    const key = new URL('http://x' + req.url).searchParams.get('key');
    if (key === '104') return j({ status: 'none', reason: 'trailer-source-not-configured' });
    return j({ status: 'ok', kind: 'plex-mp4', url: '/plex/stream/tok', title: 'Official Trailer', year: 2024, source: 'plex-extras' });
  }
  if (p.indexOf('/plex/stream/') === 0) { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': MP4.length, 'Accept-Ranges': 'bytes' }); return res.end(MP4); }
  if (p.indexOf('/plex/library/metadata/') === 0) return j({ MediaContainer: { Metadata: [movie(101, 'Alpha Film', 2024)] } });
  j({ MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9404;
const dir = path.join(process.cwd(), '.vs034-umss');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map(); const errors = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160)); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(e) { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__'; return m.result && m.result.result ? m.result.result.value : undefined; }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(400); }

let pass = 0, fail = 0;
function log(id, ok, e) { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } }

const HOVER = (key) => `(function(){var c=document.querySelector('[data-key="${key}"]');if(!c)return false;c.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));return true;})()`;
const LEAVE = (key) => `(function(){var c=document.querySelector('[data-key="${key}"]');if(!c)return false;c.dispatchEvent(new PointerEvent('pointerout',{bubbles:true,pointerType:'mouse'}));return true;})()`;
const TOUCH_DOWN = (key) => `(function(){var c=document.querySelector('[data-key="${key}"]');if(!c)return false;var r=c.getBoundingClientRect();window.__t={x:r.x+10,y:r.y+10};c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',clientX:r.x+10,clientY:r.y+10}));return true;})()`;
const TOUCH_UP = `(function(){if(!window.__t)return false;var e=new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',clientX:window.__t.x,clientY:window.__t.y});document.getElementById('content').dispatchEvent(e);return true;})()`;
const STATE = `(function(){var s=window.__cte.state();var b=document.getElementById('cteBubble').getBoundingClientRect();return {open:s.open,key:s.key,mode:s.mode,kind:s.kind,touch:s.touch,submenu:s.submenuOpen,x:b.x,y:b.y,w:b.width,h:b.height,ctx:!document.getElementById('ctxMenu').hidden};})()`;

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await setV(1920, 1140);
  await send('Page.navigate', { url: PLEX }); await sleep(1200);
  const prefs = { cte: { enabled: true, muted: true }, discovery: { enabled: false } };
  await ev(`localStorage.clear();localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({user:{id:'t',email:'t@e.com'},access_token:'t'}));localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now()}));localStorage.setItem('plexla.prefs',${JSON.stringify(JSON.stringify(prefs))});`);
  await send('Page.navigate', { url: PLEX }); await sleep(2600);

  // ================= Manual cinematic (Stage 03.4-R3) =================
  await ev(`window.__cte.dismiss()`); await sleep(200);
  await ev(HOVER('101')); await sleep(3300);
  let s = await ev(STATE);
  log('PTM-01 hovering a poster opens nothing', s && s.open === false, JSON.stringify({ open: s.open }));

  await ev(`window.__cte.activate(document.querySelector('[data-key="101"]'))`); await sleep(900);
  s = await ev(STATE);
  log('PTM-02 an explicit activation opens the trailer', s && s.open === true && s.key === '101', JSON.stringify({ open: s.open, key: s.key }));
  await ev(LEAVE('101')); await sleep(700);
  s = await ev(STATE);
  log('PTM-03 leaving the poster keeps the manually opened trailer', s && s.open === true, JSON.stringify({ open: s.open }));

  await ev(`document.getElementById('cteClose').click()`); await sleep(400);
  s = await ev(STATE);
  log('PTM-04 the manual Close button dismisses it', s && s.open === false, JSON.stringify({ open: s.open }));

  await ev(`window.__cte.activate(document.querySelector('[data-key="101"]'))`); await sleep(700);
  await ev(`window.__cte.activate(document.querySelector('[data-key="102"]'))`); await sleep(900);
  s = await ev(STATE);
  log('PTM-05 a new manual activation replaces the previous trailer', s && s.open === true && s.key === '102', JSON.stringify({ open: s.open, key: s.key }));

  await ev(`window.__cte.dismiss()`); await sleep(200);
  await ev(TOUCH_DOWN('101')); await sleep(3300);
  s = await ev(STATE);
  await ev(TOUCH_UP); await sleep(400);
  log('PTM-06 a three-second touch hold opens the context menu, not a trailer', s && s.ctx === true && s.open === false, JSON.stringify({ ctx: s.ctx, open: s.open }));
  await ev(`document.body.click()`); await sleep(300);

  // ================= UMSS progressive taps =================
  await ev(`window.__cte.resetMoviePss()`);
  const seq = [];
  for (let i = 0; i < 5; i++) { const t = await ev(`window.__cte.testTap('movie',1,120,1000)`); seq.push(t); await sleep(120); }
  const deltas = [seq[0] - 120, seq[1] - seq[0], seq[2] - seq[1], seq[3] - seq[2], seq[4] - seq[3]];
  log('UMSS-01 rapid taps move 5, 5, 10, 15, 20 seconds', JSON.stringify(deltas) === JSON.stringify([5, 5, 10, 15, 20]), JSON.stringify({ seq, deltas }));

  await sleep(1100);
  const afterGap = await ev(`window.__cte.testTap('movie',1,500,1000)`);
  log('UMSS-02 a gap of 1000 ms or more resets to 5 s', afterGap === 505, 'target=' + afterGap);

  await ev(`window.__cte.resetMoviePss()`);
  await ev(`window.__cte.testTap('movie',1,120,1000)`); await sleep(150);
  const dirChange = await ev(`window.__cte.testTap('movie',-1,120,1000)`);
  log('UMSS-03 direction change resets to 5 s', dirChange === 115, 'target=' + dirChange);

  await ev(`window.__cte.resetMoviePss()`);
  const fwd = await ev(`window.__cte.testTap('movie',1,0,3)`);
  log('UMSS-04 start boundary never seeks below zero', fwd === 2.8, 'target=' + fwd);

  const ctl = await ev(`window.__cte.movieControls()`);
  log('UMSS-05 movie and episode player expose rewind/forward controls', ctl.rw === true && ctl.ff === true, JSON.stringify(ctl));

  // ================= CHS on the fullscreen trailer =================
  await ev(`window.__cte.dismiss()`); await sleep(200);
  await ev(`window.__cte.activate(document.querySelector('[data-key="101"]'))`); await sleep(900);
  await ev(`window.__cte.max()`); await sleep(800);
  // Pause and park at 1 s so the only movement is the continuous seek itself.
  await ev(`(function(){var v=document.getElementById('cteVideo');v.pause();v.currentTime=1;return v.duration;})()`);
  await sleep(400);
  await ev(`(function(){var b=document.getElementById('cteFf');var r=b.getBoundingClientRect();window.__rw={x:r.x+r.width/2,y:r.y+r.height/2};return true;})()`);
  const rw = await ev(`window.__rw`);
  const t0 = await ev(`window.__cte.fs().time`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rw.x, y: rw.y, button: 'left', clickCount: 1 });
  await sleep(1900);
  const beforeActivation = await ev(`window.__cte.fs().time`);
  await sleep(400); // now past 2 s
  const first10 = await ev(`window.__cte.fs().time`);
  await sleep(600);
  const second10 = await ev(`window.__cte.fs().time`);
  log('CHS-01 no continuous seek before the 2 s threshold', Math.abs(beforeActivation - t0) < 1, JSON.stringify({ t0, beforeActivation }));
  log('CHS-02 hold activates a first 10 s seek at 2 s then every 500 ms', Math.abs(first10 - (t0 + 10)) < 2 && Math.abs(second10 - (t0 + 20)) < 2, JSON.stringify({ t0, first10, second10 }));
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rw.x, y: rw.y, button: 'left', clickCount: 1 });
  await sleep(300);
  const atRelease = await ev(`window.__cte.fs().time`);
  await sleep(1200);
  const afterRelease = await ev(`window.__cte.fs().time`);
  log('CHS-03 release stops repetition immediately', Math.abs(atRelease - afterRelease) < 0.6, JSON.stringify({ atRelease, afterRelease }));
  log('CHS-05 long press does not add a duplicate tap seek on release', Math.abs(atRelease - first10) > 6, 'first10=' + first10 + ' atRelease=' + atRelease);

  // playback state preservation: paused stays paused across a hold
  const dbg = await ev(`(function(){var v=document.getElementById('cteVideo');return {p:v.paused,t:typeof v.paused,st:window.__cte.fs().state};})()`);
  console.log('[DBG]', JSON.stringify(dbg));
  const before0 = await ev(`window.__cte.fs().state`);
  if (before0 === 'playing') { await ev(`document.getElementById('ctePlay').click()`); await sleep(500); }
  const stateBefore = await ev(`window.__cte.fs().state`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rw.x, y: rw.y, button: 'left', clickCount: 1 });
  await sleep(2300);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rw.x, y: rw.y, button: 'left', clickCount: 1 });
  await sleep(400);
  const stateAfter = await ev(`window.__cte.fs().state`);
  log('CHS-04 paused playback stays paused after seeking', stateBefore === 'paused' && stateAfter === 'paused', JSON.stringify({ stateBefore, stateAfter, dbg }));

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill(); server.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
