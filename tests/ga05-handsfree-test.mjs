import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899';
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe',PORT=9420,D=path.join(process.cwd(),'.vghf');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${D}`,'--window-size=1280,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(m.result&&m.result.exceptionDetails)return {__err:m.result.exceptionDetails.text};const r=m.result&&m.result.result;return r?r.value:undefined;};
const nav=async(u,w=1600)=>{await send('Page.navigate',{url:u});await sleep(w);};

const SBKEY='sb-hambdrilihbarknynxic-auth-token';
const SESSION=JSON.stringify({access_token:'fake',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+86400,expires_in:86400,token_type:'bearer',user:{id:'u1',email:'owner@example.com',user_metadata:{username:'Sinistero'}}});

const INIT=`
(function(){
  var real=window.fetch.bind(window);
  window.__tones=[];window.__recs=[];window.__starts=0;
  function FakeAC(){this.state='running';this.currentTime=0;this.destination={};}
  FakeAC.prototype.resume=function(){return Promise.resolve();};
  FakeAC.prototype.createOscillator=function(){var o={type:'sine',frequency:{value:0},connect:function(){},stop:function(){}};o.frequency.setValueAtTime=function(v){o.frequency.value=v;};o.start=function(){window.__tones.push(o.frequency.value);};return o;};
  FakeAC.prototype.createGain=function(){return {gain:{setValueAtTime:function(){},exponentialRampToValueAtTime:function(){}},connect:function(){}};};
  window.AudioContext=FakeAC;
  try{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:function(){
    if(/denied|deny/.test(localStorage.getItem('sevt.test.mic')||''))return Promise.reject(new Error('NotAllowedError'));
    return Promise.resolve({getTracks:function(){return [{stop:function(){}}];}});
  }}});}catch(e){}
  function FakeSR(){this.processLocally=false;this.started=0;window.__recs.push(this);}
  FakeSR.available=function(){return Promise.resolve(localStorage.getItem('sevt.test.sr')==='unavailable'?'unavailable':'available');};
  FakeSR.prototype.start=function(){this.started++;window.__starts++;window.__startStack=(new Error()).stack;var s=this;setTimeout(function(){if(!s._stopped&&s.onstart)s.onstart();},5);};
  FakeSR.prototype.stop=function(){this._stopped=true;var s=this;setTimeout(function(){if(s.onend)s.onend();},5);};
  FakeSR.prototype.abort=function(){this._stopped=true;var s=this;setTimeout(function(){if(s.onend)s.onend();},5);};
  try{Object.defineProperty(window,'SpeechRecognition',{configurable:true,writable:true,value:FakeSR});}catch(e){window.SpeechRecognition=FakeSR;}
  try{Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,writable:true,value:FakeSR});}catch(e){}
  window.__lastRec=function(){return window.__recs[window.__recs.length-1];};
  window.__emit=function(text,isFinal){
    var r=window.__lastRec();if(!r||!r.onresult)return false;
    var res=[{transcript:text}];res.isFinal=!!isFinal;
    var results=[res];results.item=undefined;
    r.onresult({resultIndex:0,results:results});
    return true;
  };
  function json(o,status){return Promise.resolve({ok:(status||200)<400,status:status||200,json:function(){return Promise.resolve(o);},text:function(){return Promise.resolve(JSON.stringify(o));}});}
  window.fetch=function(url,opts){
    url=String(url||'');
    if(url.indexOf('nominatim.openstreetmap.org/search')!==-1){
      var u=new URL(url);var q=String(u.searchParams.get('q')||'').toLowerCase();
      var one=function(n,la,lo){return {lat:String(la),lon:String(lo),display_name:n+', United Arab Emirates'};};
      if(q.indexOf('city centre')!==-1)return json([one('Ajman City Centre',25.3995,55.5070),one('Sharjah City Centre',25.3463,55.4209)]);
      if(q.indexOf('mall of the emirates')!==-1)return json([one('Mall of the Emirates',25.1181,55.2003)]);
      return json([one(u.searchParams.get('q')||'Place',25.3,55.4)]);
    }
    if(url.indexOf('nominatim.openstreetmap.org/reverse')!==-1)return json({address:{city:'Ajman'}});
    if(url.indexOf('api.open-meteo.com')!==-1){
      var d=Number(localStorage.getItem('sevt.test.weatherDelay')||0);
      var body={current_weather:{temperature:26,weathercode:2,windspeed:12},daily:{time:['2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07','2026-12-08','2026-12-09'],temperature_2m_max:[29,31,30,32,33,31,30],temperature_2m_min:[21,23,22,23,24,23,22],precipitation_probability_max:[10,0,5,0,0,10,5]}};
      if(d)return new Promise(function(res){setTimeout(function(){res({ok:true,status:200,json:function(){return Promise.resolve(body);}});},d);});
      return json(body);
    }
    if(url.indexOf('router.project-osrm.org')!==-1)return json({routes:[{distance:24000,duration:1320,geometry:{coordinates:[[55.2,25.1],[55.3,25.2],[55.4,25.3]]},legs:[{steps:[]}]}]});
    if(url.indexOf('127.0.0.1:9505/plex/hubs/search')!==-1){
      var qu=new URL(url).searchParams.get('query')||'';
      var items=[];
      if(/ghost/i.test(qu))items=[{ratingKey:'200',type:'movie',title:'Ghost',year:2026,Media:[{Part:[{key:'/p/200'}]}]},{ratingKey:'201',type:'movie',title:'Ghost',year:1992,Media:[{Part:[{key:'/p/201'}]}]},{ratingKey:'300',type:'track',title:'Ghost',grandparentTitle:'Justin Bieber',Media:[{Part:[{key:'/p/300'}]}]}];
      return json({MediaContainer:{Hub:[{Metadata:items}]}});
    }
    return real(url,opts);
  };
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){if(localStorage.getItem('sevt.test.mic')==='denied')return Promise.resolve({state:'denied'});return Promise.resolve({state:(localStorage.getItem('sevt.test.geo')==='denied')?'denied':'granted'});}}});}catch(e){}
  try{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition:function(ok,err){var m=localStorage.getItem('sevt.test.geo')||'ok';if(m==='denied')return setTimeout(function(){err&&err({code:1});},5);setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:25}});},10);},
    watchPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4052,longitude:55.5136,accuracy:20,heading:0}});},10);return 1;},
    clearWatch:function(){}
  }});}catch(e){}
})();`;

