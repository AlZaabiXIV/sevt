import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9480, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });

// 1x1 portrait-ish red png (data served as artwork to exercise <img>/object-fit)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const ART = 'http://127.0.0.1:' + MOCK + '/art/poster.png';

const M = { movieSize: 12, showSize: 6, fail: false };
function movie(k, t, y, extra) { return Object.assign({ ratingKey: k, type: 'movie', key: '/library/metadata/' + k, title: t, year: y, duration: 5400000 + (k % 7) * 600000, thumb: ART, art: ART, genres: [{ tag: (k % 3 === 0 ? 'Action' : k % 3 === 1 ? 'Drama' : 'Comedy') }], Genre: [{ tag: (k % 3 === 0 ? 'Action' : k % 3 === 1 ? 'Drama' : 'Comedy') }], originallyAvailableAt: (1990 + (k % 30)) + '-05-01', addedAt: Date.now() - k * 1000, rating: 3 + ((k % 10) / 2), viewCount: (k % 4 === 0 ? 1 : 0), viewOffset: (k % 5 === 0 ? 300000 : 0), librarySectionID: 1, Media: [{ videoResolution: '1080', audioCodec: 'aac', container: 'mp4', videoCodec: 'h264', Part: [{ key: '/library/parts/' + k + '/f.mp4', file: 'f.mp4', container: 'mp4', size: 1000 }] }] }, extra || {}); }
function show(k, t, y) { return { ratingKey: k, type: 'show', title: t, year: y, thumb: ART, art: ART, genres: [{ tag: 'Sci-Fi' }], Genre: [{ tag: 'Sci-Fi' }], originallyAvailableAt: y + '-01-01', addedAt: Date.now() - k * 1000, rating: 4, viewCount: 0, librarySectionID: 2, leafCount: 10 }; }
function manyMovies(n) { var a = []; for (var i = 1; i <= n; i++) a.push(movie(1000 + i, 'Movie ' + String(i).padStart(4, '0'), 1990 + (i % 30))); return a; }
function manyShows(n) { var a = []; for (var i = 1; i <= n; i++) a.push(show(2000 + i, 'Series ' + String(i).padStart(3, '0'), 2000 + (i % 20))); return a; }
const onDeck = { MediaContainer: { Metadata: [
  { ratingKey: 900, type: 'movie', title: 'Resume Movie', year: 2021, thumb: ART, duration: 5400000, viewOffset: 2700000, addedAt: Date.now(), Media: [{ videoResolution: '1080' }] },
  { ratingKey: 901, type: 'episode', title: 'Ep Two', grandparentTitle: 'Great Series', grandparentThumb: ART, parentThumb: ART, parentIndex: 1, index: 2, duration: 2700000, viewOffset: 900000, addedAt: Date.now(), Media: [{ videoResolution: '1080' }] }
] } };
const sections = { MediaContainer: { friendlyName: 'Home', Directory: [
  { key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' },
  { key: 3, title: 'Arabic Movies', type: 'movie' }, { key: 4, title: 'Documentaries', type: 'movie' } ] } };
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  if (u === '/art/poster.png') { res.setHeader('Content-Type', 'image/png'); return res.end(PNG); }
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/json');
  const send = (st, b) => { res.statusCode = st; res.end(JSON.stringify(b)); };
  if (u === '/plex/library/sections') return send(200, sections);
  if (u === '/plex/library/onDeck') return send(200, onDeck);
  let m = /^\/plex\/library\/sections\/(\d+)\/all$/.exec(u);
  if (m) {
    if (M.fail) return send(500, { error: 'x' });
    const key = m[1];
    let items = key === '2' ? manyShows(M.showSize) : (key === '1' ? manyMovies(M.movieSize) : manyMovies(6));
    const start = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0;
    const size = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, '200'])[1], 10) || 200;
    const slice = items.slice(start, start + size);
    return send(200, { MediaContainer: { size: slice.length, totalSize: items.length, Metadata: slice } });
  }
  if (u === '/plex/hubs/search') return send(200, { MediaContainer: { Hub: [{ type: 'movie', Metadata: [movie(1, 'Found Movie', 2020)] }] } });
  if (/^\/plex\/library\/metadata\/\d+$/.test(u)) return send(200, { MediaContainer: { Metadata: [movie(900, 'Resume Movie', 2021)] } });
  return send(200, { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9372, dir = path.join(process.cwd(), '.vgc');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w = 2000) { await send('Page.navigate', { url: u }); await sleep(w); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', n); } }
const R = []; function log(id, s, e) { R.push({ id, s, e }); console.log(`[${s}] ${id} :: ${e}`); }
async function click(sel) { return ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e){e.click();return 'ok';}return 'none';})()`); }
async function fresh() { await nav(PLEXLA, 400); await ev(`localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}')`); await nav(PLEXLA, 2600); }
async function titlesGrid() { return ev(`Array.from(document.querySelectorAll('#libBody .poster .poster-title')).map(function(e){return e.textContent;})`); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await setV(1180, 919); await fresh();

  // ===== Continue Watching (CW) =====
  const cw = await ev(`(function(){var cs=document.querySelectorAll('.deck-card'); if(!cs.length)return{cards:0}; var c=cs[0], im=c.querySelector('.deck-img'), img=im.querySelector('img'); var r=im.getBoundingClientRect(); var ep=cs[1]; return {cards:cs.length, w:Math.round(r.width), h:Math.round(r.height), ratio:(r.width/r.height).toFixed(3), objFit: img?getComputedStyle(img).objectFit:null, epHasImg: !!(ep&&ep.querySelector('img')), epImgSrc: (ep&&ep.querySelector('img'))?ep.querySelector('img').getAttribute('src'):null};})()`);
  log('CW03 portrait ~2:3', (Math.abs(cw.ratio - 0.667) < 0.04) ? 'PASS' : 'FAIL', JSON.stringify(cw));
  log('CW04 complete artwork (contain)', (cw.objFit === 'contain') ? 'PASS' : 'FAIL', 'object-fit=' + cw.objFit);
  log('CW01 movie artwork', (cw.cards >= 1 && cw.w > 0) ? 'PASS' : 'FAIL', 'card w=' + cw.w);
  log('CW02 television artwork', (cw.epHasImg === true) ? 'PASS' : 'FAIL', 'episode img=' + cw.epHasImg + ' src=' + (cw.epImgSrc ? 'set' : 'none'));
  const prog = await ev(`!!document.querySelector('.deck-card .progress')`);
  log('CW06 progress', prog ? 'PASS' : 'FAIL', 'progress=' + prog);
  const dots = await ev(`document.querySelectorAll('.deck-card .more').length`);
  log('CW08 three-dot', dots >= 2 ? 'PASS' : 'FAIL', 'more=' + dots);
  // resume -> detail
  await ev(`(function(){var c=document.querySelector('.deck-card'); if(c)c.click(); return 'ok';})()`); await sleep(900);
  const det = await ev(`(function(){var d=document.querySelector('#detailOverlay');return d&&!d.hidden;})()`);
  log('CW07 resume opens detail', det ? 'PASS' : 'FAIL', 'detailOpen=' + det);
  await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(300);
  await shot('cw-portrait-1180x919');

  // ===== Library interface =====
  await click('.lib-item[data-key="1"]'); await sleep(1800);
  const lh = await ev(`(function(){var h=document.querySelector('.lib-head .page-title'), ty=document.querySelector('.lib-type'), cnt=document.querySelector('#libCount');return {title:h?h.textContent:null, type:ty?ty.textContent:null, count:cnt?cnt.textContent:null, modes:document.querySelectorAll('[data-mode]').length, posts:document.querySelectorAll('#libBody .poster').length};})()`);
  log('C02/C04 movie library opened', (lh.title === 'Movies' && lh.type === 'Movies' && lh.modes === 4) ? 'PASS' : 'FAIL', JSON.stringify(lh));
  await shot('lib-grid-1180x919');
  // title sort asc/desc
  await ev(`(function(){var s=document.querySelector('#libSort'); s.value='titleSort:asc'; s.dispatchEvent(new Event('change')); return 'ok';})()`); await sleep(1500);
  const asc = await titlesGrid(); const ascSorted = asc.join('|') === asc.slice().sort(function(a,b){return a.localeCompare(b);}).join('|');
  await ev(`(function(){var s=document.querySelector('#libSort'); s.value='titleSort:desc'; s.dispatchEvent(new Event('change')); return 'ok';})()`); await sleep(1500);
  const desc = await titlesGrid();
  log('C06 title sort asc', (asc.length > 1 && ascSorted) ? 'PASS' : 'FAIL', 'first=' + asc[0] + ' ascSorted=' + ascSorted);
  log('C06 title sort desc', (desc[0] !== asc[0]) ? 'PASS' : 'FAIL', 'ascFirst=' + asc[0] + ' descFirst=' + desc[0]);
  // filters: genre
  await click('#libFilterBtn'); await sleep(400);
  const hasFilter = await ev(`!!document.querySelector('#libFilterModal')`);
  await ev(`(function(){var g=document.querySelector('#flGenre'); if(g){g.value='Action';} var a=document.querySelector('#flApply'); if(a)a.click(); return 'ok';})()`); await sleep(900);
  const fcount = await ev(`document.querySelectorAll('#libBody .poster').length`);
  const chip = await ev(`!!document.querySelector('#libActive .chip')`);
  log('C10 genre filter', (hasFilter && fcount > 0 && chip) ? 'PASS' : 'FAIL', 'modal=' + hasFilter + ' results=' + fcount + ' chip=' + chip);
  await ev(`(function(){var c=document.querySelector('#libActive .chip'); if(c)c.click(); return 'ok';})()`); await sleep(700);
  const cleared = await ev(`!document.querySelector('#libActive .chip')`);
  log('C13 remove filter chip', cleared ? 'PASS' : 'FAIL', 'chipCleared=' + cleared);
  // library search
  await ev(`(function(){var s=document.querySelector('#libSearch'); s.value='Movie 0003'; s.dispatchEvent(new Event('input')); return 'ok';})()`); await sleep(600);
  const srch = await ev(`document.querySelectorAll('#libBody .poster').length`);
  log('C15 library search', srch >= 1 ? 'PASS' : 'FAIL', 'results=' + srch);
  await ev(`(function(){var s=document.querySelector('#libSearch'); s.value=''; s.dispatchEvent(new Event('input')); return 'ok';})()`); await sleep(400);
  // list view
  await click('[data-view="list"]'); await sleep(500);
  const rows = await ev(`document.querySelectorAll('#libBody .lib-row').length`);
  log('C18 list view', rows > 0 ? 'PASS' : 'FAIL', 'rows=' + rows);
  await shot('lib-list-1180x919');
  await click('[data-view="grid"]'); await sleep(400);
  // poster size
  await ev(`(function(){var z=document.querySelector('#libSize'); z.value='xl'; z.dispatchEvent(new Event('change')); return 'ok';})()`); await sleep(500);
  const grand = await ev(`(function(){var g=document.querySelector('#libBody .lib-grid');return g?g.style.gridTemplateColumns:null;})()`);
  log('C19 poster size', /230px/.test(grand || '') ? 'PASS' : 'FAIL', grand);
  // refresh persistence
  await ev(`(function(){var s=document.querySelector('#libSort'); s.value='titleSort:asc'; s.dispatchEvent(new Event('change')); return 'ok';})()`); await sleep(1200);
  await nav(PLEXLA, 2600); await click('.lib-item[data-key="1"]'); await sleep(1500);
  const sortAfter = await ev(`(function(){var s=document.querySelector('#libSort');return s?s.value:null;})()`);
  log('C21 preference persists refresh', sortAfter === 'titleSort:asc' ? 'PASS' : 'FAIL', 'sort=' + sortAfter);
  // detail back
  await ev(`(function(){var p=document.querySelector('#libBody .poster'); if(p)p.click(); return 'ok';})()`); await sleep(900);
  const d2 = await ev(`!document.querySelector('#detailOverlay').hidden`);
  await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(500);
  const libBack = await ev(`!!document.querySelector('.lib-head .page-title')`);
  log('C22 back from detail', (d2 && libBack) ? 'PASS' : 'FAIL', 'detail=' + d2 + ' libRestored=' + libBack);
  // large library
  M.movieSize = 1000; await nav(PLEXLA, 2600); await click('.lib-item[data-key="1"]'); await sleep(3500);
  const big = await ev(`(function(){var c=document.querySelector('#libCount'); var posts=document.querySelectorAll('#libBody .poster').length; var more=!!document.querySelector('#libMoreBtn');return {count:c?c.textContent:null, rendered:posts, more:more};})()`);
  log('C23/C24 large library pagination', (big.rendered >= 40 && big.more && /1000/.test(big.count || '')) ? 'PASS' : 'FAIL', JSON.stringify(big));
  await shot('lib-large-1180x919');
  // TV library
  M.movieSize = 12; await nav(PLEXLA, 2600); await click('.lib-item[data-key="2"]'); await sleep(1800);
  const tv = await ev(`(function(){var h=document.querySelector('.lib-head .page-title'), t=document.querySelector('.lib-type');return {title:h?h.textContent:null,type:t?t.textContent:null,posts:document.querySelectorAll('#libBody .poster').length};})()`);
  log('C03 television library', (tv.type === 'TV Shows' && tv.posts > 0) ? 'PASS' : 'FAIL', JSON.stringify(tv));
  await shot('lib-tv-1180x919');
  // global search heading persists
  await ev(`(function(){var i=document.querySelector('#searchInput'); i.value='movie'; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); return 'ok';})()`); await sleep(1200);
  const gs = await ev(`(function(){var h=document.querySelector('#content .page-title'); var body=document.querySelector('#searchBody');return {heading:h?h.textContent:null, hasResults: body?body.querySelectorAll('.poster').length:0};})()`);
  log('C29 global search + heading', (gs.heading === 'Search Results' && gs.hasResults >= 1) ? 'PASS' : 'FAIL', JSON.stringify(gs));
  // search error vs no results
  M.fail = true; await click('.lib-item[data-key="1"]'); await sleep(1500);
  const errState = await ev(`(function(){var b=document.querySelector('#libBody');return b?b.innerText.slice(0,60):'';})()`);
  log('C16 library error state', /Couldn|HTTP 500/.test(errState) ? 'PASS' : 'FAIL', JSON.stringify(errState));
  M.fail = false;
  // responsive measurement of CW + lib control access
  const VPS = [[1920,1140],[1920,1079],[1180,980],[1180,919],[1366,768],[1024,768],[773,601],[768,1024],[390,844],[844,390],[320,568]];
  for (const [w, h] of VPS) {
    await setV(w, h); await nav(PLEXLA, 2200);
    const m = await ev(`(function(){var de=document.documentElement;var c=document.querySelector('.deck-card');var cw=c?c.getBoundingClientRect():{width:0};return {ov:de.scrollWidth-window.innerWidth, cw:Math.round(cw.width)};})()`);
    log('RVP ' + w + 'x' + h, m.ov <= 1 ? 'PASS' : 'FAIL', 'overflow=' + m.ov + ' deckW=' + m.cw);
    if (w === 390 && h === 844) await shot('cw-mobile-390x844');
    if (w === 844 && h === 390) await shot('cw-mobile-844x390');
  }
  // mobile library controls
  await setV(390, 844); await nav(PLEXLA, 2400); await click('.lib-item[data-key="1"]'); await sleep(1500);
  await shot('lib-mobile-390x844');
  const mob = await ev(`(function(){var s=document.querySelector('#libSearch'), f=document.querySelector('#libFilterBtn');return {search:!!s, filter:!!f, sort:!!document.querySelector('#libSort')};})()`);
  log('C27 mobile controls accessible', (mob.search && mob.filter && mob.sort) ? 'PASS' : 'FAIL', JSON.stringify(mob));

  chrome.kill(); server.close();
  console.log('\n=== RESULTS JSON ==='); console.log(JSON.stringify(R, null, 1)); console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
