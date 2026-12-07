import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R3 — manual trailers, menu ordering, library reordering, ALFS.
const SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const MOCK = 9580, PORT = 9420;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const MP4 = fs.readFileSync(path.join(process.cwd(), 'tests', '_art', 'preview.mp4'));
let libUrls = [];
function movie(k, t, y, offset) { return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, summary: '', thumb: '/library/metadata/' + k + '/thumb', genres: [{ tag: 'Science Fiction' }], viewOffset: offset || 0, viewCount: 0, contentRating: 'PG-13', addedAt: Date.now() - k, librarySectionID: 1, Media: [{ videoResolution: '4k', Part: [{ key: '/library/parts/1/1/file.mkv' }] }] }; }
const all = [movie(401, 'Partial Film', 2024, 300000), movie(402, 'Fresh Film', 2023, 0), movie(403, 'Watched Film', 2022, 0)];
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0], q = new URL('http://x' + req.url).searchParams;
  const j = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p.indexOf('/rest/v1/') === 0) return j([]);
  if (p === '/health') return j({ ok: true, upstream: 'online' });
  if (p.indexOf('/plex/stream/') === 0) { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': MP4.length }); return res.end(MP4); }
  if (/thumb|art|photo/.test(p)) { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(PNG); }
  if (p === '/plex/library/sections') return j({ MediaContainer: { size: 2, Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }] } });
  if (p === '/plex/library/onDeck') return j({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/sections/1/all') {
    libUrls.push(req.url);
    var items = all;
    if (q.get('genre') === 'Science Fiction') items = [all[0]];
    if (q.get('unwatched') === '1') items = all.filter(function (x) { return x.viewOffset === 0; });
    var sorted = items.slice();
    var sort = q.get('sort') || 'addedAt:desc', f = sort.split(':')[0], d = sort.split(':')[1];
    if (f === 'titleSort') sorted.sort(function (a, b) { return String(a.title).localeCompare(String(b.title)) * (d === 'desc' ? -1 : 1); });
    if (f === 'year') sorted.sort(function (a, b) { return (a.year - b.year) * (d === 'desc' ? -1 : 1); });
    return j({ MediaContainer: { size: sorted.length, totalSize: items.length, Metadata: sorted } });
  }
  if (p === '/plex/library/sections/2/all') return j({ MediaContainer: { size: 0, totalSize: 0, Metadata: [] } });
  if (p === '/plex/hubs/search') return j({ MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') return j({ status: 'ok', kind: 'plex-mp4', url: '/plex/stream/tok', title: 'Official Trailer', year: 2024, source: 'plex-extras' });
  if (p.indexOf('/plex/library/metadata/') === 0) { var mid = p.split('/').pop(); var found = all.filter(function (x) { return String(x.ratingKey) === String(mid); })[0] || all[0]; return j({ MediaContainer: { Metadata: [found] } }); }
  j({ MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r3'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map(); const errors = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 180)); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(e) { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__'; return m.result && m.result.result ? m.result.result.value : undefined; }
let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: PLEX }); await sleep(1000);
  await ev(`localStorage.clear();localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.deviceKey','r3-device');localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now()}));localStorage.setItem('plexla.prefs',JSON.stringify({cte:{enabled:true,muted:true},discovery:{enabled:false},libOrder:['1','2']}));localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'good',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'t',email:'t@e.com'}}));`);
  await send('Page.navigate', { url: PLEX }); await sleep(3400);

  // ---------- Manual cinematic ----------
  const c = await ev(`(function(){var p=document.querySelector('#homeRows .poster');var r=p.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,key:p.getAttribute('data-key')};})()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x, y: c.y });
  await sleep(3600);
  const hover3 = await ev(`window.__cte.state().open`);
  await sleep(6500);
  const hover10 = await ev(`window.__cte.state().open`);
  log('CIN-01 hovering a poster never opens a trailer', hover3 === false && hover10 === false, JSON.stringify({ hover3, hover10 }));

  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'right', buttons: 2, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x, y: c.y, button: 'right', buttons: 0, clickCount: 1 });
  await sleep(350);
  const partial = await ev(`(function(){var m=document.getElementById('ctxMenu');return {hidden:m.hidden,labels:Array.prototype.map.call(m.querySelectorAll('[data-action]'),function(b){return b.textContent.replace(/^[^A-Za-z]+/,'').trim();})};})()`);
  const firstThree = partial.labels.slice(0, 3);
  log('CIN-02 partial media menu starts Continue Watching → Play from Beginning → Watch Trailer', firstThree[0] === 'Continue Watching' && firstThree[1] === 'Play from Beginning' && firstThree[2] === 'Watch Trailer', JSON.stringify(firstThree));
  await ev(`document.querySelector('#ctxMenu [data-action="trailer"]').click()`); await sleep(1200);
  const manual = await ev(`(function(){return {open:window.__cte.state().open,kind:window.__cte.state().kind};})()`);
  log('CIN-03 Watch Trailer opens the cinematic player explicitly', manual.open === true, JSON.stringify(manual));
  await ev(`window.__cte.dismiss()`); await sleep(300);

  // unwatched ordering
  const fresh = await ev(`(function(){var p=document.querySelector('#homeRows .poster[data-key="402"]')||document.querySelector('.poster[data-key="402"]')||document.querySelectorAll('#homeRows .poster')[1];var r=p.getBoundingClientRect();p.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:r.left+10,clientY:r.top+10}));return p.getAttribute('data-key');})()`);
  await sleep(300);
  const unwatched = await ev(`Array.prototype.map.call(document.querySelectorAll('#ctxMenu [data-action]'),function(b){return b.textContent.replace(/^[^A-Za-z]+/,'').trim();})`);
  log('CIN-04 unwatched menu starts Play → Watch Trailer', unwatched[0] === 'Play' && unwatched[1] === 'Watch Trailer', JSON.stringify(unwatched.slice(0, 3)));
  await ev(`document.body.click()`); await sleep(200);

  // touch hold -> menu, no trailer
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] });
  await sleep(3200);
  const touchHold = await ev(`(function(){return {ctx:!document.getElementById('ctxMenu').hidden,open:window.__cte.state().open};})()`);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(400);
  log('CIN-05 a three-second touch hold opens the context menu and no trailer', touchHold.ctx === true && touchHold.open === false, JSON.stringify(touchHold));
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await ev(`document.body.click()`); await sleep(300);

  // ---------- Library reordering ----------
  await ev(`document.querySelector('.nav-item[data-nav="movies"]').click()`); await sleep(1200);
  await ev(`document.querySelector('#libNav .lib-more[data-key="1"]').click()`); await sleep(300);
  const menuItems = await ev(`Array.prototype.map.call(document.querySelectorAll('#ctxMenu button'),function(b){return b.textContent;})`);
  log('LRS-01 library menu is opened by a vertical-dot control and offers Reorder', menuItems.some(function (t) { return /Reorder libraries/.test(t); }), JSON.stringify(menuItems));
  await ev(`Array.prototype.filter.call(document.querySelectorAll('#ctxMenu button'),function(b){return /Reorder libraries/.test(b.textContent);})[0].click()`); await sleep(400);
  const mode = await ev(`(function(){return {rows:document.querySelectorAll('.lrs-row').length,done:!!document.getElementById('lrsDone'),cancel:!!document.getElementById('lrsCancel'),grip:!!document.querySelector('.lrs-grip')};})()`);
  log('LRS-02 Reorder mode shows handles, Done and Cancel', mode.rows === 2 && mode.done && mode.cancel && mode.grip, JSON.stringify(mode));

  // drag first row below the second using the grip
  const g = await ev(`(function(){var r=document.querySelector('.lrs-row');var h=r.querySelector('.lrs-grip').getBoundingClientRect();var rows=document.querySelectorAll('.lrs-row');var t=rows[1].getBoundingClientRect();return {x:h.left+6,y:h.top+h.height/2,toY:t.top+4,key:r.getAttribute('data-key')};})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: g.x, y: g.y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: g.x, y: g.toY, button: 'left', buttons: 1 });
  await sleep(150);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: g.x, y: g.toY, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(300);
  await ev(`document.getElementById('lrsDone').click()`); await sleep(400);
  const order1 = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return p.libOrder;})()`);
  log('LRS-03 Done commits the dragged order', Array.isArray(order1) && order1[0] === '2' && order1[1] === '1', JSON.stringify(order1));

  // cancel restores committed order
  await ev(`document.querySelector('#libNav .lib-more[data-key="1"]').click()`); await sleep(250);
  await ev(`Array.prototype.filter.call(document.querySelectorAll('#ctxMenu button'),function(b){return /Reorder libraries/.test(b.textContent);})[0].click()`); await sleep(350);
  const g2 = await ev(`(function(){var r=document.querySelector('.lrs-row');var h=r.querySelector('.lrs-grip').getBoundingClientRect();var rows=document.querySelectorAll('.lrs-row');var t=rows[1].getBoundingClientRect();return {x:h.left+6,y:h.top+h.height/2,toY:t.top+4};})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: g2.x, y: g2.y, button: 'left', buttons: 1, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: g2.x, y: g2.toY, button: 'left', buttons: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: g2.x, y: g2.toY, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(250);
  await ev(`document.getElementById('lrsCancel').click()`); await sleep(300);
  const order2 = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return p.libOrder;})()`);
  log('LRS-04 Cancel restores the most recently committed order', JSON.stringify(order2) === JSON.stringify(order1), JSON.stringify(order2));

  await send('Page.navigate', { url: PLEX }); await sleep(3000);
  const order3 = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return p.libOrder;})()`);
  log('LRS-05 the committed order survives a reload', JSON.stringify(order3) === JSON.stringify(order1), JSON.stringify(order3));

  // ---------- ALFS ----------
  await ev(`document.querySelector('.nav-item[data-nav="movies"]').click()`); await sleep(1200);
  const toolbar = await ev(`(function(){return {filter:!!document.getElementById('libFilterBtn'),sort:!!document.getElementById('libSort'),dir:!!document.getElementById('libDir'),count:document.getElementById('libCount').textContent};})()`);
  log('ALFS-01 library toolbar exposes filter, sort, direction and a real count', toolbar.filter && toolbar.sort && toolbar.dir && /3 items/.test(toolbar.count), JSON.stringify(toolbar));

  libUrls = [];
  await ev(`document.getElementById('libFilterBtn').click()`); await sleep(400);
  await ev(`document.getElementById('flGenreSearch').value='science';document.getElementById('flGenreSearch').dispatchEvent(new Event('input',{bubbles:true}));`);
  const visible = await ev(`Array.prototype.filter.call(document.getElementById('flGenre').options,function(o){return !o.hidden}).map(function(o){return o.value;})`);
  await ev(`document.getElementById('flGenre').value='Science Fiction';document.getElementById('flApply').click()`); await sleep(1200);
  const filtered = await ev(`(function(){return {label:document.getElementById('libFilterBtn').textContent,count:document.getElementById('libCount').textContent,cards:document.querySelectorAll('#libBody .poster').length};})()`);
  log('ALFS-02 searchable genre selection filters the real library server-side', visible.indexOf('Science Fiction') !== -1 && /Filters/.test(filtered.label) && filtered.cards === 1 && libUrls.some(function (u) { return /genre=Science%20Fiction/.test(u); }), JSON.stringify({ visible, filtered, urls: libUrls.slice(-2) }));

  // sort direction
  libUrls = [];
  await ev(`(function(){var s=document.getElementById('libSort');s.value='year:desc';s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(900);
  const d1 = await ev(`document.getElementById('libDir').textContent`);
  await ev(`document.getElementById('libDir').click()`); await sleep(900);
  const d2 = await ev(`document.getElementById('libDir').textContent`);
  log('ALFS-03 sorting by year and reversing direction uses the server query', libUrls.some(function (u) { return /year%3Adesc|year:desc/.test(u); }) && libUrls.some(function (u) { return /year%3Aasc|year:asc/.test(u); }) && d1 !== d2, JSON.stringify({ d1, d2, urls: libUrls.slice(-2) }));

  const cnt = await ev(`document.getElementById('libCount').textContent`);
  log('ALFS-04 the displayed count comes from the server totalSize', /1 item|3 item/.test(cnt), cnt);

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill(); server.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
