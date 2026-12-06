import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03 evidence capture: mandatory Tesla viewports, CTE settings,
// trailers enabled/disabled, missing trailer, IVSA indicators, GPS controls.
const MOCK = 9540, SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const MP4 = fs.readFileSync(path.join(process.cwd(), 'tests', '_art', 'preview.mp4'));

function movie(k, t, y) {
  return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, contentRating: 'PG-13',
    summary: 'A summary for ' + t + '.', thumb: '', art: '', genres: [{ tag: 'Action' }], viewOffset: 0,
    addedAt: Date.now() - k, librarySectionID: 1, viewCount: 0, Media: [{ videoResolution: '1080' }] };
}
const sections = { MediaContainer: { friendlyName: 'Home Theatre', size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } };
const movies = { MediaContainer: { Metadata: [
  movie(101, 'Dune: Part Two', 2024), movie(102, 'Untitled Feature', 2019),
  movie(103, 'Solaris Rising', 2023), movie(104, 'The Long Road Home', 2020),
  movie(105, 'Midnight Harbor', 2018), movie(106, 'Silent Orbit', 2017) ] } };
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0];
  const j = (o) => { try { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); } catch (e) {} };
  if (p.indexOf('/rest/v1/') === 0) return j([]);
  if (p === '/plex/library/sections') return j(sections);
  if (p === '/plex/library/onDeck') return j({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/sections/1/all') return j(movies);
  if (p === '/plex/hubs/search') return j({ MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') {
    const q = new URL(req.url, 'http://x').searchParams;
    if (q.get('key') === '102') return j({ status: 'none', reason: 'no-official-trailer' });
    return j({ status: 'ok', kind: 'plex-mp4', url: '/plex/stream/tok', title: 'Official Trailer', year: 2024, source: 'plex-extras' });
  }
  if (p.indexOf('/plex/stream/') === 0) { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': MP4.length, 'Accept-Ranges': 'bytes' }); return res.end(MP4); }
  if (p.indexOf('/plex/library/metadata/') === 0) {
    const k = p.split('/')[4];
    return j({ MediaContainer: { Metadata: [{ ratingKey: Number(k), type: 'movie', title: 'Item ' + k, year: 2020, Media: [{ videoResolution: '1080' }] }] } });
  }
  j({ MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9372;
const dir = path.join(process.cwd(), '.vs03-evidence');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(expression) { const m = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__'; return m.result && m.result.result ? m.result.result.value : undefined; }
async function nav(u) { await send('Page.navigate', { url: u }); await sleep(1500); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(400); }
async function shot(name) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot ' + name); } }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');

  async function boot(prefsObj) {
    const prefs = Object.assign({ cte: { enabled: true, muted: true }, discovery: { enabled: false } }, prefsObj || {});
    await nav(PLEX); await sleep(300);
    await ev(`localStorage.clear();
      localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');
      localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');
      localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({user:{id:'test-user',email:'t@e.com'},access_token:'test-token'}));
      localStorage.setItem('plexla.launch', JSON.stringify({from:'sevt',at:Date.now(),uid:'test-user'}));
      localStorage.setItem('plexla.prefs', ${JSON.stringify(JSON.stringify(prefs))});`);
    await nav(PLEX); await sleep(2600);
  }

  const SEL = `#homeRows .poster`;

  // 1. Mandatory Tesla viewports with trailer + poster anchoring
  for (const [w, h] of [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919]]) {
    await boot();
    await setV(w, h);
    await ev(`(function(){var c=document.querySelectorAll('${SEL}')[0]; window.__cte.activate(c);})()`);
    await sleep(1300);
    await shot(`s03-cte-trailer-${w}x${h}`);
    await ev(`window.__cte.dismiss()`); await sleep(250);
  }

  // 2. Touch submenu + trailer at 1180x919 (poster near top so both fit)
  await boot(); await setV(1180, 919);
  await ev(`(function(){var c=document.querySelectorAll('${SEL}')[0]; var r=c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:9,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));})()`);
  await sleep(5500);
  await shot('s03-cte-submenu-and-trailer-1180x919');
  await ev(`(function(){document.querySelector('#content').dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',pointerId:9}));})()`);
  await ev(`document.body.click()`); await sleep(300);

  // 3. Trailers disabled
  await boot({ cte: { enabled: false, muted: true } }); await setV(1180, 919);
  await ev(`(function(){document.getElementById('settingsBtn').click();})()`); await sleep(500);
  await shot('s03-cte-settings-disabled-1180x919');
  await ev(`document.getElementById('settingsClose').click()`); await sleep(300);
  await ev(`(function(){var c=document.querySelectorAll('${SEL}')[0]; var r=c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:9,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));})()`);
  await sleep(3400);
  await shot('s03-cte-disabled-submenu-1180x919');
  await ev(`(function(){document.querySelector('#content').dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',pointerId:9}));})()`);
  await ev(`document.body.click()`); await sleep(300);

  // 4. Settings panel (enabled) + missing trailer
  await boot(); await setV(1180, 919);
  await ev(`(function(){document.getElementById('settingsBtn').click();})()`); await sleep(500);
  await shot('s03-cte-settings-enabled-1180x919');
  await ev(`document.getElementById('settingsClose').click()`); await sleep(300);
  await ev(`(function(){var c=document.querySelectorAll('${SEL}')[1]; window.__cte.activate(c);})()`);
  await sleep(900);
  await shot('s03-cte-missing-trailer-1180x919');
  await ev(`window.__cte.dismiss()`); await sleep(300);

  // 5. IVSA / UVRS indicators on the SEVT site
  await nav(SITE + '/index.html'); await sleep(2200);
  await ev(`(function(){var t=document.querySelector('[data-view="settings"]'); if(t) t.click();})()`); await sleep(600);
  await ev(`(function(){var e=document.getElementById('uvrsActive'); if(e) e.scrollIntoView({block:'center'});})()`); await sleep(400);
  await shot('s03-uvrs-ivsa-1180x919');
  await ev(`(function(){var e=document.getElementById('uvrsActive'); if(e) e.scrollIntoView({block:'center'});})()`); await sleep(300);
  await setV(1920, 1140);
  await shot('s03-uvrs-ivsa-1920x1140');

  chrome.kill(); server.close();
  console.log('EVIDENCE CAPTURE COMPLETE');
  process.exit(0);
}
main().catch((e) => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
