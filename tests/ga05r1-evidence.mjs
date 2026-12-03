import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe',PORT=9431,D=path.join(process.cwd(),'.vgev51');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${D}`,'--window-size=1400,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return m.result&&m.result.result?m.result.result.value:undefined;};
const nav=async(u,w)=>{await send('Page.navigate',{url:u});await sleep(w);};
async function shot(n){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data){fs.writeFileSync(path.join(process.cwd(),'DONE','screenshots',n+'.png'),Buffer.from(m.result.data,'base64'));console.log('shot',n);}}
const SBKEY='sb-hambdrilihbarknynxic-auth-token';
const SESSION=JSON.stringify({access_token:'fake',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+86400,token_type:'bearer',user:{id:'u1',email:'owner@example.com'}});
const INIT=`
(function(){
  window.__recs=[];window.__tones=[];
  function FakeAC(){this.state='running';this.currentTime=0;this.destination={};}
  FakeAC.prototype.resume=function(){return Promise.resolve();};
  FakeAC.prototype.createOscillator=function(){var o={frequency:{value:0},connect:function(){},stop:function(){}};o.frequency.setValueAtTime=function(v){o.frequency.value=v;};o.start=function(){window.__tones.push(o.frequency.value);};return o;};
  FakeAC.prototype.createGain=function(){return {gain:{setValueAtTime:function(){},exponentialRampToValueAtTime:function(){}},connect:function(){}};};
  window.AudioContext=FakeAC;
  try{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:function(){return Promise.resolve({getTracks:function(){return [{stop:function(){}}];}});}}});}catch(e){}
  function FakeSR(){window.__recs.push(this);}
  FakeSR.available=function(){return Promise.resolve('available');};
  FakeSR.install=function(){return Promise.resolve(true);};
  FakeSR.prototype.start=function(){var s=this;setTimeout(function(){if(s.onstart)s.onstart();},5);};
  FakeSR.prototype.stop=function(){var s=this;setTimeout(function(){if(s.onend)s.onend();},5);};
  FakeSR.prototype.abort=FakeSR.prototype.stop;
  try{Object.defineProperty(window,'SpeechRecognition',{configurable:true,writable:true,value:FakeSR});}catch(e){}
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){return Promise.resolve({state:'granted'});}}});}catch(e){}
})();`;

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 const vp=(w,h,m)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!m});
 await vp(1180,919,false);
 await nav(SITE+'/index.html',1400);
 await ev(`localStorage.setItem(${JSON.stringify(SBKEY)},${JSON.stringify(SESSION)});localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture');localStorage.setItem('sevt.siniPersona',JSON.stringify({name:'Sin',aliases:['Sunny','Nova'],prefix:'hey'}));localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:true,continuous:true,timeout:15}))`);
 await nav(SITE+'/index.html',1800);
 await ev(`document.querySelector('#siniDockBtn').click()`);await sleep(400);
 await shot('ga05r1-wake-standby-1180x919');

 await ev(`document.querySelector('.tab[data-view="assistant"]').click()`);await sleep(500);
 await shot('ga05r1-identity-response-1180x919');

 await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(350);
 await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(450);
 await ev(`(function(){var n=document.querySelector('#hfName');if(n)n.scrollIntoView({block:'center'});})()`);await sleep(300);
 await vp(390,844,true);
 await nav(SITE+'/index.html',1600);
 await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(350);
 await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(450);
 await ev(`(function(){var n=document.querySelector('#hfName');if(n)n.scrollIntoView({block:'center'});})()`);await sleep(300);
 await shot('ga05r1-personalization-mobile-390x844');

 ch.kill();
})().catch(e=>{console.error(e);try{ch.kill()}catch{}process.exit(1)});
