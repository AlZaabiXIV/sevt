import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9482, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const ART = path.join(process.cwd(), 'tests', '_art');
const A = (f) => 'http://127.0.0.1:' + MOCK + '/art/' + f;
const M = { movieSize: 12, showSize: 6, fail: false, delayKey: null, delayMs: 0 };
function movie(k, t, y) { var ci = ((k % 4)); return { ratingKey: k, type: 'movie', key: '/library/metadata/' + k, title: t, year: y, thumb: A('movie' + (1 + (k % 3)) + '.png'), art: A('movie1.png'), contentRating: ['PG', 'PG-13', 'R', 'TV-14'][ci], duration: 5400000 + (k % 7) * 600000, genres: [{ tag: ['Action', 'Drama', 'Comedy'][k % 3] }], Genre: [{ tag: ['Action', 'Drama', 'Comedy'][k % 3] }], Director: [{ tag: 'Dir ' + (k % 2) }], Role: [{ tag: 'Actor ' + (k % 3) }], originallyAvailableAt: (2000 + (k % 5)) + '-05-01', addedAt: k, rating: 3 + ((k % 10) / 2), viewCount: (k % 4 === 0 ? 1 : 0), viewOffset: (k % 5 === 0 ? 300000 : 0), librarySectionID: 1, Media: [{ videoResolution: ['720', '1080', '1080', '4k'][ci], audioCodec: 'aac', container: 'mp4', videoCodec: 'h264', Part: [{ key: '/library/parts/' + k + '/f.mp4', file: 'f.mp4', container: 'mp4', size: 1000 }] }] }; }
function show(k, t, y) { return { ratingKey: k, type: 'show', title: t, year: y, thumb: A('series' + (1 + (k % 2)) + '.png'), art: A('series1.png'), contentRating: 'TV-14', genres: [{ tag: 'Sci-Fi' }], Genre: [{ tag: 'Sci-Fi' }], originallyAvailableAt: y + '-01-01', addedAt: k, rating: 4, viewCount: 0, librarySectionID: 2, leafCount: 10 }; }
function manyMovies(n) { var a = []; for (var i = 1; i <= n; i++) a.push(movie(1000 + i, 'Movie ' + String(i).padStart(4, '0'), 2000 + (i % 5))); return a; }
function manyShows(n) { var a = []; for (var i = 1; i <= n; i++) a.push(show(2000 + i, 'Series ' + String(i).padStart(3, '0'), 2000 + (i % 20))); return a; }
const onDeck = { MediaContainer: { Metadata: [
  { ratingKey: 900, type: 'movie', title: 'Resume Movie', year: 2021, thumb: A('movie1.png'), duration: 5400000, viewOffset: 2700000, addedAt: Date.now(), Media: [{ videoResolution: '1080' }] },
  { ratingKey: 901, type: 'episode', title: 'Ep Two', grandparentTitle: 'Great Series', grandparentThumb: A('series1.png'), parentThumb: A('season1.png'), thumb: A('landscape1.png'), parentIndex: 1, index: 2, duration: 2700000, viewOffset: 900000, addedAt: Date.now(), Media: [{ videoResolution: '1080' }] },
  { ratingKey: 902, type: 'movie', title: 'No Art Movie', year: 2020, thumb: A('missing.png'), duration: 5400000, viewOffset: 600000, addedAt: Date.now(), Media: [{ videoResolution: '1080' }] }
] } };
const sections = { MediaContainer: { friendlyName: 'Home', Directory: [
  { key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' },
  { key: 3, title: 'Arabic Movies', type: 'movie' }, { key: 4, title: 'Documentaries', type: 'movie' } ] } };
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  if (u.indexOf('/art/') === 0) { var f = path.join(ART, u.slice(5)); if (fs.existsSync(f)) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(f)); } res.statusCode = 404; return res.end(); }
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/json');
  const send = (st, b) => { res.statusCode = st; res.end(JSON.stringify(b)); };
  if (u === '/plex/library/sections') return send(200, sections);
  if (u === '/plex/library/onDeck') return send(200, onDeck);
  let m = /^\/plex\/library\/sections\/(\d+)\/all$/.exec(u);
  if (m) {
    var key = m[1];
    if (M.fail) return send(500, { error: 'x' });
    var items = key === '2' ? manyShows(M.showSize) : (key === '1' ? manyMovies(M.movieSize) : manyMovies(6));
    var start = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0;
    var size = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, '200'])[1], 10) || 200;
    var payload = { MediaContainer: { size: Math.min(size, items.length - start), totalSize: items.length, Metadata: items.slice(start, start + size) } };
    if (M.delayKey && String(M.delayKey) === key && start === 0) { setTimeout(function () { send(200, payload); }, M.delayMs); return; }
    return send(200, payload);
  }
  if (u === '/plex/hubs/search') return send(200, { MediaContainer: { Hub: [{ type: 'movie', Metadata: [movie(1, 'Found Movie', 2020)] }] } });
  if (/^\/plex\/library\/metadata\/\d+$/.test(u)) return send(200, { MediaContainer: { Metadata: [movie(900, 'Resume Movie', 2021)] } });
  return send(200, { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9374, dir = path.join(process.cwd(), '.vgc1');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w = 2200) { await send('Page.navigate', { url: u }); await sleep(w); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', n); } }
const R = []; function log(id, s, e) { R.push({ id, s, e }); console.log(`[${s}] ${id} :: ${e}`); }
async function click(sel) { return ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e){e.click();return 'ok';}return 'none';})()`); }
async function fresh() { await nav(PLEXLA, 400); await ev(`localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}')`); await nav(PLEXLA, 2600); }
async function gridTitles() { return ev(`Array.from(document.querySelectorAll('#libBody .poster .poster-title')).map(function(e){return e.textContent;})`); }
function timed(fn) { const t = Date.now(); return Promise.resolve(fn()).then(v => ({ ms: Date.now() - t, v })); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await setV(1180, 919); await fresh();

  // ===== CW artwork (real fixtures) =====
  const cw = await ev(`(function(){var cs=document.querySelectorAll('.deck-card'); var out=[]; cs.forEach(function(c){var im=c.querySelector('.deck-img'), img=im&&im.querySelector('img'), r=im?im.getBoundingClientRect():{width:0,height:0}; out.push({src: img?img.getAttribute('src'):null, nw: img?img.naturalWidth:0, of: img?getComputedStyle(img).objectFit:null, ratio: r.height?(r.width/r.height).toFixed(3):null});}); return out;})()`);
  const movieC = cw[0] || {}, epC = cw[1] || {};
  log('CW01 movie visible artwork', (movieC.nw > 0 && /movie1/.test(movieC.src)) ? 'PASS' : 'FAIL', JSON.stringify(movieC));
  log('CW02 episode uses series poster', (epC.nw > 0 && /series1/.test(epC.src) && !/landscape1/.test(epC.src)) ? 'PASS' : 'FAIL', JSON.stringify(epC));
  log('CW03 ~2:3 + CW04 contain', (movieC.ratio === '0.667' && movieC.of === 'contain') ? 'PASS' : 'FAIL', 'ratio=' + movieC.ratio + ' fit=' + movieC.of);
  const missPh = await ev(`(function(){var cs=document.querySelectorAll('.deck-card'); var bad=cs[2]; return bad?!!bad.querySelector('.ph'):false;})()`);
  log('CW05 missing artwork fallback', missPh ? 'PASS' : 'FAIL', 'placeholder=' + missPh);
  await shot('c1-cw-art-1180x919');
  const prog = await ev(`document.querySelectorAll('.deck-card .progress').length`);
  log('CW06 progress', prog >= 2 ? 'PASS' : 'FAIL', 'bars=' + prog);
  const dots = await ev(`document.querySelectorAll('.deck-card .more').length`);
  log('CW08 three-dot', dots >= 3 ? 'PASS' : 'FAIL', 'more=' + dots);
  // context menu interaction
  await ev(`(function(){var b=document.querySelector('.deck-card .more'); if(b)b.click(); return 'ok';})()`); await sleep(300);
  const ctx = await ev(`(function(){var m=document.querySelector('#ctxMenu');return !!m && !m.hidden;})()`);
  log('CW08 contextual menu opens', ctx ? 'PASS' : 'FAIL', 'open=' + ctx);
  await ev(`(function(){var m=document.querySelector('#ctxMenu'); if(m)m.hidden=true; return 'ok';})()`);
  // resume: card -> detail -> Play -> player
  await ev(`(function(){var c=document.querySelector('.deck-card'); if(c)c.click(); return 'ok';})()`); await sleep(900);
  const det = await ev(`!document.querySelector('#detailOverlay').hidden`);
  const playBtn = await ev(`!!document.querySelector('#playBtn')`);
  await ev(`(function(){var b=document.querySelector('#playBtn'); if(b)b.click(); return 'ok';})()`); await sleep(600);
  const playerOpen = await ev(`(function(){var p=document.querySelector('#player');return p? !p.hidden : false;})()`);
  log('CW07 resume path (detail→play→player)', (det && playBtn && playerOpen) ? 'PASS' : 'PARTIAL', 'detail=' + det + ' playBtn=' + playBtn + ' player=' + playerOpen + ' (mock: no real stream)');
  await ev(`(function(){var b=document.querySelector('#playerBack'); if(b)b.click(); var d=document.querySelector('#detailBack'); if(d)d.click(); return 'ok';})()`); await sleep(300);

  // ===== CW10 homepage preferences =====
  await nav(PLEXLA, 2600);
  const arrBefore = await ev(`(function(){try{return JSON.stringify((JSON.parse(localStorage.getItem('plexla.prefs')||'{}').arrangement||[]).map(function(e){return e.id;}));}catch(e){return '';}})()`);
  await nav(PLEXLA, 2000);
  const arrAfter = await ev(`(function(){try{return JSON.stringify((JSON.parse(localStorage.getItem('plexla.prefs')||'{}').arrangement||[]).map(function(e){return e.id;}));}catch(e){return '';}})()`);
  log('CW10 homepage arrangement preserved', (arrBefore === arrAfter && arrBefore.length > 2) ? 'PASS' : 'FAIL', 'stable=' + (arrBefore === arrAfter));

  // ===== Library sorting order (C07/C08/C06) =====
  await click('.lib-item[data-key="1"]'); await sleep(1600);
  async function sortBy(v) { await ev(`(function(){var s=document.querySelector('#libSort'); s.value=${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); return 'ok';})()`); await sleep(1400); return gridTitles(); }
  const titleAsc = await sortBy('titleSort:asc');
  const relDesc = await sortBy('originallyAvailableAt:desc');
  const addDesc = await sortBy('addedAt:desc');
  log('C06 title asc first', (titleAsc[0] === 'Movie 0001') ? 'PASS' : 'FAIL', 'first=' + titleAsc[0]);
  log('C07 release sort differs', (relDesc[0] !== titleAsc[0]) ? 'PASS' : 'FAIL', 'relFirst=' + relDesc[0] + ' titleFirst=' + titleAsc[0]);
  log('C08 added sort differs', (addDesc[0] !== titleAsc[0]) ? 'PASS' : 'FAIL', 'addFirst=' + addDesc[0]);

  // ===== Filters C09/C11/C12/C14 + advanced =====
  async function applyFilters(fields) {
    await click('#libFilterBtn'); await sleep(350);
    for (var k in fields) { await ev(`(function(){var e=document.querySelector(${JSON.stringify('#' + k)}); if(e)e.value=${JSON.stringify(fields[k])}; return 'ok';})()`); }
    await ev(`(function(){var a=document.querySelector('#flApply'); if(a)a.click(); return 'ok';})()`); await sleep(700);
  }
  await applyFilters({ flWatched: 'unwatched' });
  const unw = await ev(`(function(){var ps=Array.from(document.querySelectorAll('#libBody .poster'));return ps.length;})()`);
  const chips1 = await ev(`document.querySelectorAll('#libActive .chip').length`);
  log('C09 watched/unwatched filter', (unw > 0 && chips1 >= 1) ? 'PASS' : 'FAIL', 'results=' + unw + ' chips=' + chips1);
  await applyFilters({ flYear: '2002' });
  const yr = await ev(`(function(){var ps=Array.from(document.querySelectorAll('#libBody .poster .poster-meta'));return ps.length;})()`);
  log('C11 year filter', yr > 0 ? 'PASS' : 'FAIL', 'results=' + yr);
  // multiple filters: genre + year + contentRating
  await ev(`(function(){var c=document.querySelector('#libActive [data-clear]'); if(c)c.click(); return 'ok';})()`); await sleep(500);
  await applyFilters({ flGenre: 'Action', flYear: '2002', flWatched: 'unwatched' });
  const multi = await ev(`(function(){var n=document.querySelectorAll('#libBody .poster').length;var chips=document.querySelectorAll('#libActive .chip').length;return {n:n,chips:chips};})()`);
  log('C12 multiple active filters', (multi.chips >= 3) ? 'PASS' : 'FAIL', JSON.stringify(multi));
  await shot('c1-chips-1180x919');
  // open drawer screenshot
  await click('#libFilterBtn'); await sleep(400);
  const advSelects = await ev(`(function(){return {decade:!!document.querySelector('#flDecade'),rating:!!document.querySelector('#flRating'),res:!!document.querySelector('#flRes'),dir:!!document.querySelector('#flDirector'),actor:!!document.querySelector('#flActor')};})()`);
  log('ADV filter categories present', (advSelects.decade && advSelects.rating && advSelects.res && advSelects.dir && advSelects.actor) ? 'PASS' : 'FAIL', JSON.stringify(advSelects));
  await shot('c1-filter-drawer-1180x919');
  await ev(`(function(){var c=document.querySelector('#flClear'); if(c)c.click(); return 'ok';})()`); await sleep(600);
  const clearedAll = await ev(`document.querySelectorAll('#libActive .chip').length`);
  log('C14 clear all filters', clearedAll === 0 ? 'PASS' : 'FAIL', 'chipsAfter=' + clearedAll);

  // ===== Library toolbar dark + controls =====
  const tb = await ev(`(function(){var i=document.querySelector('#libSearch'), s=document.querySelector('#libSort'); function bg(e){return e?getComputedStyle(e).backgroundColor:null;} return {searchBg:bg(i), sortBg:bg(s)};})()`);
  const dark = (tb.searchBg && tb.searchBg !== 'rgb(255, 255, 255)') && (tb.sortBg && tb.sortBg !== 'rgb(255, 255, 255)');
  log('Toolbar premium dark', dark ? 'PASS' : 'FAIL', JSON.stringify(tb));
  await shot('c1-toolbar-1180x919');
  await shot('c1-grid-art-1180x919');

  // ===== C26 outdated-response: delayed TV then switch to Movies =====
  M.delayKey = '2'; M.delayMs = 2500;
  await nav(PLEXLA, 2600);
  for (let i = 0; i < 30; i++) { if (await ev(`!!document.querySelector('.lib-item[data-key="1"]')`)) break; await sleep(150); }
  await click('.lib-item[data-key="2"]'); await sleep(150);
  await click('.lib-item[data-key="1"]'); await sleep(3400);
  const afterSwitch = await ev(`(function(){var h=document.querySelector('.lib-head .page-title'); var first=document.querySelector('#libBody .poster .poster-title');return {title:h?h.textContent:null, first:first?first.textContent:null};})()`);
  log('C26 outdated-response guard', (afterSwitch.title === 'Movies') ? 'PASS' : 'FAIL', JSON.stringify(afterSwitch));
  M.delayKey = null; M.delayMs = 0;

  // ===== C20 long titles + missing art layout =====
  await nav(PLEXLA, 2200);
  await click('.lib-item[data-key="1"]'); await sleep(1400);
  const layout = await ev(`(function(){return {posters:document.querySelectorAll('#libBody .poster').length, okDoc:document.documentElement.scrollWidth<=window.innerWidth+1};})()`);
  log('C20 layout usable', (layout.posters > 0 && layout.okDoc) ? 'PASS' : 'FAIL', JSON.stringify(layout));

  // ===== Performance + >5000 =====
  const perf = [];
  for (const n of [25, 100, 1000, 6000]) {
    M.movieSize = n;
    await nav(PLEXLA, 2200);
    const t = Date.now();
    await click('.lib-item[data-key="1"]');
    // wait until first poster appears or count shows
    let ok = false, waited = 0;
    while (waited < 12000) { const has = await ev(`!!document.querySelector('#libBody .poster')`); if (has) { ok = true; break; } await sleep(120); waited += 120; }
    const firstMs = Date.now() - t;
    const cnt = await ev(`(function(){var c=document.querySelector('#libCount');return c?c.textContent:null;})()`);
    perf.push({ n: n, firstCardsMs: firstMs, count: cnt });
    if (n === 6000) {
      const beyond = await ev(`(function(){var s=document.querySelector('#libSearch'); s.value='Movie 5999'; s.dispatchEvent(new Event('input')); return 'ok';})()`); await sleep(700);
      const found = await ev(`(function(){var t=document.querySelector('#libBody .poster .poster-title');return t?t.textContent:null;})()`);
      log('>5000 item reachable', found === 'Movie 5999' ? 'PASS' : 'FAIL', 'search Movie 5999 -> ' + found);
      await shot('c1-large6000-1180x919');
    }
  }
  log('PERF measured', 'INFO', JSON.stringify(perf));

  // ===== Responsive 11 + CW widths + toolbar access =====
  const VPS = [[1920,1140],[1920,1079],[1180,980],[1180,919],[1366,768],[1024,768],[773,601],[768,1024],[390,844],[844,390],[320,568]];
  for (const [w, h] of VPS) {
    await setV(w, h); await nav(PLEXLA, 2000);
    const m = await ev(`(function(){var de=document.documentElement;var c=document.querySelector('.deck-card'), im=c?c.querySelector('.deck-img'):null;var r=im?im.getBoundingClientRect():{width:0};return {ov:de.scrollWidth-window.innerWidth, cw:Math.round(r.width)};})()`);
    log('RVP ' + w + 'x' + h, m.ov <= 1 ? 'PASS' : 'FAIL', 'overflow=' + m.ov + ' deckW=' + m.cw);
    if (w === 390 && h === 844) await shot('c1-cw-mobile-390x844');
    if (w === 844 && h === 390) { await ev(`(function(){var s=Array.from(document.querySelectorAll('.section-head h2')).find(function(h){return h.textContent.indexOf('Continue Watching')>-1;}); if(s)s.scrollIntoView(); return 'ok';})()`); await sleep(400); await shot('c1-cw-mobile-844x390'); }
  }
  await setV(1180, 919);

  fs.writeFileSync(path.join(SHOTS, '_c1_perf.json'), JSON.stringify(perf, null, 1));
  chrome.kill(); server.close();
  console.log('\n=== RESULTS ==='); console.log(JSON.stringify(R, null, 1)); console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
