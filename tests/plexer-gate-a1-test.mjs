import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Gate A.1 focused verification: A01-A04, A07-A14 request states, Retry recovery,
// outdated-response guard, and a fresh 11-viewport sweep.
const MOCK = 9446, SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexer.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });

// ---- fixture data ----
function movie(k, t, y, extra) {
  return Object.assign({ ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, contentRating: 'PG-13',
    summary: 'A summary for ' + t + '.', thumb: '', art: '', genres: [{ tag: 'Action' }], viewOffset: 0,
    addedAt: Date.now() - k, librarySectionID: 1, viewCount: 0,
    Media: [{ videoResolution: '1080', audioCodec: 'aac' }] }, extra || {});
}
function show(k, t, y) {
  return { ratingKey: k, type: 'show', title: t, year: y, duration: 0, contentRating: 'TV-14', summary: 'Series.',
    thumb: '', art: '', genres: [{ tag: 'Drama' }], addedAt: Date.now() - k, librarySectionID: 2, viewCount: 0,
    childCount: 2, leafCount: 12 };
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
    librarySectionID: 2, Media: [{ videoResolution: '1080' }] },
  { ratingKey: 602, type: 'episode', title: 'Episode Two', index: 2, parentIndex: 1, grandparentTitle: 'Series Alpha',
    grandparentThumb: '', duration: 2700000, summary: '', thumb: '', viewOffset: 0, addedAt: Date.now() - 20,
    librarySectionID: 2, Media: [{ videoResolution: '1080' }] }] } };

// ---- mutable mock state (toggled live from the test) ----
const M = {
  deck: 'ok', deckDelay: 0,
  tv: 'ok', tvDelay: 0,           // section 2 (TV Shows) — full state sweep
  movie: 'ok',                    // section 1 (Movies) — A11 library failure
  doc: 'ok',                      // section 4 (Documentaries) — A12 custom-row failure
};

function bodyFor(sectionKey, q) {
  if (sectionKey === '1' || sectionKey === '3') return movies;
  if (sectionKey === '4') return movies;
  if (sectionKey === '2') return (q.indexOf('type=4') > -1 ? episodes : shows);
  return { MediaContainer: { Metadata: [] } };
}

function finish(res, mode, delayMs, okBody) {
  const done = () => {
    if (res.destroyed || res.writableEnded) return;
    try {
      if (mode === 'reset') { res.socket.destroy(); return; }
      let status = 200, body = okBody;
      if (mode === 'empty') { body = { MediaContainer: { Metadata: [] } }; }
      else if (mode === '401') { status = 401; body = { error: 'unauthorized' }; }
      else if (mode === '403') { status = 403; body = { error: 'forbidden' }; }
      else if (mode === '404') { status = 404; body = { error: 'not found' }; }
      else if (mode === '500') { status = 500; body = { error: 'internal error' }; }
      else if (mode === 'invalid') { status = 200; res.setHeader('Content-Type', 'application/json'); res.end('<<<broken json>>>'); return; }
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(body));
    } catch (e) { /* client may have aborted (timeout) */ }
  };
  if (delayMs > 0) setTimeout(done, delayMs); else done();
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const p = req.url.split('?')[0];
  const q = req.url.split('?')[1] || '';

  if (p === '/plex/library/sections') { finish(res, 'ok', 0, sections); return; }
  if (p === '/plex/library/onDeck') { finish(res, M.deck, M.deck === 'delay' ? M.deckDelay : 0, onDeck); return; }

  if (p === '/plex/library/sections/1/all') { finish(res, M.movie, 0, bodyFor('1', q)); return; }
  if (p === '/plex/library/sections/2/all') { finish(res, M.tv, M.tv === 'delay' ? M.tvDelay : 0, bodyFor('2', q)); return; }
  if (p === '/plex/library/sections/3/all') { finish(res, 'ok', 0, bodyFor('3', q)); return; }
  if (p === '/plex/library/sections/4/all') { finish(res, M.doc, 0, bodyFor('4', q)); return; }

  if (p === '/plex/hubs/search') {
    if (M.searchFail) { finish(res, '500', 0, null); return; }
    const query = decodeURIComponent((q.match(/query=([^&]*)/) || [, ''])[1] || '');
    const delay = query === 'alpha' ? 3000 : (query === 'beta' ? 100 : 0);
    const meta = [{ ratingKey: 9000 + query.length, type: 'movie', title: query + ' Result', year: 2024,
      duration: 5400000, thumb: '', addedAt: Date.now(), viewCount: 0, Media: [{ videoResolution: '1080' }] }];
    finish(res, 'ok', delay, { MediaContainer: { Hub: [{ type: 'movie', Metadata: meta }] } });
    return;
  }

  finish(res, 'ok', 0, { MediaContainer: { Metadata: [], Directory: [] } });
});
server.listen(MOCK, '127.0.0.1');

