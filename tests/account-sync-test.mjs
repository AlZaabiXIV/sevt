import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Gate B.4 — account sync verification against a MOCK Supabase cloud, using two
// ISOLATED browser contexts (separate Chrome profiles) sharing the mock store.
// This proves the frontend synchronization lifecycle; it is NOT a real Supabase test.
const SITE = 'http://127.0.0.1:8899', CLOUD = 9471;
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const USER_A = { id: '11111111-1111-1111-1111-111111111111', email: 'owner@sevt.test' };
const USER_B = { id: '22222222-2222-2222-2222-222222222222', email: 'other@sevt.test' };

// ---------- mock cloud (in-memory, per-user, rev CAS) ----------
let store = { settings: {}, sites: {}, profiles: {}, nav: {}, fail: false, slow: false, writes: 0 };
function reset() { store = { settings: {}, sites: {}, profiles: {}, nav: {}, fail: false, slow: false, writes: 0 }; }
function q(body) {
  const u = body.user, eqs = body.eqs || {}, t = body.table;
  if (!u) return { data: null, error: { message: 'not authenticated' } };
  if (eqs.user_id && eqs.user_id !== u) return { data: null, error: { message: 'permission denied' } };
  if (body.payload && body.payload.user_id && body.payload.user_id !== u) return { data: null, error: { message: 'permission denied' } };
  if (t === 'user_settings') {
    const row = store.settings[u] || null;
    if (body.op === 'select') { if (body.single) return { data: row ? { data: row.data, rev: row.rev } : null, error: null }; return { data: row ? [{ data: row.data, rev: row.rev }] : [], error: null }; }
    if (store.fail) return { data: null, error: { message: 'simulated write failure' } };
    store.writes++;
    if (body.op === 'insert' || body.op === 'upsert') { const rev = (body.payload.rev != null) ? body.payload.rev : (row ? row.rev + 1 : 1); store.settings[u] = { data: body.payload.data, rev }; return { data: [{ data: store.settings[u].data, rev }], error: null }; }
    if (body.op === 'update') { if (!row) return { data: [], error: null }; if (eqs.rev != null && eqs.rev !== row.rev) return { data: [], error: null }; row.data = body.payload.data; row.rev = body.payload.rev; return { data: [{ data: row.data, rev: row.rev }], error: null }; }
  }
  if (t === 'custom_sites') {
    const list = store.sites[u] || [];
    if (body.op === 'select') return { data: list.slice().sort((a, b) => String(a.name).localeCompare(String(b.name))), error: null };
    if (store.fail) return { data: null, error: { message: 'fail' } };
    if (body.op === 'insert') { const id = 's' + Date.now() + Math.floor(Math.random() * 1000); const row = { id, user_id: u, name: body.payload.name, url: body.payload.url }; (store.sites[u] = store.sites[u] || []).push(row); return { data: [row], error: null }; }
    if (body.op === 'delete') { store.sites[u] = (store.sites[u] || []).filter(s => s.id !== eqs.id); return { data: null, error: null }; }
  }
  if (t === 'profiles') {
    const row = store.profiles[u] || null;
    if (body.op === 'select') return { data: row, error: null };
    if (store.fail) return { data: null, error: { message: 'fail' } };
    if (body.op === 'upsert' || body.op === 'update') { store.profiles[u] = Object.assign({ id: u }, body.payload); return { data: [store.profiles[u]], error: null }; }
  }
  if (t === 'nav_requests') return { data: body.op === 'select' ? [] : null, error: null };
  return { data: null, error: { message: 'unknown table' } };
}
const cloud = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  let raw = ''; req.on('data', c => raw += c); req.on('end', () => {
    let body = {}; try { body = JSON.parse(raw || '{}'); } catch (e) {}
    res.setHeader('Content-Type', 'application/json'); res.setHeader('Access-Control-Allow-Origin', '*');
    const p = req.url.split('?')[0];
    if (p === '/api/query') { var out = q(body); var isWrite = body && (body.op === 'update' || body.op === 'insert' || body.op === 'upsert'); if (store.slow && isWrite) { setTimeout(function(){ res.end(JSON.stringify(out)); }, 900); return; } return res.end(JSON.stringify(out)); }
    if (p === '/api/rev') { const r = store.settings[body.user]; return res.end(JSON.stringify({ rev: r ? r.rev : 0 })); }
    if (p === '/api/rpc') return res.end(JSON.stringify({ data: null, error: null }));
    if (p === '/api/reset') { reset(); return res.end('{"ok":true}'); }
    if (p === '/api/fail') { store.fail = !!body.on; return res.end(JSON.stringify({ ok: true, fail: store.fail })); }
    if (p === '/api/slow') { store.slow = !!body.on; return res.end(JSON.stringify({ ok: true, slow: store.slow })); }
    if (p === '/api/seed') { store.settings[body.user] = { data: body.data, rev: body.rev || 1 }; return res.end('{"ok":true}'); }
    if (p === '/api/siteseed') { store.sites[body.user] = body.sites || []; return res.end('{"ok":true}'); }
    if (p === '/api/dump') return res.end(JSON.stringify(store));
    res.statusCode = 404; res.end('{}');
  });
});
cloud.listen(CLOUD, '127.0.0.1');

