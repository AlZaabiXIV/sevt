import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.8 — Continue Watching experience, PHMS thresholds, PiP presentation.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/apps/plexla.html';
const PORT = 9467, CONNECTOR_PORT = 9611;
const FIX = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');
const OUT = path.join(process.cwd(), 'DONE', 'screenshots', 'stage038');
fs.mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0; const obs = [];
const log = (id, ok, ev) => { obs.push({ id, ok: !!ok, evidence: String(ev).slice(0, 650) }); if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };

const movie = {
  ratingKey: 1001, key: '/library/metadata/1001', type: 'movie', title: 'PHMS Test Movie', year: 2026,
  duration: 40000, thumb: '/library/metadata/1001/thumb/1', art: '', summary: '',
  addedAt: Date.now() - 86400000, librarySectionID: 1, viewOffset: 0,
  Media: [{ id: 'm1', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/1/file.mkv' }] }]
};

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1'); const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/health') return json({ ok: true, upstream: 'online', version: '2.2.4-avrc' });
  if (p === '/plex/library/sections') return json({ MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
  if (/sections\/1\/all$/.test(p)) return json({ MediaContainer: { size: 1, Metadata: [movie] } });
  if (/metadata\/1001$/.test(p)) return json({ MediaContainer: { Metadata: [movie] } });
  if (/metadata\/1001\/children$/.test(p)) return json({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/onDeck') return json({ MediaContainer: { size: 0, Metadata: [] } });
  if (p === '/plex/trailer') return json({ status: 'ok', kind: 'plex-mp4', url: '/stream/avrc-trailer', source: 'plex-extras', title: 'Official Trailer' });
  if (p === '/stream/avrc-trailer') { res.setHeader('Content-Type', 'video/mp4'); return res.end(fs.readFileSync(path.join(FIX, 'trailer.mp4'))); }
  if (p.includes('/thumb')) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(path.join(FIX, 'thumb.png'))); }
  if (p.includes('/transcode/universal/start.m3u8')) { res.setHeader('Content-Type', 'application/vnd.apple.mpegurl'); return res.end(fs.readFileSync(path.join(FIX, 'hls', 'index.m3u8'))); }
  const seg = /(seg\d+\.ts)$/.exec(p);
  if (seg) { res.setHeader('Content-Type', 'video/mp2t'); return res.end(fs.readFileSync(path.join(FIX, 'hls', seg[1]))); }
  if (p === '/plex/availability') return json({ status: 'available' });
  json({ MediaContainer: { Metadata: [], Directory: [] } });
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(process.cwd(), '.vs038-phms');
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const errors = [];
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description }; return m.result && m.result.result ? m.result.result.value : undefined; };
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(m.result.data, 'base64')); }
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

