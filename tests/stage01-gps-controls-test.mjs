// Stage 01 — unified GPS controls, route-data synchronization, dynamic assistant
// identity and generic AI terminology. Chrome headless; fixtures for search/route.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'http://127.0.0.1:8899';
const OUT = path.resolve('DONE/screenshots');
const R = [];
const log = (id, ok, e) => { R.push({ id, ok: !!ok, e: String(e == null ? '' : e) }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${id} :: ${e}`); };
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9434;
const D = path.join(process.cwd(), '.vs01');
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${D}`, '--window-size=1280,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async x => {
  const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
  if (m.result && m.result.exceptionDetails) return 'EX:' + (m.result.exceptionDetails.exception && m.result.exceptionDetails.exception.description || m.result.exceptionDetails.text);
  const r = m.result && m.result.result; return r ? r.value : undefined;
};
const rect = async sel => { const s = await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;var r=e.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height,top:r.top,left:r.left,right:r.right,bottom:r.bottom});})()`); try { return JSON.parse(s); } catch (e) { return null; } };
const visible = async sel => ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;var r=e.getBoundingClientRect();var c=getComputedStyle(e);return c.display!=='none'&&c.visibility!=='hidden'&&r.width>2&&r.height>2;})()`);
const overlap = (a, b) => !!(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
const shot = async name => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name), Buffer.from(s.result.data, 'base64')); };
const setVp = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(700); };
const state = async () => { const s = await ev(`window.__ine?JSON.stringify(window.__ine.getState()):'null'`); try { return JSON.parse(s); } catch (e) { return null; } };
const askDock = async t => {
  await ev(`(function(){var b=document.getElementById('siniDockBtn');var p=document.getElementById('siniPanel');if(b&&p&&p.hidden)b.click();})()`);
  await sleep(200);
  await ev(`(function(){var i=document.getElementById('siniDockInput');i.value=${JSON.stringify(t)};document.getElementById('siniDockSend').click();})()`);
  await sleep(2200);
};
const lastBot = async () => ev(`(function(){var l=document.querySelector('#siniDockLog');if(!l)return '';var b=l.querySelectorAll('.msg.bot');return b.length?b[b.length-1].textContent:'';})()`);
const CONTROL_IDS = ['ineBack', 'mapQuery', 'ineRecenter', 'ineRouteBtn', 'ineLayers', 'ineZoomIn', 'ineZoomOut', 'ineFullscreen', 'ineOverview', 'ineSummary', 'navHud', 'hudMute', 'hudExit'];
const allControls = async (mobile) => {
  const ids = CONTROL_IDS.slice();
  ids.push(mobile ? 'ineGoogleMobile' : 'mapGoogle');
  const out = {};
  for (const i of ids) out[i] = await visible('#' + i);
  out.dock = await visible('.sini-dock');
  return out;
};
const controlsOk = c => Object.keys(c).every(k => c[k] === true);
const openAIsettings = async () => {
  await ev(`document.querySelector('.tab[data-view="settings"]').click()`); await sleep(350);
  await ev(`document.querySelector('[data-stab="ai"]').click()`); await sleep(500);
};
const saveName = async name => {
  await openAIsettings();
  await ev(`(function(){var i=document.getElementById('hfName');i.value=${JSON.stringify(name)};var a=document.getElementById('hfAliases');if(a)a.value='';var p=document.getElementById('hfPrefix');if(p)p.value='hey';document.getElementById('hfSavePersona').click();})()`);
  await sleep(700);
};
const resetName = async () => {
  await openAIsettings();
  await ev(`document.getElementById('hfRestore').click()`); await sleep(600);
};