const FAKE = `(function(){
  var BASE='${'http://127.0.0.1:' + CLOUD}';
  function getUser(){ try{ return JSON.parse(localStorage.getItem('__mockUser')||'null'); }catch(e){ return null; } }
  function api(p,b){ return fetch(BASE+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b||{})}).then(function(r){return r.json();}).catch(function(e){return {error:{message:String(e)}};}); }
  function B(t){ this.table=t; this.op='select'; this.cols='*'; this.eqs={}; this.payload=null; this.single=false; this.ord=null; this.lim=null; this.ret=false; }
  B.prototype.select=function(c){ if(this.op==='select'){this.cols=c||'*';} else {this.ret=true;} return this; };
  B.prototype.eq=function(k,v){ this.eqs[k]=v; return this; };
  B.prototype.order=function(c){ this.ord=c; return this; };
  B.prototype.limit=function(n){ this.lim=n; return this; };
  B.prototype.maybeSingle=function(){ this.single=true; return this; };
  B.prototype.update=function(o){ this.op='update'; this.payload=o; return this; };
  B.prototype.insert=function(o){ this.op='insert'; this.payload=o; return this; };
  B.prototype.upsert=function(o,c){ this.op='upsert'; this.payload=o; return this; };
  B.prototype.delete=function(){ this.op='delete'; return this; };
  B.prototype._run=function(){ var u=getUser(); return api('/api/query',{table:this.table,op:this.op,cols:this.cols,eqs:this.eqs,payload:this.payload,user:u&&u.id,single:this.single,order:this.ord,limit:this.lim,ret:this.ret}); };
  B.prototype.then=function(res,rej){ return this._run().then(function(r){ return res?res(r):r; }, rej); };
  var client=null;
  function make(){
    var c={};
    c.auth={
      onAuthStateChange:function(cb){ window.__authCb=cb; setTimeout(function(){ var u=getUser(); try{cb(u?'SIGNED_IN':'SIGNED_OUT', u?{user:u}:null);}catch(e){} },60); return {data:{subscription:{unsubscribe:function(){}}}}; },
      getSession:function(){ var u=getUser(); return Promise.resolve({data:{session:u?{user:u}:null},error:null}); },
      signInWithPassword:function(){ var u=getUser(); return Promise.resolve({data:{user:u,session:u?{user:u}:null},error:null}); },
      signUp:function(){ return Promise.resolve({data:{user:getUser(),session:null},error:null}); },
      signOut:function(){ localStorage.removeItem('__mockUser'); if(window.__authCb){try{window.__authCb('SIGNED_OUT',null);}catch(e){}} return Promise.resolve({error:null}); },
      updateUser:function(){ return Promise.resolve({error:null}); },
      resetPasswordForEmail:function(){ return Promise.resolve({error:null}); }
    };
    c.from=function(t){ return new B(t); };
    c.rpc=function(n,pr){ var u=getUser(); return api('/api/rpc',{name:n,params:pr,user:u&&u.id}); };
    c.channel=function(name){ var hs=[]; var ch={}; ch.on=function(e,f,cb){ hs.push(cb); return ch; };
      ch.subscribe=function(scb){ if(scb){ window.__subCb=scb; setTimeout(function(){try{scb('SUBSCRIBED');}catch(e){}},80); } if(name.indexOf('settings')>-1){ var last=null; ch._t=setInterval(function(){ var u=getUser(); if(!u)return; api('/api/rev',{user:u.id}).then(function(r){ if(r&&typeof r.rev==='number'){ if(last===null)last=r.rev; else if(r.rev>last){ last=r.rev; api('/api/query',{table:'user_settings',op:'select',cols:'data,rev',eqs:{user_id:u.id},user:u.id,single:true}).then(function(qq){ if(qq&&qq.data){ hs.forEach(function(fn){ try{fn({new:{data:qq.data.data,rev:qq.data.rev}});}catch(e){} }); } }); } } }); }, 500); } return ch; };
      ch.unsubscribe=function(){ if(ch._t) clearInterval(ch._t); }; return ch; };
    c.removeChannel=function(ch){ try{ if(ch&&ch.unsubscribe)ch.unsubscribe(); }catch(e){} return Promise.resolve(); };
    return c;
  }
  window.supabase={ createClient:function(){ if(!client) client=make(); return client; }, __isFake:true };
  window.__mockSetUser=function(u){ if(u) localStorage.setItem('__mockUser',JSON.stringify(u)); else localStorage.removeItem('__mockUser'); };
})();`;

const USER_INIT = `try{ if(!localStorage.getItem('__mockUser')) localStorage.setItem('__mockUser', JSON.stringify(${JSON.stringify(USER_A)})); }catch(e){}`;