const reload = async () => { await send('Page.navigate', { url: APP }); await sleep(6500); };
const play = async () => { await ev(`(function(){var b=document.querySelector('.poster-play'); if(b) b.click();})()`); };
const closePlayer = async () => { await ev(`(function(){var b=document.getElementById('playerBack'); if(b) b.click();})()`); await sleep(700); };
const stateRow = () => ev(`(function(){try{
  var p=JSON.parse(localStorage.getItem('plexla.prefs')||'{}');
  var m=p&&p.mediaState; return m?m['1001']||null:null;
}catch(e){return null}})()`);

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
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'a@b.c'}}));
    sessionStorage.setItem('plexla.session', JSON.stringify({uid:'u',at:Date.now()}));`);
  await reload();

  // Exact boundary predicates
  const bounds = await ev(`(function(){var a=window.__plexlaPhmsApi;
    return {cw:[[9999,a.cw(9999)],[10000,a.cw(10000)],[10001,a.cw(10001)],[11000,a.cw(11000)]],
            played:[[19999,a.played(19999)],[20000,a.played(20000)],[20001,a.played(20001)],[21000,a.played(21000)]]};})()`);
  log('PHMS-01 Continue Watching requires strictly more than 10 s',
    bounds && JSON.stringify(bounds.cw) === JSON.stringify([[9999, false], [10000, false], [10001, true], [11000, true]]), JSON.stringify(bounds && bounds.cw));
  log('PHMS-02 Recently Played requires strictly more than 20 s',
    bounds && JSON.stringify(bounds.played) === JSON.stringify([[19999, false], [20000, false], [20001, true], [21000, true]]), JSON.stringify(bounds && bounds.played));

  // A five-second look must not create Continue Watching.
  await play(); await sleep(5000); await closePlayer();
  const shortRow = await stateRow();
  log('PHMS-03 a five-second look creates no history entry', shortRow === null, JSON.stringify(shortRow));
  await reload();
  const cwShort = await ev(`document.querySelectorAll('#car-continue-watching .deck-card').length`);
  log('PHMS-04 Continue Watching stays empty after a short look', cwShort === 0, 'cards=' + cwShort);

  // Twelve seconds creates Continue Watching but not a fresh "recently played" stamp.
  await play(); await sleep(12000); await closePlayer();
  const midRow = await stateRow();
  const midRecent = midRow ? (Date.now() - Date.parse(midRow.last_played_at)) : -1;
  log('PHMS-05 twelve seconds creates a resume entry', !!midRow && Number(midRow.position_ms) > 9000, JSON.stringify(midRow && { pos: midRow.position_ms, played: midRow.last_played_at }));
  log('PHMS-06 twelve seconds does not look like a fresh recently-played event', midRecent > 60000, 'ageMs=' + Math.round(midRecent));

  // Continue Watching card gains the central Play control.
  await reload();
  const cw = await ev(`(function(){
    var cards=document.querySelectorAll('#car-continue-watching .deck-card');
    var play=document.querySelector('#car-continue-watching .deck-card .deck-play');
    return {cards:cards.length, play:!!play};
  })()`);
  log('PHMS-07 the Continue Watching card offers the central Play control', cw && cw.cards >= 1 && cw.play === true, JSON.stringify(cw));

  // Direct resume without a prompt.
  const before = Date.now();
  await ev(`(function(){var b=document.querySelector('#car-continue-watching .deck-play'); if(b) b.click();})()`);
  await sleep(1800);
  const resumed = await ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video');
    return {hidden:p.hidden,t:Number(v.currentTime.toFixed(1)),dialog:!!document.querySelector('.modal:not([hidden]) .modal-card')};})()`);
  log('PHMS-08 central Play resumes the saved position without a prompt',
    resumed && resumed.hidden === false && resumed.t > 8 && resumed.dialog === false, JSON.stringify(resumed));
  await shot('cw-central-play');

  // Trailer from the Continue Watching entry point.
  await closePlayer();
  await sleep(400);
  const trailer = await ev(`(function(){
    var card=document.querySelector('#car-continue-watching .deck-card');
    if(!card) return {found:false};
    var r=card.getBoundingClientRect();
    card.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:Math.round(r.left+12),clientY:Math.round(r.top+12)}));
    return {found:true};
  })()`);
  await sleep(1000);
  const tapped = await ev(`(function(){
    var b=document.querySelector('#ctxMenu [data-action="trailer"]') || Array.prototype.filter.call(document.querySelectorAll('#ctxMenu button'),function(x){return /Trailer/i.test(x.textContent);})[0];
    if(!b) return {clicked:false, items:Array.prototype.map.call(document.querySelectorAll('#ctxMenu button'),function(x){return x.textContent.trim();})};
    b.click(); return {clicked:true};
  })()`);
  await sleep(2500);
  const layer = await ev(`(function(){var l=document.getElementById('cteLayer');return {hidden:l.hidden,videoW:document.getElementById('cteVideo').videoWidth,t:document.getElementById('cteVideo').currentTime};})()`);
  log('PHMS-09 Watch Trailer opens from Continue Watching', trailer.found && tapped.clicked && layer && layer.hidden === false,
    JSON.stringify({ trailer: trailer, tapped: tapped.clicked, layer: layer }));
  await shot('cw-trailer');
  await ev(`(function(){var b=document.getElementById('cteClose'); if(b) b.click();})()`); await sleep(500);

  // PiP presentation: the app steps aside and keeps the session.
  await play(); await sleep(2000);
  await ev(`(function(){var v=document.getElementById('video'); v.dispatchEvent(new Event('enterpictureinpicture'));})()`);
  await sleep(600);
  const pip = await ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video'),chip=document.getElementById('pipRestore');
    var r=p.getBoundingClientRect();
    return {pip:p.classList.contains('pip'), chip:!chip.hidden, playerHeight:Math.round(r.height), paused:v.paused, t:Number(v.currentTime.toFixed(1)), libraryVisible:!document.getElementById('app').hidden};})()`);
  const t1 = pip && pip.t; await sleep(1200);
  const t2 = await ev(`Number(document.getElementById('video').currentTime.toFixed(1))`);
  log('PHMS-10 PiP steps out of the full player and keeps playback running',
    pip && pip.pip === true && pip.chip === true && pip.paused === false && t2 > t1, JSON.stringify(pip) + ' t ' + t1 + '->' + t2);
  await shot('pip-browsing');

  await ev(`(function(){document.getElementById('pipReturn').click();})()`);
  await sleep(700);
  const restored = await ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video');
    return {pip:p.classList.contains('pip'), hidden:p.hidden, paused:v.paused, t:Number(v.currentTime.toFixed(1)), chip:!document.getElementById('pipRestore').hidden};})()`);
  log('PHMS-11 returning restores the same session and position',
    restored && restored.pip === false && restored.hidden === false && restored.chip === false && Math.abs(restored.t - t2) < 4,
    JSON.stringify(restored));
  // Native exit (Back to tab) must restore, never dispose, and must survive repetition.
  let restoreOk = 0; const restoreFails = [];
  for (let i = 0; i < 10; i++) {
    await ev(`(function(){var v=document.getElementById('video'); v.dispatchEvent(new Event('enterpictureinpicture'));})()`);
    await sleep(250);
    const entering = await ev(`document.getElementById('player').classList.contains('pip')`);
    await ev(`(function(){var v=document.getElementById('video'); v.dispatchEvent(new Event('leavepictureinpicture'));})()`);
    await sleep(350);
    const after = await ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video');
      return {pip:p.classList.contains('pip'),hidden:p.hidden,paused:v.paused,w:v.videoWidth};})()`);
    if (entering === true && after && after.pip === false && after.hidden === false && after.w > 0) restoreOk++;
    else restoreFails.push({ cycle: i + 1, entering, after });
  }
  log('PHMS-13 a native PiP exit restores the full player ten times without disposing playback',
    restoreOk === 10, 'ok=' + restoreOk + '/10 ' + JSON.stringify(restoreFails.slice(0, 2)));

  // Restoration while paused must stay paused.
  await ev(`document.getElementById('video').pause()`); await sleep(300);
  await ev(`(function(){var v=document.getElementById('video'); v.dispatchEvent(new Event('enterpictureinpicture'));})()`);
  await sleep(300);
  await ev(`(function(){var v=document.getElementById('video'); v.dispatchEvent(new Event('leavepictureinpicture'));})()`);
  await sleep(400);
  const pausedRestore = await ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video');
    return {hidden:p.hidden,paused:v.paused,pip:p.classList.contains('pip')};})()`);
  log('PHMS-14 restoring while paused stays paused', pausedRestore && pausedRestore.hidden === false && pausedRestore.paused === true && pausedRestore.pip === false, JSON.stringify(pausedRestore));

  // Explicit Stop must end the session.
  await ev(`(function(){document.getElementById('video').dispatchEvent(new Event('enterpictureinpicture'));})()`);
  await sleep(250);
  await ev(`(function(){document.getElementById('pipStop').click();})()`);
  await sleep(600);
  const stoppedPip = await ev(`(function(){var p=document.getElementById('player');return {hidden:p.hidden,pip:p.classList.contains('pip')};})()`);
  log('PHMS-15 the explicit Stop control ends the session', stoppedPip && stoppedPip.hidden === true && stoppedPip.pip === false, JSON.stringify(stoppedPip));
  await closePlayer();

  log('PHMS-12 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'stage038-phms-results.json'), JSON.stringify({ at: new Date().toISOString(), pass, fail, observations: obs }, null, 2));
  try { chrome.kill(); } catch (e) {}
  try { server.close(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
