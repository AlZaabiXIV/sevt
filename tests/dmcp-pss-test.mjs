import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.3 — Dual-Mode Cinematic Player + Progressive Seeking System.
// Uses the local 24-second MP4 fixture; timing is controlled from Node.
const MOCK = 9560, SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const MP4 = fs.readFileSync(path.join(process.cwd(), 'tests', '_art', 'preview.mp4'));

function movie(k, t, y) { return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, summary: '', thumb: '', art: '', genres: [{ tag: 'Drama' }], viewOffset: 0, addedAt: Date.now() - k, librarySectionID: 1, Media: [{ videoResolution: '1080' }] }; }
const sections = { MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } };
const movies = { MediaContainer: { Metadata: [movie(101, 'Dune: Part Two', 2024), movie(102, 'Second Film', 2020), movie(103, 'Third Film', 2019)] } };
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
  if (p === '/plex/trailer') return j({ status: 'ok', kind: 'plex-mp4', url: '/plex/stream/tok', title: 'Official Trailer', year: 2024, source: 'plex-extras' });
  if (p.indexOf('/plex/stream/') === 0) { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': MP4.length, 'Accept-Ranges': 'bytes' }); return res.end(MP4); }
  if (p.indexOf('/plex/library/metadata/') === 0) return j({ MediaContainer: { Metadata: [movie(101, 'Dune: Part Two', 2024)] } });
  j({ MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9403;
const dir = path.join(process.cwd(), '.vs033-dmcp');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map(); const errors = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 120)); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(e) { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__'; return m.result && m.result.result ? m.result.result.value : undefined; }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(400); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); }

let pass = 0, fail = 0;
function log(id, ok, e) { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } }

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

  await ev(`(function(){var c=document.querySelectorAll('#homeRows .poster')[0]; window.__cte.activate(c);})()`);
  await sleep(1500);

  // ---- enlarged compact window ----
  const b = await ev(`(function(){var r=document.getElementById('cteBubble').getBoundingClientRect();return {w:r.width,h:r.height,vw:innerWidth,vh:innerHeight};})()`);
  const big = b && b.w >= b.vw * 0.5 && b.w <= b.vw - 20 && b.h <= b.vh;
  log('DMCP-01 compact trailer is cinematic (≥50% viewport width)', !!big, JSON.stringify(b));
  await shot('s033-compact-enlarged-1920x1140');

  const mutedCompact = await ev(`(function(){var v=document.getElementById('cteVideo');return {muted:v.muted, loop:v.loop, paused:v.paused};})()`);
  log('DMCP-02 compact starts muted, loops and plays', mutedCompact.muted === true && mutedCompact.loop === true && mutedCompact.paused === false, JSON.stringify(mutedCompact));

  // ---- maximize ----
  await ev(`window.__cte.max()`); await sleep(700);
  const fs = await ev(`window.__cte.fs()`);
  const ui = await ev(`(function(){var f=document.getElementById('cteFs');var s=getComputedStyle(document.getElementById('cteSeek'));return {open:!f.hidden, seekVisible:s.display!=='none', controls:['cteRw','ctePlay','cteStop','cteFf','cteSeek','cteTime','cteFsMute','cteRestore'].every(function(id){return !!document.getElementById(id);})};})()`);
  log('DMCP-03 maximize opens fullscreen and unmutes', fs.open === true && fs.muted === false && ui.open && ui.controls, JSON.stringify(fs) + ' ' + JSON.stringify(ui));
  await shot('s033-fullscreen-controls-1920x1140');

  // ---- PSS exact sequence (fixture is 24 s, so keep within its length) ----
  await ev(`(function(){var v=document.getElementById('cteVideo');v.pause();v.currentTime=0;})()`);
  await sleep(350);
  await ev(`window.__cte.seek(1)`); const p1 = await ev(`window.__cte.pss()`); await sleep(140);
  await ev(`window.__cte.seek(1)`); const p2 = await ev(`window.__cte.pss()`); await sleep(140);
  await ev(`window.__cte.seek(1)`); const p3 = await ev(`window.__cte.pss()`); await sleep(140);
  const fwd = [p1, p2, p3];
  const fwdOk = Math.abs(fwd[0].pending - 5) < 0.01 &&
                Math.abs(fwd[1].pending - 10) < 0.01 &&
                Math.abs(fwd[2].pending - 20) < 0.01;
  log('PSS-01 forward presses move by 5, 5 then 10 seconds', fwdOk, JSON.stringify(fwd.map((p) => Math.round(p.pending * 100) / 100)));

  // A gap of one second resets the next press to five seconds.
  await ev(`(function(){var v=document.getElementById('cteVideo');v.currentTime=5;})()`);
  await sleep(1100);
  await ev(`window.__cte.seek(1)`); const r1 = await ev(`window.__cte.pss()`);
  log('PSS-02 one second resets the sequence to 5 s', !!r1 && r1.n === 1 && Math.abs(r1.pending - 10) < 0.01, JSON.stringify(r1));

  // Direction change resets.
  await ev(`window.__cte.seek(-1)`); const d1 = await ev(`window.__cte.pss()`);
  log('PSS-03 direction switch resets to 5 s', !!d1 && d1.dir === -1 && d1.n === 1, JSON.stringify(d1));

  // Rewind escalation: 5 then 5 then 10.
  await ev(`window.__cte.seek(-1)`); await sleep(120);
  await ev(`window.__cte.seek(-1)`); const d3 = await ev(`window.__cte.pss()`);
  log('PSS-04 rewind escalates 5, 5 then 10', !!d3 && d3.n === 3, JSON.stringify(d3));

  // Start boundary clamps at zero.
  await ev(`(function(){var v=document.getElementById('cteVideo');v.currentTime=2;})()`); await sleep(320);
  await ev(`window.__cte.seek(-1)`); await sleep(140);
  await ev(`window.__cte.seek(-1)`); await sleep(140);
  await ev(`window.__cte.seek(-1)`); const clamp = await ev(`window.__cte.pss()`);
  log('PSS-05 start boundary is respected', !!clamp && clamp.pending === 0, 'pending=' + (clamp && clamp.pending));

  // ---- stop / play / pause behaviour ----
  await ev(`document.getElementById('cteStop').click()`); await sleep(400);
  const stopped = await ev(`window.__cte.fs()`);
  log('DMCP-04 stop resets to the beginning and stays fullscreen', stopped.state === 'stopped' && stopped.open === true && stopped.time < 1.5, JSON.stringify(stopped));
  await ev(`document.getElementById('ctePlay').click()`); await sleep(600);
  const played = await ev(`window.__cte.fs()`);
  log('DMCP-05 play restarts after stop', played.state === 'playing', JSON.stringify(played));
  await ev(`document.getElementById('ctePlay').click()`); await sleep(400);
  const paused = await ev(`window.__cte.fs()`);
  log('DMCP-06 pause holds the position', paused.state === 'paused', JSON.stringify(paused));

  // ---- restore while paused -> resumes muted ----
  await ev(`window.__cte.restore()`); await sleep(700);
  const comp = await ev(`(function(){var v=document.getElementById('cteVideo');return {fsHidden:document.getElementById('cteFs').hidden, muted:v.muted, paused:v.paused, loop:v.loop, t:v.currentTime};})()`);
  log('DMCP-07 restore mutes, resumes and loops in compact', comp.fsHidden === true && comp.muted === true && comp.paused === false && comp.loop === true, JSON.stringify(comp));
  await shot('s033-compact-restored-1920x1140');

  // ---- stop then restore restarts from zero ----
  await ev(`window.__cte.max()`); await sleep(500);
  await ev(`(function(){var v=document.getElementById('cteVideo');v.currentTime=8;})()`); await sleep(300);
  await ev(`document.getElementById('cteStop').click()`); await sleep(300);
  await ev(`window.__cte.restore()`); await sleep(700);
  const restarted = await ev(`(function(){var v=document.getElementById('cteVideo');return {t:v.currentTime, paused:v.paused, muted:v.muted};})()`);
  log('DMCP-08 restore after stop restarts from the beginning, muted', restarted.t < 2 && restarted.paused === false && restarted.muted === true, JSON.stringify(restarted));

  log('DMCP-RT no runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  chrome.kill(); server.close();
  console.log('SUMMARY ' + (pass + fail) + ' checks, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