const INIT = `(function(){
  var real=window.fetch.bind(window);
  window.__fixture={geo:0,route:0,search:[]};
  function json(o){return Promise.resolve({ok:true,status:200,json:function(){return Promise.resolve(o);},text:function(){return JSON.stringify(o);}});}
  window.fetch=function(url,opts){
    url=String(url||'');
    if(url.indexOf('nominatim.openstreetmap.org/search')!==-1){var u=new URL(url);var q=String(u.searchParams.get('q')||'').toLowerCase();window.__fixture.search.push(q);return json([{lat:'25.1181',lon:'55.2003',display_name:'Mall of the Emirates, United Arab Emirates'}]);}
    if(url.indexOf('nominatim.openstreetmap.org/reverse')!==-1)return json({address:{city:'Ajman'}});
    if(url.indexOf('router.project-osrm.org')!==-1){window.__fixture.route++;return json({routes:[{distance:24000,duration:1320,geometry:{coordinates:[[55.5136,25.4052],[55.35,25.25],[55.2003,25.1181]]},legs:[{steps:[
      {maneuver:{type:'depart',modifier:'straight',location:[55.5136,25.4052]},name:'E11',distance:5000},
      {maneuver:{type:'turn',modifier:'right',location:[55.35,25.25]},name:'Exit 2',distance:12000}
    ]}]}]});}
    return real(url,opts);
  };
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){return Promise.resolve({state:'granted'});}}});}catch(e){}
  try{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition:function(ok){window.__fixture.geo++;setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:25}});},10);},
    watchPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:20,heading:0}});},10);return 1;},
    clearWatch:function(){}
  }});}catch(e){}
})();`;

