import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Gate B verification: unified homepage ordering (built-in + custom in one list).
const MOCK = 9450, SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });

function movie(k, t, y, extra) {
  return Object.assign({ ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, contentRating: 'PG-13',
    summary: 'A summary for ' + t + '.', thumb: '', art: '', genres: [{ tag: 'Action' }], viewOffset: 0,
    addedAt: Date.now() - k, librarySectionID: 1, viewCount: 0,
    Media: [{ videoResolution: '1080', audioCodec: 'aac' }] }, extra || {});
}
function show(k, t, y) {
  return { ratingKey: k, type: 'show', title: t, year: y, duration: 0, contentRating: 'TV-14', summary: 'Series.',
    thumb: '', art: '', genres: [{ tag: 'Drama' }], addedAt: Date.now() - k, librarySectionID: 2, viewCount: 0, childCount: 2, leafCount: 12 };
}
const sections = { MediaContainer: { friendlyName: 'Home Theatre', size: 4, Directory: [
  { key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' },
  { key: 3, title: 'Arabic Movies', type: 'movie' }, { key: 4, title: 'Documentaries', type: 'movie' }] } };
const onDeck = { MediaContainer: { Metadata: [
  { ratingKey: 501, type: 'episode', title: 'Episode 5', index: 5, duration: 2700000, summary: '', thumb: '',
    viewOffset: 1200000, addedAt: Date.now(), Media: [{ videoResolution: '1080' }] }] } };
const movies = { MediaContainer: { Metadata: [
  movie(101, 'Movie One', 2021, { viewOffset: 600000, originallyAvailableAt: '2021-05-01', lastViewedAt: Date.now() - 3600000 }),
  movie(102, 'A Very Long Movie Title That Should Wrap Nicely On The Poster', 2019, { originallyAvailableAt: '2019-03-01' }),
  movie(103, 'Another Film', 2023, { viewCount: 1, originallyAvailableAt: '2023-11-01' }),
  movie(104, 'Watched Film', 2020, { viewCount: 1, originallyAvailableAt: '2020-01-01', lastViewedAt: Date.now() - 7200000 }) ] } };
const shows = { MediaContainer: { Metadata: [show(201, 'Series Alpha', 2020), show(202, 'Series Beta With A Long Name', 2022)] } };
const episodes = { MediaContainer: { Metadata: [
  { ratingKey: 601, type: 'episode', title: 'Episode One', index: 1, parentIndex: 1, grandparentTitle: 'Series Alpha',
    grandparentThumb: '', duration: 2700000, summary: '', thumb: '', viewOffset: 0, addedAt: Date.now() - 10,
    librarySectionID: 2, Media: [{ videoResolution: '1080' }] }] } };

const M = { deck: 'ok', tv: 'ok', movie: 'ok', doc: 'ok' };
const REQS = [];
function finish(res, mode, body) {
  if (res.destroyed || res.writableEnded) return;
  try {
    let status = 200;
    if (mode === '500') { status = 500; body = { error: 'internal' }; }
    else if (mode === '404') { status = 404; body = { error: 'nf' }; }
    res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body));
  } catch (e) {}
}
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const p = req.url.split('?')[0]; const q = req.url.split('?')[1] || '';
  REQS.push({ method: req.method, path: p });
  if (p === '/plex/library/sections') return finish(res, 'ok', sections);
  if (p === '/plex/library/onDeck') return finish(res, M.deck, onDeck);
  if (p === '/plex/library/sections/1/all') return finish(res, M.movie, movies);
  if (p === '/plex/library/sections/3/all') return finish(res, 'ok', movies);
  if (p === '/plex/library/sections/4/all') return finish(res, M.doc, movies);
  if (p === '/plex/library/sections/2/all') return finish(res, M.tv, (q.indexOf('type=4') > -1 ? episodes : shows));
  if (p === '/plex/hubs/search') return finish(res, 'ok', { MediaContainer: { Hub: [{ type: 'movie', Metadata: [movie(101, 'Movie One', 2021)] }] } });
  return finish(res, 'ok', { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9352, dir = path.join(process.cwd(), '.vgb');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(expression) { const m = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const ro = m.result && m.result.result; return ro ? ro.value : undefined; }
async function nav(u) { await send('Page.navigate', { url: u }); await sleep(1500); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(name) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', name); } }
const RESULTS = [];
function log(id, status, evidence) { RESULTS.push({ id, status, evidence }); console.log(`[${status}] ${id} :: ${evidence}`); }
const BUILTIN = ["continue", "nextEpisodes", "movies", "shows", "episodes", "released", "played", "unwatchedMovies", "unwatchedShows", "recommendedMovies", "recommendedShows"];
function bEnt(keys, hiddenMap) { return keys.map(k => ({ id: "b:" + k, kind: "builtin", key: k, hidden: !!(hiddenMap && hiddenMap[k]) })); }
function cEnt(refs, hiddenMap) { return refs.map(r => ({ id: "c:" + r, kind: "custom", ref: String(r), hidden: !!(hiddenMap && hiddenMap[r]) })); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');

  async function fresh(prefsObj) {
    await nav(PLEX); await sleep(400);
    const prefsJs = prefsObj ? `localStorage.setItem('plexla.prefs', ${JSON.stringify(JSON.stringify(prefsObj))});` : `localStorage.removeItem('plexla.prefs');`;
    await ev(`localStorage.clear(); localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}'); ${prefsJs}`);
    await nav(PLEX); await sleep(2200);
  }
  async function saved() { return ev(`(function(){try{var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return p.arrangement||[];}catch(e){return [];}})()`); }
  async function order() { return ev(`Array.from(document.querySelectorAll('#homeRows .section-head h2')).map(function(h){return h.innerText.trim()})`); }
  async function openCust() { await ev(`document.querySelector('#customizeBtn').click()`); await sleep(350); }
  async function clickArr(attr, val) { return ev(`(function(){var b=document.querySelector('[data-arr-${attr}="${val}"]'); if(b){b.click(); return 'ok';} return 'none';})()`); }
  async function prefField(name) { return ev(`(function(){try{return JSON.parse(localStorage.getItem('plexla.prefs')||'{}')[${JSON.stringify(name)}];}catch(e){return undefined;}})()`); }
  function ids(arr) { return arr.map(e => e.id); }

  await setV(1180, 919);

  // ===== B01 legacy migration =====
  const legacy = {
    sections: ["shows", "movies", "continue", "nextEpisodes", "episodes", "released", "played", "unwatchedMovies", "unwatchedShows", "recommendedMovies", "recommendedShows"],
    hiddenSections: ["continue"],
    customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "My Movies", hidden: false },
      { id: "crB", libKey: "4", mode: "unwatched", title: "Docs", hidden: true }],
    spotlight: false, posterSize: "large", density: "compact", pinned: ["1"], spotlightSource: "recent"
  };
  await fresh(legacy);
  let a1 = await saved();
  const b01ok = a1[0] && a1[0].id === "b:shows" && a1[1] && a1[1].id === "b:movies" &&
    a1.some(e => e.id === "b:continue" && e.hidden) && a1.some(e => e.id === "c:crA") && a1.some(e => e.id === "c:crB" && e.hidden) &&
    (await prefField('spotlight')) === false && (await prefField('posterSize')) === 'large' && (await prefField('density')) === 'compact';
  log('B01 legacy migration', b01ok ? 'PASS' : 'FAIL', `order=${ids(a1).slice(0, 6).join(',')}...; spotlight=${await prefField('spotlight')} poster=${await prefField('posterSize')}`);
  await nav(PLEX); await sleep(1200);
  await nav(PLEX); await sleep(1200);
  const a1b = await saved();
  const b01dup = a1b.length === a1.length && new Set(a1b.map(e => e.id)).size === a1b.length;
  log('B01 idempotent (no dupes)', b01dup ? 'PASS' : 'FAIL', `len=${a1b.length} unique=${new Set(a1b.map(e => e.id)).size}`);

  // ===== B02 move custom above built-in =====
  // arrangement: continue, crA, nextEpisodes, ... ; move crA up once -> above continue
  await fresh({ customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "My Movies" }],
    arrangement: [{ id:'b:continue', kind:'builtin', key:'continue', hidden:false }, { id:'c:crA', kind:'custom', ref:'crA', hidden:false }, ...bEnt(["nextEpisodes","movies","shows","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  await openCust();
  const c1 = await clickArr('up', 'c:crA'); await sleep(700);
  const a2 = await saved(); const o2 = await order();
  log('B02 move custom above built-in', (c1 === 'ok' && a2[0].id === 'c:crA' && a2[1].id === 'b:continue') ? 'PASS' : 'FAIL', `click=${c1} first3=${ids(a2).slice(0,3).join(',')} rendered=${o2.slice(0,3).join('|')}`);

  // ===== B03 move built-in below custom =====
  await fresh({ customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "My Movies" }],
    arrangement: [{ id:'b:movies', kind:'builtin', key:'movies', hidden:false }, { id:'c:crA', kind:'custom', ref:'crA', hidden:false }, { id:'b:continue', kind:'builtin', key:'continue', hidden:false }, ...bEnt(["nextEpisodes","shows","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  await openCust();
  const c3 = await clickArr('down', 'b:movies'); await sleep(700);
  const a3 = await saved(); const o3 = await order();
  log('B03 move built-in below custom', (c3 === 'ok' && a3[0].id === 'c:crA' && a3[1].id === 'b:movies') ? 'PASS' : 'FAIL', `click=${c3} first3=${ids(a3).slice(0,3).join(',')} rendered=${o3.slice(0,3).join('|')}`);

  // ===== B04 multiple custom rows incl. two same library =====
  const custom4 = [{ id: "cr1", libKey: "1", mode: "recent", title: "Arabic Recent" },
    { id: "cr2", libKey: "1", mode: "unwatched", title: "Arabic Unwatched" },
    { id: "cr3", libKey: "4", mode: "recent", title: "Docs Recent" }];
  await fresh({ customRows: custom4,
    arrangement: [...bEnt(["continue"]), { id:'c:cr1', kind:'custom', ref:'cr1', hidden:false }, ...bEnt(["movies"]), { id:'c:cr2', kind:'custom', ref:'cr2', hidden:false }, { id:'c:cr3', kind:'custom', ref:'cr3', hidden:false }, ...bEnt(["shows","nextEpisodes","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  const o4 = await order(); const a4 = await saved();
  const b04ok = o4.indexOf('Arabic Recent') > -1 && o4.indexOf('Arabic Unwatched') > -1 && o4.indexOf('Docs Recent') > -1 &&
    o4.indexOf('Arabic Recent') < o4.indexOf('Recently Added Movies') && o4.indexOf('Arabic Unwatched') > o4.indexOf('Recently Added Movies');
  log('B04 multiple custom rows', b04ok ? 'PASS' : 'FAIL', `rendered=${o4.join(' | ')}`);

  // ===== B05 hide and restore =====
  await fresh({ customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "My Movies" }],
    arrangement: [...bEnt(["continue","movies"]), { id:'c:crA', kind:'custom', ref:'crA', hidden:false }, ...bEnt(["nextEpisodes","shows","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  let aPre = await saved(); const idxPre = ids(aPre).indexOf('c:crA');
  await openCust();
  const ch = await clickArr('hide', 'c:crA'); await sleep(700);
  let aHid = await saved(); const oHid = await order();
  const hidOk = (aHid.find(e => e.id === 'c:crA') || {}).hidden === true && ids(aHid).indexOf('c:crA') === idxPre && oHid.indexOf('My Movies') === -1;
  const cs = await clickArr('hide', 'c:crA'); await sleep(700);
  let aShow = await saved(); const oShow = await order();
  const showOk = (aShow.find(e => e.id === 'c:crA') || {}).hidden === false && ids(aShow).indexOf('c:crA') === idxPre && oShow.indexOf('My Movies') > -1;
  log('B05 hide preserves position', hidOk ? 'PASS' : 'FAIL', `hid=${hidOk} idx=${idxPre} renderedHas=${oHid.indexOf('My Movies') > -1}`);
  log('B05 restore to position', showOk ? 'PASS' : 'FAIL', `show=${showOk} idx=${ids(aShow).indexOf('c:crA')} renderedHas=${oShow.indexOf('My Movies') > -1}`);

  // ===== B06 rename =====
  await fresh({ customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "Old Title" }],
    arrangement: [...bEnt(["continue","movies"]), { id:'c:crA', kind:'custom', ref:'crA', hidden:false }, ...bEnt(["nextEpisodes","shows","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  const aBefore6 = await saved(); const pos6 = ids(aBefore6).indexOf('c:crA');
  await openCust();
  await clickArr('edit', 'crA'); await sleep(300);
  await ev(`(function(){var i=document.querySelector('#arrEditTitle'); i.value='Renamed Row'; document.querySelector('#arrEditSave').click(); return 'ok';})()`);
  await sleep(900);
  const o6 = await order(); const a6 = await saved();
  const b06ok = (await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');var r=(p.customRows||[]).find(function(x){return x.id==='crA'});return r&&r.title;})()`)) === 'Renamed Row' &&
    ids(a6).indexOf('c:crA') === pos6 && o6.indexOf('Renamed Row') > -1;
  log('B06 rename preserves identity/position', b06ok ? 'PASS' : 'FAIL', `renderedHas=${o6.indexOf('Renamed Row') > -1} pos=${pos6}->${ids(a6).indexOf('c:crA')}`);

  // ===== B07 change library and mode =====
  await fresh({ customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "Row A" }],
    arrangement: [...bEnt(["continue","movies"]), { id:'c:crA', kind:'custom', ref:'crA', hidden:false }, ...bEnt(["nextEpisodes","shows","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  const aBefore7 = await saved(); const pos7 = ids(aBefore7).indexOf('c:crA');
  await openCust();
  await clickArr('edit', 'crA'); await sleep(300);
  await ev(`(function(){document.querySelector('#arrEditLib').value='4'; document.querySelector('#arrEditMode').value='unwatched'; document.querySelector('#arrEditSave').click(); return 'ok';})()`);
  await sleep(900);
  const a7 = await saved();
  const crA7 = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');var r=(p.customRows||[]).find(function(x){return x.id==='crA'});return r?{lib:r.libKey,mode:r.mode}:null;})()`);
  const b07ok = crA7 && String(crA7.lib) === '4' && crA7.mode === 'unwatched' && ids(a7).indexOf('c:crA') === pos7;
  log('B07 change lib/mode keeps position', b07ok ? 'PASS' : 'FAIL', `lib=${crA7 && crA7.lib} mode=${crA7 && crA7.mode} pos=${pos7}->${ids(a7).indexOf('c:crA')}`);

  // ===== B08 persistence after refresh =====
  const distinctArr = [...bEnt(["shows"]), { id:'c:crA', kind:'custom', ref:'crA', hidden:false }, ...bEnt(["movies","continue"]), { id:'c:crB', kind:'custom', ref:'crB', hidden:false }, ...bEnt(["nextEpisodes","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])];
  await fresh({ customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "First Custom" }, { id: "crB", libKey: "4", mode: "recent", title: "Second Custom" }], arrangement: distinctArr });
  const o8a = await order(); const a8a = await saved();
  await nav(PLEX); await sleep(1600);
  const o8b = await order(); const a8b = await saved();
  const b08ok = JSON.stringify(ids(a8a)) === JSON.stringify(ids(a8b)) && JSON.stringify(o8a) === JSON.stringify(o8b) && o8a[0] === 'Recently Added TV Shows' && o8a[1] === 'First Custom';
  log('B08 persistence after refresh', b08ok ? 'PASS' : 'FAIL', `orderStable=${JSON.stringify(o8a) === JSON.stringify(o8b)} first2=${o8a.slice(0,2).join('|')}`);

  // ===== B09 viewport transitions =====
  await setV(1920, 1140); await sleep(500); const a9a = await saved();
  await setV(1180, 919); await sleep(500); const a9b = await saved();
  await setV(390, 844); await sleep(500); const a9c = await saved();
  const b09ok = JSON.stringify(ids(a9a)) === JSON.stringify(ids(a9b)) && JSON.stringify(ids(a9b)) === JSON.stringify(ids(a9c));
  log('B09 viewport transitions', b09ok ? 'PASS' : 'FAIL', `stable=${b09ok}`);
  await setV(1180, 919);

  // ===== B10 sidebar independence =====
  await fresh({ pinned: ["1"], customRows: [{ id: "crD", libKey: "4", mode: "recent", title: "Docs Row" }],
    arrangement: [...bEnt(["continue","movies"]), { id:'c:crD', kind:'custom', ref:'crD', hidden:false }, ...bEnt(["nextEpisodes","shows","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  const o10 = await order(); const a10 = await saved();
  const b10ok = o10.indexOf('Docs Row') > -1 && a10.some(e => e.id === 'c:crD' && !e.hidden);
  log('B10 sidebar unpin independence', b10ok ? 'PASS' : 'FAIL', `renderedHas=${o10.indexOf('Docs Row') > -1} pinned=${JSON.stringify(await prefField('pinned'))}`);

  // ===== B11 remove custom row (no deletion request) =====
  REQS.length = 0;
  await fresh({ customRows: [{ id: "crA", libKey: "4", mode: "recent", title: "To Remove" }],
    arrangement: [...bEnt(["continue","movies"]), { id:'c:crA', kind:'custom', ref:'crA', hidden:false }, ...bEnt(["nextEpisodes","shows","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  REQS.length = 0;
  await openCust(); const cr = await clickArr('rm', 'crA'); await sleep(900);
  const a11 = await saved(); const p11 = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return (p.customRows||[]).length;})()`);
  const destructive = REQS.filter(r => r.method === 'DELETE' || /delete/i.test(r.path));
  const b11ok = !a11.some(e => e.id === 'c:crA') && p11 === 0 && destructive.length === 0;
  log('B11 remove row, no media deletion', b11ok ? 'PASS' : 'FAIL', `click=${cr} customRows=${p11} destructiveReq=${destructive.length}`);

  // ===== B12 restore defaults =====
  await fresh({ spotlight: false, posterSize: "large", pinned: ["1"], customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "Keep Me" }],
    arrangement: [...bEnt(["shows"]), { id:'c:crA', kind:'custom', ref:'crA', hidden:true }, ...bEnt(["movies"])] });
  await openCust();
  await ev(`document.querySelector('#restoreDefaults').click()`); await sleep(900);
  const a12 = await saved();
  const firstBuiltins = a12.slice(0, 3).map(e => e.id).join(',');
  const allVisible = a12.filter(e => e.kind === 'builtin').every(e => !e.hidden);
  const b12ok = firstBuiltins === 'b:continue,b:nextEpisodes,b:movies' && allVisible && a12.some(e => e.id === 'c:crA' && !e.hidden) &&
    (await prefField('spotlight')) === false && (await prefField('posterSize')) === 'large';
  log('B12 restore defaults (non-destructive)', b12ok ? 'PASS' : 'FAIL', `first3=${firstBuiltins} allVisible=${allVisible} spotlight=${await prefField('spotlight')} keepsCustom=${a12.some(e => e.id === 'c:crA')}`);

  // ===== Regression: failed custom row between two successful built-ins =====
  M.doc = '500';
  await fresh({ customRows: [{ id: "crF", libKey: "4", mode: "recent", title: "Failing Docs" }],
    arrangement: [...bEnt(["movies"]), { id:'c:crF', kind:'custom', ref:'crF', hidden:false }, ...bEnt(["shows","continue"]), ...bEnt(["nextEpisodes","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  const oR = await order(); const aR = await saved();
  const rowErr = await ev(`(function(){var el=document.querySelector('#crow-crF');return el?el.innerText:'';})()`);
  const regOk = oR[0] === 'Recently Added Movies' && oR[1] === 'Failing Docs' && oR[2] === 'Recently Added TV Shows' &&
    (rowErr.indexOf('Couldn') > -1) && ids(aR)[1] === 'c:crF';
  log('REG failed row between built-ins', regOk ? 'PASS' : 'FAIL', `order=${oR.slice(0,3).join('|')} err=${rowErr.indexOf('Couldn') > -1} posKept=${ids(aR)[1] === 'c:crF'}`);
  M.doc = 'ok';
  await ev(`(function(){var b=document.querySelector('#crow-crF [data-retry-home]');if(b){b.click();return 'ok';}return 'none';})()`);
  await sleep(1600);
  const rowAfter = await ev(`(function(){var el=document.querySelector('#crow-crF');return el?el.innerText:'(none)';})()`);
  const aR2 = await saved();
  const regOk2 = rowAfter.indexOf('Movie One') > -1 && JSON.stringify(ids(aR2)) === JSON.stringify(ids(aR));
  log('REG retry restores row, order unchanged', regOk2 ? 'PASS' : 'FAIL', `recovered=${rowAfter.indexOf('Movie One') > -1} orderSame=${JSON.stringify(ids(aR2)) === JSON.stringify(ids(aR))}`);

  // ===== Fresh 11-viewport sweep + arrangement control accessibility =====
  M.doc = 'ok';
  const VPS = [[1920,1140],[1920,1079],[1180,980],[1180,919],[1366,768],[1024,768],[773,601],[768,1024],[390,844],[844,390],[320,568]];
  for (const [w, h] of VPS) {
    await setV(w, h);
    await fresh({ customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "Viewport Row" }],
      arrangement: [...bEnt(["continue","movies"]), { id:'c:crA', kind:'custom', ref:'crA', hidden:false }, ...bEnt(["nextEpisodes","shows","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
    await openCust();
    const m = await ev(`(function(){var de=document.documentElement;var rows=document.querySelectorAll('#arrangeList .arr-row');var ups=document.querySelectorAll('#arrangeList [data-arr-up]');var hides=document.querySelectorAll('#arrangeList [data-arr-hide]');var vis=0;rows.forEach(function(r){var b=r.querySelector('[data-arr-up]');if(b&&b.getBoundingClientRect().width>0)vis++;});return {sw:de.scrollWidth,iw:window.innerWidth,rows:rows.length,ups:ups.length,hides:hides.length,visibles:vis};})()`);
    const overflow = m.sw - m.iw;
    const ok = overflow <= 1 && m.rows >= 3 && m.ups >= 1 && m.hides >= 1 && m.visibles === m.rows;
    log('VIEWPORT ' + w + 'x' + h, ok ? 'PASS' : 'FAIL', `overflow=${overflow} rows=${m.rows} ups=${m.ups} hides=${m.hides} visibleControls=${m.visibles}/${m.rows}`);
    if (w === 1180 && h === 919) await shot('b-arrange-1180x919');
    if (w === 390 && h === 844) await shot('b-arrange-390x844');
    if (w === 844 && h === 390) await shot('b-arrange-844x390');
  }

  // ===== Evidence screenshots: interleaved arrangement + homepage =====
  await setV(1180, 919);
  await fresh({ customRows: [{ id: "crA", libKey: "1", mode: "recent", title: "Arabic Movies — Recent" }, { id: "crB", libKey: "4", mode: "unwatched", title: "Unwatched Documentaries" }],
    arrangement: [...bEnt(["shows"]), { id:'c:crA', kind:'custom', ref:'crA', hidden:false }, ...bEnt(["movies","continue"]), { id:'c:crB', kind:'custom', ref:'crB', hidden:false }, ...bEnt(["nextEpisodes","episodes","released","played","unwatchedMovies","unwatchedShows","recommendedMovies","recommendedShows"])] });
  await shot('b-home-interleaved-1180x919');
  await openCust(); await shot('b-arrange-interleaved-1180x919');
  await clickArr('edit', 'crA'); await sleep(300); await shot('b-edit-row-1180x919');

  chrome.kill(); server.close();
  console.log('\n=== RESULTS JSON ===');
  console.log(JSON.stringify(RESULTS, null, 1));
  console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
