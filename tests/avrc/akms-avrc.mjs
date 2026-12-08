import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.8 — AKMS: a selector on a vehicle browser must not summon the
// native keyboard until the owner explicitly asks to type.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/index.html';
const PORT = 9463;
const OUT = path.join(process.cwd(), 'DONE', 'screenshots', 'stage038');
fs.mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0;
const obs = [];
const log = (id, ok, ev) => { obs.push({ id, ok: !!ok, evidence: String(ev).slice(0, 600) }); if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(process.cwd(), '.vs038-akms');
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const errors = [];
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description }; return m.result && m.result.result ? m.result.result.value : undefined; };
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(m.result.data, 'base64')); }

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1920,1140', 'about:blank'], { stdio: 'ignore' });

(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160));
  }; });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1140, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.navigate', { url: APP }); await sleep(1200);
  await ev(`localStorage.clear();
    localStorage.setItem('sevt.deviceType','vehicle');
    localStorage.setItem('sevt.device','tesla');
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'a@b.c'}}));`);
  await send('Page.navigate', { url: APP }); await sleep(3500);

  await ev(`(function(){var t=document.querySelector('.tab[data-view="settings"]'); if(t) t.click();})()`);
  await sleep(800);
  await ev(`(function(){var b=document.querySelector('[data-stab="display"]'); if(b) b.click();})()`);
  await sleep(900);

  // The owner-reported surface: the AI Provider picker on a vehicle browser.
  await ev(`(function(){
    window.SEVT_AI_HUB_BRIDGE={invoke:function(a){
      if(a==='list')return Promise.resolve({ok:true,data:{ok:true,configs:[]}});
      if(a==='catalog')return Promise.resolve({ok:true,data:{ok:true,providers:[
        {id:'openai',name:'OpenAI',models:['gpt-4o','gpt-4o-mini'],catalog:false},
        {id:'anthropic',name:'Anthropic',models:['claude-sonnet-4-20250514'],catalog:false},
        {id:'deepseek',name:'DeepSeek',models:['deepseek-chat'],catalog:false},
        {id:'openrouter',name:'OpenRouter',models:['anthropic/claude-3.5-sonnet'],catalog:false},
        {id:'custom',name:'Custom Provider',models:[],catalog:false}]}});
      return Promise.resolve({ok:true,data:{ok:true}});
    },applied:function(){}};
    var t=document.querySelector('.tab[data-view="settings"]'); if(t) t.click();
  })()`);
  await sleep(700);
  await ev(`(function(){var b=document.querySelector('[data-stab="ai"]'); if(b) b.click();})()`);
  await sleep(900);
  await ev(`(function(){var b=document.getElementById('aihProviderBtn'); if(b) b.click();})()`);
  await sleep(700);

  const state = await ev(`(function(){
    var ov=document.querySelector('.aih-overlay'); if(!ov) return {open:false};
    var input=ov.querySelector('#aihPickSearch');
    var launch=ov.querySelector('#aihPickLaunch');
    var done=ov.querySelector('#aihPickDone');
    var active=document.activeElement;
    return {
      open:true, inputHidden:input?input.hidden:null, inputFocused:active===input,
      launcher:!!launch && !launch.hidden, doneHidden:done?done.hidden:null,
      items:ov.querySelectorAll('.aih-result').length, activeTag:active?active.tagName:'none'
    };
  })()`);
  log('AKMS-02 the provider picker opens without focusing an editable field',
    state && state.open && state.inputHidden === true && state.inputFocused === false && state.activeTag !== 'INPUT', JSON.stringify(state));
  log('AKMS-03 the provider list is immediately browsable', state && state.items >= 3 && state.launcher === true, JSON.stringify({ items: state && state.items, launcher: state && state.launcher }));
  await shot('akms-browse-1920x1140');

  await ev(`(function(){var b=document.getElementById('aihPickLaunch'); if(b) b.click();})()`);
  await sleep(400);
  const typing = await ev(`(function(){var ov=document.querySelector('.aih-overlay');var i=ov.querySelector('#aihPickSearch');var d=ov.querySelector('#aihPickDone');
    return {visible:!i.hidden,focused:document.activeElement===i,doneVisible:!!d&&!d.hidden};})()`);
  log('AKMS-04 Search explicitly activates the editable field', typing && typing.visible && typing.focused && typing.doneVisible, JSON.stringify(typing));

  await ev(`(function(){var i=document.getElementById('aihPickSearch'); i.value='deep'; i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await sleep(400);
  const filtered = await ev(`(function(){var items=Array.prototype.map.call(document.querySelectorAll('.aih-overlay .aih-result'),function(b){return b.textContent.trim();});return {n:items.length,names:items.slice(0,5)};})()`);
  log('AKMS-05 typing filters the provider list',
    filtered && filtered.n >= 1 && filtered.n < 10 && filtered.names.some(function (x) { return /DeepSeek/i.test(x); }),
    JSON.stringify(filtered));

  await ev(`(function(){var d=document.getElementById('aihPickDone'); if(d) d.click();})()`);
  await sleep(400);
  const afterDone = await ev(`(function(){var ov=document.querySelector('.aih-overlay');var i=ov.querySelector('#aihPickSearch');var l=ov.querySelector('#aihPickLaunch');
    return {inputHidden:i.hidden, focused:document.activeElement===i, launcher:!!l&&!l.hidden, text:l?l.textContent.trim():'', q:i.value};})()`);
  log('AKMS-06 Done releases the keyboard and keeps the query',
    afterDone && afterDone.inputHidden === true && afterDone.focused === false && afterDone.launcher === true && /deep/.test(afterDone.q), JSON.stringify(afterDone));

  await ev(`document.querySelector('.aih-overlay').querySelector('.aih-x').click()`);
  await sleep(400);
  const closed = await ev(`(function(){var ov=document.querySelector('.aih-overlay');return {open:!!ov, activeTag:document.activeElement?document.activeElement.tagName:'none'};})()`);
  log('AKMS-07 closing releases focus and removes the overlay', closed && closed.open === false && closed.activeTag !== 'INPUT', JSON.stringify(closed));

  // Standard browser mode still focuses immediately (desktop behaviour).
  await ev(`localStorage.setItem('sevt.keyboardMode','off')`);
  await send('Page.navigate', { url: APP }); await sleep(3000);
  await ev(`(function(){
    window.SEVT_AI_HUB_BRIDGE={invoke:function(a){
      if(a==='list')return Promise.resolve({ok:true,data:{ok:true,configs:[]}});
      if(a==='catalog')return Promise.resolve({ok:true,data:{ok:true,providers:[{id:'openai',name:'OpenAI',models:['gpt-4o'],catalog:false},{id:'custom',name:'Custom Provider',models:[],catalog:false}]}});
      return Promise.resolve({ok:true,data:{ok:true}});
    },applied:function(){}};
    var t=document.querySelector('.tab[data-view="settings"]'); if(t) t.click();
  })()`);
  await sleep(600);
  await ev(`(function(){var b=document.querySelector('[data-stab="ai"]'); if(b) b.click();})()`);
  await sleep(700);
  await ev(`(function(){var b=document.getElementById('aihProviderBtn'); if(b) b.click();})()`);
  await sleep(700);
  const desktop = await ev(`(function(){var ov=document.querySelector('.aih-overlay'); if(!ov) return {open:false};var i=ov.querySelector('#aihPickSearch');return {open:true,focused:document.activeElement===i,launcher:!!ov.querySelector('#aihPickLaunch')&&!ov.querySelector('#aihPickLaunch').hidden};})()`);
  log('AKMS-08 standard mode focuses the search field as before', desktop && desktop.open && desktop.focused === true && desktop.launcher === false, JSON.stringify(desktop));

  log('AKMS-09 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'stage038-akms-results.json'), JSON.stringify({ at: new Date().toISOString(), pass, fail, observations: obs }, null, 2));
  try { chrome.kill(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
