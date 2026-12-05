// Part 02 amendment — official default assistant name "May".
// 16 required checks + legacy-preservation evidence. Cross-device sync uses a
// mock Supabase cloud with two isolated browser profiles (not production).
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'http://127.0.0.1:8899', CLOUD = 9472;
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const USER_A = { id: 'aaaaaaaa-1111-2222-3333-444444444444', email: 'owner@sevt.test' };
let store = { settings: {}, rev: 0, writes: 0 };
function resetStore() { store = { settings: {}, rev: 0, writes: 0 }; }
function query(body) {
  const u = body.user, t = body.table, eqs = body.eqs || {};
  if (!u) return { data: null, error: { message: 'not authenticated' } };
  if (t !== 'user_settings') return { data: body.op === 'select' ? [] : null, error: null };
  const row = store.settings[u] || null;
  if (body.op === 'select') return { data: row ? { data: row.data, rev: row.rev } : null, error: null };
  store.writes++;
  if (body.op === 'insert' || body.op === 'upsert') {
    const rev = (body.payload.rev != null) ? body.payload.rev : (row ? row.rev + 1 : 1);
    store.settings[u] = { data: body.payload.data, rev }; return { data: [{ data: store.settings[u].data, rev }], error: null };
  }
  if (body.op === 'update') {
    if (!row) return { data: [], error: null };
    if (eqs.rev != null && eqs.rev !== row.rev) return { data: [], error: null };
    row.data = body.payload.data; row.rev = body.payload.rev; return { data: [{ data: row.data, rev: row.rev }], error: null };
  }
  return { data: null, error: null };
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
    if (p === '/api/query') return res.end(JSON.stringify(query(b)));
    if (p === '/api/rev') { const r = store.settings[b.user]; return res.end(JSON.stringify({ rev: r ? r.rev : 0 })); }
    if (p === '/api/rpc') return res.end(JSON.stringify({ data: null, error: null }));
    if (p === '/api/reset') { resetStore(); return res.end('{"ok":true}'); }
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
  function B(t){ this.table=t; this.op='select'; this.cols='*'; this.eqs={}; this.payload=null; this.single=false; }
  B.prototype.select=function(c){ if(this.op==='select'){this.cols=c||'*';} return this; };
  B.prototype.eq=function(k,v){ this.eqs[k]=v; return this; };
  B.prototype.maybeSingle=function(){ this.single=true; return this; };
  B.prototype.update=function(o){ this.op='update'; this.payload=o; return this; };
  B.prototype.insert=function(o){ this.op='insert'; this.payload=o; return this; };
  B.prototype.upsert=function(o,c){ this.op='upsert'; this.payload=o; return this; };
  B.prototype.then=function(res,rej){ var u=getUser(); return api('/api/query',{table:this.table,op:this.op,eqs:this.eqs,payload:this.payload,user:u&&u.id,single:this.single}).then(function(r){return res?res(r):r;},rej); };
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
    c.rpc=function(){ return Promise.resolve({data:null,error:null}); };
    c.channel=function(){ var ch={}; ch.on=function(){return ch;}; ch.subscribe=function(cb){ setTimeout(function(){try{cb&&cb('SUBSCRIBED');}catch(e){}},50); return ch; }; ch.unsubscribe=function(){}; return ch; };
    c.removeChannel=function(){ return Promise.resolve(); };
    return c;
  }
  window.supabase={ createClient:function(){ if(!client) client=make(); return client; }, __isFake:true };
  window.__mockSetUser=function(u){ if(u) localStorage.setItem('__mockUser',JSON.stringify(u)); else localStorage.removeItem('__mockUser'); };
})();`;

const INIT = `(function(){
  var real=window.fetch.bind(window);
  window.__fixture={geo:0,route:0,search:[]};
  function json(o){return Promise.resolve({ok:true,status:200,json:function(){return Promise.resolve(o);},text:function(){return JSON.stringify(o);}});}
  window.fetch=function(url,opts){
    url=String(url||'');
    if(url.indexOf('nominatim.openstreetmap.org/search')!==-1){var u=new URL(url);var q=String(u.searchParams.get('q')||'').toLowerCase();window.__fixture.search.push(q);return json([{lat:'25.1181',lon:'55.2003',display_name:'Mall of the Emirates, United Arab Emirates'}]);}
    if(url.indexOf('nominatim.openstreetmap.org/reverse')!==-1)return json({address:{city:'Ajman'}});
    if(url.indexOf('router.project-osrm.org')!==-1){window.__fixture.route++;return json({routes:[{distance:24000,duration:1320,geometry:{coordinates:[[55.2,25.1],[55.3,25.2],[55.4,25.3]]},legs:[{steps:[{maneuver:{type:'depart',modifier:'straight'},name:'E11',distance:5000}]}]}]});}
    return real(url,opts);
  };
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){return Promise.resolve({state:'granted'});}}});}catch(e){}
  try{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition:function(ok){window.__fixture.geo++;setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:25}});},10);},
    watchPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:20,heading:0}});},10);return 1;},
    clearWatch:function(){}
  }});}catch(e){}
})();`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
class Dev {
  constructor(port, dir) { this.port = port; this.dir = dir; this.id = 0; this.pending = new Map(); }
  async launch(user) {
    fs.rmSync(this.dir, { recursive: true, force: true }); fs.mkdirSync(this.dir, { recursive: true });
    this.chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${this.port}`, `--user-data-dir=${this.dir}`, '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
    for (let i = 0; i < 90; i++) { try { if ((await fetch(`http://127.0.0.1:${this.port}/json/version`)).ok) break; } catch {} await sleep(250); }
    const list = await (await fetch(`http://127.0.0.1:${this.port}/json`)).json();
    this.ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); } }; });
    await this.send('Page.enable'); await this.send('Runtime.enable'); await this.send('Network.enable');
    await this.send('Network.setBlockedURLs', { urls: ['*supabase.min.js*', '*supabase.co*'] });
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE });
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
    if (user) await this.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(!localStorage.getItem('__mockUser'))localStorage.setItem('__mockUser',${JSON.stringify(JSON.stringify(user))});}catch(e){}` });
    await this.send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 919, deviceScaleFactor: 1, mobile: false });
  }
  send(method, params = {}) { return new Promise(res => { const id = ++this.id; this.pending.set(id, res); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async ev(x) { const m = await this.send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return 'EX:' + (m.result.exceptionDetails.exception && m.result.exceptionDetails.exception.description); const r = m.result && m.result.result; return r ? r.value : undefined; }
  async nav(w = 2600) { await this.send('Page.navigate', { url: SITE + '/index.html?cb=' + Date.now() }); await sleep(w); }
  async shot(name) { const m = await this.send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(SHOTS, name), Buffer.from(m.result.data, 'base64')); }
  close() { try { this.chrome.kill(); } catch (e) {} }
}
const R = []; const log = (id, ok, e) => { R.push({ id, ok: !!ok, e: String(e == null ? '' : e) }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${id} :: ${e}`); };
const dump = async () => (await (await fetch(`http://127.0.0.1:${CLOUD}/api/dump`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json());
const waitCloudName = async (name) => { for (let i = 0; i < 24; i++) { const d = await dump(); const p = d.settings[USER_A.id] && d.settings[USER_A.id].data && d.settings[USER_A.id].data.siniPersona; if (p && p.name === name) return p; await sleep(250); } return null; };
const seed = async data => fetch(`http://127.0.0.1:${CLOUD}/api/seed`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: USER_A.id, data }) });
const resetCloud = async () => fetch(`http://127.0.0.1:${CLOUD}/api/reset`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
const persona = async d => d.ev(`JSON.stringify(window.SiniHandsFree.getPersona())`).then(x => { try { return JSON.parse(x); } catch (e) { return {}; } });
const dockName = async d => d.ev(`(function(){var e=document.getElementById('siniDockName');return e?e.textContent:'';})()`);
const wake = async d => d.ev(`JSON.stringify(window.SiniHandsFree.wakePhrases())`);
const openName = async d => {
  await d.ev(`(function(){var t=document.querySelector('.tab[data-view="settings"]');if(t)t.click();})()`); await sleep(350);
  await d.ev(`(function(){var b=document.querySelector('[data-stab="ai"]');if(b)b.click();})()`); await sleep(500);
};
const saveName = async (d, name) => {
  await openName(d);
  await d.ev(`(function(){var i=document.getElementById('hfName');if(!i)return false;i.value=${JSON.stringify(name)};var a=document.getElementById('hfAliases');if(a)a.value='';var p=document.getElementById('hfPrefix');if(p)p.value='hey';document.getElementById('hfSavePersona').click();return true;})()`);
  await sleep(1200);
};
const resetName = async d => {
  await openName(d);
  await d.ev(`(function(){var b=document.getElementById('hfRestore');if(b)b.click();})()`); await sleep(1000);
};

(async () => {
  resetCloud();
  const A = new Dev(9430, path.join(process.cwd(), '.vmayA'));
  const B = new Dev(9431, path.join(process.cwd(), '.vmayB'));
  await A.launch(USER_A); await B.launch(USER_A);

  // ---------- 1/2: first launch and new account ----------
  await A.nav(3200);
  let p0 = await persona(A);
  await waitCloudName('May'); let cloudData = (await dump()).settings[USER_A.id] && (await dump()).settings[USER_A.id].data;
  log('May01/02 First-time launch and newly seeded account default to May', p0.name === 'May' && p0.isCustomName === false && cloudData && cloudData.siniPersona && cloudData.siniPersona.name === 'May', JSON.stringify(p0) + ' cloud=' + (cloudData && cloudData.siniPersona && cloudData.siniPersona.name));
  log('May16 Default wake phrase follows May', /Hey, May!/.test(await wake(A)), await wake(A));
  await A.shot('b02-default-may-home.png');

  // ---------- 3: missing name ----------
  await A.ev(`localStorage.setItem('sevt.siniPersona','{}')`); await A.nav(2200);
  p0 = await persona(A);
  log('May03 Missing Assistant Name falls back to May', p0.name === 'May', JSON.stringify(p0));

  // ---------- 4/5/6: custom names ----------
  await saveName(A, 'Hind');
  let pH = await persona(A);
  const dockH = await dockName(A);
  const cloudH = await waitCloudName('Hind');
  log('May04 Change name to Hind', pH.name === 'Hind' && pH.isCustomName === true && dockH === 'Hind' && cloudH.name === 'Hind', JSON.stringify(pH) + ' dock=' + dockH);
  await A.shot('b02-custom-hind.png');
  await saveName(A, 'Lulu'); let pL = await persona(A);
  log('May05 Change name to Lulu', pL.name === 'Lulu' && (await dockName(A)) === 'Lulu', JSON.stringify(pL));
  await saveName(A, 'Jarvis'); let pJ = await persona(A);
  log('May06 Change name to Jarvis', pJ.name === 'Jarvis' && (await dockName(A)) === 'Jarvis', JSON.stringify(pJ));

  // ---------- 7/8: reset and refresh ----------
  await resetName(A);
  let pR = await persona(A);
  const dockR = await dockName(A);
  log('May07 Reset to Default restores May immediately', pR.name === 'May' && pR.isCustomName === false && dockR === 'May', JSON.stringify(pR) + ' dock=' + dockR);
  await A.shot('b02-reset-may.png');
  await A.nav(2400);
  pR = await persona(A);
  log('May08 Refresh after reset still May', pR.name === 'May' && (await dockName(A)) === 'May', JSON.stringify(pR));

  // ---------- 9: sign out / sign in after reset ----------
  await A.ev(`window.supabase.auth.signOut()`); await sleep(400);
  await A.ev(`window.__mockSetUser(${JSON.stringify(USER_A)})`); await A.nav(3000);
  pR = await persona(A);
  log('May09 Sign out and sign in after reset still May', pR.name === 'May' && (await dockName(A)) === 'May', JSON.stringify(pR));

  // ---------- 10: GPS after reset ----------
  await A.ev(`document.querySelector('.tab[data-view="navigate"]').click()`); await sleep(1200);
  log('May10 Open GPS after reset shows May', (await dockName(A)) === 'May' && (await persona(A)).name === 'May', 'dock=' + (await dockName(A)));
  await A.shot('b02-gps-may.png');

  // ---------- 11/12: manual and AI navigation use current name ----------
  await saveName(A, 'Hind');
  await A.ev(`document.querySelector('.tab[data-view="navigate"]').click()`); await sleep(900);
  await A.ev(`window.__ine.search('mall of the emirates')`); await sleep(700);
  await A.ev(`document.querySelector('.ine-result').click()`); await sleep(400);
  await A.ev(`document.querySelector('[data-ine="route"]').click()`); await sleep(1200);
  await A.ev(`document.querySelector('[data-ine="start"]') ? document.querySelector('[data-ine="start"]').click() : document.getElementById('mapStart').click()`); await sleep(900);
  const hudOn = await A.ev(`(function(){var h=document.getElementById('navHud');return h?!h.hidden:false;})()`);
  log('May11 Manual navigation keeps current name', hudOn === true && (await dockName(A)) === 'Hind' && (await persona(A)).name === 'Hind', 'hud=' + hudOn + ' dock=' + (await dockName(A)));
  await A.shot('b02-gps-hind-navigation.png');
  await A.ev(`(function(){var h=document.getElementById('hudExit');if(h)h.click();})()`); await sleep(500);
  await A.ev(`(function(){var t=document.querySelector('.tab[data-view="home"]');if(t)t.click();})()`); await sleep(500);
  await A.ev(`(function(){var b=document.getElementById('siniDockBtn');var p=document.getElementById('siniPanel');if(b&&p&&p.hidden)b.click();})()`); await sleep(200);
  await A.ev(`(function(){var i=document.getElementById('siniDockInput');i.value='Navigate me to Mall of the Emirates.';document.getElementById('siniDockSend').click();})()`); await sleep(3000);
  const hudAI = await A.ev(`(function(){var h=document.getElementById('navHud');return h?!h.hidden:false;})()`);
  log('May12 AI navigation keeps current name', hudAI === true && (await dockName(A)) === 'Hind' && (await persona(A)).name === 'Hind', 'hud=' + hudAI + ' dock=' + (await dockName(A)));

  // ---------- 13: existing personalized account ----------
  await seed({ theme: 'default', siniPersona: { name: 'Lulu', aliases: [], prefix: 'hey' } });
  await B.nav(3200);
  const pB = await persona(B);
  log('May13 Existing personalized account preserved', pB.name === 'Lulu' && (await dockName(B)) === 'Lulu', JSON.stringify(pB));
  await B.shot('b02-existing-lulu.png');

  // ---------- 14: identifiable legacy default ----------
  await seed({ theme: 'default' });
  await B.ev(`localStorage.setItem('sevt.siniPersona',JSON.stringify({name:'Sini',aliases:[],prefix:'hey',isCustomName:false,schemaVersion:2}))`);
  await B.nav(2600);
  const pMig = await persona(B);
  log('May14 Identifiable legacy system default migrates to May', pMig.name === 'May' && pMig.isCustomName === false, JSON.stringify(pMig));

  // ---------- 15: cross-device synchronization ----------
  await saveName(A, 'Jarvis');
  const synced = await waitCloudName('Jarvis');
  await sleep(600);
  await B.nav(3000);
  const bSync = await persona(B);
  log('May15 Cross-device sync receives saved name', !!synced && bSync.name === 'Jarvis' && (await dockName(B)) === 'Jarvis', JSON.stringify(bSync) + ' cloud=' + (synced && synced.name));
  await B.shot('b02-cross-device-hind.png');
  await resetName(A); await sleep(1400);
  await B.nav(3000);
  const bAfter = await persona(B);
  log('May15b Cross-device reset propagates May', bAfter.name === 'May' && (await dockName(B)) === 'May', JSON.stringify(bAfter));

  // ---------- extra: outdated legacy cloud default must not overwrite May ----------
  await seed({ theme: 'default', siniPersona: { name: 'Sini', aliases: [], prefix: 'hey' } });
  await B.ev(`localStorage.setItem('sevt.siniPersona',JSON.stringify({name:'May',aliases:[],prefix:'hey',isCustomName:false,schemaVersion:2}))`);
  await B.nav(2800);
  const pGuard = await persona(B);
  log('May-extra2 Outdated legacy Sini sync does not overwrite May', pGuard.name === 'May' && (await dockName(B)) === 'May', JSON.stringify(pGuard));

  // ---------- extra: ambiguous unmarked legacy Sini must be preserved ----------
  await seed({ theme: 'default' });
  await B.ev(`localStorage.setItem('sevt.siniPersona',JSON.stringify({name:'Sini',aliases:[],prefix:'hey'}))`);
  await B.nav(2400);
  const pAmb = await persona(B);
  log('May-extra Unmarked legacy Sini preserved (no silent overwrite)', pAmb.name === 'Sini' && pAmb.isCustomName === true, JSON.stringify(pAmb));
  await B.shot('b02-legacy-sini-preserved.png');

  fs.writeFileSync(path.join(SHOTS, '_b02_name_results.json'), JSON.stringify(R, null, 2));
  const fails = R.filter(x => !x.ok);
  console.log('SUMMARY', R.length, 'checks,', fails.length, 'FAIL');
  if (fails.length) console.log(fails.map(f => f.id + ': ' + f.e).join('\n'));
  A.close(); B.close(); cloud.close();
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); cloud.close(); process.exit(1); });