(async () => {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch {} await sleep(300); }
  const l = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(l.find(x => x.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }; });
  const pageErrors = [];
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') pageErrors.push(m.params.exceptionDetails.text); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
  await setVp(1180, 919);
  await send('Page.navigate', { url: SITE + '/index.html?cb=' + Date.now() }); await sleep(2000);

  // ---------- Manual route preview + manual active navigation ----------
  await ev(`document.querySelector('.tab[data-view="navigate"]').click()`); await sleep(900);
  await ev(`window.__ine.search('mall of the emirates')`); await sleep(600);
  await ev(`document.querySelector('.ine-result').click()`); await sleep(400);
  await ev(`document.querySelector('[data-ine="route"]').click()`); await sleep(1000);
  const preview = await state();
  const previewCtrls = {};
  for (const pid of ['ineBack','mapQuery','mapGoogle','ineRecenter','ineLayers','ineZoomIn','ineZoomOut','ineFullscreen','ineOverview','dock']) previewCtrls[pid] = pid === 'dock' ? await visible('.sini-dock') : await visible('#' + pid);
  log('S01-01 Manual route preview keeps full controls', preview && preview.route && preview.panel === 'ROUTE' && controlsOk(previewCtrls), JSON.stringify(preview && preview.route) + ' ctrls=' + JSON.stringify(previewCtrls));
  await ev(`document.getElementById('mapStart').click()`); await sleep(900);
  const manual = await state();
  const manualCtrls = await allControls(false);
  const manualMapId = manual && manual.mapId;
  log('S01-02 Manual active navigation exposes all controls', manual && manual.navActive === true && controlsOk(manualCtrls), JSON.stringify(manualCtrls));
  log('S01-03 Manual HUD uses authoritative route totals', /24\.0 km/.test(await ev(`document.getElementById('hudRemain').textContent`)) && /22 min/.test(await ev(`document.getElementById('hudRemain').textContent`)) && Math.abs(manual.route.distanceKm - 24) < 0.1 && Math.abs(manual.route.durationMin - 22) < 1, await ev(`document.getElementById('hudRemain').textContent`));
  const hRect = await rect('#navHud'), sRect = await rect('.ine-search'), rRect = await rect('.ine-right'), sumRect = await rect('#ineSummary'), dRect = await rect('.sini-dock');
  log('S01-04 Active HUD does not overlap controls at 1180x919', !overlap(hRect, sRect) && !overlap(hRect, rRect) && !overlap(hRect, sumRect) && !overlap(hRect, dRect), JSON.stringify({ h: hRect, s: sRect, r: rRect, sum: sumRect, d: dRect }));
  await shot('s01-manual-active-1180x919.png');

  // Stop from the banner, then verify preview controls remain
  await ev(`document.getElementById('hudExit').click()`); await sleep(400);
  const stopped = await state();
  const afterStop = {};
  for (const pid of ['ineBack','mapQuery','mapGoogle','ineRecenter','ineRouteBtn','ineLayers','ineZoomIn','ineZoomOut','ineFullscreen','ineOverview','ineSummary','dock']) afterStop[pid] = pid === 'dock' ? await visible('.sini-dock') : await visible('#' + pid);
  log('S01-05 Banner Stop Navigation cleans up and keeps controls', stopped && stopped.navActive === false && controlsOk(afterStop) && await visible('#mapStart') && !(await visible('#navHud')), 'navActive=' + (stopped && stopped.navActive) + ' ctrls=' + JSON.stringify(afterStop));

  // Start again and test Back without terminating navigation
  await ev(`document.getElementById('mapStart').click()`); await sleep(700);
  await ev(`document.getElementById('ineBack').click()`); await sleep(600);
  const homeState = await ev(`(function(){var v=document.getElementById('view-home');return v?!v.hidden:false;})()`);
  const stillNav = await state();
  log('S01-06 Back leaves navigation running', homeState === true && stillNav.navActive === true, 'home=' + homeState + ' navActive=' + stillNav.navActive);
  await ev(`document.querySelector('.tab[data-view="navigate"]').click()`); await sleep(900);
  log('S01-07 Returning to GPS restores complete active navigation interface', (await state()).navActive === true && controlsOk(await allControls(false)) && await visible('#navHud'), 'controls restored');

  // Stop from the route panel
  await ev(`document.getElementById('ineRouteBtn').click()`); await sleep(300);
  const stopBtn = await ev(`!!document.querySelector('[data-ine="stop"]')`);
  await ev(`document.querySelector('[data-ine="stop"]').click()`); await sleep(400);
  const panelStop = await state();
  log('S01-08 Route panel Stop Navigation works', stopBtn === true && panelStop.navActive === false && await visible('#mapStart'), 'stopBtn=' + stopBtn);

  // ---------- AI-initiated navigation ----------
  await ev(`document.querySelector('.tab[data-view="home"]').click()`); await sleep(400);
  await askDock('Navigate me to Mall of the Emirates.');
  const aiMsg = await lastBot();
  const ai = await state();
  const aiCtrls = await allControls(false);
  log('S01-09 AI navigation starts through the same controller', ai && ai.navActive === true && ai.mapId === manualMapId && ai.route && Math.abs(ai.route.distanceKm - 24) < 0.1, 'mapId=' + (ai && ai.mapId) + ' manualMapId=' + manualMapId);
  log('S01-10 AI active navigation exposes all controls', controlsOk(aiCtrls), JSON.stringify(aiCtrls));
  const aiHud = await ev(`document.getElementById('hudRemain').textContent`);
  log('S01-11 AI message and HUD share route totals', /24/.test(aiMsg) && /22 minutes/.test(aiMsg) && /24\.0 km/.test(aiHud) && /22 min/.test(aiHud), 'msg=' + aiMsg + ' hud=' + aiHud);
  log('S01-12 AI response bubble and indicator remain visible', await visible('#siniPanel') && await visible('.sini-dock') && /Mall of the Emirates/.test(await ev(`document.getElementById('siniDockLog').innerText`)), 'dock panel visible');
  await shot('s01-ai-active-1180x919.png');

  // Distance command distinguishes remaining and total
  await askDock('How far is my destination?');
  const distMsg = await lastBot();
  log('S01-13 AI distance distinguishes remaining and total', /remaining/i.test(distMsg) && /total route/i.test(distMsg) && /24/.test(distMsg), distMsg);

  // Controls remain functional during AI navigation
  await ev(`window.__ine.openPanel('LAYERS')`); await sleep(250);
  await ev(`document.querySelector('.ine-layer[data-layer="satellite"]').click()`); await sleep(350);
  const layerState = await state();
  await ev(`document.querySelector('.ine-layer[data-layer="standard"]').click()`); await sleep(300);
  await ev(`window.__ine.closePanel()`); await sleep(250);
  log('S01-14 Map layers work during navigation', layerState.navActive === true && layerState.layer === 'satellite', 'layer=' + layerState.layer);
  const z0 = (await state()).zoom;
  await ev(`document.getElementById('ineZoomIn').click()`); await sleep(450);
  const z1 = (await state()).zoom;
  await ev(`document.getElementById('ineZoomOut').click()`); await sleep(450);
  const z2 = (await state()).zoom;
  log('S01-15 Zoom works during navigation', z1 > z0 && z2 < z1, z0 + ' -> ' + z1 + ' -> ' + z2);
  await ev(`document.getElementById('ineRecenter').click()`); await sleep(1200);
  const recState = await state();
  log('S01-16 Recenter works during navigation', recState.follow === 'FOLLOW_CURRENT_LOCATION' && recState.navActive === true, 'follow=' + recState.follow);
  await ev(`document.getElementById('ineOverview').click()`); await sleep(700);
  const ovState = await state();
  log('S01-17 Route overview works during navigation', ovState.follow === 'ROUTE_OVERVIEW' && ovState.navActive === true, 'follow=' + ovState.follow);
  await ev(`window.__ine.search('mall of the emirates')`); await sleep(600);
  const searchState = await state();
  await ev(`window.__ine.closePanel()`); await sleep(250);
  log('S01-18 Destination search remains available during navigation', searchState.navActive === true && searchState.panel === 'RESULTS' && searchState.results > 0, 'panel=' + searchState.panel);
  await ev(`document.getElementById('hudMute').click()`); await sleep(200);
  const muted = await ev(`document.getElementById('hudMute').textContent`);
  await ev(`document.getElementById('hudMute').click()`); await sleep(200);
  log('S01-19 Navigation audio control works during navigation', /\uD83D\uDD07/.test(muted), 'button=' + muted);

  // Fullscreen control (browser policy permitting)
  const fsRect = await rect('#ineFullscreen');
  if (fsRect) {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: fsRect.x + fsRect.w / 2, y: fsRect.y + fsRect.h / 2, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: fsRect.x + fsRect.w / 2, y: fsRect.y + fsRect.h / 2, button: 'left', clickCount: 1 });
    await sleep(800);
  }
  const fsOn = await ev(`!!(document.fullscreenElement||document.webkitFullscreenElement)`);
  const fsToast = await ev(`(function(){var t=document.getElementById('toast');return t&&t.classList.contains('show')?t.textContent:'';})()`);
  log('S01-20 Fullscreen control is present and attempts the browser API', !!fsRect && (fsOn === true || /full ?screen/i.test(fsToast)), 'fullscreen=' + fsOn + ' toast=' + fsToast);
  if (fsOn) { await ev(`window.__ine.fullscreen()`); await sleep(500); }
  await sleep(2800);

  // ---------- Required display profiles with AI navigation active ----------
  const profiles = [
    ['S01-T1', 1920, 1140, 's01-ai-nav-1920x1140.png', false],
    ['S01-T2', 1180, 980, 's01-ai-nav-1180x980.png', false],
    ['S01-T3', 1920, 1079, 's01-ai-nav-1920x1079.png', false],
    ['S01-T4', 1180, 919, 's01-ai-nav-1180x919.png', false],
    ['S01-T5', 1024, 768, 's01-ai-nav-1024x768.png', false],
    ['S01-T6', 768, 1024, 's01-ai-nav-768x1024.png', false],
    ['S01-T7', 390, 844, 's01-ai-nav-390x844.png', true],
    ['S01-T8', 844, 390, 's01-ai-nav-844x390.png', false]
  ];
  for (const [id2, w, vpHeight, file, mob] of profiles) {
    await setVp(w, vpHeight);
    const st = await state();
    const ctrls = await allControls(mob);
    const hudR = await rect('#navHud'), q = await rect('.ine-search'), r = await rect('.ine-right'), sm = await rect('#ineSummary'), dk = await rect('.sini-dock');
    const sw = await ev(`document.documentElement.scrollWidth`);
    const vh = await ev(`innerHeight`);
    const inside = hudR && hudR.left >= 0 && hudR.right <= w && hudR.top >= 0 && hudR.bottom <= vpHeight;
    const ok = st.navActive === true && controlsOk(ctrls) && inside && sw <= w + 1 && !overlap(hudR, q) && !overlap(hudR, r) && !overlap(hudR, sm) && !overlap(hudR, dk);
    log(id2 + ' ' + w + '\u00d7' + vpHeight + ' active AI navigation', ok, 'ctrls=' + JSON.stringify(ctrls) + ' hud=' + JSON.stringify(hudR) + ' sw=' + sw);
    await shot(file);
  }

  // ---------- Generic AI terminology ----------
  await setVp(1180, 919);
  await saveName('Jarvis');
  const settingsText = await ev(`document.getElementById('settingsContent').innerText`);
  const dockJ = await ev(`document.getElementById('siniDockName').textContent`);
  log('S01-21 Generic AI headings replace Sini-specific feature names', /AI Audio Feedback/.test(settingsText) && /AI Hands-Free Assistant/.test(settingsText) && /Assistant Personalization/.test(settingsText) && !/SINI Audio Feedback|SINI Hands-Free/i.test(settingsText), 'headings checked');
  log('S01-22 Generic headings remain generic when identity is custom', dockJ === 'Jarvis' && /AI Audio Feedback/.test(settingsText) && /AI Hands-Free Assistant/.test(settingsText) && !/Jarvis Audio Feedback|Jarvis Hands-Free/.test(settingsText), 'dock=' + dockJ);
  await shot('s01-ai-terminology.png');
  await ev(`(function(){var hs=[].slice.call(document.querySelectorAll('#settingsContent h2'));var x=hs.filter(function(h){return h.textContent==='AI Audio Feedback';})[0];if(x)x.scrollIntoView({block:'start'});})()`); await sleep(350);
  await shot('s01-terminology-audio.png');
  await ev(`(function(){var hs=[].slice.call(document.querySelectorAll('#settingsContent h2'));var x=hs.filter(function(h){return h.textContent==='AI Hands-Free Assistant';})[0];if(x)x.scrollIntoView({block:'start'});})()`); await sleep(350);
  await shot('s01-terminology-handsfree.png');

  // Long and Arabic names in the indicator
  await saveName('Alexandria-Cassandra-Montgomery');
  await setVp(390, 844);
  const longRect = await rect('.sini-dock');
  const longText = await ev(`document.getElementById('siniDockName').textContent`);
  log('S01-23 Long custom name stays ADS-compliant', longRect && longRect.right <= 390 && longRect.left >= 0 && /Alexandria/.test(longText), JSON.stringify(longRect) + ' text=' + longText);
  await shot('s01-long-name-390x844.png');
  await saveName('\u0646\u0648\u0631');
  const arText = await ev(`document.getElementById('siniDockName').textContent`);
  const arRect = await rect('.sini-dock');
  log('S01-24 Arabic custom name renders correctly', arText === '\u0646\u0648\u0631' && arRect && arRect.right <= 390, 'name=' + arText + ' rect=' + JSON.stringify(arRect));
  await shot('s01-arabic-name-390x844.png');
  await resetName();
  log('S01-25 Reset returns to May and keeps generic headings', (await ev(`document.getElementById('siniDockName').textContent`)) === 'May' && /AI Audio Feedback/.test(await ev(`document.getElementById('settingsContent').innerText`)), 'reset');

  log('S01-26 No runtime exceptions during the run', pageErrors.length === 0, JSON.stringify(pageErrors.slice(0, 3)));
  fs.writeFileSync(path.join(OUT, '_s01_results.json'), JSON.stringify(R, null, 2));
  const fails = R.filter(x => !x.ok);
  console.log('SUMMARY', R.length, 'checks,', fails.length, 'FAIL');
  if (fails.length) console.log(fails.map(f => f.id + ': ' + f.e).join('\n'));
  ch.kill(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); try { ch.kill(); } catch {} process.exit(1); });
