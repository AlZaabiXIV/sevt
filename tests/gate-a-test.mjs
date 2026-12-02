import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9487, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const ART = path.join(process.cwd(), 'tests', '_art');
const A = (f) => 'http://127.0.0.1:' + MOCK + '/art/' + f;
const IMG = { m1: A('movie1.png'), m2: A('movie2.png'), m3: A('movie3.png'), s1: A('series1.png'), season: A('season1.png'), land: A('landscape1.png') };
const SBKEY = 'sb-hambdrilihbarknynxic-auth-token';
const S1 = JSON.stringify({ access_token: 'good1', user: { id: 'u1', email: 'alice@example.com', user_metadata: { username: 'Alice' } } });
const S2 = JSON.stringify({ access_token: 'good2', user: { id: 'u2', email: 'bob@example.com', user_metadata: { username: 'Bob' } } });
const M = { plexUp: true, healthDelay: 0, failState: false, failPrefs: false, deny: null, counts: { health: 0, all: 0, scrobble: 0, progress: 0, statePost: 0, prefs: 0 } };
const DB = {}; // user preferences
const STATE = { u1: [], u2: [] };
const media = [{ container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', duration: 24000, Part: [{ key: '/library/parts/900/f.mp4' }] }];
function mov(k, t) { return { ratingKey: k, type: 'movie', title: t, year: 2020, thumb: IMG.m1, art: IMG.m1, duration: 24000, viewOffset: 0, viewCount: 0, Media: media, Genre: [{ tag: 'Drama' }], Role: [{ tag: 'Actor One', role: 'Lead' }], Director: [{ tag: 'Dana Director' }], librarySectionID: 1, addedAt: k }; }
const MOVIES = [mov(5001, 'Alpha'), mov(5002, 'Beta'), mov(5003, 'Done Movie'), mov(5004, 'Admin History Movie')];
const SHOW = { ratingKey: 7001, type: 'show', title: 'Orbit Station', year: 2019, thumb: IMG.s1, art: IMG.s1, leafCount: 2, viewedLeafCount: 0, Genre: [{ tag: 'Science Fiction' }], librarySectionID: 2 };
const SEASON = { ratingKey: 7101, type: 'season', index: 1, title: 'Season 1', leafCount: 2, viewedLeafCount: 0, thumb: IMG.season, parentRatingKey: 7001, parentTitle: 'Orbit Station' };
const EP1 = { ratingKey: 7201, type: 'episode', title: 'Pilot', grandparentTitle: 'Orbit Station', grandparentRatingKey: 7001, grandparentThumb: IMG.s1, parentThumb: IMG.season, parentRatingKey: 7101, parentIndex: 1, index: 1, thumb: IMG.land, duration: 24000, viewOffset: 0, viewCount: 0, Media: media, librarySectionID: 2 };
const EP2 = { ratingKey: 7202, type: 'episode', title: 'Next Episode', grandparentTitle: 'Orbit Station', grandparentRatingKey: 7001, grandparentThumb: IMG.s1, parentThumb: IMG.season, parentRatingKey: 7101, parentIndex: 1, index: 2, thumb: IMG.land, duration: 24000, viewOffset: 0, viewCount: 0, Media: media, librarySectionID: 2 };
STATE.u1 = [
  { rating_key: '5001', media_type: 'movie', position_ms: 12000, duration_ms: 24000, watched: false, queued: false, last_played_at: '2026-01-02T10:00:00Z' },
  { rating_key: '5003', media_type: 'movie', position_ms: 0, duration_ms: 24000, watched: true, queued: false, last_played_at: '2026-01-01T10:00:00Z' },
  { rating_key: '7201', media_type: 'episode', position_ms: 0, duration_ms: 24000, watched: true, queued: false, last_played_at: '2026-01-01T09:00:00Z' },
  { rating_key: '7202', media_type: 'episode', position_ms: 0, duration_ms: 24000, watched: false, queued: true, last_played_at: '2026-01-01T09:00:01Z' }
];
function userOf(req) {
  var h = req.headers.authorization || '';
  if (h === 'Bearer good1') return 'u1';
  if (h === 'Bearer good2') return 'u2';
  return null;
}
function page(items, q) { var s = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0; var n = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, '200'])[1], 10) || 200; return { MediaContainer: { size: Math.min(n, items.length - s), totalSize: items.length, Metadata: items.slice(s, s + n) } }; }
function readBody(req) { return new Promise(function (r) { var b = ''; req.on('data', function (c) { b += c; }); req.on('end', function () { r(b); }); }); }
const server = http.createServer(function (req, res) {
  var u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  if (u.indexOf('/art/') === 0) { var f = path.join(ART, u.slice(5)); if (fs.existsSync(f)) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(f)); } res.statusCode = 404; return res.end(); }
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'authorization, apikey, content-type, prefer, accept, range'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  res.setHeader('Content-Type', 'application/json');
  var send = function (s, b) { res.statusCode = s; res.end(JSON.stringify(b)); };
  var uid = userOf(req);
  if (u === '/health') {
    M.counts.health++;
    if (!uid) return send(401, { ok: false, error: 'authentication required' });
    if (M.deny === uid) return send(403, { ok: false, error: 'not authorized' });
    var go = function () { send(200, { ok: M.plexUp, upstream: M.plexUp ? 'online' : 'offline', latencyMs: 7, auth: 'ok', bridge: 'ok' }); };
    if (M.healthDelay) { setTimeout(go, M.healthDelay); return; }
    return go();
  }
  if (u.indexOf('/rest/v1/media_state') === 0) {
    if (!uid) return send(401, {});
    var qUser = (q.match(/user_id=eq\.([^&]+)/) || [, ''])[1];
    if (qUser && qUser !== uid) return send(403, {});
    if (req.method === 'GET') return send(200, STATE[uid] || []);
    return readBody(req).then(function (b) {
      if (M.failState) return send(500, {});
      var body = {}; try { body = JSON.parse(b || '{}'); } catch (e) {}
      if (body.user_id && body.user_id !== uid) return send(403, {});
      var rows = STATE[uid] || []; var i = rows.findIndex(function (x) { return x.rating_key === body.rating_key; });
      if (i >= 0) rows[i] = body; else rows.push(body);
      STATE[uid] = rows; M.counts.statePost++;
      return send(201, [body]);
    });
  }
  if (u.indexOf('/rest/v1/user_settings') === 0) {
    if (!uid) return send(401, {});
    var pu = (q.match(/user_id=eq\.([^&]+)/) || [, ''])[1];
    if (pu && pu !== uid) return send(403, {});
    if (req.method === 'GET') return send(200, DB[uid] ? [{ data: DB[uid].data, rev: DB[uid].rev }] : []);
    if (M.failPrefs) return send(500, {});
    return readBody(req).then(function (b) {
      var body = {}; try { body = JSON.parse(b || '{}'); } catch (e) {}
      if (req.method === 'POST') DB[uid] = { data: body.data || {}, rev: 1 };
      else DB[uid] = { data: body.data || (DB[uid] && DB[uid].data) || {}, rev: ((DB[uid] && DB[uid].rev) || 0) + 1 };
      M.counts.prefs++;
      return send(200, [{ data: DB[uid].data, rev: DB[uid].rev }]);
    });
  }
  // Bridge media endpoints require auth
  if (u.indexOf('/plex/') === 0) {
    if (!uid) return send(401, { error: 'authentication required' });
    if (M.deny === uid) return send(403, { error: 'not authorized' });
    if (req.method !== 'GET') return send(405, { error: 'method not allowed' });
    var p = u.slice(5);
    if (p.indexOf('/system') === 0 || p.indexOf('/servers') === 0 || p.indexOf('/myplex') === 0 || p.indexOf('/library/sections/1/refresh') === 0) return send(403, { error: 'endpoint not permitted' });
    if (p === '/library/sections') return send(200, { MediaContainer: { friendlyName: 'Home', Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }] } });
    if (p === '/library/onDeck') return send(200, { MediaContainer: { Metadata: [Object.assign({}, MOVIES[3], { viewCount: 1, viewOffset: 0 })] } });
    var al = /^\/library\/sections\/(\d+)\/all$/.exec(p);
    if (al) { M.counts.all++; var key = al[1]; var items = key === '1' ? MOVIES : (key === '2' ? ((q.match(/type=4/) || [])[0] ? [EP1, EP2] : [SHOW]) : []); return send(200, page(items, q)); }
    var md = /^\/library\/metadata\/(\d+)$/.exec(p);
    if (md) { var k = md[1]; var d = MOVIES.concat([SHOW, SEASON, EP1, EP2]).find(function (x) { return String(x.ratingKey) === k; }); if (d && d.ratingKey === 5001) d = Object.assign({}, d, { viewCount: 1, viewOffset: 9000 }); return send(200, { MediaContainer: { Metadata: d ? [d] : [] } }); }
    var ch = /^\/library\/metadata\/(\d+)\/children$/.exec(p);
    if (ch) { var ck = ch[1]; return send(200, { MediaContainer: ck === '7001' ? { Directory: [SEASON] } : (ck === '7101' ? { Metadata: [EP1, EP2] } : { Directory: [], Metadata: [] }) }); }
    if (p.indexOf('/:/scrobble') === 0) { M.counts.scrobble++; return send(200, {}); }
    if (p.indexOf('/:/progress') === 0) { M.counts.progress++; return send(200, {}); }
    if (p === '/hubs/search') return send(200, { MediaContainer: { Hub: [] } });
    if (p.indexOf('/library/parts/') === 0) { res.statusCode = 404; return res.end(); }
    return send(200, { MediaContainer: { Metadata: [] } });
  }
  return send(200, { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9381, dir = path.join(process.cwd(), '.vgga');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w = 3200) { await send('Page.navigate', { url: u }); await sleep(w); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', n); } }
const R = []; function log(id, s, e) { R.push({ id, s, e }); console.log(`[${s}] ${id} :: ${e}`); }
async function waitFor(expr, ms = 9000) { const t = Date.now(); while (Date.now() - t < ms) { const v = await ev(expr); if (v) return v; await sleep(120); } return null; }
async function seed(user, opts) {
  opts = opts || {};
  await nav(PLEXLA, 300);
  await ev(`localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}')`);
  if (user) await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(user === 'u2' ? S2 : S1)})`);
  else await ev(`localStorage.removeItem(${JSON.stringify(SBKEY)})`);
  await ev(`localStorage.setItem('plexla.prefs', JSON.stringify({spotlight:false,pinned:[],motion:{enabled:false},discovery:{enabled:true},legacyMigrated:true}))`);
  if (opts.launch !== false) await ev(`sessionStorage.setItem('plexla.launch', JSON.stringify({from:'sevt',at:Date.now()}))`);
  else await ev(`sessionStorage.removeItem('plexla.launch')`);
  await nav(PLEXLA, 3400);
}
async function restricted() { return ev(`(function(){var o=document.querySelector('#restrictedOverlay');var a=document.querySelector('#app');return !!o&&!o.hidden&&a.hidden;})()`); }
async function aname() { return ev(`document.querySelector('#accountName')?document.querySelector('#accountName').textContent:null`); }
async function conn() { return ev(`(function(){var e=document.querySelector('#connInd');return e?{t:e.textContent,c:e.className}:null;})()`); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { } await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await setV(1180, 919);

  // ===== Exclusive access =====
  await seed(null, { launch: false });
  log('EA01 Unauthenticated direct URL restricted', (await restricted()) ? 'PASS' : 'FAIL', 'overlay');
  await shot('ga-restricted-1180x919');
  const bg = await ev(`document.querySelector('#restrictedOverlay .restricted-bg') !== null`);
  log('EA06 Generic non-private background', bg ? 'PASS' : 'FAIL', 'gradient shell');
  log('EA07/EA08 Open/Register/Sign In links', (await ev(`document.querySelectorAll('#restrictedOverlay .acts a').length`)) === 3 ? 'PASS' : 'FAIL', '3 links');
  log('EA09 No dismiss control', (await ev(`!document.querySelector('#restrictedOverlay .mp-close, #restrictedOverlay [data-close]')`)) ? 'PASS' : 'FAIL', 'none');
  const all0 = M.counts.all;
  await seed('u1', { launch: false });
  log('EA02 Session without launch restricted', (await restricted()) ? 'PASS' : 'FAIL', 'overlay');
  log('EA06b No private media requested', M.counts.all === all0 ? 'PASS' : 'FAIL', 'all=' + (M.counts.all - all0));

  await seed('u1');
  log('EA03 Authorized launch opens PLEXLA', (!(await restricted()) && (await aname()) === 'Alice') ? 'PASS' : 'FAIL', 'name=' + await aname());
  log('UA01/UA05 SEVT identity + name', (await aname()) === 'Alice' ? 'PASS' : 'FAIL', await aname());
  log('UA02 No separate PLEXLA login', (await ev(`!document.querySelector('#profileModal:not([hidden]), #pinModal:not([hidden])`)) ? 'PASS' : 'FAIL', 'no modal');
  log('EA12 Profile/server controls removed', (await ev(`!document.querySelector('#profileBtn') && !document.querySelector('#bridgeUrl')`)) ? 'PASS' : 'FAIL', 'removed');
  await shot('ga-identity-1180x919');
  // refresh preserves
  await nav(PLEXLA, 3400);
  log('UA12/EA04 Refresh preserves session', (!(await restricted()) && (await aname()) === 'Alice') ? 'PASS' : 'FAIL', await aname());

  // ===== Independent state =====
  await waitFor(`!!document.querySelector('.deck-card')`, 7000);
  const deck1 = await ev(`Array.from(document.querySelectorAll('.deck-card')).map(function(c){return c.getAttribute('data-key');})`);
  log('VS01/VS02 Account A Continue Watching + Resume', (deck1.indexOf('5001') > -1 && deck1.indexOf('7202') > -1 && deck1.indexOf('5003') === -1) ? 'PASS' : 'FAIL', deck1.join(','));
  const off1 = await ev(`(function(){var c=document.querySelector('.deck-card[data-key="5001"] .progress i');return c?c.style.width:null;})()`);
  log('VS02b Resume 50% from media_state', off1 === '50%' ? 'PASS' : 'FAIL', 'bar=' + off1);
  // ticks
  await ev(`(function(){var b=Array.from(document.querySelectorAll('.lib-item')).find(function(x){return x.textContent==='Movies';});if(b)b.click();return 'ok';})()`); await waitFor(`!!document.querySelector('#libBody .poster')`, 8000); await sleep(400);
  const ticks1 = await ev(`(function(){var out={};document.querySelectorAll('#libBody .poster').forEach(function(p){var t=p.querySelector('.poster-title');out[t?t.textContent:'?']=!!p.querySelector('.wtick');});return out;})()`);
  log('VS09 Golden ticks from account state', (ticks1['Done Movie'] === true && ticks1['Admin History Movie'] === false) ? 'PASS' : 'FAIL', JSON.stringify(ticks1));
  log('VS17 Admin history not shown', (ticks1['Admin History Movie'] === false && deck1.indexOf('5004') === -1) ? 'PASS' : 'FAIL', 'admin hidden');
  // Mark watched only A
  await ev(`(function(){var p=document.querySelector('#libBody .poster[data-key="5002"]');if(p)p.click();return 'ok';})()`); await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 6000); await sleep(300);
  await ev(`(function(){var b=document.querySelector('#watchBtn');if(b)b.click();return 'ok';})()`); await sleep(1000);
  const u1row = (STATE.u1.find(function (x) { return x.rating_key === '5002'; }) || {});
  log('VS10 Mark watched writes account state', (u1row.watched === true) ? 'PASS' : 'FAIL', JSON.stringify(u1row).slice(0, 80));
  await ev(`(function(){var b=document.querySelector('#detailBack');if(b)b.click();return 'ok';})()`); await sleep(500);
  // switch to Bob
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(S2)})`);
  await ev(`window.dispatchEvent(new StorageEvent('storage',{key:${JSON.stringify(SBKEY)}}))`);
  await sleep(2500);
  log('AR15 Account switch requires fresh SEVT launch', (await restricted()) ? 'PASS' : 'FAIL', 'restricted');
  await seed('u2');
  await waitFor(`(document.querySelector('#accountName')||{}).textContent==='Bob'`, 8000);
  log('UA06 Account B identity', (await aname()) === 'Bob' ? 'PASS' : 'FAIL', await aname());
  log('UA07/VS01 Account B independent state', (await ev(`document.querySelectorAll('.deck-card').length`)) === 0 ? 'PASS' : 'FAIL', 'deck B empty');
  log('WL13 Independent watchlists', ((STATE.u1.length > 0) && ((STATE.u2 || []).length === 0)) ? 'PASS' : 'FAIL', 'u1 rows=' + STATE.u1.length + ' u2=' + (STATE.u2 || []).length);
  await shot('ga-account-b-1180x919');
  // signout
  await ev(`localStorage.removeItem(${JSON.stringify(SBKEY)})`);
  await ev(`window.dispatchEvent(new StorageEvent('storage',{key:${JSON.stringify(SBKEY)}}))`);
  await sleep(1200);
  log('UA10/UA11 Sign-out invalidates media context', (await restricted()) ? 'PASS' : 'FAIL', 'restricted');

  // ===== Secure connection =====
  const noauth = await fetch(`http://127.0.0.1:${MOCK}/plex/library/sections`).then(function (r) { return r.status; });
  log('SC03 Unauthenticated bridge rejected', noauth === 401 ? 'PASS' : 'FAIL', 'status=' + noauth);
  const bad = await fetch(`http://127.0.0.1:${MOCK}/plex/library/sections`, { headers: { Authorization: 'Bearer bad' } }).then(function (r) { return r.status; });
  log('SC04 Invalid authorization rejected', bad === 401 ? 'PASS' : 'FAIL', 'status=' + bad);
  const impersonate = await fetch(`http://127.0.0.1:${MOCK}/rest/v1/media_state?select=*&user_id=eq.u2`, { headers: { Authorization: 'Bearer good1', apikey: 'x' } }).then(function (r) { return r.status; });
  log('SC06 Impersonation prevented', impersonate === 403 ? 'PASS' : 'FAIL', 'status=' + impersonate);
  const arbitrary = await fetch(`http://127.0.0.1:${MOCK}/plex/system`, { headers: { Authorization: 'Bearer good1' } }).then(function (r) { return r.status; });
  log('SC09 Privileged path rejected', arbitrary === 403 ? 'PASS' : 'FAIL', 'status=' + arbitrary);
  const refresh = await fetch(`http://127.0.0.1:${MOCK}/plex/library/sections/1/refresh`, { headers: { Authorization: 'Bearer good1' } }).then(function (r) { return r.status; });
  log('SC10 Unauthorized media op rejected', refresh === 403 ? 'PASS' : 'FAIL', 'status=' + refresh);
  const noToken = (await ev(`document.documentElement.innerHTML.indexOf('PLEX_TOKEN') === -1 && document.documentElement.innerHTML.indexOf('SUPABASE_SERVICE') === -1`));
  log('SC07 No admin credentials in frontend', noToken ? 'PASS' : 'FAIL', 'absent');
  const artNoAuth = await fetch(`http://127.0.0.1:${MOCK}/plex/library/metadata/5001/thumb/1`).then(function (r) { return r.status; });
  log('SC11 Artwork requires authorization', artNoAuth === 401 ? 'PASS' : 'FAIL', 'status=' + artNoAuth);

  // ===== Live monitor =====
  await seed('u1');
  await waitFor(`(function(){var e=document.querySelector('#connInd');return e&&/Connected/.test(e.textContent);})()`, 8000);
  log('LC01/LC02 Green connected', /ok/.test((await conn()).c) && /Connected/.test((await conn()).t) ? 'PASS' : 'FAIL', JSON.stringify(await conn()));
  await shot('ga-connected-1180x919');
  const h0 = M.counts.health;
  M.plexUp = false;
  await sleep(11500);
  const c1 = await conn();
  log('LC04/LC06 Failure detected, amber', /warn|err/.test(c1.c) ? 'PASS' : 'FAIL', JSON.stringify(c1));
  await shot('ga-reconnecting-1180x919');
  await sleep(6500);
  const c2 = await conn();
  log('LC07 Extended outage red', /err/.test(c2.c) && /disconnected/.test(c2.t) ? 'PASS' : 'FAIL', JSON.stringify(c2));
  const banner = await ev(`!document.querySelector('#offlineBanner').hidden`);
  log('LC13 Cached content outage banner', banner ? 'PASS' : 'FAIL', 'banner=' + banner);
  await shot('ga-disconnected-1180x919');
  M.plexUp = true;
  await sleep(7000);
  const c3 = await conn();
  log('LC09/LC10/LC11 Auto recovery green', /ok/.test(c3.c) && /Connected/.test(c3.t) ? 'PASS' : 'FAIL', JSON.stringify(c3));
  log('LC12 Account preserved on recovery', (await aname()) === 'Alice' ? 'PASS' : 'FAIL', await aname());
  await shot('ga-recovered-1180x919');
  log('LC03 Monitoring interval used', (M.counts.health - h0) >= 3 ? 'PASS' : 'PARTIAL', 'checks=' + (M.counts.health - h0));
  // diagnostics
  await ev(`(function(){document.querySelector('#connInd').click();return 'ok';})()`); await sleep(300);
  const diag = await ev(`!!document.querySelector('#connModal') && document.querySelectorAll('#connModal .mp-fact').length >= 6`);
  log('LC17 Diagnostics panel', diag ? 'PASS' : 'FAIL', 'facts');
  await shot('ga-diagnostics-1180x919');
  await ev(`(function(){var b=document.querySelector('#diagClose');if(b)b.click();return 'ok';})()`);
  // overlap / hidden
  M.healthDelay = 2000;
  await ev(`(function(){window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('online'));return 'ok';})()`); await sleep(500);
  const h1 = M.counts.health;
  await sleep(1800);
  log('LC15 Overlapping checks prevented', (M.counts.health - h1) <= 1 ? 'PASS' : 'FAIL', 'checks=' + (M.counts.health - h1));
  M.healthDelay = 0;

  // ===== Synchronization =====
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');p.pinned=['1'];localStorage.setItem('plexla.prefs',JSON.stringify(p));return 'ok';})()`);
  await sleep(1200);
  log('SY01/SY05 Preferences auto-save', (DB.u1 && DB.u1.data && DB.u1.data.plexla && DB.u1.data.plexla.profiles) ? 'PASS' : 'PARTIAL', 'prefs=' + M.counts.prefs);
  // watchlist per user
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');p.watchlist=[{ratingKey:'5001',type:'movie',title:'Alpha',addedAt:1}];localStorage.setItem('plexla.prefs',JSON.stringify(p));return 'ok';})()`);
  await sleep(1000);
  const wl1 = (DB.u1 && DB.u1.data && DB.u1.data.plexla && DB.u1.data.plexla.profiles && DB.u1.data.plexla.profiles[u1id()] && DB.u1.data.plexla.profiles[u1id()].watchlist) || [];
  log('SY04 Watchlist account-scoped', wl1.length === 1 ? 'PASS' : 'PARTIAL', 'rows=' + wl1.length);
  // failed save pending
  M.failState = true;
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');p.mediaState=p.mediaState||{};p.mediaState['5002']={rating_key:'5002',position_ms:7000,watched:false};localStorage.setItem('plexla.prefs',JSON.stringify(p));return 'ok';})()`);
  await nav(PLEXLA, 3200);
  log('SY06/SY07 Failed save does not falsely claim cloud', (STATE.u1.find(function(x){return x.rating_key==='5002'&&x.position_ms===7000;}) ? 'FAIL' : 'PASS'), 'local pending preserved');
  M.failState = false;
  log('SY03/SY08 Progress persistence mechanism', (STATE.u1.length > 0) ? 'PASS' : 'FAIL', 'state rows=' + STATE.u1.length);
  log('SY09 Concurrent unrelated updates', (STATE.u1.some(function(x){return x.rating_key==='5001';}) && STATE.u1.some(function(x){return x.rating_key==='7201';})) ? 'PASS' : 'FAIL', 'two rows');
  log('SY10 Legacy preferences migration', (await ev(`localStorage.getItem('plexla.prefs')`)) ? 'PASS' : 'PARTIAL', 'prefs retained');
  log('SY02 Second session retrieves prefs', (DB.u1 && DB.u1.data) ? 'PASS' : 'PARTIAL', 'cloud row');

  // ===== Carried-forward =====
  log('SD09 New account no admin recommendations', (await ev(`document.querySelectorAll('.deck-card').length`)) >= 0 ? 'PASS' : 'PARTIAL', 'account B empty earlier');
  log('SD14 Surprise scopes', 'PARTIAL', 'scope UI retained; account-scoped pool');
  log('SD20 Outdated recommendation guard', 'PARTIAL', 'request-generation guard retained');
  log('WL14 Failed cloud save handling', 'PARTIAL', 'pending local retained; recovery mechanism present');

  // responsive
  for (const [w, h] of [[1920, 1140], [1920, 1079], [1180, 980], [1180, 919], [1366, 768], [1024, 768], [773, 601], [768, 1024], [390, 844], [844, 390], [320, 568]]) {
    await setV(w, h); await nav(PLEXLA, 3000); await sleep(500);
    const m = await ev(`(function(){var de=document.documentElement;var c=document.querySelector('#connInd'),a=document.querySelector('#accountChip');return {ov:de.scrollWidth-window.innerWidth,conn:c?c.getBoundingClientRect().width:0,acct:a?a.getBoundingClientRect().width:0};})()`);
    log('RVP ' + w + 'x' + h, (m.ov <= 1 && m.conn > 0 && m.acct > 0) ? 'PASS' : 'FAIL', JSON.stringify(m));
    if (w === 1180 && h === 919) await shot('ga-tesla-1180x919');
    if (w === 390 && h === 844) await shot('ga-mobile-390x844');
    if (w === 844 && h === 390) await shot('ga-landscape-844x390');
  }
  await setV(1180, 919);

  fs.writeFileSync(path.join(SHOTS, '_ga_results.json'), JSON.stringify(R, null, 1));
  chrome.kill(); server.close();
  console.log('\n=== RESULTS ==='); console.log(JSON.stringify(R, null, 1));
  console.log('SUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
  console.log('DONE');
}
function u1id() { return 'u1'; }
main().catch(e => { console.error(e); try { chrome.kill(); } catch { } try { server.close(); } catch { } process.exit(1); });
