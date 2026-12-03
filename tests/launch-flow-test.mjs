import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9488, SITE = 'http://127.0.0.1:8899', SEVT = SITE + '/index.html#media', PLEXLA = SITE + '/apps/plexla.html?v=28';
const ART = path.join(process.cwd(), 'tests', '_art');
const A = (f) => 'http://127.0.0.1:' + MOCK + '/art/' + f;
const IMG = { m1: A('movie1.png'), s1: A('series1.png'), season: A('season1.png'), land: A('landscape1.png') };
const SBKEY = 'sb-hambdrilihbarknynxic-auth-token';
const SESSION = JSON.stringify({ access_token: 'good1', refresh_token: 'r', user: { id: 'u1', email: 'owner@example.com', user_metadata: { username: 'Sinistero' } } });
const M = { plexUp: true, counts: { health: 0, all: 0 } };
const STATE = [{ rating_key: '5001', media_type: 'movie', position_ms: 12000, duration_ms: 24000, watched: false, queued: false, last_played_at: '2026-01-01T00:00:00Z' }];
const media = [{ container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', duration: 24000, Part: [{ key: '/library/parts/900/f.mp4' }] }];
const MOVIES = [
  { ratingKey: 5001, type: 'movie', title: 'Alpha', year: 2020, thumb: IMG.m1, art: IMG.m1, duration: 24000, viewOffset: 0, viewCount: 0, Media: media, librarySectionID: 1 },
  { ratingKey: 5002, type: 'movie', title: 'Beta', year: 2021, thumb: IMG.m1, art: IMG.m1, duration: 24000, viewOffset: 0, viewCount: 0, Media: media, librarySectionID: 1 }
];
function auth(req) { return (req.headers.authorization || '') === 'Bearer good1'; }
function page(items, q) { var s = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0; var n = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, '200'])[1], 10) || 200; return { MediaContainer: { size: Math.min(n, items.length - s), totalSize: items.length, Metadata: items.slice(s, s + n) } }; }
function readBody(req) { return new Promise(function (r) { var b = ''; req.on('data', function (c) { b += c; }); req.on('end', function () { r(b); }); }); }
const server = http.createServer(function (req, res) {
  var u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  if (u.indexOf('/art/') === 0) { var f = path.join(ART, u.slice(5)); if (fs.existsSync(f)) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(f)); } res.statusCode = 404; return res.end(); }
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'authorization, apikey, content-type, prefer, accept, range'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  res.setHeader('Content-Type', 'application/json');
  var send = function (s, b) { res.statusCode = s; res.end(JSON.stringify(b)); };
  if (u === '/health') { M.counts.health++; if (!auth(req)) return send(401, { ok: false }); return send(200, { ok: M.plexUp, upstream: M.plexUp ? 'online' : 'offline', latencyMs: 8, auth: 'ok', bridge: 'ok' }); }
  if (u.indexOf('/rest/v1/media_state') === 0) { if (!auth(req)) return send(401, {}); if (req.method === 'GET') return send(200, STATE); return readBody(req).then(function (b) { var x = JSON.parse(b || '{}'); var i = STATE.findIndex(function (r) { return r.rating_key === x.rating_key; }); if (i >= 0) STATE[i] = x; else STATE.push(x); return send(201, [x]); }); }
  if (u.indexOf('/rest/v1/user_settings') === 0) { if (req.method === 'GET') return send(200, []); return readBody(req).then(function () { send(201, [{ data: {}, rev: 1 }]); }); }
  if (u.indexOf('/plex/') === 0) {
    if (!auth(req)) return send(401, { error: 'authentication required' });
    if (req.method !== 'GET') return send(405, {});
    var p = u.slice(5);
    if (p === '/library/sections') return send(200, { MediaContainer: { friendlyName: 'Home', Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
    if (p === '/library/onDeck') return send(200, { MediaContainer: { Metadata: [] } });
    var al = /^\/library\/sections\/(\d+)\/all$/.exec(p); if (al) { M.counts.all++; return send(200, page(MOVIES, q)); }
    var md = /^\/library\/metadata\/(\d+)$/.exec(p); if (md) { var d = MOVIES.find(function (x) { return String(x.ratingKey) === md[1]; }); return send(200, { MediaContainer: { Metadata: d ? [d] : [] } }); }
    if (p === '/hubs/search') return send(200, { MediaContainer: { Hub: [] } });
    return send(200, { MediaContainer: { Metadata: [] } });
  }
  return send(200, { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9382, dir = path.join(process.cwd(), '.vglf');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
function send(method, params = {}) { return new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w = 3000) { await send('Page.navigate', { url: u }); await sleep(w); }
const R = []; function log(i, s, e) { R.push({ id: i, s, e }); console.log(`[${s}] ${i} :: ${e}`); }
async function waitFor(x, ms = 10000) { const t = Date.now(); while (Date.now() - t < ms) { const v = await ev(x); if (v) return v; await sleep(150); } return null; }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(process.cwd(), 'DONE', 'screenshots', n + '.png'), Buffer.from(m.result.data, 'base64')); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { } await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 919, deviceScaleFactor: 1, mobile: false });

  // Seed the real SEVT origin with an authenticated session and bridge config.
  await nav(SITE + '/index.html', 1200);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(SESSION)})`);
  await ev(`localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem('plexla.prefs', JSON.stringify({spotlight:false,pinned:[],motion:{enabled:false},legacyMigrated:true}))`);
  await ev(`sessionStorage.removeItem('plexla.launch');sessionStorage.removeItem('plexla.session');localStorage.removeItem('plexla.launch')`);

  await nav(SEVT, 4000);
  await shot('ga00-sevt-home-authenticated-1180x919');
  const mediaTab = await ev(`!!document.querySelector('.tab[data-view="media"]')`);
  log('SEVT Media tab present', mediaTab ? 'PASS' : 'FAIL', 'tab=' + mediaTab);
  // Open Media via the real nav button if present
  await ev(`(function(){var b=document.querySelector('.tab[data-view="media"]');if(b){b.click();return 'ok';}location.hash='#media';return 'hash';})()`);
  await sleep(1200);
  const tile = await waitFor(`!!document.querySelector('.media-tile.tile-app')`, 8000);
  log('PLEXLA tile present', tile ? 'PASS' : 'FAIL', 'tile');
  await shot('ga01-sevt-media-1180x919');
  const before = await ev(`!!localStorage.getItem('plexla.launch')`);
  log('Launch marker absent before click', !before ? 'PASS' : 'FAIL', 'marker=' + before);
  // Click the actual tile
  const tLaunch = Date.now();
  await ev(`(function(){var b=document.querySelector('.media-tile.tile-app');if(b)b.click();return 'ok';})()`);
  const openedAt = await waitFor(`(function(){var a=document.querySelector('#app');return /plexla\\.html/.test(location.href)&&!!a&&!a.hidden;})()`, 15000);
  const launchMs = openedAt ? Date.now() - tLaunch : null;
  await sleep(900);
  const url = await ev(`location.href`);
  const opened = /plexla\.html/.test(url || '');
  log('AR03/AR04 Tile opens PLEXLA', opened ? 'PASS' : 'FAIL', url + ' in ' + launchMs + 'ms');
  const restricted = await ev(`(function(){var o=document.querySelector('#restrictedOverlay');return !!o&&!o.hidden;})()`);
  const appVisible = await ev(`(function(){var a=document.querySelector('#app');return !!a&&!a.hidden;})()`);
  const name = await ev(`document.querySelector('#accountName')?document.querySelector('#accountName').textContent:null`);
  log('AR04 Legitimate launch not restricted', (!restricted && appVisible) ? 'PASS' : 'FAIL', 'restricted=' + restricted + ' app=' + appVisible);
  log('AR05/UIX04 Correct SEVT identity', name === 'Sinistero' ? 'PASS' : 'FAIL', name);
  const deck = await ev(`Array.from(document.querySelectorAll('.deck-card')).map(function(c){return c.getAttribute('data-key');})`);
  log('MS01 Account state loaded', (deck && deck.indexOf('5001') > -1) ? 'PASS' : 'FAIL', JSON.stringify(deck));
  const consumed = await ev(`!localStorage.getItem('plexla.launch') && !!sessionStorage.getItem('plexla.session')`);
  log('AR06 Launch consumed into per-tab session', consumed ? 'PASS' : 'FAIL', 'consumed=' + consumed);
  await shot('ga02-plexla-opened-1180x919');
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="watchlist"]');if(b)b.click();return !!b;})()`);
  await sleep(1200);
  await shot('ga04-watchlist-1180x919');
  // refresh
  const tRefresh = Date.now();
  await send('Page.navigate', { url: PLEXLA });
  const refreshedAt = await waitFor(`(function(){var a=document.querySelector('#app');return !!a&&!a.hidden;})()`, 15000);
  const refreshMs = refreshedAt ? Date.now() - tRefresh : null;
  await sleep(900);
  const r2 = await ev(`(function(){var o=document.querySelector('#restrictedOverlay');return !!o&&!o.hidden;})()`);
  log('AR07 Refresh preserves authorized session', !r2 ? 'PASS' : 'FAIL', 'restricted=' + r2 + ' in ' + refreshMs + 'ms');
  // repeated launch
  await nav(SEVT, 3500);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(SESSION)})`);
  await ev(`(function(){var b=document.querySelector('.media-tile.tile-app');if(b)b.click();return 'ok';})()`);
  await sleep(3500);
  const r3 = await ev(`(function(){var o=document.querySelector('#restrictedOverlay');return !!o&&!o.hidden;})()`);
  log('AR08 Repeated launch works', !r3 ? 'PASS' : 'FAIL', 'restricted=' + r3);
  // direct URL after clearing per-tab session and global marker
  await ev(`sessionStorage.removeItem('plexla.session');sessionStorage.removeItem('plexla.launch');localStorage.removeItem('plexla.launch')`);
  await nav(PLEXLA, 3000);
  const r4 = await ev(`(function(){var o=document.querySelector('#restrictedOverlay');return !!o&&!o.hidden;})()`);
  log('AR13 Direct URL without launch restricted', r4 ? 'PASS' : 'FAIL', 'restricted=' + r4);
  await shot('ga03-restricted-direct-1180x919');
  // no session direct
  await ev(`localStorage.removeItem(${JSON.stringify(SBKEY)})`);
  await nav(PLEXLA, 3000);
  const r5 = await ev(`(function(){var o=document.querySelector('#restrictedOverlay');return !!o&&!o.hidden;})()`);
  log('AR12 Unauthenticated direct restricted', r5 ? 'PASS' : 'FAIL', 'restricted=' + r5);
  // forge marker for other account
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(SESSION)});localStorage.setItem('plexla.launch', JSON.stringify({from:'sevt',at:Date.now(),uid:'other'}))`);
  await nav(PLEXLA, 3000);
  const r6 = await ev(`(function(){var o=document.querySelector('#restrictedOverlay');return !!o&&!o.hidden;})()`);
  log('AR18 Forged launch context rejected', r6 ? 'PASS' : 'FAIL', 'restricted=' + r6);

  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'screenshots', '_launch_results.json'), JSON.stringify(R, null, 1));
  chrome.kill(); server.close();
  console.log('\n=== RESULTS ==='); console.log(JSON.stringify(R, null, 1));
  console.log('SUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch { } try { server.close(); } catch { } process.exit(1); });
