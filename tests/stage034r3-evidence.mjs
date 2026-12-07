import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R3 evidence — emulated viewports, not physical devices.
const SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const MOCK = 9582, PORT = 9422;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const MP4 = fs.readFileSync(path.join(process.cwd(), 'tests', '_art', 'preview.mp4'));
const OUT = path.join(process.cwd(), 'DONE', 'screenshots', 'stage034r3'); fs.mkdirSync(OUT, { recursive: true });
function movie(k, t, y, off) { return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, summary: '', thumb: '/library/metadata/' + k + '/thumb', genres: [{ tag: 'Science Fiction' }], viewOffset: off || 0, viewCount: 0, contentRating: 'PG-13', addedAt: Date.now() - k, librarySectionID: 1, Media: [{ videoResolution: '4k', Part: [{ key: '/library/parts/1/1/file.mkv' }] }] }; }
const items = [movie(501, 'Partial Film', 2024, 300000), movie(502, 'Fresh Film', 2023), movie(503, 'Watched Film', 2022), movie(504, 'Another Film', 2021)];
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0], q = new URL('http://x' + req.url).searchParams;
  const j = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p.indexOf('/rest/v1/') === 0) return j([]);
  if (p === '/health') return j({ ok: true, upstream: 'online' });
  if (p.indexOf('/plex/stream/') === 0) { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': MP4.length }); return res.end(MP4); }
  if (/thumb|art|photo/.test(p)) { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(PNG); }
  if (p === '/plex/library/sections') return j({ MediaContainer: { size: 2, Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }] } });
  if (p === '/plex/library/onDeck') return j({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/sections/1/all') return j({ MediaContainer: { size: items.length, totalSize: items.length, Metadata: items } });
  if (p === '/plex/library/sections/2/all') return j({ MediaContainer: { size: 0, totalSize: 0, Metadata: [] } });
  if (p === '/plex/hubs/search') return j({ MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') return j({ status: 'ok', kind: 'plex-mp4', url: '/plex/stream/tok', title: 'Official Trailer', year: 2024, source: 'plex-extras' });
  if (p.indexOf('/plex/library/metadata/') === 0) { var mid = p.split('/').pop(); return j({ MediaContainer: { Metadata: [items.filter(function (x) { return String(x.ratingKey) === String(mid); })[0] || items[0]] } }); }
  j({ MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r3-ev'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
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
  await ev(`localStorage.clear();localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.deviceKey','ev-r3');localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now()}));localStorage.setItem('plexla.prefs',JSON.stringify({cte:{enabled:true,muted:true},discovery:{enabled:false},libOrder:['1','2']}));localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'good',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'t',email:'t@e.com'}}));`);
  for (const [w, h] of [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: PLEX }); await sleep(3000);
    await ev(`document.querySelector('.nav-item[data-nav="movies"]').click()`); await sleep(1200);
    await shot(`alfs-toolbar-${w}x${h}`);
    await ev(`document.getElementById('libFilterBtn').click()`); await sleep(400);
    await shot(`alfs-filter-genre-${w}x${h}`);
    await ev(`document.getElementById('flClose').click()`); await sleep(200);
    await ev(`document.querySelector('#libNav .lib-more[data-key="1"]').click()`); await sleep(300);
    await shot(`library-menu-${w}x${h}`);
    await ev(`Array.prototype.filter.call(document.querySelectorAll('#ctxMenu button'),function(b){return /Reorder libraries/.test(b.textContent);})[0].click()`); await sleep(400);
    await shot(`library-reorder-${w}x${h}`);
    await ev(`document.getElementById('lrsCancel').click()`); await sleep(300);
    await ev(`(function(){var p=document.querySelector('#content .poster');var r=p.getBoundingClientRect();p.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:r.left+10,clientY:r.top+10}));})()`); await sleep(400);
    await shot(`manual-watch-trailer-menu-${w}x${h}`);
    await ev(`document.body.click()`); await sleep(200);
  }

  // SEVT AI hub
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: SITE + '/index.html' }); await sleep(1000);
  await ev(`localStorage.clear();localStorage.setItem('sevt.deviceKey','ev-ai');localStorage.setItem('sevt.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'u@e.com'}}));`);
  await send('Page.navigate', { url: SITE + '/index.html' }); await sleep(3200);
  await ev(`(function(){
    window.SEVT_AI_HUB_BRIDGE={invoke:function(a,d){ if(a==='list')return Promise.resolve({ok:true,data:{ok:true,configs:[{id:'c1',name:'OpenRouter — Personal',provider:'openrouter',model:'anthropic/claude-3.5-sonnet',active:true,last_test:{ok:true,latencyMs:412}}]}}); if(a==='discover')return Promise.resolve({ok:true,data:{ok:true,models:[{id:'anthropic/claude-3.5-sonnet'},{id:'openai/gpt-4o'},{id:'deepseek/deepseek-chat'}]}}); if(a==='test')return Promise.resolve({ok:true,data:{ok:true,result:{latencyMs:412}}}); if(a==='balance')return Promise.resolve({ok:true,data:{ok:false,reason:'Balance unavailable through this API'}}); return Promise.resolve({ok:true,data:{ok:true,id:'c1'}}); },applied:function(){}};
    document.querySelector('.tab[data-view="settings"]').click();
  })()`); await sleep(600);
  await ev(`document.querySelector('#settingsNav [data-stab="ai"]').click()`); await sleep(700);
  for (const [w, h] of [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await sleep(500);
    await shot(`uaih-settings-${w}x${h}`);
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await ev(`(function(){document.querySelector('.tab[data-view="settings"]').click();})()`); await sleep(500);
  await ev(`(function(){var el=document.getElementById('itdmList');if(el)el.scrollIntoView({block:'center'});})()`); await sleep(400);
  await shot('device-management-1920x1140');
  console.log('done');
  chrome.kill(); server.close();
})().catch((e) => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
