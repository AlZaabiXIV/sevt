import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R1 evidence — browser-emulated Tesla viewports, not physical.
const SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const MOCK = 9567, PORT = 9410;
const MP4 = fs.readFileSync(path.join(process.cwd(), 'tests', '_art', 'preview.mp4'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const OUT = path.join(process.cwd(), 'DONE', 'screenshots', 'stage034r1'); fs.mkdirSync(OUT, { recursive: true });

function movie(k, t, y) { return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, summary: '', thumb: '/library/metadata/' + k + '/thumb', art: '/library/metadata/' + k + '/art', genres: [{ tag: 'Drama' }], viewOffset: 0, addedAt: Date.now() - k, librarySectionID: 1, Media: [{ videoResolution: '1080' }] }; }
const movies = { MediaContainer: { Metadata: [movie(101, 'No One Will Save You', 2023), movie(102, 'Rampage', 2018), movie(104, 'No Trailer Film', 2018)] } };
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0];
  const j = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/auth/v1/token') return j({ access_token: 'good', refresh_token: 'r2', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 't', email: 't@e.com' } });
  if (p.indexOf('/rest/v1/') === 0) return j([]);
  if (p === '/health') return j({ ok: true, upstream: 'online' });
  if (p.indexOf('/plex/stream/') === 0) { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': MP4.length }); return res.end(MP4); }
  if (/thumb|art|photo/.test(p) || p.indexOf('/plex/photo') === 0) { res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': PNG.length }); return res.end(PNG); }
  if (p === '/plex/library/sections') return j({ MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
  if (p === '/plex/library/onDeck') return j({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/sections/1/all') return j(movies);
  if (p === '/plex/hubs/search') return j({ MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') {
    const key = new URL('http://x' + req.url).searchParams.get('key');
    if (key === '104') return j({ status: 'none', reason: 'trailer-source-not-configured' });
    return j({ status: 'ok', kind: 'plex-mp4', url: '/plex/stream/tok', title: 'Official Trailer', year: 2023, source: 'plex-extras' });
  }
  if (p.indexOf('/plex/library/metadata/') === 0) return j({ MediaContainer: { Metadata: [movie(101, 'No One Will Save You', 2023)] } });
  j({ MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r1-ev'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(e) { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return m.result && m.result.result ? m.result.result.value : undefined; }
async function shot(name) { const m = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', name); }

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: PLEX }); await sleep(1200);
  const seed = `localStorage.clear();localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.deviceKey','evidence-device');localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now()}));localStorage.setItem('plexla.prefs',JSON.stringify({cte:{enabled:true,muted:true},discovery:{enabled:false}}));localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'good',refresh_token:'r1',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'t',email:'t@e.com'}}));`;
  await ev(seed);

  for (const [w, h] of [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: PLEX }); await sleep(3200);
    await shot(`initial-artwork-${w}x${h}`);
    await ev(`window.__cte.activate(document.querySelector('[data-key="101"]'))`); await sleep(1200);
    await shot(`compact-trailer-${w}x${h}`);
    await ev(`window.__cte.max()`); await sleep(900);
    await shot(`fullscreen-restore-${w}x${h}`);
    await ev(`document.getElementById('cteRestore').click()`); await sleep(900);
    await shot(`restored-compact-${w}x${h}`);
    await ev(`window.__cte.dismiss()`); await sleep(300);
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: PLEX }); await sleep(3200);
  await ev(`window.__cte.activate(document.querySelector('[data-key="102"]'))`); await sleep(1000);
  const map = await ev(`(function(){var r=document.getElementById('siniPlex').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: map.x, y: map.y, button: 'right', buttons: 2, clickCount: 1 });
  await sleep(1250);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1400, y: 900, button: 'right', buttons: 2 });
  await sleep(150);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 1400, y: 900, button: 'right', buttons: 0, clickCount: 1 });
  await sleep(400);
  await shot('subsequent-trailer-and-moved-assistant-1920x1140');
  await ev(`document.getElementById('settingsBtn').click()`); await sleep(500);
  await shot('moved-assistant-settings-accessible-1920x1140');

  console.log('done');
  chrome.kill(); server.close();
})().catch((e) => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
