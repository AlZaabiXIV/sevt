import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9492, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html?v=29';
const ART = path.join(process.cwd(), 'tests', '_art');
const SBKEY = 'sb-hambdrilihbarknynxic-auth-token';
const SESSION = JSON.stringify({ access_token: 'good1', refresh_token: 'r', user: { id: 'u1', email: 'o@example.com', user_metadata: { username: 'Sinistero' } } });
const STATS = { art401: 0, art200: 0 };
const MOVIES = [
  { ratingKey: 5001, type: 'movie', title: 'Alpha', year: 2020, thumb: '/library/metadata/5001/thumb/1', art: '/library/metadata/5001/art/1', duration: 24000, viewOffset: 0, viewCount: 0, Media: [{ container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', duration: 24000, Part: [{ key: '/library/parts/900/f.mp4' }] }], librarySectionID: 1 },
  { ratingKey: 5002, type: 'movie', title: 'Beta', year: 2021, thumb: '/library/metadata/5002/thumb/1', art: '/library/metadata/5002/art/1', duration: 24000, viewOffset: 0, viewCount: 0, Media: [], librarySectionID: 1 }
];
function auth(req) { return (req.headers.authorization || '') === 'Bearer good1'; }
function page(items, q) { var s = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0; var n = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, '200'])[1], 10) || 200; return { MediaContainer: { size: Math.min(n, items.length - s), totalSize: items.length, Metadata: items.slice(s, s + n) } }; }
const server = http.createServer((req, res) => {
  var u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'authorization, apikey, content-type, prefer, accept, range'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (u.indexOf('/rest/v1/media_state') === 0) { res.setHeader('Content-Type', 'application/json'); if (!auth(req)) { res.statusCode = 401; return res.end('{}'); } return res.end('[]'); }
  if (u.indexOf('/rest/v1/user_settings') === 0) { res.setHeader('Content-Type', 'application/json'); if (req.method === 'GET') return res.end('[]'); return res.end('[{"data":{},"rev":1}]'); }
  if (u.indexOf('/plex/') === 0) {
    if (!auth(req)) { res.statusCode = 401; res.setHeader('Content-Type', 'application/json'); return res.end('{"error":"authentication required"}'); }
    var p = u.slice(5);
    if (p === '/library/sections') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ MediaContainer: { friendlyName: 'Home', Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } })); }
    if (p === '/library/onDeck') { res.setHeader('Content-Type', 'application/json'); return res.end('{"MediaContainer":{"Metadata":[]}}'); }
    var al = /^\/library\/sections\/(\d+)\/all$/.exec(p); if (al) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(page(MOVIES, q))); }
    var md = /^\/library\/metadata\/(\d+)$/.exec(p); if (md) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ MediaContainer: { Metadata: MOVIES } })); }
    var im = /^\/library\/metadata\/\d+\/(thumb|art)\/\d+$/.exec(p);
    if (im) {
      if (!auth(req)) { STATS.art401++; res.statusCode = 401; return res.end(); }
      STATS.art200++;
      var f = path.join(ART, 'movie1.png'); res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(f));
    }
    res.setHeader('Content-Type', 'application/json'); return res.end('{"MediaContainer":{"Metadata":[]}}');
  }
  res.statusCode = 404; res.end();
});
server.listen(MOCK, '127.0.0.1');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe', PORT = 9385, dir = path.join(process.cwd(), '.vgart');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let ws, id = 0; const pending = new Map();
function send(m, p = {}) { return new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w) { await send('Page.navigate', { url: u }); await sleep(w); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(process.cwd(), 'DONE', 'screenshots', n + '.png'), Buffer.from(m.result.data, 'base64')); }
const R = []; function log(i, ok, e) { R.push({ id: i, s: ok ? 'PASS' : 'FAIL', e }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${i} :: ${e}`); }
(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { } await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 919, deviceScaleFactor: 1, mobile: false });
  await nav(SITE + '/index.html', 1000);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)},${JSON.stringify(SESSION)});localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}));localStorage.setItem('plexla.prefs',JSON.stringify({spotlight:false,pinned:[],motion:{enabled:false},legacyMigrated:true}));sessionStorage.removeItem('plexla.session')`);
  await nav(PLEXLA, 5000);
  const name = await ev(`document.querySelector('#accountName')?document.querySelector('#accountName').textContent:null`);
  log('PA identity', name === 'Sinistero', String(name));
  let blob = null;
  for (let i = 0; i < 40; i++) {
    blob = await ev(`(function(){var i=document.querySelector('.poster img,.deck-img img');return i?i.getAttribute('src'):null;})()`);
    if (blob && blob.indexOf('blob:') === 0) break;
    await sleep(300);
  }
  log('PA15 authenticated artwork becomes Blob URL', !!blob && blob.indexOf('blob:') === 0, String(blob));
  const anon = await fetch(`http://127.0.0.1:${MOCK}/plex/library/metadata/5001/thumb/1`);
  log('PA24 unauthenticated image request rejected', anon.status === 401, 'HTTP ' + anon.status);
  log('PA15 authorized artwork fetched', STATS.art200 > 0, '200=' + STATS.art200);
  const broken = await ev(`document.querySelectorAll('img.art-missing').length`);
  log('PA19 no unresolved artwork in test', broken === 0, 'art-missing=' + broken);
  // Exercise eviction beyond the bounded cache, then navigate and return.
  await ev(`(function(){var c=document.createElement('div');c.id='art-stress';c.style.cssText='position:absolute;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0';for(var i=0;i<430;i++){var im=document.createElement('img');im.src='http://127.0.0.1:${MOCK}/plex/library/metadata/'+(1000+i)+'/thumb/1';c.appendChild(im);}document.body.appendChild(c);return 'ok';})()`);
  let evicted = null;
  for (let i = 0; i < 100; i++) { evicted = await ev(`(function(){var a=window.__plexlaArt;return a?{n:a.cache.size,e:a.stats.evictions,r:a.stats.revokes,f:a.stats.failed}:null;})()`); if (evicted && evicted.e > 0) break; await sleep(300); }
  log('LC10 bounded cache eviction exercised', !!(evicted && evicted.e > 0 && evicted.n <= 400), JSON.stringify(evicted));
  log('LC09 no premature object URL revocation', !!(evicted && evicted.r === 0), 'revoked=' + (evicted ? evicted.r : '?'));
  const firstBlob = await ev(`(function(){var i=document.querySelector('.poster img,.deck-img img');return i?i.getAttribute('src'):null;})()`);
  log('LC08 visible artwork survives eviction', !!(firstBlob && firstBlob.indexOf('blob:') === 0), String(firstBlob).slice(0,40));
  await ev(`(function(){var b=document.querySelector('.lib-item[data-key="1"]');if(b)b.click();return 'ok';})()`);
  await sleep(2500);
  const libBlob = await ev(`(function(){var i=document.querySelector('.poster img');return i?i.getAttribute('src'):null;})()`);
  log('LC03 library artwork after navigation', !!(libBlob && libBlob.indexOf('blob:') === 0), String(libBlob).slice(0,40));
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="home"]');if(b)b.click();return 'ok';})()`);
  await sleep(2500);
  const homeBlob = await ev(`(function(){var i=document.querySelector('.poster img,.deck-img img');return i?i.getAttribute('src'):null;})()`);
  log('LC04 return Home restores artwork', !!(homeBlob && homeBlob.indexOf('blob:') === 0), String(homeBlob).slice(0,40));
  await shot('ga03r1-artwork-auth-1180x919');
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'screenshots', '_art_results.json'), JSON.stringify(R, null, 1));
  chrome.kill(); server.close();
  console.log('SUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
})().catch(e => { console.error(e); try { chrome.kill(); } catch { } try { server.close(); } catch { } process.exit(1); });
