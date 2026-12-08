import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.7 — CTE opening stability (flicker) and manual-activation proof.
// Samples the trailer layer over time instead of relying on a single frame.
const SITE = process.env.AVRC_SITE || 'http://127.0.0.1:8899';
const APP = SITE + '/apps/plexla.html';
const PORT = 9453, CONNECTOR_PORT = 9603;
const FIX = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');
const shots = path.join(process.cwd(), 'DONE', 'screenshots', 'stage037');
fs.mkdirSync(shots, { recursive: true });

let pass = 0, fail = 0;
const log = (id, ok, ev) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };

const movie = {
  ratingKey: 1001, key: '/library/metadata/1001', type: 'movie', title: 'AVRC Trailer Test', year: 2026,
  duration: 12000, thumb: '/library/metadata/1001/thumb/1', art: '', summary: '',
  addedAt: Date.now(), librarySectionID: 1, viewOffset: 0,
  Media: [{ id: 'm1', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/1/file.mkv' }] }]
};

let trailerDelay = 700;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (p.indexOf('/trailer') > -1 || p.indexOf('/stream') > -1) console.log('    stub', p, u.search);
  const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };

  if (p === '/health') return json({ ok: true, upstream: 'online', version: '2.2.4-avrc' });
  if (p === '/plex/library/sections') return json({ MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
  if (/^\/plex\/library\/sections\/1\/all$/.test(p)) return json({ MediaContainer: { size: 1, Metadata: [movie] } });
  if (/^\/plex\/library\/metadata\/1001$/.test(p)) return json({ MediaContainer: { Metadata: [movie] } });
  if (/^\/plex\/library\/metadata\/1001\/children$/.test(p)) return json({ MediaContainer: { Metadata: [] } });
  if (p.indexOf('/thumb') > -1) {
    res.setHeader('Content-Type', 'image/png');
    return res.end(fs.readFileSync(path.join(FIX, 'thumb.png')));
  }
  if (p === '/plex/trailer') {
    return setTimeout(() => {
      json({ status: 'ok', kind: 'plex-mp4', url: '/stream/avrc-trailer', source: 'plex-extras', title: 'Official Trailer' });
    }, trailerDelay);
  }
  if (p === '/stream/avrc-trailer' || p === '/plex/stream/avrc-trailer') {
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    return res.end(fs.readFileSync(path.join(FIX, 'trailer.mp4')));
  }
  if (p === '/plex/availability') return json({ status: 'available' });
  json({ MediaContainer: { Metadata: [], Directory: [] } });
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(process.cwd(), '.vs037-cte');
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws, id = 0; const pend = new Map(); const errors = [];
function send(m, params = {}) { return new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); }); }
async function ev(e) {
  const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
  if (m.result && m.result.exceptionDetails) return { __err: true };
  return m.result && m.result.result ? m.result.result.value : undefined;
}
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(shots, n + '.png'), Buffer.from(m.result.data, 'base64')); }

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

