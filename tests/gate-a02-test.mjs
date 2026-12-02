import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9489, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html?v=25';
const ART = path.join(process.cwd(), 'tests', '_art');
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots');
const A = (f) => 'http://127.0.0.1:' + MOCK + '/art/' + f;
const IMG = { m1: A('movie1.png') };
const SBKEY = 'sb-hambdrilihbarknynxic-auth-token';
const SESSION = JSON.stringify({ access_token: 'good1', refresh_token: 'r', user: { id: 'u1', email: 'owner@example.com', user_metadata: { username: 'Sinistero' } } });
const M = { plexUp: true, sectionsFail: 2, sectionsCalls: 0, healthCalls: 0 };
const STATE = [{ rating_key: '5001', media_type: 'movie', position_ms: 12000, duration_ms: 24000, watched: false, queued: false, last_played_at: '2026-01-01T00:00:00Z' }];
const media = [{ container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', duration: 24000, Part: [{ key: '/library/parts/900/f.mp4' }] }];
const MOVIES = [{ ratingKey: 5001, type: 'movie', title: 'Alpha', year: 2020, thumb: IMG.m1, art: IMG.m1, duration: 24000, viewOffset: 0, viewCount: 0, Media: media, librarySectionID: 1 }];
function auth(req) { return (req.headers.authorization || '') === 'Bearer good1'; }
function page(items, q) { var s = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0; var n = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, '200'])[1], 10) || 200; return { MediaContainer: { size: Math.min(n, items.length - s), totalSize: items.length, Metadata: items.slice(s, s + n) } }; }
function readBody(req) { return new Promise(function (r) { var b = ''; req.on('data', function (c) { b += c; }); req.on('end', function () { r(b); }); }); }
const server = http.createServer(function (req, res) {
  var u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  if (u.indexOf('/art/') === 0) { var f = path.join(ART, u.slice(5)); if (fs.existsSync(f)) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(f)); } res.statusCode = 404; return res.end(); }
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'authorization, apikey, content-type, prefer, accept, range'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  res.setHeader('Content-Type', 'application/json');
  var send = function (s, b) { res.statusCode = s; res.end(JSON.stringify(b)); };
  if (u === '/health') { M.healthCalls++; if (!auth(req)) return send(401, { ok: false }); return send(200, { ok: M.plexUp, upstream: M.plexUp ? 'online' : 'offline', latencyMs: 6, auth: 'ok', bridge: 'ok' }); }
  if (u.indexOf('/rest/v1/media_state') === 0) { if (!auth(req)) return send(401, {}); if (req.method === 'GET') return send(200, STATE); return readBody(req).then(function (b) { var x = JSON.parse(b || '{}'); var i = STATE.findIndex(function (r) { return r.rating_key === x.rating_key; }); if (i >= 0) STATE[i] = x; else STATE.push(x); return send(201, [x]); }); }
  if (u.indexOf('/rest/v1/user_settings') === 0) { if (req.method === 'GET') return send(200, []); return readBody(req).then(function () { send(201, [{ data: {}, rev: 1 }]); }); }
  if (u.indexOf('/plex/') === 0) {
    if (!auth(req)) return send(401, { error: 'authentication required' });
    if (req.method !== 'GET') return send(405, {});
    var p = u.slice(5);
    if (p === '/library/sections') {
      M.sectionsCalls++;
      if (M.sectionsCalls <= M.sectionsFail) return send(400, { error: 'bad request' });
      return send(200, { MediaContainer: { friendlyName: 'Home', Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
    }
    if (p === '/library/onDeck') return send(200, { MediaContainer: { Metadata: [] } });
    var al = /^\/library\/sections\/(\d+)\/all$/.exec(p); if (al) return send(200, page(MOVIES, q));
    var md = /^\/library\/metadata\/(\d+)$/.exec(p); if (md) return send(200, { MediaContainer: { Metadata: MOVIES } });
    if (p === '/hubs/search') return send(200, { MediaContainer: { Hub: [] } });
    return send(200, { MediaContainer: { Metadata: [] } });
  }
  return send(200, { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9383, dir = path.join(process.cwd(), '.vga02');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
function send(method, params = {}) { return new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w = 3000) { await send('Page.navigate', { url: u }); await sleep(w); }
const R = []; function log(i, s, e) { R.push({ id: i, s, e }); console.log(`[${s}] ${i} :: ${e}`); }
async function waitFor(x, ms = 12000) { const t = Date.now(); while (Date.now() - t < ms) { const v = await ev(x); if (v) return v; await sleep(150); } return null; }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); }
async function seed(launch = true) {
  await nav(SITE + '/index.html', 800);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(SESSION)})`);
  await ev(`localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}')`);
  await ev(`localStorage.setItem('plexla.prefs', JSON.stringify({spotlight:false,pinned:[],motion:{enabled:false},legacyMigrated:true}))`);
  await ev(`localStorage.removeItem('plexla.bridge');localStorage.removeItem('plexer.bridge');sessionStorage.removeItem('plexla.session')`);
  await ev(`localStorage.setItem('plexla.launch', JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}))`);
  await nav(PLEXLA, launch ? 900 : 900);
}
async function uname() { return ev(`document.querySelector('#accountName')?document.querySelector('#accountName').textContent:null`); }
async function bodyHas(t) { return ev(`document.body.innerText.indexOf(${JSON.stringify(t)}) !== -1`); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { } await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 919, deviceScaleFactor: 1, mobile: false });

  await seed(true);
  // Identity must be visible immediately even though the first two library calls return HTTP 400.
  const identityEarly = await waitFor(`document.querySelector('#accountName') && document.querySelector('#accountName').textContent === 'Sinistero'`, 4000);
  log('ARX02/ARX05 Identity survives HTTP 400', identityEarly ? 'PASS' : 'FAIL', 'name=' + await uname());
  const guest = await bodyHas('Guest');
  log('ARX05 No Guest placeholder', !guest ? 'PASS' : 'FAIL', 'guest=' + guest);
  const recoveryShown = await waitFor(`document.body.innerText.indexOf('Media server temporarily unavailable') !== -1`, 4000);
  log('ARX06 Recoverable state for HTTP 400', recoveryShown ? 'PASS' : 'FAIL', 'recovery view');
  const msg400 = await bodyHas('HTTP 400');
  log('ARX08 400 diagnostics meaningful', msg400 ? 'PASS' : 'FAIL', 'HTTP 400 explained');
  await shot('ga02-identity-during-400-1180x919');
  // Automatic retry: third /library/sections call succeeds, homepage must render without a reload.
  const home = await waitFor(`!!document.querySelector('.deck-card') || !!document.querySelector('#homeRows .section')`, 20000);
  log('ARX07 Automatic library recovery', home ? 'PASS' : 'FAIL', 'home rendered');
  const nameAfter = await uname();
  log('ARX10 Identity preserved after recovery', nameAfter === 'Sinistero' ? 'PASS' : 'FAIL', nameAfter);
  await waitFor(`(function(){var e=document.querySelector('#connInd');return e&&e.textContent==='Connected to Plex Library';})()`, 10000);
  log('LCM01 Green requires verified upstream', (await ev(`document.querySelector('#connInd').textContent`)) === 'Connected to Plex Library' ? 'PASS' : 'FAIL', await ev(`document.querySelector('#connInd').textContent`));
  await shot('ga02-recovered-1180x919');

  // Upstream outage while connector stays online.
  M.plexUp = false;
  const amber = await waitFor(`(function(){var e=document.querySelector('#connInd');return e&&e.textContent.indexOf('Reconnecting')===0;})()`, 18000);
  log('LCM03 Temporary interruption amber', amber ? 'PASS' : 'FAIL', await ev(`document.querySelector('#connInd').textContent`));
  await shot('ga02-outage-amber-1180x919');
  const red = await waitFor(`(function(){var e=document.querySelector('#connInd');return e&&e.textContent==='Plex Library disconnected';})()`, 25000);
  log('LCM04 Extended outage red', red ? 'PASS' : 'FAIL', await ev(`document.querySelector('#connInd').textContent`));
  const identityOutage = await uname();
  log('ARX04/ARX08 Identity during outage', identityOutage === 'Sinistero' ? 'PASS' : 'FAIL', identityOutage);
  await shot('ga02-outage-red-1180x919');
  // Recovery.
  M.plexUp = true;
  M.sectionsFail = 0;
  const green = await waitFor(`(function(){var e=document.querySelector('#connInd');return e&&e.textContent==='Connected to Plex Library';})()`, 40000);
  log('LCM06 Recovery restores green', green ? 'PASS' : 'FAIL', await ev(`document.querySelector('#connInd').textContent`));
  log('LCM07 Failed library recovers without reload', (await ev(`!!document.querySelector('.deck-card') || !!document.querySelector('#homeRows .section')`)) ? 'PASS' : 'FAIL', 'home present');
  log('LCM08 Identity through outage/recovery', (await uname()) === 'Sinistero' ? 'PASS' : 'FAIL', await uname());
  await shot('ga02-recovery-green-1180x919');

  // Unconfigured deployment: no connector endpoint, no browser override.
  await nav(SITE + '/index.html', 700);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(SESSION)});localStorage.removeItem('plexla.connector.dev');localStorage.removeItem('plexla.bridge');localStorage.removeItem('plexer.bridge');sessionStorage.removeItem('plexla.session');localStorage.setItem('plexla.launch', JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}))`);
  await nav(PLEXLA, 2500);
  const cfg = await bodyHas('Media connector not configured');
  const cfgIdentity = await uname();
  log('RC11 Unconfigured endpoint is a controlled state', cfg ? 'PASS' : 'FAIL', 'configured=' + !cfg);
  log('ARX02 Identity shown without connector', cfgIdentity === 'Sinistero' ? 'PASS' : 'FAIL', cfgIdentity);
  await shot('ga02-connector-unconfigured-1180x919');
  // Retired Quick Tunnel override must be refused even in local dev.
  await ev(`localStorage.setItem('plexla.bridge','https://old.trycloudflare.com');sessionStorage.removeItem('plexla.session');localStorage.setItem('plexla.launch', JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}))`);
  await nav(PLEXLA, 2000);
  const cfg2 = await bodyHas('Media connector not configured');
  log('RC12 Retired Quick Tunnel override refused', cfg2 ? 'PASS' : 'FAIL', 'refused=' + cfg2);


  // Fresh responsive sweep on the corrected build.
  M.plexUp = true; M.sectionsFail = 0;
  await nav(SITE + '/index.html', 700);
  const vps = [[1920,1140],[1920,1079],[1180,980],[1180,919],[1366,768],[1024,768],[773,601],[768,1024],[390,844],[844,390],[320,568]];
  for (const [w, h] of vps) {
    await ev(`localStorage.setItem(${JSON.stringify(SBKEY)}, ${JSON.stringify(SESSION)});localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${MOCK}');sessionStorage.removeItem('plexla.session');localStorage.setItem('plexla.launch', JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}))`);
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await nav(PLEXLA, 2200);
    const m = await ev(`(function(){var d=document.documentElement;var n=document.querySelector('#accountName');var c=document.querySelector('#connInd');return {ov:Math.max(0,d.scrollWidth-window.innerWidth),name:n?n.textContent:null,conn:c?c.offsetWidth:0,rows:document.querySelectorAll('#homeRows .section').length};})()`);
    const ok = m && m.ov <= 1 && m.name === 'Sinistero' && m.conn > 0;
    log('RVP ' + w + 'x' + h, ok ? 'PASS' : 'FAIL', JSON.stringify(m));
    if ((w === 1180 && h === 919) || (w === 390) || (w === 844)) await shot('ga02-rvp-' + w + 'x' + h);
  }

  fs.writeFileSync(path.join(SHOTS, '_ga02_results.json'), JSON.stringify(R, null, 1));
  chrome.kill(); server.close();
  console.log('\nSUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch { } try { server.close(); } catch { } process.exit(1); });
