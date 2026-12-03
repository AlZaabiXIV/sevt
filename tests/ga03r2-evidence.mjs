import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK=9500, SITE='http://127.0.0.1:8899';
const srv=http.createServer((q,r)=>{
  r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');r.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}
  let b='';q.on('data',c=>b+=c);q.on('end',()=>{
    const m=JSON.parse(b||'{}').messages||[];
    const user=(m[1]&&m[1].content||'').toLowerCase();
    if(!m.some(x=>x.role==='tool')){
      if(user.includes('open gps'))return r.end(JSON.stringify({choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'c1',type:'function',function:{name:'open_app',arguments:JSON.stringify({app:'gps'})}}]}}]}));
      let say="My name is Sini, your intelligent assistant within SEVT. I can open apps, navigate and check your location.";
      if(user.includes('plexla'))say="PLEXLA is SEVT's media entertainment application. I'm Sini, your intelligent assistant.";
      else if(user.includes('sevt'))say="SEVT is the platform I operate within. My name is Sini.";
      return r.end(JSON.stringify({choices:[{message:{role:'assistant',content:say}}]}));
    }
    let out='Done.';try{out=JSON.parse(m[m.length-1].content).message||out;}catch{}
    r.end(JSON.stringify({choices:[{message:{role:'assistant',content:out}}]}));
  });
});srv.listen(MOCK,'127.0.0.1');

const C='C:/Program Files/Google/Chrome/Application/chrome.exe',P=9399,D=path.join(process.cwd(),'.vgev2');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(C,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${P}`,`--user-data-dir=${D}`,'--window-size=1400,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(x=>setTimeout(x,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});const r=m.result&&m.result.result;return r?r.value:undefined;};
const nav=async(u,w)=>{await send('Page.navigate',{url:u});await sleep(w);};
async function shot(n){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data){fs.writeFileSync(path.join(process.cwd(),'DONE','screenshots',n+'.png'),Buffer.from(m.result.data,'base64'));console.log('shot',n);}}

const INIT=`
window.__tones=[];window.__recs=[];
function FakeAC(){this.state='running';this.currentTime=0;this.destination={};}
FakeAC.prototype.resume=function(){return Promise.resolve();};
FakeAC.prototype.createOscillator=function(){var o={frequency:{value:0},connect:function(){},stop:function(){}};o.frequency.setValueAtTime=function(v){o.frequency.value=v;};o.start=function(){window.__tones.push(o.frequency.value);};return o;};
FakeAC.prototype.createGain=function(){return {gain:{setValueAtTime:function(){},exponentialRampToValueAtTime:function(){}},connect:function(){}};};
window.AudioContext=FakeAC;
function FakeSR(){window.__recs.push(this);}
FakeSR.prototype.start=function(){var s=this;setTimeout(function(){if(!s._stopped&&s.onstart)s.onstart();},5);};
FakeSR.prototype.stop=function(){this._stopped=true;this.f();};
FakeSR.prototype.abort=function(){this._stopped=true;this.f();};
FakeSR.prototype.f=function(){var s=this;setTimeout(function(){if(s.onerror)s.onerror({error:'aborted'});if(s.onend)s.onend();},5);};
window.SpeechRecognition=FakeSR;window.webkitSpeechRecognition=FakeSR;`;

const emitResult=t=>ev(`(function(){var r=window.__recs[window.__recs.length-1];var row=[{transcript:${JSON.stringify(t)}}];row.isFinal=true;r.onresult({results:[row]});})()`);
const emitError=c=>ev(`(function(){var r=window.__recs[window.__recs.length-1];r.onerror({error:${JSON.stringify(c)}});})()`);
const clickTalk=()=>ev(`document.querySelector('#gAiTalk').click()`);

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${P}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${P}/json`)).json();ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 const vp=(w,h,m)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!m});

 await vp(1180,919,false);
 await nav(SITE+'/index.html',1600);
 await ev(`localStorage.setItem('sevt.ai',JSON.stringify({provider:'custom',apiKey:'t',model:'gpt-4o-mini',baseUrl:'http://127.0.0.1:${MOCK}/v1'}));localStorage.setItem('sevt.gadgets',JSON.stringify({ai:true}));localStorage.setItem('sevt.aiGadgetMode','button');localStorage.setItem('sevt.siniAudio',JSON.stringify({enabled:true,activation:true,deactivation:true,error:true,volume:65}))`);
 await nav(SITE+'/index.html',1700);

 // Identity screenshots on the assistant page
 await ev(`document.querySelector('.tab[data-view="assistant"]').click()`);await sleep(500);
 await shot('ga03r2-sini-greeting-1180x919');
 const ask=async t=>{await ev(`(function(){var i=document.querySelector('#chatInput');i.value=${JSON.stringify(t)};document.querySelector('#chatSend').click();})()`);await sleep(1200);};
 await ask("what's your name?");
 await shot('ga03r2-sini-name-1180x919');
 await ask('are you SEVT?');
 await shot('ga03r2-sini-distinction-1180x919');

 // Listening / deactivation / error states on the home gadget
 await nav(SITE+'/index.html',1500);
 await clickTalk();await sleep(200);
 await shot('ga03r2-listening-1180x919');
 await clickTalk();await sleep(300);
 await shot('ga03r2-deactivated-1180x919');

 // Successful GPS voice command
 await clickTalk();await sleep(200);
 await emitResult('open gps');await sleep(2200);
 await shot('ga03r2-gps-voice-1180x919');

 // Genuine error state
 await nav(SITE+'/index.html',1500);
 await clickTalk();await sleep(200);
 await emitError('network');await sleep(400);
 await shot('ga03r2-error-1180x919');

 // Audio settings, Tesla compact and mobile
 await nav(SITE+'/index.html',1400);
 await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(400);
 await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(500);
 await ev(`(function(){var p=document.getElementById('siniVolume');var c=p&&p.closest('.panel');if(c)c.scrollIntoView({block:'start'});})()`);await sleep(300);
 await shot('ga03r2-audio-settings-1180x919');
 await vp(390,844,true);
 await nav(SITE+'/index.html',1500);
 await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(400);
 await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(500);
 await ev(`(function(){var p=document.getElementById('siniVolume');var c=p&&p.closest('.panel');if(c)c.scrollIntoView({block:'start'});})()`);await sleep(300);
 await shot('ga03r2-audio-settings-390x844');

 ch.kill();srv.close();
})().catch(e=>{console.error(e);try{ch.kill()}catch{}try{srv.close()}catch{}process.exit(1)});
