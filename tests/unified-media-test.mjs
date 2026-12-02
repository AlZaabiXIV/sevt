import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9483, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const ART = path.join(process.cwd(), 'tests', '_art');
const VID = path.join(ART, 'preview.mp4');
const A = (f) => 'http://127.0.0.1:' + MOCK + '/art/' + f;
const IMG = { m1: A('movie1.png'), m2: A('movie2.png'), m3: A('movie3.png'), s1: A('series1.png'), s2: A('series2.png'), season: A('season1.png'), land: A('landscape1.png') };
const SBKEY = 'sb-hambdrilihbarknynxic-auth-token';
const SESSION = JSON.stringify({ access_token: 'test-access', refresh_token: 'test-refresh', user: { id: 'u1', email: 'owner@example.com' } });
const M = { delaySwitch: null, delayMs: 2200, hideProfile: null, failPart: null, counts: { progress: 0, scrobble: 0, switch: 0, patches: 0, video: 0 }, watched: {}, patches: 0 };
const DB = {};

function media(k, partKey) { return [{ container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', videoResolution: '1080', duration: 24000, Part: [{ key: partKey || '/library/parts/900/f.mp4', container: 'mp4', size: 313114 }] }]; }
function vc(k) { return M.watched[k] ? 1 : 0; }
const D = {
  5001: { ratingKey: 5001, type: 'movie', title: 'Owner Movie', year: 2021, thumb: IMG.m1, art: IMG.m1, duration: 24000, viewOffset: 12000, viewCount: 0, Media: media(5001), Genre: [{ tag: 'Drama' }], librarySectionID: 1 },
  5002: { ratingKey: 5002, type: 'movie', title: 'Kids Movie', year: 2020, thumb: IMG.m2, art: IMG.m2, duration: 24000, viewOffset: 8000, viewCount: 0, Media: media(5002), Genre: [{ tag: 'Family' }], librarySectionID: 1 },
  5004: { ratingKey: 5004, type: 'movie', title: 'Done Movie', year: 2019, thumb: IMG.m3, art: IMG.m3, duration: 24000, viewCount: 1, Media: media(5004), librarySectionID: 1 },
  5005: { ratingKey: 5005, type: 'movie', title: 'Broken Preview', year: 2018, thumb: IMG.m1, art: IMG.m1, duration: 24000, viewOffset: 6000, Media: media(5005, '/library/parts/999/f.mp4'), librarySectionID: 1 },
  5006: { ratingKey: 5006, type: 'movie', title: 'Short Progress', year: 2017, thumb: IMG.m2, art: IMG.m2, duration: 24000, viewOffset: 3000, Media: media(5006), librarySectionID: 1 },
  5007: { ratingKey: 5007, type: 'movie', title: 'Fresh Movie', year: 2016, thumb: IMG.m3, art: IMG.m3, duration: 24000, viewOffset: 0, viewCount: 0, Media: media(5007), librarySectionID: 1 },
  6001: { ratingKey: 6001, type: 'show', title: 'Orbit Station', year: 2019, thumb: IMG.s1, art: IMG.s2, leafCount: 7, viewedLeafCount: 4, childCount: 3, Media: [], librarySectionID: 2 },
  6002: { ratingKey: 6002, type: 'show', title: 'Finished Show', year: 2020, thumb: IMG.s2, art: IMG.s1, leafCount: 1, viewedLeafCount: 1, Media: [], librarySectionID: 2 },
  6101: { ratingKey: 6101, type: 'season', index: 1, title: 'Season 1', leafCount: 3, viewedLeafCount: 3, thumb: IMG.season, parentRatingKey: 6001, parentTitle: 'Orbit Station' },
  6102: { ratingKey: 6102, type: 'season', index: 2, title: 'Season 2', leafCount: 4, viewedLeafCount: 1, thumb: IMG.season, parentRatingKey: 6001, parentTitle: 'Orbit Station' },
  6202: { ratingKey: 6202, type: 'episode', title: 'The Second Step', grandparentTitle: 'Orbit Station', grandparentRatingKey: 6001, grandparentThumb: IMG.s1, parentThumb: IMG.season, thumb: IMG.land, parentIndex: 1, index: 2, duration: 24000, viewOffset: 6000, viewCount: 0, Media: media(6202), librarySectionID: 2 },
  6301: { ratingKey: 6301, type: 'episode', title: 'Second Show Done', grandparentTitle: 'Next Show', grandparentRatingKey: 6300, grandparentThumb: IMG.s2, parentThumb: IMG.season, thumb: IMG.land, parentIndex: 1, index: 1, duration: 24000, viewCount: 1, Media: media(6301), librarySectionID: 2 },
  6302: { ratingKey: 6302, type: 'episode', title: 'Second Show Next', grandparentTitle: 'Next Show', grandparentRatingKey: 6300, grandparentThumb: IMG.s2, parentThumb: IMG.season, thumb: IMG.land, parentIndex: 1, index: 2, duration: 24000, viewOffset: 0, viewCount: 0, Media: media(6302), librarySectionID: 2 },
  6212: { ratingKey: 6212, type: 'episode', title: 'Kids Episode', grandparentTitle: 'Kids Show', grandparentRatingKey: 6200, grandparentThumb: IMG.s2, parentThumb: IMG.season, thumb: IMG.land, parentIndex: 1, index: 1, duration: 24000, viewOffset: 0, viewCount: 0, Media: media(6212), librarySectionID: 2 }
};
function withWatched(o) { var d = Object.assign({}, o); if (M.watched[d.ratingKey]) { d.viewCount = 1; d.viewOffset = 0; } return d; }
function setCloudMotion(o) {
  if (DB.u1 && DB.u1.data && DB.u1.data.plexla && DB.u1.data.plexla.account) { DB.u1.data.plexla.account.motion = Object.assign({}, o); DB.u1.rev++; }
}
function deckFor(p) {
  if (p === '2') return [withWatched(D[5002]), withWatched(D[6212])];
  if (p === '3') return [];
  return [withWatched(D[5001]), withWatched(D[6202]), withWatched(D[5004]), withWatched(D[6002]), withWatched(D[6302]), withWatched(D[6301]), withWatched(D[5005]), withWatched(D[5006])];
}
function listFor(section, p) {
  if (section === '2') return [withWatched(D[6002]), withWatched(D[6001])];
  if (section === '3' || section === '4') return [withWatched(D[5004])];
  return [withWatched(D[5001]), withWatched(D[5002]), withWatched(D[5004]), withWatched(D[5005]), withWatched(D[5006]), withWatched(D[5007])];
}
function sectionsFor(p) {
  var all = [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }, { key: 3, title: 'Arabic Movies', type: 'movie' }, { key: 4, title: 'Documentaries', type: 'movie' }, { key: 5, title: 'Music', type: 'artist' }];
  if (p === '2') return all.filter(function (x) { return x.key === 1 || x.key === 2; });
  if (p === '3') return all.filter(function (x) { return x.key === 1; });
  return all;
}
const CHILD = {
  6001: { MediaContainer: { Directory: [D[6101], D[6102]] } },
  6101: { MediaContainer: { Metadata: [Object.assign({}, D[6202], { viewCount: 1, viewOffset: 0 }), Object.assign({}, D[6202], { ratingKey: 6203, index: 3, title: 'Third Light', viewCount: 1, viewOffset: 0 })] } },
  6102: { MediaContainer: { Metadata: [Object.assign({}, D[6202], { ratingKey: 6204, parentIndex: 2, index: 1, title: 'S2 One', viewCount: 0, viewOffset: 0 })] } },
  6300: { MediaContainer: { Metadata: [] } }
};

function profileOf(req) { return String(req.headers['x-plex-profile'] || '1'); }
function readBody(req) { return new Promise(function (r) { var b = ''; req.on('data', function (c) { b += c; }); req.on('end', function () { r(b); }); }); }

const server = http.createServer(function (req, res) {
  var u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  if (u.indexOf('/art/') === 0) { var f = path.join(ART, u.slice(5)); if (fs.existsSync(f)) { res.setHeader('Content-Type', u.endsWith('.mp4') ? 'video/mp4' : 'image/png'); return res.end(fs.readFileSync(f)); } res.statusCode = 404; return res.end(); }
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'apikey, authorization, content-type, prefer, accept, x-client-info, x-plex-profile, range');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (u === '/health') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ ok: true, token: 'set', home: true })); }
  if (u === '/plex/library/parts/900/f.mp4') {
    M.counts.video++;
    var st = fs.statSync(VID), range = req.headers.range;
    res.setHeader('Accept-Ranges', 'bytes'); res.setHeader('Content-Type', 'video/mp4');
    if (range) { var mm = /bytes=(\d+)-(\d*)/.exec(range); var s = +mm[1], e = mm[2] ? +mm[2] : st.size - 1; res.statusCode = 206; res.setHeader('Content-Range', 'bytes ' + s + '-' + e + '/' + st.size); res.setHeader('Content-Length', e - s + 1); fs.createReadStream(VID, { start: s, end: e }).pipe(res); return; }
    res.setHeader('Content-Length', st.size); return fs.createReadStream(VID).pipe(res);
  }
  if (u.indexOf('/plex/library/parts/') === 0) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', 'application/json');
  var send = function (s, b) { res.statusCode = s; res.end(JSON.stringify(b)); };
  if (u === '/plex/home/users') {
    var users = [{ id: '1', title: 'Owner', admin: true }, { id: '2', title: 'Kids', protected: true }, { id: '3', title: 'Guest', restricted: true }, { id: '4', title: 'Studio' }];
    if (M.hideProfile) users = users.filter(function (x) { return x.id !== M.hideProfile; });
    return send(200, { users: users });
  }
  var sw = /^\/plex\/home\/users\/(\d+)\/switch$/.exec(u);
  if (sw) {
    M.counts.switch++;
    var id = sw[1];
    return readBody(req).then(function (b) {
      var body = {}; try { body = JSON.parse(b || '{}'); } catch (e) {}
      var go = function () {
        if (id === '3') return send(403, { error: 'restricted' });
        if (id === '2' && String(body.pin || '') !== '1234') return send(401, { error: 'pin' });
        return send(200, { token: 'mock-profile-token', profile: { id: id } });
      };
      if (String(M.delaySwitch) === id) setTimeout(go, M.delayMs); else go();
    });
  }
  if (u.indexOf('/rest/v1/user_settings') === 0) {
    var uid = (q.match(/user_id=eq\.([^&]+)/) || [, ''])[1];
    var revq = (q.match(/rev=eq\.(\d+)/) || [, null])[1];
    if (req.method === 'GET') { var row = DB[uid]; return send(200, row ? [{ data: row.data, rev: row.rev }] : []); }
    return readBody(req).then(function (b) {
      var body = {}; try { body = JSON.parse(b || '{}'); } catch (e) {}
      if (req.method === 'POST') { var buid = body.user_id || uid; DB[buid] = { data: body.data || {}, rev: 1 }; M.counts.patches++; return send(201, [{ data: DB[buid].data, rev: 1 }]); }
      if (req.method === 'PATCH') {
        var r = DB[uid];
        if (!r) return send(409, {});
        if (revq != null && Number(revq) !== r.rev) return send(409, {});
        r.data = body.data || r.data; r.rev++; M.counts.patches++; M.patches++;
        return send(200, [{ data: r.data, rev: r.rev }]);
      }
      return send(200, {});
    });
  }
  if (u === '/plex/library/sections') return send(200, { MediaContainer: { friendlyName: 'Home', Directory: sectionsFor(profileOf(req)) } });
  if (u === '/plex/library/onDeck') return send(200, { MediaContainer: { Metadata: deckFor(profileOf(req)) } });
  var md = /^\/plex\/library\/metadata\/(\d+)$/.exec(u);
  if (md) { var d = D[md[1]]; return send(200, { MediaContainer: { Metadata: d ? [withWatched(d)] : [] } }); }
  var ch = /^\/plex\/library\/metadata\/(\d+)\/children$/.exec(u);
  if (ch) return send(200, CHILD[ch[1]] || { MediaContainer: { Directory: [], Metadata: [] } });
  var al = /^\/plex\/library\/sections\/(\d+)\/all$/.exec(u);
  if (al) {
    var items = listFor(al[1], profileOf(req));
    var start = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0;
    var size = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, '200'])[1], 10) || 200;
    return send(200, { MediaContainer: { size: Math.min(size, items.length - start), totalSize: items.length, Metadata: items.slice(start, start + size) } });
  }
  var sc = /^\/plex\/:\/(scrobble|unscrobble)$/.exec(u);
  if (sc) { M.counts.scrobble++; var k = (q.match(/key=(\d+)/) || [, ''])[1]; if (sc[1] === 'scrobble') M.watched[k] = 1; else delete M.watched[k]; return send(200, {}); }
  if (u.indexOf('/plex/:/progress') === 0) { M.counts.progress++; return send(200, {}); }
  if (u === '/plex/hubs/search') return send(200, { MediaContainer: { Hub: [] } });
  return send(200, { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9376, dir = path.join(process.cwd(), '.vgum');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w = 2800) { await send('Page.navigate', { url: u }); await sleep(w); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', n); } }
const R = []; function log(id, s, e) { R.push({ id, s, e }); console.log(`[${s}] ${id} :: ${e}`); }
async function waitFor(expr, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { const v = await ev(expr); if (v) return v; await sleep(120); } return null; }
async function seed(opts) {
  opts = opts || {};
  await nav(PLEXLA, 300);
  await ev(`localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}')`);
  if (opts.session === false) await ev(`localStorage.removeItem(${JSON.stringify(SBKEY)})`);
  else await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(opts.session || SESSION)})`);
  if (opts.clearPrefs) await ev(`localStorage.removeItem('plexla.prefs')`);
  if (opts.prefs) await ev(`localStorage.setItem('plexla.prefs', ${JSON.stringify(JSON.stringify(opts.prefs))})`);
  await nav(PLEXLA, 3200);
  await waitFor(`!!document.querySelector('.lib-item')`, 9000);
  await sleep(500);
}
async function fresh(opts) { await seed(opts); }
async function profileModalOpen() { return ev(`(function(){var m=document.querySelector('#profileModal');return !!m && !m.hidden;})()`); }
async function openProfileModal() {
  await ev(`(function(){var b=document.querySelector('#profileBtn'); if(b)b.click(); return 'ok';})()`); await sleep(250);
  await ev(`(function(){var b=document.querySelector('#profileMenu [data-pm="switch"]'); if(b)b.click(); return 'ok';})()`); await sleep(300);
}
async function clickProfile(name) {
  await ev(`(function(){var b=Array.from(document.querySelectorAll('#profileList .profile-card')).find(function(x){return x.textContent.indexOf(${JSON.stringify(name)})>-1;}); if(b)b.click(); return 'ok';})()`); await sleep(400);
}
async function enterPin(pin) {
  for (var i = 0; i < pin.length; i++) {
    await ev(`(function(){var d=${JSON.stringify(pin[i])};var b=Array.from(document.querySelectorAll('#pinPad button')).find(function(x){return x.textContent===d;}); if(b)b.click(); return 'ok';})()`);
    await sleep(80);
  }
  await sleep(600);
}
async function activeName() { return ev(`(function(){var e=document.querySelector('#profileName');return e?e.textContent:null;})()`); }
async function deckKeys() { return ev(`Array.from(document.querySelectorAll('.deck-card')).map(function(c){return c.getAttribute('data-key');})`); }
async function deckTitles() { return ev(`Array.from(document.querySelectorAll('.deck-card .deck-meta .t')).map(function(e){return e.textContent;})`); }
async function libTitles() { return ev(`Array.from(document.querySelectorAll('.lib-item')).map(function(e){return e.textContent;})`); }
async function pinnedTitles() { return ev(`Array.from(document.querySelectorAll('.lib-item.pinned')).map(function(e){return e.textContent;})`); }
async function openLibByTitle(t) { await ev(`(function(){var b=Array.from(document.querySelectorAll('.lib-item')).find(function(x){return x.textContent===${JSON.stringify(t)};}); if(b)b.click(); return 'ok';})()`); await waitFor(`!!document.querySelector('#libBody .poster, #libBody .lib-row')`, 8000); await sleep(300); }
async function pinLib(t) {
  await ev(`(function(){var row=Array.from(document.querySelectorAll('.lib-row')).find(function(r){var b=r.querySelector('.lib-item');return b&&b.textContent===${JSON.stringify(t)};}); if(!row)return 'none'; var m=row.querySelector('.lib-more'); if(m)m.click(); return 'ok';})()`); await sleep(300);
  await ev(`(function(){var b=Array.from(document.querySelectorAll('#ctxMenu button')).find(function(x){return x.textContent==='Pin';}); if(b)b.click(); return 'ok';})()`); await sleep(500);
}
async function unpinLib(t) {
  await ev(`(function(){var row=Array.from(document.querySelectorAll('.lib-row')).find(function(r){var b=r.querySelector('.lib-item');return b&&b.textContent===${JSON.stringify(t)};}); if(!row)return 'none'; var m=row.querySelector('.lib-more'); if(m)m.click(); return 'ok';})()`); await sleep(300);
  await ev(`(function(){var b=Array.from(document.querySelectorAll('#ctxMenu button')).find(function(x){return x.textContent==='Unpin';}); if(b)b.click(); return 'ok';})()`); await sleep(500);
}
async function movePin(t, dir) {
  await ev(`(function(){var row=Array.from(document.querySelectorAll('.lib-row')).find(function(r){var b=r.querySelector('.lib-item');return b&&b.textContent===${JSON.stringify(t)};}); if(!row)return 'none'; var m=row.querySelector('.lib-more'); if(m)m.click(); return 'ok';})()`); await sleep(300);
  await ev(`(function(){var b=Array.from(document.querySelectorAll('#ctxMenu button')).find(function(x){return x.textContent===${JSON.stringify(dir)};}); if(b)b.click(); return 'ok';})()`); await sleep(500);
}
async function hoverCard(i) {
  const r = await ev(`(function(){var c=document.querySelectorAll('.deck-card')[${i}]; if(!c)return null; var b=c.getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2};})()`);
  if (!r) return null;
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y });
  return r;
}
async function moveAway() { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 700 }); }
async function videoInfo() { return ev(`(function(){var v=document.querySelector('.deck-img video.preview'); if(!v)return null; return {src:v.src,rs:v.readyState,paused:v.paused,muted:v.muted,ct:v.currentTime,dur:v.duration,start:v.getAttribute('data-start'),seg:v.getAttribute('data-seg'),key:v.getAttribute('data-preview-key'),op:v.style.opacity};})()`); }
async function cardRect(i) { return ev(`(function(){var c=document.querySelectorAll('.deck-card')[${i}]; if(!c)return null; var r=c.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};})()`); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { } await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await setV(1180, 919);

  // ===== Stage A =====
  DB.u1 = null;
  await fresh({ session: SESSION, prefs: { pinned: [] } });
  const modal1 = await profileModalOpen();
  log('UA01 PLEXLA recognizes SEVT session', (modal1 && /owner@example.com/.test(await ev(`document.querySelector('#profileIntro').textContent`))) ? 'PASS' : 'FAIL', 'modal=' + modal1);
  log('UA02 No redundant SEVT login', (modal1 && !(await ev(`!!document.querySelector('input[type=password][name*=email i]')`))) ? 'PASS' : 'FAIL', 'link modal only');
  const cards = await ev(`Array.from(document.querySelectorAll('#profileList .profile-card')).map(function(c){return c.querySelector('.pc-n').textContent;})`);
  log('UA05 Authorized profile discovery', (cards.length === 4 && cards.indexOf('Kids') > -1) ? 'PASS' : 'FAIL', JSON.stringify(cards));
  await shot('um-profile-selector-1180x919');
  // first-time link
  await clickProfile('Owner');
  await waitFor(`document.querySelector('#profileModal').hidden`, 6000);
  log('UA03 First-time authorized linking', (await activeName()) === 'Owner' ? 'PASS' : 'FAIL', 'active=' + await activeName());
  // automatic restoration
  await nav(PLEXLA, 3200); await sleep(600);
  log('UA04 Automatic linked-profile restoration', ((await activeName()) === 'Owner' && !(await profileModalOpen())) ? 'PASS' : 'FAIL', 'active=' + await activeName());
  await ev(`(function(){var b=document.querySelector('#profileBtn'); if(b)b.click(); return 'ok';})()`); await sleep(350);
  await shot('um-profile-menu-1180x919');
  await ev(`(function(){var m=document.querySelector('#profileMenu'); if(m)m.hidden=true; return 'ok';})()`);
  // PIN invalid + valid
  await openProfileModal(); await clickProfile('Kids');
  await waitFor(`!document.querySelector('#pinModal').hidden`, 4000);
  await shot('um-pin-interface-1180x919');
  await enterPin('0000');
  const pinErr = await ev(`document.querySelector('#pinError').textContent`);
  log('UA07 Invalid PIN rejection', (pinErr && pinErr.length > 0) ? 'PASS' : 'FAIL', 'error=' + pinErr);
  await enterPin('1234');
  await sleep(800);
  log('UA06 Valid protected-profile PIN', ((await activeName()) === 'Kids') ? 'PASS' : 'FAIL', 'active=' + await activeName());
  // UA08 unauthorized
  await openProfileModal(); await clickProfile('Guest'); await sleep(700);
  const guestNote = await ev(`document.querySelector('#profileNote').textContent`);
  log('UA08 Unauthorized profile rejection', (/authorized|unavailable|permission/i.test(guestNote || '')) ? 'PASS' : 'FAIL', guestNote || '');
  await ev(`(function(){var b=document.querySelector('#profileClose'); if(b)b.click(); return 'ok';})()`); await sleep(300);
  // independent histories (Kids vs Owner)
  const kidsKeys = await deckKeys(), kidsTitles = await deckTitles();
  await shot('um-kids-cw-1180x919');
  await openProfileModal(); await clickProfile('Owner'); await sleep(900);
  const ownerKeys = await deckKeys(), ownerTitles = await deckTitles();
  await shot('um-owner-cw-1180x919');
  log('UA09 Switch between authorized profiles', ((await activeName()) === 'Owner' && ownerKeys.join() !== kidsKeys.join()) ? 'PASS' : 'FAIL', 'owner=' + ownerKeys.join(',') + ' kids=' + kidsKeys.join(','));
  log('UA10 Independent watch histories', (ownerKeys.indexOf('5001') > -1 && kidsKeys.indexOf('5002') > -1 && kidsKeys.indexOf('5001') === -1) ? 'PASS' : 'FAIL', 'owner=' + ownerKeys.join(',') + ' kids=' + kidsKeys.join(','));
  const ownerOff = await ev(`(function(){var c=document.querySelector('.deck-card[data-key="5001"]');var p=c?c.querySelector('.progress i'):null;return p?p.style.width:null;})()`);
  log('UA11 Independent Resume positions', (ownerOff === '50%' && kidsKeys.indexOf('5002') > -1) ? 'PASS' : 'FAIL', 'owner offset bar=' + ownerOff);
  const ownerLibs = await libTitles();
  await openProfileModal(); await clickProfile('Kids'); await enterPin('1234'); await sleep(500);
  const kidsLibs = await libTitles();
  log('UA12 Independent library permissions', (ownerLibs.length > kidsLibs.length && kidsLibs.indexOf('Arabic Movies') === -1) ? 'PASS' : 'FAIL', 'owner=' + ownerLibs.length + ' kids=' + kidsLibs.length);
  // switch back to Owner
  await openProfileModal(); await clickProfile('Owner'); await sleep(900);
  // preference save + restore
  await pinLib('Arabic Movies');
  await sleep(1500);
  const cloudRow = DB.u1 && DB.u1.data && DB.u1.data.plexla;
  const cloudPinned = cloudRow && cloudRow.profiles && cloudRow.profiles['1'] && cloudRow.profiles['1'].pinned;
  log('UA13 Automatic preference saving', (cloudPinned && cloudPinned.indexOf('3') > -1) ? 'PASS' : 'FAIL', 'cloudPinned=' + JSON.stringify(cloudPinned));
  // simulate second session: clear local cache only
  await ev(`localStorage.removeItem('plexla.prefs')`);
  await nav(PLEXLA, 3200); await sleep(800);
  const restoredPinned = await pinnedTitles();
  log('UA14 Preference restoration in second session', (restoredPinned.indexOf('Arabic Movies') > -1) ? 'PASS' : 'FAIL', JSON.stringify(restoredPinned));
  // profile-specific prefs
  await openProfileModal(); await clickProfile('Kids'); await enterPin('1234'); await sleep(600);
  const kidsPinned = await pinnedTitles();
  log('UA15 Profile-specific preferences isolated', (kidsPinned.length === 0) ? 'PASS' : 'FAIL', 'kidsPinned=' + JSON.stringify(kidsPinned));
  await openProfileModal(); await clickProfile('Owner'); await sleep(1000);
  const ownerPinned = await pinnedTitles();
  log('UA15b Owner pinned restored', (ownerPinned.indexOf('Arabic Movies') > -1) ? 'PASS' : 'FAIL', JSON.stringify(ownerPinned));
  // credential hygiene
  const prefsRaw = await ev(`localStorage.getItem('plexla.prefs')`);
  log('UA19 No raw PIN/token in prefs', (!/1234|"pin"|"access_token"|"token"/i.test(prefsRaw || '')) ? 'PASS' : 'FAIL', 'prefs len=' + (prefsRaw || '').length);
  // delayed switch guard
  M.delaySwitch = '4';
  await openProfileModal(); await clickProfile('Studio'); await sleep(150);
  await clickProfile('Owner'); await sleep(2800);
  log('UA18 Delayed previous-profile response guard', ((await activeName()) === 'Owner') ? 'PASS' : 'FAIL', 'active=' + await activeName());
  M.delaySwitch = null;
  // revoked profile
  M.hideProfile = '2';
  if (DB.u1 && DB.u1.data && DB.u1.data.plexla && DB.u1.data.plexla.account) { DB.u1.data.plexla.account.profileLink = { sevtUserId: 'u1', profileId: '2', profileName: 'Kids' }; DB.u1.rev++; }
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}'); p.profileLink={sevtUserId:'u1',profileId:'2',profileName:'Kids'}; localStorage.setItem('plexla.prefs',JSON.stringify(p)); return 'ok';})()`);
  await nav(PLEXLA, 3200); await sleep(600);
  const revokedModal = await profileModalOpen();
  log('UA20 Revoked/expired profile recovery', (revokedModal && (await activeName()) !== 'Kids') ? 'PASS' : 'FAIL', 'modal=' + revokedModal + ' active=' + await activeName());
  M.hideProfile = null;
  if (DB.u1 && DB.u1.data && DB.u1.data.plexla && DB.u1.data.plexla.account) { DB.u1.data.plexla.account.profileLink = { sevtUserId: 'u1', profileId: '1', profileName: 'Owner' }; DB.u1.rev++; }
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}'); p.profileLink={sevtUserId:'u1',profileId:'1',profileName:'Owner'}; localStorage.setItem('plexla.prefs',JSON.stringify(p)); return 'ok';})()`);
  await nav(PLEXLA, 3200); await sleep(700);
  if (await profileModalOpen()) { await clickProfile('Owner'); await sleep(1400); }
  if (DB.u1 && DB.u1.data && DB.u1.data.plexla && DB.u1.data.plexla.profiles && DB.u1.data.plexla.profiles['1']) {
    DB.u1.data.plexla.profiles['1'].pinned = []; DB.u1.data.plexla.profiles['1'].libPrefs = {}; DB.u1.rev = (DB.u1.rev || 1) + 1;
  }
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}'); p.pinned=[]; p.profilePrefs=p.profilePrefs||{}; p.profilePrefs['1']={pinned:[],libPrefs:{},libView:'grid'}; localStorage.setItem('plexla.prefs',JSON.stringify(p)); return 'ok';})()`);
  await nav(PLEXLA, 3200); await sleep(700);

  // ===== Stage B =====
  await openLibByTitle('Movies'); await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="home"]'); if(b)b.click(); return 'ok';})()`); await sleep(1200);
  // pinning sequence
  await pinLib('Movies'); await pinLib('TV Shows');
  var p1 = await pinnedTitles();
  await pinLib('Arabic Movies');
  var p2 = await pinnedTitles();
  log('HP01 First pinned item enters group', (p1.length === 2 && p1[0] === 'Movies') ? 'PASS' : 'FAIL', JSON.stringify(p1));
  log('HP02 Newly pinned appends after existing', (p2[p2.length - 1] === 'Arabic Movies') ? 'PASS' : 'FAIL', JSON.stringify(p2));
  const frame = await ev(`(function(){var b=document.querySelector('.lib-item.pinned'); return b?getComputedStyle(b).boxShadow:null;})()`);
  log('HP03 Golden pinned button outline', (/231, 177, 10|229, 160, 13|#E7B10A|#E5A00D/i.test(frame || '')) ? 'PASS' : 'FAIL', 'shadow=' + frame);
  await shot('um-pinned-gold-1180x919');
  await movePin('Arabic Movies', 'Move up');
  var p3 = await pinnedTitles();
  log('HP04 Pinned ordering can change', (p3.indexOf('Arabic Movies') === p3.length - 2) ? 'PASS' : 'FAIL', JSON.stringify(p3));
  await shot('um-pinned-reordered-1180x919');
  await unpinLib('TV Shows');
  var p4 = await pinnedTitles();
  log('HP05 Unpinning returns to ordinary section', (p4.indexOf('TV Shows') === -1) ? 'PASS' : 'FAIL', JSON.stringify(p4));
  await sleep(1400);
  await nav(PLEXLA, 3000); await sleep(600);
  var p5 = await pinnedTitles();
  log('HP06 Pinned order persists after refresh', (p5.join() === p4.join()) ? 'PASS' : 'FAIL', p5.join(','));
  // second-session sync
  await sleep(1200);
  await ev(`localStorage.removeItem('plexla.prefs')`);
  await nav(PLEXLA, 3200); await sleep(700);
  var p6 = await pinnedTitles();
  log('HP07 Pinned order syncs across sessions', (p6.join() === p4.join() && p6.length > 0) ? 'PASS' : 'FAIL', p6.join(','));
  // deck sizes
  const deck = await ev(`(function(){var c=document.querySelector('.deck-card'), im=c?c.querySelector('.deck-img'):null; var img=im?im.querySelector('img'):null; var r=im?im.getBoundingClientRect():{width:0,height:0}; return {w:Math.round(r.width),h:Math.round(r.height),ratio:r.height?(r.width/r.height).toFixed(3):null,of:img?getComputedStyle(img).objectFit:null,nw:img?img.naturalWidth:0};})()`);
  log('HP08 Continue Watching moderately enlarged', (deck.w === 124) ? 'PASS' : 'FAIL', JSON.stringify(deck));
  log('HP09 Portrait proportions + full artwork', (deck.ratio === '0.667' && deck.of === 'contain' && deck.nw > 0) ? 'PASS' : 'FAIL', JSON.stringify(deck));
  const noNext = await ev(`document.body.textContent.indexOf('Next Episodes') === -1`);
  log('HP10 Separate Next Episodes row removed', noNext ? 'PASS' : 'FAIL', 'absent=' + noNext);
  const titles = await deckTitles();
  log('HP11 Relevant next episodes in Continue Watching', (titles.indexOf('Next Show') > -1) ? 'PASS' : 'FAIL', JSON.stringify(titles));
  const orbit = titles.filter(function (x) { return x === 'Orbit Station'; }).length;
  log('HP12 Duplicate entries prevented', orbit <= 1 ? 'PASS' : 'FAIL', 'orbitCards=' + orbit);
  const keys = await deckKeys();
  log('HP13 Completed movie removed', (keys.indexOf('5004') === -1) ? 'PASS' : 'FAIL', 'keys=' + keys.join(','));
  log('HP14 Completed episode advances', (keys.indexOf('6301') === -1 && keys.indexOf('6302') > -1) ? 'PASS' : 'FAIL', 'keys=' + keys.join(','));
  log('HP15 Fully watched series removed', (keys.indexOf('6002') === -1) ? 'PASS' : 'FAIL', 'keys=' + keys.join(','));
  await openProfileModal(); await clickProfile('Kids'); await enterPin('1234'); await sleep(600);
  const kidsDeck = await deckKeys();
  log('HP16 New episode restores ongoing entry', (kidsDeck.indexOf('6212') > -1) ? 'PASS' : 'FAIL', 'kids=' + kidsDeck.join(','));
  await openProfileModal(); await clickProfile('Owner'); await sleep(900);
  await shot('um-continue-watching-1180x919');
  // watched ticks
  await openLibByTitle('Movies');
  const ticks = await ev(`(function(){var out={};Array.from(document.querySelectorAll('#libBody .poster')).forEach(function(p){var t=p.querySelector('.poster-title'),w=p.querySelector('.wtick'),pr=p.querySelector('.progress');out[t?t.textContent:'?']={tick:!!w,progress:!!pr};});return out;})()`);
  log('HP17 Watched movie golden tick', (ticks['Done Movie'] && ticks['Done Movie'].tick) ? 'PASS' : 'FAIL', JSON.stringify(ticks['Done Movie']));
  log('HP19 Unwatched media unmarked', (ticks['Fresh Movie'] && !ticks['Fresh Movie'].tick && !ticks['Fresh Movie'].progress) ? 'PASS' : 'FAIL', JSON.stringify(ticks['Fresh Movie']));
  log('HP20 Partial viewing shows progress, no tick', (ticks['Owner Movie'] && ticks['Owner Movie'].progress && !ticks['Owner Movie'].tick) ? 'PASS' : 'FAIL', JSON.stringify(ticks['Owner Movie']));
  await shot('um-watched-indicators-1180x919');
  await openLibByTitle('TV Shows');
  const seriesTick = await ev(`(function(){var out={};Array.from(document.querySelectorAll('#libBody .poster')).forEach(function(p){var t=p.querySelector('.poster-title');out[t?t.textContent:'?']=!!p.querySelector('.wtick');});return out;})()`);
  log('HP18 Fully watched series tick', (seriesTick['Finished Show'] === true && seriesTick['Orbit Station'] === false) ? 'PASS' : 'FAIL', JSON.stringify(seriesTick));
  // season tick
  await ev(`(function(){var b=document.querySelector('#libBody .poster[data-key="6001"]'); if(b)b.click(); return 'ok';})()`); await waitFor(`!!document.querySelector('#detailOverlay .season-card')`, 7000); await sleep(400);
  const seasonTicks = await ev(`(function(){var out={};Array.from(document.querySelectorAll('#detailOverlay .season-card')).forEach(function(c){var t=c.querySelector('.cap .t');out[t?t.textContent:'?']=!!c.querySelector('.wtick');});return out;})()`);
  log('HP18b Fully watched season tick', (seasonTicks['Season 1'] === true && seasonTicks['Season 2'] === false) ? 'PASS' : 'FAIL', JSON.stringify(seasonTicks));
  await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(300);
  // watched action updates
  await openLibByTitle('Movies');
  await ev(`(function(){var b=document.querySelector('#libBody .poster[data-key="5002"]'); if(b)b.click(); return 'ok';})()`); await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 6000); await sleep(300);
  await ev(`(function(){var b=document.querySelector('#watchBtn'); if(b)b.click(); return 'ok';})()`); await sleep(900);
  await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(500);
  await openLibByTitle('Movies');
  const kidTick = await ev(`(function(){var p=document.querySelector('#libBody .poster[data-key="5002"]');return p?!!p.querySelector('.wtick'):null;})()`);
  log('HP21 Watched-state action updates cards', (kidTick === true && M.counts.scrobble > 0) ? 'PASS' : 'FAIL', 'tick=' + kidTick + ' scrobble=' + M.counts.scrobble);
  // arrangement migration
  var prefsBefore = await ev(`JSON.parse(localStorage.getItem('plexla.prefs')||'{}')`);
  var arr = (prefsBefore.arrangement || []).map(function (e) { return e.key || e.id; });
  log('HP22 Next Episodes migration preserves other prefs', (arr.indexOf('nextEpisodes') === -1 && arr.indexOf('continue') > -1) ? 'PASS' : 'FAIL', JSON.stringify(arr));

  // ===== Stage C =====
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="home"]'); if(b)b.click(); return 'ok';})()`); await sleep(1300);
  // MP01: no preview outside Continue Watching
  await openLibByTitle('Movies');
  const pr = await ev(`(function(){var p=document.querySelector('#libBody .poster'); if(!p)return null; var b=p.getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2};})()`);
  if (pr) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pr.x, y: pr.y });
  await sleep(900);
  const libPreview = await ev(`document.querySelectorAll('video.preview').length`);
  log('MP01 Preview only in Continue Watching', (libPreview === 0) ? 'PASS' : 'FAIL', 'libraryVideos=' + libPreview);
  await moveAway();
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="home"]'); if(b)b.click(); return 'ok';})()`); await sleep(1300);
  // reset motion settings
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}'); p.motion={enabled:true,delay:600,duration:6,scene:'random'}; localStorage.setItem('plexla.prefs',JSON.stringify(p)); return 'ok';})()`);
  await nav(PLEXLA, 3200); await sleep(800);
  await shot('um-cw-before-hover-1180x919');
  // MP02 delay + MP03/05/06/07/08/10/12
  const rectBefore = await cardRect(0), adjBefore = await cardRect(1);
  await hoverCard(0); await sleep(250);
  const early = await videoInfo();
  await sleep(700);
  await waitFor(`(function(){var v=document.querySelector('.deck-img video.preview');return v&&v.readyState>=2&&!v.paused;})()`, 6000);
  const v1 = await videoInfo();
  const rectDuring = await cardRect(0), adjDuring = await cardRect(1);
  log('MP02 Hover delay prevents accidental activation', (early === null) ? 'PASS' : 'FAIL', 'early=' + JSON.stringify(early));
  log('MP03 Movie preview uses correct movie', (v1 && v1.key === '5001') ? 'PASS' : 'FAIL', 'key=' + (v1 && v1.key));
  log('MP05 Random timestamp within duration', (v1 && Number(v1.start) >= 2 && Number(v1.start) <= 16) ? 'PASS' : 'FAIL', 'start=' + (v1 && v1.start));
  log('MP06 Genuine video plays', (v1 && v1.rs >= 2 && v1.paused === false) ? 'PASS' : 'FAIL', JSON.stringify(v1));
  log('MP07 Card dimensions unchanged', (rectBefore.w === rectDuring.w && rectBefore.h === rectDuring.h) ? 'PASS' : 'FAIL', JSON.stringify({ before: rectBefore, during: rectDuring }));
  log('MP08 Adjacent cards do not move', (adjBefore.x === adjDuring.x && adjBefore.y === adjDuring.y) ? 'PASS' : 'FAIL', JSON.stringify({ before: adjBefore, during: adjDuring }));
  log('MP10 Only one preview active', (await ev(`document.querySelectorAll('.deck-img video.preview').length`) === 1) ? 'PASS' : 'FAIL', 'count=' + await ev(`document.querySelectorAll('.deck-img video.preview').length`));
  log('MP12 Preview audio muted', (v1 && v1.muted === true) ? 'PASS' : 'FAIL', 'muted=' + (v1 && v1.muted));
  await shot('um-motion-preview-active-1180x919');
  // looping
  await sleep(6500);
  const v2 = await videoInfo();
  const loopOk = v2 && Number(v2.ct) >= Number(v2.start) - 1.5 && Number(v2.ct) <= Number(v2.start) + Number(v2.seg) + 1.5;
  log('MP06b Segment loops', loopOk ? 'PASS' : 'FAIL', JSON.stringify({ start: v2 && v2.start, ct: v2 && v2.ct, seg: v2 && v2.seg }));
  const progBefore = M.counts.progress;
  // MP09 exit
  await moveAway(); await sleep(400);
  const gone = await videoInfo();
  const posterVisible = await ev(`(function(){var i=document.querySelector('.deck-card .deck-img img');return i?getComputedStyle(i).display!=='none':false;})()`);
  log('MP09 Pointer exit restores poster', (gone === null && posterVisible) ? 'PASS' : 'FAIL', 'video=' + gone + ' poster=' + posterVisible);
  await shot('um-cw-after-hover-1180x919');
  // MP04 exact episode preview
  await hoverCard(1); await sleep(800);
  await waitFor(`(function(){var v=document.querySelector('.deck-img video.preview');return v&&v.readyState>=2;})()`, 6000);
  const epPrev = await videoInfo();
  log('MP04 Episode preview uses exact episode', (epPrev && epPrev.key === '6202') ? 'PASS' : 'FAIL', 'key=' + (epPrev && epPrev.key));
  await moveAway(); await sleep(300);
  log('MP13 No normal timeline updates', (M.counts.progress === progBefore) ? 'PASS' : 'FAIL', 'progressCalls=' + M.counts.progress);
  const resumeBar = await ev(`(function(){var c=document.querySelector('.deck-card[data-key="5001"]');var p=c?c.querySelector('.progress i'):null;return p?p.style.width:null;})()`);
  log('MP14 Watch state and Resume unchanged', (D[5001].viewOffset === 12000 && resumeBar === '50%') ? 'PASS' : 'FAIL', 'resumeBar=' + resumeBar + ' serverOffset=' + D[5001].viewOffset);
  const mpStorage = await ev(`Object.keys(localStorage).filter(function(k){return /preview|blob|mp4/i.test(k);})`);
  log('MP15 No permanent preview storage', (mpStorage.length === 0) ? 'PASS' : 'FAIL', JSON.stringify(mpStorage));
  // MP11 rapid movement
  await hoverCard(0); await sleep(650); await hoverCard(1); await sleep(100); await hoverCard(2); await sleep(750);
  const rapidCount = await ev(`document.querySelectorAll('.deck-img video.preview').length`);
  log('MP11 Rapid movement cancels obsolete requests', (rapidCount <= 1) ? 'PASS' : 'FAIL', 'videos=' + rapidCount);
  await moveAway(); await sleep(300);
  // MP17 profile switch cancels
  await hoverCard(0); await sleep(700); await waitFor(`!!document.querySelector('.deck-img video.preview')`, 4000);
  await openProfileModal(); await clickProfile('Studio'); await sleep(900);
  await moveAway(); await sleep(250);
  const afterSwitch = await videoInfo();
  log('MP17 Profile switching cancels preview', (afterSwitch === null) ? 'PASS' : 'FAIL', 'video=' + JSON.stringify(afterSwitch));
  await openProfileModal(); await clickProfile('Owner'); await sleep(900);
  // MP18 navigation cancels
  await hoverCard(0); await sleep(700); await waitFor(`!!document.querySelector('.deck-img video.preview')`, 4000);
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="movies"]'); if(b)b.click(); return 'ok';})()`); await sleep(600);
  const afterNav = await videoInfo();
  log('MP18 Navigation releases preview resources', (afterNav === null) ? 'PASS' : 'FAIL', 'video=' + afterNav);
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="home"]'); if(b)b.click(); return 'ok';})()`); await sleep(1200);
  // MP16 failed preview
  M.failPart = '999';
  await hoverCard(3); await sleep(1000);
  const failedVid = await videoInfo();
  const failedPoster = await ev(`(function(){var i=document.querySelectorAll('.deck-card')[3];var im=i?i.querySelector('.deck-img img'):null;return im?getComputedStyle(im).display!=='none':false;})()`);
  log('MP16 Failed preview restores artwork', (failedVid === null && failedPoster) ? 'PASS' : 'FAIL', 'video=' + failedVid + ' poster=' + failedPoster);
  await moveAway(); M.failPart = null;
  // MP20 touch
  await ev(`(function(){var c=document.querySelector('.deck-card'); if(!c)return null; c.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'touch'})); return 'ok';})()`); await sleep(900);
  log('MP20 Touch taps remain unaffected', (await videoInfo()) === null ? 'PASS' : 'FAIL', 'no preview');
  // MP21 disable
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}'); p.motion={enabled:false,delay:600,duration:6,scene:'random'}; localStorage.setItem('plexla.prefs',JSON.stringify(p)); return 'ok';})()`);
  setCloudMotion({ enabled: false, delay: 600, duration: 6, scene: 'random' });
  await nav(PLEXLA, 3200); await sleep(700);
  await hoverCard(0); await sleep(900);
  log('MP21 Disabling prevents requests', (await videoInfo()) === null ? 'PASS' : 'FAIL', 'no preview');
  await moveAway();
  // MP19 settings persist
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}'); p.motion={enabled:true,delay:600,duration:6,scene:'random'}; localStorage.setItem('plexla.prefs',JSON.stringify(p)); return 'ok';})()`);
  setCloudMotion({ enabled: true, delay: 600, duration: 6, scene: 'random' });
  await nav(PLEXLA, 3200); await sleep(600);
  await ev(`(function(){var b=document.querySelector('#settingsBtn'); if(b)b.click(); return 'ok';})()`); await sleep(300);
  await ev(`(function(){var s=document.querySelector('#motionDuration'); s.value='4'; return 'ok';})()`);
  await ev(`(function(){var b=document.querySelector('#settingsSave'); if(b)b.click(); return 'ok';})()`); await sleep(1200);
  await nav(PLEXLA, 3200); await sleep(700);
  const durSaved = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return p.motion?p.motion.duration:null;})()`);
  const durSelect = await ev(`(function(){var b=document.querySelector('#settingsBtn'); if(b)b.click(); return document.querySelector('#motionDuration').value;})()`);
  await ev(`(function(){var b=document.querySelector('#settingsClose'); if(b)b.click(); return 'ok';})()`);
  log('MP19 Motion Preview settings persist', (durSaved === 4 && String(durSelect) === '4') ? 'PASS' : 'FAIL', 'prefs=' + durSaved + ' select=' + durSelect);
  await shot('um-motion-settings-1180x919');
  // MP22 watched-only scene
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}'); p.motion={enabled:true,delay:600,duration:6,scene:'watched'}; localStorage.setItem('plexla.prefs',JSON.stringify(p)); return 'ok';})()`);
  setCloudMotion({ enabled: true, delay: 600, duration: 4, scene: 'watched' });
  await nav(PLEXLA, 3200); await sleep(700);
  // card index 4 is Short Progress (viewOffset 3s)
  const shortIdx = await ev(`Array.from(document.querySelectorAll('.deck-card')).findIndex(function(c){return c.getAttribute('data-key')==='5006';})`);
  await hoverCard(shortIdx >= 0 ? shortIdx : 4); await sleep(1000);
  log('MP22 Watched-only respects boundaries', (await videoInfo()) === null ? 'PASS' : 'FAIL', 'no unseen-scene preview');
  await moveAway();
  // restore random
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}'); p.motion={enabled:true,delay:600,duration:6,scene:'random'}; localStorage.setItem('plexla.prefs',JSON.stringify(p)); return 'ok';})()`);
  setCloudMotion({ enabled: true, delay: 600, duration: 4, scene: 'random' });

  // ===== UA16 migration + UA17 sign-out =====
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, JSON.stringify({access_token:'u2-token',user:{id:'u2',email:'second@example.com'}}))`);
  await ev(`localStorage.setItem('plexla.prefs', JSON.stringify({pinned:['1'],arrangement:[{id:'b:nextEpisodes',kind:'builtin',key:'nextEpisodes',hidden:false},{id:'b:continue',kind:'builtin',key:'continue',hidden:false}]}))`);
  await nav(PLEXLA, 3200); await sleep(800);
  const migPinned = await pinnedTitles();
  log('UA16 Non-destructive preference migration', (migPinned.indexOf('Movies') > -1) ? 'PASS' : 'FAIL', JSON.stringify(migPinned));
  await ev(`(function(){var b=document.querySelector('#profileClose'); if(b)b.click(); return 'ok';})()`); await sleep(300);
  await pinLib('TV Shows'); await sleep(1600);
  const migCloud = DB.u2 && DB.u2.data && DB.u2.data.plexla && DB.u2.data.plexla.profiles && DB.u2.data.plexla.profiles['default'] && DB.u2.data.plexla.profiles['default'].pinned;
  log('UA16b Migrated preferences reach cloud', (migCloud && migCloud.indexOf('1') > -1 && migCloud.indexOf('2') > -1) ? 'PASS' : 'FAIL', JSON.stringify(migCloud));
  await ev(`localStorage.removeItem(${JSON.stringify(SBKEY)})`);
  await ev(`window.dispatchEvent(new StorageEvent('storage',{key:${JSON.stringify(SBKEY)}}))`);
  await sleep(900);
  const nameAfterSignout = await activeName();
  log('UA17 SEVT sign-out invalidates context', (nameAfterSignout === 'Guest') ? 'PASS' : 'FAIL', 'name=' + nameAfterSignout);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(SESSION)})`);
  await nav(PLEXLA, 3200); await sleep(800);

  // ===== responsive + touch =====
  const VPS = [[1920, 1140], [1920, 1079], [1180, 980], [1180, 919], [1366, 768], [1024, 768], [773, 601], [768, 1024], [390, 844], [844, 390], [320, 568]];
  for (const [w, h] of VPS) {
    await setV(w, h); await nav(PLEXLA, 3000); await sleep(500);
    const m = await ev(`(function(){var de=document.documentElement;var c=document.querySelector('.deck-card'), im=c?c.querySelector('.deck-img'):null;var r=im?im.getBoundingClientRect():{width:0,height:0};var pb=document.querySelector('#profileBtn');return {ov:de.scrollWidth-window.innerWidth,w:Math.round(r.width),h:Math.round(r.height),prof:pb?pb.getBoundingClientRect().width:0};})()`);
    log('RVP ' + w + 'x' + h, (m.ov <= 1 && m.prof > 0) ? 'PASS' : 'FAIL', JSON.stringify(m));
    if (w === 1180 && h === 919) await shot('um-tesla-1180x919');
    if (w === 390 && h === 844) await shot('um-mobile-390x844');
    if (w === 844 && h === 390) { await ev(`(function(){var s=Array.from(document.querySelectorAll('.section-head h2')).find(function(h){return h.textContent.indexOf('Continue Watching')>-1;});if(s)s.scrollIntoView();return 'ok';})()`); await sleep(400); await shot('um-mobile-844x390'); }
  }
  await setV(1180, 919);

  fs.writeFileSync(path.join(SHOTS, '_um_results.json'), JSON.stringify(R, null, 1));
  chrome.kill(); server.close();
  console.log('\n=== RESULTS ==='); console.log(JSON.stringify(R, null, 1));
  console.log('SUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
  console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch { } try { server.close(); } catch { } process.exit(1); });