const tones=()=>ev(`window.__tones.slice()`);
const clearTones=()=>ev(`window.__tones=[]`);
const emit=(t,f)=>ev(`window.__emit(${JSON.stringify(t)},${f===false?false:true})`);
const recs=()=>ev(`window.__recs.length`);
const state=()=>ev(`window.SiniHandsFree?window.SiniHandsFree.status():null`);
const dockAsk=async t=>{await ev(`(function(){var i=document.querySelector('#siniDockInput');if(i){i.value=${JSON.stringify(t)};document.querySelector('#siniDockSend').click();}})()`);await sleep(1200);};
const openDock=async()=>{await ev(`document.querySelector('#siniDockBtn').click()`);await sleep(200);};
const openAiSettings=async()=>{await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(350);await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(500);};
function seq(a,e){return a.length===e.length&&a.every((v,i)=>v===e[i]);}

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();
 ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await nav(SITE+'/index.html',1400);
 await ev(`localStorage.setItem(${JSON.stringify(SBKEY)},${JSON.stringify(SESSION)});localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture');localStorage.setItem('sevt.media.endpoint','http://127.0.0.1:9505');localStorage.removeItem('sevt.siniHands');localStorage.removeItem('sevt.test.sr');localStorage.removeItem('sevt.test.weatherDelay')`);
 await nav(SITE+'/index.html',1800);

 // Settings UI + capability
 await openAiSettings();
 const panel=await ev(`!!document.querySelector('#hfOn')`);
 const cap=await ev(`((document.querySelector('#hfDiag')||{}).textContent||'')+' '+((document.querySelector('#hfStatus')||{}).textContent||'')`);
 const opts=await ev(`(function(){var s=document.querySelector('#hfTimeout');return s?[].map.call(s.options,function(o){return o.textContent;}):[];})()`);
 log('WK settings panel present',panel===true,'hands-free section='+panel);
 log('capability reported',/API yes|model available/i.test(cap),cap);
 log('timeout options exact',JSON.stringify(opts)===JSON.stringify(['5 seconds','10 seconds','15 seconds','20 seconds','25 seconds','30 seconds','1 minute','2 minutes']),JSON.stringify(opts));
 log('default timeout 15',await ev(`document.querySelector('#hfTimeout').value`)==='15','value='+await ev(`document.querySelector('#hfTimeout').value`));

 // Enable
 await ev(`document.querySelector('#hfOn').click()`);await sleep(1200);
 console.log('ENBL',JSON.stringify(await state()));
 const p1=await ev(`JSON.parse(localStorage.getItem('sevt.siniHands')||'{}')`);
 log('WK01 enable persists',p1.enabled===true,JSON.stringify(p1));
 log('WK02 local detector initializes',(await recs())>0,'recognizers='+await recs());
 const st1=await state();
 log('status ready for wake phrase',st1&&/Ready for/i.test(st1.label),st1&&st1.label);

 // Wake activation
 await clearTones();
 await emit('hey may',true);await sleep(350);
 let t=await tones();
 log('WK03 wake recognized with ascending chime',seq(t,[440,554,698]),JSON.stringify(t));
 let s2=await state();
 log('active listening state',s2&&s2.conv===true&&/Listening/i.test(s2.label),s2&&s2.label);

 // Follow-up command without wake
 await clearTones();
 await emit('open gps',true);await sleep(900);
 const gps=await ev(`(function(){var v=document.getElementById('view-navigate');return v?!(v.hidden):false;})()`);
 t=await tones();
 log('CV01/CV02 follow-up command executes',gps===true,'gps='+gps);
 log('AU02 no duplicate activation chime',t.indexOf(440)===-1,JSON.stringify(t));
 s2=await state();
 log('follow-up listening prepared',s2&&/follow-up/i.test(s2.label),s2&&s2.label);

 // Weather follow-up
 await emit('what is the weather today',true);await sleep(1400);
 const weatherTxt=await ev(`(function(){var l=document.querySelector('#siniDockLog');return l?l.innerText:'';})()`);
 log('CV09 weather follow-up',/Ajman/.test(weatherTxt)&&/26/.test(weatherTxt),weatherTxt.slice(-80));

 // Stop conversation before duplicate/unrelated checks
 await ev(`window.SiniHandsFree.stopConversation('test')`);await sleep(500);

 // Duplicate wake
 await sleep(300);
 await clearTones();
 await emit('hey may',true);await sleep(60);await emit('hey may',true);await sleep(300);
 t=await tones();
 log('WK06 duplicate wake prevented',t.filter(f=>f===440).length===1,JSON.stringify(t));
 await ev(`window.SiniHandsFree.stopConversation('test')`);await sleep(500);
 await clearTones();
 await emit('hey what is up',true);await sleep(300);
 t=await tones();
 log('WK05 unrelated words do not activate',t.length===0,JSON.stringify(t));

 // Timeout 5s via settings UI, timer after follow-up
 await nav(SITE+'/index.html',1500);
 await openAiSettings();
 await ev(`(function(){var s=document.querySelector('#hfTimeout');s.value='5';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await sleep(500);
 log('TM01 timeout 5 seconds persists',(await ev(`JSON.parse(localStorage.getItem('sevt.siniHands')||'{}').timeout`))===5,'timeout='+await ev(`JSON.parse(localStorage.getItem('sevt.siniHands')||'{}').timeout`));
 await ev(`document.querySelector('#siniDockBtn').click()`);await sleep(200);
 await emit('hey may',true);await sleep(250);
 await emit('what is the weather in Dubai',true);await sleep(900);
 const before=await tones();
 await sleep(5600);
 const after=await tones();
 log('TM12 timeout returns to standby',after.length>before.length&&/Ready for/i.test((await state()).label),(await state()).label);
 const deactCount=after.filter((f,i)=>f===698&&after[i+1]===554&&after[i+2]===440).length;
 log('AU04 exactly one descending at timeout',deactCount===1,'descending='+deactCount);

 // Timer paused during processing (6s fetch vs 5s timeout)
 await ev(`localStorage.setItem('sevt.test.weatherDelay','6000')`);
 await emit('hey may',true);await sleep(250);
 await emit('what is the weather today',true);
 await sleep(5500);
 let mid=await tones();
 let midState=await state();
 log('TM11 no timeout during processing',midState&&midState.conv===true,midState&&midState.label);
 await sleep(2500);
 const afterProc=await state();
 log('processing completes then follow-up',afterProc&&/follow-up/i.test(afterProc.label),afterProc&&afterProc.label);
 await ev(`localStorage.removeItem('sevt.test.weatherDelay')`);

 // Clarification continuity (media)
 await emit('hey may',true);await sleep(250);
 await emit('play ghost',true);await sleep(1400);
 let dock=await ev(`document.querySelector('#siniDockLog').innerText`);
 log('CV04 movie/song clarification',/movie in PLEXLA/i.test(dock)&&/song/i.test(dock),dock.split('\n').pop());
 await emit('the movie',true);await sleep(1300);
 dock=await ev(`document.querySelector('#siniDockLog').innerText`);
 log('CV05 year clarification without wake repeat',/Which year/i.test(dock),dock.split('\n').pop());
 await emit('cancel',true);await sleep(500);
 log('CV08 cancel pending action',/Canceled/i.test(await ev(`document.querySelector('#siniDockLog').innerText`)),'canceled');

 // Explicit stop
 await emit('hey may',true);await sleep(250);
 await clearTones();
 await emit('stop listening',true);await sleep(600);
 t=await tones();
 log('CV11/AU05 stop listening returns to standby',seq(t,[698,554,440])&&/Ready for/i.test((await state()).label),JSON.stringify(t));

 // Tap coordination
 await sleep(300);
 const beforeRecs=await recs();
 await ev(`document.querySelector('.tab[data-view="assistant"]').click()`);await sleep(400);
 await ev(`document.querySelector('#micBtn').click()`);await sleep(300);
 const suspend=await state();
 log('GL08 tap claims microphone',suspend&&/Paused/i.test(suspend.label),suspend&&suspend.label);
 await ev(`document.querySelector('#micBtn').click()`);await sleep(1600);
 const resumed=await state();
 log('mic released back to standby',resumed&&(/Ready for|follow-up/i.test(resumed.label)),resumed&&resumed.label);

 // Wake-word test does not execute commands
 await openAiSettings();
 await ev(`document.querySelector('#hfTest').click()`);await sleep(600);
 await emit('hey may open gps',true);await sleep(500);
 const testLabel=await ev(`(document.querySelector('#hfStatus')||{}).textContent||''`);
 const testView=await ev(`(function(){var v=document.getElementById('view-navigate');return v?!(v.hidden):false;})()`);
 log('WK11 test does not execute commands',/Recognized/i.test(testLabel)&&testView===false,'label='+testLabel+' gps='+testView);

 // Continuous preference persists
 await ev(`document.querySelector('#hfContOff').click()`);await sleep(400);
 log('CV02/RG02 continuous toggle persists',(await ev(`JSON.parse(localStorage.getItem('sevt.siniHands')||'{}').continuous`))===false,'continuous='+await ev(`JSON.parse(localStorage.getItem('sevt.siniHands')||'{}').continuous`));
 await ev(`document.querySelector('#hfContOn').click()`);await sleep(300);

 // Disable releases
 await nav(SITE+'/index.html',1500);await openAiSettings();
 await ev(`document.querySelector('#hfStop').click()`);await sleep(600);
 log('WK12 disable releases resources',(await ev(`JSON.parse(localStorage.getItem('sevt.siniHands')||'{}').enabled`))===false&&/Wake word off/i.test((await state()).label),(await state()).label);

 // Microphone permission denied
 await ev(`localStorage.setItem('sevt.test.mic','denied');localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:true,continuous:true,timeout:15}))`);
 await nav(SITE+'/index.html',1500);
 await sleep(800);
 const denied=await state();
 const deniedRecs=await ev(`window.__recs.length`);
 log('GL12 permission denial handled without capture',denied&&/Microphone permission|problem|failed/i.test(denied.label)&&deniedRecs===0,'state='+(denied&&denied.label)+' recs='+deniedRecs);
 await ev(`localStorage.removeItem('sevt.test.mic')`);

 // Unsupported capability
 await ev(`localStorage.setItem('sevt.test.sr','unavailable')`);
 await nav(SITE+'/index.html',1500);await openAiSettings();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(900);
 const unsup=await ev(`(function(){return {en:JSON.parse(localStorage.getItem('sevt.siniHands')||'{}').enabled,cap:((document.querySelector('#hfDiag')||{}).textContent||'')+' '+((document.querySelector('#hfStatus')||{}).textContent||'')};})()`);
 log('WK09 unsupported reported accurately',unsup.en===false&&/unavailable|model/i.test(unsup.cap),JSON.stringify(unsup));
 await ev(`localStorage.removeItem('sevt.test.sr')`);

 // PLEXLA wake availability
 await nav(SITE+'/index.html',1500);
 await ev(`localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:true,continuous:true,timeout:15}));localStorage.setItem('plexla.connector.dev','http://127.0.0.1:9505');localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}))`);
 const fakeHls='window.Hls=function(){this.h={};};window.Hls.isSupported=function(){return true;};window.Hls.Events={MANIFEST_PARSED:"mp",ERROR:"err"};window.Hls.ErrorTypes={NETWORK_ERROR:"n",MEDIA_ERROR:"m",OTHER_ERROR:"o"};window.Hls.prototype.loadSource=function(){var s=this;setTimeout(function(){if(s.h.mp)s.h.mp();},40);};window.Hls.prototype.attachMedia=function(){};window.Hls.prototype.on=function(e,c){this.h[e]=c;};window.Hls.prototype.destroy=function(){};window.Hls.prototype.startLoad=function(){};window.Hls.prototype.recoverMediaError=function(){};';
 await send('Fetch.enable',{patterns:[{urlPattern:'*hls.min.js*',requestStage:'Request'}]});
 ws.addEventListener('message',function(e){const m=JSON.parse(e.data);if(m.method==='Fetch.requestPaused'){const u=m.params.request.url;if(u.indexOf('hls.min.js')!==-1)send('Fetch.fulfillRequest',{requestId:m.params.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/javascript'}],body:Buffer.from(fakeHls).toString('base64')}).catch(function(){});else send('Fetch.continueRequest',{requestId:m.params.requestId}).catch(function(){});}});
 await nav(SITE+'/apps/plexla.html?v=35',2600);
 const plexBar=await ev(`!!document.querySelector('#siniPlexBar')||!!document.querySelector('#siniPlexBtn')`);
 log('GL05 hands-free inside PLEXLA available',plexBar===true,'bar='+plexBar);
 const plexName=await ev(`(function(){var b=document.querySelector('#siniPlexBtn');var s=b?b.querySelector('span:last-child'):null;return s?s.textContent:'';})()`);
 log('MAY-PLEXLA default name shown in PLEXLA',plexName==='May','name='+plexName);
 await clearTones();
 await emit('hey may',true);await sleep(400);
 t=await tones();
 const plexState=await ev(`(document.querySelector('#siniPlexState')||{}).textContent||''`);
 log('GL05 PLEXLA wake activation',seq(t,[440,554,698])&&/Listening/i.test(plexState),'state='+plexState+' tones='+JSON.stringify(t));

 // Sign-out shutdown stops microphone
 await nav(SITE+'/index.html',1500);
 await ev(`localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:true,continuous:true,timeout:15}))`);
 await nav(SITE+'/index.html',1600);
 await sleep(500);
 await ev(`window.SiniHandsFree.shutdown('Signed out.')`);await sleep(300);
 const shut=await state();
 const stopped=await ev(`(function(){var r=window.__recs[window.__recs.length-1];return r?!!r._stopped:false;})()`);
 log('RG06 sign-out stops capture',shut&&!/Ready for|Listening/i.test(shut.label)&&stopped===true,'state='+(shut&&shut.label)+' stopped='+stopped);

 ch.kill();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{ch.kill()}catch{}process.exit(1)});
