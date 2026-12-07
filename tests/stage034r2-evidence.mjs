import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R2 evidence — browser-emulated Tesla viewports, not physical.
const SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const MOCK = 9576, PORT = 9417;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const OUT = path.join(process.cwd(), 'DONE', 'screenshots', 'stage034r2'); fs.mkdirSync(OUT, { recursive: true });
function movie(k, t, y) { return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, summary: '', thumb: '/library/metadata/' + k + '/thumb', art: '/library/metadata/' + k + '/art', genres: [{ tag: 'Drama' }], viewOffset: 300000, addedAt: Date.now() - k, librarySectionID: 1, Media: [{ videoResolution: '1080', Part: [{ key: '/library/parts/1/1/file.mkv' }] }] }; }
const items = [movie(301, 'No One Will Save You', 2023), movie(302, 'Rampage', 2018), movie(303, 'Dune: Part Two', 2024), movie(304, 'Oppenheimer', 2023), movie(305, 'The Batman', 2022)];
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0];
  const j = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p.indexOf('/rest/v1/') === 0) return j([]);
  if (p === '/health') return j({ ok: true, upstream: 'online' });
  if (/thumb|art|photo/.test(p)) { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(PNG); }
  if (p === '/plex/library/sections') return j({ MediaContainer: { size: 2, Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }] } });
  if (p === '/plex/library/onDeck') return j({ MediaContainer: { Metadata: items.slice(0, 2) } });
  if (p === '/plex/library/sections/1/all') return j({ MediaContainer: { Metadata: items } });
  if (p === '/plex/library/sections/2/all') return j({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/hubs/search') return j({ MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') return j({ status: 'none', reason: 'no-official-trailer' });
  if (p.indexOf('/plex/library/metadata/') === 0) return j({ MediaContainer: { Metadata: [items[0]] } });
  j({ MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r2-ev'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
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
  await send('Page.navigate', { url: PLEX }); await sleep(1000);
  await ev(`localStorage.clear();localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.deviceKey','ev-r2');localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now()}));localStorage.setItem('plexla.prefs',JSON.stringify({cte:{enabled:true,muted:true},discovery:{enabled:false}}));localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'good',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'t',email:'t@e.com'}}));`);

  for (const [w, h] of [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: PLEX }); await sleep(3200);
    await shot(`plexla-home-${w}x${h}`);
    // hover a poster and then its play control
    const c = await ev(`(function(){var p=document.querySelector('#homeRows .poster');var r=p.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x, y: c.y });
    await sleep(350);
    await shot(`plexla-poster-hover-${w}x${h}`);
    const pl = await ev(`(function(){var b=document.querySelector('#homeRows .poster .poster-play');if(!b)return null;var r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
    if (pl) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pl.x, y: pl.y }); await sleep(300); await shot(`plexla-play-hover-${w}x${h}`); }
    // selection
    await ev(`(function(){var ps=document.querySelectorAll('#homeRows .poster');ps[0].querySelector('.poster-sel').click();ps[1].querySelector('.poster-sel').click();ps[2].querySelector('.poster-sel').click();})()`);
    await sleep(300);
    await shot(`plexla-selection-${w}x${h}`);
    await ev(`document.querySelector('#bulkBar [data-bulk="clear"]').click()`); await sleep(200);
    // settings
    await ev(`document.getElementById('settingsBtn').click()`); await sleep(500);
    await shot(`plexla-settings-${w}x${h}`);
    await ev(`document.getElementById('settingsClose').click()`); await sleep(250);
    // assistant + chat
    await ev(`document.getElementById('siniPlexBtn').click()`); await sleep(500);
    await shot(`plexla-assistant-chat-${w}x${h}`);
  }

  // SEVT navigation and device management
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: SITE + '/index.html' }); await sleep(1200);
  await ev(`localStorage.clear();localStorage.setItem('sevt.deviceKey','ev-sevt');localStorage.setItem('sevt.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'u@e.com'}}));`);
  await send('Page.navigate', { url: SITE + '/index.html' }); await sleep(3200);
  await shot('sevt-navigation-1920x1140');
  await ev(`(function(){var t=document.querySelector('.tab[data-view="settings"]');if(t)t.click();})()`); await sleep(700);
  await ev(`(function(){var el=document.getElementById('itdmList');if(el&&el.scrollIntoView)el.scrollIntoView({block:'center'});})()`); await sleep(400);
  await shot('sevt-device-management-1920x1140');
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 919, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: SITE + '/index.html' }); await sleep(3000);
  await shot('sevt-navigation-1180x919');

  console.log('done');
  chrome.kill(); server.close();
})().catch((e) => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