(async () => {
  await new Promise((r) => server.listen(CONNECTOR_PORT, '127.0.0.1', r));
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160));
  }; });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: APP }); await sleep(1200);
  await ev(`localStorage.clear();
    localStorage.setItem('plexla.bridge','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'avrc-user',email:'a@b.c'}}));
    sessionStorage.setItem('plexla.session', JSON.stringify({uid:'avrc-user',at:Date.now()}));`);
  await send('Page.navigate', { url: APP }); await sleep(7000);

  const ready = await ev(`document.querySelectorAll('.poster').length`);
  log('CTE-01 the controlled library renders', ready >= 1, 'posters=' + ready);
  if (!ready) { finish(1); return; }

  // Hover must not open a trailer (manual activation only).
  await ev(`(function(){var p=document.querySelector('.poster');var r=p.getBoundingClientRect();
    p.dispatchEvent(new MouseEvent('mouseover',{bubbles:true,clientX:r.left+10,clientY:r.top+10}));
    p.dispatchEvent(new MouseEvent('mouseenter',{bubbles:true,clientX:r.left+10,clientY:r.top+10}));})()`);
  await sleep(1200);
  const hoverOpened = await ev(`document.getElementById('cteLayer').hidden === false`);
  log('CTE-02 hover alone never opens a trailer', hoverOpened === false, 'open=' + hoverOpened);

  // Context menu ordering.
  await ev(`(function(){var p=document.querySelector('.poster');var r=p.getBoundingClientRect();
    p.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:Math.round(r.left+20),clientY:Math.round(r.top+20)}));})()`);
  await sleep(900);
  const order = await ev(`Array.prototype.map.call(document.querySelectorAll('#ctxMenu button'),function(b){return b.textContent.trim();})`);
  log('CTE-03 contextual menu offers Play then Watch Trailer', Array.isArray(order) && /Play/.test(order[0] || '') && /Trailer/.test(order[1] || ''), JSON.stringify(order && order.slice(0, 4)));

  // Open the trailer and sample the layer for 2.4 s at 40 ms.
  const sampled = await ev(`(function(){
    var btn=Array.prototype.filter.call(document.querySelectorAll('#ctxMenu button'),function(b){return /Trailer/i.test(b.textContent);})[0];
    if(!btn) return {error:'no trailer action'};
    var layer=document.getElementById('cteLayer');
    var samples=[]; var firstVisibleAt=null;
    window.__cteSamples=samples;
    var btn2=btn; 
    setTimeout(function(){ btn2.click(); }, 30);
    var t0=performance.now();
    var iv=setInterval(function(){
      var vis = layer.hidden === false && getComputedStyle(layer).display !== 'none';
      var open = document.getElementById('cteBubble').classList.contains('open');
      samples.push({t:Math.round(performance.now()-t0), vis:vis, open:open});
      if (vis && firstVisibleAt===null) firstVisibleAt=Math.round(performance.now()-t0);
    }, 40);
    return new Promise(function(res){ setTimeout(function(){ clearInterval(iv); res({samples:samples,firstVisibleAt:firstVisibleAt}); }, 2400); });
  })()`);

  let seq = sampled && sampled.samples ? sampled.samples : [];
  let firstIdx = seq.findIndex((s) => s.vis);
  let hiddenAfterVisible = 0, gaps = [];
  if (firstIdx >= 0) {
    for (let i = firstIdx; i < seq.length; i++) {
      if (!seq[i].vis) { hiddenAfterVisible++; if (gaps.length < 5) gaps.push(seq[i].t); }
    }
  }
  log('CTE-04 the trailer window becomes visible', firstIdx >= 0, 'firstVisibleAt=' + (sampled && sampled.firstVisibleAt) + 'ms samples=' + seq.length);
  log('CTE-05 the window never disappears while it is being opened', hiddenAfterVisible === 0, 'hiddenSamples=' + hiddenAfterVisible + ' at=' + JSON.stringify(gaps));
  await shot('cte-open');

  // The playing window stays mounted and the video advances.
  await sleep(1500);
  const play = await ev(`(function(){var v=document.getElementById('cteVideo');var l=document.getElementById('cteLayer');
    var st=document.getElementById('cteStatus');
    return {hidden:l.hidden, videoHidden:v.hidden, w:v.videoWidth, paused:v.paused, t:v.currentTime, src:(v.currentSrc||'').slice(0,80), err:v.error&&v.error.code, status:st.hidden?'':st.textContent};})()`);
  log('CTE-06 the compact player is mounted with decoded video', play && play.hidden === false && play.videoHidden === false && play.w > 0, JSON.stringify(play));
  const t1 = await ev(`document.getElementById('cteVideo').currentTime`);
  await sleep(1200);
  const t2 = await ev(`document.getElementById('cteVideo').currentTime`);
  log('CTE-07 trailer playback advances', t2 > t1, t1 + ' -> ' + t2);
  await shot('cte-playing');

  // Closing removes it and stops audio.
  await ev(`document.getElementById('cteClose').click()`); await sleep(700);
  const closed = await ev(`(function(){var l=document.getElementById('cteLayer'),v=document.getElementById('cteVideo');
    return {hidden:l.hidden, paused:v.paused, open:document.getElementById('cteBubble').classList.contains('open')};})()`);
  log('CTE-08 closing hides the window and stops playback', closed && closed.hidden === true && closed.paused === true, JSON.stringify(closed));

  // Slow provider response: the window must still not flicker.
  trailerDelay = 2500;
  await ev(`(function(){var p=document.querySelector('.poster');var r=p.getBoundingClientRect();
    p.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:Math.round(r.left+20),clientY:Math.round(r.top+20)}));})()`);
  await sleep(800);
  const slow = await ev(`(function(){
    var btn=Array.prototype.filter.call(document.querySelectorAll('#ctxMenu button'),function(b){return /Trailer/i.test(b.textContent);})[0];
    if(!btn) return {error:'no action'};
    var layer=document.getElementById('cteLayer'); var samples=[]; var first=null;
    setTimeout(function(){btn.click();},20);
    var t0=performance.now();
    var iv=setInterval(function(){
      var vis=layer.hidden===false && getComputedStyle(layer).display!=='none';
      samples.push(vis); if(vis&&first===null) first=Math.round(performance.now()-t0);
    },50);
    return new Promise(function(res){ setTimeout(function(){clearInterval(iv); res({samples:samples,first:first});},4000); });
  })()`);
  let arr = slow && slow.samples ? slow.samples : [];
  let fi = arr.indexOf(true);
  let dropouts = fi >= 0 ? arr.slice(fi).filter((v) => !v).length : -1;
  log('CTE-09 a slow provider response does not flicker either', fi >= 0 && dropouts === 0, 'first=' + (slow && slow.first) + 'ms dropouts=' + dropouts);
  await ev(`document.getElementById('cteClose').click()`); await sleep(500);

  log('CTE-10 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'stage037-cte-results.json'), JSON.stringify({ at: new Date().toISOString(), pass, fail }, null, 2));
  try { chrome.kill(); } catch (e) {}
  try { server.close(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
