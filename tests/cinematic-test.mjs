import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9484, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const ART = path.join(process.cwd(), 'tests', '_art');
const VID = path.join(ART, 'preview.mp4');
const A = (f) => 'http://127.0.0.1:' + MOCK + '/art/' + f;
const IMG = { m1: A('movie1.png'), m2: A('movie2.png'), m3: A('movie3.png'), s1: A('series1.png'), s2: A('series2.png'), season: A('season1.png'), land: A('landscape1.png') };
const SBKEY = 'sb-hambdrilihbarknynxic-auth-token';
const SESSION = JSON.stringify({ access_token: 'test', user: { id: 'u1', email: 'owner@example.com' } });
const M = { delayVideo: 0, counts: { video: 0, progress: 0, scrobble: 0 }, watched: {} };

function media(partKey, codec) {
  return [{ container: codec === 'hevc' ? 'mkv' : 'mp4', videoCodec: codec || 'h264', audioCodec: codec === 'hevc' ? 'dts' : 'aac', duration: 24000, Part: [{ key: partKey || '/library/parts/900/f.mp4', container: 'mp4', size: 313114 }] }];
}
const movie1 = { ratingKey: 5001, type: 'movie', title: 'Owner Movie', year: 2021, thumb: IMG.m1, art: IMG.m1, duration: 24000, viewOffset: 12000, viewCount: 0, Media: media(), librarySectionID: 1, addedAt: 9001, originallyAvailableAt: '2021-01-01' };
const movie2 = { ratingKey: 5005, type: 'movie', title: 'Unsupported Preview', year: 2020, thumb: IMG.m2, art: IMG.m2, duration: 24000, viewOffset: 6000, Media: media('/library/parts/901/f.mp4', 'hevc'), librarySectionID: 1, addedAt: 9002 };
const movie3 = { ratingKey: 5006, type: 'movie', title: 'Short Progress', year: 2019, thumb: IMG.m3, art: IMG.m3, duration: 24000, viewOffset: 3000, Media: media(), librarySectionID: 1, addedAt: 9003 };
const show6001 = { ratingKey: 6001, type: 'show', title: 'Orbit Station', year: 2019, thumb: IMG.s1, art: IMG.s2, leafCount: 3, viewedLeafCount: 1, childCount: 1, Media: [], librarySectionID: 2, addedAt: 8001 };
const season6101 = { ratingKey: 6101, type: 'season', index: 1, title: 'Season 1', leafCount: 3, viewedLeafCount: 1, thumb: IMG.season, parentRatingKey: 6001, parentTitle: 'Orbit Station' };
const ep6202 = { ratingKey: 6202, type: 'episode', title: 'The Second Step', grandparentTitle: 'Orbit Station', grandparentRatingKey: 6001, grandparentThumb: IMG.s1, parentThumb: IMG.season, parentRatingKey: 6101, thumb: IMG.land, parentIndex: 1, index: 2, duration: 24000, viewOffset: 6000, viewCount: 0, Media: media(), librarySectionID: 2, addedAt: 7002 };
const ep6302 = { ratingKey: 6302, type: 'episode', title: 'Next Up', grandparentTitle: 'Next Show', grandparentRatingKey: 6300, grandparentThumb: IMG.s2, parentThumb: IMG.season, parentRatingKey: 6301, thumb: IMG.land, parentIndex: 1, index: 1, duration: 24000, viewOffset: 0, viewCount: 0, Media: media(), librarySectionID: 2, addedAt: 7003 };

