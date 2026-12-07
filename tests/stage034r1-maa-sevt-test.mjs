import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R1 — Movable AI Assistant in SEVT (same shared module).
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/index.html?cb=' + Date.now();
const MOCK = 9566, PORT = 9409;
let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end('[]');
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r1-sevt');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
let ws, msgId = 0; const pending = new Map(); const errors = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160)); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(e) { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__'; return m.result && m.result.result ? m.result.result.value : undefined; }

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: SITE + '/index.html' }); await sleep(1200);
  await ev(`localStorage.clear();localStorage.setItem('sevt.deviceKey','test-device-A');localStorage.setItem('sevt.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'u@e.com'}}));`);
  await send('Page.navigate', { url: APP }); await sleep(1500);

  let dock = null;
  for (let i = 0; i < 20; i++) { dock = await ev(`(function(){var e=document.getElementById('siniDock');if(!e)return null;var r=e.getBoundingClientRect();return {left:r.left,top:r.top,w:r.width,h:r.height};})()`); if (dock) break; await sleep(500); }
  log('MAA-S1 the SEVT floating assistant is present and bound', !!dock && !!(await ev(`!!document.querySelector('#siniDock[data-maa-app="sevt"]')`)), JSON.stringify(dock));

  const m = { x: dock.left + dock.w / 2, y: dock.top + dock.h / 2 };
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: m.x, y: m.y, button: 'right', buttons: 2, clickCount: 1 });
  await sleep(1250);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: m.x - 140, y: m.y - 80, button: 'right', buttons: 2 });
  await sleep(150);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: m.x - 140, y: m.y - 80, button: 'right', buttons: 0, clickCount: 1 });
  await sleep(400);
  const moved = await ev(`(function(){var r=document.getElementById('siniDock').getBoundingClientRect();return {left:r.left,top:r.top};})()`);
  log('MAA-S2 right-button hold and drag moves the SEVT assistant', Math.abs(moved.left - (dock.left - 140)) < 8 && Math.abs(moved.top - (dock.top - 80)) < 8, JSON.stringify({ from: dock, to: moved }));

  const stored = await ev(`(function(){var raw=localStorage.getItem('sevt.maa.sevt.test-device-A');return raw?JSON.parse(raw):null;})()`);
  log('MAA-S3 the SEVT position is saved per device', !!stored && Math.abs(stored.x - moved.left) < 8, JSON.stringify(stored));

  const plexKey = await ev(`localStorage.getItem('sevt.maa.plexla.test-device-A')`);
  log('MAA-S4 SEVT and PLEXLA positions are independent', plexKey === null, 'plexla key=' + plexKey);

  await send('Page.navigate', { url: APP }); await sleep(3500);
  const restored = await ev(`(function(){var e=document.getElementById('siniDock');if(!e)return null;var r=e.getBoundingClientRect();return {left:r.left,top:r.top};})()`);
  log('MAA-S5 the SEVT position is restored after a reload', !!restored && Math.abs(restored.left - moved.left) < 10, JSON.stringify(restored));

  const hasReset = await ev(`!!document.querySelector('#siniDock .maa-reset')`);
  log('MAA-S6 a reset control exists in the SEVT assistant', hasReset === true, String(hasReset));

  // viewport boundary: drag far beyond the bottom-right, then verify it is clamped.
  const cur = await ev(`(function(){var r=document.getElementById('siniDock').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cur.x, y: cur.y, button: 'right', buttons: 2, clickCount: 1 });
  await sleep(1250);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 3000, y: 2000, button: 'right', buttons: 2 });
  await sleep(150);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 3000, y: 2000, button: 'right', buttons: 0, clickCount: 1 });
  await sleep(400);
  const clamp = await ev(`(function(){var r=document.getElementById('siniDock').getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,vw:innerWidth,vh:innerHeight};})()`);
  log('MAA-S7 the assistant is clamped inside the viewport', clamp.right <= clamp.vw && clamp.bottom <= clamp.vh && clamp.left >= 0 && clamp.top >= 0, JSON.stringify(clamp));

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill(); server.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
