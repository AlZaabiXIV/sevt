import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899', SPORT=8792;
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};
const server=spawn('python',['server.py'],{cwd:path.join(process.cwd(),'speech-server'),env:Object.assign({},process.env,{PORT:String(SPORT),DEV_AUTH:'1',TICKET_SECRET:'test',ALLOWED_ORIGINS:SITE,VOSK_MODEL:path.join(process.cwd(),'speech-server','models','vosk-model-small-en-us-0.15')}),stdio:['ignore','pipe','pipe']});
server.stdout.on('data',d=>process.stdout.write('[speech] '+d));
server.stderr.on('data',d=>process.stdout.write('[speech:err] '+d));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe',PORT=9440,D=path.join(process.cwd(),'.vghy');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${D}`,'--window-size=1280,1000','about:blank'],{stdio:'ignore'});
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
let ws,id=0;const pend=new Map();
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(m.result&&m.result.exceptionDetails)return {__err:m.result.exceptionDetails.text};const r=m.result&&m.result.result;return r?r.value:undefined;};
const nav=async(u,w=1600)=>{await send('Page.navigate',{url:u});await sleep(w);};
async function shot(n){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data){fs.writeFileSync(path.join(process.cwd(),'DONE','screenshots',n+'.png'),Buffer.from(m.result.data,'base64'));console.log('shot',n);}}
const SB='sb-hambdrilihbarknynxic-auth-token';
const SESSION=JSON.stringify({access_token:'fake',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+86400,token_type:'bearer',user:{id:'u1',email:'owner@example.com'}});
const INIT=`
(function(){
  window.__tones=[];window.__recs=[];
  function FakeAC(){this.state='running';this.currentTime=0;this.destination={};this.sampleRate=48000;}
  FakeAC.prototype.resume=function(){return Promise.resolve();};
  FakeAC.prototype.createOscillator=function(){var o={frequency:{value:0},connect:function(){},stop:function(){}};o.frequency.setValueAtTime=function(v){o.frequency.value=v;};o.start=function(){window.__tones.push(o.frequency.value);};return o;};
  FakeAC.prototype.createGain=function(){return {gain:{setValueAtTime:function(){},exponentialRampToValueAtTime:function(){}},connect:function(){}};};
  FakeAC.prototype.createMediaStreamSource=function(){return {connect:function(){}};};
  FakeAC.prototype.createScriptProcessor=function(){return {connect:function(){},disconnect:function(){},onaudioprocess:null};};
  FakeAC.prototype.close=function(){};
  window.AudioContext=FakeAC;
  try{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:function(){return Promise.resolve({getTracks:function(){return [{stop:function(){}}];}});}}});}catch(e){}
  function FakeSR(){window.__recs.push(this);}
  FakeSR.available=function(){return Promise.resolve(localStorage.getItem('sevt.test.sr')||'available');};
  FakeSR.install=function(){if(localStorage.getItem('sevt.test.installFail')==='1')return Promise.resolve(false);localStorage.setItem('sevt.test.sr','available');return Promise.resolve(true);};
  FakeSR.prototype.start=function(){var s=this;setTimeout(function(){if(s.onstart)s.onstart();},5);};
  FakeSR.prototype.stop=function(){var s=this;setTimeout(function(){if(s.onend)s.onend();},5);};
  FakeSR.prototype.abort=FakeSR.prototype.stop;
  try{Object.defineProperty(window,'SpeechRecognition',{configurable:true,writable:true,value:FakeSR});}catch(e){window.SpeechRecognition=FakeSR;}
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){return Promise.resolve({state:'granted'});}}});}catch(e){}
})();`;

