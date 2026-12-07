import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.3 — Universal Selection System verification on SEVT.
const SITE = 'http://127.0.0.1:8899/index.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9405;
const dir = path.join(process.cwd(), '.vs033-uss');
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
  await send('Page.navigate', { url: SITE }); await sleep(2600);

  // Open Settings → AI tab (where the selection-heavy settings live).
  await ev(`(function(){var t=document.querySelector('[data-view="settings"]'); if(t) t.click();})()`);
  await sleep(900);
  await ev(`(function(){var b=document.querySelector('[data-stab="ai"]'); if(b) b.click();})()`);
  await sleep(1400);

  const stats = await ev(`window.__uss ? window.__uss.stats() : null`);
  log('USS-01 native selects are replaced by USS controls', !!stats && stats.selects > 0 && stats.nativeVisible === 0 && stats.wraps >= stats.selects, JSON.stringify(stats));

  // Segmented control changes the underlying value and fires change.
  // Pick whichever real setting the enhancer chose to render as segmented.
  const seg = await ev(`(function(){
    var segs=document.querySelectorAll('.uss-seg');
    if(!segs.length) return null;
    var seg=segs[0];
    var wrap=seg.closest('.uss-wrap');
    var sel=wrap.previousElementSibling;
    if(!sel || sel.tagName!=='SELECT') { sel=wrap.parentNode.querySelector('select'); }
    var opts=seg.querySelectorAll('.uss-opt');
    return { count: opts.length, id: sel?sel.id:'', value: sel?sel.value:null,
             labels: Array.prototype.map.call(opts,function(o){return o.textContent;}) };
  })()`);
  let segAfter = null;
  if (seg && seg.count > 1) {
    await ev(`(function(){
      var seg=document.querySelector('.uss-seg');
      var wrap=seg.closest('.uss-wrap');
      var sel=wrap.parentNode.querySelector('select');
      var opts=seg.querySelectorAll('.uss-opt');
      var other=Array.prototype.filter.call(opts,function(o){return o.getAttribute('data-uss-value')!==sel.value;})[0];
      window.__ussBefore=sel.value;
      other.click();
    })()`);
    await sleep(450);
    segAfter = await ev(`(function(){
      var seg=document.querySelector('.uss-seg');
      var wrap=seg.closest('.uss-wrap');
      var sel=wrap.parentNode.querySelector('select');
      var on=seg.querySelector('.uss-opt.on');
      return { value: sel.value, before: window.__ussBefore, marked: on?on.getAttribute('data-uss-value'):null };
    })()`);
  }
  log('USS-02 segmented control updates the real value', !!seg && seg.count > 1 && !!segAfter && segAfter.value === segAfter.marked && segAfter.value !== segAfter.before, JSON.stringify(seg) + ' -> ' + JSON.stringify(segAfter));
  await shot('s033-uss-segmented-1280x900');

  // Popup presentation.
  const popupOpen = await ev(`(function(){
    var sel=document.getElementById('uvrsSource'); if(!sel) return 'no-select';
    var wrap=sel.parentNode.querySelector('.uss-wrap'); if(!wrap) return 'no-wrap';
    var trig=wrap.querySelector('.uss-trigger'); if(!trig) return 'no-trigger';
    trig.click(); return 'opened';
  })()`);
  await sleep(500);
  const popupState = await ev(`(function(){var ov=document.querySelector('.uss-overlay');if(!ov)return null;return {items:ov.querySelectorAll('.uss-item').length, title:(ov.querySelector('.uss-pop-head span')||{}).textContent||''};})()`);
  let popupPick = null;
  if (popupState && popupState.items > 0) {
    await ev(`(function(){var ov=document.querySelector('.uss-overlay');var items=ov.querySelectorAll('.uss-item');var target=Array.prototype.filter.call(items,function(b){return b.textContent.indexOf('Vehicle')!==-1;})[0]||items[items.length-1];target.click();})()`);
    await sleep(400);
    popupPick = await ev(`(function(){var sel=document.getElementById('uvrsSource');var w=sel.parentNode.querySelector('.uss-wrap');return {value:sel.value,label:(w.querySelector('[data-uss-label]')||{}).textContent||'',closed:!document.querySelector('.uss-overlay')};})()`);
  }
  log('USS-03 popup lists options and writes the chosen value', popupOpen === 'opened' && !!popupState && popupState.items > 0 && !!popupPick && popupPick.value === 'vehicle' && popupPick.closed, JSON.stringify(popupState) + ' -> ' + JSON.stringify(popupPick));
  await shot('s033-uss-popup-1280x900');

  // Searchable panel on a long synthetic list.
  await ev(`(function(){
    var d=document.createElement('div'); d.id='ussTestHost';
    d.innerHTML='<select class="input" id="ussTestSel" data-uss="search">' +
      Array.from({length:20},function(_,i){return '<option value="v'+i+'">Option '+i+'</option>';}).join('') + '</select>';
    document.querySelector('#view-settings .content, #view-settings').appendChild(d);
    window.__uss.enhance(d);
  })()`);
  await sleep(400);
  const searchOpen = await ev(`(function(){var s=document.getElementById('ussTestSel');var w=s.parentNode.querySelector('.uss-wrap');var t=w.querySelector('.uss-trigger');if(!t)return 'no-trigger';t.click();return 'opened';})()`);
  await sleep(400);
  const searchState = await ev(`(function(){var i=document.querySelector('.uss-overlay .uss-search');return i?{hasSearch:true}:null;})()`);
  let filtered = null;
  if (searchState) {
    await ev(`(function(){var i=document.querySelector('.uss-overlay .uss-search');i.value='Option 7';i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await sleep(350);
    filtered = await ev(`(function(){var r=document.querySelector('.uss-overlay .uss-results');return {count:r.querySelectorAll('.uss-item').length, text:r.textContent.slice(0,40)};})()`);
    await ev(`(function(){var r=document.querySelector('.uss-overlay .uss-results');var b=r.querySelector('.uss-item');if(b)b.click();})()`);
    await sleep(300);
  }
  const searchPick = await ev(`(function(){var s=document.getElementById('ussTestSel');return s?s.value:null;})()`);
  log('USS-04 searchable panel filters and selects', searchOpen === 'opened' && !!searchState && !!filtered && filtered.count === 1 && !!searchPick, JSON.stringify(filtered) + ' value=' + searchPick);
  await shot('s033-uss-search-1280x900');

  // Tesla compact viewport: controls remain usable.
  await setV(1180, 919); await sleep(700);
  const tesla = await ev(`(function(){
    var w=document.querySelector('#view-settings .uss-wrap'); if(!w) return null;
    var r=w.getBoundingClientRect();
    return {x:r.x,y:r.y,w:r.width,h:r.height,vw:innerWidth,visible:r.width>40};
  })()`);
  log('USS-05 USS remains usable at 1180x919', !!tesla && tesla.visible && tesla.x >= 0 && tesla.x + tesla.w <= tesla.vw + 1, JSON.stringify(tesla));
  await shot('s033-uss-tesla-1180x919');

  log('USS-RT no runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  chrome.kill();
  console.log('SUMMARY ' + (pass + fail) + ' checks, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); try { chrome.kill(); } catch {} process.exit(1); });
