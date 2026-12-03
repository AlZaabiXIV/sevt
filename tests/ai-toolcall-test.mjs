import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9493, SITE = 'http://127.0.0.1:8899';
const STATE = { calls: 0, bad: 0 };
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*'); res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'POST' || req.url.indexOf('/v1/chat/completions') !== 0) { res.statusCode = 404; return res.end(); }
  let b = ''; req.on('data', c => b += c); req.on('end', () => {
    const body = JSON.parse(b || '{}'); STATE.calls++;
    res.setHeader('Content-Type', 'application/json'); res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
    if (body.messages && body.messages.length <= 2) {
      return res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'get_location', arguments: '{}' } }] } }] }));
    }
    const tc = body.messages[2] && body.messages[2].tool_calls && body.messages[2].tool_calls[0];
    if (!tc || tc.type !== 'function' || !tc.function || tc.function.name !== 'get_location' || typeof tc.function.arguments !== 'string') {
      STATE.bad++;
      res.statusCode = 400;
      return res.end(JSON.stringify({ error: { message: "Missing required parameter: 'messages[2].tool_calls[0].type'", type: 'invalid_request_error', param: 'messages[2].tool_calls[0].type' } }));
    }
    if (!body.messages.some(m => m.role === 'tool' && m.tool_call_id === 'call_1')) {
      STATE.bad++; res.statusCode = 400; return res.end('{"error":{"message":"missing tool result"}}');
    }
    res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Location received.' } }] }));
  });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe', PORT = 9386, dir = path.join(process.cwd(), '.vgai');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let ws, id = 0; const pending = new Map();
function send(m, p = {}) { return new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w) { await send('Page.navigate', { url: u }); await sleep(w); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(process.cwd(), 'DONE', 'screenshots', n + '.png'), Buffer.from(m.result.data, 'base64')); }
const R = []; function log(i, ok, e) { R.push({ id: i, s: ok ? 'PASS' : 'FAIL', e }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${i} :: ${e}`); }
(async () => {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { } await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') console.log('EXC', JSON.stringify(m.params.exceptionDetails.text), JSON.stringify(m.params.exceptionDetails.exception&&m.params.exceptionDetails.exception.description||'')); if (m.method === 'Log.entryAdded') console.log('LOG', JSON.stringify(m.params.entry.text)); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 919, deviceScaleFactor: 1, mobile: false });
  await nav(SITE + '/index.html', 1200);
  await ev(`localStorage.setItem('sevt.ai', JSON.stringify({provider:'custom',apiKey:'test-key',model:'test-model',baseUrl:'http://127.0.0.1:${MOCK}/v1'}))`);
  await nav(SITE + '/index.html', 1600);
  await ev(`(function(){var b=document.querySelector('.tab[data-view="assistant"]');if(b)b.click();return 'ok';})()`);
  await sleep(800);
  const input = await ev(`!!document.querySelector('#chatInput')`);
  log('AF input present', input, 'input=' + input);
  await ev(`(function(){var i=document.querySelector('#chatInput');i.value='Where am I?';var b=document.querySelector('#chatSend');b.click();return 'ok';})()`);
  console.log('DBG', JSON.stringify(await ev(`({send:document.querySelectorAll('#chatSend').length, inputs:document.querySelectorAll('#chatInput').length, val:document.querySelector('#chatInput').value, log:(document.querySelector('#chatLog')||{}).innerText, ai:localStorage.getItem('sevt.ai')})`)));
  let text = '';
  for (let i = 0; i < 40; i++) { text = await ev(`(function(){var l=document.querySelector('#chatLog');return l?l.innerText:'';})()`); if ((text||'').indexOf('Location received.') !== -1) break; await sleep(300); }
  log('AF09 tool-call type preserved', STATE.bad === 0, 'bad=' + STATE.bad);
  log('AF11 tool result associated', STATE.calls >= 2, 'calls=' + STATE.calls);
  log('AF24 no HTTP 400', (text||'').indexOf('400') === -1 && (text||'').indexOf('Location received.') !== -1, (text||'').slice(-120));
  await ev(`(function(){var b=document.querySelector('.tab[data-view="settings"]');if(b)b.click();return 'ok';})()`);
  await sleep(600);
  await ev(`(function(){var b=document.querySelector('[data-stab="ai"]');if(b)b.click();return 'ok';})()`);
  await sleep(500);
  const ui = await ev(`(function(){var k=document.querySelector('#aiKey');var s=document.querySelector('#aiKeyStatus');var p=s?s.closest('.panel'):null;return {key:k?k.value:null,status:s?s.textContent:null,note:p?p.innerText:''};})()`);
  log('AC09 key input never exposes stored key', ui && ui.key === '', 'value=' + (ui ? JSON.stringify(ui.key) : 'missing'));
  log('AC17 truthful device-only status', !!(ui && /device-only|not configured/i.test(ui.status || '') && /device only/i.test(ui.note || '')), (ui ? ui.status : 'missing'));
  await shot('ga03r1-ai-toolcall-1180x919');
  chrome.kill(); server.close();
  fs.writeFileSync(path.join(process.cwd(), 'DONE', 'screenshots', '_ai_results.json'), JSON.stringify(R, null, 1));
  console.log('SUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
})().catch(e => { console.error(e); try { chrome.kill(); } catch { } try { server.close(); } catch { } process.exit(1); });