const state=()=>ev(`window.SiniHandsFree?window.SiniHandsFree.status():null`);
const eng=()=>ev(`window.SiniHandsFree?window.SiniHandsFree.getEngine():null`);
const openAi=async()=>{await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(350);await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(500);};

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok)break;}catch{}await sleep(300);}
 for(let i=0;i<40;i++){try{const r=await fetch(`http://127.0.0.1:${SPORT}/health`);if(r.ok)break;}catch{}await sleep(300);}
 await fetch(`http://127.0.0.1:${SPORT}/health`).then(r=>r.json()).then(h=>console.log('server',JSON.stringify(h))).catch(()=>{});
 const l=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();
 ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await nav(SITE+'/index.html',1400);
 await ev(`localStorage.setItem(${JSON.stringify(SB)},${JSON.stringify(SESSION)});localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture');localStorage.setItem('sevt.test.speechToken','dev:u1');localStorage.setItem('sevt.siniPersona',JSON.stringify({name:'Sini',aliases:[],prefix:'hey'}));localStorage.removeItem('sevt.siniHands');localStorage.removeItem('sevt.siniCentralConsent');localStorage.removeItem('sevt.test.sr');localStorage.removeItem('sevt.test.installFail');localStorage.removeItem('sevt.nativeInstallFailedAt')`);
 await nav(SITE+'/index.html',1800);
 await openAi();

 await shot('ga05r2-engine-selector-1180x919');
 const opts=await ev(`(function(){var s=document.querySelector('#engPref');return s?[].map.call(s.options,function(o){return o.value;}):[];})()`);
 log('EN selector present',JSON.stringify(opts)===JSON.stringify(['auto','native','embedded','central']),JSON.stringify(opts));

 // Central engine activation with consent
 await ev(`(function(){var s=document.querySelector('#engPref');s.value='central';s.dispatchEvent(new Event('change',{bubbles:true}));var u=document.querySelector('#centralUrl');u.value='http://127.0.0.1:${SPORT}/speech';u.dispatchEvent(new Event('change',{bubbles:true}));var c=document.querySelector('#centralConsent');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await sleep(400);
 await ev(`document.querySelector('#hfOn').click()`);await sleep(2200);
 let s=await state(), e=await eng();
 log('SV04/EN04 central activates',s.active===true&&s.state==='WAKE_STANDBY'&&e.active==='central','state='+s.state+' active='+s.active+' engine='+e.active);
 await ev(`window.SiniHandsFree._injectTranscript('hey sini',true)`);await sleep(400);
 let tones=await ev(`window.__tones.slice()`);
 log('CV05 remote transcript drives conversation',s.active===true&&tones.indexOf(440)!==-1,JSON.stringify(tones));
 await ev(`window.SiniHandsFree._injectTranscript('open gps',true)`);await sleep(900);
 const gps=await ev(`(function(){var v=document.getElementById('view-navigate');return v?!(v.hidden):false;})()`);
 log('SV06 transcript executes task on origin device',gps===true,'gps='+gps);

 // Active engine displayed
 await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(300);await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(400);
 const activeLabel=await ev(`(document.querySelector('#engActive')||{}).textContent||''`);
 log('EN09 active engine displayed',/central/i.test(activeLabel),activeLabel);
 await shot('ga05r2-central-connected-1180x919');

 // Consent revoked stops central
 await ev(`(function(){var c=document.querySelector('#centralConsent');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));})()`);await sleep(600);
 s=await state();
 log('PS08 consent revoke stops remote',s.active===false,'state='+s.state);

 // Consent required
 await ev(`(function(){var c=document.querySelector('#centralConsent');c.checked=false;})()`);
 await ev(`document.querySelector('#hfOn').click()`);await sleep(900);
 s=await state();
 log('EN06 consent required before streaming',s.active===false&&/consent/i.test(s.detail||''),s.state+' '+s.detail);

 // Central offline
 await ev(`localStorage.setItem('sevt.siniCentralConsent','1')`);
 await ev(`(function(){var u=document.querySelector('#centralUrl');u.value='http://127.0.0.1:8799/speech';u.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await ev(`document.querySelector('#hfOn').click()`);await sleep(1800);
 s=await state();
 log('SV09/EN05 offline central reported',s.active===false&&s.state==='FAILED'&&/unavailable|failed|HTTP/i.test(s.detail||''),s.state+' '+s.detail);
 const s2=await state();
 log('no infinite reconnect loop',s2.state==='FAILED','still '+s2.state);

 // Native failure then alternative engine
 await ev(`document.querySelector('#hfOff').click()`);await sleep(300);
 await ev(`localStorage.setItem('sevt.test.sr','downloadable');localStorage.setItem('sevt.test.installFail','1');localStorage.removeItem('sevt.siniCentralConsent')`);
 await ev(`(function(){var s=document.querySelector('#engPref');s.value='native';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(900);
 if(await ev(`!!document.querySelector('#hfInstall')`)) await ev(`document.querySelector('#hfInstall').click()`);
 await sleep(900);
 s=await state();
 log('NT05/EN05 native failure offers alternatives',s.state==='FAILED'&&!(await state()).active,'state='+s.state);
 await shot('ga05r2-native-failure-1180x919');
 const enginesStill=await ev(`!!document.querySelector('#engPref')`);
 log('NT10 native failure does not disable alternatives',enginesStill===true,'selector='+enginesStill);
 await ev(`localStorage.removeItem('sevt.test.installFail')`);

 // Switch to central after failure
 await ev(`(function(){var s=document.querySelector('#engPref');s.value='central';s.dispatchEvent(new Event('change',{bubbles:true}));var u=document.querySelector('#centralUrl');u.value='http://127.0.0.1:${SPORT}/speech';u.dispatchEvent(new Event('change',{bubbles:true}));var c=document.querySelector('#centralConsent');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await ev(`document.querySelector('#hfOn').click()`);await sleep(2200);
 s=await state();
 log('EN05 authorized fallback after native failure',s.active===true&&s.state==='WAKE_STANDBY','state='+s.state);

 // Embedded real engine: automatic download, verify, init, actual audio inference
 await ev(`document.querySelector('#hfOff').click()`);await sleep(300);
 await ev(`(function(){var s=document.querySelector('#engPref');s.value='embedded';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await ev(`document.querySelector('#hfOn').click()`);
 for(let i=0;i<45;i++){await sleep(1000);s=await state();if(s.state==='WAKE_STANDBY'||s.state==='FAILED')break;}
 log('EM01/EM02/EM05 embedded model downloaded and initialized',s.state==='WAKE_STANDBY'&&s.active===true,s.state+' '+s.detail);
 await shot('ga05r2-embedded-ready-1180x919');
 await ev(`(async function(){
   var HS=window.SiniHandsFree; var ctx=new OfflineAudioContext(1,1,16000);
   var ab=await fetch('test-audio/hey_sini.wav').then(function(r){return r.arrayBuffer();});
   var audio=await ctx.decodeAudioData(ab); var d=audio.getChannelData(0);
   for(var i=0;i<d.length;i+=4096){ HS._embedFeed(d.slice(i,i+4096)); await new Promise(function(r){setTimeout(r,2);}); }
   HS._embedFeed(new Float32Array(16000)); HS._embedFinalize();
 })()`);
 await sleep(2500);
 const embState=await state();
 const embTones=await ev(`window.__tones.slice()`);
 log('AC01/AC02 real embedded inference + wake',embState.conv===true&&embTones.indexOf(440)!==-1,'conv='+embState.conv+' tones='+JSON.stringify(embTones));
 await shot('ga05r2-embedded-acoustic-1180x919');
 await ev(`window.SiniHandsFree.stopConversation('test')`);await sleep(400);

 // Cache reuse
 await nav(SITE+'/index.html',1500);await openAi();
 const t0=Date.now();
 await ev(`document.querySelector('#hfOn').click()`);
 for(let i=0;i<20;i++){await sleep(500);s=await state();if(s.state==='WAKE_STANDBY'||s.state==='FAILED')break;}
 const reuseMs=Date.now()-t0;
 const cacheKeys=await ev(`caches.open('sevt-vosk-v1').then(function(c){return c.keys();}).then(function(k){return k.length;})`);
 log('EM06 cached model reused',s.state==='WAKE_STANDBY'&&cacheKeys>=1,'ms='+reuseMs+' cache='+cacheKeys);
 await ev(`document.querySelector('.tab[data-view=\"assistant\"]').click()`);await sleep(400);
 log('EN10 Tap to Talk preserved',(await ev(`!!document.querySelector('#micBtn')||!!document.querySelector('.ai-talk')`))===true,'tap');

 // Engine preference persists; persona preserved
 await nav(SITE+'/index.html',1500);await sleep(600);
 const persisted=await ev(`window.SiniHandsFree.getEngine().pref`);
 const persona=await ev(`window.SiniHandsFree.getPersona().name`);
 log('EN01/EN02 engine preference persists',persisted==='embedded',persisted);
 log('CV01 personalization preserved',persona==='Sini',persona);

 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`(function(){var p=document.querySelector('#engPref');if(p)p.scrollIntoView({block:'center'});})()`);await sleep(300);
 await shot('ga05r2-engine-mobile-390x844');
 server.kill();ch.kill();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{server.kill()}catch{}try{ch.kill()}catch{}process.exit(1)});
