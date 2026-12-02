import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9485, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const ART = path.join(process.cwd(), 'tests', '_art');
const A = (f) => 'http://127.0.0.1:' + MOCK + '/art/' + f;
const IMG = { m1: A('movie1.png'), m2: A('movie2.png'), s1: A('series1.png'), season: A('season1.png'), land: A('landscape1.png') };
const SBKEY = 'sb-hambdrilihbarknynxic-auth-token';
const SESSION = JSON.stringify({ access_token: 't', user: { id: 'u1', email: 'owner@example.com' } });
const M = { failScrobble: false, watched: {} };
const media = [{ container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', duration: 24000, Part: [{ key: '/library/parts/900/f.mp4' }] }];
const D = {
  5001: { ratingKey: 5001, type: 'movie', title: 'Right Click Movie', year: 2021, thumb: IMG.m1, art: IMG.m1, duration: 24000, viewOffset: 12000, viewCount: 0, Media: media, Role: [{ tag: 'Actor One', role: 'Lead' }], Director: [{ tag: 'Dana Director' }], Genre: [{ tag: 'Drama' }], librarySectionID: 1 },
  5002: { ratingKey: 5002, type: 'movie', title: 'Tick Movie', year: 2020, thumb: IMG.m2, art: IMG.m2, duration: 24000, viewOffset: 0, viewCount: 0, Media: media, Role: [{ tag: 'Actor Two', role: 'Lead' }], Director: [{ tag: 'Dana Director' }], Genre: [{ tag: 'Comedy' }], librarySectionID: 1 },
  6001: { ratingKey: 6001, type: 'show', title: 'Orbit Station', year: 2019, thumb: IMG.s1, art: IMG.s1, leafCount: 2, viewedLeafCount: 0, childCount: 1, Media: [], Role: [{ tag: 'Actor One', role: 'Captain' }], Director: [{ tag: 'Dana Director' }], librarySectionID: 2 },
  6101: { ratingKey: 6101, type: 'season', index: 1, title: 'Season 1', leafCount: 2, viewedLeafCount: 0, thumb: IMG.season, parentRatingKey: 6001, parentTitle: 'Orbit Station' },
  6202: { ratingKey: 6202, type: 'episode', title: 'The Second Step', grandparentTitle: 'Orbit Station', grandparentRatingKey: 6001, grandparentThumb: IMG.s1, parentThumb: IMG.season, parentRatingKey: 6101, parentIndex: 1, index: 2, thumb: IMG.land, duration: 24000, viewOffset: 6000, viewCount: 0, Media: media, Role: [{ tag: 'Guest Star', role: 'Envoy' }], Director: [{ tag: 'Dana Director' }], librarySectionID: 2 },
  7001: { ratingKey: 7001, type: 'artist', title: 'Nova Sound', thumb: IMG.m2, art: IMG.m2, Genre: [{ tag: 'Electronic' }], librarySectionID: 5 }
};
function withWatched(x) { var y = Object.assign({}, x); if (M.watched[String(y.ratingKey)]) { y.viewCount = 1; y.viewOffset = 0; } return y; }
function page(items, q) {
  var start = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0;
  var size = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, '200'])[1], 10) || 200;
  return { MediaContainer: { size: Math.min(size, items.length - start), totalSize: items.length, Metadata: items.slice(start, start + size) } };
}
function readBody(req) { return new Promise(function (r) { var b = ''; req.on('data', function (c) { b += c; }); req.on('end', function () { r(b); }); }); }
const server = http.createServer(function (req, res) {
  var u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  if (u.indexOf('/art/') === 0) { var f = path.join(ART, u.slice(5)); if (fs.existsSync(f)) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(f)); } res.statusCode = 404; return res.end(); }
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (u === '/health') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ ok: true, token: 'set', home: true })); }
  res.setHeader('Content-Type', 'application/json');
  var send = function (s, b) { res.statusCode = s; res.end(JSON.stringify(b)); };
  if (u === '/plex/home/users') return send(200, { users: [{ id: '1', title: 'Owner', admin: true }] });
  if (/^\/plex\/home\/users\/\d+\/switch$/.test(u)) return readBody(req).then(function () { send(200, { token: 't', profile: { id: '1' } }); });
  if (u.indexOf('/rest/v1/user_settings') === 0) { if (req.method === 'GET') return send(200, []); return readBody(req).then(function () { send(201, [{ data: {}, rev: 1 }]); }); }
  if (u === '/plex/library/sections') return send(200, { MediaContainer: { friendlyName: 'Home', Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }, { key: 5, title: 'Music', type: 'artist' }] } });
  if (u === '/plex/library/onDeck') return send(200, { MediaContainer: { Metadata: [withWatched(D[5001]), withWatched(D[6202])] } });
  var md = /^\/plex\/library\/metadata\/(\d+)$/.exec(u);
  if (md) { var d = D[md[1]]; return send(200, { MediaContainer: { Metadata: d ? [withWatched(d)] : [] } }); }
  var ch = /^\/plex\/library\/metadata\/(\d+)\/children$/.exec(u);
  if (ch) { var k = ch[1]; var out = k === '6001' ? { Directory: [D[6101]] } : (k === '6101' ? { Metadata: [withWatched(D[6202])] } : { Directory: [], Metadata: [] }); return send(200, { MediaContainer: out }); }
  var al = /^\/plex\/library\/sections\/(\d+)\/all$/.exec(u);
  if (al) {
    var key = al[1];
    if (key === '1') return send(200, page([withWatched(D[5001]), withWatched(D[5002])], q));
    if (key === '2') return send(200, page((q.match(/type=4/) ? [withWatched(D[6202])] : [withWatched(D[6001])]), q));
    if (key === '5') return send(200, page([D[7001]], q));
    return send(200, page([], q));
  }
  var sc = /^\/plex\/:\/(scrobble|unscrobble)$/.exec(u);
  if (sc) { if (M.failScrobble) return send(500, { error: 'server' }); var kk = (q.match(/key=(\d+)/) || [, ''])[1]; if (sc[1] === 'scrobble') M.watched[kk] = 1; else delete M.watched[kk]; return send(200, {}); }
  if (u === '/plex/hubs/search') return send(200, { MediaContainer: { Hub: [] } });
  if (u.indexOf('/plex/:/progress') === 0) return send(200, {});
  return send(200, { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9379, dir = path.join(process.cwd(), '.vgcx');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w = 3000) { await send('Page.navigate', { url: u }); await sleep(w); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', n); } }
const R = []; function log(id, s, e) { R.push({ id, s, e }); console.log(`[${s}] ${id} :: ${e}`); }
async function waitFor(expr, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { const v = await ev(expr); if (v) return v; await sleep(120); } return null; }
async function seed() {
  await nav(PLEXLA, 300);
  await ev(`localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(SESSION)})`);
  await ev(`localStorage.setItem('plexla.prefs', JSON.stringify({spotlight:false,pinned:[],motion:{enabled:false}}))`);
  await nav(PLEXLA, 3200);
  await waitFor(`!!document.querySelector('.deck-card')`, 9000);
  await sleep(500);
}
async function openLib(title) { await ev(`(function(){var b=Array.from(document.querySelectorAll('.lib-item')).find(function(x){return x.textContent===${JSON.stringify(title)};});if(b)b.click();return 'ok';})()`); await waitFor(`!!document.querySelector('#libBody .poster')`, 7000); await sleep(400); }
async function rightClick(sel) { return ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return 'none';var r=e.getBoundingClientRect();e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.x+10,clientY:r.y+10}));return 'ok';})()`); }
async function labels() { return ev(`Array.from(document.querySelectorAll('#ctxMenu button')).map(function(b){return b.textContent.trim();})`); }
async function menuOpen() { return ev(`(function(){var m=document.querySelector('#ctxMenu');return !!m&&!m.hidden;})()`); }
async function clickMenu(label) { return ev(`(function(){var b=Array.from(document.querySelectorAll('#ctxMenu button')).find(function(x){return x.textContent.trim().indexOf(${JSON.stringify(label)})>-1;});if(b)b.click();return b?'ok':'none';})()`); }
async function closeMenu() { await ev(`(function(){var m=document.querySelector('#ctxMenu');if(m)m.hidden=true;return 'ok';})()`); await sleep(150); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { } await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await setV(1180, 919); await seed();

  // CM01/CM03
  await rightClick('.deck-card[data-key="5001"]'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const l1 = await labels();
  log('CM01 Right-click opens media menu', (await menuOpen()) ? 'PASS' : 'FAIL', 'open');
  const title = await ev(`document.querySelector('#ctxMenu .ctx-title .t') ? document.querySelector('#ctxMenu .ctx-title .t').textContent : null`);
  log('CM03 Exact selected media', (title === 'Right Click Movie') ? 'PASS' : 'FAIL', title);
  log('CM04 Movie-specific actions', (l1.join('|').indexOf('Resume') > -1 && l1.join('|').indexOf('Technical information') > -1 && l1.join('|').indexOf('More from director') > -1 && l1.join('|').indexOf('Edit metadata') > -1) ? 'PASS' : 'FAIL', l1.join(' | '));
  await shot('ct-movie-menu-1180x919');
  await closeMenu();

  // CM02 three-dot
  await ev(`(function(){var b=document.querySelector('.deck-card .more');if(b)b.click();return 'ok';})()`); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  log('CM02 Three-dot equivalent', (await menuOpen()) ? 'PASS' : 'FAIL', (await labels()).join(' | '));
  await shot('ct-three-dot-menu-1180x919');
  await closeMenu();

  // CM09 resume targets
  await rightClick('.deck-card[data-key="5001"]'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  await clickMenu('Resume'); await sleep(700);
  const pv = await ev(`(function(){var v=document.querySelector('#video');return {open:!document.querySelector('#player').hidden,key:v?v.getAttribute('data-key'):null,off:v?v.getAttribute('data-offset'):null};})()`);
  log('CM09 Resume targets correct media', (pv.open && pv.key === '5001' && pv.off === '12') ? 'PASS' : 'FAIL', JSON.stringify(pv));
  await ev(`(function(){var b=document.querySelector('#playerBack');if(b)b.click();return 'ok';})()`); await sleep(300);

  // CM10/11 watched tick via menu
  await openLib('Movies');
  await rightClick('.poster[data-key="5002"]'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  await clickMenu('Mark as watched'); await sleep(1200);
  const tick1 = await ev(`(function(){var p=document.querySelector('#libBody .poster[data-key="5002"]');return p?!!p.querySelector('.wtick'):null;})()`);
  log('CM10 Watched action updates tick', (tick1 === true) ? 'PASS' : 'FAIL', 'tick=' + tick1);
  await rightClick('.poster[data-key="5002"]'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  await clickMenu('Mark as unwatched'); await sleep(1200);
  const tick2 = await ev(`(function(){var p=document.querySelector('#libBody .poster[data-key="5002"]');return p?!!p.querySelector('.wtick'):null;})()`);
  log('CM11 Unwatched action updates tick', (tick2 === false) ? 'PASS' : 'FAIL', 'tick=' + tick2);

  // CM12 failure
  M.failScrobble = true;
  await rightClick('.poster[data-key="5001"]'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  await clickMenu('Mark as watched'); await sleep(900);
  const toast = await ev(`(function(){var t=document.querySelector('#toast');return t?t.textContent:null;})()`);
  const tick3 = await ev(`(function(){var p=document.querySelector('#libBody .poster[data-key="5001"]');return p?!!p.querySelector('.wtick'):null;})()`);
  log('CM12 Failure preserves state', (/Could not update/.test(toast || '') && !tick3) ? 'PASS' : 'FAIL', 'toast=' + toast + ' tick=' + tick3);
  M.failScrobble = false;

  // CM13 carousel menu within viewport
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="home"]');if(b)b.click();return 'ok';})()`); await sleep(1300);
  await rightClick('.deck-card'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const inView = await ev(`(function(){var m=document.querySelector('#ctxMenu').getBoundingClientRect();return {l:m.left,t:m.top,r:m.right,b:m.bottom,vw:innerWidth,vh:innerHeight};})()`);
  log('CM13 Menu within carousel/viewport', (inView.l >= 0 && inView.t >= 0 && inView.r <= inView.vw && inView.b <= inView.vh) ? 'PASS' : 'FAIL', JSON.stringify(inView));

  // CM14 edge position
  await closeMenu();
  await ev(`(function(){var e=document.querySelector('.deck-card');var r=e.getBoundingClientRect();e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:innerWidth-2,clientY:innerHeight-2}));return 'ok';})()`); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const edge = await ev(`(function(){var m=document.querySelector('#ctxMenu').getBoundingClientRect();return {l:m.left,t:m.top,r:m.right,b:m.bottom,vw:innerWidth,vh:innerHeight};})()`);
  log('CM14 Clamped at viewport edge', (edge.r <= edge.vw && edge.b <= edge.vh) ? 'PASS' : 'FAIL', JSON.stringify(edge));

  // CM15 escape + outside
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(250);
  log('CM15 Escape closes menu', !(await menuOpen()) ? 'PASS' : 'FAIL', 'closed');
  await rightClick('.deck-card'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  await ev(`(function(){document.body.dispatchEvent(new MouseEvent('click',{bubbles:true}));return 'ok';})()`); await sleep(250);
  log('CM15b Outside click closes', !(await menuOpen()) ? 'PASS' : 'FAIL', 'closed');

  // CM16 one menu
  await rightClick('.deck-card'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const one = await ev(`document.querySelectorAll('#ctxMenu:not([hidden])').length`);
  log('CM16 Only one menu', (one === 1) ? 'PASS' : 'FAIL', 'open=' + one);
  await closeMenu();

  // CM19 keyboard focus
  await rightClick('.deck-card'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const focus1 = await ev(`document.activeElement && document.activeElement.getAttribute('data-action')`);
  await ev(`(function(){document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));return 'ok';})()`);
  const focus2 = await ev(`document.activeElement && document.activeElement.getAttribute('data-action')`);
  log('CM19 Keyboard navigation', (focus1 && focus2 && focus1 !== focus2) ? 'PASS' : 'FAIL', focus1 + ' -> ' + focus2);
  await ev(`(function(){document.querySelector('#ctxMenu').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return 'ok';})()`); await sleep(250);
  const focusBack = await ev(`document.activeElement && document.activeElement.classList.contains('deck-card')`);
  log('CM19b Focus restored', (focusBack === true) ? 'PASS' : 'FAIL', 'restored=' + focusBack);

  // CM05 series menu
  await openLib('TV Shows');
  await rightClick('.poster[data-key="6001"]'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const sl = await labels();
  log('CM05 Series actions', (sl.join('|').indexOf('Play next episode') > -1 && sl.join('|').indexOf('Mark as watched') > -1 && sl.join('|').indexOf('Browse cast') > -1) ? 'PASS' : 'FAIL', sl.join(' | '));
  log('CM20 Unsupported actions not enabled', (sl.join('|').indexOf('Technical information') === -1 && sl.join('|').indexOf('Resume') === -1) ? 'PASS' : 'FAIL', sl.join(' | '));
  await shot('ct-series-menu-1180x919');
  await closeMenu();

  // open series -> season menu
  await ev(`(function(){var b=document.querySelector('#libBody .poster[data-key="6001"]');if(b)b.click();return 'ok';})()`); await waitFor(`!!document.querySelector('#detailOverlay .season-card')`, 7000); await sleep(400);
  await rightClick('.season-card'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const se = await labels();
  log('CM06 Season actions', (se.join('|').indexOf('Browse episodes') > -1 && se.join('|').indexOf('Open series') > -1 && se.join('|').indexOf('Mark as watched') > -1) ? 'PASS' : 'FAIL', se.join(' | '));
  await shot('ct-season-menu-1180x919');
  await closeMenu();

  // season -> episode list menu
  await ev(`(function(){var b=document.querySelector('.season-card');if(b)b.click();return 'ok';})()`); await waitFor(`!!document.querySelector('#detailOverlay #epList .epi')`, 7000); await sleep(400);
  await rightClick('.epi'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const el = await labels();
  log('CM07 Episode actions', (el.join('|').indexOf('Resume') > -1 && el.join('|').indexOf('Open season') > -1 && el.join('|').indexOf('Open series') > -1 && el.join('|').indexOf('Technical information') > -1) ? 'PASS' : 'FAIL', el.join(' | '));
  await shot('ct-episode-menu-1180x919');
  // CM21 open season
  await clickMenu('Open season'); await waitFor(`(function(){var t=document.querySelector('#detailOverlay .mp-title');return t&&t.textContent==='Season 1';})()`, 6000);
  log('CM21 Open season target', (await ev(`document.querySelector('#detailOverlay .mp-title').textContent`)) === 'Season 1' ? 'PASS' : 'FAIL', 'season');
  await closeMenu();
  await ev(`(function(){var b=document.querySelector('#detailBack');if(b)b.click();return 'ok';})()`); await sleep(300);

  // CM08 music menu
  await ev(`(function(){var b=document.querySelector('#detailBack');if(b)b.click();return 'ok';})()`); await sleep(300);
  await openLib('Music');
  await rightClick('.poster[data-key="7001"]'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const ml = await labels();
  log('CM08 Music actions appropriate', (ml.join('|').indexOf('View information') > -1 && ml.join('|').indexOf('Resume') === -1 && ml.join('|').indexOf('Mark as watched') === -1) ? 'PASS' : 'FAIL', ml.join(' | '));
  await closeMenu();

  // CM17 menu cancels preview
  await ev(`(function(){var b=document.querySelector('.nav-item[data-nav="home"]');if(b)b.click();return 'ok';})()`); await sleep(1200);
  // enable preview
  await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');p.motion={enabled:true,hoverEnabled:true,touchEnabled:true,hoverDelay:3000,touchDelay:3000,duration:6,scene:'random'};localStorage.setItem('plexla.prefs',JSON.stringify(p));return 'ok';})()`);
  await nav(PLEXLA, 3000); await sleep(500);
  const r = await ev(`(function(){var c=document.querySelector('.deck-card');var b=c.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};})()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y }); await sleep(3400); await waitFor(`(function(){var o=document.querySelector('#previewOverlay');return !!o&&!o.hidden;})()`, 6000);
  await rightClick('.deck-card'); await sleep(500);
  const prevGone = await ev(`(function(){var o=document.querySelector('#previewOverlay');return !o||o.hidden;})()`);
  log('CM17 Menu cancels Motion Preview', (prevGone && await menuOpen()) ? 'PASS' : 'FAIL', 'previewClosed=' + prevGone);
  await closeMenu();

  // CM18 long-press no menu
  await ev(`(function(){var c=document.querySelector('.deck-card');var b=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',clientX:b.x+b.width/2,clientY:b.y+b.height/2,pointerId:1}));return 'ok';})()`);
  await sleep(3400);
  const lpMenu = await menuOpen();
  log('CM18 Long-press does not open menu', (!lpMenu) ? 'PASS' : 'FAIL', 'menu=' + lpMenu);
  await ev(`(function(){var c=document.querySelector('.deck-card');var b=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',clientX:b.x+b.width/2,clientY:b.y+b.height/2,pointerId:1}));return 'ok';})()`);
  await ev(`(function(){var b=document.querySelector('#previewClose');if(b)b.click();return 'ok';})()`); await sleep(400);

  // CM22 existing detail three-dot
  await openLib('Movies');
  await ev(`(function(){var b=document.querySelector('#libBody .poster[data-key="5001"]');if(b)b.click();return 'ok';})()`); await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 6000); await sleep(300);
  await ev(`(function(){var b=document.querySelector('#moreInfoBtn');if(b)b.click();return 'ok';})()`); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 5000);
  const detMenu = await labels();
  log('CM22 Detail contextual actions preserved', (detMenu.join('|').indexOf('View information') > -1 && await menuOpen()) ? 'PASS' : 'FAIL', detMenu.join(' | '));
  await closeMenu();
  await ev(`(function(){var b=document.querySelector('#detailBack');if(b)b.click();return 'ok';})()`); await sleep(300);

  // responsive menu
  for (const [w, h] of [[1180, 919], [390, 844], [844, 390]]) {
    await setV(w, h); await nav(PLEXLA, 3000); await sleep(500);
    await rightClick('.deck-card'); await waitFor(`document.querySelectorAll('#ctxMenu button').length>0`, 6000);
    const b = await ev(`(function(){var m=document.querySelector('#ctxMenu').getBoundingClientRect();return {l:m.left,t:m.top,r:m.right,b:m.bottom,vw:innerWidth,vh:innerHeight};})()`);
    log('CM-RVP ' + w + 'x' + h, (b.l >= 0 && b.t >= 0 && b.r <= b.vw && b.b <= b.vh) ? 'PASS' : 'FAIL', JSON.stringify(b));
    await closeMenu();
  }

  fs.writeFileSync(path.join(SHOTS, '_ct_results.json'), JSON.stringify(R, null, 1));
  chrome.kill(); server.close();
  console.log('\n=== RESULTS ==='); console.log(JSON.stringify(R, null, 1));
  console.log('SUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
  console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch { } try { server.close(); } catch { } process.exit(1); });
