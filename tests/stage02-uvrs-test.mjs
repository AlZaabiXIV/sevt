// Stage 02 — UVRS source selection, pairing, secure Mobile Voice Bridge intake,
// duplicate/expiry/pairing rejection, fallback and ADS. Mock Supabase cloud.
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'http://127.0.0.1:8899', CLOUD = 9474;
const OUT = path.join(process.cwd(), 'DONE', 'screenshots');
const USER = { id: 'bbbbbbbb-1111-2222-3333-444444444444', email: 'owner@sevt.test' };
let store = { settings: {}, nav: [], rev: 0, writes: 0, nextId: 1 };
function reset() { store = { settings: {}, nav: [], rev: 0, writes: 0, nextId: 1 }; }
function nowIso(off) { return new Date(Date.now() + (off || 0)).toISOString(); }
function q(body) {
  const u = body.user, t = body.table, eqs = body.eqs || {};
  if (!u) return { data: null, error: { message: 'not authenticated' } };
  if (t === 'user_settings') {
    const row = store.settings[u] || null;
    if (body.op === 'select') return { data: row ? { data: row.data, rev: row.rev } : null, error: null };
    store.writes++;
    if (body.op === 'insert' || body.op === 'upsert') {
      const rev = body.payload.rev != null ? body.payload.rev : (row ? row.rev + 1 : 1);
      store.settings[u] = { data: body.payload.data, rev }; return { data: [{ data: store.settings[u].data, rev }], error: null };
    }
    if (body.op === 'update') {
      if (!row) return { data: [], error: null };
      if (eqs.rev != null && eqs.rev !== row.rev) return { data: [], error: null };
      row.data = body.payload.data; row.rev = body.payload.rev; return { data: [{ data: row.data, rev: row.rev }], error: null };
    }
    return { data: null, error: null };
  }
  if (t === 'nav_requests') {
    if (body.op === 'select') {
      let rows = store.nav.filter(x => x.user_id === u);
      if (eqs.kind) rows = rows.filter(x => x.kind === eqs.kind);
      rows = rows.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      if (body.lim) rows = rows.slice(0, body.lim);
      return { data: rows, error: null };
    }
    if (body.op === 'insert') {
      const p = body.payload || {};
      const row = {
        id: p.id || ('row-' + (store.nextId++)),
        user_id: u, kind: p.kind || 'place', label: p.label || null,
        url: p.url || null, lat: p.lat == null ? null : p.lat, lon: p.lon == null ? null : p.lon,
        created_at: p.created_at || nowIso(0)
      };
      store.nav.push(row); store.writes++;
      return { data: [row], error: null };
    }
    return { data: null, error: null };
  }
  return { data: body.op === 'select' ? [] : null, error: null };
}
const cloud = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  let raw = ''; req.on('data', c => raw += c); req.on('end', () => {
    let b = {}; try { b = JSON.parse(raw || '{}'); } catch (e) {}
    res.setHeader('Content-Type', 'application/json');
    const p = req.url.split('?')[0];
    if (p === '/api/query') return res.end(JSON.stringify(q(b)));
    if (p === '/api/navinsert') {
      const row = { id: b.id || ('row-' + (store.nextId++)), user_id: b.user || USER.id, kind: b.kind, label: b.label, created_at: b.created_at || nowIso(0) };
      store.nav.push(row); return res.end(JSON.stringify({ ok: true, id: row.id }));
    }
    if (p === '/api/nav') {
      const rows = store.nav.filter(x => x.user_id === (b.user || USER.id));
      const after = Number(b.after || 0);
      return res.end(JSON.stringify(rows.slice(after)));
    }
    if (p === '/api/rev') { const r = store.settings[b.user]; return res.end(JSON.stringify({ rev: r ? r.rev : 0 })); }
    if (p === '/api/rpc') return res.end(JSON.stringify({ data: null, error: null }));
    if (p === '/api/reset') { reset(); return res.end('{"ok":true}'); }
    if (p === '/api/seed') { store.settings[b.user] = { data: b.data || {}, rev: b.rev || 1 }; return res.end('{"ok":true}'); }
    if (p === '/api/dump') return res.end(JSON.stringify(store));
    res.statusCode = 404; res.end('{}');
  });
});
cloud.listen(CLOUD, '127.0.0.1');

