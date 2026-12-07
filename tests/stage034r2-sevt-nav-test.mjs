import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R2 — SEVT navigation, canonical Home URL, Media entries,
// middle-button assistant drag and adaptive chat.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/index.html';
const MOCK = 9573, PORT = 9414;
let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('[]');
}).listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r2-sevt'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });
let ws, msgId = 0; const pending = new Map(); const errors = []; const navs = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160)); } else if (m.method === 'Page.frameNavigated' && m.params.frame && !m.params.frame.parentId) { navs.push(m.params.frame.url); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(e) { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__'; return m.result && m.result.result ? m.result.result.value : undefined; }

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: APP + '#media' }); await sleep(1200);
  await ev(`localStorage.clear();localStorage.setItem('sevt.deviceKey','r2-sevt');localStorage.setItem('sevt.cloud.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sevt.auth.endpoint','http://127.0.0.1:${MOCK}');localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'u@e.com'}}));`);
  await send('Page.navigate', { url: APP + '#media' }); await sleep(3200);

  const tabs = await ev(`Array.prototype.map.call(document.querySelectorAll('.tabs .tab'), function (t) { return { v: t.getAttribute('data-view'), t: t.textContent.trim(), id: t.id }; })`);
  const seq = tabs.map((x) => x.t);
  const expected = ['Home', 'Plexla', 'Media', 'GPS', 'EV Car', 'AI Assist', 'Settings'];
  log('NAV-01 primary navigation is Home → Plexla → Media → GPS → EV Car → AI Assist → Settings', JSON.stringify(seq) === JSON.stringify(expected), JSON.stringify(seq));
  log('NAV-02 YouTube is no longer a primary tab', tabs.every((x) => x.v !== 'youtube' && x.t !== 'YouTube'), JSON.stringify(tabs.map((x) => x.v)));

  await ev(`(function(){var t=document.querySelector('.tab[data-view="media"]');t.click();})()`); await sleep(600);
  const media = await ev(`(function(){var g=document.getElementById('mediaGrid');var txt=g?g.textContent:'';return {plexla:/PLEXLA/i.test(txt),youtube:/youtube/i.test(txt),html:(g?g.innerHTML:'').slice(0,300)};})()`);
  log('NAV-03 Media keeps both YouTube and Plexla', media.plexla === true && media.youtube === true, JSON.stringify({ plexla: media.plexla, youtube: media.youtube }));

  const before = await ev('location.href');
  await ev(`document.querySelector('.tab[data-view="home"]').click()`); await sleep(400);
  const after = await ev('location.href');
  log('NAV-04 Home removes the obsolete #media fragment', before.indexOf('#media') !== -1 && after.indexOf('#media') === -1 && after.indexOf('#') === -1, JSON.stringify({ before, after }));

  // Plexla tab actually navigates to the app
  navs.length = 0;
  await ev(`document.getElementById('navPlexla').click()`); await sleep(1800);
  const wentPlexla = navs.some((u) => /apps\/plexla\.html/.test(u));
  log('NAV-05 the Plexla tab opens the Plexla application', wentPlexla, JSON.stringify(navs.slice(-2)));
  await send('Page.navigate', { url: APP }); await sleep(3000);

  // middle-button assistant drag (immediate)
  const dock = await ev(`(function(){var e=document.getElementById('siniDock');if(!e)return null;var r=e.getBoundingClientRect();return {left:r.left,top:r.top,x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};})()`);
  log('NAV-06 the SEVT assistant is present', !!dock, JSON.stringify(dock));
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: dock.x, y: dock.y, button: 'middle', buttons: 4, clickCount: 1 });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: dock.x - 300, y: dock.y - 500, button: 'middle', buttons: 4 });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: dock.x - 300, y: dock.y - 500, button: 'middle', buttons: 0, clickCount: 1 });
  await sleep(400);
  const moved = await ev(`(function(){var r=document.getElementById('siniDock').getBoundingClientRect();return {left:r.left,top:r.top};})()`);
  log('NAV-07 middle-button drag moves the SEVT assistant immediately', moved.left !== dock.left && moved.top < dock.top - 200, JSON.stringify({ from: dock, to: moved }));

  await sleep(500);
  await ev(`document.getElementById('siniDockBtn').click()`); await sleep(500);
  const chat = await ev(`(function(){var p=window.SEVT_MAA.panel('sevt');var el=document.getElementById('siniPanel');return {panel:p,hidden:el.hidden,input:!!document.getElementById('siniDockInput'),send:!!document.getElementById('siniDockSend')};})()`);
  log('NAV-08 the SEVT adaptive chat stays fully inside the viewport', !!chat.panel && chat.panel.inView && chat.hidden === false && chat.input && chat.send, JSON.stringify(chat));

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill(); server.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
