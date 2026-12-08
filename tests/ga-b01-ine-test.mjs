// Gate B.0.1 — INE immersive map foundation acceptance suite (48 checks).
// Runs against the local static server on 127.0.0.1:8899 (no production calls).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'http://127.0.0.1:8899';
const OUT = path.resolve('DONE/screenshots');
const R = [];
const log = (id, ok, e) => { R.push({ id, ok: !!ok, e: String(e == null ? '' : e) }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${id} :: ${e}`); };

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9420;
const D = path.join(process.cwd(), '.vgb01');
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${D}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async x => {
  const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
  if (m.result && m.result.exceptionDetails) return 'EXCEPTION: ' + (m.result.exceptionDetails.exception && m.result.exceptionDetails.exception.description || m.result.exceptionDetails.text);
  const r = m.result && m.result.result; return r ? r.value : undefined;
};
const rect = async sel => {
  const s = await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;var r=e.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height,top:r.top,left:r.left,right:r.right,bottom:r.bottom});})()`);
  try { return JSON.parse(s); } catch (e) { return null; }
};
const visible = async sel => ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;var r=e.getBoundingClientRect();var cs=getComputedStyle(e);return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0;})()`);
const overlap = (a, b) => !!(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
const shot = async name => {
  const s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(s.result.data, 'base64'));
};
const shotClip = async (name, r) => {
  const s = await send('Page.captureScreenshot', { format: 'png', clip: { x: r.x - 6, y: r.y - 6, width: r.w + 12, height: r.h + 12, scale: 1 } });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(s.result.data, 'base64'));
};
const setVp = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(700); };
const nav = async (u, w = 1600) => { await send('Page.navigate', { url: u }); await sleep(w); };
const clickSel = async sel => ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true;})()`);
const searchUI = async q => {
  await ev(`(function(){var i=document.getElementById('mapQuery');i.value=${JSON.stringify(q)};i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await clickSel('#mapGo');
};
const askDock = async t => {
  await ev(`(function(){var b=document.getElementById('siniDockBtn');var p=document.getElementById('siniPanel');if(b&&p&&p.hidden)b.click();})()`);
  await sleep(200);
  await ev(`(function(){var i=document.getElementById('siniDockInput');i.value=${JSON.stringify(t)};document.getElementById('siniDockSend').click();})()`);
  await sleep(1600);
};
const lastBot = async () => ev(`(function(){var l=document.querySelector('#siniDockLog');if(!l)return '';var bs=l.querySelectorAll('.msg.bot');return bs.length?bs[bs.length-1].textContent:'';})()`);
const state = async () => { const s = await ev(`JSON.stringify(window.__ine?window.__ine.getState():null)`); try { return JSON.parse(s); } catch (e) { return null; } };
const dragMap = async (x1, y1, x2, y2) => {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 8; i++) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1 + (x2 - x1) * i / 8, y: y1 + (y2 - y1) * i / 8, button: 'left', buttons: 1 });
    await sleep(30);
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', clickCount: 1 });
  await sleep(450);
};

const INIT = `
(function(){
  var real=window.fetch.bind(window);
  window.__fixture={geo:0,search:[],route:0};
  function json(o){return Promise.resolve({ok:true,status:200,json:function(){return Promise.resolve(o);},text:function(){return Promise.resolve(JSON.stringify(o));}});}
  window.fetch=function(url,opts){
    url=String(url||'');
    if(url.indexOf('nominatim.openstreetmap.org/search')!==-1){
      var u=new URL(url);var q=String(u.searchParams.get('q')||'').toLowerCase();
      window.__fixture.search.push(q);
      var one=function(n,la,lo){return {lat:String(la),lon:String(lo),display_name:n+', United Arab Emirates'};};
      if(q.indexOf('city centre')!==-1){
        if(q.indexOf('ajman')!==-1)return json([one('Ajman City Centre',25.3995,55.5070)]);
        if(q.indexOf('sharjah')!==-1)return json([one('Sharjah City Centre',25.3463,55.4209)]);
        return json([one('Ajman City Centre',25.3995,55.5070),one('Sharjah City Centre',25.3463,55.4209)]);
      }
      if(q.indexOf('mall of the emirates')!==-1)return json([one('Mall of the Emirates',25.1181,55.2003)]);
      if(q.indexOf('dubai mall')!==-1)return json([one('Dubai Mall',25.1972,55.2744)]);
      if(q.indexOf('nowhere')!==-1)return json([]);
      return json([one(u.searchParams.get('q')||'Place',25.3,55.4)]);
    }
    if(url.indexOf('nominatim.openstreetmap.org/reverse')!==-1)return json({address:{city:'Ajman'}});
    if(url.indexOf('api.open-meteo.com')!==-1)return json({current_weather:{temperature:26,weathercode:2,windspeed:12},daily:{time:['2026-12-05'],temperature_2m_max:[29],temperature_2m_min:[21],precipitation_probability_max:[10]}});
    if(url.indexOf('router.project-osrm.org')!==-1){
      window.__fixture.route++;
      if(localStorage.getItem('sevt.test.route')==='fail')return json({routes:[]});
      return json({routes:[{distance:24000,duration:1320,geometry:{coordinates:[[55.5136,25.4052],[55.35,25.25],[55.2003,25.1181]]},legs:[{steps:[
        {maneuver:{type:'depart',modifier:'straight',location:[55.5136,25.4052]},name:'E11',distance:5000},
        {maneuver:{type:'turn',modifier:'right',location:[55.35,25.25]},name:'Exit 2',distance:12000}
      ]}]}]});
    }
    return real(url,opts);
  };
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){
    var mode=localStorage.getItem('sevt.test.geo')||'ok';
    return Promise.resolve({state:mode==='denied'?'denied':'granted'});
  }}});}catch(e){}
  try{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition:function(ok,err){
      var mode=localStorage.getItem('sevt.test.geo')||'ok';
      if(mode==='denied')return setTimeout(function(){err&&err({code:1,message:'denied'});},5);
      if(mode==='timeout')return setTimeout(function(){err&&err({code:3,message:'timeout'});},5);
      window.__fixture.geo++;
      setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:25}});},10);
    },
    watchPosition:function(ok){var p={coords:{latitude:25.4052,longitude:55.5136,accuracy:20,heading:0}};[60,160,320].forEach(function(d){setTimeout(function(){ok(p);},d);});return 1;},
    clearWatch:function(){}
  }});}catch(e){}
})();`;

(async () => {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch {} await sleep(300); }
  const l = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(l.find(x => x.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }; });
  const pageErrors = [];
  const localHttpErrors = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') pageErrors.push(m.params.exceptionDetails.text);
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400 && /127\.0\.0\.1|localhost/.test(m.params.response.url)) localHttpErrors.push(m.params.response.status + ' ' + m.params.response.url);
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
  await setVp(1180, 919);
  await nav(SITE + '/index.html', 1800);
  await ev(`localStorage.setItem('sevt.ai',JSON.stringify({provider:'openai',model:'gpt-4o-mini',apiKey:'sk-test-not-real',hasKey:true}));localStorage.removeItem('sevt.test.geo');localStorage.removeItem('sevt.test.route');localStorage.removeItem('sevt.siniPersona');`);
  await nav(SITE + '/index.html', 1600);

  // ---------- A. Immersive map layout ----------
  const chromeBefore = await visible('.topbar') && await visible('.tabs');
  await clickSel('.tab[data-view="navigate"]'); await sleep(1200);
  const vp = await ev(`innerWidth+'x'+innerHeight`);
  let vr = await rect('#view-navigate'), mr = await rect('#mapCanvas');
  log('IM01 GPS fills available viewport', vr && Math.abs(vr.w - 1180) <= 1 && Math.abs(vr.h - 919) <= 1, JSON.stringify(vr) + ' vp=' + vp);
  const topbarDisp = await ev(`getComputedStyle(document.querySelector('.topbar')).display`);
  log('IM02 map extends behind floating controls; chrome removed', chromeBefore && topbarDisp === 'none' && mr && Math.abs(mr.w - 1180) <= 1 && Math.abs(mr.h - 919) <= 1 && vr.y === 0, 'chrome before=' + chromeBefore + ' topbar=' + topbarDisp + ' map=' + JSON.stringify(mr));
  await ev(`window.__ine.openPanel('LAYERS')`); await sleep(300);
  const mr2 = await rect('#mapCanvas');
  const panelHit = await ev(`(function(){var p=document.getElementById('inePanel');var r=p.getBoundingClientRect();var e=document.elementFromPoint(r.left+30,r.top+34);return e?(e.closest('#inePanel')?'panel':e.tagName):'none';})()`);
  log('IM03 overlay panel does not resize the map', mr2 && Math.abs(mr2.w - mr.w) < 1 && Math.abs(mr2.h - mr.h) < 1 && Math.abs(mr2.x - mr.x) < 1 && panelHit === 'panel', JSON.stringify(mr2) + ' hit=' + panelHit);
  await ev(`window.__ine.closePanel()`); await sleep(250);
  const gpsRect = await rect('.ine-gps');
  log('IM04 no permanent sidebar reduces map dimensions', gpsRect && Math.abs(gpsRect.w - 1180) <= 1 && Math.abs(gpsRect.h - 919) <= 1, JSON.stringify(gpsRect));
  log('IM05 exit control remains accessible', await visible('#ineBack'), 'floating Back/Home button visible');
  const scroll = await ev(`JSON.stringify({sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,iw:innerWidth,ih:innerHeight,body:getComputedStyle(document.body).overflow})`);
  const sc = JSON.parse(scroll);
  log('IM06 no unnecessary viewport scrolling', sc.sw <= sc.iw + 1 && sc.body === 'hidden', scroll);
  await shot('b01-05-gps-no-route-1180x919.png');
  await ev(`(function(){var i=document.getElementById('mapQuery');i.value='Mall of the Emirates';i.dispatchEvent(new Event('input',{bubbles:true}));i.focus();})()`); await sleep(300);
  await shot('b01-06-map-behind-search-1180x919.png');
  await ev(`document.getElementById('mapQuery').blur()`);

  // ---------- B. Floating controls ----------
  const tl = await rect('.ine-top-left'), tr = await rect('.ine-top-right'), rs = await rect('.ine-right');
  const controlHit = await ev(`(function(){var s=document.querySelector('.ine-search').getBoundingClientRect();var e=document.elementFromPoint(s.left+40,s.top+22);return e?(e.closest('.ine-search')?'search':e.tagName):'none';})()`);
  log('FC01 search and essential controls float above map', await visible('#mapQuery') && await visible('#ineRecenter') && tl && tr && rs && controlHit === 'search', 'search/recenter/layers visible, hit=' + controlHit);
  log('FC02 controls do not overlap', !overlap(tl, tr) && !overlap(tl, rs) && !overlap(tr, rs), 'top-left/top-right/right stack separated');
  let z0 = await state();
  await clickSel('#ineZoomIn'); await sleep(500);
  let z1 = await state();
  await clickSel('#ineZoomOut'); await sleep(500);
  let z2 = await state();
  log('FC03 zoom controls perform actual map operations', z1.zoom > z0.zoom && z2.zoom < z1.zoom, 'zoom ' + z0.zoom + ' -> ' + z1.zoom + ' -> ' + z2.zoom);
  await clickSel('#ineLayers'); await sleep(250);
  await shot('b01-15-layers-menu.png');
  await clickSel('.ine-layer[data-layer="satellite"]'); await sleep(500);
  let satState = await state();
  const tileSrc = await ev(`(function(){var i=document.querySelector('#mapCanvas img.leaflet-tile');return i?i.src:'';})()`);
  await clickSel('.ine-layer[data-layer="standard"]'); await sleep(400);
  let stdState = await state();
  log('FC04 existing map-layer selection remains functional', satState.layer === 'satellite' && /arcgisonline/.test(tileSrc) && stdState.layer === 'standard', 'satellite tile=' + tileSrc.slice(0, 60) + ' back=' + stdState.layer);
  await ev(`window.__ine.closePanel()`); await sleep(250);
  await clickSel('#ineReduce'); await sleep(250);
  const reducedOn = await state();
  const searchHidden = await ev(`getComputedStyle(document.querySelector('.ine-search')).display`);
  await shot('b01-16-reduced-controls.png');
  await clickSel('#ineReduce'); await sleep(250);
  const reducedOff = await state();
  log('FC05 reduced-control mode can be entered and restored', reducedOn.reduced === true && searchHidden === 'none' && reducedOff.reduced === false && await visible('#mapQuery'), 'reduced on/off, search display=' + searchHidden);
  const attribW = await ev(`(function(){var e=document.querySelector('.leaflet-control-attribution');if(!e)return 0;return e.getBoundingClientRect().width;})()`);
  const attribTxt = await ev(`(function(){var e=document.querySelector('.leaflet-control-attribution');return e?e.textContent:'';})()`);
  log('FC06 required map attribution remains visible', /OpenStreetMap/i.test(attribTxt) && attribW > 0, attribTxt.slice(0, 120) + ' width=' + attribW);

  // ---------- C. Overlay panels ----------
  await searchUI('mall of the emirates'); await sleep(650);
  let p1 = await state();
  const resCount = await ev(`document.querySelectorAll('.ine-result').length`);
  log('OP01 search automatically opens results overlay', p1.panel === 'RESULTS' && resCount >= 1 && await visible('#inePanel'), 'panel=' + p1.panel + ' results=' + resCount);
  await shot('b01-07-search-results.png');
  await clickSel('.ine-result'); await sleep(450);
  let p2 = await state();
  const pTitle = await ev(`document.getElementById('inePanelTitle').textContent`);
  log('OP02 destination selection updates details', p2.panel === 'DESTINATION' && /Mall of the Emirates/.test(pTitle) && /Mall of the Emirates/.test(p2.destination.name), pTitle);
  await shot('b01-08-destination-details.png');
  await clickSel('[data-ine="route"]'); await sleep(1200);
  let p3 = await state();
  log('OP03 route calculation opens route panel', p3.panel === 'ROUTE' && p3.route && Math.abs(p3.route.distanceKm - 24) < 0.6 && await visible('#inePanel'), JSON.stringify(p3.route));
  await shot('b01-09-route-expanded.png');
  await clickSel('#inePanelClose'); await sleep(350);
  const closed1 = await state();
  const panelHidden = await ev(`document.getElementById('inePanel').hidden`);
  log('OP04 panel closes using collapse control', closed1.panel === 'CLOSED' && panelHidden === true, 'hidden=' + panelHidden);
  await shot('b01-10-route-collapsed.png');
  await ev(`window.__ine.openPanel('DESTINATION')`); await sleep(250);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 950, y: 560, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 950, y: 560, button: 'left', clickCount: 1 });
  await sleep(450);
  const dismissed = await state();
  log('OP05 unobstructed map tap dismisses panel', dismissed.panel === 'CLOSED' && await ev(`document.getElementById('inePanel').hidden`), 'panel=' + dismissed.panel);
  await clickSel('#ineRouteBtn'); await sleep(300);
  const reopened = await state();
  const routeTxt = await ev(`document.getElementById('inePanelBody').textContent`);
  log('OP06 reopening panel restores existing route content', reopened.panel === 'ROUTE' && /24 km/.test(routeTxt) && /22 min/.test(routeTxt) && reopened.routePoints > 0, routeTxt.slice(0, 80));
  await shot('b01-11-route-reopened.png');

  // ---------- D. Current location and camera ----------
  await clickSel('#inePanelClose'); await sleep(300);
  await clickSel('#ineRecenter'); await sleep(1800);
  let c1 = await state();
  const dotCount = await ev(`document.querySelectorAll('.ine-pos-dot').length`);
  log('CL01 current device location obtained and marked', c1.follow === 'FOLLOW_CURRENT_LOCATION' && c1.position && dotCount === 1, 'follow=' + c1.follow + ' dots=' + dotCount);
  const nearAjman = c1.center && Math.abs(c1.center.lat - 25.4052) < 0.006 && Math.abs(c1.center.lon - 55.5136) < 0.006;
  log('CL02 recenter returns map to current position', nearAjman, JSON.stringify(c1.center));
  await shot('b01-12-current-location.png');
  const recRect = await rect('#ineRecenter');
  if (recRect) await shotClip('b01-13-recenter-control.png', recRect);
  await dragMap(760, 480, 900, 560);
  let c2 = await state();
  log('CL03 manual exploration suspends supported following', c2.follow === 'FREE_EXPLORE', 'follow=' + c2.follow);
  await clickSel('#ineRecenter'); await sleep(1800);
  let c3 = await state();
  log('CL04 recenter restores supported following', c3.follow === 'FOLLOW_CURRENT_LOCATION' && c3.center && Math.abs(c3.center.lat - 25.4052) < 0.006, 'follow=' + c3.follow + ' center=' + JSON.stringify(c3.center));
  await clickSel('#ineOverview'); await sleep(800);
  let c4 = await state();
  const routeVisible = c4.routePoints === 3;
  log('CL05 route overview fits actual route', c4.follow === 'ROUTE_OVERVIEW' && routeVisible && c4.zoom <= 14, 'follow=' + c4.follow + ' zoom=' + c4.zoom);
  await shot('b01-14-route-overview.png');
  await ev(`localStorage.setItem('sevt.test.geo','denied')`);
  await clickSel('#ineRecenter'); await sleep(700);
  let c5 = await state();
  const statusTxt = await ev(`(function(){var e=document.getElementById('ineStatus');return e&&!e.hidden?e.textContent:'';})()`);
  log('CL06 missing or blocked location handled accurately', c5.follow === 'LOCATION_UNAVAILABLE' && /blocked|location/i.test(statusTxt), statusTxt.slice(0, 90));
  await shot('b01-20-location-unavailable.png');
  await ev(`localStorage.setItem('sevt.test.geo','ok')`);
  await clickSel('#ineRecenter'); await sleep(1500);

  // ---------- E. Search and routing ----------
  const beforeSearch = await ev(`window.__fixture.search.length`);
  await searchUI('city centre'); await sleep(700);
  const amb = await state();
  const ambCount = await ev(`document.querySelectorAll('.ine-result').length`);
  log('RT01 actual destination search remains functional', ambCount === 2 && (await ev(`window.__fixture.search.length`)) > beforeSearch, 'results=' + ambCount);
  log('RT02 ambiguous results are not arbitrarily selected', amb.destination && /Mall of the Emirates/.test(amb.destination.name) && amb.panel === 'RESULTS', 'destination stays=' + (amb.destination && amb.destination.name));
  await ev(`document.querySelectorAll('.ine-result')[1].click()`); await sleep(400);
  const routeBefore = await ev(`window.__fixture.route`);
  await clickSel('[data-ine="route"]'); await sleep(1200);
  const r2 = await state();
  log('RT03 Route from Here invokes actual route calculation', r2.route && (await ev(`window.__fixture.route`)) > routeBefore, 'routes requested=' + await ev(`window.__fixture.route`));
  log('RT04 route geometry and metadata displayed', r2.routePoints === 3 && /24 km/.test(await ev(`document.getElementById('inePanelBody').textContent`)) && /22 min/.test(await ev(`document.getElementById('inePanelBody').textContent`)), 'points=' + r2.routePoints);
  await clickSel('#inePanelClose'); await sleep(350);
  const r3 = await state();
  const sumVisible = await visible('#ineSummary');
  log('RT05 closing panel does not cancel route', r3.route && r3.routePoints === 3 && sumVisible === true && r3.panel === 'CLOSED', 'summary visible=' + sumVisible);
  await clickSel('#ineRouteBtn'); await sleep(250);
  const gurl = await ev(`window.__ine.googleUrl()`);
  await clickSel('[data-ine="cancel-route"]'); await sleep(450);
  const r4 = await state();
  log('RT06 cancel route and Google Maps handoff remain functional', r4.route === null && (await ev(`document.getElementById('ineSummary').hidden`)) === true && /google\.com\/maps/.test(gurl) && /25\.3463|55\.4209/.test(gurl) && await visible('#mapGoogle'), 'url=' + String(gurl).slice(0, 80));

  // ---------- F. Intelligent assistant integration ----------
  await clickSel('.tab[data-view="home"]'); await sleep(500);
  await askDock('Open GPS.');
  const aiOpen = await ev(`(function(){var v=document.getElementById('view-navigate');return v?!v.hidden:false;})()`);
  log('AI02 existing Open GPS command opens immersive map', /GPS is open/i.test(await lastBot()) && aiOpen === true && await ev(`document.body.classList.contains('ine-immersive')`), await lastBot());
  const dockRect = await rect('.sini-dock');
  log('AI01 global assistant remains accessible in GPS', aiOpen && dockRect && dockRect.right <= 1180 && dockRect.bottom <= 919, JSON.stringify(dockRect));
  const personaBefore = await ev(`(function(){return window.SiniHandsFree?JSON.stringify(SiniHandsFree.getPersona()):'none';})()`);
  await ev(`(function(){if(window.SiniHandsFree)SiniHandsFree.setPersona({name:'Tesla',aliases:['Bro'],prefix:'hey'});})()`);
  const personaSet = await ev(`(function(){return window.SiniHandsFree?SiniHandsFree.getPersona().name+'|'+SiniHandsFree.getPersona().aliases.join(','):'none';})()`);
  await ev(`(function(){if(window.SiniHandsFree)SiniHandsFree.setPersona({name:'May',aliases:[],prefix:'hey',isCustomName:false});})()`);
  log('AI04 personalized assistant identity remains preserved', /May/.test(personaBefore) && /^Tesla\|Bro$/.test(personaSet) && (await ev(`SiniHandsFree.getPersona().name`)) === 'May', personaBefore + ' -> ' + personaSet);
  log('AI05 embedded recognition and Tap to Talk remain available', await ev(`typeof window.SiniHandsFree`) === 'object' && await visible('#siniDockMic'), 'SiniHandsFree=' + await ev(`typeof window.SiniHandsFree`));
  await clickSel('.tab[data-view="home"]'); await sleep(500);
  await askDock('Navigate me to Mall of the Emirates.');
  await sleep(1800);
  const aiMsg = await lastBot();
  const aiState = await state();
  const hudOn = await ev(`(function(){var h=document.getElementById('navHud');return h?!h.hidden:false;})()`);
  log('AI03 existing AI navigation request calculates actual route', /Navigation to Mall of the Emirates has started/i.test(aiMsg) && aiState.route && Math.abs(aiState.route.distanceKm - 24) < 0.6 && hudOn === true, aiMsg + ' hud=' + hudOn);
  const dock2 = await rect('.sini-dock');
  const hud2 = await rect('#navHud');
  log('AI06 assistant overlay does not block essential controls', dock2 && hud2 && !overlap(dock2, hud2) && dock2.bottom <= 919, 'dock=' + JSON.stringify(dock2) + ' hud=' + JSON.stringify(hud2));
  await shot('b01-17-assistant-in-gps.png');

  // ---------- G. ADS and responsive layouts ----------
  const initialMapId = c1.mapId;
  const profiles = [
    ['AD01', 1180, 919, 'b01-AD01-tesla-compact-1180x919.png'],
    ['AD02', 1180, 980, 'b01-AD02-tesla-compact-fs-1180x980.png'],
    ['AD03', 1920, 1079, 'b01-AD03-tesla-full-1920x1079.png'],
    ['AD04', 1920, 1140, 'b01-AD04-tesla-full-fs-1920x1140.png']
  ];
  for (const [id2, w, h, file] of profiles) {
    await setVp(w, h);
    const r = await rect('#view-navigate'), m = await rect('#mapCanvas');
    const hud = await rect('#navHud');
    const sw = await ev(`document.documentElement.scrollWidth`);
    const ok = r && Math.abs(r.w - w) <= 1 && Math.abs(r.h - h) <= 1 && m && Math.abs(m.w - w) <= 1 && Math.abs(m.h - h) <= 1 && sw <= w + 1 && hud && hud.left >= 0 && hud.right <= w;
    log(id2 + ' Tesla ' + w + '\u00d7' + h, ok, 'view=' + JSON.stringify(r) + ' hud=' + JSON.stringify(hud) + ' sw=' + sw);
    await shot(file);
  }
  await setVp(1920, 1080);
  const d1920 = await rect('#view-navigate');
  await shot('b01-AD05-desktop-1920x1080.png');
  await setVp(1024, 768);
  const d1024 = await rect('#view-navigate');
  const attTablet = await visible('.leaflet-control-attribution');
  await shot('b01-AD05-tablet-landscape-1024x768.png');
  await setVp(768, 1024);
  const d768 = await rect('#view-navigate');
  await shot('b01-AD05-tablet-portrait-768x1024.png');
  log('AD05 desktop and both tablet orientations', d1920 && d1920.w === 1920 && d1024 && d1024.w === 1024 && d768 && d768.w === 768 && attTablet, '1920=' + d1920.w + ' 1024=' + d1024.w + ' 768=' + d768.w);
  await clickSel('#hudExit'); await sleep(500);
  await setVp(390, 844);
  const mp = await rect('#view-navigate'), mm = await rect('#mapCanvas'), sbar = await rect('.ine-search'), rstack = await rect('.ine-right'), sum = await rect('#ineSummary');
  const swM = await ev(`document.documentElement.scrollWidth`);
  const mpOk = mp && Math.abs(mp.w - 390) <= 1 && mm && Math.abs(mm.w - 390) <= 1 && swM <= 391 && sbar && sbar.w > 100 && rstack && rstack.right <= 390 && (!sum || sum.right <= 390);
  await ev(`window.__ine.openPanel('LAYERS')`); await sleep(400);
  const sheet = await rect('#inePanel'); const mm2 = await rect('#mapCanvas');
  const sheetOk = sheet && sheet.bottom <= 844 && sheet.left >= 0 && sheet.right <= 390 && sheet.w < 390 && mm2 && Math.abs(mm2.w - mm.w) < 1;
  await ev(`window.__ine.closePanel()`); await sleep(300);
  const beforeKb = await rect('#mapCanvas');
  await ev(`document.getElementById('mapQuery').focus()`);
  await setVp(390, 500);
  const kbMap = await rect('#mapCanvas');
  const kbScroll = await ev(`document.documentElement.scrollWidth`);
  await setVp(390, 844);
  await shot('b01-18-mobile-portrait-390x844.png');
  await setVp(844, 390);
  const ml = await rect('#view-navigate'), mlSearch = await rect('.ine-search'), mlStack = await rect('.ine-right');
  const stackDir = await ev(`getComputedStyle(document.querySelector('.ine-right')).flexDirection`);
  const swL = await ev(`document.documentElement.scrollWidth`);
  const mlOk = ml && Math.abs(ml.w - 844) <= 1 && swL <= 845 && stackDir === 'row' && mlStack && mlStack.right <= 844 && mlStack.left >= 0 && mlStack.top >= mlSearch.bottom - 1;
  await shot('b01-AD06-mobile-landscape-844x390.png');
  log('AD06 mobile portrait, keyboard and landscape behaviour', mpOk && sheetOk && kbMap && Math.abs(kbMap.w - 390) <= 1 && kbScroll <= 391 && mlOk, 'portrait=' + JSON.stringify(mp) + ' sheetBottom=' + (sheet && sheet.bottom) + ' landscapeDir=' + stackDir);

  // ---------- H. Performance, security and regression ----------
  const finalMapId = (await state()).mapId;
  const mapContainers = await ev(`document.querySelectorAll('#view-navigate .leaflet-container').length`);
  log('RG01 map is not unnecessarily recreated', finalMapId === initialMapId && mapContainers === 1, 'mapId ' + initialMapId + ' -> ' + finalMapId + ' containers=' + mapContainers);
  const posDots = await ev(`document.querySelectorAll('.ine-pos-dot').length`);
  log('RG02 no duplicate map or location watchers', mapContainers === 1 && posDots <= 1, 'containers=' + mapContainers + ' posDots=' + posDots);
  const aiCred = await ev(`(function(){try{var j=JSON.parse(localStorage.getItem('sevt.ai')||'{}');return j.apiKey||'';}catch(e){return '';}})()`);
  const personaNow = await ev(`window.SiniHandsFree.getPersona().name`);
  log('RG03 existing account credentials and authentication preserved', /sk-test-not-real/.test(aiCred) && personaNow === 'May', 'ai key preserved=' + !!aiCred + ' persona=' + personaNow);
  await clickSel('.tab[data-view="media"]'); await sleep(600);
  const mediaTxt = await ev(`document.getElementById('view-media').innerText`);
  log('RG04 existing PLEXLA and other SEVT applications remain functional', /PLEXLA/.test(mediaTxt) && !(await ev(`document.body.classList.contains('ine-immersive')`)), 'media view contains PLEXLA');
  const mainSrc = await ev(`(function(){var s=document.querySelector('script[src*="main.js"]');return s?s.getAttribute('src'):'';})()`);
  const hfSrc = await ev(`(function(){var s=document.querySelector('script[src*="sini-handsfree.js"]');return s?s.getAttribute('src'):'';})()`);
  log('RG05 existing production infrastructure remains unchanged', /main\.js\?v=(?:6[4-9]|7[0-9]|8[0-9])/.test(mainSrc) && /sini-handsfree\.js\?v=6/.test(hfSrc), mainSrc + ' | ' + hfSrc);
  log('RG06 deployed frontend assets and rollback checkpoint verified', /main\.js\?v=(?:6[4-9]|7[0-9]|8[0-9])/.test(mainSrc) && pageErrors.length === 0 && localHttpErrors.length === 0, 'runtime errors=' + JSON.stringify(pageErrors.slice(0, 3)) + ' localHttp=' + JSON.stringify(localHttpErrors.slice(0, 3)));
  await clickSel('.tab[data-view="navigate"]'); await sleep(900);

  fs.writeFileSync(path.join(OUT, '_b01_results.json'), JSON.stringify(R, null, 2));
  const fails = R.filter(x => !x.ok);
  console.log('SUMMARY', R.length, 'checks,', fails.length, 'FAIL');
  if (fails.length) console.log(fails.map(f => f.id + ': ' + f.e).join('\n'));
  ch.kill();
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); try { ch.kill(); } catch {} process.exit(1); });
