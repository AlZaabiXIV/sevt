import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.9-R1 — sidebar ellipsis visibility with genuine pointer movement.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/apps/plexla.html';
const PORT = 9477, CONNECTOR_PORT = 9619;
const FIX = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');
let pass = 0, fail = 0; const obs = [];
const log = (id, ok, ev) => { obs.push({ id, ok: !!ok, evidence: String(ev).slice(0, 600) }); if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };

const libs = [{ key: 1, title: 'English Movies', type: 'movie' }, { key: 2, title: 'Hindi Movies', type: 'movie' }, { key: 3, title: 'TV Shows', type: 'show' }];
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1'); const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/health') return json({ ok: true, upstream: 'online', version: '2.2.5-avrc' });
  if (p === '/plex/library/sections') return json({ MediaContainer: { size: libs.length, Directory: libs } });
  if (/sections\/\d+\/all$/.test(p)) return json({ MediaContainer: { size: 0, Metadata: [] } });
  if (/metadata\/\d+$/.test(p)) return json({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/onDeck') return json({ MediaContainer: { size: 0, Metadata: [] } });
  json({ MediaContainer: { Metadata: [], Directory: [] } });
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = 'F:/My_Projects/SEVT/.vs039r1-sidebar';
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const errors = [];
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description }; return m.result && m.result.result ? m.result.result.value : undefined; };
const move = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' }); await sleep(320); };
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

const rows = () => ev(`Array.prototype.map.call(document.querySelectorAll('#libNav .lib-row'),function(r){
  var b=r.getBoundingClientRect(); var m=r.querySelector('.lib-more');
  return {name:(r.querySelector('.lib-item span')||{}).textContent||'', x:Math.round(b.left+b.width/2), y:Math.round(b.top+b.height/2), opacity:m?getComputedStyle(m).opacity:null};
})`);

(async () => {
  await new Promise((r) => server.listen(CONNECTOR_PORT, '127.0.0.1', r));
  for (let i = 0; i < 80; i++) { try { const x = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (x.ok) break; } catch {} await sleep(400); }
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
  await send('Page.navigate', { url: APP }); await sleep(6500);

  const list0 = await rows();
  log('SB-01 the sidebar lists libraries', list0.length >= 3, JSON.stringify(list0.map((r) => r.name)));
  await move(700, 700); // pointer away from the sidebar
  const idle = await rows();
  log('SB-02 no ellipsis is visible without hover', idle.every((r) => r.opacity === '0'), JSON.stringify(idle.map((r) => r.opacity)));

  await move(list0[0].x, list0[0].y);
  const h1 = await rows();
  log('SB-03 hovering the first row reveals only its ellipsis',
    h1[0].opacity === '1' && h1.slice(1).every((r) => r.opacity === '0'), JSON.stringify(h1.map((r) => r.opacity)));

  await move(list0[1].x, list0[1].y);
  const h2 = await rows();
  log('SB-04 moving to the second row moves the ellipsis with it',
    h2[1].opacity === '1' && h2[0].opacity === '0' && h2[2].opacity === '0', JSON.stringify(h2.map((r) => r.opacity)));

  await move(700, 700);
  const left = await rows();
  log('SB-05 leaving the sidebar hides it again', left.every((r) => r.opacity === '0'), JSON.stringify(left.map((r) => r.opacity)));

  // Keyboard focus still exposes the control.
  await ev(`(function(){var b=document.querySelector('#libNav .lib-row .lib-item'); if(b) b.focus();})()`);
  await sleep(300);
  const focus = await rows();
  log('SB-06 keyboard focus exposes the control', focus[0].opacity === '1', JSON.stringify(focus.map((r) => r.opacity)));

  // The menu stays reachable while open.
  await ev(`(function(){var r=document.querySelector('#libNav .lib-row');var b=r.querySelector('.lib-more'); if(b) b.click();})()`);
  await sleep(500);
  const menu = await ev(`(function(){var m=document.getElementById('ctxMenu');return {open:!!m&&!m.hidden, items:Array.prototype.map.call(m?m.querySelectorAll('button'):[],function(x){return x.textContent.trim();})};})()`);
  log('SB-07 the contextual menu opens with the library actions', menu.open && menu.items.length >= 3, JSON.stringify(menu.items));

  log('SB-08 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync('F:/My_Projects/SEVT/DONE/stage039-r1-sidebar-results.json', JSON.stringify({ at: new Date().toISOString(), pass, fail, observations: obs }, null, 2));
  try { chrome.kill(); } catch (e) {}
  try { server.close(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
