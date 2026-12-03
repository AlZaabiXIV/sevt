import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe',PORT=9412,D=path.join(process.cwd(),'.vgev41');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${D}`,'--window-size=1400,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return m.result&&m.result.result?m.result.result.value:undefined;};
const nav=async(u,w)=>{await send('Page.navigate',{url:u});await sleep(w);};
async function shot(n){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data){fs.writeFileSync(path.join(process.cwd(),'DONE','screenshots',n+'.png'),Buffer.from(m.result.data,'base64'));console.log('shot',n);}}

const SBKEY='sb-hambdrilihbarknynxic-auth-token';
const SESSION=JSON.stringify({access_token:'fake',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+86400,expires_in:86400,token_type:'bearer',user:{id:'u1',email:'owner@example.com',user_metadata:{username:'Sinistero'}}});
const INIT=`
(function(){
  var real=window.fetch.bind(window);
  function json(o,status){return Promise.resolve({ok:(status||200)<400,status:status||200,json:function(){return Promise.resolve(o);},text:function(){return Promise.resolve(JSON.stringify(o));}});}
  function norm(q){return String(q||'').toLowerCase();}
  window.fetch=function(url,opts){
    url=String(url||'');
    if(url.indexOf('nominatim.openstreetmap.org/search')!==-1){
      var u=new URL(url);var q=norm(u.searchParams.get('q'));
      var one=function(name,lat,lon){return {lat:String(lat),lon:String(lon),display_name:name+', United Arab Emirates'};};
      if(q.indexOf('city centre')!==-1){
        if(q.indexOf('ajman')!==-1)return json([one('Ajman City Centre',25.3995,55.5070)]);
        if(q.indexOf('sharjah')!==-1)return json([one('Sharjah City Centre',25.3463,55.4209)]);
        return json([one('Ajman City Centre',25.3995,55.5070),one('Sharjah City Centre',25.3463,55.4209)]);
      }
      if(q.indexOf('mall of the emirates')!==-1)return json([one('Mall of the Emirates',25.1181,55.2003)]);
      if(q.indexOf('dubai mall')!==-1)return json([one('Dubai Mall',25.1972,55.2744)]);
      if(q==='dubai')return json([one('Dubai',25.2048,55.2708)]);
      return json([one(u.searchParams.get('q')||'Place',25.3,55.4)]);
    }
    if(url.indexOf('nominatim.openstreetmap.org/reverse')!==-1)return json({address:{city:'Ajman'}});
    if(url.indexOf('api.open-meteo.com')!==-1){
      if(localStorage.getItem('sevt.test.weather')==='fail')return json({error:true},500);
      var d0=new Date(),t=[];
      for(var i=0;i<7;i++){var d=new Date(d0.getTime()+i*86400000);t.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));}
      return json({current_weather:{temperature:26,weathercode:2,windspeed:12},daily:{time:t,temperature_2m_max:[29,31,30,32,33,31,30],temperature_2m_min:[21,23,22,23,24,23,22],precipitation_probability_max:[10,0,5,0,0,10,5]}});
    }
    if(url.indexOf('router.project-osrm.org')!==-1){
      if(localStorage.getItem('sevt.test.route')==='fail')return json({routes:[]});
      return json({routes:[{distance:24000,duration:1320,geometry:{coordinates:[[55.2,25.1],[55.3,25.2],[55.4,25.3]]},legs:[{steps:[]}]}]});
    }
    return real(url,opts);
  };
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){return Promise.resolve({state:(localStorage.getItem('sevt.test.geo')==='denied')?'denied':'granted'});}}});}catch(e){}
  try{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition:function(ok,err){
      var m=localStorage.getItem('sevt.test.geo')||'ok';
      if(m==='denied')return setTimeout(function(){err&&err({code:1,message:'denied'});},5);
      if(m==='timeout')return setTimeout(function(){err&&err({code:3,message:'timeout'});},5);
      setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:25}});},10);
    },
    watchPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:20,heading:0}});},10);return 1;},
    clearWatch:function(){}
  }});}catch(e){}
})();`;

const dock=async()=>{await ev(`document.querySelector('#siniDockBtn').click()`);await sleep(250);};
const ask=async t=>{await ev(`(function(){var i=document.querySelector('#siniDockInput');i.value=${JSON.stringify(t)};document.querySelector('#siniDockSend').click();})()`);await sleep(1500);};

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 const vp=(w,h,m)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!m});
 await vp(1180,919,false);
 await nav(SITE+'/index.html',1500);
 await ev(`localStorage.setItem(${JSON.stringify(SBKEY)},${JSON.stringify(SESSION)});localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture');localStorage.setItem('sevt.tempUnit','C');localStorage.removeItem('sevt.test.weather');localStorage.removeItem('sevt.test.route');localStorage.removeItem('sevt.test.geo')`);
 await nav(SITE+'/index.html',1800);
 await dock();

 await ask("What's the weather today?");
 await shot('ga04r1-weather-local-1180x919');

 await ask("What's the weather in Dubai?");
 await shot('ga04r1-weather-dubai-1180x919');

 await ask("Find Mall of the Emirates.");
 await sleep(900);
 await shot('ga04r1-gps-destination-1180x919');

 await ask("Navigate me to city centre.");
 await shot('ga04r1-destination-clarification-1180x919');
 await ask("Ajman");
 await sleep(2000);
 await shot('ga04r1-route-displayed-1180x919');

 await ask("How far is my destination?");
 await shot('ga04r1-route-completion-1180x919');

 await ev(`localStorage.setItem('sevt.test.route','fail')`);
 await ask("Navigate me to Dubai Mall.");
 await sleep(1500);
 await shot('ga04r1-route-failure-1180x919');
 await ev(`localStorage.removeItem('sevt.test.route')`);

 await nav(SITE+'/index.html',1500);
 await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(350);
 await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(450);
 await ev(`(function(){var p=document.getElementById('siniVolume');var c=p&&p.closest('.panel');if(c)c.scrollIntoView({block:'start'});})()`);await sleep(300);
 await shot('ga04r1-audio-settings-1180x919');

 await vp(390,844,true);
 await nav(SITE+'/index.html',1500);
 await dock();
 await ask("What's the weather today?");
 await shot('ga04r1-weather-mobile-390x844');

 ch.kill();
})().catch(e=>{console.error(e);try{ch.kill()}catch{}process.exit(1)});
