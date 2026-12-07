import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R2 — initial artwork under delayed authentication and transient
// 401s. No second Home click is allowed to be necessary.
const SITE = 'http://127.0.0.1:8899', PLEX = SITE + '/apps/plexla.html';
const MOCK = 9575, PORT = 9416;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
let validToken = 'expired', authDelay = 1200, art401 = 4, artCalls = 0, authCalls = 0;
function movie(k, t, y) { return { ratingKey: k, type: 'movie', title: t, year: y, duration: 5400000, summary: '', thumb: '/library/metadata/' + k + '/thumb', art: '/library/metadata/' + k + '/art', genres: [{ tag: 'Drama' }], viewOffset: 120000, addedAt: Date.now() - k, librarySectionID: 1, Media: [{ videoResolution: '1080', Part: [{ key: '/library/parts/1/1/file.mkv' }] }] }; }
const items = [movie(201, 'Continue One', 2024), movie(202, 'Continue Two', 2023), movie(203, 'Recent One', 2022), movie(204, 'Recent Two', 2021)];
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const p = req.url.split('?')[0];
  const j = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/auth/v1/token') {
    authCalls++;
    setTimeout(() => { validToken = 'good'; art401 = 4; j({ access_token: 'good', refresh_token: 'r2', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 't', email: 't@e.com' } }); }, authDelay);
    return;
  }
  if (p.indexOf('/rest/v1/') === 0) return j([]);
  if (p === '/health') return j({ ok: true, upstream: 'online' });
  if (/thumb|art|photo/.test(p)) {
    artCalls++;
    if ((req.headers.authorization || '') !== 'Bearer ' + validToken) { res.writeHead(401); return res.end('{}'); }
    if (art401 > 0) { art401--; res.writeHead(503); return res.end('{}'); }
    res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(PNG);
  }
  if (p === '/plex/library/sections') return j({ MediaContainer: { size: 1, Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } });
  if (p === '/plex/library/onDeck') return j({ MediaContainer: { Metadata: items.slice(0, 2) } });
  if (p === '/plex/library/sections/1/all') return j({ MediaContainer: { Metadata: items } });
  if (p === '/plex/hubs/search') return j({ MediaContainer: { Hub: [] } });
  if (p === '/plex/trailer') return j({ status: 'none', reason: 'no-official-trailer' });
  if (p.indexOf('/plex/library/metadata/') === 0) return j({ MediaContainer: { Metadata: [items[0]] } });
  j({ MediaContainer: { Metadata: [] } });
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r2-art'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map(); const errors = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160)); } }; }); }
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
  await ev(`localStorage.clear();localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('plexla.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.deviceKey','art-device');localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now()}));localStorage.setItem('plexla.prefs',JSON.stringify({cte:{enabled:true,muted:true},discovery:{enabled:false}}));localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'expired',refresh_token:'r1',expires_at:Math.floor(Date.now()/1000)-3600,user:{id:'t',email:'t@e.com'}}));`);

  await send('Page.navigate', { url: PLEX });
  // Observe without interacting (no Home click, no reload).
  let final = null;
  for (let i = 0; i < 24; i++) {
    await sleep(500);
    const a = await ev(`(function(){var imgs=Array.prototype.slice.call(document.querySelectorAll('#homeRows img, .deck-card img, .poster img'));var blob=imgs.filter(function(x){return (x.getAttribute('src')||'').indexOf('blob:')===0;}).length;return {total:imgs.length,blob:blob,missing:document.querySelectorAll('.art-missing').length,busy:!!document.querySelector('#homeRows .spinner')};})()`);
    if (a && a.total >= 4 && a.blob >= 4 && a.missing === 0) { final = a; break; }
    final = a;
  }
  log('ART-01 posters load on first open after a delayed token renewal', !!final && final.total >= 4 && final.blob >= 4, JSON.stringify(final));
  log('ART-02 no recoverable image remains as a broken placeholder', !!final && final.missing === 0, 'art-missing=' + (final && final.missing));
  log('ART-03 temporary 401/503 artwork responses were retried after renewal', artCalls >= 6 && art401 === 0 && authCalls >= 1, JSON.stringify({ artCalls, authCalls }));

  // The connection indicator must settle on Connected without user action.
  const conn = await ev(`document.getElementById('connInd').textContent`);
  log('ART-04 the connection settles on Connected without a manual refresh', /Connected/.test(String(conn)), String(conn));

  // Force a Home re-render and ensure it stays correct (no regression).
  await ev(`document.querySelector('.nav-item[data-nav="home"]').click()`); await sleep(2500);
  const after = await ev(`(function(){var imgs=Array.prototype.slice.call(document.querySelectorAll('#homeRows img, .deck-card img, .poster img'));return {total:imgs.length,blob:imgs.filter(function(x){return (x.getAttribute('src')||'').indexOf('blob:')===0;}).length,missing:document.querySelectorAll('.art-missing').length};})()`);
  log('ART-05 navigation keeps artwork resolved', after.total > 0 && after.blob >= Math.min(4, after.total) && after.missing === 0, JSON.stringify(after));

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill(); server.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