// ---- headless Chrome via CDP ----
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9349, dir = path.join(process.cwd(), '.v175p');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${dir}`, '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) {
  ws = new WebSocket(u);
  return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => {
    const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; });
}
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(expression) {
  const m = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text };
  const ro = m.result && m.result.result; return ro ? ro.value : undefined;
}
async function nav(u) { await send('Page.navigate', { url: u }); await sleep(1600); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(name) {
  const m = await send('Page.captureScreenshot', { format: 'png' });
  if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', name); }
}
const RESULTS = [];
function log(id, status, evidence) { RESULTS.push({ id, status, evidence }); console.log(`[${status}] ${id} :: ${evidence}`); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');

  async function fresh(prefs) {
    await nav(PLEX); await sleep(500);
    await ev(`localStorage.clear(); localStorage.setItem('plexer.bridge','http://127.0.0.1:${MOCK}'); ${prefs || ''}`);
    await nav(PLEX); await sleep(2400);
  }

  // helper: text of a homepage section by heading
  async function sectionText(heading) {
    return ev(`(function(){var hs=Array.from(document.querySelectorAll('.section'));for(var i=0;i<hs.length;i++){var h=hs[i].querySelector('.section-head h2');if(h&&h.innerText.indexOf(${JSON.stringify(heading)})===0){return hs[i].innerText;}}return '(section not found)';})()`);
  }

  // A01 — populated response renders media
  Object.assign(M, { deck: 'ok', tv: 'ok', movie: 'ok', doc: 'ok' });
  await setV(1180, 919); await fresh('');
  const a01 = await ev(`Array.from(document.querySelectorAll('.section-head h2')).map(function(h){return h.innerText}).join('|')`);
  const a01count = await ev(`document.querySelectorAll('#homeRows .poster, #homeRows .deck-card').length`);
  log('A01 populated', (a01.indexOf('Continue Watching') > -1 && a01count > 0) ? 'PASS' : 'FAIL', `sections=${a01}; mediaCards=${a01count}`);
  await shot('a1-home-1180x919');

  // A02 — successful empty response (TV Shows returns empty 200)
  Object.assign(M, { deck: 'ok', tv: 'empty', movie: 'ok', doc: 'ok' });
  await fresh('');
  const a02 = await sectionText('Recently Added TV Shows');
  const a02empty = (a02.indexOf('No media available') > -1 || a02.indexOf('No items') > -1 || a02 === '(section not found)');
  log('A02 empty', a02empty ? 'PASS' : 'FAIL', JSON.stringify(a02));
  await shot('a1-empty-section-1180x919');

  // A03 — genuine network failure (socket reset) on TV section, movies still render
  Object.assign(M, { deck: 'ok', tv: 'reset', movie: 'ok', doc: 'ok' });
  await fresh('');
  const a03tv = await sectionText('Recently Added TV Shows');
  const a03movies = await sectionText('Recently Added Movies');
  const a03ok = (a03tv.indexOf('Couldn') > -1) && (a03movies.indexOf('Movie One') > -1);
  log('A03 network failure', a03ok ? 'PASS' : 'FAIL', `tv="${a03tv}" moviesHasItems=${a03movies.indexOf('Movie One') > -1}`);
  await shot('a1-network-section-1180x919');

  // A04 — real timeout (delay TV section beyond 12s timeout), then Retry recovers
  Object.assign(M, { deck: 'ok', tv: 'delay', tvDelay: 15000, movie: 'ok', doc: 'ok' });
  await fresh('');
  await sleep(12500); // wait past 12s pmde timeout
  const a04timeout = await sectionText('Recently Added TV Shows');
  const a04hasRetry = await ev(`!!document.querySelector('#homeRows [data-retry-home]')`);
  const a04timeoutOk = a04timeout.indexOf('too long') > -1;
  log('A04 timeout', (a04timeoutOk && a04hasRetry) ? 'PASS' : 'FAIL', `tv="${a04timeout}" retryPresent=${a04hasRetry}`);
  await shot('a1-timeout-section-1180x919');
  // A10 — recovery through actual Retry control
  M.tv = 'ok'; M.tvDelay = 0;
  await ev(`(function(){var b=document.querySelector('#homeRows [data-retry-home]'); if(b){b.click(); return 'clicked';} return 'none';})()`);
  await sleep(2600);
  const a10tv = await sectionText('Recently Added TV Shows');
  log('A10 retry recovers', (a10tv.indexOf('Series Alpha') > -1) ? 'PASS' : 'FAIL', JSON.stringify(a10tv));
  await shot('a1-retry-recovered-1180x919');

  // A07 — unsupported capability (404 on TV section) distinct from empty/network
  Object.assign(M, { deck: 'ok', tv: '404', movie: 'ok', doc: 'ok' });
  await fresh('');
  const a07tv = await sectionText('Recently Added TV Shows');
  const a07ok = a07tv.indexOf('not available on the connected server') > -1;
  log('A07 unsupported', a07ok ? 'PASS' : 'FAIL', JSON.stringify(a07tv));
  await shot('a1-unsupported-section-1180x919');

  // A05/A06/A08 classification on the same section (401 / 403 / invalid)
  for (const [mode, expect, id] of [['401', 'authentication', 'A05'], ['403', 'permission', 'A06'], ['invalid', 'unexpected response', 'A08']]) {
    Object.assign(M, { deck: 'ok', tv: mode, movie: 'ok', doc: 'ok' });
    await fresh('');
    const t = await sectionText('Recently Added TV Shows');
    log(id + ' ' + mode, (t.indexOf(expect) > -1) ? 'PASS' : 'FAIL', JSON.stringify(t));
  }

  // A11 — existing library request failure (Movies library navigation) + Retry
  Object.assign(M, { deck: 'ok', tv: 'ok', movie: '500', doc: 'ok' });
  await fresh('');
  const a11libs = await ev(`Array.from(document.querySelectorAll('.lib-item')).map(function(b){return b.getAttribute('data-key')}).join(',')`);
  const a11click = await ev(`(function(){var b=document.querySelector('.lib-item[data-key="1"]'); if(b){b.click(); return 'clicked';} return 'none';})()`);
  await sleep(1500);
  const a11grid = await ev(`(document.querySelector('#gridWrap')||{}).innerText || ''`);
  const a11retry = await ev(`!!document.querySelector('#gridWrap [data-retry-lib]')`);
  const a11title = await ev(`((document.querySelector('#content .page-title')||{}).innerText||'')`);
  log('A11 library failure', ((a11grid.indexOf('Couldn') > -1 || a11grid.indexOf('HTTP 500') > -1) && a11retry) ? 'PASS' : 'FAIL', `click=${a11click} libs=${a11libs} title="${a11title}" grid="${a11grid}" retry=${a11retry}`);
  await shot('a1-library-error-1180x919');
  M.movie = 'ok';
  await ev(`(function(){var b=document.querySelector('#gridWrap [data-retry-lib]'); if(b){b.click(); return 'clicked';} return 'none';})()`);
  await sleep(1500);
  const a11recover = await ev(`(document.querySelector('#gridWrap')||{}).innerText || ''`);
  log('A11 library retry recovers', (a11recover.indexOf('Movie One') > -1) ? 'PASS' : 'FAIL', JSON.stringify(a11recover.slice(0, 120)));

  // A12 — custom library-row request failure (Documentaries row) + built-in sections unaffected
  Object.assign(M, { deck: 'ok', tv: 'ok', movie: 'ok', doc: '500' });
  await fresh(`localStorage.setItem('plexer.prefs', JSON.stringify({customRows:[{id:'cr-test',libKey:'4',mode:'recent',title:'My Documentaries'}]}));`);
  const a12row = await ev(`(function(){var el=document.querySelector('#crow-cr-test'); return el ? el.innerText : '(not found)';})()`);
  const a12movies = await sectionText('Recently Added Movies');
  log('A12 custom-row failure', ((a12row.indexOf('Couldn') > -1 || a12row.indexOf('HTTP 500') > -1) && (a12movies.indexOf('Movie One') > -1)) ? 'PASS' : 'FAIL', `row="${a12row}" moviesOk=${a12movies.indexOf('Movie One') > -1}`);
  await shot('a1-customrow-error-1180x919');

  // A13 — search request failure (search endpoint 500)
  Object.assign(M, { deck: 'ok', tv: 'ok', movie: 'ok', doc: 'ok' });
  // temporarily force search to fail via a dedicated mode flag
  M.searchFail = true;
  await fresh('');
  await ev(`(function(){var i=document.querySelector('#searchInput'); i.value='something'; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); return 'ok';})()`);
  await sleep(1200);
  const a13 = await ev(`(document.querySelector('#content')||{}).innerText || ''`);
  log('A13 search failure', (a13.indexOf('failed') > -1 || a13.indexOf('Couldn') > -1 || a13.indexOf('HTTP') > -1) ? 'PASS' : 'FAIL', JSON.stringify(a13.slice(0, 120)));
  M.searchFail = false;

  // A14 — outdated search response does not overwrite newer search
  Object.assign(M, { deck: 'ok', tv: 'ok', movie: 'ok', doc: 'ok' });
  await fresh('');
  await ev(`(function(){var i=document.querySelector('#searchInput'); i.value='alpha'; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); i.value='beta'; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); return 'ok';})()`);
  await sleep(3800); // alpha delayed 3s, beta 100ms
  const a14 = await ev(`(function(){var t=(document.querySelector('#content')||{}).innerText||''; return {hasBeta:t.indexOf('beta Result')>-1, hasAlpha:t.indexOf('alpha Result')>-1, text:t.slice(0,160)};})()`);
  log('A14 outdated guard', (a14.hasBeta === true && a14.hasAlpha === false) ? 'PASS' : 'FAIL', JSON.stringify(a14));

  // ---- fresh 11-viewport sweep (populated state) ----
  Object.assign(M, { deck: 'ok', tv: 'ok', movie: 'ok', doc: 'ok' });
  const VPS = [[1920,1140],[1920,1079],[1180,980],[1180,919],[1366,768],[1024,768],[773,601],[768,1024],[390,844],[844,390],[320,568]];
  for (const [w, h] of VPS) {
    await setV(w, h); await fresh('');
    const m = await ev(`(function(){var de=document.documentElement;return {sw:de.scrollWidth, iw:window.innerWidth, hasHome:!!document.querySelector('#homeRows .section'), hasHeader:!!document.querySelector('header'), hasSidebar:!!document.querySelector('#sidebar')};})()`);
    const overflow = m.sw - m.iw;
    const ok = overflow <= 1 && m.hasHome && m.hasHeader;
    log('VIEWPORT ' + w + 'x' + h, ok ? 'PASS' : 'FAIL', `overflow=${overflow}px home=${m.hasHome} header=${m.hasHeader}`);
    if (w === 390 && h === 844) await shot('a1-mobile-390x844');
    if (w === 844 && h === 390) await shot('a1-mobile-844x390');
  }

  // customization panel (custom rows management UI) at primary viewport
  await setV(1180, 919); await fresh(`localStorage.setItem('plexer.prefs', JSON.stringify({customRows:[{id:'cr-a',libKey:'1',mode:'recent',title:'Recently Added Movies (custom)'},{id:'cr-b',libKey:'4',mode:'unwatched',title:'Unwatched Documentaries'}]}));`);
  await ev(`document.querySelector('#customizeBtn').click()`); await sleep(400);
  await shot('a1-customize-1180x919');

  chrome.kill(); server.close();
  console.log('\n=== RESULTS JSON ===');
  console.log(JSON.stringify(RESULTS, null, 1));
  console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