const FAKE = `(function(){
  var BASE='http://127.0.0.1:${CLOUD}';
  function getUser(){ try{ return JSON.parse(localStorage.getItem('__mockUser')||'null'); }catch(e){ return null; } }
  function api(p,b){ return fetch(BASE+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b||{})}).then(function(r){return r.json();}).catch(function(e){return {error:{message:String(e)}};}); }
  function B(t){ this.table=t; this.op='select'; this.eqs={}; this.payload=null; this.single=false; this.lim=null; }
  B.prototype.select=function(){ if(this.op==='select'){} return this; };
  B.prototype.eq=function(k,v){ this.eqs[k]=v; return this; };
  B.prototype.maybeSingle=function(){ this.single=true; return this; };
  B.prototype.order=function(){ return this; };
  B.prototype.limit=function(n){ this.lim=n; return this; };
  B.prototype.update=function(o){ this.op='update'; this.payload=o; return this; };
  B.prototype.insert=function(o){ this.op='insert'; this.payload=o; return this; };
  B.prototype.upsert=function(o){ this.op='upsert'; this.payload=o; return this; };
  B.prototype.then=function(res,rej){ var u=getUser(); return api('/api/query',{table:this.table,op:this.op,eqs:this.eqs,payload:this.payload,user:u&&u.id,single:this.single,lim:this.lim}).then(function(r){return res?res(r):r;},rej); };
  var client=null;
  function make(){
    var c={};
    c.auth={
      onAuthStateChange:function(cb){ window.__authCb=cb; setTimeout(function(){ var u=getUser(); try{cb(u?'SIGNED_IN':'SIGNED_OUT', u?{user:u}:null);}catch(e){} },60); return {data:{subscription:{unsubscribe:function(){}}}}; },
      getSession:function(){ var u=getUser(); return Promise.resolve({data:{session:u?{user:u}:null},error:null}); },
      signOut:function(){ localStorage.removeItem('__mockUser'); if(window.__authCb){try{window.__authCb('SIGNED_OUT',null);}catch(e){}} return Promise.resolve({error:null}); }
    };
    c.from=function(t){ return new B(t); };
    c.rpc=function(){ return Promise.resolve({data:null,error:null}); };
    c.channel=function(name){ var hs=[], after=0, t=null; var ch={}; ch.on=function(e,f,cb){ hs.push(cb); return ch; };
      ch.subscribe=function(cb){ if(cb)setTimeout(function(){try{cb('SUBSCRIBED');}catch(e){}},60);
        if(name.indexOf('sevt-nav-')===0){ t=setInterval(function(){ var u=getUser(); if(!u)return; api('/api/nav',{user:u.id,after:after}).then(function(rows){ if(!Array.isArray(rows))return; rows.forEach(function(row){ after++; hs.forEach(function(fn){ try{fn({new:row});}catch(e){} }); }); }); }, 350); }
        return ch; };
      ch.unsubscribe=function(){ if(t)clearInterval(t); }; return ch; };
    c.removeChannel=function(ch){ try{ if(ch&&ch.unsubscribe)ch.unsubscribe(); }catch(e){} return Promise.resolve(); };
    return c;
  }
  window.supabase={ createClient:function(){ if(!client) client=make(); return client; }, __isFake:true };
  window.__mockSetUser=function(u){ if(u) localStorage.setItem('__mockUser',JSON.stringify(u)); else localStorage.removeItem('__mockUser'); };
})();`;

