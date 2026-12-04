import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899', SPORT=8796, VOSK='F:/My_Projects/SEVT/speech-server/models/vosk-model-small-en-us-0.15';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const srv=spawn('python',['server.py'],{cwd:path.join(process.cwd(),'speech-server'),env:Object.assign({},process.env,{PORT:String(SPORT),DEV_AUTH:'1',TICKET_SECRET:'test',ALLOWED_ORIGINS:SITE,VOSK_MODEL:VOSK}),stdio:['ignore','pipe','pipe']});
srv.stdout.on('data',d=>process.stdout.write('[py] '+d));

const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe',PORT=9460,D=path.join(process.cwd(),'.vgev53');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${D}`,'--window-size=2000,1300','about:blank'],{stdio:'ignore'});
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return m.result&&m.result.result?m.result.result.value:undefined;};
const nav=async(u,w)=>{await send('Page.navigate',{url:u});await sleep(w);};
async function shot(n){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data){fs.writeFileSync(path.join(process.cwd(),'DONE','screenshots',n+'.png'),Buffer.from(m.result.data,'base64'));console.log('shot',n);}}
const INIT=`
window.__recs=[];window.__tones=[];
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
FakeSR.available=function(){return Promise.resolve('available');};
FakeSR.prototype.start=function(){var s=this;setTimeout(function(){if(s.onstart)s.onstart();},5);};
FakeSR.prototype.stop=function(){var s=this;setTimeout(function(){if(s.onend)s.onend();},5);};
FakeSR.prototype.abort=FakeSR.prototype.stop;
try{Object.defineProperty(window,'SpeechRecognition',{configurable:true,writable:true,value:FakeSR});}catch(e){}
try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){return Promise.resolve({state:'granted'});}}});}catch(e){}
`;

(async()=>{
 for(let i=0;i<40;i++){try{const r=await fetch(`http://127.0.0.1:${SPORT}/health`);if(r.ok)break;}catch{}await sleep(300);}
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();
 ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 const vp=(w,h)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<900});
 const SB='sb-hambdrilihbarknynxic-auth-token';
 const SESSION=JSON.stringify({access_token:'fake',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+86400,token_type:'bearer',user:{id:'u1',email:'owner@example.com'}});
 await nav(SITE+'/index.html',1400);
 await ev(`localStorage.setItem(${JSON.stringify(SB)},${JSON.stringify(SESSION)});localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture');localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:false,continuous:true,timeout:15,engine:'auto'}))`);

 for(const [w,h] of [[1180,919],[1180,980],[1920,1079],[1920,1140]]){
   await vp(w,h);await nav(SITE+'/index.html',1400);
   await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(300);
   await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(400);
   await ev(`(function(){var e=document.querySelector('#engPref');if(e)e.scrollIntoView({block:'center'});})()`);await sleep(250);
   await shot(`ga05r3-engine-${w}x${h}`);
 }

 // Embedded download status (cache cleared) and ready state at 1180x919
 await vp(1180,919);
 await ev(`caches.delete('sevt-vosk-v1')`);
 await nav(SITE+'/index.html',1400);
 await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(300);
 await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(400);
 await ev(`(function(){var e=document.querySelector('#engPref');e.value='embedded';e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await ev(`document.querySelector('#hfOn').click()`);
 await sleep(500);await shot('ga05r3-model-downloading');
 for(let i=0;i<30;i++){await sleep(500);const st=await ev(`window.SiniHandsFree.status().state`);if(st==='WAKE_STANDBY'||st==='FAILED')break;}
 await shot('ga05r3-embedded-ready');
 await ev(`document.querySelector('#hfOff').click()`);await sleep(300);

 // Real server health with Vosk loaded
 await nav(`http://127.0.0.1:${SPORT}/health`,800);
 await shot('ga05r3-server-health');

 srv.kill();ch.kill();
})().catch(e=>{console.error(e);try{srv.kill()}catch{}try{ch.kill()}catch{}process.exit(1)});