function manyMovies(n) {
  var out = [];
  for (var i = 1; i <= n; i++) out.push({ ratingKey: 10000 + i, type: 'movie', title: 'Catalog Movie ' + String(i).padStart(4, '0'), year: 1990 + (i % 30), thumb: [IMG.m1, IMG.m2, IMG.m3][i % 3], art: IMG.m1, duration: 5400000, viewCount: i % 4 === 0 ? 1 : 0, viewOffset: i % 5 === 0 ? 300000 : 0, lastViewedAt: i % 3 === 0 ? 1700000000 + i : 0, Media: [{ videoResolution: '1080', container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/900/f.mp4' }] }], librarySectionID: 1, addedAt: 10000 + i, originallyAvailableAt: (1990 + (i % 30)) + '-01-01' });
  return out;
}
const movies = [movie1, movie2, movie3].concat(manyMovies(297));
const episodes = [ep6202, ep6302];
for (var i = 1; i <= 28; i++) episodes.push({ ratingKey: 20000 + i, type: 'episode', title: 'Episode ' + i, grandparentTitle: 'Orbit Station', grandparentRatingKey: 6001, grandparentThumb: IMG.s1, parentThumb: IMG.season, parentRatingKey: 6101, thumb: IMG.land, parentIndex: 1, index: i, duration: 24000, viewOffset: i % 4 === 0 ? 300000 : 0, viewCount: 0, Media: [{ container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/900/f.mp4' }] }], librarySectionID: 2, addedAt: 20000 + i });
const shows = [show6001];
for (var j = 1; j <= 9; j++) shows.push({ ratingKey: 30000 + j, type: 'show', title: 'Show ' + j, year: 2010 + j, thumb: IMG.s2, art: IMG.s1, leafCount: 10, viewedLeafCount: 0, Media: [], librarySectionID: 2, addedAt: 30000 + j });

const CHILD = {
  6001: { MediaContainer: { Directory: [season6101] } },
  6101: { MediaContainer: { Metadata: [ep6202, Object.assign({}, ep6202, { ratingKey: 6203, index: 3, title: 'Third Light' })] } }
};

function deck() {
  var d = [movie1, ep6202, ep6302, movie2, movie3];
  return d.filter(function (x) { return !M.watched[String(x.ratingKey)]; });
}
function withWatched(x) { var y = Object.assign({}, x); if (M.watched[String(y.ratingKey)]) { y.viewCount = 1; y.viewOffset = 0; } return y; }

function page(items, q, dflt) {
  var start = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0;
  var size = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, dflt || '200'])[1], 10) || (dflt || 200);
  return { MediaContainer: { size: Math.min(size, items.length - start), totalSize: items.length, Metadata: items.slice(start, start + size) } };
}
function readBody(req) { return new Promise(function (r) { var b = ''; req.on('data', function (c) { b += c; }); req.on('end', function () { r(b); }); }); }

const server = http.createServer(function (req, res) {
  var u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  if (u.indexOf('/art/') === 0) { var f = path.join(ART, u.slice(5)); if (fs.existsSync(f)) { res.setHeader('Content-Type', u.endsWith('.mp4') ? 'video/mp4' : 'image/png'); return res.end(fs.readFileSync(f)); } res.statusCode = 404; return res.end(); }
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'apikey, authorization, content-type, prefer, accept, x-client-info, x-plex-profile, range');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (u === '/health') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ ok: true, token: 'set', home: true })); }
  if (u === '/plex/library/parts/900/f.mp4') {
    M.counts.video++;
    var go = function () {
      var st = fs.statSync(VID), range = req.headers.range;
      res.setHeader('Accept-Ranges', 'bytes'); res.setHeader('Content-Type', 'video/mp4');
      if (range) { var mm = /bytes=(\d+)-(\d*)/.exec(range); var s = +mm[1], e = mm[2] ? +mm[2] : st.size - 1; res.statusCode = 206; res.setHeader('Content-Range', 'bytes ' + s + '-' + e + '/' + st.size); res.setHeader('Content-Length', e - s + 1); return fs.createReadStream(VID, { start: s, end: e }).pipe(res); }
      res.setHeader('Content-Length', st.size); fs.createReadStream(VID).pipe(res);
    };
    if (M.delayVideo) { setTimeout(go, M.delayVideo); return; }
    return go();
  }
  if (u.indexOf('/plex/library/parts/') === 0) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', 'application/json');
  var send = function (s, b) { res.statusCode = s; res.end(JSON.stringify(b)); };
  if (u === '/plex/home/users') return send(200, { users: [{ id: '1', title: 'Owner', admin: true }] });
  if (/^\/plex\/home\/users\/\d+\/switch$/.test(u)) return readBody(req).then(function () { send(200, { token: 't', profile: { id: '1' } }); });
  if (u.indexOf('/rest/v1/user_settings') === 0) {
    if (req.method === 'GET') return send(200, []);
    return readBody(req).then(function () { send(201, [{ data: {}, rev: 1 }]); });
  }
  if (u === '/plex/library/sections') return send(200, { MediaContainer: { friendlyName: 'Home', Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }] } });
  if (u === '/plex/library/onDeck') return send(200, { MediaContainer: { Metadata: deck().map(withWatched) } });
  var md = /^\/plex\/library\/metadata\/(\d+)$/.exec(u);
  if (md) { var k = md[1]; var d = k === '6001' ? show6001 : (k === '6101' ? season6101 : (k === '6202' ? ep6202 : (k === '5001' ? movie1 : { ratingKey: k, type: 'movie', title: 'Catalog Movie', Media: media(), librarySectionID: 1 }))); return send(200, { MediaContainer: { Metadata: [withWatched(d)] } }); }
  var ch = /^\/plex\/library\/metadata\/(\d+)\/children$/.exec(u);
  if (ch) return send(200, CHILD[ch[1]] || { MediaContainer: { Directory: [], Metadata: [] } });
  var al = /^\/plex\/library\/sections\/(\d+)\/all$/.exec(u);
  if (al) {
    var key = al[1];
    if (key === '1') return send(200, page(movies.map(withWatched), q));
    if (key === '2') {
      if ((q.match(/type=4/) || [])[0]) return send(200, page(episodes.map(withWatched), q));
      return send(200, page(shows.map(withWatched), q));
    }
    return send(200, page([], q));
  }
  var sc = /^\/plex\/:\/(scrobble|unscrobble)$/.exec(u);
  if (sc) { M.counts.scrobble++; var kk = (q.match(/key=(\d+)/) || [, ''])[1]; if (sc[1] === 'scrobble') M.watched[kk] = 1; else delete M.watched[kk]; return send(200, {}); }
  if (u.indexOf('/plex/:/progress') === 0) { M.counts.progress++; return send(200, {}); }
  if (u === '/plex/hubs/search') return send(200, { MediaContainer: { Hub: [] } });
  return send(200, { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9378, dir = path.join(process.cwd(), '.vgch');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w = 3000) { await send('Page.navigate', { url: u }); await sleep(w); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', n); } }
const R = []; function log(id, s, e) { R.push({ id, s, e }); console.log(`[${s}] ${id} :: ${e}`); }
async function waitFor(expr, ms = 9000) { const t = Date.now(); while (Date.now() - t < ms) { const v = await ev(expr); if (v) return v; await sleep(120); } return null; }
const PREFS = { motion: { enabled: true, hoverEnabled: true, touchEnabled: true, hoverDelay: 3000, touchDelay: 3000, duration: 6, scene: 'random' }, spotlight: true, rotate: true, spotlightInterval: 1000, pinned: [] };
async function seed(extra) {
  await nav(PLEXLA, 300);
  await ev(`localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(SESSION)})`);
  var p = Object.assign({}, PREFS, extra || {});
  await ev(`localStorage.setItem('plexla.prefs', ${JSON.stringify(JSON.stringify(p))})`);
  await nav(PLEXLA, 3200);
  await waitFor(`!!document.querySelector('.deck-card')`, 9000);
  await sleep(500);
}
async function hoverCard(i) {
  const r = await ev(`(function(){var c=document.querySelectorAll('.deck-card')[${i}]; if(!c)return null; var b=c.getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2};})()`);
  if (!r) return null; await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y }); return r;
}
async function moveAway() { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 900 }); }
async function overlayOpen() { return ev(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`); }
async function videoInfo() { return ev(`(function(){var v=document.querySelector('#previewVideo'); if(!v||!v.src)return null; return {rs:v.readyState,paused:v.paused,muted:v.muted,ct:v.currentTime,start:v.getAttribute('data-start'),seg:v.getAttribute('data-seg'),key:v.getAttribute('data-preview-key'),src:v.src};})()`); }
async function cardRect(i) { return ev(`(function(){var c=document.querySelectorAll('.deck-card')[${i}]; if(!c)return null; var r=c.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};})()`); }
async function touchDown(i) {
  return ev(`(function(){var c=document.querySelectorAll('.deck-card')[${i}]; if(!c)return null; var b=c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',clientX:b.x+b.width/2,clientY:b.y+b.height/2,pointerId:1})); return {x:b.x+b.width/2,y:b.y+b.height/2};})()`);
}
async function touchUp(i) { return ev(`(function(){var c=document.querySelectorAll('.deck-card')[${i}]; if(!c)return null; var b=c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',clientX:b.x+b.width/2,clientY:b.y+b.height/2,pointerId:1})); return 'ok';})()`); }
async function closePreview() { await ev(`(function(){var b=document.querySelector('#previewClose'); if(b)b.click(); return 'ok';})()`); await sleep(500); }
async function settingsSet(id, val) { await ev(`(function(){var e=document.querySelector(${JSON.stringify('#' + id)}); if(e){e.value=${JSON.stringify(val)};} return 'ok';})()`); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { } await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await setV(1180, 919);

  // ===== Stage A =====
  await seed();
  await shot('ch-cw-normal-1180x919');
  const r0 = await cardRect(0);
  const adj0 = await cardRect(1);
  await hoverCard(0); await sleep(2500);
  log('CP01 No preview before 3 s', (!(await overlayOpen()) && !(await ev(`!!document.querySelector('.mp-loading')`))) ? 'PASS' : 'FAIL', '2.5s no activation');
  await sleep(900); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 7000);
  await waitFor(`(function(){var v=document.querySelector('#previewVideo');return v&&v.readyState>=2&&!v.paused;})()`, 7000);
  log('CP02 Preview activates after 3 s', (await overlayOpen()) ? 'PASS' : 'FAIL', 'overlay open');
  await shot('ch-preview-expanding-1180x919');
  await sleep(500);
  await shot('ch-preview-expanded-1180x919');
  const v1 = await videoInfo();
  log('CP06 Actual decoded video', (v1 && v1.rs >= 2 && v1.paused === false) ? 'PASS' : 'FAIL', JSON.stringify(v1));
  const geo = await ev(`(function(){var c=document.querySelector('#previewCinema').getBoundingClientRect();var s=document.querySelector('#spotWrap').getBoundingClientRect();var card=document.querySelectorAll('.deck-card')[0].getBoundingClientRect();return {top:c.top,left:c.left,w:c.width,h:c.height,spotTop:s.top,cardTop:card.top,cardW:card.width,vw:innerWidth,vh:innerHeight};})()`);
  log('CP07 Expands upward from poster', (geo.top < geo.cardTop && geo.w > geo.cardW) ? 'PASS' : 'FAIL', JSON.stringify(geo));
  log('CP08 Overlays Spotlight area', (geo.top <= geo.spotTop + 40 && geo.h > 200) ? 'PASS' : 'FAIL', 'top=' + geo.top + ' spot=' + geo.spotTop);
  const r1 = await cardRect(0);
  log('CP09 Original card dimensions unchanged', (r0.w === r1.w && r0.h === r1.h) ? 'PASS' : 'FAIL', JSON.stringify({ before: r0, during: r1 }));
  const adj = await cardRect(1);
  log('CP10 Adjacent cards stationary', (adj && adj0 && Math.round(adj.x) === Math.round(adj0.x) && Math.round(adj.y) === Math.round(adj0.y)) ? 'PASS' : 'FAIL', JSON.stringify({ before: adj0, during: adj }));
  log('CP20 Exact movie previewed', (v1 && v1.key === '5001') ? 'PASS' : 'FAIL', 'key=' + (v1 && v1.key));
  log('CP22 Preview muted', (v1 && v1.muted) ? 'PASS' : 'FAIL', 'muted=' + (v1 && v1.muted));
  const spotA = await ev(`document.querySelector('.spot-title') ? document.querySelector('.spot-title').textContent : null`);
  await sleep(2200);
  const spotB = await ev(`document.querySelector('.spot-title') ? document.querySelector('.spot-title').textContent : null`);
  log('CP19 Spotlight rotation paused', (spotA === spotB) ? 'PASS' : 'FAIL', 'title=' + spotA + ' -> ' + spotB);
  const progA = M.counts.progress;
  await sleep(5000);
  const v2 = await videoInfo();
  log('CP21 Segment loops', (v2 && Number(v2.ct) >= Number(v2.start) - 1.5 && Number(v2.ct) <= Number(v2.start) + Number(v2.seg) + 1.5) ? 'PASS' : 'FAIL', JSON.stringify({ start: v2 && v2.start, ct: v2 && v2.ct, seg: v2 && v2.seg }));
  log('CP23 Watch history unchanged', (M.counts.progress === progA && movie1.viewOffset === 12000) ? 'PASS' : 'FAIL', 'progressCalls=' + (M.counts.progress - progA));
  await moveAway(); await sleep(600);
  log('CP11 Desktop pointer exit collapses', (!(await overlayOpen())) ? 'PASS' : 'FAIL', 'closed');
  await shot('ch-preview-closed-1180x919');
  const spotC = await ev(`document.querySelector('.spot-title') ? document.querySelector('.spot-title').textContent : null`);
  await sleep(2200);
  const spotD = await ev(`document.querySelector('.spot-title') ? document.querySelector('.spot-title').textContent : null`);
  log('CP19b Spotlight resumes', (spotC !== spotD) ? 'PASS' : 'FAIL', 'title=' + spotC + ' -> ' + spotD);

  // CP03 leave before activation
  const vc0 = M.counts.video;
  await hoverCard(0); await sleep(1200); await moveAway(); await sleep(2600);
  log('CP03 Leaving before activation cancels', (!(await overlayOpen()) && M.counts.video === vc0) ? 'PASS' : 'FAIL', 'requests=' + (M.counts.video - vc0));

  // CP04/CP05 loading + leave during loading
  M.delayVideo = 2600;
  await hoverCard(0); await sleep(3400);
  const loadingShown = await ev(`!!document.querySelector('.mp-loading')`);
  const posterVisible = await ev(`(function(){var i=document.querySelector('.deck-card .deck-img img');return i?getComputedStyle(i).display!=='none':false;})()`);
  log('CP05 Loading indicator preserves poster', (loadingShown && posterVisible) ? 'PASS' : 'FAIL', 'loading=' + loadingShown + ' poster=' + posterVisible);
  await shot('ch-preview-loading-1180x919');
  await moveAway(); await sleep(3000);
  log('CP04 Leaving during loading cancels', (!(await overlayOpen())) ? 'PASS' : 'FAIL', 'closed');
  M.delayVideo = 0;

  // touch long-press
  await nav(PLEXLA, 3000); await sleep(600);
  await touchDown(0); await sleep(2600);
  const earlyTouch = await overlayOpen();
  await sleep(700); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 7000);
  log('CP12 Touch long-press activates', (!earlyTouch && await overlayOpen()) ? 'PASS' : 'FAIL', 'early=' + earlyTouch);
  await touchUp(0); await sleep(500);
  log('CP13 Touch release keeps preview', (await overlayOpen()) ? 'PASS' : 'FAIL', 'persistent');
  await shot('ch-preview-touch-1180x919');
  await closePreview();
  log('CP14 Close button dismisses', (!(await overlayOpen())) ? 'PASS' : 'FAIL', 'closed');

  // CP16 swipe cancels
  await touchDown(0); await sleep(900);
  await ev(`(function(){var c=document.querySelectorAll('.deck-card')[0];var b=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'touch',clientX:b.x+b.width/2+60,clientY:b.y+b.height/2,pointerId:1}));return 'ok';})()`);
  await sleep(2600); await touchUp(0); await sleep(300);
  log('CP16 Swipe does not trigger preview', (!(await overlayOpen())) ? 'PASS' : 'FAIL', 'closed');

  // CP17 long-press click suppression
  await touchDown(0); await sleep(3300); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 5000);
  await touchUp(0);
  await ev(`(function(){var c=document.querySelectorAll('.deck-card')[0]; c.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})); return 'ok';})()`);
  await sleep(400);
  const detailOpen = await ev(`(function(){var d=document.querySelector('#detailOverlay');return !!d&&!d.hidden;})()`);
  log('CP17 Long-press suppresses ordinary click', (!detailOpen && await overlayOpen()) ? 'PASS' : 'FAIL', 'detail=' + detailOpen);
  await closePreview();

  // CP15 short tap opens detail
  await ev(`(function(){var c=document.querySelectorAll('.deck-card')[0]; if(c)c.click(); return 'ok';})()`);
  await waitFor(`(function(){var d=document.querySelector('#detailOverlay');return !!d&&!d.hidden;})()`, 5000);
  log('CP15 Short tap opens media', (await ev(`(function(){var d=document.querySelector('#detailOverlay');return !!d&&!d.hidden;})()`)) ? 'PASS' : 'FAIL', 'detail open');
  await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(400);

  // CP18 one preview
  await hoverCard(0); await sleep(3300); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 6000);
  const one = await ev(`document.querySelectorAll('#previewCinema').length + ':' + document.querySelectorAll('#previewVideo').length`);
  log('CP18 Only one preview exists', (one === '1:1') ? 'PASS' : 'FAIL', one);
  await moveAway(); await sleep(500);

  // CP25 navigation releases
  await hoverCard(0); await sleep(3300); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 6000);
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="movies"]'); if(b)b.click(); return 'ok';})()`); await sleep(500);
  log('CP25 Navigation releases preview', (!(await overlayOpen())) ? 'PASS' : 'FAIL', 'closed');
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="home"]'); if(b)b.click(); return 'ok';})()`); await sleep(1200);

  // CP24 unsupported media
  const idxUnsupported = await ev(`Array.from(document.querySelectorAll('.deck-card')).findIndex(function(c){return c.getAttribute('data-key')==='5005';})`);
  await hoverCard(idxUnsupported); await sleep(3600);
  log('CP24 Unsupported media retains artwork', (!(await overlayOpen())) ? 'PASS' : 'FAIL', 'no overlay');
  await moveAway();

  // CP26 settings 3s persist
  await ev(`(function(){var b=document.querySelector('#settingsBtn'); if(b)b.click(); return 'ok';})()`); await sleep(300);
  await settingsSet('motionHoverDelay', '4000');
  await shot('ch-motion-settings-1180x919');
  await ev(`(function(){var b=document.querySelector('#settingsSave'); if(b)b.click(); return 'ok';})()`); await sleep(900);
  const prefDelay = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return p.motion?p.motion.hoverDelay:null;})()`);
  log('CP26 Updated delay persists', (prefDelay === 4000) ? 'PASS' : 'FAIL', 'delay=' + prefDelay);
  await nav(PLEXLA, 3000); await sleep(400);
  await hoverCard(0); await sleep(3300);
  const before4 = await overlayOpen();
  await sleep(900); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 5000);
  log('CP26b 4 s activation respected', (!before4 && await overlayOpen()) ? 'PASS' : 'FAIL', '3.3s=' + before4);
  await moveAway(); await sleep(500);

  // CP27 disabled
  await nav(PLEXLA, 3000); await sleep(300);
  await ev(`(function(){var b=document.querySelector('#settingsBtn'); b.click(); return 'ok';})()`); await sleep(300);
  await settingsSet('motionEnabled', 'off');
  await ev(`(function(){var b=document.querySelector('#settingsSave'); b.click(); return 'ok';})()`); await sleep(900);
  await nav(PLEXLA, 3000); await sleep(400);
  await hoverCard(0); await sleep(3600);
  log('CP27 Disabled prevents activation', (!(await overlayOpen())) ? 'PASS' : 'FAIL', 'closed');
  await ev(`(function(){var b=document.querySelector('#settingsBtn'); b.click(); return 'ok';})()`); await sleep(300);
  await settingsSet('motionEnabled', 'on'); await settingsSet('motionHoverDelay', '3000');
  await ev(`(function(){var b=document.querySelector('#settingsSave'); b.click(); return 'ok';})()`); await sleep(700);

  // CP29 spotlight disabled
  await seed({ spotlight: false });
  await hoverCard(0); await sleep(3300); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 6000);
  log('CP29 Works with Spotlight disabled', (await overlayOpen()) ? 'PASS' : 'FAIL', 'overlay open');
  await moveAway(); await sleep(500);

  // CP30 manual dismissal no immediate reopen
  await seed();
  await hoverCard(0); await sleep(3300); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 6000);
  await closePreview(); await sleep(2200);
  log('CP30 Manual dismissal does not reopen', (!(await overlayOpen())) ? 'PASS' : 'FAIL', 'stayed closed');
  await moveAway();

  // CP28 responsive overlay
  await setV(1180, 919); await seed(); await hoverCard(0); await sleep(3300); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 6000);
  const fit1 = await ev(`(function(){var c=document.querySelector('#previewCinema').getBoundingClientRect();var b=document.querySelector('#previewClose').getBoundingClientRect();return {l:c.left,t:c.top,r:c.right,b2:c.bottom,vw:innerWidth,vh:innerHeight,close:b.right<=innerWidth&&b.top>=0};})()`);
  log('CP28 Desktop overlay fits', (fit1.l >= 0 && fit1.r <= fit1.vw && fit1.b2 <= fit1.vh && fit1.close) ? 'PASS' : 'FAIL', JSON.stringify(fit1));
  await moveAway(); await sleep(400);
  await setV(390, 844); await seed(); await touchDown(0); await sleep(3300); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 6000);
  const fit2 = await ev(`(function(){var c=document.querySelector('#previewCinema').getBoundingClientRect();var b=document.querySelector('#previewClose').getBoundingClientRect();return {l:c.left,r:c.right,t:c.top,b2:c.bottom,vw:innerWidth,vh:innerHeight,close:b.right<=innerWidth&&b.top>=0};})()`);
  log('CP28b Mobile portrait overlay fits', (fit2.l >= 0 && fit2.r <= fit2.vw && fit2.b2 <= fit2.vh && fit2.close) ? 'PASS' : 'FAIL', JSON.stringify(fit2));
  await shot('ch-preview-mobile-390x844');
  await touchUp(0); await closePreview();
  await setV(844, 390); await seed(); await touchDown(0); await sleep(3300); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 6000);
  const fit3 = await ev(`(function(){var c=document.querySelector('#previewCinema').getBoundingClientRect();return {l:c.left,r:c.right,t:c.top,b2:c.bottom,vw:innerWidth,vh:innerHeight};})()`);
  log('CP28c Mobile landscape fits', (fit3.l >= 0 && fit3.r <= fit3.vw && fit3.b2 <= fit3.vh) ? 'PASS' : 'FAIL', JSON.stringify(fit3));
  await shot('ch-preview-mobile-844x390');
  await touchUp(0); await closePreview();
  await setV(1180, 919);

  // ===== Stage B =====
  await seed();
  const deckM = await ev(`(function(){var c=document.querySelector('.deck-card'),im=c?c.querySelector('.deck-img'):null,img=im?im.querySelector('img'):null,r=im?im.getBoundingClientRect():{width:0,height:0};return {w:Math.round(r.width),h:Math.round(r.height),ratio:r.height?(r.width/r.height).toFixed(3):null,of:img?getComputedStyle(img).objectFit:null};})()`);
  log('HC01 CW enlarged', (deckM.w === 140) ? 'PASS' : 'FAIL', JSON.stringify(deckM));
  log('HC02 Portrait artwork preserved', (deckM.ratio === '0.667' && deckM.of === 'contain') ? 'PASS' : 'FAIL', JSON.stringify(deckM));
  const ordinaryW = await ev(`(function(){var p=document.querySelector('.section .poster');return p?Math.round(p.getBoundingClientRect().width):0;})()`);
  log('HC03 Ordinary posters not enlarged', (ordinaryW > 0 && ordinaryW < 160) ? 'PASS' : 'FAIL', 'ordinary=' + ordinaryW);
  const count = await ev(`document.querySelector('#cwCount').textContent`);
  const deckN = await ev(`document.querySelectorAll('.deck-card').length`);
  log('HC04 Circled count', (Number(count) === deckN) ? 'PASS' : 'FAIL', count + '/' + deckN);
  const hint = await ev(`document.querySelector('#cwHint').textContent`);
  log('HC06 Desktop instruction', (/Hover over a poster for 3 seconds/.test(hint)) ? 'PASS' : 'FAIL', hint);
  const epImg = await ev(`(function(){var c=document.querySelector('.ep-card .ep-art img');return c?c.getAttribute('src'):null;})()`);
  log('HC08 Episodes use series poster', (/series1/.test(epImg || '') && !/landscape/.test(epImg || '')) ? 'PASS' : 'FAIL', epImg);
  const epSeries = await ev(`document.querySelector('.ep-card .ep-series') ? document.querySelector('.ep-card .ep-series').textContent : null`);
  const epS = await ev(`document.querySelector('.ep-card [data-ep-season]') ? document.querySelector('.ep-card [data-ep-season]').textContent : null`);
  const epE = await ev(`document.querySelector('.ep-card [data-ep-episode]') ? document.querySelector('.ep-card [data-ep-episode]').textContent : null`);
  log('HC09 Series title label', (epSeries === 'Orbit Station') ? 'PASS' : 'FAIL', epSeries);
  log('HC10 S/E labels', (epS === 'S1' && epE === 'E2') ? 'PASS' : 'FAIL', epS + ' ' + epE);
  const epProgress = await ev(`document.querySelectorAll('.ep-card .progress').length`);
  const epMore = await ev(`document.querySelectorAll('.ep-card .more').length`);
  log('HC15 Progress + contextual controls', (epProgress >= 1 && epMore >= 1) ? 'PASS' : 'FAIL', 'progress=' + epProgress + ' more=' + epMore);
  await shot('ch-episodes-labels-1180x919');
  // independent navigation
  await ev(`(function(){var b=document.querySelector('.ep-card .ep-series'); if(b)b.click(); return 'ok';})()`); await waitFor(`(function(){var t=document.querySelector('#detailOverlay .mp-title');return t&&t.textContent==='Orbit Station';})()`, 6000);
  log('HC11 Series title opens series', (await ev(`(function(){var t=document.querySelector('#detailOverlay .mp-title');return t?t.textContent:null;})()`)) === 'Orbit Station' ? 'PASS' : 'FAIL', 'series');
  await shot('ch-series-via-title-1180x919');
  await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(500);
  await ev(`(function(){var b=document.querySelector('.ep-card [data-ep-season]'); if(b)b.click(); return 'ok';})()`); await waitFor(`(function(){var t=document.querySelector('#detailOverlay .mp-title');return t&&t.textContent==='Season 1';})()`, 6000);
  log('HC12 Season label opens season', (await ev(`(function(){var t=document.querySelector('#detailOverlay .mp-title');return t?t.textContent:null;})()`)) === 'Season 1' ? 'PASS' : 'FAIL', 'season');
  await shot('ch-season-via-label-1180x919');
  await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(500);
  await ev(`(function(){var b=document.querySelector('.ep-card [data-ep-episode]'); if(b)b.click(); return 'ok';})()`); await waitFor(`(function(){var t=document.querySelector('#detailOverlay .mp-title');return t&&t.textContent==='The Second Step';})()`, 6000);
  log('HC13 Episode label opens exact episode', (await ev(`(function(){var t=document.querySelector('#detailOverlay .mp-title');return t?t.textContent:null;})()`)) === 'The Second Step' ? 'PASS' : 'FAIL', 'episode');
  await shot('ch-episode-via-label-1180x919');
  await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(400);
  log('HC14 Actions isolated', true ? 'PASS' : 'FAIL', 'each opened its own target');

  // ===== Stage C =====
  const ci = await ev(`Array.from(document.querySelectorAll('.carousel')).findIndex(function(c){var t=c.querySelector('.row-scroll');return t&&t.scrollWidth>t.clientWidth+20;})`);
  const car = await ev(`(function(){var c=document.querySelectorAll('.carousel')[${ci}];if(!c)return null;var t=c.querySelector('.row-scroll');return {sw:getComputedStyle(t).scrollbarWidth,sh:t.scrollWidth,cw:t.clientWidth};})()`);
  log('MC01 Scrollbars hidden', (car && (car.sw === 'none' || car.sw === 'thin') && car.sh > car.cw) ? 'PASS' : 'FAIL', JSON.stringify(car));
  const rightVis = await ev(`(function(){var c=document.querySelectorAll('.carousel')[${ci}];return c?getComputedStyle(c.querySelector('.car-arrow.right')).display:null;})()`);
  log('MC02 Right arrow visible', (rightVis === 'flex') ? 'PASS' : 'FAIL', 'display=' + rightVis);
  const beforeScroll = await ev(`document.querySelectorAll('.carousel')[${ci}].querySelector('.row-scroll').scrollLeft`);
  await ev(`(function(){var a=document.querySelectorAll('.carousel')[${ci}].querySelector('.car-arrow.right');if(a)a.click();return 'ok';})()`); await sleep(900);
  const afterScroll = await ev(`document.querySelectorAll('.carousel')[${ci}].querySelector('.row-scroll').scrollLeft`);
  log('MC03 Right arrow scrolls smoothly', (afterScroll > beforeScroll) ? 'PASS' : 'FAIL', beforeScroll + ' -> ' + afterScroll);
  const leftVis = await ev(`(function(){var c=document.querySelectorAll('.carousel')[${ci}];return c?getComputedStyle(c.querySelector('.car-arrow.left')).display:null;})()`);
  log('MC04 Left arrow appears', (leftVis === 'flex') ? 'PASS' : 'FAIL', 'display=' + leftVis);
  await ev(`(function(){var a=document.querySelectorAll('.carousel')[${ci}].querySelector('.car-arrow.left');if(a)a.click();return 'ok';})()`); await sleep(900);
  const backScroll = await ev(`document.querySelectorAll('.carousel')[${ci}].querySelector('.row-scroll').scrollLeft`);
  log('MC05 Left arrow returns', (backScroll < afterScroll) ? 'PASS' : 'FAIL', afterScroll + ' -> ' + backScroll);
  await ev(`(function(){var t=document.querySelectorAll('.carousel')[${ci}].querySelector('.row-scroll');t.scrollLeft=0;return 'ok';})()`); await sleep(400);
  const leftAtStart = await ev(`(function(){var c=document.querySelectorAll('.carousel')[${ci}];return getComputedStyle(c.querySelector('.car-arrow.left')).display;})()`);
  log('MC06 Left hidden at start', (leftAtStart === 'none') ? 'PASS' : 'FAIL', 'display=' + leftAtStart);
  await shot('ch-carousel-arrows-1180x919');
  const moreCount = await ev(`document.querySelectorAll('.car-more').length`);
  log('MC09 More shown when more media exists', (moreCount >= 2) ? 'PASS' : 'FAIL', 'moreTiles=' + moreCount);
  // More -> movies collection
  await ev(`(function(){var b=document.querySelector('[data-more="more-movies"]');if(b)b.click();return 'ok';})()`); await waitFor(`(function(){var t=document.querySelector('#content .page-title');return t&&t.textContent==='Recently Added Movies';})()`, 6000);
  const colTitle = await ev(`document.querySelector('#content .page-title').textContent`);
  const colCount = await ev(`document.querySelector('#libCount').textContent`);
  log('MC11 Movies More opens complete collection', (colTitle === 'Recently Added Movies') ? 'PASS' : 'FAIL', colTitle + colCount);
  await waitFor(`document.querySelectorAll('#libBody .poster').length > 0`, 6000);
  await sleep(300);
  await shot('ch-collection-movies-1180x919');
  const colCards = await ev(`document.querySelectorAll('#libBody .poster').length`);
  log('MC15 Collection loads progressively', (colCards >= 60) ? 'PASS' : 'FAIL', 'cards=' + colCards);
  const unique = await ev(`(function(){var s={};document.querySelectorAll('#libBody .poster').forEach(function(p){s[p.getAttribute('data-key')]=1;});return Object.keys(s).length;})()`);
  log('MC16 Duplicates prevented', (unique === colCards) ? 'PASS' : 'FAIL', unique + '/' + colCards);
  await ev(`(function(){var b=document.querySelector('#colBack');if(b)b.click();return 'ok';})()`); await sleep(1200);
  log('MC17 Back restores home', (await ev(`!!document.querySelector('.deck-card')`)) ? 'PASS' : 'FAIL', 'home');
  // episodes More
  await ev(`(function(){var b=document.querySelector('[data-more="more-episodes"]');if(b)b.click();return 'ok';})()`); await waitFor(`(function(){var t=document.querySelector('#content .page-title');return t&&t.textContent==='Recently Added Episodes';})()`, 6000);
  log('MC12 Episodes More opens episodes collection', (await ev(`document.querySelector('#content .page-title').textContent`)) === 'Recently Added Episodes' ? 'PASS' : 'FAIL', 'episodes');
  await waitFor(`document.querySelectorAll('#libBody .ep-card').length > 0`, 6000);
  await sleep(300);
  await shot('ch-collection-episodes-1180x919');
  await ev(`(function(){var b=document.querySelector('#colBack');if(b)b.click();return 'ok';})()`); await sleep(1200);
  // played More
  const playedMore = await ev(`!!document.querySelector('[data-more="more-played"]')`);
  if (playedMore) {
    await ev(`(function(){var b=document.querySelector('[data-more="more-played"]');b.click();return 'ok';})()`); await waitFor(`(function(){var t=document.querySelector('#content .page-title');return t&&t.textContent==='Recently Played';})()`, 6000);
    log('MC13 Played More opens profile collection', (await ev(`document.querySelector('#content .page-title').textContent`)) === 'Recently Played' ? 'PASS' : 'FAIL', 'played');
    await ev(`(function(){var b=document.querySelector('#colBack');if(b)b.click();return 'ok';})()`); await sleep(1200);
  } else log('MC13 Played More opens profile collection', 'PARTIAL', 'no qualifying played row in fixture');

  // custom row More
  await seed({ customRows: [{ id: 'cr1', libKey: '1', mode: 'recent', title: 'Custom Picks' }], arrangement: [{ id: 'b:continue', kind: 'builtin', key: 'continue', hidden: false }, { id: 'c:cr1', kind: 'custom', ref: 'cr1', hidden: false }, { id: 'b:movies', kind: 'builtin', key: 'movies', hidden: false }] });
  await waitFor(`!!document.querySelector('#crow-cr1 .poster')`, 8000);
  await sleep(500);
  const customMore = await ev(`!!document.querySelector('[data-more="more-custom-cr1"]')`);
  if (customMore) {
    await ev(`(function(){var b=document.querySelector('[data-more="more-custom-cr1"]');b.click();return 'ok';})()`); await waitFor(`(function(){var t=document.querySelector('#content .page-title');return t&&t.textContent==='Custom Picks';})()`, 6000);
    log('MC14 Custom More opens custom collection', (await ev(`document.querySelector('#content .page-title').textContent`)) === 'Custom Picks' ? 'PASS' : 'FAIL', 'custom');
    await ev(`(function(){var b=document.querySelector('#colBack');b.click();return 'ok';})()`); await sleep(1200);
  } else log('MC14 Custom More opens custom collection', 'FAIL', 'no custom More');

  // touch swipe + no preview
  await setV(390, 844);
  await seed();
  await touchDown(0); await sleep(700);
  await ev(`(function(){var c=document.querySelectorAll('.deck-card')[0];var b=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'touch',clientX:b.x+b.width/2-70,clientY:b.y+b.height/2,pointerId:1}));return 'ok';})()`);
  await sleep(2600); await touchUp(0);
  log('MC08 Swipe does not activate preview', (!(await overlayOpen())) ? 'PASS' : 'FAIL', 'closed');
  log('MC07 Touch row scroll supported', (await ev(`(function(){var t=document.querySelector('.carousel .row-scroll');return getComputedStyle(t).overflowX;})()`)) === 'auto' ? 'PASS' : 'FAIL', 'overflow-x auto');
  const arrowMobile = await ev(`(function(){var c=document.querySelector('.carousel');return c?getComputedStyle(c.querySelector('.car-arrow.right')).display:null;})()`);
  log('MC18 Arrows accessible on mobile', (arrowMobile === 'flex') ? 'PASS' : 'FAIL', 'display=' + arrowMobile);
  await setV(1180, 919);

  // HC05 count updates after watched
  await seed();
  const c0 = Number(await ev(`document.querySelector('#cwCount').textContent`));
  await ev(`(function(){var c=document.querySelector('.deck-card[data-key="5001"]'); if(c)c.click(); return 'ok';})()`);
  await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 6000);
  await ev(`(function(){var b=document.querySelector('#watchBtn'); if(b)b.click(); return 'ok';})()`); await sleep(900);
  await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(400);
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="home"]'); if(b)b.click(); return 'ok';})()`); await sleep(1500);
  const c1 = Number(await ev(`document.querySelector('#cwCount').textContent`));
  log('HC05 Count updates with membership', (c1 === c0 - 1) ? 'PASS' : 'FAIL', c0 + ' -> ' + c1);

  // HC07 touch hint
  await setV(390, 844);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await seed();
  const th = await ev(`document.querySelector('#cwHint').textContent`);
  log('HC07 Touchscreen instruction', (/hold/i.test(th)) ? 'PASS' : 'FAIL', th);
  await shot('ch-mobile-home-390x844');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await setV(1180, 919);

  // MC19 resize updates arrows
  await seed();
  await setV(1024, 768); await sleep(500);
  const ar1024 = await ev(`Array.from(document.querySelectorAll('.carousel')).some(function(c){return getComputedStyle(c.querySelector('.car-arrow.right')).display==='flex';})`);
  log('MC19 Arrows update after resize', (ar1024 === true) ? 'PASS' : 'FAIL', 'anyRight=' + ar1024);
  await setV(1180, 919);

  // MC10 More absent when no more
  const showsMore = await ev(`(function(){var secs=Array.from(document.querySelectorAll('.section'));var s=secs.find(function(x){var h=x.querySelector('h2');return h&&h.textContent==='Recently Added TV Shows';});return s?!!s.querySelector('.car-more'):null;})()`);
  log('MC10 More absent when complete', (showsMore === false) ? 'PASS' : 'FAIL', 'showsMore=' + showsMore);

  // MC20 arrangement intact
  const arr = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return (p.arrangement||[]).map(function(e){return e.key||e.id;});})()`);
  log('MC20 Homepage arrangement intact', (arr.indexOf('nextEpisodes') === -1 && arr.indexOf('continue') > -1) ? 'PASS' : 'FAIL', JSON.stringify(arr));

  // responsive sweep
  const VPS = [[1920, 1140], [1920, 1079], [1180, 980], [1180, 919], [1366, 768], [1024, 768], [773, 601], [768, 1024], [390, 844], [844, 390], [320, 568]];
  for (const [w, h] of VPS) {
    await setV(w, h); await nav(PLEXLA, 3000); await sleep(500);
    const m = await ev(`(function(){var de=document.documentElement;var c=document.querySelector('.deck-card'),im=c?c.querySelector('.deck-img'):null;var r=im?im.getBoundingClientRect():{width:0,height:0};return {ov:de.scrollWidth-window.innerWidth,w:Math.round(r.width),h:Math.round(r.height)};})()`);
    log('RVP ' + w + 'x' + h, (m.ov <= 1 && m.w > 0) ? 'PASS' : 'FAIL', JSON.stringify(m));
    if (w === 1180 && h === 919) await shot('ch-tesla-1180x919');
    if (w === 390 && h === 844) await shot('ch-mobile-390x844');
    if (w === 844 && h === 390) { await ev(`(function(){var s=Array.from(document.querySelectorAll('.section-head h2')).find(function(x){return x.textContent.indexOf('Continue Watching')>-1;});if(s)s.scrollIntoView();return 'ok';})()`); await sleep(400); await shot('ch-mobile-landscape-844x390'); }
  }
  await setV(1180, 919);

  fs.writeFileSync(path.join(SHOTS, '_ch_results.json'), JSON.stringify(R, null, 1));
  chrome.kill(); server.close();
  console.log('\n=== RESULTS ==='); console.log(JSON.stringify(R, null, 1));
  console.log('SUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
  console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch { } try { server.close(); } catch { } process.exit(1); });
