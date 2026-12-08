import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.5 — UAIH three-field interface, automatic catalogs, single scroll.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/index.html', PORT = 9423;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs035-ai'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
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
  await send('Page.navigate', { url: APP }); await sleep(3000);
  await ev(`(function(){
    window.__calls=[]; window.__applied=null;
    window.SEVT_AI_HUB_BRIDGE={invoke:function(a,d){
      window.__calls.push({a:a,d:d});
      if(a==='list') return Promise.resolve({ok:true,data:{ok:true,configs:[]}});
      if(a==='catalog') return Promise.resolve({ok:true,data:{ok:true,providers:[]}});
      if(a==='save') return Promise.resolve({ok:true,data:{ok:true,id:'c9'}});
      if(a==='discover_draft') return Promise.resolve({ok:true,data:{ok:true,models:[{id:'live-model-a'},{id:'live-model-b'}]}});
      if(a==='test_draft') return window.__failDraft
        ? Promise.resolve({ok:false,data:{ok:false,result:{ok:false,error:'Authentication failed'}}})
        : Promise.resolve({ok:true,data:{ok:true,result:{ok:true,latencyMs:321},balance:{ok:false,reason:'Balance unavailable through this API'}}});
      if(a==='test') return Promise.resolve({ok:true,data:{ok:true,result:{latencyMs:321}}});
      if(a==='balance') return Promise.resolve({ok:true,data:{ok:false,reason:'Balance unavailable through this API'}});
      if(a==='activate') return Promise.resolve({ok:true,data:{ok:true}});
      return Promise.resolve({ok:true,data:{ok:true}});
    },applied:function(c){window.__applied=c;}};
    var host=document.createElement('div');host.id='hubtest';host.style.maxWidth='900px';host.style.margin='24px auto';
    document.body.appendChild(host); window.AIHub.render(host);
  })()`);
  await sleep(400);

  const layout = await ev(`(function(){return {prov:document.getElementById('aihProviderLabel').textContent,model:document.getElementById('aihModelLabel').textContent,key:!!document.getElementById('aihKey'),test:!!document.getElementById('aihTest'),save:!!document.getElementById('aihSave'),adv:document.querySelector('.aih-adv').open};})()`);
  log('UAIH-01 standard interface is Provider, Model, API Key with Test and Save', layout.prov === 'OpenAI' && /gpt-4o/.test(layout.model) && layout.key && layout.test && layout.save && layout.adv === false, JSON.stringify(layout));
  const clean = await ev(`document.getElementById('aihProviderLabel').textContent.indexOf('—') === -1 && document.getElementById('aihProviderLabel').textContent.indexOf('Major') === -1`);
  log('UAIH-02 provider names carry no category suffix', clean === true, String(clean));

  // Provider picker: clean names, Custom last, single results scroller
  await ev(`document.getElementById('aihProviderBtn').click()`); await sleep(300);
  const picker = await ev(`(function(){var pop=document.querySelector('.aih-pop');var res=document.querySelector('.aih-results');var labels=Array.prototype.map.call(res.querySelectorAll('.aih-result'),function(b){return b.textContent.trim();});return {open:!!pop,names:labels.slice(0,6),last:labels[labels.length-1],scroll:getComputedStyle(res).overflowY,body:document.body.classList.contains('aih-modal-open'),fixedHead:!!document.querySelector('.aih-pop-head'),fixedSearch:!!document.querySelector('.aih-search-wrap')};})()`);
  log('UAIH-03 provider picker has one result scroller, fixed head/search and Custom last', picker.open && picker.scroll === 'auto' && picker.body && picker.fixedHead && picker.fixedSearch && /Custom Provider/.test(picker.last) && picker.names.every(function (n) { return n.indexOf('—') === -1; }), JSON.stringify(picker));
  await ev(`document.querySelector('.aih-x').click()`); await sleep(200);

  // Automatic model population on provider change
  await ev(`document.getElementById('aihProviderBtn').click()`); await sleep(250);
  await ev(`Array.prototype.filter.call(document.querySelectorAll('.aih-result'),function(b){return /OpenRouter/.test(b.textContent);})[0].click()`); await sleep(300);
  const auto = await ev(`(function(){return {prov:document.getElementById('aihProviderLabel').textContent,model:document.getElementById('aihModelLabel').textContent};})()`);
  log('UAIH-04 changing provider automatically loads that provider\'s model catalog', auto.prov === 'OpenRouter' && /claude|gpt-4o/.test(auto.model), JSON.stringify(auto));

  // model picker contents
  await ev(`document.getElementById('aihModelBtn').click()`); await sleep(250);
  const models = await ev(`Array.prototype.map.call(document.querySelectorAll('.aih-results .aih-result'),function(b){return b.textContent.trim();})`);
  await ev(`document.querySelector('.aih-x').click()`); await sleep(200);
  log('UAIH-05 model list is populated automatically without pressing Discover', models.length >= 3 && models.some(function (m) { return /anthropic\//.test(m); }), JSON.stringify(models.slice(0, 5)));

  // test connection with a key
  await ev(`(function(){document.getElementById('aihKey').value='sk-test-123';document.getElementById('aihTest').click();})()`);
  await sleep(900);
  const res = await ev(`(function(){return {status:document.getElementById('aihStatus').textContent,balance:(document.getElementById('aihBalance')||{}).textContent||'',key:document.getElementById('aihKey').value,calls:(window.__calls||[]).map(function(c){return c.a;})};})()`);
  log('UAIH-06 Test Connection genuinely tests the selected model and reports latency', /Connected/.test(res.status) && /321/.test(res.status), res.status);
  log('UAIH-07 unsupported balance is shown honestly and the key field is cleared', /unavailable/i.test(res.balance) && res.key === '', JSON.stringify({ balance: res.balance, key: res.key }));

  // Save activates and reports
  await ev(`(function(){document.getElementById('aihKey').value='sk-test-123';document.getElementById('aihSave').click();})()`);
  await sleep(900);
  const saved = await ev(`(function(){return {status:document.getElementById('aihStatus').textContent,applied:window.__applied,calls:(window.__calls||[]).map(function(c){return c.a;})};})()`);
  log('UAIH-08 Save validates and activates the selected provider/model', /saved and active/i.test(saved.status) && saved.applied && saved.applied.provider === 'openrouter', JSON.stringify({ status: saved.status, applied: saved.applied && saved.applied.provider }));

  // Transactional safety: a failed test must not save or activate anything.
  await ev(`(function(){window.__failDraft=true;window.__applied=null;var before=window.__calls.length;window.__calls=[];document.getElementById('aihKey').value='sk-bad-key';document.getElementById('aihSave').click();window.__before=before;})()`);
  await sleep(900);
  const failedTest = await ev(`(function(){return {status:document.getElementById('aihStatus').textContent,actions:(window.__calls||[]).map(function(c){return c.a;}),applied:!!window.__applied};})()`);
  log('UAIH-10 a failed connection test never saves or activates the candidate',
    /failed/i.test(failedTest.status) && failedTest.actions.indexOf('save') === -1 && failedTest.actions.indexOf('activate') === -1 && failedTest.applied === false,
    JSON.stringify(failedTest));

  const leaked = await ev(`JSON.stringify(localStorage).indexOf('sk-test-123') === -1`);
  log('UAIH-09 credentials never enter browser preferences', leaked === true, 'absent');

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} process.exit(1); });
