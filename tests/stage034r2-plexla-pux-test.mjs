import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R2 — PUX functional acceptance: settings, USS, sidebar, posters,
// multi-selection, playlists, middle-button MAA and adaptive chat.
const SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const MOCK = 9572, PORT = 9412;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const MP4 = fs.readFileSync(path.join(process.cwd(), 'tests', '_art', 'preview.mp4'));
function movie(k, t, y) { return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, summary: '', thumb: '/library/metadata/' + k + '/thumb', art: '/library/metadata/' + k + '/art', genres: [{ tag: 'Drama' }], viewOffset: 0, addedAt: Date.now() - k, librarySectionID: 1, Media: [{ videoResolution: '1080', Part: [{ key: '/library/parts/1/1/file.mkv', file: 'file.mkv' }] }] }; }
const movies = { MediaContainer: { Metadata: [movie(101, 'Alpha Film', 2024), movie(102, 'Beta Film', 2020), movie(103, 'Gamma Film', 2019)] } };
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0];
  const j = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/auth/v1/token') return j({ access_token: 'good', refresh_token: 'r2', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 't', email: 't@e.com' } });
  if (p.indexOf('/rest/v1/') === 0) return j([]);
  if (p === '/health') return j({ ok: true, upstream: 'online' });
  if (p.indexOf('/plex/stream/') === 0) { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': MP4.length }); return res.end(MP4); }
  if (/thumb|art|photo/.test(p)) { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(PNG); }
  if (p === '/plex/library/sections') return j({ MediaContainer: { size: 2, Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }] } });
  if (p === '/plex/library/onDeck') return j({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/sections/1/all') return j(movies);
  if (p === '/plex/library/sections/2/all') return j({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/hubs/search') return j({ MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') return j({ status: 'ok', kind: 'plex-mp4', url: '/plex/stream/tok', title: 'Official Trailer', year: 2024, source: 'plex-extras' });
  if (p.indexOf('/plex/library/metadata/') === 0) return j({ MediaContainer: { Metadata: [movie(101, 'Alpha Film', 2024)] } });
  j({ MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r2'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map(); const errors = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 180)); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(e) { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__'; return m.result && m.result.result ? m.result.result.value : undefined; }
let pass = 0, fail = 0;
function log(id, ok, e) { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } }

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: PLEX }); await sleep(1200);
  await ev(`localStorage.clear();localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.deviceKey','r2-device');localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now()}));localStorage.setItem('plexla.prefs',JSON.stringify({cte:{enabled:true,muted:true},discovery:{enabled:false}}));localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'good',refresh_token:'r1',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'t',email:'t@e.com'}}));`);
  await send('Page.navigate', { url: PLEX }); await sleep(3400);

  // ---------- Settings ----------
  await ev(`document.getElementById('settingsBtn').click()`); await sleep(500);
  const set1 = await ev(`(function(){var m=document.getElementById('settingsModal');var sh=m.querySelector('.settings-shell');var r=sh.getBoundingClientRect();var pane=document.getElementById('settingsPane');return {hidden:m.hidden,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight,scroll:pane.scrollHeight>pane.clientHeight,overflow:getComputedStyle(pane).overflowY,cats:document.querySelectorAll('#settingsCats button').length};})()`);
  log('PUX-01 Settings opens in a bounded shell with internal scrolling', set1.hidden === false && set1.w <= set1.vw && set1.h <= set1.vh && set1.cats >= 6 && (set1.overflow === 'auto' || set1.overflow === 'scroll'), JSON.stringify(set1));
  const uss = await ev(`(function(){var sel=document.querySelectorAll('#settingsModal select');var bad=[];Array.prototype.forEach.call(sel,function(s){var wrap=s.parentNode.querySelector('.uss-wrap');var vis=getComputedStyle(s).display!=='none';if(vis|| !wrap)bad.push(s.id);});return {selects:sel.length,bad:bad};})()`);
  log('PUX-02 each setting shows exactly one visible control (native select hidden)', uss.selects > 0 && uss.bad.length === 0, JSON.stringify(uss));
  // switch category and change a value through the visible control
  await ev(`document.querySelector('#settingsCats [data-cat="playback"]').click()`); await sleep(200);
  const paneOn = await ev(`document.querySelector('.settings-pane[data-pane="playback"]').classList.contains('on')`);
  const seg = await ev(`(function(){var w=document.querySelector('.settings-pane[data-pane="playback"] .uss-wrap');var b=w?w.querySelector('.uss-opt'):null;if(!b)return null;b.click();return w.parentNode.querySelector('select').value;})()`);
  await ev(`document.getElementById('settingsSave').click()`); await sleep(300);
  const persisted = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return {pb:p.playback||{},lib:p.libView};})()`);
  log('PUX-03 category navigation and visible-control changes persist', paneOn === true && seg === 'on' && persisted.pb && persisted.pb.autoplayNext === true, JSON.stringify({ paneOn, seg, persisted }));

  // ---------- Sidebar ----------
  const side = await ev(`(function(){var rows=document.querySelectorAll('#libNav .lib-row');var ico=0;var more=[];Array.prototype.forEach.call(rows,function(r){if(r.querySelector('.lib-ico'))ico++;var m=r.querySelector('.lib-more');if(m)more.push(getComputedStyle(m).opacity);});return {rows:rows.length,ico:ico,more:more.slice(0,3),navs:Array.prototype.map.call(document.querySelectorAll('.nav-item[data-nav]'),function(n){return n.textContent.trim();})};})()`);
  // Superseded by Stage 03.8-R1: the owner could not find the library control, so
  // it is now a permanent low-emphasis affordance instead of hover-only. The gate
  // asserts the control exists on every row with a reduced, non-disappearing opacity.
  log('PUX-04 sidebar uses compact icon rows with a visible contextual control',
    side.rows >= 2 && side.ico === side.rows && side.more.length === side.rows && side.more.every((o) => Number(o) > 0 && Number(o) <= 0.5),
    JSON.stringify(side));

  // ---------- Posters and MMS ----------
  const post = await ev(`(function(){var p=document.querySelector('#homeRows .poster');return p?{sel:!!p.querySelector('.poster-sel'),play:!!p.querySelector('.poster-play'),more:!!p.querySelector('.more')}:null;})()`);
  log('PUX-05 posters expose selection, play and contextual controls', !!post && post.sel && post.play && post.more, JSON.stringify(post));
  await ev(`(function(){var b=document.querySelector('#homeRows .poster .poster-sel');b.click();})()`); await sleep(200);
  const sel1 = await ev(`(function(){var bar=document.getElementById('bulkBar');return {hidden:bar.hidden,count:document.getElementById('bulkCount').textContent,selected:document.querySelectorAll('.poster.selected').length};})()`);
  await ev(`(function(){var ps=document.querySelectorAll('#homeRows .poster');if(ps[1])ps[1].querySelector('.poster-sel').click();})()`); await sleep(200);
  const sel2 = await ev(`document.getElementById('bulkCount').textContent`);
  log('PUX-06 first selection opens the bulk toolbar and counts items', sel1.hidden === false && sel1.count === '1' && sel2 === '2', JSON.stringify({ sel1, sel2 }));

  // bulk watchlist
  await ev(`document.querySelector('#bulkBar [data-bulk="watchlist"]').click()`); await sleep(300);
  const wl = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return (p.watchlist||[]).length;})()`);
  log('PUX-07 bulk Watchlist applies to every selected item', wl >= 2, 'watchlist=' + wl);

  // bulk playlist with prompt stub
  await ev(`window.prompt = function(){return 'Road Trip';};`);
  await ev(`(function(){var ps=document.querySelectorAll('#homeRows .poster');ps[0].querySelector('.poster-sel').click();if(ps[1])ps[1].querySelector('.poster-sel').click();})()`); await sleep(250);
  await ev(`document.querySelector('#bulkBar [data-bulk="newpl"]').click()`); await sleep(350);
  const pls = await ev(`(function(){var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');return (p.playlists||[]).map(function(x){return {name:x.name,n:x.items.length};});})()`);
  log('PUX-08 bulk Create Playlist stores the selected items', pls.length === 1 && pls[0].name === 'Road Trip' && pls[0].n === 2, JSON.stringify(pls));

  await ev(`document.querySelector('#bulkBar [data-bulk="clear"]').click()`); await sleep(250);
  const cleared = await ev(`(function(){return {hidden:document.getElementById('bulkBar').hidden,selected:document.querySelectorAll('.poster.selected').length};})()`);
  log('PUX-09 Deselect All clears the selection and toolbar', cleared.hidden === true && cleared.selected === 0, JSON.stringify(cleared));

  // playlists view
  await ev(`document.querySelector('.nav-item[data-nav="playlists"]').click()`); await sleep(500);
  const plView = await ev(`(function(){return {cards:document.querySelectorAll('#plGrid .pl-card').length,name:(document.querySelector('#plGrid .pl-name')||{}).textContent||''};})()`);
  log('PUX-10 Playlists view lists the account-synced playlist', plView.cards === 1 && plView.name === 'Road Trip', JSON.stringify(plView));
  await ev(`document.querySelector('#plGrid .pl-card').click()`); await sleep(400);
  const plItems = await ev(`document.querySelectorAll('#content .poster').length`);
  log('PUX-11 opening a playlist shows its items', plItems >= 2, 'posters=' + plItems);

  // context menu
  await ev(`(function(){var p=document.querySelector('#homeRows .poster')||document.querySelector('.poster');var r=p.getBoundingClientRect();var e=new MouseEvent('contextmenu',{bubbles:true,clientX:r.left+20,clientY:r.top+20});p.dispatchEvent(e);})()`); await sleep(300);
  const ctx = await ev(`(function(){var m=document.getElementById('ctxMenu');var ids=Array.prototype.map.call(m.querySelectorAll('[data-action]'),function(b){return b.getAttribute('data-action');});return {hidden:m.hidden,ids:ids};})()`);
  log('PUX-12 contextual menu exposes Queue and Playlist actions', ctx.hidden === false && ctx.ids.indexOf('queue') !== -1 && ctx.ids.indexOf('pladd') !== -1, JSON.stringify(ctx));
  await ev(`document.body.click()`); await sleep(200);

  // ---------- MAA middle button + AAW ----------
  const dock = await ev(`(function(){var e=document.getElementById('siniPlex');var r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,left:r.left,top:r.top};})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: dock.x, y: dock.y, button: 'middle', buttons: 4, clickCount: 1 });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: dock.x - 200, y: dock.y - 400, button: 'middle', buttons: 4 });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: dock.x - 200, y: dock.y - 400, button: 'middle', buttons: 0, clickCount: 1 });
  await sleep(350);
  const moved = await ev(`(function(){var r=document.getElementById('siniPlex').getBoundingClientRect();return {left:r.left,top:r.top};})()`);
  log('PUX-13 middle-button drag moves the assistant immediately', moved.left <= 20 && Math.abs(moved.top - (dock.top - 400)) < 12, JSON.stringify({ from: dock, to: moved }));

  // move it to the top area, then open the chat: it must open below
  const c1 = await ev(`(function(){var r=document.getElementById('siniPlex').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: c1.x, y: c1.y, button: 'middle', buttons: 4, clickCount: 1 });
  await sleep(100);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 260, y: 140, button: 'middle', buttons: 4 });
  await sleep(100);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 260, y: 140, button: 'middle', buttons: 0, clickCount: 1 });
  await sleep(650);
  await ev(`document.getElementById('siniPlexBtn').click()`); await sleep(500);
  const aawTop = await ev(`window.SEVT_MAA.panel('plexla')`);
  const chatTop = await ev(`(function(){var p=document.getElementById('siniPlexPanel');return {hidden:p.hidden,head:!!p.querySelector('.sini-plex-head'),input:!!p.querySelector('#siniPlexInput'),send:!!p.querySelector('#siniPlexSend')};})()`);
  log('PUX-14 chat opens below a top-positioned assistant and stays inside the viewport', !!aawTop && aawTop.inView && aawTop.side === 'below' && chatTop.hidden === false && chatTop.input && chatTop.send, JSON.stringify({ aawTop, chatTop }));

  // move to bottom-left with the panel open; it must flip above
  await ev(`document.getElementById('siniPlexBtn').click()`); await sleep(200);
  const cur = await ev(`(function(){var r=document.getElementById('siniPlex').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cur.x, y: cur.y, button: 'middle', buttons: 4, clickCount: 1 });
  await sleep(100);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 120, y: 1080, button: 'middle', buttons: 4 });
  await sleep(100);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 120, y: 1080, button: 'middle', buttons: 0, clickCount: 1 });
  await sleep(700);
  await ev(`document.getElementById('siniPlexBtn').click()`); await sleep(500);
  const aawBottom = await ev(`window.SEVT_MAA.panel('plexla')`);
  log('PUX-15 chat flips above a bottom-positioned assistant', !!aawBottom && aawBottom.inView && aawBottom.side === 'above', JSON.stringify(aawBottom));

  // ---------- Back to SEVT ----------
  const back = await ev(`document.getElementById('backSevt').getAttribute('href')`);
  log('PUX-16 Back to SEVT uses the canonical Home address', back === 'https://alzaabixiv.github.io/sevt/', back);

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill(); server.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
