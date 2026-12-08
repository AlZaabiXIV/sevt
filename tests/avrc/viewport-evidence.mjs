import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.7 — screenshot evidence at the four mandatory Tesla viewports.
// Uses the same controlled connector and real HLS fixture as the playback suite.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/apps/plexla.html';
const PORT = 9455, CONNECTOR_PORT = 9605;
const FIX = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');
const OUT = path.join(process.cwd(), 'DONE', 'screenshots', 'stage037');
fs.mkdirSync(OUT, { recursive: true });

const movie = {
  ratingKey: 1001, key: '/library/metadata/1001', type: 'movie', title: 'AVRC Moving Test', year: 2026,
  duration: 12000, thumb: '/library/metadata/1001/thumb/1', art: '', summary: '',
  addedAt: Date.now(), librarySectionID: 1, viewOffset: 0,
  Media: [{ id: 'm1', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/1/file.mkv' }] }]
};

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1'); const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/health') return json({ ok: true, upstream: 'online', version: '2.2.4-avrc' });
  if (p === '/plex/library/sections') return json({ MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
  if (/sections\/1\/all$/.test(p)) return json({ MediaContainer: { size: 1, Metadata: [movie] } });
  if (/metadata\/1001$/.test(p)) return json({ MediaContainer: { Metadata: [movie] } });
  if (p.includes('/thumb')) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(path.join(FIX, 'thumb.png'))); }
  if (p.includes('/transcode/universal/start.m3u8')) {
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    return res.end(fs.readFileSync(path.join(FIX, 'hls', 'index.m3u8')));
  }
  const seg = /(seg\d+\.ts)$/.exec(p);
  if (seg) { res.setHeader('Content-Type', 'video/mp2t'); return res.end(fs.readFileSync(path.join(FIX, 'hls', seg[1]))); }
  if (p === '/plex/availability') return json({ status: 'available' });
  json({ MediaContainer: { Metadata: [], Directory: [] } });
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(process.cwd(), '.vs037-vp');
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return m.result && m.result.result ? m.result.result.value : undefined; };
async function shot(name) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', name); } }

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });

(async () => {
  await new Promise((r) => server.listen(CONNECTOR_PORT, '127.0.0.1', r));
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }; });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: APP }); await sleep(1200);
  await ev(`localStorage.clear();
    localStorage.setItem('plexla.bridge','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'avrc-user',email:'a@b.c'}}));
    sessionStorage.setItem('plexla.session', JSON.stringify({uid:'avrc-user',at:Date.now()}));`);

  for (const [w, h] of [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: APP }); await sleep(6500);
    await ev(`(function(){var b=document.querySelector('.poster-play'); if(b) b.click();})()`);
    await sleep(2500);
    const st = await ev(`(function(){var p=document.getElementById('player'),r=p.getBoundingClientRect(),v=document.getElementById('video');
      return {w:Math.round(r.width),h:Math.round(r.height),vw:window.innerWidth,vh:window.innerHeight,pos:getComputedStyle(p).position,videoW:v.videoWidth,t:Number(v.currentTime.toFixed(1))};})()`);
    console.log('viewport', w + 'x' + h, JSON.stringify(st));
    await shot('playback-' + w + 'x' + h);
    await ev(`document.getElementById('playerBack').click()`); await sleep(400);
  }
  console.log('done');
  chrome.kill(); server.close(); process.exit(0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); server.close(); } catch {} process.exit(1); });
