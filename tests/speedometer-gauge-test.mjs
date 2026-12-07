import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.1 — premium speedometer gauge verification.
// Uses controlled simulated speed input (window.__spd.set). No physical driving.
const SITE = 'http://127.0.0.1:8899/index.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9397;
const dir = path.join(process.cwd(), '.vs031-spd');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map(); const errors = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 120)); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(expression) { const m = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__' + ((m.result.exceptionDetails.exception || {}).description || ''); return m.result && m.result.result ? m.result.result.value : undefined; }
async function nav(u) { await send('Page.navigate', { url: u }); await sleep(1500); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(500); }
async function shot(name) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); } }

let pass = 0, fail = 0;
function log(id, ok, e) { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } }
const HEX = { green: '34, 197, 94', yellow: '234, 203, 39', orange: '255, 152, 31', deep: '237, 89, 27', lightred: '255, 101, 101', darkred: '201, 30, 53' };
const rgb = (k) => 'rgb(' + HEX[k] + ')';

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');

  const pos = { x: 24, y: 216, w: 460, h: 380 };
  const layout = { clock: { x: 24, y: 24, w: 320, h: 168 }, weather: { x: 700, y: 24, w: 300, h: 200 }, speed: pos, ai: { x: 900, y: 240, w: 320, h: 300 }, links: { x: 24, y: 620, w: 648, h: 200 }, __visible: { clock: true, weather: true, speed: true, ai: false } };
  const layouts = {};
  ['tesla-fullscreen', 'tesla-compact', 'desktop', 'tablet', 'mobile-portrait', 'mobile-landscape'].forEach((k) => { layouts[k] = JSON.parse(JSON.stringify(layout)); });

  await setV(1280, 900);
  await nav(SITE); await sleep(300);
  await ev(`localStorage.clear();
    localStorage.setItem('sevt.layouts', ${JSON.stringify(JSON.stringify(layouts))});
    localStorage.setItem('sevt.profile', 'desktop');
    localStorage.setItem('sevt.device', 'desktop');
    localStorage.setItem('sevt.speedUnit', 'kmh');`);
  await nav(SITE); await sleep(2600);

  // Enable through the real gadget toggle path (layout normalisation drops a
  // hand-written __visible flag, so the UI path is used instead).
  await ev(`window.__gadgets.show('speed')`); await sleep(900);
  const hasGadget = await ev(`!!document.getElementById('gadget-speed')`);
  log('SPD-00 speedometer gadget renders', hasGadget === true, 'present=' + hasGadget);

  const st = () => ev(`window.__spd.state()`);

  const cases = [
    [0, 'green', 0], [40, 'green', 40], [79, 'green', 79], [80, 'yellow', 80],
    [99, 'yellow', 99], [100, 'orange', 100], [119, 'orange', 119], [120, 'deep', 120],
    [139, 'deep', 139], [140, 'lightred', 140], [141, 'darkred', 141], [160, 'darkred', 160], [200, 'darkred', 200]
  ];
  for (const [v, colorKey, shown] of cases) {
    await ev(`window.__spd.set(${v})`); await sleep(420);
    const s = await st();
    const okColor = s.color === rgb(colorKey);
    const okText = String(s.text) === String(shown);
    const frac = s.arcLen ? (s.arcLen - s.offset) / s.arcLen : -1;
    const okFill = Math.abs(frac - Math.min(1, v / 200)) < 0.05;
    log('SPD-' + String(v).padStart(3, '0') + ' km/h', okColor && okText && okFill, 'text=' + s.text + ' color=' + s.color + ' fill=' + frac.toFixed(2));
    await shot('s031-speed-' + v + 'kmh');
  }

  // Above gauge maximum: numeric accurate, arc capped at full
  await ev(`window.__spd.set(260)`); await sleep(420);
  let s = await st();
  log('SPD-260 above maximum keeps numeric, caps arc', String(s.text) === '260' && Math.abs(s.offset) < 1 && s.color === rgb('darkred'), 'text=' + s.text + ' offset=' + s.offset);

  // Decreasing speed retracts the arc
  await ev(`window.__spd.set(40)`); await sleep(420);
  const sLow = await st();
  log('SPD-DEC retracts on deceleration', sLow.offset > s.offset + 10 && sLow.color === rgb('green'), 'offset ' + s.offset.toFixed(1) + ' -> ' + sLow.offset.toFixed(1));

  // Unavailable measurement must not read as a verified zero
  await ev(`window.__spd.set(null)`); await sleep(320);
  s = await st();
  log('SPD-UNAV unavailable shows dash, empty arc, status', String(s.text) === '--' && Math.abs(s.offset - s.arcLen) < 1 && /Waiting for location/i.test(s.stateText), 'text=' + s.text + ' state=' + s.stateText);

  // Stale measurement
  await ev(`window.__spd.set(80); window.__spd.stale();`); await sleep(320);
  s = await st();
  log('SPD-STALE stale measurement is labelled', /signal lost|stale/i.test(s.stateText), 'text=' + s.text + ' state=' + s.stateText);

  // Permission denied
  await ev(`window.__spd.deny()`); await sleep(320);
  s = await st();
  log('SPD-DENY permission denied is labelled', /permission denied/i.test(s.stateText), 'state=' + s.stateText);
  await shot('s031-speed-unavailable');

  // Resize through the real gadget scaling path
  await ev(`window.__spd.set(118)`); await sleep(350);
  const sizes = [[300, 250, 'small'], [380, 320, 'medium'], [560, 460, 'large']];
  for (const [w, h, label] of sizes) {
    const ok = await ev(`window.__gadgets.resize('speed', ${w}, ${h})`);
    await sleep(500);
    const box = await ev(`(function(){var g=document.getElementById('gadget-speed');var b=g.getBoundingClientRect();var sc=g.querySelector('.g-scale');return {w:b.width,h:b.height,scale:sc?getComputedStyle(sc).transform:'none'};})()`);
    const inside = box && box.w <= w + 40 && box.h <= h + 40;
    log('SPD-SIZE ' + label + ' (' + w + 'x' + h + ')', ok === true && !!inside, JSON.stringify(box));
    await shot('s031-speed-size-' + label);
  }
  await ev(`window.__gadgets.resize('speed', 460, 380)`); await sleep(300);

  // ADS across mandatory Tesla viewports
  for (const [w, h] of [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919]]) {
    await setV(w, h); await sleep(600);
    await ev(`window.__spd.set(120)`); await sleep(400);
    const box = await ev(`(function(){var g=document.getElementById('gadget-speed');if(!g)return null;var b=g.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,sw:document.documentElement.scrollWidth,vw:innerWidth,vh:innerHeight};})()`);
    const ok = box && box.x >= -2 && box.y >= -2 && box.x + box.w <= box.vw + 2 && box.y + box.h <= box.vh + 2 && box.sw <= box.vw + 1;
    log('SPD-ADS ' + w + 'x' + h, !!ok, JSON.stringify(box));
    await shot('s031-speed-ads-' + w + 'x' + h);
  }

  log('SPD-RT no runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  chrome.kill();
  console.log('SUMMARY ' + (pass + fail) + ' checks, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); try { chrome.kill(); } catch {} process.exit(1); });
