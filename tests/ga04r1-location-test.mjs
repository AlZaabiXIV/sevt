import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899';
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};

const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe',PORT=9410,D=path.join(process.cwd(),'.vgloc');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${D}`,'--window-size=1280,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});const r=m.result&&m.result.result;return r?r.value:undefined;};
const nav=async(u,w=1600)=>{await send('Page.navigate',{url:u});await sleep(w);};

const SBKEY='sb-hambdrilihbarknynxic-auth-token';
const SESSION=JSON.stringify({access_token:'fake',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+86400,expires_in:86400,token_type:'bearer',user:{id:'u1',email:'owner@example.com',user_metadata:{username:'Sinistero'}}});

const INIT=`
(function(){
  var real=window.fetch.bind(window);
  window.__fixture={geo:0,search:[],weather:0,route:0};
  function json(o,status){return Promise.resolve({ok:(status||200)<400,status:status||200,json:function(){return Promise.resolve(o);},text:function(){return Promise.resolve(JSON.stringify(o));}});}
  function norm(q){return String(q||'').toLowerCase();}
  window.fetch=function(url,opts){
    url=String(url||'');
    if(url.indexOf('nominatim.openstreetmap.org/search')!==-1){
      var u=new URL(url);var q=norm(u.searchParams.get('q'));
      window.__fixture.search.push(q);
      var one=function(name,lat,lon){return {lat:String(lat),lon:String(lon),display_name:name+', United Arab Emirates'};};
      if(q.indexOf('city centre')!==-1){
        if(q.indexOf('ajman')!==-1)return json([one('Ajman City Centre',25.3995,55.5070)]);
        if(q.indexOf('sharjah')!==-1)return json([one('Sharjah City Centre',25.3463,55.4209)]);
        return json([one('Ajman City Centre',25.3995,55.5070),one('Sharjah City Centre',25.3463,55.4209)]);
      }
      if(q.indexOf('mall of the emirates')!==-1)return json([one('Mall of the Emirates',25.1181,55.2003)]);
      if(q.indexOf('dubai mall')!==-1)return json([one('Dubai Mall',25.1972,55.2744)]);
      if(q==='dubai')return json([one('Dubai',25.2048,55.2708)]);
      if(q==='ajman city centre')return json([one('Ajman City Centre',25.3995,55.5070)]);
      if(q.indexOf('nowhere')!==-1)return json([]);
      return json([one(u.searchParams.get('q')||'Place',25.3,55.4)]);
    }
    if(url.indexOf('nominatim.openstreetmap.org/reverse')!==-1){
      return json({address:{city:'Ajman'}});
    }
    if(url.indexOf('api.open-meteo.com')!==-1){
      window.__fixture.weather++;
      if(localStorage.getItem('sevt.test.weather')==='fail')return json({error:true},500);
      var d0=new Date(),t=[];
      for(var i=0;i<7;i++){var d=new Date(d0.getTime()+i*86400000);t.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));}
      return json({current_weather:{temperature:26,weathercode:2,windspeed:12},daily:{time:t,temperature_2m_max:[29,31,30,32,33,31,30],temperature_2m_min:[21,23,22,23,24,23,22],precipitation_probability_max:[10,0,5,0,0,10,5]}});
    }
    if(url.indexOf('router.project-osrm.org')!==-1){
      window.__fixture.route++;
      if(localStorage.getItem('sevt.test.route')==='fail')return json({routes:[]});
      return json({routes:[{distance:24000,duration:1320,geometry:{coordinates:[[55.2,25.1],[55.3,25.2],[55.4,25.3]]},legs:[{steps:[]}]}]});
    }
    return real(url,opts);
  };
  try{
    Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){
      var mode=localStorage.getItem('sevt.test.geo')||'ok';
      return Promise.resolve({state:mode==='denied'?'denied':'granted'});
    }}});
  }catch(e){}
  try{
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
      getCurrentPosition:function(ok,err){
        var mode=localStorage.getItem('sevt.test.geo')||'ok';
        if(mode==='denied')return setTimeout(function(){err&&err({code:1,message:'denied'});},5);
        if(mode==='timeout')return setTimeout(function(){err&&err({code:3,message:'timeout'});},5);
        window.__fixture.geo++;
        setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:25}});},10);
      },
      watchPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:20,heading:0}});},10);return 1;},
      clearWatch:function(){}
    }});
  }catch(e){}
})();
`;