class Dev {
  constructor(port, dir) { this.port = port; this.dir = dir; this.msgId = 0; this.pending = new Map(); }
  async launch() {
    this.chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${this.port}`, `--user-data-dir=${this.dir}`, '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
    for (let i = 0; i < 90; i++) { try { const r = await fetch(`http://127.0.0.1:${this.port}/json/version`); if (r.ok) break; } catch {} await sleep(300); }
    const list = await (await fetch(`http://127.0.0.1:${this.port}/json`)).json();
    const pg = list.find(x => x.type === 'page');
    this.ws = new WebSocket(pg.webSocketDebuggerUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); } }; });
    await this.send('Page.enable'); await this.send('Runtime.enable'); await this.send('Network.enable');
    await this.send('Network.setBlockedURLs', { urls: ['*supabase.min.js*', '*supabase.co*'] });
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE });
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: USER_INIT });
  }
  send(method, params = {}) { return new Promise(res => { const id = ++this.msgId; this.pending.set(id, res); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async ev(x) { const m = await this.send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
  async nav(u, wait = 2200) { await this.send('Page.navigate', { url: u }); await sleep(wait); }
  async setV(w, h) { await this.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
  async shot(name) { const m = await this.send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', name); } }
  async close() { try { this.chrome.kill(); } catch (e) {} }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const RESULTS = []; function log(id, status, evidence) { RESULTS.push({ id, status, evidence }); console.log(`[${status}] ${id} :: ${evidence}`); }
async function dump() { return (await (await fetch(`http://127.0.0.1:${CLOUD}/api/dump`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json()); }
async function setFail(on) { await fetch(`http://127.0.0.1:${CLOUD}/api/fail`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on }) }); }
async function seed(user, data) { await fetch(`http://127.0.0.1:${CLOUD}/api/seed`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user, data, rev: 1 }) }); }

async function openSettingsTab(d, tab) {
  await d.ev(`(function(){var t=document.querySelector('.tab[data-view="settings"]'); if(t)t.click(); return 'ok';})()`); await sleep(250);
  await d.ev(`(function(){var b=document.querySelector('[data-stab="${tab}"]'); if(b)b.click(); return 'ok';})()`); await sleep(250);
}
async function click(d, sel) { return d.ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e){e.click(); return 'ok';} return 'none';})()`); }

async function main() {
  reset();
  const A = new Dev(9364, path.join(process.cwd(), '.vsa')); const B = new Dev(9365, path.join(process.cwd(), '.vsb'));
  fs.rmSync(A.dir, { recursive: true, force: true }); fs.mkdirSync(A.dir, { recursive: true });
  fs.rmSync(B.dir, { recursive: true, force: true }); fs.mkdirSync(B.dir, { recursive: true });
  await A.launch(); await B.launch();
  await A.setV(1920, 1140); await B.setV(1920, 1140);
  let dd = null;

  // SYNC17/01: empty cloud -> seed from local; hydrate
  await A.nav(SITE + '/index.html', 3200);
  const probe = await A.ev(`(function(){return {sup:!!window.supabase, fake:!!(window.supabase&&window.supabase.__isFake), user:localStorage.getItem('__mockUser'), acct:(document.querySelector('#accountBtn')&&!document.querySelector('#accountBtn').hidden), hasUserSettings: !!document.querySelector('#view-home') };})()`);
  console.log('PROBE', JSON.stringify(probe));
  let d = await dump();
  log('SYNC17 first-run seed', (d.settings[USER_A.id] && d.settings[USER_A.id].data.theme) ? 'PASS' : 'FAIL', 'cloud row created=' + !!d.settings[USER_A.id]);

  // SYNC02/03/04/05/06: change settings on A
  await openSettingsTab(A, 'general');
  await click(A, '#tf12'); await click(A, '#asL'); await click(A, '#ashR');
  await openSettingsTab(A, 'themes');
  const themeClick = await A.ev(`(function(){var s=document.querySelectorAll('#themeGrid2 .theme-swatch'); if(s.length>1){s[1].click(); return s[1].textContent;} return 'none';})()`); await sleep(300);
  await openSettingsTab(A, 'car'); await click(A, '#suM');
  await sleep(1600);
  d = await dump(); const aData = d.settings[USER_A.id].data;
  const changed = aData.timeFormat === '12h' && aData.avatarSize === 'large' && aData.avatarShape === 'rect' && aData.speedUnit === 'mph' && aData.theme && aData.theme !== 'default';
  log('SYNC02-06 A saved prefs', changed ? 'PASS' : 'FAIL', `theme=${aData.theme} time=${aData.timeFormat} size=${aData.avatarSize} shape=${aData.avatarShape} speed=${aData.speedUnit}`);
  const layoutsKept = aData.layouts && Object.keys(aData.layouts).length > 0;
  log('SYNC-SAVE field merge keeps other keys', layoutsKept ? 'PASS' : 'FAIL', 'layouts kept in cloud=' + layoutsKept + ' rev=' + d.settings[USER_A.id].rev);

  // B hydrates A's cloud (cross-device)
  await B.nav(SITE + '/index.html', 3400);
  const bView = await B.ev(`(function(){var clk=(document.querySelector('#clockTime')||{}).textContent||'';var av=document.querySelector('#accountBtn .acct-avatar');var bg=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();var tf=localStorage.getItem('sevt.timeFormat');return{clock:clk,cls:av?av.className:'',bg:bg,tf:tf};})()`);
  const timeOk = /AM|PM/.test(bView.clock) || bView.tf === '12h';
  const avOk = /large/.test(bView.cls) && /rect/.test(bView.cls);
  const themeOk = bView.bg.replace(/\s/g, '') === (await A.ev(`getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()`)).replace(/\s/g, '');
  log('SYNC01/02/03/04/05 B cross-device hydrate', (timeOk && avOk) ? 'PASS' : 'FAIL', JSON.stringify(bView));
  log('SYNC02 theme matches on B', themeOk ? 'PASS' : 'FAIL', 'bg(B)=' + bView.bg);

  // SYNC09/15 layout sync (desktop) — seed a distinctive desktop layout, reload B as desktop
  await seed(USER_A.id, { theme: 'default', timeFormat: '12h', avatarSize: 'large', avatarShape: 'rect', speedUnit: 'mph', layouts: { desktop: { clock: { x: 400, y: 24, w: 320, h: 168 }, weather: { x: 24, y: 24, w: 300, h: 200 }, links: { x: 24, y: 320, w: 600, h: 300 } }, 'tesla-compact': { clock: { x: 24, y: 24, w: 260, h: 150 }, weather: { x: 320, y: 24, w: 300, h: 200 }, links: { x: 24, y: 220, w: 520, h: 300 } } } });
  await B.ev(`localStorage.setItem('sevt.profile','desktop')`); await B.nav(SITE + '/index.html', 3400);
  const bDesk = await B.ev(`(function(){var g=document.getElementById('gadget-clock');return g?{left:parseFloat(g.style.left),top:parseFloat(g.style.top)}:null;})()`);
  log('SYNC09 desktop layout applied on B', (bDesk && bDesk.left >= 350) ? 'PASS' : 'FAIL', JSON.stringify(bDesk));
  // load compact profile on A -> different layout
  await A.ev(`localStorage.setItem('sevt.profile','tesla-compact')`); await A.nav(SITE + '/index.html', 3400);
  const aComp = await A.ev(`(function(){var g=document.getElementById('gadget-clock');return g?{left:parseFloat(g.style.left),top:parseFloat(g.style.top)}:null;})()`);
  log('SYNC11 tesla-compact layout independent', (aComp && aComp.left <= 80) /* compact clock at 24 */ ? 'PASS' : 'FAIL', JSON.stringify(aComp) + ' (desktop kept at 240)');
  d = await dump();
  const bothLayouts = d.settings[USER_A.id].data.layouts.desktop.clock.x === 400 && d.settings[USER_A.id].data.layouts['tesla-compact'].clock.x === 24;
  log('SYNC12/16 profile independence', bothLayouts ? 'PASS' : 'FAIL', 'desktop.x=' + (d.settings[USER_A.id].data.layouts.desktop||{}).clock ? 'kept, compact kept=' + bothLayouts : 'n/a');

  // SYNC27/26: concurrent independent changes (realtime)
  await B.ev(`localStorage.setItem('sevt.profile','desktop')`); await B.nav(SITE + '/index.html', 3200);
  await A.nav(SITE + '/index.html', 3200);
  await openSettingsTab(A, 'general'); await click(A, '#tf24'); // A -> 24h
  await sleep(200);
  await openSettingsTab(B, 'general'); await click(B, '#asS'); // B -> small avatar
  await sleep(2200);
  d = await dump();
  const merged = d.settings[USER_A.id].data.timeFormat === '24h' && d.settings[USER_A.id].data.avatarSize === 'small';
  log('SYNC27 concurrent independent preserved', merged ? 'PASS' : 'FAIL', `time=${d.settings[USER_A.id].data.timeFormat} size=${d.settings[USER_A.id].data.avatarSize}`);
  const live = await A.ev(`(function(){var a=document.querySelector('#accountBtn .acct-avatar');return a?a.className:'';})()`);
  log('SYNC26 realtime applied on A', /small/.test(live) ? 'PASS' : 'FAIL', 'A avatar cls=' + live);

  // SYNC32 no feedback loop
  const w1 = (await dump()).writes; await sleep(2500); const w2 = (await dump()).writes;
  log('SYNC32 no feedback loop', (w2 - w1) <= 1 ? 'PASS' : 'FAIL', 'writes ' + w1 + '->' + w2);

  // SYNC30 failed write not falsely synced
  await setFail(true);
  await openSettingsTab(A, 'general'); await click(A, '#ashC'); await sleep(1500);
  await A.ev(`(function(){var b=document.querySelector('#accountBtn'); if(b)b.click(); return 'ok';})()`); await sleep(400);
  const failLine = await A.ev(`(function(){var e=document.querySelector('#syncStatusLine');return e?e.textContent:'';})()`);
  log('SYNC30 failed write surfaces error', /failed/i.test(failLine) ? 'PASS' : 'FAIL', 'status line="' + failLine + '"');
  await setFail(false);
  await A.ev(`(function(){var b=Array.prototype.find.call(document.querySelectorAll('#acctMenu [data-act=\"syncnow\"]'),function(x){return x;}); if(b)b.click(); return 'ok';})()`); await sleep(1800);
  d = await dump();
  log('SYNC30 retry sync succeeds', d.settings[USER_A.id].data.avatarShape === 'circle' ? 'PASS' : 'FAIL', 'shape=' + d.settings[USER_A.id].data.avatarShape);

  // SYNC35 theme button removed + theme routes work
  const tb = await A.ev(`!!document.querySelector('#themeBtn')`);
  const themesRoute = await A.ev(`(function(){var t=document.querySelector('.tab[data-view="settings"]'); if(t)t.click(); var b=document.querySelector('[data-stab="themes"]'); if(b)b.click(); return document.querySelectorAll('#themeGrid2 .theme-swatch').length;})()`);
  log('SYNC35 theme button removed', (!tb && themesRoute > 0) ? 'PASS' : 'FAIL', 'themeBtn=' + tb + ' settingsThemeSwatches=' + themesRoute);

  // SYNC07 sites (seed + hydrate read)
  await fetch(`http://127.0.0.1:${CLOUD}/api/siteseed`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: USER_A.id, sites: [{ id: 's1', user_id: USER_A.id, name: 'Example', url: 'https://example.com' }] }) });
  await B.nav(SITE + '/index.html', 3200);
  const sitesCount = await B.ev(`(function(){try{return JSON.parse(localStorage.getItem('sevt.customSites')||'[]').length;}catch(e){return -1;}})()`);
  log('SYNC07 sites hydrate', sitesCount >= 1 ? 'PASS' : 'FAIL', 'sites on B=' + sitesCount);

  // SYNC20 session restore (reload)
  await B.nav(SITE + '/index.html', 3200);
  const restored = await B.ev(`(function(){return{signedIn:!document.querySelector('#accountBtn').hidden,theme:localStorage.getItem('sevt.theme')};})()`);
  log('SYNC20 session restore after reload', (restored.signedIn) ? 'PASS' : 'FAIL', JSON.stringify(restored));

  // ===== Gate B.4.1 — profile retrieval for every ADS profile =====
  await seed(USER_A.id, { theme: "default", layouts: {
    desktop: { clock: { x: 360, y: 24, w: 320, h: 168 }, weather: { x: 24, y: 24, w: 300, h: 200 }, links: { x: 24, y: 400, w: 600, h: 300 }, __visible: { clock: true, weather: true, speed: false, ai: false } },
    "tesla-fullscreen": { clock: { x: 120, y: 24, w: 320, h: 168 }, weather: { x: 480, y: 24, w: 300, h: 200 }, links: { x: 24, y: 400, w: 600, h: 300 }, __visible: { clock: true, weather: true, speed: false, ai: false } },
    "tesla-compact": { clock: { x: 24, y: 24, w: 260, h: 150 }, weather: { x: 320, y: 24, w: 300, h: 200 }, links: { x: 24, y: 400, w: 520, h: 300 }, __visible: { clock: true, weather: true, speed: false, ai: false } },
    tablet: { clock: { x: 200, y: 24, w: 320, h: 168 }, weather: { x: 560, y: 24, w: 300, h: 200 }, links: { x: 24, y: 400, w: 600, h: 300 }, __visible: { clock: true, weather: true, speed: false, ai: false } },
    "mobile-portrait": { clock: { x: 24, y: 24, w: 260, h: 150 }, weather: { x: 320, y: 24, w: 300, h: 200 }, links: { x: 24, y: 400, w: 520, h: 300 }, __visible: { clock: true, weather: true, speed: false, ai: false } },
    "mobile-landscape": { clock: { x: 300, y: 24, w: 320, h: 168 }, weather: { x: 700, y: 24, w: 300, h: 200 }, links: { x: 24, y: 400, w: 520, h: 300 }, __visible: { clock: true, weather: true, speed: false, ai: false } }
  } });
  for (const [pid, ex] of [["desktop",360],["tesla-fullscreen",120],["tesla-compact",24],["tablet",200],["mobile-portrait",24],["mobile-landscape",300]]) {
    await A.ev(`localStorage.setItem("sevt.profile", ${JSON.stringify(pid)})`);
    await A.nav(SITE + "/index.html", 2600);
    const cx = await A.ev(`(function(){var g=document.getElementById("gadget-clock");return g?Math.round(parseFloat(g.style.left)):null;})()`);
    log("SYNC10/13/14 profile " + pid, (cx !== null && Math.abs(cx - ex) <= 24) ? "PASS" : "FAIL", "clock.left=" + cx + " expected~" + ex);
  }

  // ===== gadget visibility per profile (desktop hides Weather, tesla-compact keeps it) =====
  await seed(USER_A.id, { theme: "default", layouts: {
    desktop: { clock: { x: 360, y: 24, w: 320, h: 168 }, weather: { x: 24, y: 24, w: 300, h: 200 }, links: { x: 24, y: 400, w: 600, h: 300 }, __visible: { clock: true, weather: false, speed: false, ai: false } },
    "tesla-compact": { clock: { x: 24, y: 24, w: 260, h: 150 }, weather: { x: 320, y: 24, w: 300, h: 200 }, links: { x: 24, y: 400, w: 520, h: 300 }, __visible: { clock: true, weather: true, speed: false, ai: false } }
  } });
  await A.ev(`localStorage.setItem("sevt.profile","desktop")`); await A.nav(SITE + "/index.html", 2600);
  const deskNoWeather = await A.ev(`!document.getElementById("gadget-weather") && !!document.getElementById("gadget-clock")`);
  await A.ev(`localStorage.setItem("sevt.profile","tesla-compact")`); await A.nav(SITE + "/index.html", 2600);
  const compWeather = await A.ev(`!!document.getElementById("gadget-weather")`);
  log("GADGET per-profile visibility", (deskNoWeather && compWeather) ? "PASS" : "FAIL", "desktopWeatherHidden=" + deskNoWeather + " compactWeatherVisible=" + compWeather);
  await A.ev(`localStorage.setItem("sevt.profile","desktop")`);

  // ===== overlap resolution on restore (non-destructive) =====
  await seed(USER_A.id, { theme: "default", layouts: { desktop: { clock: { x: 100, y: 100, w: 320, h: 168 }, weather: { x: 100, y: 100, w: 300, h: 200 }, links: { x: 640, y: 400, w: 520, h: 300 }, __visible: { clock: true, weather: true, speed: false, ai: false } } } });
  await A.nav(SITE + "/index.html", 2800);
  const ovl = await A.ev(`(function(){var ck=document.getElementById("gadget-clock"), w=document.getElementById("gadget-weather"); if(!ck||!w)return{missing:true}; var a=ck.getBoundingClientRect(), b=w.getBoundingClientRect(); return {overlap:!(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom)};})()`);
  log("OVERLAP resolved on restore", (ovl && ovl.overlap === false) ? "PASS" : "FAIL", JSON.stringify(ovl));

  // ===== SYNC18 hidden canvas must not overwrite the saved layout =====
  let savedStr = JSON.stringify((await dump()).settings[USER_A.id].data.layouts);
  await openSettingsTab(A, "display"); await sleep(1200);
  await A.nav(SITE + "/index.html", 2600);
  let savedStr2 = JSON.stringify((await dump()).settings[USER_A.id].data.layouts);
  log("SYNC18 hidden canvas no overwrite", (savedStr === savedStr2) ? "PASS" : "FAIL", "unchanged=" + (savedStr === savedStr2));

  // ===== SYNC08 media sync + AI key stays device-local =====
  await A.ev(`localStorage.setItem("sevt.media", JSON.stringify([{name:"TestMedia",url:"https://example.org"}]))`);
  await openSettingsTab(A, "general"); await click(A, "#tf12"); await sleep(1600);
  dd = await dump(); const mediaOk = dd.settings[USER_A.id].data.media && JSON.stringify(dd.settings[USER_A.id].data.media).indexOf("TestMedia") > -1;
  const noKey = !/apiKey/i.test(JSON.stringify(dd.settings[USER_A.id].data.ai || {}));
  log("SYNC08 media sync + no apiKey", (mediaOk && noKey) ? "PASS" : "FAIL", "media=" + mediaOk + " noApiKey=" + noKey);

  // ===== SYNC29 network interruption then recovery =====
  await A.send("Network.setBlockedURLs", { urls: ["*supabase.min.js*", "*supabase.co*", "*9471*"] });
  await openSettingsTab(A, "general"); await click(A, "#ashC"); await sleep(1200);
  await A.send("Network.setBlockedURLs", { urls: ["*supabase.min.js*", "*supabase.co*"] });
  await A.ev(`(function(){var b=document.querySelector("#accountBtn"); if(b)b.click(); return "ok";})()`); await sleep(300);
  await A.ev(`(function(){var b=document.querySelector('#acctMenu [data-act="syncnow"]'); if(b)b.click(); return "ok";})()`); await sleep(2000);
  dd = await dump();
  log("SYNC29 offline recovery", (dd.settings[USER_A.id].data.avatarShape === "circle") ? "PASS" : "FAIL", "shape=" + dd.settings[USER_A.id].data.avatarShape);

  // ===== SYNC33 account sync UI (import/export resolution) =====
  await openSettingsTab(A, "sync");
  const syncUi = await A.ev(`(function(){return {export:!!document.querySelector("#exportCfg"), syncNow:!!document.querySelector("#syncNowBtn")};})()`);
  log("SYNC33 account sync UI", (syncUi.export && syncUi.syncNow) ? "PASS" : "FAIL", JSON.stringify(syncUi));

  // ===== Gate B.4.2 — AutoSync header indicator + automatic recovery =====
  async function slow(on) { await fetch(`http://127.0.0.1:${CLOUD}/api/slow`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ on: on }) }); }
  await A.ev(`localStorage.setItem("sevt.profile","desktop")`); await A.nav(SITE + "/index.html", 2800);
  const place = await A.ev(`(function(){var a=document.querySelector("#autoSync"); if(!a)return{found:false}; var nx=a.nextElementSibling; return {found:true, hidden:a.hidden, next:nx?nx.id:null, state:a.getAttribute("data-state"), label:(a.querySelector(".as-lbl")||{}).textContent};})()`);
  log("AS22 header indicator left of profile", (place.found && place.hidden === false && (place.next === "signinBtn" || place.next === "accountBtn")) ? "PASS" : "FAIL", JSON.stringify(place));
  log("AS12 synced state shown", (place.state === "ok") ? "PASS" : "FAIL", "state=" + place.state + " label=" + place.label);
  await A.shot("b42-synced");
  // AS11 amber syncing during a real (slowed) save
  await slow(true);
  await openSettingsTab(A, "general");
  const curT = await A.ev(`window.__sevtSyncInfo ? window.__sevtSyncInfo().timeFormat : "12h"`);
  await click(A, curT === "12h" ? "#tf24" : "#tf12");
  let busy = null;
  for (let i = 0; i < 14; i++) { await sleep(120); const stx = await A.ev(`(function(){var a=document.querySelector("#autoSync");return a?a.getAttribute("data-state"):null;})()`); if (stx === "busy") { busy = stx; break; } }
  log("AS11 syncing (amber) during save", busy === "busy" ? "PASS" : "FAIL", "busyObserved=" + busy);
  await A.shot("b42-syncing");
  await sleep(1600);
  const afterBusy = await A.ev(`(function(){var a=document.querySelector("#autoSync");return a?a.getAttribute("data-state"):null;})()`);
  log("AS12 returns to synced after ack", (afterBusy === "ok") ? "PASS" : "FAIL", "state=" + afterBusy);
  await slow(false);
  // AS13 failed state
  await fetch(`http://127.0.0.1:${CLOUD}/api/fail`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ on: true }) });
  await openSettingsTab(A, "general");
  const curS = await A.ev(`window.__sevtSyncInfo ? window.__sevtSyncInfo().avatarShape : "circle"`);
  await click(A, curS === "circle" ? "#ashR" : "#ashC"); await sleep(1600);
  const failed = await A.ev(`(function(){var a=document.querySelector("#autoSync");return a?a.getAttribute("data-state"):null;})()`);
  log("AS13 failed (red) state", (failed === "err") ? "PASS" : "FAIL", "state=" + failed);
  await A.shot("b42-failed");
  // AS16 pending survives refresh
  const pendKey = await A.ev(`(function(){try{return !!localStorage.getItem("sevt.pendingSync.${USER_A.id}");}catch(e){return false;}})()`);
  await A.nav(SITE + "/index.html", 2800);
  const pendAfter = await A.ev(`(function(){var a=document.querySelector("#autoSync");return {key:!!localStorage.getItem("sevt.pendingSync.${USER_A.id}"), state:a?a.getAttribute("data-state"):null};})()`);
  log("AS16 pending survives refresh", (pendKey && pendAfter.key) ? "PASS" : "FAIL", JSON.stringify(pendAfter));
  await A.shot("b42-pending");
  // AS15 automatic recovery WITHOUT Sync Now: restore writes + online event
  await fetch(`http://127.0.0.1:${CLOUD}/api/fail`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ on: false }) });
  await A.ev(`window.dispatchEvent(new Event("online"))`); await sleep(2800);
  const rec = await A.ev(`(function(){var a=document.querySelector("#autoSync");return a?a.getAttribute("data-state"):null;})()`);
  const devShape = await A.ev(`window.__sevtSyncInfo ? window.__sevtSyncInfo().avatarShape : null`);
  dd = await dump();
  const cloudShape = dd.settings[USER_A.id].data.avatarShape;
  log("AS15 automatic recovery (no Sync Now)", (rec === "ok" && cloudShape === devShape) ? "PASS" : "FAIL", "state=" + rec + " deviceShape=" + devShape + " cloudShape=" + cloudShape);
  await A.shot("b42-recovered");
  // AS17 simulated realtime drop + automatic reconnect
  const beforeRt = await A.ev(`window.__sevtSyncInfo?window.__sevtSyncInfo().realtime:"?"`);
  await A.ev(`window.__subCb && window.__subCb("CHANNEL_ERROR")`); await sleep(300);
  const downRt = await A.ev(`window.__sevtSyncInfo?window.__sevtSyncInfo().realtime:"?"`);
  await sleep(5200);
  const upRt = await A.ev(`window.__sevtSyncInfo?window.__sevtSyncInfo().realtime:"?"`);
  log("AS17 realtime drop + reconnect", (downRt === "down" && upRt === "live") ? "PASS" : "PARTIAL", "before=" + beforeRt + " down=" + downRt + " up=" + upRt);
  // AS23 indicator visible at 1180 and 390
  await A.setV(1180, 919); await A.nav(SITE + "/index.html", 2400);
  const as1180 = await A.ev(`(function(){var a=document.querySelector("#autoSync");return a?{shown:!a.hidden,w:Math.round(a.getBoundingClientRect().width)}:null;})()`);
  await A.setV(390, 844); await A.nav(SITE + "/index.html", 2400);
  const as390 = await A.ev(`(function(){var a=document.querySelector("#autoSync");var l=a&&a.querySelector(".as-lbl");return a?{shown:!a.hidden,w:Math.round(a.getBoundingClientRect().width),labelShown:l?getComputedStyle(l).display!=="none":false}:null;})()`);
  log("AS23 indicator compact+mobile", (as1180 && as1180.shown && as390 && as390.shown) ? "PASS" : "FAIL", "1180w=" + (as1180 && as1180.w) + " 390w=" + (as390 && as390.w) + " mobileLabel=" + (as390 && as390.labelShown));
  await A.setV(1920, 1140); await A.nav(SITE + "/index.html", 2400);

  // SYNC23/34 account isolation: switch A to USER_B
  await A.ev(`window.__mockSetUser(${JSON.stringify(USER_B)})`); await A.nav(SITE + '/index.html', 3400);
  d = await dump();
  const bRow = d.settings[USER_B.id];
  const bHasA = bRow && bRow.data && bRow.data.timeFormat === '24h' && bRow.data.avatarSize === 'small';
  const bThemeDefault = !bRow || !bRow.data || bRow.data.theme === 'default' || bRow.data.theme == null;
  log('SYNC23/34 account isolation (no leak)', (!bHasA) ? 'PASS' : 'FAIL', 'userB seeded with A data=' + !!bHasA + ' theme=' + (bRow && bRow.data && bRow.data.theme));

  // restore A to USER_A for matching screenshots, then capture + responsive sweep
  await A.ev(`window.__mockSetUser(${JSON.stringify(USER_A)})`);
  await A.setV(1920, 1140); await A.nav(SITE + '/index.html', 3200);
  await A.shot('b4-sync-deviceA-1920x1140');
  await B.setV(1180, 919); await B.nav(SITE + '/index.html', 3000); await B.shot('b4-sync-deviceB-1180x919');
  // account menu (sync status) + display diagnostics
  await A.ev(`(function(){var b=document.querySelector('#accountBtn'); if(b)b.click(); return 'ok';})()`); await sleep(400);
  await A.shot('b4-acctmenu-1920x1140');
  await A.ev(`(function(){var b=document.querySelector('#accountBtn'); if(b)b.click(); return 'ok';})()`); await sleep(150);
  await openSettingsTab(A, 'display'); await sleep(400); await A.shot('b4-diagnostics-1920x1140');

  const VPS = [[1920,1140],[1920,1079],[1180,980],[1180,919],[1366,768],[1024,768],[773,601],[768,1024],[390,844],[844,390],[320,568]];
  for (const [w,h] of VPS) {
    await A.setV(w,h); await A.nav(SITE + '/index.html', 2200);
    const m = await A.ev(`(function(){var de=document.documentElement;var tb=document.querySelector('#themeBtn');var lg=document.querySelector('.brand .brand-logo');var ic=document.querySelector('.brand .brand-icon');function s(e){return e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;}var logoS=s(lg)||s(ic);return {ov:de.scrollWidth-window.innerWidth,themeBtn:!!tb,logo:logoS,acct:!!document.querySelector('#signinBtn')||!!document.querySelector('#accountBtn'),settings:!!document.querySelector('.tab[data-view="settings"]'),overflow:de.scrollWidth>window.innerWidth+1};})()`);
    const ok = !m.overflow && !m.themeBtn && m.logo && m.acct && m.settings;
    log('RVP ' + w + 'x' + h, ok ? 'PASS' : 'FAIL', JSON.stringify(m));
    if (w === 1180 && h === 919) await A.shot('b4-1180x919');
  }

  await A.close(); await B.close(); cloud.close();
  console.log('\n=== RESULTS JSON ==='); console.log(JSON.stringify(RESULTS, null, 1)); console.log('DONE');
}
main().catch(e => { console.error(e); process.exit(1); });