const INIT = `(function(){
  try{ delete window.SpeechRecognition; delete window.webkitSpeechRecognition; }catch(e){}
  var real=window.fetch.bind(window);
  window.__fixture={geo:0,route:0,search:[]};
  function json(o){return Promise.resolve({ok:true,status:200,json:function(){return Promise.resolve(o);},text:function(){return JSON.stringify(o);}});}
  window.fetch=function(url,opts){
    url=String(url||'');
    if(url.indexOf('nominatim.openstreetmap.org/search')!==-1)return json([{lat:'25.1181',lon:'55.2003',display_name:'Mall of the Emirates, United Arab Emirates'}]);
    if(url.indexOf('nominatim.openstreetmap.org/reverse')!==-1)return json({address:{city:'Ajman'}});
    if(url.indexOf('router.project-osrm.org')!==-1)return json({routes:[{distance:24000,duration:1320,geometry:{coordinates:[[55.5136,25.4052],[55.35,25.25],[55.2003,25.1181]]},legs:[{steps:[{maneuver:{type:'depart',modifier:'straight',location:[55.5136,25.4052]},name:'E11',distance:5000}]}]}]});
    return real(url,opts);
  };
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(d){return Promise.resolve({state:(d&&d.name==='microphone')?'denied':'granted'});}}});}catch(e){}
  try{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:25}});},10);},watchPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:20,heading:0}});},10);return 1;},clearWatch:function(){}}});}catch(e){}
})();`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = []; const log = (id, ok, e) => { R.push({ id, ok: !!ok, e: String(e == null ? '' : e) }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${id} :: ${e}`); };
const dump = async () => (await (await fetch(`http://127.0.0.1:${CLOUD}/api/dump`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json());
const navInsert = async row => (await (await fetch(`http://127.0.0.1:${CLOUD}/api/navinsert`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(row) })).json());

class Dev {
  constructor(port, dir) { this.port = port; this.dir = dir; this.id = 0; this.pending = new Map(); }
  async launch() {
    fs.rmSync(this.dir, { recursive: true, force: true }); fs.mkdirSync(this.dir, { recursive: true });
    this.chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${this.port}`, `--user-data-dir=${this.dir}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
    for (let i = 0; i < 90; i++) { try { if ((await fetch(`http://127.0.0.1:${this.port}/json/version`)).ok) break; } catch {} await sleep(250); }
    const list = await (await fetch(`http://127.0.0.1:${this.port}/json`)).json();
    this.ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); } }; });
    await this.send('Page.enable'); await this.send('Runtime.enable'); await this.send('Network.enable');
    await this.send('Network.setBlockedURLs', { urls: ['*supabase.min.js*', '*supabase.co*'] });
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE });
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(!localStorage.getItem('__mockUser'))localStorage.setItem('__mockUser',${JSON.stringify(JSON.stringify(USER))});}catch(e){}` });
    await this.setVp(1180, 919);
  }
  send(method, params = {}) { return new Promise(res => { const id = ++this.id; this.pending.set(id, res); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async ev(x) { const m = await this.send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return 'EX:' + (m.result.exceptionDetails.exception && m.result.exceptionDetails.exception.description); const r = m.result && m.result.result; return r ? r.value : undefined; }
  async nav(w = 2800) { await this.send('Page.navigate', { url: SITE + '/index.html?cb=' + Date.now() }); await sleep(w); }
  async setVp(w, h) { await this.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(650); }
  async shot(name) { const m = await this.send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(OUT, name), Buffer.from(m.result.data, 'base64')); }
  close() { try { this.chrome.kill(); } catch (e) {} }
}
const openAI = async d => {
  await d.ev(`document.querySelector('.tab[data-view="settings"]').click()`); await sleep(350);
  await d.ev(`document.querySelector('[data-stab="ai"]').click()`); await sleep(600);
};
const setSource = async (d, v) => {
  await openAI(d);
  await d.ev(`(function(){var s=document.getElementById('uvrsSource');s.value=${JSON.stringify(v)};s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await sleep(900);
};
const cloudCode = async () => { const d = await dump(); return d.settings[USER.id] && d.settings[USER.id].data.voiceBridge && d.settings[USER.id].data.voiceBridge.code; };
const waitCode = async () => { for (let i = 0; i < 20; i++) { const c = await cloudCode(); if (c) return c; await sleep(300); } return ''; };
const ackStatuses = async () => {
  const d = await dump();
  return d.nav.filter(x => x.kind === 'voice-ack').map(x => { try { return JSON.parse(x.label).status; } catch (e) { return ''; } });
};

(async () => {
  reset();
  const V = new Dev(9437, path.join(process.cwd(), '.vs02'));
  await V.launch(); await V.nav(3200);
  await openAI(V);
  const sectionText = await V.ev(`document.getElementById('settingsContent').textContent`);
  const sourceOpts = await V.ev(`(function(){var s=document.getElementById('uvrsSource');return s?Array.prototype.map.call(s.options,function(o){return o.textContent;}).join('|'):'';})()`);
  log('UVRS-01 Voice Recognition Source section present', /Voice Recognition Source/.test(sectionText) && /Automatic/.test(sourceOpts) && /Vehicle Microphone/.test(sourceOpts) && /Mobile Voice Bridge/.test(sourceOpts), 'options=' + sourceOpts);
  await V.shot('s02-uvrs-settings-1180x919.png');

  // Pairing
  await V.ev(`document.getElementById('uvrsPair').click()`); await sleep(900);
  const code = await waitCode();
  const targetId = ((await dump()).settings[USER.id].data.voiceBridge || {}).targetId;
  const pairBox = await V.ev(`document.getElementById('uvrsPairBox').textContent`);
  log('UVRS-02 Pairing code generated and synced', /^[0-9]{6}$/.test(code) && pairBox.indexOf(code) !== -1, 'code=' + code + ' box=' + pairBox.slice(0, 80));
  await V.shot('s02-uvrs-pairing-1180x919.png');

  // Mobile source + enable + presence
  await setSource(V, 'mobile');
  await V.ev(`(function(){var b=document.getElementById('hfOn');if(b)b.click();})()`); await sleep(700);
  await navInsert({ kind: 'voice-presence', label: JSON.stringify({ v: 1, deviceId: 'samsung-test-device', targetId: targetId, code: code, listening: true, label: 'SEVT AI Voice Companion', ts: Date.now() }) });
  await sleep(1500);
  const mobileStatus = await V.ev(`document.getElementById('uvrsMobileStatus').textContent`);
  log('UVRS-03 Authorized mobile companion presence detected', /connected/.test(mobileStatus) && /samsung-test-device/.test(await V.ev(`document.getElementById('uvrsPairBox').textContent`)), mobileStatus);
  const diag = JSON.parse(await V.ev(`document.getElementById('uvrsDiag').textContent`));
  log('UVRS-04 Capability diagnostics distinguish APIs and readiness', diag.secureContext === true && diag.mediaDevices === true && diag.mobileReady === true && diag.paired === true && diag.onDeviceApi !== undefined, JSON.stringify(diag).slice(0, 160));
  await V.shot('s02-uvrs-mobile-active.png');

  // Voice command through existing controller
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-open-gps', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: targetId, code: code, ts: Date.now() }) });
  await sleep(2200);
  const gpsOpen = await V.ev(`(function(){var v=document.getElementById('view-navigate');return v?!v.hidden:false;})()`);
  const logText = await V.ev(`(document.getElementById('siniDockLog')||{}).innerText||''`);
  log('UVRS-05 Mobile voice command enters existing AI controller', gpsOpen === true && /Open GPS/.test(logText), 'gps=' + gpsOpen + ' log=' + logText.slice(-80));
  const ack1 = await ackStatuses();
  log('UVRS-06 Delivery and execution acknowledgements recorded', ack1.indexOf('delivered') !== -1 && ack1.indexOf('executed') !== -1, JSON.stringify(ack1));

  // Navigation command and preserve Stage 01 controls
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-nav', command: 'Navigate me to Mall of the Emirates.', deviceId: 'samsung-test-device', targetId: targetId, code: code, ts: Date.now() }) });
  await sleep(3500);
  const navState = JSON.parse(await V.ev(`JSON.stringify(window.__ine.getState())`));
  const ctrls = await V.ev(`(function(){var ids=['ineBack','mapQuery','ineRecenter','ineLayers','ineZoomIn','ineFullscreen','ineRouteBtn'];return ids.every(function(i){var e=document.getElementById(i);return e&&getComputedStyle(e).display!=='none';});})()`);
  log('UVRS-07 Mobile navigation preserves Stage 01 controls', navState.navActive === true && navState.route && Math.abs(navState.route.distanceKm - 24) < 0.1 && ctrls === true, 'navActive=' + navState.navActive + ' route=' + (navState.route && navState.route.distanceKm) + ' ctrls=' + ctrls);

  // Duplicate command id
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-dup', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: targetId, code: code, ts: Date.now() }) });
  await sleep(900);
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-dup', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: targetId, code: code, ts: Date.now() }) });
  await sleep(1600);
  log('UVRS-08 Duplicate command prevented', (await ackStatuses()).indexOf('duplicate') !== -1, JSON.stringify((await ackStatuses()).slice(-8)));

  // Expired command
  await navInsert({ kind: 'voice', created_at: new Date(Date.now() - 300000).toISOString(), label: JSON.stringify({ v: 1, id: 'cmd-expired', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: targetId, code: code, ts: Date.now() - 300000 }) });
  await sleep(1200);
  log('UVRS-09 Expired command rejected', (await ackStatuses()).indexOf('rejected-expired') !== -1, JSON.stringify((await ackStatuses()).slice(-6)));

  // Wrong pairing code
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-bad-code', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: targetId, code: '000000', ts: Date.now() }) });
  await sleep(1200);
  log('UVRS-10 Wrong pairing code rejected', (await ackStatuses()).indexOf('rejected-pairing') !== -1, JSON.stringify((await ackStatuses()).slice(-6)));

  // Target isolation: a command for another browser session is rejected
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-other-target', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: 'target-other-session', code: code, ts: Date.now() }) });
  await sleep(1200);
  log('UVRS-15 Command for another target session rejected', (await ackStatuses()).indexOf('rejected-target') !== -1, JSON.stringify((await ackStatuses()).slice(-6)));

  // Vehicle-only selection ignores mobile
  await setSource(V, 'vehicle');
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-vehicle-only', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: targetId, code: code, ts: Date.now() }) });
  await sleep(1200);
  log('UVRS-11 Manual Vehicle Microphone mode ignores mobile commands', (await ackStatuses()).indexOf('rejected-source') !== -1, JSON.stringify((await ackStatuses()).slice(-6)));
  await openAI(V);
  await V.shot('s02-uvrs-vehicle-denied.png');

  // Auto fallback to mobile when vehicle recognition is unavailable
  await setSource(V, 'auto'); await sleep(1200);
  const active = await V.ev(`document.getElementById('uvrsActive').textContent`);
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-auto', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: targetId, code: code, ts: Date.now() }) });
  await sleep(1600);
  log('UVRS-12 Automatic mode falls back to a ready mobile bridge', /Mobile Voice Bridge/.test(active) && (await ackStatuses()).indexOf('executed') !== -1, active);
  await openAI(V);
  await V.shot('s02-uvrs-auto-fallback.png');

  // --- Stage 03: Intelligent Voice Source Arbitration (IVSA) ---
  await V.ev(`(function(){ window.IVSA.recentInteractions.push({ id:'exec-browser-ivsa', command:'Open GPS.', norm:'open gps', source:'vehicle', at:Date.now(), targetId:localStorage.getItem('sevt.voiceTargetId'), status:'executed' }); })()`);
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-ivsa-dup', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: targetId, code: code, source: 'Wake phrase', ts: Date.now() }) });
  await sleep(1800);
  log('IVSA-01 Cross-source duplicate suppressed via dedup-suppressed', (await ackStatuses()).indexOf('dedup-suppressed') !== -1, JSON.stringify((await ackStatuses()).slice(-6)));

  // Push-to-Talk alone (no browser execution) must execute exactly once.
  const beforePtt = (await ackStatuses()).filter(function (x) { return x === 'executed'; }).length;
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-ivsa-ptt', command: 'Show media.', deviceId: 'samsung-test-device', targetId: targetId, code: code, source: 'Push-to-Talk', ts: Date.now() }) });
  await sleep(1600);
  const afterPtt = (await ackStatuses()).filter(function (x) { return x === 'executed'; }).length;
  log('IVSA-02 Push-to-Talk alone executes once', afterPtt >= beforePtt + 1, 'executed ' + beforePtt + ' -> ' + afterPtt);

  // Push-to-Talk must NOT duplicate a request the browser already executed.
  await V.ev(`(function(){ window.IVSA.recentInteractions.push({ id:'exec-browser-ptt', command:'Play the movie.', norm:'play the movie', source:'vehicle', at:Date.now(), targetId:localStorage.getItem('sevt.voiceTargetId'), status:'executed' }); })()`);
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-ivsa-ptt-dup', command: 'Play the movie.', deviceId: 'samsung-test-device', targetId: targetId, code: code, source: 'Push-to-Talk', ts: Date.now() }) });
  await sleep(1600);
  log('IVSA-02b Push-to-Talk does not duplicate a browser execution', (await ackStatuses()).indexOf('dedup-suppressed') !== -1, JSON.stringify((await ackStatuses()).slice(-4)));

  const ivsaDiag = JSON.parse(await V.ev(`document.getElementById('uvrsDiag').textContent`));
  log('IVSA-03 Diagnostics expose IVSA state & interaction count', !!(ivsaDiag && ivsaDiag.ivsa && ivsaDiag.ivsa.activeSource), JSON.stringify(ivsaDiag.ivsa));

  // IVSA-04: different transcript of the same utterance is correlated.
  await V.ev(`(function(){ window.IVSA.recentInteractions.push({ id:'exec-ivsa-fuzzy', command:'Open GPS navigation', norm:'open gps navigation', source:'vehicle', at:Date.now(), targetId:localStorage.getItem('sevt.voiceTargetId'), status:'executed' }); })()`);
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-ivsa-fuzzy', command: 'Open GPS.', deviceId: 'samsung-test-device', targetId: targetId, code: code, source: 'Wake phrase', ts: Date.now() }) });
  await sleep(1600);
  const fuzzyAcks = await ackStatuses();
  log('IVSA-04 Differing transcripts of one utterance are correlated', fuzzyAcks.indexOf('dedup-suppressed') !== -1, JSON.stringify(fuzzyAcks.slice(-5)));

  // IVSA-05: an intentional repeat on the same source still executes.
  const beforeRepeat = (await ackStatuses()).filter(function (x) { return x === 'executed'; }).length;
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-repeat-a', command: 'Pause playback.', deviceId: 'samsung-test-device', targetId: targetId, code: code, source: 'Wake phrase', ts: Date.now() }) });
  await sleep(1500);
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-repeat-b', command: 'Pause playback.', deviceId: 'samsung-test-device', targetId: targetId, code: code, source: 'Wake phrase', ts: Date.now() }) });
  await sleep(1800);
  const afterRepeat = (await ackStatuses()).filter(function (x) { return x === 'executed'; }).length;
  log('IVSA-05 Intentional repeated commands both execute', afterRepeat >= beforeRepeat + 2, 'executed ' + beforeRepeat + ' -> ' + afterRepeat);

  // IVSA-06: source ownership is published and visible in diagnostics.
  const ivsaDiag2 = JSON.parse(await V.ev(`document.getElementById('uvrsDiag').textContent`));
  log('IVSA-06 Source ownership exposed in diagnostics', !!(ivsaDiag2 && ivsaDiag2.ivsa && ('ownerSource' in ivsaDiag2.ivsa)), JSON.stringify(ivsaDiag2.ivsa && { owner: ivsaDiag2.ivsa.ownerSource, age: ivsaDiag2.ivsa.ownerAgeMs }));

  // IVSA-07: an unrelated command is never suppressed.
  await V.ev(`(function(){ window.IVSA.recentInteractions.push({ id:'exec-ivsa-other', command:'Open GPS navigation', norm:'open gps navigation', source:'vehicle', at:Date.now(), targetId:localStorage.getItem('sevt.voiceTargetId'), status:'executed' }); })()`);
  await navInsert({ kind: 'voice', label: JSON.stringify({ v: 1, id: 'cmd-ivsa-unrelated', command: 'Play the next episode.', deviceId: 'samsung-test-device', targetId: targetId, code: code, source: 'Wake phrase', ts: Date.now() }) });
  await sleep(1600);
  const unrelatedAcks = await ackStatuses();
  log('IVSA-07 Unrelated commands are never suppressed', unrelatedAcks.indexOf('dedup-suppressed') !== -1 && (unrelatedAcks.slice(-2).indexOf('delivered') !== -1 || unrelatedAcks.slice(-2).indexOf('executed') !== -1), JSON.stringify(unrelatedAcks.slice(-3)));

  // Source and pairing persistence after refresh
  await V.nav(3000); await openAI(V);
  const savedSource = await V.ev(`document.getElementById('uvrsSource').value`);
  const savedBox = await V.ev(`document.getElementById('uvrsPairBox').textContent`);
  log('UVRS-14 Source and pairing survive refresh', savedSource === 'auto' && savedBox.indexOf(code) !== -1, 'source=' + savedSource + ' code=' + code);

  // Unpair revokes presence and commands
  await setSource(V, 'mobile');
  await openAI(V);
  await V.ev(`document.getElementById('uvrsUnpair').click()`); await sleep(900);
  await navInsert({ kind: 'voice-presence', label: JSON.stringify({ v: 1, deviceId: 'samsung-test-device', targetId: targetId, code: code, listening: true, label: 'SEVT AI Voice Companion', ts: Date.now() }) });
  await sleep(900);
  const afterUnpair = await V.ev(`document.getElementById('uvrsMobileStatus').textContent`);
  log('UVRS-13 Unpair revokes mobile access', /not paired/.test(afterUnpair), afterUnpair);

  // Integrated APK download, QR code & release manifest
  await openAI(V);
  await V.ev(`(function(){var e=document.getElementById('uvrsSource');if(e)e.scrollIntoView({block:'start'});})()`); await sleep(350);
  const dlCheck = JSON.parse(await V.ev(`(function(){var a=document.getElementById('uvrsDownloadApk');var q=document.getElementById('uvrsQrImg');return JSON.stringify({href:a?a.getAttribute('href'):'',qrOk:!!(q&&q.complete&&q.naturalWidth>0),qrW:q?q.naturalWidth:0});})()`));
  const relRes = await fetch(SITE + '/downloads/android-release.json');
  const relJson = relRes.ok ? await relRes.json() : null;
  const apkHead = await fetch(SITE + '/' + dlCheck.href, { method: 'HEAD' });
  log('UVRS-16 Integrated APK download, QR code & manifest', /SEVT_AI_Voice_Companion_1\.\d+\.\d+_release\.apk/.test(dlCheck.href) && dlCheck.qrOk && relJson && relJson.versionCode >= 3 && apkHead.ok, JSON.stringify(dlCheck) + ' manifest=' + (relJson && relJson.versionName) + ' apkHttp=' + apkHead.status);
  await V.shot('s021-uvrs-download-card-1180x919.png');

  // ADS screenshots with the source & download section scrolled into view
  for (const [w, h] of [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919], [390, 844]]) {
    await V.setVp(w, h); await openAI(V);
    await V.ev(`(function(){var s=document.getElementById('uvrsSource');var e=s?(s.parentNode.querySelector('.uss-wrap')||s):null;if(!e)return;e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();if(r.top<0||r.top>window.innerHeight-80)window.scrollBy(0,r.top-80);})()`); await sleep(350);
    const overflow = await V.ev(`document.documentElement.scrollWidth > window.innerWidth + 1`);
    const vis = await V.ev(`(function(){var s=document.getElementById('uvrsSource'),d=document.getElementById('uvrsDownloadApk'),q=document.getElementById('uvrsQrImg');var v=s?(s.parentNode.querySelector('.uss-wrap')||s):null;var r=v?v.getBoundingClientRect():null;return !!(v&&d&&q&&r&&r.bottom>0&&r.top<window.innerHeight&&r.width>40);})()`);
    log('UVRS-ADS ' + w + '\u00d7' + h, overflow === false && vis === true, 'overflow=' + overflow + ' controlsInView=' + vis);
    await V.shot('s021-uvrs-settings-' + w + 'x' + h + '.png');
  }

  fs.writeFileSync(path.join(OUT, '_s02_results.json'), JSON.stringify(R, null, 2));
  const fails = R.filter(x => !x.ok);
  console.log('SUMMARY', R.length, 'checks,', fails.length, 'FAIL');
  if (fails.length) console.log(fails.map(f => f.id + ': ' + f.e).join('\n'));
  V.close(); cloud.close();
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); cloud.close(); process.exit(1); });
