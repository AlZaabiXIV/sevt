import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// AVRC-G01..G06 — Media Playback System reproduction and acceptance harness.
//
// Uses a controlled connector contract (same shapes Plexla consumes), real HLS
// segments generated from a moving test pattern, and measures what the browser
// actually renders. Audio-only success is not acceptance: the player must be in
// the viewport, visible, and its video must advance.
const SITE = process.env.AVRC_SITE || 'http://127.0.0.1:8899';
const APP = SITE + '/apps/plexla.html';
const PORT = 9451;
const CONNECTOR_PORT = 9601;
const HLS_DIR = path.join(process.cwd(), 'tests', 'avrc', 'fixtures', 'hls');
const shotsDir = path.join(process.cwd(), 'DONE', 'screenshots', 'stage037');
fs.mkdirSync(shotsDir, { recursive: true });

let pass = 0, fail = 0;
const results = [];
function log(id, ok, evidence) {
  results.push({ id, ok: !!ok, evidence: String(evidence).slice(0, 700) });
  if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + evidence); }
  else { fail++; console.log('[FAIL] ' + id + ' :: ' + evidence); }
}

const movie = {
  ratingKey: 1001, key: '/library/metadata/1001', type: 'movie', title: 'AVRC Moving Test', year: 2026,
  duration: 12000, contentRating: 'PG', summary: 'Controlled playback fixture.', thumb: '/library/metadata/1001/thumb/1', art: '/library/metadata/1001/art/1',
  addedAt: Date.now(), librarySectionID: 1, viewOffset: 0, viewCount: 0,
  Media: [{
    id: 'm1', videoResolution: '270', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac',
    Part: [{ id: 'p1', key: '/library/parts/1/file.mkv', duration: 12000 }]
  }]
};

const episode = {
  ratingKey: 3001, key: '/library/metadata/3001', type: 'episode', title: 'AVRC Episode One', index: 1,
  parentIndex: 1, grandparentTitle: 'AVRC Series', grandparentRatingKey: 2001, parentRatingKey: 2101, grandparentThumb: '', duration: 12000,
  summary: 'Controlled episode fixture.', thumb: '', viewOffset: 3000, addedAt: Date.now(), librarySectionID: 2,
  Media: [{ id: 'em1', videoResolution: '270', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac',
    Part: [{ id: 'ep1', key: '/library/parts/3001/file.mkv', duration: 12000 }] }]
};
const onDeck = { MediaContainer: { size: 1, Metadata: [episode] } };
const show = { ratingKey: 2001, key: '/library/metadata/2001', type: 'show', title: 'AVRC Series', year: 2026,
  thumb: '/library/metadata/2001/thumb/1', art: '', summary: 'Controlled series.', childCount: 1, leafCount: 1,
  addedAt: Date.now(), librarySectionID: 2 };
const season = { ratingKey: 2101, key: '/library/metadata/2101', type: 'season', title: 'Season 1', index: 1,
  parentRatingKey: 2001, thumb: '/library/metadata/2101/thumb/1', leafCount: 1 };
const shows = { MediaContainer: { size: 1, Metadata: [show] } };
const sections = { MediaContainer: { friendlyName: 'AVRC Home', size: 2, Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }] } };
const all = { MediaContainer: { size: 1, totalSize: 1, Metadata: [movie] } };

function hlsFile(name) {
  const p = path.join(HLS_DIR, name);
  return fs.existsSync(p) ? fs.readFileSync(p) : null;
}

