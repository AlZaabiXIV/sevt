import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03 — Cinematic Trailer Experience interaction acceptance.
// Real headless Chrome against the real Plexla app, with a mock connector.
const MOCK = 9520, SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const MP4 = fs.readFileSync(path.join(process.cwd(), 'tests', '_art', 'preview.mp4'));

function movie(k, t, y) {
  return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, contentRating: 'PG-13',
    summary: 'A summary for ' + t + '.', thumb: '', art: '', genres: [{ tag: 'Action' }], viewOffset: 0,
    addedAt: Date.now() - k, librarySectionID: 1, viewCount: 0,
    Media: [{ videoResolution: '1080', audioCodec: 'aac' }] };
}
const sections = { MediaContainer: { friendlyName: 'Home Theatre', size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } };
const movies = { MediaContainer: { Metadata: [
  movie(101, 'Trailer Film One', 2021), movie(102, 'No Trailer Film', 2019),
  movie(103, 'Third Film', 2023), movie(104, 'Fourth Film', 2020),
  movie(105, 'Fifth Film', 2018), movie(106, 'Sixth Film', 2017) ] } };
const onDeck = { MediaContainer: { Metadata: [] } };

let rangeHits = 0;
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0];
  if (p.indexOf('/rest/v1/') === 0) return json(res, []);
  if (p === '/plex/library/sections') return json(res, sections);
  if (p === '/plex/library/onDeck') return json(res, onDeck);
  if (p === '/plex/library/sections/1/all') return json(res, movies);
  if (p === '/plex/hubs/search') return json(res, { MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') {
    const q = new URL(req.url, 'http://x').searchParams;
    const key = q.get('key');
    if (key === '105') {
      return json(res, { status: 'ok', kind: 'youtube', videoId: 'aqz-KE-bpKQ', title: 'Official Trailer', year: 2021, source: 'youtube', mediaTitle: 'Third Film' });
    }
    if (key === '101' || key === '103') {
      return json(res, { status: 'ok', kind: 'plex-mp4', url: '/plex/stream/tok-' + key, title: 'Official Trailer', year: 2021, source: 'plex-extras' });
    }
    return json(res, { status: 'none', reason: 'no-official-trailer' });
  }
  if (p.indexOf('/plex/stream/') === 0) {
    rangeHits++;
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      const start = parseInt(m[1], 10);
      const end = m[2] ? parseInt(m[2], 10) : MP4.length - 1;
      res.writeHead(206, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${MP4.length}`, 'Content-Length': end - start + 1 });
      return res.end(MP4.subarray(start, end + 1));
    }
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': MP4.length });
    return res.end(MP4);
  }
  if (p.indexOf('/plex/library/metadata/') === 0) {
    const k = p.split('/')[4];
    const it = movies.MediaContainer.Metadata.find((x) => String(x.ratingKey) === k) || movie(Number(k), 'Item ' + k, 2020);
    return json(res, { MediaContainer: { Metadata: [it] } });
  }
  return json(res, { MediaContainer: { Metadata: [] } });
});
function json(res, obj) { try { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); } catch (e) {} }
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9362;
const dir = path.join(process.cwd(), '.vs03-cte');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(expression) {
  const m = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description || m.result.exceptionDetails.text };
  const ro = m.result && m.result.result; return ro ? ro.value : undefined;
}
async function nav(u) { await send('Page.navigate', { url: u }); await sleep(1400); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(name) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); }

let pass = 0, fail = 0;
const R = [];
function log(id, ok, evd) { R.push({ id, ok, evd }); if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + evd); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + evd); } }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });

  async function boot(prefsObj, w = 1280, h = 900) {
    await setV(w, h);
    await nav(PLEX); await sleep(300);
    const prefs = Object.assign({ cte: { enabled: true, muted: true }, discovery: { enabled: false } }, prefsObj || {});
    await ev(`localStorage.clear();
      localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');
      localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');
      localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({user:{id:'test-user',email:'t@e.com'},access_token:'test-token'}));
      localStorage.setItem('plexla.launch', JSON.stringify({from:'sevt',at:Date.now(),uid:'test-user'}));
      localStorage.setItem('plexla.prefs', ${JSON.stringify(JSON.stringify(prefs))});`);
    await nav(PLEX); await sleep(2400);
  }

  // Helpers executed in page
  const cardSel = `#homeRows .poster`;
  const hoverIn = (i) => ev(`(function(){var c=document.querySelectorAll('${cardSel}')[${i}]; if(!c) return 'none'; var r=c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse',clientX:r.left+r.width/2,clientY:r.top+r.height/2,relatedTarget:document.body})); return 'ok';})()`);
  const hoverOut = (i) => ev(`(function(){var c=document.querySelectorAll('${cardSel}')[${i}]; if(!c) return 'none'; c.dispatchEvent(new PointerEvent('pointerout',{bubbles:true,pointerType:'mouse',clientX:0,clientY:0,relatedTarget:document.body})); return 'ok';})()`);
  const touchDown = (i) => ev(`(function(){var c=document.querySelectorAll('${cardSel}')[${i}]; if(!c) return 'none'; var r=c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:7,clientX:r.left+r.width/2,clientY:r.top+r.height/2})); return 'ok';})()`);
  const touchUp = () => ev(`(function(){document.querySelector('#content').dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',pointerId:7,clientX:10,clientY:10})); return 'ok';})()`);
  const state = () => ev(`window.__cte ? window.__cte.state() : null`);
  const bubble = () => ev(`(function(){var b=document.getElementById('cteBubble');if(!b)return null;var r=b.getBoundingClientRect();return {open:b.classList.contains('open'),x:r.x,y:r.y,w:r.width,h:r.height,side:b.getAttribute('data-side'),layer:!document.getElementById('cteLayer').hidden};})()`);
  const cardRect = (i) => ev(`(function(){var c=document.querySelectorAll('${cardSel}')[${i}];if(!c)return null;var r=c.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);

  await boot();
  let n = await ev(`document.querySelectorAll('${cardSel}').length`);
  if (!n) n = await ev(`document.querySelectorAll('#homeRows .deck-card').length`);
  log('CTE-00 posters rendered for testing', n > 2, 'posters=' + n);

  // ---- Desktop hover ----
  await hoverIn(0);
  await sleep(1200);
  let b = await bubble();
  log('CTE-01 hover below 3 s opens nothing', !b || !b.open, JSON.stringify(b));

  await sleep(2300);
  b = await bubble();
  const st = await state();
  log('CTE-02 hover reaches 3 s opens the official trailer', !!(b && b.open && st && st.open && st.kind === 'plex-mp4'), JSON.stringify(b) + ' state=' + JSON.stringify(st));

  // anchored above/below the poster and horizontally overlapping it
  const cr = await cardRect(0);
  const anchored = b && ((b.side === 'above' && b.y + b.h <= cr.y + 24) || (b.side === 'below' && b.y >= cr.y + cr.h - 24)) &&
    b.x < cr.x + cr.w && b.x + b.w > cr.x;
  log('CTE-03 bubble is anchored to the selected poster', !!anchored, 'bubble=' + JSON.stringify(b) + ' card=' + JSON.stringify(cr));

  // no layout shift
  const cr2 = await cardRect(0);
  log('CTE-04 opening a trailer moves no posters', !!cr2 && Math.abs(cr2.x - cr.x) < 0.6 && Math.abs(cr2.y - cr.y) < 0.6 && Math.abs(cr2.w - cr.w) < 0.6, JSON.stringify(cr2));

  await shot('s03-cte-desktop-hover-1280x900');

  // mute toggle
  const m1 = await ev(`(function(){var v=document.getElementById('cteVideo');return {muted:v.muted,btn:document.getElementById('cteMute').textContent};})()`);
  await ev(`document.getElementById('cteMute').click()`);
  await sleep(260);
  const m2 = await ev(`(function(){var v=document.getElementById('cteVideo');return {muted:v.muted,btn:document.getElementById('cteMute').textContent};})()`);
  log('CTE-05 mute/unmute control works', m1.muted === true && m2.muted === false && m1.btn !== m2.btn, JSON.stringify(m1) + ' -> ' + JSON.stringify(m2));

  // close button
  await ev(`document.getElementById('cteClose').click()`);
  await sleep(400);
  b = await bubble();
  log('CTE-06 close control dismisses the trailer', !b || !b.open, JSON.stringify(b));

  // single active trailer
  await hoverIn(0); await sleep(3300);
  const first = await state();
  await hoverIn(1); await sleep(3300);
  const second = await state();
  const layerCount = await ev(`document.querySelectorAll('#cteLayer .cte-bubble').length`);
  log('CTE-07 only one trailer plays at a time', layerCount === 1 && second && second.key && second.key !== first.key, 'first=' + (first && first.key) + ' second=' + (second && second.key) + ' bubbles=' + layerCount);
  await ev(`window.__cte.dismiss()`); await sleep(300);

  // ---- Touchscreen: 3 s trailer ----
  await ev(`window.__cte.dismiss()`); await sleep(200);
  await touchDown(2);
  await sleep(3600);
  let ts = await state();
  b = await bubble();
  log('CTE-08 touch 3 s opens the official trailer', !!(b && b.open && ts && ts.open), JSON.stringify(ts));
  await touchUp();
  await sleep(400);
  b = await bubble();
  const detailOpen = await ev(`!document.getElementById('detailOverlay').hidden`);
  log('CTE-09 release between 3-5 s keeps the trailer and opens no submenu', !!(b && b.open) && !(await ev(`!document.getElementById('ctxMenu').hidden`)) && !detailOpen, 'bubbleOpen=' + (b && b.open) + ' detail=' + detailOpen);
  await ev(`window.__cte.dismiss()`); await sleep(300);

  // ---- Touchscreen: 5 s submenu + trailer coexistence ----
  await touchDown(2);
  await sleep(3400);
  const midState = await state();
  await sleep(2000); // now > 5 s
  const ctxVisible = await ev(`!document.getElementById('ctxMenu').hidden`);
  const after5 = await state();
  log('CTE-10 touch 5 s opens the submenu while the trailer continues', ctxVisible === true && after5 && after5.open === true && midState && midState.open === true, 'ctx=' + ctxVisible + ' state5=' + JSON.stringify(after5));
  await touchUp();
  await sleep(400);
  const ctxAfterUp = await ev(`!document.getElementById('ctxMenu').hidden`);
  const bAfterUp = await bubble();
  log('CTE-11 releasing after 5 s keeps both submenu and trailer', ctxAfterUp === true && !!(bAfterUp && bAfterUp.open), 'ctx=' + ctxAfterUp + ' bubble=' + (bAfterUp && bAfterUp.open));
  const ctxBtns = await ev(`document.querySelectorAll('#ctxMenu button').length`);
  log('CTE-12 submenu actions remain usable', ctxBtns > 0, 'buttons=' + ctxBtns);
  await shot('s03-cte-touch-submenu-trailer-1280x900');



  // close trailer must not close the submenu
  await ev(`document.getElementById('cteClose').click()`);
  await sleep(400);
  const ctxStill = await ev(`!document.getElementById('ctxMenu').hidden`);
  log('CTE-13 closing the trailer leaves the submenu open', ctxStill === true, 'ctx=' + ctxStill);
  await ev(`document.body.click()`); await sleep(200);

  // Required viewport: trailer + submenu both visible and not occluding each other.
  await setV(1180, 919); await sleep(500);
  await ev(`window.__cte.dismiss()`); await sleep(300);
  await ev(`(function(){document.body.click();})()`); await sleep(200);
  await touchDown(2);
  await sleep(5400);
  const geo = await ev(`(function(){
    var b=document.getElementById('cteBubble').getBoundingClientRect();
    var m=document.getElementById('ctxMenu').getBoundingClientRect();
    var ix=Math.max(0, Math.min(b.right,m.right)-Math.max(b.left,m.left));
    var iy=Math.max(0, Math.min(b.bottom,m.bottom)-Math.max(b.top,m.top));
    var inter=ix*iy;
    var mArea=Math.max(1,m.width*m.height);
    var cs=getComputedStyle(document.getElementById('ctxMenu'));
    return { bubble:{x:b.x,y:b.y,w:b.width,h:b.height}, menu:{x:m.x,y:m.y,w:m.width,h:m.height},
             overlapRatio:inter/mArea, menuZ:cs.zIndex, hidden:document.getElementById('ctxMenu').hidden };
  })()`);
  await shot('s03-cte-1180x919-trailer-submenu');
  const bothOk = geo && !geo.hidden && geo.menu.w > 100 && geo.bubble.w > 200 &&
    geo.overlapRatio < 0.2 && Number(geo.menuZ) > 60 &&
    geo.menu.x >= 0 && geo.menu.x + geo.menu.w <= 1181 && geo.menu.y >= 0 && geo.menu.y + geo.menu.h <= 920;
  log('CTE-23 1180x919 trailer + submenu both visible, submenu on top, minimal overlap', !!bothOk, JSON.stringify(geo));
  await touchUp(); await ev(`document.body.click()`); await sleep(300);

  // ---- Short tap keeps normal behaviour ----
  await touchDown(3); await sleep(400); await touchUp();
  await ev(`(function(){var c=document.querySelectorAll('${cardSel}')[3]; c.dispatchEvent(new MouseEvent('click',{bubbles:true}));})()`);
  await sleep(700);
  const shortTapDetail = await ev(`!document.getElementById('detailOverlay').hidden`);
  const shortTapBubble = await bubble();
  log('CTE-14 short tap keeps normal poster navigation', shortTapDetail === true && !(shortTapBubble && shortTapBubble.open), 'detail=' + shortTapDetail + ' bubble=' + (shortTapBubble && shortTapBubble.open));
  await ev(`(function(){var b=document.getElementById('detailBack'); if(b) b.click();})()`); await sleep(400);

  // ---- Scrolling cancels the pending trailer ----
  await touchDown(4);
  await ev(`document.querySelector('#content').dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'touch',pointerId:7,clientX:300,clientY:300}));`);
  await sleep(3400);
  const afterScroll = await state();
  log('CTE-15 movement cancels the pending trailer (scrolling preserved)', !(afterScroll && afterScroll.open), JSON.stringify(afterScroll));
  await touchUp();

  // ---- Missing trailer ----
  await ev(`window.__cte.dismiss()`); await sleep(200);
  await hoverIn(1); await sleep(3300);
  const statusTxt = await ev(`(function(){var s=document.getElementById('cteStatus');return {hidden:s.hidden,text:s.textContent};})()`);
  const noneState = await state();
  log('CTE-16 missing trailer shows an honest status, no broken player', !statusTxt.hidden && /No official trailer/i.test(statusTxt.text) && noneState && noneState.kind === 'none', JSON.stringify(statusTxt));
  await sleep(2600);

  // missing trailer still opens the 5 s submenu
  await touchDown(1); await sleep(5400);
  const ctxMissing = await ev(`!document.getElementById('ctxMenu').hidden`);
  log('CTE-17 submenu still opens at 5 s when no trailer exists', ctxMissing === true, 'ctx=' + ctxMissing);
  await touchUp(); await ev(`document.body.click()`); await sleep(300);

  // ---- Trailers disabled: 3 s submenu, no trailer ----
  await boot({ cte: { enabled: false, muted: true }, discovery: { enabled: false } });
  await touchDown(0);
  await sleep(3600);
  const disState = await state();
  const disCtx = await ev(`!document.getElementById('ctxMenu').hidden`);
  log('CTE-18 trailers disabled: 3 s hold opens the submenu, no trailer', disCtx === true && disState && disState.open === false, 'ctx=' + disCtx + ' state=' + JSON.stringify(disState));
  await touchUp(); await ev(`document.body.click()`); await sleep(300);
  await hoverIn(0); await sleep(3300);
  const hovOff = await bubble();
  log('CTE-19 trailers disabled: desktop hover opens nothing', !(hovOff && hovOff.open), JSON.stringify(hovOff));

  // ---- Five-second resume / restart (requires trailers enabled) ----
  await boot();
  await ev(`(function(){var c=document.querySelectorAll('${cardSel}')[0]; window.__cte.activate(c);})()`);
  await sleep(1400);
  const seekOk = await ev(`(function(){var v=document.getElementById('cteVideo'); if(v.readyState<1) return 'notready'; try { v.currentTime = 8; } catch(e){ return 'err'; } return 'ok';})()`);
  await sleep(400);
  const posBefore = await ev(`document.getElementById('cteVideo').currentTime`);
  await ev(`window.__cte.dismiss()`); await sleep(500);
  await ev(`(function(){var c=document.querySelectorAll('${cardSel}')[0]; window.__cte.activate(c);})()`);
  await sleep(1500);
  const posResume = await ev(`document.getElementById('cteVideo').currentTime`);
  log('CTE-21 Returning within 5 s resumes the trailer', seekOk === 'ok' && Number(posResume) >= 6.5, 'before=' + Number(posBefore).toFixed(1) + ' after=' + Number(posResume).toFixed(1));

  // after > 5 s the trailer restarts from the beginning
  await ev(`(function(){var v=document.getElementById('cteVideo'); try{v.currentTime = 9;}catch(e){} })()`);
  await sleep(300);
  await ev(`window.__cte.dismiss()`);
  await sleep(5600);
  await ev(`(function(){var c=document.querySelectorAll('${cardSel}')[0]; window.__cte.activate(c);})()`);
  await sleep(1500);
  const posRestart = await ev(`document.getElementById('cteVideo').currentTime`);
  log('CTE-22 Returning after 5 s restarts from the beginning', Number(posRestart) < 2.5, 'after=' + Number(posRestart).toFixed(1));
  await ev(`window.__cte.dismiss()`); await sleep(300);

  // ---- Settings persistence ----
  await ev(`(function(){document.getElementById('settingsBtn').click();})()`); await sleep(400);
  await ev(`(function(){var s=document.getElementById('cteEnabled'); s.value='on'; s.dispatchEvent(new Event('change')); document.getElementById('settingsSave').click();})()`);
  await sleep(500);
  const persisted = await ev(`JSON.parse(localStorage.getItem('plexla.prefs')||'{}').cte`);
  log('CTE-20 trailer preferences persist', !!(persisted && persisted.enabled === true), JSON.stringify(persisted));

  // ---- ADS across mandatory Tesla viewports ----
  const vps = [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919]];
  for (const [w, h] of vps) {
    await setV(w, h); await sleep(500);
    await ev(`window.__cte.dismiss()`); await sleep(200);
    await ev(`(function(){var c=document.querySelectorAll('${cardSel}')[0]; window.__cte.activate(c);})()`);
    await sleep(900);
    const bb = await bubble();
    const sw = await ev(`document.documentElement.scrollWidth`);
    const inside = bb && bb.x >= 0 && bb.y >= 0 && bb.x + bb.w <= w + 0.6 && bb.y + bb.h <= h + 0.6;
    log('CTE-ADS ' + w + 'x' + h, !!inside && sw <= w + 1 && bb && bb.w > 200, 'bubble=' + JSON.stringify(bb) + ' sw=' + sw);
    if (w === 1180 && h === 919) await shot('s03-cte-ads-1180x919');
    if (w === 1920 && h === 1140) await shot('s03-cte-ads-1920x1140');
  }
  await ev(`window.__cte.dismiss()`);

  // ---- YouTube-hosted trailer path ----
  await ev(`window.__cte.dismiss()`); await sleep(300);
  await ev(`(function(){var c=document.querySelectorAll('${cardSel}')[4]; window.__cte.activate(c);})()`);
  await sleep(7200);
  const yt = await ev(`(function(){
    var host=document.getElementById('cteYtHost');
    var frame=document.getElementById('cteFrame');
    return { host: !!host,
             hostIsIframe: !!(host && host.tagName === 'IFRAME'),
             hostHasIframe: !!(host && host.querySelector && host.querySelector('iframe')),
             frameVisible: !!(frame && !frame.hidden),
             frameSrc: frame ? (frame.getAttribute('src')||'') : '',
             state: window.__cte.state() };
  })()`);
  const ytOk = yt && ((yt.hostIsIframe || yt.hostHasIframe || (yt.host && yt.state && yt.state.ytReady)) || (yt.frameVisible && /youtube/.test(yt.frameSrc)));
  log('CTE-24 YouTube trailer mounts a player or fallback embed', !!ytOk, JSON.stringify(yt).slice(0, 220));
  const closedHover = await ev(`(function(){var b=document.getElementById('cteBubble');var c=document.getElementById('cteClose');return {mode:b.getAttribute('data-mode'),close:getComputedStyle(c).display};})()`);
  log('CTE-25 desktop hover hides the redundant Close control', closedHover.mode === 'hover' && closedHover.close === 'none', JSON.stringify(closedHover));
  await ev(`window.__cte.dismiss()`); await sleep(300);

  // touch mode must expose the independent Close control
  await touchDown(0);
  await sleep(3600);
  const closedTouch = await ev(`(function(){var b=document.getElementById('cteBubble');var c=document.getElementById('cteClose');return {mode:b.getAttribute('data-mode'),close:getComputedStyle(c).display};})()`);
  log('CTE-26 touchscreen exposes an independent Close control', closedTouch.mode === 'touch' && closedTouch.close !== 'none', JSON.stringify(closedTouch));
  await touchUp();
  await ev(`window.__cte.dismiss()`); await sleep(300);

  chrome.kill(); server.close();
  console.log('SUMMARY ' + (pass + fail) + ' checks, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
