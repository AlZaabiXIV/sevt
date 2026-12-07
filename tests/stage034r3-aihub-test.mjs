import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4-R3 — UAIH interface: provider directory, model reuse, testing,
// balance classification and configuration activation.
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/index.html';
const PORT = 9421;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = path.join(process.cwd(), '.vs034r3-ai'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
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
    var cfg={id:'c1',name:'OpenRouter — Personal',provider:'openrouter',protocol:'openai',base_url:'https://openrouter.ai/api/v1',model:'anthropic/claude-3.5-sonnet',active:false,last_test:null};
    window.SEVT_AI_HUB_BRIDGE={invoke:function(a,d){
      window.__calls.push({a:a,d:d});
      if(a==='list') return Promise.resolve({ok:true,data:{ok:true,configs:[cfg]}});
      if(a==='save') return Promise.resolve({ok:true,data:{ok:true,id:'c1'}});
      if(a==='discover') return Promise.resolve({ok:true,data:{ok:true,models:[{id:'anthropic/claude-3.5-sonnet'},{id:'openai/gpt-4o'},{id:'deepseek/deepseek-chat'}]}});
      if(a==='test') return Promise.resolve({ok:true,data:{ok:true,result:{latencyMs:412}}});
      if(a==='balance') return Promise.resolve({ok:true,data:{ok:false,reason:'Balance unavailable through this API'}});
      if(a==='activate') return Promise.resolve({ok:true,data:{ok:true}});
      return Promise.resolve({ok:true,data:{ok:true}});
    }, applied:function(c){window.__applied=c;}};
    var host=document.createElement('div');host.id='hubtest';host.style.maxWidth='980px';host.style.margin='20px auto';
    document.body.appendChild(host);
    window.AIHub.render(host);
  })()`);
  await sleep(500);

  const prov = await ev(`(function(){var s=document.getElementById('aihubProvider');var vals=Array.prototype.map.call(s.options,function(o){return o.value});return {count:vals.length,last:vals[vals.length-1],hasOpenAI:vals.indexOf('openai')!==-1,hasVenice:vals.indexOf('venice')!==-1,hasOllama:vals.indexOf('ollama')!==-1};})()`);
  log('AIH-01 provider directory is comprehensive and Custom is last', prov.count > 50 && prov.last === 'custom' && prov.hasOpenAI && prov.hasVenice && prov.hasOllama, JSON.stringify(prov));

  await ev(`(function(){var q=document.getElementById('aihubProviderSearch');q.value='openrouter';q.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const filtered = await ev(`Array.prototype.filter.call(document.getElementById('aihubProvider').options,function(o){return o.hidden===false}).map(function(o){return o.value})`);
  log('AIH-02 provider search filters the directory', filtered.length < 5 && filtered.indexOf('openrouter') !== -1, JSON.stringify(filtered));

  await ev(`(function(){var s=document.getElementById('aihubProvider');s.value='openrouter';s.dispatchEvent(new Event('change'));})()`);
  await sleep(200);
  const note = await ev(`document.getElementById('aihubProviderNote').textContent`);
  const base = await ev(`document.getElementById('aihubBase').value`);
  log('AIH-03 selecting a provider sets its real base URL and status', /OpenRouter/.test(note) && /openrouter\.ai/.test(base), JSON.stringify({ note, base }));

  // save without a key must explain
  await ev(`(function(){document.getElementById('aihubName').value='OpenRouter — Personal';document.getElementById('aihubModel').value='anthropic/claude-3.5-sonnet';document.getElementById('aihubSave').click();})()`);
  await sleep(300);
  const noKey = await ev(`document.getElementById('aihubStatus').textContent`);
  log('AIH-04 saving without a credential is rejected with an explanation', /API key/.test(noKey), noKey);

  // discover (writes key, discovers models)
  await ev(`(function(){document.getElementById('aihubKey').value='sk-or-test-123';document.getElementById('aihubDiscover').click();})()`);
  await sleep(700);
  const models = await ev(`(function(){return {n:document.querySelectorAll('#aihubModelList .aihub-model').length,saved:(window.__calls||[]).filter(function(c){return c.a==='save'}).length,disc:(window.__calls||[]).filter(function(c){return c.a==='discover'}).length};})()`);
  log('AIH-05 Discover saves the account once and lists provider models', models.n === 3 && models.saved >= 1 && models.disc === 1, JSON.stringify(models));
  const keyCleared = await ev(`document.getElementById('aihubKey').value`);
  log('AIH-06 the credential field is cleared after saving', keyCleared === '', 'value="' + keyCleared + '"');

  await ev(`(function(){var b=document.querySelector('#aihubModelList .aihub-model[data-m="openai/gpt-4o"]');b.click();})()`);
  const picked = await ev(`document.getElementById('aihubModel').value`);
  log('AIH-07 selecting a discovered model fills the exact model ID', picked === 'openai/gpt-4o', picked);

  // model switch reuses the same saved config/credential (no new key needed)
  await ev(`(function(){document.getElementById('aihubModel').value='deepseek/deepseek-chat';document.getElementById('aihubTest').click();})()`);
  await sleep(700);
  const tested = await ev(`document.getElementById('aihubStatus').textContent`);
  const testCalls = await ev(`(window.__calls||[]).filter(function(c){return c.a==='test'}).length`);
  log('AIH-08 testing a different model reuses the saved credential', /Connected/.test(tested) && testCalls === 1, JSON.stringify({ tested, testCalls }));

  // balance unsupported is not $0
  await ev(`document.getElementById('aihubBalance').click()`); await sleep(400);
  const bal = await ev(`document.getElementById('aihubStatus').textContent`);
  log('AIH-09 unsupported balance is reported honestly, never as $0.00', /unavailable/i.test(bal) && !/\$0\.00|0\.00/.test(bal), bal);

  // saved list + activate
  const listed = await ev(`document.querySelectorAll('#aihubList .aihub-row').length`);
  await ev(`document.querySelector('#aihubList .aihub-row [data-act="use"]').click()`); await sleep(400);
  const applied = await ev(`window.__applied`);
  log('AIH-10 a saved configuration can be activated and is reported', listed === 1 && applied && applied.provider === 'openrouter', JSON.stringify({ listed, applied }));

  const leaked = await ev(`JSON.stringify(localStorage).indexOf('sk-or-test-123') === -1`);
  log('AIH-11 credentials never enter browser preferences', leaked === true, 'absent');

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} process.exit(1); });
