import { spawn } from 'node:child_process';
import fs from 'node:fs';

// Stage 03.6 — Backup & Restore: versioned export, secret exclusion,
// preview-before-apply and validated restore.
const SITE = 'http://127.0.0.1:8899', PORT = 9441;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = 'F:/My_Projects/SEVT/.vs036-bk';
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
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
  await send('Page.navigate', { url: SITE + '/index.html' }); await sleep(1000);
  await ev(`localStorage.clear();
    localStorage.setItem('sevt.theme','graphite');
    localStorage.setItem('sevt.timeFormat','12h');
    localStorage.setItem('sevt.customSites', JSON.stringify([{name:'YouTube',url:'https://youtube.com'}]));
    localStorage.setItem('sevt.ai', JSON.stringify({provider:'openrouter',model:'anthropic/claude-3.5-sonnet',baseUrl:'https://openrouter.ai/api/v1',hasKey:true,apiKey:''}));
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'u@e.com'}}));
    localStorage.setItem('sevt.deviceSecret','DEVICE-SECRET-DO-NOT-EXPORT');`);
  await send('Page.navigate', { url: SITE + '/index.html' }); await sleep(3000);

  const built = await ev(`(function(){var b=window.SEVT_BACKUP.build();return {schema:b.schema,theme:b.sections['sevt.theme'],ai:b.sections['sevt.ai.meta'],keys:Object.keys(b.sections),raw:JSON.stringify(b)};})()`);
  log('BK-01 export is versioned', built && built.schema === 'sevt.backup/1', built && built.schema);
  log('BK-02 export contains non-secret preferences', built && built.theme === 'graphite' && !!built.ai, JSON.stringify({ theme: built.theme, ai: built.ai }));
  log('BK-03 export excludes device secrets, tokens and API keys',
    built && !/DEVICE-SECRET/.test(built.raw) && !/access_token/.test(built.raw) && !/refresh_token/.test(built.raw) && !/"apiKey"/.test(built.raw),
    'secret-free');
  log('BK-04 AI metadata is limited to provider, model and base URL',
    built && /"provider":"openrouter"/.test(built.ai) && !/apiKey|hasKey/.test(built.ai), built.ai);

  const unknown = await ev(`(function(){localStorage.removeItem('sevt.timeFormat');window.SEVT_BACKUP.apply({schema:'sevt.backup/1',sections:{'sevt.timeFormat':'24h','evil.key':'x'}},['sevt.timeFormat','evil.key'],false);return {tf:localStorage.getItem('sevt.timeFormat'),evil:localStorage.getItem('evil.key')};})()`);
  log('BK-05 restore applies only whitelisted sections', unknown && unknown.tf === '24h' && unknown.evil === null, JSON.stringify(unknown));

  // Preview path through the real UI with a synthetic file.
  const preview = await ev(`(function(){
    document.querySelector('.tab[data-view="settings"]').click();
    return new Promise(function(res){
      setTimeout(function(){
        var btn=Array.prototype.filter.call(document.querySelectorAll('.settings-nav button'),function(b){return /Backup/.test(b.textContent);})[0];
        if(!btn) return res({error:'no nav'});
        btn.click();
        setTimeout(function(){
          var input=document.getElementById('bkFile');
          if(!input) return res({error:'no input'});
          var payload=JSON.stringify({schema:'sevt.backup/1',createdAt:'2026-12-01T10:00:00Z',device:{name:'Main PC'},sections:{'sevt.theme':'aurora','sevt.timeFormat':'24h'}});
          var f=new File([payload],'sevt-backup.json',{type:'application/json'});
          var dt=new DataTransfer(); dt.items.add(f); input.files=dt.files;
          input.dispatchEvent(new Event('change',{bubbles:true}));
          setTimeout(function(){
            var host=document.getElementById('bkPreview');
            res({preview:!!host && /Preview/.test(host.textContent),rows:host?host.querySelectorAll('[data-bk]').length:0,apply:!!document.getElementById('bkApply')});
          },600);
        },500);
      },300);
    });
  })()`);
  log('BK-06 preview lists sections and requires confirmation before applying',
    preview && preview.preview && preview.rows === 2 && preview.apply, JSON.stringify(preview));

  const applied = await ev(`(function(){document.getElementById('bkApply').click();return {theme:localStorage.getItem('sevt.theme'),tf:localStorage.getItem('sevt.timeFormat')};})()`);
  log('BK-07 applying the preview restores the selected values', applied && applied.theme === 'aurora' && applied.tf === '24h', JSON.stringify(applied));

  const bad = await ev(`(function(){var r=false;var host=document.getElementById('bkPreview');var payload=JSON.stringify({schema:'sevt.backup/99',sections:{}});var f=new File([payload],'bad.json',{type:'application/json'});var input=document.getElementById('bkFile');var dt=new DataTransfer();dt.items.add(f);input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
  await sleep(600);
  const badState = await ev(`(function(){var host=document.getElementById('bkPreview');return {toast:document.getElementById('toast').textContent,stillOld:/2026-12-01/.test(host.textContent)};})()`);
  log('BK-08 an unsupported schema is refused with a clear message and no new preview',
    badState && /Unsupported backup version/.test(badState.toast) && badState.stillOld, JSON.stringify(badState));

  log('RUNTIME no uncaught exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  chrome.kill();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { chrome.kill(); } catch {} process.exit(1); });
