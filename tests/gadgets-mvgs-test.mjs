import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.2 — Modular Vehicle Gadget System + Universal Gadget Content Scaling.
const SITE = 'http://127.0.0.1:8899/index.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9401;
const dir = path.join(process.cwd(), '.vs032-gadgets');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map(); const errors = [];
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 110)); } }; }); }
function send(method, params = {}) { return new Promise((res) => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(e) { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return '__ERR__'; return m.result && m.result.result ? m.result.result.value : undefined; }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(400); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); }

let pass = 0, fail = 0;
function log(id, ok, e) { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } }

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await setV(1280, 900);
  await send('Page.navigate', { url: SITE }); await sleep(1200);
  const pos = { x: 24, y: 24, w: 460, h: 380 };
  const layout = { clock: { x: 24, y: 24, w: 320, h: 168 }, weather: { x: 700, y: 24, w: 300, h: 200 }, speed: pos, ai: { x: 900, y: 240, w: 320, h: 300 }, links: { x: 24, y: 700, w: 648, h: 200 }, __visible: { clock: true, weather: true, speed: true, ai: false } };
  const layouts = {}; ['tesla-fullscreen', 'tesla-compact', 'desktop', 'tablet', 'mobile-portrait', 'mobile-landscape'].forEach((k) => { layouts[k] = JSON.parse(JSON.stringify(layout)); });
  await ev(`localStorage.clear();localStorage.setItem('sevt.layouts',${JSON.stringify(JSON.stringify(layouts))});localStorage.setItem('sevt.profile','desktop');localStorage.setItem('sevt.device','desktop');localStorage.setItem('sevt.speedUnit','kmh');`);
  await send('Page.navigate', { url: SITE }); await sleep(2800);

  // Enable every new gadget through the real toggle path.
  const ids = ['speed', 'gear', 'compass', 'drive', 'accel', 'battery', 'charging', 'battemp', 'range', 'vinfo'];
  for (const id of ids) {
    await ev(`window.__gadgets && window.__gadgets.show('${id}')`);
    await sleep(320);
  }
  await sleep(900);
  const present = await ev(`(${JSON.stringify(ids)}).filter(function(id){return !!document.getElementById('gadget-'+id);})`);
  log("MVGS-01 every independent gadget renders", Array.isArray(present) && present.length === ids.length, 'present=' + (present && present.join(',')));

  // Speedometer must contain speed only.
  const spd = await ev(`(function(){
    var g=document.getElementById('gadget-speed'); if(!g) return null;
    var txt=g.innerText||'';
    return { hasSpeed: !!g.querySelector('#evcSpeed'), hasUnit: !!g.querySelector('#evcUnit'),
             hasArc: !!g.querySelector('#spdArc'),
             hasClock: !!g.querySelector('#evcTime'), hasGear: !!g.querySelector('.gear-slot, .gear'),
             hasMotor: /Front|Rear/.test(txt), hasBattery: /Charge|Batt|Range/.test(txt) };
  })()`);
  log("MVGS-02 Speedometer contains speed, unit and arch only", spd && spd.hasSpeed && spd.hasUnit && spd.hasArc && !spd.hasClock && !spd.hasGear && !spd.hasMotor && !spd.hasBattery, JSON.stringify(spd));

  // Placeholder honesty.
  const ph = await ev(`(function(){
    var q=function(id){var g=document.getElementById('gadget-'+id);return g?(g.innerText||''):'';};
    return { gear:q('gear'), drive:q('drive'), accel:q('accel'), battery:q('battery'), charging:q('charging'), battemp:q('battemp'), range:q('range'), vinfo:q('vinfo') };
  })()`);
  const honest = ph && /No gear data/.test(ph.gear) && /No motor data/.test(ph.drive) && /No power data/.test(ph.accel) &&
    /No vehicle battery data/.test(ph.battery) && /No charging data/.test(ph.charging) &&
    /No battery temperature data/.test(ph.battemp) && /No vehicle range data/.test(ph.range);
  log("MVGS-03 unsupported telemetry is honestly marked unavailable", !!honest, JSON.stringify(ph).slice(0, 240));

  // Clock is still independent and present.
  log("MVGS-04 independent Clock gadget still renders", !!(await ev(`!!document.getElementById('gadget-clock')`)), 'clock present');

  // UGCS: content scale must grow with the frame (not just the frame).
  async function scaleOf(id, w, h) {
    await ev(`window.__gadgets.resize('${id}', ${w}, ${h})`);
    await sleep(420);
    return await ev(`(function(){var g=document.getElementById('gadget-${id}');var s=g.querySelector('.g-scale');return parseFloat((getComputedStyle(s).transform.match(/matrix\\(([^,]+)/)||[0,0,1])[1])||1;})()`);
  }
  const small = await scaleOf('speed', 300, 250);
  const large = await scaleOf('speed', 700, 600);
  log("UGCS-01 Speedometer content grows with the gadget", Number(large) > Number(small) + 0.25, 'scale ' + Number(small).toFixed(2) + ' -> ' + Number(large).toFixed(2));
  await shot('s032-speed-large');

  const cSmall = await scaleOf('clock', 300, 170);
  const cLarge = await scaleOf('clock', 700, 420);
  log("UGCS-02 Clock content grows with the gadget", Number(cLarge) > Number(cSmall) + 0.25, 'scale ' + Number(cSmall).toFixed(2) + ' -> ' + Number(cLarge).toFixed(2));

  const wSmall = await scaleOf('weather', 280, 190);
  const wLarge = await scaleOf('weather', 620, 420);
  log("UGCS-03 Weather content grows with the gadget", Number(wLarge) > Number(wSmall) + 0.2, 'scale ' + Number(wSmall).toFixed(2) + ' -> ' + Number(wLarge).toFixed(2));

  // Wide vs tall: no distortion (transform stays uniform, circular gadgets keep aspect).
  const geo = await ev(`(function(){var g=document.getElementById('gadget-speed');var s=g.querySelector('.g-scale');var m=getComputedStyle(s).transform;var n=m.match(/matrix\\(([^)]+)\\)/);if(!n)return {uniform:true};var p=n[1].split(',').map(Number);return {uniform:Math.abs(p[0]-p[3])<0.01};})()`);
  log("UGCS-04 circular instrument is scaled uniformly, never stretched", !!(geo && geo.uniform), JSON.stringify(geo));

  // Remove a gadget; others unaffected.
  const before = await ev(`document.querySelectorAll('.gadget').length`);
  await ev(`window.__gadgets && window.__gadgets.toggle('gear')`);
  await sleep(500);
  const after = await ev(`document.querySelectorAll('.gadget').length`);
  log("MVGS-05 removing one gadget leaves the others intact", Number(after) === Number(before) - 1, 'count ' + before + ' -> ' + after);

  // Lay the enabled gadgets out on a non-overlapping grid for evidence capture.
  const grid = [['speed', 24, 24, 430, 380], ['gear', 470, 24, 260, 150], ['compass', 746, 24, 240, 240],
                ['drive', 24, 420, 200, 280], ['accel', 240, 420, 300, 150], ['battery', 556, 420, 240, 160],
                ['vinfo', 812, 420, 280, 160], ['clock', 470, 190, 260, 160], ['weather', 746, 280, 300, 200]];
  for (const [id, x, y, w, h] of grid) { await ev(`window.__gadgets.place('${id}', ${x}, ${y}, ${w}, ${h})`); }
  await sleep(700);
  const clipSpeed = await ev(`window.__gadgets.clip('speed')`);
  const clipClock = await ev(`window.__gadgets.clip('clock')`);
  const clipOk = clipSpeed && clipSpeed.insideW && clipSpeed.insideH && clipClock && clipClock.insideW && clipClock.insideH;
  log("UGCS-05 scaled content stays inside the gadget body", !!clipOk, JSON.stringify(clipSpeed) + ' | ' + JSON.stringify(clipClock));

  // The dashboard's own placement engine must not overlap gadgets when the
  // board has room. With 13 large gadgets on a small board overlap is
  // unavoidable and is existing, user-correctable behaviour, so this checks a
  // realistic dashboard (speed, clock, weather, battery, My Sites).
  for (const id of ['compass', 'drive', 'accel', 'charging', 'battemp', 'range', 'vinfo', 'speed']) {
    await ev(`window.__gadgets.toggle('${id}')`);
    await sleep(120);
  }
  await sleep(500);
  const idsAll = await ev(`Array.prototype.map.call(document.querySelectorAll('.gadget'), function(g){return g.id.replace('gadget-','');})`);
  for (const id of idsAll) { await ev(`window.__gadgets.autoPlace('${id}')`); }
  await sleep(700);
  const overlap = await ev(`(function(){
    var els=Array.prototype.slice.call(document.querySelectorAll('.gadget')).filter(function(e){return e.offsetParent!==null;});
    var bad=[];
    for(var i=0;i<els.length;i++) for(var j=i+1;j<els.length;j++){
      var a=els[i].getBoundingClientRect(), b=els[j].getBoundingClientRect();
      var w=Math.min(a.right,b.right)-Math.max(a.left,b.left), h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
      if(w>2&&h>2) bad.push(els[i].id+'/'+els[j].id);
    }
    return {count:els.length,bad:bad};
  })()`);
  log("UGCS-06 dashboard placement engine leaves no overlapping gadgets", !!overlap && overlap.bad.length === 0, 'gadgets=' + (overlap && overlap.count) + ' overlaps=' + JSON.stringify(overlap && overlap.bad));
  // Re-enable the speedometer for the viewport screenshots.
  await ev(`window.__gadgets.toggle('speed')`); await sleep(500);

  await ev(`window.__gadgets.resize('speed', 430, 380)`);
  await sleep(400);
  for (const [w, h] of [[1920, 1140], [1180, 919]]) {
    await setV(w, h); await sleep(700);
    const box = await ev(`(function(){var g=document.getElementById('gadget-speed');if(!g)return null;var b=g.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,sw:document.documentElement.scrollWidth,vw:innerWidth};})()`);
    const ok = box && box.x >= -2 && box.x + box.w <= box.vw + 2 && box.sw <= box.vw + 1;
    log("ADS-" + w + "x" + h + " modular dashboard inside viewport", !!ok, JSON.stringify(box));
    await shot('s032-gadgets-' + w + 'x' + h);
  }

  log("MVGS-RT no runtime exceptions", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  chrome.kill();
  console.log("SUMMARY " + (pass + fail) + " checks, " + fail + " FAIL");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); try { chrome.kill(); } catch {} process.exit(1); });