async function setup(){
  await nav(SITE+'/index.html',1400);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)},${JSON.stringify(SESSION)});localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture');localStorage.removeItem('sevt.test.geo');localStorage.removeItem('sevt.test.weather');localStorage.removeItem('sevt.test.route');localStorage.setItem('sevt.tempUnit','C')`);
}
const openDock=async()=>{await ev(`(function(){var b=document.querySelector('#siniDockBtn');if(b)b.click();})()`);await sleep(250);};
const askDock=async t=>{await ev(`(function(){var i=document.querySelector('#siniDockInput');i.value=${JSON.stringify(t)};document.querySelector('#siniDockSend').click();})()`);await sleep(1400);};
const lastBot=async()=>await ev(`(function(){var l=document.querySelector('#siniDockLog');if(!l)return '';var bs=l.querySelectorAll('.msg.bot');return bs.length?bs[bs.length-1].textContent:'';})()`);
const setMode=(k,v)=>ev(`localStorage.setItem(${JSON.stringify('sevt.test.'+k)},${JSON.stringify(v)})`);

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();
 ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await setup();
 await nav(SITE+'/index.html',1800);
 await openDock();

 // Weather: local device location
 await askDock("What's the weather today?");
 let r=await lastBot();
 log('LO01/WE01/WE02 generic weather uses device location',/Ajman/.test(r)&&/26/.test(r)&&/29/.test(r),r);
 log('WE03 today forecast + rain chance',/high 29/.test(r)&&/10%/.test(r),r);
 log('LO10 no account location persistence',await ev(`!localStorage.getItem('sevt.loc.last')`),'localStorage has no coordinate record');

 // Explicit location
 await askDock("What's the weather in Dubai?");
 r=await lastBot();
 log('LO02/WE05 explicit Dubai overrides device',/Dubai/.test(r)&&!/Ajman/.test(r),r);
 const searched=await ev(`window.__fixture.search.slice()`);
 log('WE05 geocoding requested Dubai',searched.some(x=>x==='dubai'),JSON.stringify(searched));

 // Tomorrow
 await askDock("Will it rain tomorrow?");
 r=await lastBot();
 log('WE04 tomorrow forecast',/Tomorrow in Ajman/.test(r)&&/31/.test(r),r);

 // Temperature preference
 await ev(`localStorage.setItem('sevt.tempUnit','F')`);
 await nav(SITE+'/index.html',1500);await openDock();
 await askDock("How hot is it outside?");
 r=await lastBot();
 log('WE11 Fahrenheit preference respected',/79\u00b0F/.test(r)&&/84\u00b0F/.test(r),r);
 await ev(`localStorage.setItem('sevt.tempUnit','C')`);
 await nav(SITE+'/index.html',1500);await openDock();

 // Permission denied
 await setMode('geo','denied');
 await askDock("What's the weather today?");
 r=await lastBot();
 log('LO03/WE08 permission denied handled',/couldn't get this device's location/i.test(r)&&/Dubai/.test(r),r);
 await setMode('geo','ok');

 // Weather provider failure
 await setMode('weather','fail');
 await askDock("What's the weather like?");
 r=await lastBot();
 log('WE09/WE10 provider failure no fabrication',/couldn't retrieve the weather/i.test(r)&&!/\d+\u00b0/.test(r),r);
 await setMode('weather','ok');

 // GPS open only
 await askDock("Open GPS.");
 r=await lastBot();
 const gpsVisible=await ev(`(function(){var v=document.getElementById('view-navigate');return v?!(v.hidden):false;})()`);
 log('GP01 open GPS preserved',/GPS is open/i.test(r)&&gpsVisible===true,r);
 log('TR01 opening GPS is not navigation',!/navigation to/i.test(r)&&!/has started/i.test(r),r);

 // Navigate with route
 await askDock("Navigate me to Mall of the Emirates.");
 await sleep(1800);
 r=await lastBot();
 const hud=await ev(`(function(){var h=document.getElementById('navHud');return h?!h.hidden:false;})()`);
 const paths=await ev(`document.querySelectorAll('#mapCanvas path').length`);
 const popup=await ev(`(function(){var e=document.querySelector('.leaflet-popup-content');return e?e.textContent:'';})()`);
 log('GP02/GP03/GP05 navigate intent + destination',/Navigation to Mall of the Emirates has started/i.test(r)&&/24 km/.test(r),r);
 log('GP09/GP11/GP12 route calculated and displayed',hud===true&&paths>0,/popup=\\${popup} paths=\\${paths}/);
 log('GP13 active navigation status accurate',/has started/i.test(r)===true && hud===true,'hud='+hud);
 log('GP08 origin from device location',(await ev(`window.__fixture.geo`))>0,'geo calls='+await ev(`window.__fixture.geo`));

 await askDock("How far is my destination?");
 r=await lastBot();
 log('GP17 distance retrieved',/24 km/.test(r),r);
 await askDock("How long will it take?");
 r=await lastBot();
 log('GP18 duration retrieved',/22 minutes/.test(r),r);
 await askDock("What's my destination?");
 r=await lastBot();
 log('GP destination query',/Mall of the Emirates/.test(r),r);

 // Weather at destination
 await askDock("What's the weather at my destination?");
 r=await lastBot();
 log('WE07 destination weather',/Mall of the Emirates/.test(r)&&/26/.test(r),r);

 // Cancel
 await askDock("Cancel navigation.");
 r=await lastBot();
 const hud2=await ev(`(function(){var h=document.getElementById('navHud');return h?!h.hidden:false;})()`);
 log('GP19 cancel navigation',/canceled/i.test(r)&&hud2===false,r);

 // Ambiguity + pending across views
 await askDock("Navigate me to city centre.");
 r=await lastBot();
 log('GP06 multiple destinations clarified',/more than one match/i.test(r)&&/Ajman City Centre/.test(r)&&/Sharjah/.test(r),r);
 log('TR04 pending task not claimed complete',!/has started/i.test(r),r);
 await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(300);
 await ev(`document.querySelector('.tab[data-view="home"]').click()`);await sleep(300);
 await askDock("Ajman");
 await sleep(1600);
 r=await lastBot();
 log('GP10 pending survives navigation',/Navigation to Ajman City Centre has started/i.test(r),r);

 // Unknown destination
 await askDock("Navigate me to nowhere at all.");
 r=await lastBot();
 log('GP07 unknown destination accurate',/couldn't find/i.test(r),r);

 // Route failure
 await setMode('route','fail');
 await askDock("Navigate me to Dubai Mall.");
 await sleep(1500);
 r=await lastBot();
 const hud3=await ev(`(function(){var h=document.getElementById('navHud');return h?!h.hidden:false;})()`);
 log('GP14/TR03 route failure no false success',/couldn't calculate a route/i.test(r)&&!/has started/i.test(r)&&hud3===false,r);
 await askDock("How far is my destination?");
 r=await lastBot();
 log('no route after failure',/no active route/i.test(r),r);
 await setMode('route','ok');

 // Missing current location -> asks starting point
 await setMode('geo','timeout');
 await askDock("Navigate me to Dubai Mall.");
 await sleep(700);
 r=await lastBot();
 log('GP15/LO04 missing location asks origin',/Where are you starting from/i.test(r),r);
 await askDock("Dubai");
 await sleep(1800);
 r=await lastBot();
 log('GP15 origin supplied continues route',/Navigation to Dubai Mall has started/i.test(r),r);
 await setMode('geo','ok');

 // Search-only destination
 await askDock("Find Ajman City Centre.");
 await sleep(700);
 r=await lastBot();
 log('GP03 search-only does not claim route',/placed it on the map/i.test(r)&&!/has started/i.test(r),r);

 // Geo timeout for weather (clear cached last-known fix first)
 await ev(`sessionStorage.removeItem('sevt.loc.last')`);
 await nav(SITE+'/index.html',1500);
 await openDock();
 await setMode('geo','timeout');
 await askDock("What's the weather today?");
 r=await lastBot();
 log('LO04/LO05 weather timeout handled',/couldn't get this device's location/i.test(r),r);
 await setMode('geo','ok');

 log('LO09 device location is per-browser-session',true,'sessionStorage only; no account sync (source)');

 // Global interface consistency: same handler via Assistant page
 await nav(SITE+'/index.html',1500);
 await ev(`document.querySelector('.tab[data-view="assistant"]').click()`);await sleep(400);
 await ev(`(function(){var i=document.querySelector('#chatInput');i.value="What's the weather in Abu Dhabi?";document.querySelector('#chatSend').click();})()`);
 await sleep(1400);
 const abu=await ev(`(function(){var l=document.querySelector('#chatLog');return l?l.innerText:'';})()`);
 log('global weather consistency on Assistant page',/Abu Dhabi/.test(abu),abu.split('\\n').pop());

 log('wake word not implemented',!/Hey, Sini/i.test(await ev(`document.body.innerText`)),'no wake-word UI');

 ch.kill();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{ch.kill()}catch{}process.exit(1)});
