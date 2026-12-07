import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R1 — reproduces the owner-reported Plexla defects against the
// shipping bundle: missing initial artwork, authorization interruption,
// non-functional Retry, collapsed compact trailer and obstructing assistant.
const SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const MOCK = 9565, PORT = 9408;
const MP4 = fs.readFileSync(path.join(process.cwd(), 'tests', '_art', 'preview.mp4'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

let validToken = 'good', imgFailures = 0, authCalls = 0, mode = 'ok';
function movie(k, t, y) { return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, summary: '', thumb: '/library/metadata/' + k + '/thumb', art: '/library/metadata/' + k + '/art', genres: [{ tag: 'Drama' }], viewOffset: 0, addedAt: Date.now() - k, librarySectionID: 1, Media: [{ videoResolution: '1080' }] }; }
const movies = { MediaContainer: { Metadata: [movie(101, 'Alpha Film', 2024), movie(102, 'Beta Film', 2020), movie(103, 'Gamma Film', 2019), movie(104, 'No Trailer Film', 2018)] } };
function auth(req) { return (req.headers.authorization || '') === 'Bearer ' + validToken; }
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0];
  const j = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/auth/v1/token') {
    authCalls++;
    let body = ''; req.on('data', (d) => body += d); req.on('end', () => j(200, { access_token: validToken, refresh_token: 'r2', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 't', email: 't@e.com' } }));
    return;
  }
  if (p.indexOf('/rest/v1/') === 0) return j(200, []);
  if (mode === 'down') return j(500, { error: 'down' });
  if (p === '/health') {
    if (!auth(req)) return j(401, { ok: false });
    return j(200, { ok: true, upstream: 'online' });
  }
  if (p.indexOf('/plex/stream/') === 0) { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': MP4.length }); return res.end(MP4); }
  if (!auth(req)) return j(401, { error: 'auth' });
  if (p.indexOf('/plex/photo') === 0 || /\/library\/metadata\/\d+\/(thumb|art)$/.test(p) || p.indexOf('/plex/library/metadata') === 0 && /thumb|art/.test(p)) {
    if (imgFailures > 0) { imgFailures--; return j(500, { error: 'image-temp' }); }
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': PNG.length }); return res.end(PNG);
  }
  if (p === '/plex/library/sections') return j(200, { MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
  if (p === '/plex/library/onDeck') return j(200, { MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/sections/1/all') return j(200, movies);
  if (p === '/plex/hubs/search') return j(200, { MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') {
    const key = new URL('http://x' + req.url).searchParams.get('key');
    if (key === '104') return j(200, { status: 'none', reason: 'trailer-source-not-configured' });
    return j(200, { status: 'ok', kind: 'plex-mp4', url: '/plex/stream/tok', title: 'Official Trailer', year: 2024, source: 'plex-extras' });
  }
  if (p.indexOf('/plex/library/metadata/') === 0) return j(200, { MediaContainer: { Metadata: [movie(101, 'Alpha Film', 2024)] } });
  j(200, { MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r1');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map(); const errors = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160)); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(e) { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__'; return m.result && m.result.result ? m.result.result.value : undefined; }
async function shot(name) { const m = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.join(process.cwd(), 'DONE', 'screenshots', 'stage034r1'), { recursive: true }); fs.writeFileSync(path.join(process.cwd(), 'DONE', 'screenshots', 'stage034r1', name + '.png'), Buffer.from(m.result.data, 'base64')); }
let pass = 0, fail = 0;
function log(id, ok, e) { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } }

async function seed() {
  await ev(`localStorage.clear();
    localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');
    localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');
    localStorage.setItem('plexla.auth.endpoint','http://127.0.0.1:${MOCK}');
    localStorage.setItem('sevt.deviceKey','test-device-A');
    localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now()}));
    localStorage.setItem('plexla.prefs',JSON.stringify({cte:{enabled:true,muted:true},discovery:{enabled:false}}));
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'expired',refresh_token:'r1',expires_at:Math.floor(Date.now()/1000)-3600,user:{id:'t',email:'t@e.com'}}));`);
}
const load = async (wait = 3200) => { await send('Page.navigate', { url: PLEX }); await sleep(wait); };

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: PLEX }); await sleep(1000);
  await seed();

  // ================= authentication + initial artwork =================
  imgFailures = 2; authCalls = 0;
  await load(4200);
  const sess = await ev(`(function(){var s=JSON.parse(localStorage.getItem('sb-hambdrilihbarknynxic-auth-token')||'{}');return {at:s.access_token,rt:s.refresh_token,exp:s.expires_at};})()`);
  log('AUTH-01 an expired stored session is renewed on opening Plexla', sess && sess.at === 'good' && sess.rt === 'r2' && sess.exp > Date.now() / 1000, JSON.stringify(sess));
  log('AUTH-02 renewal used the supported Supabase refresh flow once', authCalls >= 1, 'refresh calls=' + authCalls);
  const conn = await ev(`document.getElementById('connInd').textContent`);
  log('AUTH-03 the connection indicator reports a real connection', /Connected/.test(String(conn)), String(conn));

  await sleep(2500);
  const art = await ev(`(function(){var imgs=Array.prototype.slice.call(document.querySelectorAll('#homeRows img, .deck-card img, .poster img'));var loaded=imgs.filter(function(i){return (i.getAttribute('src')||'').indexOf('blob:')===0;}).length;return {total:imgs.length,loaded:loaded,placeholders:document.querySelectorAll('.art-missing').length};})()`);
  log('AUTH-04 visible posters load automatically with no second Home click', art.total > 0 && art.loaded >= Math.min(3, art.total), JSON.stringify(art));
  log('AUTH-05 a temporarily failing artwork request is retried and recovers', art.placeholders === 0, 'art-missing=' + art.placeholders);
  await shot('initial-artwork-1920x1140');

  // ================= Retry recovers a rejected session =================
  validToken = 'good2'; authCalls = 0;
  await ev(`document.getElementById('offlineRetry').click()`);
  await sleep(2600);
  const afterRetry = await ev(`(function(){return {conn:document.getElementById('connInd').textContent,banner:document.getElementById('offlineBanner').hidden};})()`);
  log('AUTH-06 Retry renews and restores a rejected session', /Connected/.test(afterRetry.conn) && afterRetry.banner === true, JSON.stringify(afterRetry) + ' refresh=' + authCalls);

  // ================= connector unavailable vs Plex unavailable =========
  mode = 'down';
  await ev(`document.getElementById('offlineRetry').click()`);
  await sleep(2200);
  const down = await ev(`(function(){return {conn:document.getElementById('connInd').textContent,msg:document.getElementById('offlineMsg').textContent};})()`);
  log('AUTH-07 a connector outage is reported as a connector problem, not a Plex outage', /Connector/.test(down.conn) && /connector/i.test(down.msg), JSON.stringify(down));
  mode = 'ok'; validToken = 'good';
  await ev(`document.getElementById('offlineRetry').click()`);
  await sleep(2600);
  const back = await ev(`document.getElementById('connInd').textContent`);
  log('AUTH-08 Retry restores the connection after the connector returns', /Connected/.test(String(back)), String(back));

  // ================= DMCP: restore keeps the complete window ===========
  await ev(`window.__cte.dismiss()`); await sleep(300);
  await ev(`window.__cte.activate(document.querySelector('[data-key="101"]'))`); await sleep(1200);
  const geo = () => ev(`(function(){var b=document.getElementById('cteBubble').getBoundingClientRect();var m=document.getElementById('cteMedia');var v=document.getElementById('cteVideo');return {bw:b.width,bh:b.height,mw:m.getBoundingClientRect().width,mh:m.getBoundingClientRect().height,parent:m.parentNode?m.parentNode.id:'',videoVisible:!v.hidden};})()`);
  const before = await geo();
  await ev(`window.__cte.max()`); await sleep(900);
  const fsOpen = await ev(`window.__cte.fs().open`);
  await ev(`document.getElementById('cteRestore').click()`); await sleep(900);
  const restored = await geo();
  log('DMCP-01 maximize opens the fullscreen player', fsOpen === true, String(fsOpen));
  log('DMCP-02 restore brings the complete cinematic window back', restored.bh > 300 && restored.bw > 300 && restored.mh > 150 && restored.parent === 'cteBubble', JSON.stringify({ before, restored }));

  let degraded = false;
  for (let i = 0; i < 3; i++) {
    await ev(`window.__cte.max()`); await sleep(600);
    await ev(`document.getElementById('cteRestore').click()`); await sleep(700);
    const g = await geo();
    if (!(g.bh > 300 && g.mh > 150 && g.parent === 'cteBubble')) degraded = true;
  }
  log('DMCP-03 three repeated transitions do not degrade the geometry', !degraded, degraded ? 'degraded' : 'stable');

  const restoreBtn = await ev(`(function(){var r=document.getElementById('cteRestore').getBoundingClientRect();return {top:r.top,right:r.right,w:r.width,h:r.height,vw:innerWidth};})()`);
  await ev(`window.__cte.max()`); await sleep(500);
  const restoreBtnFs = await ev(`(function(){var r=document.getElementById('cteRestore').getBoundingClientRect();return {top:r.top,right:r.right,w:r.width,h:r.height,vw:innerWidth};})()`);
  log('DMCP-04 Restore Compact sits independently at the top-right', restoreBtnFs.top < 120 && restoreBtnFs.right > restoreBtnFs.vw * 0.7 && restoreBtnFs.h >= 40, JSON.stringify(restoreBtnFs));
  await shot('fullscreen-restore-control-1920x1140');
  await ev(`document.getElementById('cteRestore').click()`); await sleep(700);

  await ev(`window.__cte.dismiss()`); await sleep(300);
  await ev(`window.__cte.activate(document.querySelector('[data-key="102"]'))`); await sleep(1200);
  const next = await geo();
  log('DMCP-05 a subsequent trailer opens at complete compact dimensions', next.bh > 300 && next.mh > 150 && next.parent === 'cteBubble', JSON.stringify(next));
  await shot('restored-compact-after-transition-1920x1140');

  // ================= unavailable trailer cannot maximize ===============
  await ev(`window.__cte.dismiss()`); await sleep(300);
  await ev(`window.__cte.activate(document.querySelector('[data-key="104"]'))`); await sleep(1200);
  const unavail = await ev(`(function(){var b=document.getElementById('cteMax');return {disabled:b.disabled,open:window.__cte.state().open,kind:window.__cte.state().kind};})()`);
  await ev(`window.__cte.max()`); await sleep(500);
  const fsAfterUnavail = await ev(`window.__cte.fs().open`);
  const closeEnabled = await ev(`document.getElementById('cteClose').disabled === false`);
  log('DMCP-06 Maximize is unavailable when no playable trailer exists', unavail.disabled === true && unavail.kind === 'none' && fsAfterUnavail === false && closeEnabled === true, JSON.stringify({ unavail, fsAfterUnavail, closeEnabled }));
  await shot('unavailable-trailer-controls-1920x1140');

  // ================= Movable AI Assistant ==============================
  await ev(`document.getElementById('cteClose').click()`); await sleep(500);
  const maa0 = await ev(`(function(){var e=document.getElementById('siniPlex');if(!e)return null;var r=e.getBoundingClientRect();window.__maa={x:r.left+r.width/2,y:r.top+r.height/2};return {left:r.left,top:r.top,w:r.width,h:r.height};})()`);
  log('MAA-01 the floating assistant exists', !!maa0, JSON.stringify(maa0));
  let m = await ev(`window.__maa`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: m.x, y: m.y, button: 'right', buttons: 2, clickCount: 1 });
  await sleep(1250);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: m.x + 120, y: m.y - 60, button: 'right', buttons: 2 });
  await sleep(150);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: m.x + 120, y: m.y - 60, button: 'right', buttons: 0, clickCount: 1 });
  await sleep(400);
  const moved = await ev(`(function(){var r=document.getElementById('siniPlex').getBoundingClientRect();return {left:r.left,top:r.top};})()`);
  log('MAA-02 right-button hold and drag moves the assistant', Math.abs(moved.left - (maa0.left + 120)) < 8 && Math.abs(moved.top - (maa0.top - 60)) < 8, JSON.stringify({ from: maa0, to: moved }));

  const stored = await ev(`(function(){var raw=localStorage.getItem('sevt.maa.plexla.test-device-A');return raw?JSON.parse(raw):null;})()`);
  log('MAA-03 the position is saved per device and per application', !!stored && Math.abs(stored.x - moved.left) < 8, JSON.stringify(stored));
  await shot('assistant-moved-1920x1140');

  await load(2600);
  const restoredPos = await ev(`(function(){var r=document.getElementById('siniPlex').getBoundingClientRect();return {left:r.left,top:r.top};})()`);
  log('MAA-04 the saved position is restored after a reload', Math.abs(restoredPos.left - moved.left) < 10 && Math.abs(restoredPos.top - moved.top) < 10, JSON.stringify(restoredPos));

  // touchscreen one-second hold + drag
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const t0 = await ev(`(function(){var r=document.getElementById('siniPlex').getBoundingClientRect();window.__t={x:r.left+r.width/2,y:r.top+r.height/2,l:r.left,t:r.top};return window.__t;})()`);
  const tp = [{ x: t0.x, y: t0.y }];
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp });
  await sleep(1250);
  const tp2 = [{ x: t0.x - 90, y: t0.y + 40 }];
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp2 });
  await sleep(150);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(400);
  const touched = await ev(`(function(){var r=document.getElementById('siniPlex').getBoundingClientRect();return {left:r.left,top:r.top};})()`);
  log('MAA-05 a one-second touch hold and drag moves the assistant', Math.abs(touched.left - (t0.l - 90)) < 12 && Math.abs(touched.top - (t0.t + 40)) < 12, JSON.stringify({ from: { left: t0.l, top: t0.t }, to: touched }));
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });

  const resetBtn = await ev(`!!document.querySelector('#siniPlex .maa-reset')`);
  log('MAA-06 a Reset Assistant Position control is available in the assistant', resetBtn === true, String(resetBtn));
  await sleep(800);
  await ev(`document.querySelector('#siniPlex .maa-reset').click()`); await sleep(500);
  const afterReset = await ev(`(function(){var r=document.getElementById('siniPlex').getBoundingClientRect();return {left:r.left,top:r.top,stored:localStorage.getItem('sevt.maa.plexla.test-device-A')};})()`);
  log('MAA-07 Reset restores the default placement and clears the saved position', Math.abs(afterReset.left - 18) < 4 && afterReset.stored === null, JSON.stringify(afterReset));

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 4)));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill(); server.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
