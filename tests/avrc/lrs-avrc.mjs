import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.8-R1 — sidebar library reordering (LRS) acceptance.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/apps/plexla.html';
const PORT = 9471, CONNECTOR_PORT = 9615;
const FIX = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');
const OUT = path.join(process.cwd(), 'DONE', 'screenshots', 'stage038');
fs.mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0; const obs = [];
const log = (id, ok, ev) => { obs.push({ id, ok: !!ok, evidence: String(ev).slice(0, 650) }); if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };

const libs = [
  { key: 1, title: 'Movies', type: 'movie' },
  { key: 2, title: 'TV Shows', type: 'show' },
  { key: 3, title: 'Hindi Movies', type: 'movie' },
  { key: 4, title: 'Documentaries', type: 'movie' }
];
const movie = (k, t, section) => ({ ratingKey: k, key: '/library/metadata/' + k, type: 'movie', title: t, year: 2020,
  duration: 40000, thumb: '/library/metadata/' + k + '/thumb/1', addedAt: Date.now() - k, librarySectionID: section, viewOffset: 0,
  Media: [{ id: 'm' + k, container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/' + k + '/f.mkv' }] }] });

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1'); const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/health') return json({ ok: true, upstream: 'online', version: '2.2.5-avrc' });
  if (p === '/plex/library/sections') return json({ MediaContainer: { size: libs.length, Directory: libs } });
  const m = /^\/plex\/library\/sections\/(\d+)\/all$/.exec(p);
  if (m) return json({ MediaContainer: { size: 1, Metadata: [movie(Number(m[1]) * 10 + 1, 'Film ' + m[1], Number(m[1]))] } });
  if (/^\/plex\/library\/metadata\/\d+$/.test(p)) {
    const k = Number(p.split('/').pop());
    return json({ MediaContainer: { Metadata: [movie(k, 'Film ' + Math.floor(k / 10), Math.floor(k / 10))] } });
  }
  if (/children$/.test(p)) return json({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/onDeck') return json({ MediaContainer: { size: 0, Metadata: [] } });
  if (p.includes('/thumb')) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(path.join(FIX, 'thumb.png'))); }
  if (p.includes('/transcode/universal/start.m3u8')) { res.setHeader('Content-Type', 'application/vnd.apple.mpegurl'); return res.end(fs.readFileSync(path.join(FIX, 'hls', 'index.m3u8'))); }
  const seg = /(seg\d+\.ts)$/.exec(p);
  if (seg) { res.setHeader('Content-Type', 'video/mp2t'); return res.end(fs.readFileSync(path.join(FIX, 'hls', seg[1]))); }
  if (p === '/plex/availability') return json({ status: 'available' });
  json({ MediaContainer: { Metadata: [], Directory: [] } });
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(process.cwd(), '.vs038r1-lrs');
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const errors = [];
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description }; return m.result && m.result.result ? m.result.result.value : undefined; };
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(m.result.data, 'base64')); }
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
const order = () => ev(`Array.prototype.map.call(document.querySelectorAll('#libNav .lib-row'),function(r){return r.textContent.trim().split('\\n')[0];})`);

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
  await send('Page.navigate', { url: APP }); await sleep(7000);

  const libCount = await ev(`document.querySelectorAll('#libNav .lib-row').length`);
  log('LRS-01 the sidebar lists the authorised libraries', libCount >= 4, 'rows=' + libCount);
  const menus = await ev(`document.querySelectorAll('#libNav .lib-row .lib-more').length`);
  log('LRS-02 each library exposes a vertical three-dot control', menus >= 4, 'menus=' + menus);

  // Open the library menu and reach Reorder.
  const opened = await ev(`(function(){
    var row=document.querySelector('#libNav .lib-row');
    var btn=row.querySelector('.lib-more');
    if(btn){ btn.click(); return {via:'button'}; }
    row.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    return {via:'contextmenu'};
  })()`);
  await sleep(700);
  const menu = await ev(`(function(){
    var m=document.getElementById('ctxMenu'); if(!m||m.hidden) return {open:false};
    return {open:true, items:Array.prototype.map.call(m.querySelectorAll('button'),function(b){return b.textContent.trim();})};
  })()`);
  log('LRS-03 the library menu is reachable in the interface', menu && menu.open === true, JSON.stringify(opened) + ' ' + JSON.stringify(menu && menu.items));
  const reorderEntry = menu && menu.items ? menu.items.filter((x) => /reorder/i.test(x))[0] : null;
  log('LRS-04 the menu offers Reorder libraries', !!reorderEntry, String(reorderEntry));
  await ev(`(function(){var b=Array.prototype.filter.call(document.querySelectorAll('#ctxMenu button'),function(x){return /reorder/i.test(x.textContent);})[0]; if(b) b.click();})()`);
  await sleep(800);

  const mode = await ev(`(function(){var l=document.getElementById('libNav');
    return {list:!!l, grips:document.querySelectorAll('.lrs-grip').length, done:!!document.getElementById('lrsDone'), cancel:!!document.getElementById('lrsCancel'), rows:document.querySelectorAll('.lrs-row').length};})()`);
  log('LRS-05 Reorder enters a dedicated mode with handles, Done and Cancel',
    mode && mode.rows >= 4 && mode.grips >= 4 && mode.done && mode.cancel, JSON.stringify(mode));
  await shot('sidebar-reorder-mode');

  const before = await order();
  // Move the third library to the top using the accessible controls.
  await ev(`(function(){var ups=document.querySelectorAll('[data-lrs-up]'); if(ups.length>2){ups[2].click();}})()`);
  await sleep(500);
  const moved = await ev(`Array.prototype.map.call(document.querySelectorAll('#libNav .lrs-row'),function(r){return r.getAttribute('data-key');})`);
  await ev(`document.getElementById('lrsDone').click()`); await sleep(900);

  const afterDone = await order();
  log('LRS-06 Done commits a changed order', JSON.stringify(afterDone) !== JSON.stringify(before), JSON.stringify({ before: before, after: afterDone, draft: moved }));

  // Second change, then Cancel must restore the committed order.
  await ev(`(function(){var row=document.querySelector('#libNav .lib-row');var btn=row.querySelector('.lib-more'); if(btn) btn.click(); else row.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));})()`);
  await sleep(600);
  await ev(`(function(){var b=Array.prototype.filter.call(document.querySelectorAll('#ctxMenu button'),function(x){return /reorder/i.test(x.textContent);})[0]; if(b) b.click();})()`);
  await sleep(700);
  await ev(`(function(){var ups=document.querySelectorAll('[data-lrs-up]'); if(ups.length>2){ups[2].click();}})()`);
  await sleep(400);
  await ev(`document.getElementById('lrsCancel').click()`); await sleep(900);
  const afterCancel = await order();
  log('LRS-07 Cancel restores the last committed order', JSON.stringify(afterCancel) === JSON.stringify(afterDone), JSON.stringify({ committed: afterDone, afterCancel: afterCancel }));

  // Persistence across a reload.
  await send('Page.navigate', { url: APP }); await sleep(6500);
  const afterReload = await order();
  log('LRS-08 the committed order survives a reload', JSON.stringify(afterReload) === JSON.stringify(afterDone), JSON.stringify({ committed: afterDone, reloaded: afterReload }));

  log('LRS-09 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'stage038-r1-lrs-results.json'), JSON.stringify({ at: new Date().toISOString(), pass, fail, observations: obs }, null, 2));
  try { chrome.kill(); } catch (e) {}
  try { server.close(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
