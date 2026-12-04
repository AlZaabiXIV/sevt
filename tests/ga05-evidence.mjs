import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe',PORT=9421,D=path.join(process.cwd(),'.vgev5');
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
  window.__tones=[];window.__recs=[];
  function FakeAC(){this.state='running';this.currentTime=0;this.destination={};}
  FakeAC.prototype.resume=function(){return Promise.resolve();};
  FakeAC.prototype.createOscillator=function(){var o={frequency:{value:0},connect:function(){},stop:function(){}};o.frequency.setValueAtTime=function(v){o.frequency.value=v;};o.start=function(){window.__tones.push(o.frequency.value);};return o;};
  FakeAC.prototype.createGain=function(){return {gain:{setValueAtTime:function(){},exponentialRampToValueAtTime:function(){}},connect:function(){}};};
  window.AudioContext=FakeAC;
  try{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:function(){
    if(localStorage.getItem('sevt.test.mic')==='deny')return Promise.reject(new Error('NotAllowedError'));
    return Promise.resolve({getTracks:function(){return [{stop:function(){}}];}});
  }}});}catch(e){}
  function FakeSR(){this.processLocally=false;window.__recs.push(this);}
  FakeSR.available=function(){return Promise.resolve(localStorage.getItem('sevt.test.sr')==='unavailable'?'unavailable':'available');};
  FakeSR.prototype.start=function(){var s=this;setTimeout(function(){if(!s._stopped&&s.onstart)s.onstart();},5);};
  FakeSR.prototype.stop=function(){this._stopped=true;var s=this;setTimeout(function(){if(s.onend)s.onend();},5);};
  FakeSR.prototype.abort=FakeSR.prototype.stop;
  try{Object.defineProperty(window,'SpeechRecognition',{configurable:true,writable:true,value:FakeSR});}catch(e){window.SpeechRecognition=FakeSR;}
  try{Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,writable:true,value:FakeSR});}catch(e){}
  window.__emit=function(text,final){var r=window.__recs[window.__recs.length-1];if(!r||!r.onresult)return false;var res=[{transcript:text}];res.isFinal=final!==false;r.onresult({resultIndex:0,results:[res]});return true;};
  function json(o){return Promise.resolve({ok:true,status:200,json:function(){return Promise.resolve(o);}});}
  window.fetch=function(url,opts){
    url=String(url||'');
    if(url.indexOf('nominatim.openstreetmap.org/search')!==-1){var u=new URL(url);return json([{lat:'25.3',lon:'55.4',display_name:(u.searchParams.get('q')||'Place')+', United Arab Emirates'}]);}
    if(url.indexOf('nominatim.openstreetmap.org/reverse')!==-1)return json({address:{city:'Ajman'}});
    if(url.indexOf('api.open-meteo.com')!==-1){
      var d=Number(localStorage.getItem('sevt.test.weatherDelay')||0);
      var body={current_weather:{temperature:26,weathercode:2,windspeed:12},daily:{time:['2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07','2026-12-08','2026-12-09'],temperature_2m_max:[29,31,30,32,33,31,30],temperature_2m_min:[21,23,22,23,24,23,22],precipitation_probability_max:[10,0,5,0,0,10,5]}};
      if(d)return new Promise(function(res){setTimeout(function(){res({ok:true,status:200,json:function(){return Promise.resolve(body);}});},d);});
      return json(body);
    }
    if(url.indexOf('router.project-osrm.org')!==-1)return json({routes:[{distance:24000,duration:1320,geometry:{coordinates:[[55.2,25.1],[55.3,25.2]]},legs:[{steps:[]}]}]});
    return real(url,opts);
  };
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){return Promise.resolve({state:'granted'});}}});}catch(e){}
  try{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:25}});},10);},watchPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:20,heading:0}});},10);return 1;},clearWatch:function(){}});}catch(e){}
})();`;

const openAi=async()=>{await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(350);await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(500);};
const dock=async()=>{await ev(`document.querySelector('#siniDockBtn').click()`);await sleep(200);};
const emit=(t,f)=>ev(`window.__emit(${JSON.stringify(t)},${f===false?false:true})`);

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 const vp=(w,h,m)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!m});
 await vp(1180,919,false);
 await nav(SITE+'/index.html',1400);
 await ev(`localStorage.setItem(${JSON.stringify(SBKEY)},${JSON.stringify(SESSION)});localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture');localStorage.removeItem('sevt.siniHands');localStorage.removeItem('sevt.test.sr');localStorage.removeItem('sevt.test.weatherDelay')`);
 await nav(SITE+'/index.html',1800);

 await openAi();
 await ev(`(function(){var p=document.querySelector('#hfOn');if(p)p.scrollIntoView({block:'center'});})()`);await sleep(300);
 await shot('ga05-handsfree-settings-1180x919');

 await ev(`document.querySelector('#hfOn').click()`);await sleep(1200);
 await ev(`(function(){var p=document.querySelector('#hfOn');if(p)p.scrollIntoView({block:'center'});})()`);await sleep(300);
 await shot('ga05-wake-enabled-1180x919');

 await ev(`document.querySelector('.tab[data-view="home"]').click()`);await sleep(400);
 await dock();
 await shot('ga05-wake-standby-1180x919');

 await emit('hey sini',true);await sleep(400);
 await shot('ga05-listening-1180x919');

 await ev(`localStorage.setItem('sevt.test.weatherDelay','6000')`);
 await emit('what is the weather today',true);await sleep(900);
 await shot('ga05-processing-1180x919');
 await sleep(6200);
 await shot('ga05-followup-1180x919');
 await ev(`localStorage.removeItem('sevt.test.weatherDelay')`);

 await openAi();
 await ev(`(function(){var s=document.querySelector('#hfTimeout');s.value='5';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);await sleep(400);
 await shot('ga05-timeout-setting-1180x919');
 await ev(`document.querySelector('.tab[data-view="home"]').click()`);await sleep(300);
 await ev(`document.querySelector('#siniDockBtn').click()`);await sleep(200);
 await emit('hey sini',true);await sleep(200);
 await emit('open gps',true);await sleep(900);
 await sleep(5600);
 await shot('ga05-standby-return-1180x919');

 await ev(`localStorage.setItem('sevt.test.sr','unavailable');localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:false,continuous:true,timeout:15}))`);
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(900);
 await ev(`(function(){var p=document.querySelector('#hfOn');if(p)p.scrollIntoView({block:'center'});})()`);await sleep(250);
 await shot('ga05-unsupported-1180x919');
 await ev(`localStorage.removeItem('sevt.test.sr')`);

 // PLEXLA wake status
 await ev(`localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:true,continuous:true,timeout:15}));localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}))`);
 const fakeHls='window.Hls=function(){this.h={};};window.Hls.isSupported=function(){return true;};window.Hls.Events={MANIFEST_PARSED:"mp",ERROR:"err"};window.Hls.ErrorTypes={NETWORK_ERROR:"n",MEDIA_ERROR:"m",OTHER_ERROR:"o"};window.Hls.prototype.loadSource=function(){var s=this;setTimeout(function(){if(s.h.mp)s.h.mp();},40);};window.Hls.prototype.attachMedia=function(){};window.Hls.prototype.on=function(e,c){this.h[e]=c;};window.Hls.prototype.destroy=function(){};window.Hls.prototype.startLoad=function(){};window.Hls.prototype.recoverMediaError=function(){};';
 await send('Fetch.enable',{patterns:[{urlPattern:'*hls.min.js*',requestStage:'Request'}]});
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method==='Fetch.requestPaused'){const u=m.request?m.request.url:m.params.request.url;if(u.indexOf('hls.min.js')!==-1)send('Fetch.fulfillRequest',{requestId:m.params.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/javascript'}],body:Buffer.from(fakeHls).toString('base64')}).catch(()=>{});else send('Fetch.continueRequest',{requestId:m.params.requestId}).catch(()=>{});}});
 await nav(SITE+'/apps/plexla.html?v=34',2600);
 await ev(`document.querySelector('#siniPlexBtn').click()`);await sleep(300);
 await emit('hey sini',true);await sleep(400);
 await shot('ga05-plexla-listening-1180x919');

 await vp(390,844,true);
 await nav(SITE+'/index.html',1500);
 await ev(`localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:true,continuous:true,timeout:15}))`);
 await nav(SITE+'/index.html',1600);
 await dock();
 await shot('ga05-mobile-390x844');

 ch.kill();
})().catch(e=>{console.error(e);try{ch.kill()}catch{}process.exit(1)});