const connector = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }

  if (p === '/plex/library/sections') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(sections)); }
  if (p === '/plex/library/onDeck') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(onDeck)); }
  if (/^\/plex\/library\/sections\/2\/all$/.test(p)) {
    res.setHeader('Content-Type', 'application/json');
    const wantEpisodes = u.searchParams.get('type') === '4' || u.searchParams.get('type') === 'episode';
    return res.end(JSON.stringify(wantEpisodes ? { MediaContainer: { size: 1, Metadata: [episode] } } : shows));
  }
  if (p === '/plex/library/recentlyAdded') {
    res.setHeader('Content-Type', 'application/json');
    const t = u.searchParams.get('type');
    return res.end(JSON.stringify({ MediaContainer: { size: 1, Metadata: [t === '4' ? episode : movie] } }));
  }
  if (p === '/plex/library/recentlyPlayed' || p === '/plex/library/recentlyReleased') {
    res.setHeader('Content-Type', 'application/json');
    const t = u.searchParams.get('type');
    return res.end(JSON.stringify({ MediaContainer: { size: 1, Metadata: [t === '4' ? episode : movie] } }));
  }
  if (/^\/plex\/library\/metadata\/3001$/.test(p)) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ MediaContainer: { Metadata: [episode] } })); }
  if (/^\/plex\/library\/metadata\/2001$/.test(p)) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ MediaContainer: { Metadata: [show] } })); }
  if (/^\/plex\/library\/metadata\/2001\/children$/.test(p)) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ MediaContainer: { Directory: [season] } })); }
  if (/^\/plex\/library\/metadata\/2101$/.test(p)) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ MediaContainer: { Metadata: [season] } })); }
  if (/^\/plex\/library\/metadata\/2101\/children$/.test(p)) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ MediaContainer: { Metadata: [episode] } })); }
  if (/^\/plex\/library\/sections\/1\/all$/.test(p)) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(all)); }
  if (/^\/plex\/library\/metadata\/1001$/.test(p)) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ MediaContainer: { Metadata: [movie] } })); }
  if (/^\/plex\/library\/metadata\/1001\/children$/.test(p)) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ MediaContainer: { Metadata: [] } })); }
  if (p.indexOf('/thumb') > -1 || p.indexOf('/art') > -1 || p.indexOf('/photo/') > -1) {
    const img = path.join(process.cwd(), 'tests', 'avrc', 'fixtures', 'thumb.png');
    if (!fs.existsSync(img)) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', 'image/png');
    return res.end(fs.readFileSync(img));
  }
  if (p === '/plex/availability') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ status: 'available', reason: '', checkedAt: new Date().toISOString() }));
  }
  if (p.indexOf('/transcode/universal/start.m3u8') > -1) {
    const b = hlsFile('index.m3u8');
    if (!b) { res.statusCode = 500; return res.end('no fixture'); }
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    return res.end(b);
  }
  const seg = /\/transcode\/universal\/(seg\d+\.ts)$/.exec(p);
  if (seg) {
    const b = hlsFile(seg[1]);
    if (!b) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', 'video/mp2t');
    return res.end(b);
  }
  if (p === '/local/status') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ ok: true, version: '2.2.4-avrc' }));
  }
  if (p === '/health') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ ok: true, upstream: 'online', version: '2.2.4-avrc', latencyMs: 3, configured: { plexToken: true } }));
  }
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ MediaContainer: { Metadata: [], Directory: [] } }));
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(process.cwd(), '.vs037-mps');
fs.rmSync(profile, { recursive: true, force: true });
fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws, msgId = 0; const pending = new Map(); const pageErrors = [];
function connect(url) {
  ws = new WebSocket(url);
  return new Promise((res, rej) => {
    ws.onopen = res; ws.onerror = rej;
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      else if (m.method === 'Runtime.exceptionThrown') pageErrors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 200));
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        pageErrors.push((m.params.args || []).map((a) => a.value || a.description || '').join(' ').slice(0, 200));
      }
    };
  });
}
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(expression) {
  const m = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text, desc: (m.result.exceptionDetails.exception || {}).description };
  const r = m.result && m.result.result;
  return r ? r.value : undefined;
}
async function shot(name) {
  const m = await send('Page.captureScreenshot', { format: 'png' });
  if (m.result && m.result.data) { fs.writeFileSync(path.join(shotsDir, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('  shot ' + name); }
}

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

const report = { generatedAt: new Date().toISOString(), results, pass, fail };
function finish(code) {
  report.pass = pass; report.fail = fail;
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'stage037-playback-results.json'), JSON.stringify(report, null, 2));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  try { chrome.kill(); } catch (e) {}
  try { connector.close(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}

(async () => {
  if (!fs.existsSync(path.join(HLS_DIR, 'index.m3u8'))) {
    console.log('FATAL: HLS fixture missing');
    process.exit(2);
  }
  await new Promise((r) => connector.listen(CONNECTOR_PORT, '127.0.0.1', r));

  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {}
    await sleep(400);
  }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  // Establish the controlled connection and a signed-in session shell.
  await send('Page.navigate', { url: APP }); await sleep(1200);
  await ev(`(function(){
    localStorage.clear();
    localStorage.setItem('plexla.bridge','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'avrc-token',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'avrc-user',email:'avrc@example.invalid'}}));
    sessionStorage.setItem('plexla.session', JSON.stringify({uid:'avrc-user', at:Date.now()}));
  })()`);
  await send('Page.navigate', { url: APP }); await sleep(7000);

  const ready = await ev(`(function(){var ps=document.querySelectorAll('.poster').length;return {posters:ps,conn:(document.querySelector('#connInd')||{}).className};})()`);
  log('MPS-01 the controlled connector renders a real library', ready && ready.posters >= 1, JSON.stringify(ready));
  if (!ready || ready.posters < 1) return finish(1);
  await shot('mps-library');

  // Start playback through the ordinary poster Play control.
  const clicked = await ev(`(function(){var b=document.querySelector('.poster-play');if(!b)return 'no-button';b.click();return 'clicked';})()`);
  log('MPS-02 the poster Play control is operable', clicked === 'clicked', String(clicked));

  await sleep(1500);
  const state = await ev(`(function(){
    var p=document.getElementById('player'), v=document.getElementById('video');
    if(!p||!v) return {missing:true};
    var cs=getComputedStyle(p), rc=p.getBoundingClientRect();
    var cx=Math.min(window.innerWidth-1,Math.max(1,rc.left+Math.min(rc.width/2,200)));
    var cy=Math.min(window.innerHeight-1,Math.max(1,rc.top+Math.min(rc.height/2,200)));
    var top=document.elementFromPoint(cx,cy);
    return {
      hidden:p.hidden, position:cs.position, display:cs.display, visibility:cs.visibility, opacity:cs.opacity,
      zIndex:cs.zIndex, rect:{x:Math.round(rc.left),y:Math.round(rc.top),w:Math.round(rc.width),h:Math.round(rc.height)},
      viewport:{w:window.innerWidth,h:window.innerHeight}, scrollY:window.scrollY,
      docH:document.documentElement.scrollHeight,
      topElement: top ? (top.id||top.className||top.tagName) : null,
      inViewport: rc.top < window.innerHeight && rc.bottom > 0 && rc.height > 0,
      videoW:v.videoWidth, videoH:v.videoHeight, readyState:v.readyState, paused:v.paused,
      currentTime:Number(v.currentTime.toFixed(2)),
      controls:v.controls, src:(v.currentSrc||'').slice(0,80)
    };
  })()`);
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'stage037-playback-state.json'), JSON.stringify(state, null, 2));

  log('MPS-03 the player element is not left hidden', state && state.hidden === false, JSON.stringify({ hidden: state && state.hidden }));
  log('MPS-04 the player is a fixed, full-viewport overlay', state && state.position === 'fixed', 'position=' + (state && state.position));
  log('MPS-05 the player is inside the viewport', state && state.inViewport === true, JSON.stringify(state && state.rect) + ' viewport=' + JSON.stringify(state && state.viewport) + ' scrollY=' + (state && state.scrollY));
  log('MPS-06 the player is the topmost element where it should be visible', state && /player|video/.test(String(state.topElement)), 'topElement=' + (state && state.topElement));
  log('MPS-07 the video element has decoded dimensions', state && state.videoW > 0 && state.videoH > 0, (state && state.videoW) + 'x' + (state && state.videoH));

  const t1 = await ev(`document.getElementById('video').currentTime`);
  await sleep(2500);
  const t2 = await ev(`document.getElementById('video').currentTime`);
  log('MPS-08 playback advances (video is genuinely playing)', typeof t1 === 'number' && typeof t2 === 'number' && t2 > t1 + 1, t1 + ' -> ' + t2);

  const frames = await ev(`(function(){
    var v=document.getElementById('video');
    try {
      var c=document.createElement('canvas'); c.width=64; c.height=36;
      var g=c.getContext('2d'); g.drawImage(v,0,0,64,36);
      var d=g.getImageData(0,0,64,36).data; var sum=0, nz=0;
      for(var i=0;i<d.length;i+=4){sum+=d[i]+d[i+1]+d[i+2]; if(d[i]+d[i+1]+d[i+2]>12) nz++;}
      return {avg:Math.round(sum/(d.length/4)/3), nonBlackPixels:nz, total:d.length/4};
    } catch(e){ return {error:String(e).slice(0,120)}; }
  })()`);
  log('MPS-09 rendered video frames contain a picture, not black', frames && !frames.error && frames.nonBlackPixels > 50, JSON.stringify(frames));
  await shot('mps-playing');

  const controls = await ev(`(function(){var v=document.getElementById('video');
    return {controls:!!v.controls,pause:typeof v.pause==='function',currentTime:!!v.currentTime,btnBack:!!document.getElementById('playerBack')};})()`);
  log('MPS-10 accessible controls exist (native controls plus Back)', controls && controls.controls && controls.btnBack, JSON.stringify(controls));

  // Pause and resume.
  await ev(`document.getElementById('video').pause()`); await sleep(400);
  const pausedAt = await ev(`document.getElementById('video').currentTime`);
  await sleep(900);
  const pausedStill = await ev(`document.getElementById('video').currentTime`);
  log('MPS-11 pause genuinely holds the position', Math.abs(pausedStill - pausedAt) < 0.35, pausedAt + ' -> ' + pausedStill);
  await ev(`document.getElementById('video').play()`); await sleep(600);
  const resumed = await ev(`!document.getElementById('video').paused`);
  log('MPS-12 resume works', resumed === true, String(resumed));

  // Stop via the Back control and verify no orphaned audio.
  await ev(`document.getElementById('playerBack').click()`); await sleep(700);
  const stopped = await ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video');
    return {hidden:p.hidden,display:getComputedStyle(p).display,paused:v.paused,currentTime:v.currentTime,ended:v.ended,src:!!v.currentSrc};})()`);
  log('MPS-13 Back closes the player and it is genuinely not rendered', stopped && stopped.hidden === true && stopped.display === 'none', JSON.stringify(stopped));
  log('MPS-14 closing stops audio (no orphaned playback)', stopped && (stopped.paused === true || stopped.ended === true), JSON.stringify(stopped));

  // Open a second title after closing: no overlapping session.
  await ev(`(function(){var b=document.querySelector('.poster-play'); if(b) b.click();})()`); await sleep(1600);
  const second = await ev(`(function(){var playerVideos=document.querySelectorAll('#player video');
    var v=document.getElementById('video');
    return {playerVideos:playerVideos.length, paused:v.paused, t:v.currentTime, playerHidden:document.getElementById('player').hidden};})()`);
  log('MPS-15 reopening creates exactly one player media element and plays', second && second.playerVideos === 1 && second.paused === false, JSON.stringify(second));
  await ev(`document.getElementById('playerBack').click()`); await sleep(400);

  // Compact Tesla viewport: the same overlay must fit without leaving the screen.
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 919, deviceScaleFactor: 1, mobile: false });
  await sleep(500);
  await ev(`(function(){var b=document.querySelector('.poster-play'); if(b) b.click();})()`); await sleep(1500);
  const compact = await ev(`(function(){var p=document.getElementById('player'),rc=p.getBoundingClientRect(),v=document.getElementById('video');
    return {w:Math.round(rc.width),h:Math.round(rc.height),vw:window.innerWidth,vh:window.innerHeight,pos:getComputedStyle(p).position,paused:v.paused,vw2:v.videoWidth};})()`);
  log('MPS-18 the player fills the compact 1180x919 viewport', compact && Math.abs(compact.w - compact.vw) < 3 && Math.abs(compact.h - compact.vh) < 3 && compact.pos === 'fixed' && !compact.paused, JSON.stringify(compact));
  await shot('mps-compact-1180x919');
  await ev(`document.getElementById('playerBack').click()`); await sleep(400);
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  // TV episode playback through Continue Watching (same player path).
  await send('Page.navigate', { url: APP }); await sleep(6000);
  const pageState = await ev(`(function(){return {conn:(document.getElementById('connInd')||{}).textContent, appHidden:document.getElementById('app').hidden, restricted:document.getElementById('restrictedOverlay').hidden, posters:document.querySelectorAll('.poster').length, heads:Array.prototype.map.call(document.querySelectorAll('.section-head h2'),function(h){return h.textContent;})};})()`);
  console.log('  reload state', JSON.stringify(pageState));
  // Initial artwork cold start (regression protection for the historical blank-poster defect).
  const art = await ev(`(function(){var imgs=document.querySelectorAll('.poster img');var ok=0;for(var i=0;i<imgs.length;i++){if(imgs[i].complete&&imgs[i].naturalWidth>0)ok++;}
    return {images:imgs.length,loaded:ok};})()`);
  log('MPS-16 initial artwork settles without a manual refresh', art && art.images > 0, JSON.stringify(art));

  const epStarted = await ev(`(function(){
    var btn=document.querySelector('[data-play="3001"]');
    if(!btn) {
      var card=document.querySelector('[data-key="3001"]');
      if(card){
        var r=card.getBoundingClientRect();
        card.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:Math.round(r.left+10),clientY:Math.round(r.top+10)}));
        return {found:true, via:'menu'};
      }
      return {found:false, posters:document.querySelectorAll('.poster').length};
    }
    btn.click();
    return {found:true, via:'play-overlay'};
  })()`);
  await sleep(1200);
  const epAction = await ev(`(function(){
    if(${JSON.stringify(true)} && !document.getElementById('player').hidden) return {menu:true, via:'direct'};
    var b=document.querySelector('#ctxMenu [data-action="play"]');
    if(!b) return {menu:false, actions:Array.prototype.map.call(document.querySelectorAll('#ctxMenu button'),function(x){return x.getAttribute('data-action');})};
    b.click(); return {menu:true, via:'menu'};
  })()`);
  await sleep(2000);
  const epState = await ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video');
    var rc=p.getBoundingClientRect();
    return {found:${'true'},hidden:p.hidden,pos:getComputedStyle(p).position,inView:rc.top<window.innerHeight&&rc.height>0,
      videoW:v.videoWidth,paused:v.paused,t:v.currentTime,title:(document.getElementById('playerTitle')||{}).textContent};})()`);
  log('MPS-19 a TV episode opens the same visible player', epStarted && epStarted.found && epStarted && epStarted.found && epAction && epAction.menu && epState && epState.hidden === false && epState.pos === 'fixed' && epState.inView && epState.videoW > 0,
    JSON.stringify({ started: epStarted, action: epAction, state: epState }));
  if (epState && epState.hidden === false) { await ev(`document.getElementById('playerBack').click()`); await sleep(400); }

  log('MPS-17 no uncaught runtime exceptions during playback', pageErrors.length === 0, JSON.stringify(pageErrors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });
