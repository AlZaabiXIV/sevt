import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK=9499, SITE='http://127.0.0.1:8899';
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};
const srv=http.createServer((q,r)=>{
  r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');r.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}
  let b='';q.on('data',c=>b+=c);q.on('end',()=>{
    const body=JSON.parse(b||'{}');const m=body.messages||[];
    const user=((m.filter(x=>x.role==='user').pop()||{}).content||'').toLowerCase();
    if(user.includes('provider failure')){r.statusCode=500;return r.end('{"error":{"message":"upstream down"}}');}
    if(!m.some(x=>x.role==='tool')){
      if(user.includes('open gps'))return r.end(JSON.stringify({choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'c1',type:'function',function:{name:'open_app',arguments:JSON.stringify({app:'gps'})}}]}}]}));
      if(user.includes('nothing'))return r.end(JSON.stringify({choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'c1',type:'function',function:{name:'open_app',arguments:JSON.stringify({app:'nonsense'})}}]}}]}));
      return r.end(JSON.stringify({choices:[{message:{role:'assistant',content:"Hi, I'm Sini."}}]}));
    }
    let say='Done.';try{say=JSON.parse(m[m.length-1].content).message||say;}catch{}
    r.end(JSON.stringify({choices:[{message:{role:'assistant',content:say}}]}));
  });
});srv.listen(MOCK,'127.0.0.1');

const C='C:/Program Files/Google/Chrome/Application/chrome.exe',P=9395,D=path.join(process.cwd(),'.vgr2');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(C,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${P}`,`--user-data-dir=${D}`,'--window-size=1280,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(x=>setTimeout(x,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});const r=m.result&&m.result.result;return r?r.value:undefined;};
const nav=async(u,w)=>{await send('Page.navigate',{url:u});await sleep(w);};

const INIT = `
(function(){
  window.__tones=[];window.__recs=[];window.__starts=0;window.__failStart=false;
  function FakeAC(){
    this.state='running';this.currentTime=0;this.destination={};
  }
  FakeAC.prototype.resume=function(){this.state='running';return Promise.resolve();};
  FakeAC.prototype.createOscillator=function(){
    var o={type:'sine',frequency:{value:0},connect:function(){},stop:function(){}};
    o.frequency.setValueAtTime=function(v){o.frequency.value=v;};
    o.start=function(){window.__tones.push(o.frequency.value);};
    return o;
  };
  FakeAC.prototype.createGain=function(){return {gain:{setValueAtTime:function(){},exponentialRampToValueAtTime:function(){}},connect:function(){}};};
  window.AudioContext=FakeAC;window.webkitAudioContext=FakeAC;
  function FakeSR(){this.started=0;window.__recs.push(this);}
  FakeSR.prototype.start=function(){
    if(window.__failStart)throw new Error('no mic');
    this.started++;window.__starts++;
    var self=this;
    setTimeout(function(){ if(!self._stopped&&self.onstart)self.onstart(); },5);
  };
  FakeSR.prototype.stop=function(){this._stopped=true;this._fireAbort();};
  FakeSR.prototype.abort=function(){this._stopped=true;this._fireAbort();};
  FakeSR.prototype._fireAbort=function(){
    var self=this;
    setTimeout(function(){ if(self.onerror)self.onerror({error:'aborted'}); if(self.onend)self.onend(); },5);
  };
  window.SpeechRecognition=FakeSR;window.webkitSpeechRecognition=FakeSR;
})();
`;

const tones=()=>ev(`window.__tones.slice()`);
const clearTones=()=>ev(`window.__tones=[]`);
const clickTalk=()=>ev(`(function(){var b=document.querySelector('#gAiTalk');if(b)b.click();return !!b;})()`);
const emitResult=(t)=>ev(`(function(){var r=window.__recs[window.__recs.length-1];if(!r||!r.onresult)return false;var row=[{transcript:${JSON.stringify(t)}}];row.isFinal=true;r.onresult({results:[row]});return true;})()`);
const emitError=(code)=>ev(`(function(){var r=window.__recs[window.__recs.length-1];if(!r||!r.onerror)return false;r.onerror({error:${JSON.stringify(code)}});return true;})()`);
const emitEnd=()=>ev(`(function(){var r=window.__recs[window.__recs.length-1];if(!r||!r.onend)return false;r.onend();return true;})()`);

function isSeq(a,expected){return a.length===expected.length&&a.every((v,i)=>v===expected[i]);}
const ACT=[440,554,698], DEACT=[698,554,440], ERR=[330,247];

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${P}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${P}/json`)).json();
 ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');
 await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await nav(SITE+'/index.html',1600);
 await ev(`localStorage.setItem('sevt.gadgets',JSON.stringify({ai:true}));localStorage.setItem('sevt.aiGadgetMode','button');localStorage.setItem('sevt.siniAudio',JSON.stringify({enabled:true,activation:true,deactivation:true,error:true,volume:65}));localStorage.setItem('sevt.ai',JSON.stringify({provider:'custom',apiKey:'t',model:'t',baseUrl:'http://127.0.0.1:${MOCK}/v1'}))`);
 await nav(SITE+'/index.html',1800);
 const ready=await ev(`!!document.querySelector('#gAiTalk')`);
 log('Setup gadget present',ready===true,'#gAiTalk='+ready);

 // AL01
 await clearTones();await clickTalk();await sleep(250);
 let t=await tones();
 log('AL01 activation ascending',isSeq(t,ACT),JSON.stringify(t));

 // AL02/AL03 manual stop
 await clearTones();await clickTalk();await sleep(250);
 t=await tones();
 log('AL02 manual stop descending',isSeq(t,DEACT),JSON.stringify(t));
 log('AL03 manual stop no error sound',t.indexOf(330)===-1,JSON.stringify(t));

 // AL04/AL05 successful GPS
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await emitResult('open gps');await sleep(2200);
 t=await tones();
 const gpsView=await ev(`(function(){var v=document.getElementById('view-navigate');return v?!(v.hidden):false;})()`);
 log('AL04 successful GPS normal deactivation',isSeq(t,DEACT),JSON.stringify(t));
 log('AL05 successful GPS no error sound',t.indexOf(330)===-1,JSON.stringify(t));
 log('RG04 GPS view opened',gpsView===true,'view-navigate='+gpsView);

 // AL06 ordinary conversation
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await emitResult('hello there');await sleep(1800);
 t=await tones();
 log('AL06 ordinary conversation normal termination',isSeq(t,DEACT),JSON.stringify(t));

 // AL09 intentional cancel + EV01/EV02/EV03
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await clickTalk();await sleep(300);
 t=await tones();
 log('AL09/EV01-03 intentional stop single descending',isSeq(t,DEACT),JSON.stringify(t));

 // AL11/AL15 network failure while listening
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await emitError('network');await sleep(300);
 t=await tones();
 log('AL11/AL15 network failure error sound',isSeq(t,ERR),JSON.stringify(t));

 // AL12 permission denied
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await emitError('not-allowed');await sleep(300);
 t=await tones();
 log('AL12 permission denied error sound',isSeq(t,ERR),JSON.stringify(t));

 // AL13 microphone unavailable (start throws)
 await nav(SITE+'/index.html',1500);
 await ev(`window.__failStart=true`);
 await clearTones();await clickTalk();await sleep(300);
 t=await tones();
 log('AL13 microphone unavailable error sound',isSeq(t,ERR),JSON.stringify(t));
 await ev(`window.__failStart=false`);

 // AL14 unexpected interruption
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await emitError('aborted');await sleep(300);
 t=await tones();
 log('AL14 unexpected interruption error sound',isSeq(t,ERR),JSON.stringify(t));

 // AL16 provider failure
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await emitResult('trigger provider failure');await sleep(2200);
 t=await tones();
 log('AL16 provider failure error sound',isSeq(t,ERR),JSON.stringify(t));

 // AL17 command failure
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await emitResult('open nothing');await sleep(2200);
 t=await tones();
 log('AL17 command failure error sound',isSeq(t,ERR),JSON.stringify(t));

 // AL18 distinctness
 log('AL18 error distinct from deactivation',JSON.stringify(ERR)!==JSON.stringify(DEACT),'error='+ERR+' deact='+DEACT);

 // EV04 valid transcript then cleanup: emit result then aborted+end
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await emitResult('hello again');await sleep(1600);
 const before=await tones();
 await emitError('aborted');await emitEnd();await sleep(300);
 const after=await tones();
 log('EV04 cleanup after valid transcript adds no error',before.indexOf(330)===-1&&after.indexOf(330)===-1,JSON.stringify(after));

 // EV06/EV13 late callback from old session
 await nav(SITE+'/index.html',1500);
 await clickTalk();await sleep(200);await clickTalk();await sleep(300);
 await clearTones();
 await emitError('network');await sleep(300);
 t=await tones();
 log('EV06/EV13 old session callback ignored',t.length===0,JSON.stringify(t));

 // EV07 rapid activation/deactivation
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await clickTalk();await sleep(400);
 t=await tones();
 log('EV07 rapid toggle no duplicate terminal',t.filter(f=>f===698).length<=1,JSON.stringify(t));

 // EV08 repeated sessions balanced
 await nav(SITE+'/index.html',1500);
 await clearTones();
 for(let i=0;i<3;i++){await clickTalk();await sleep(250);await clickTalk();await sleep(250);}
 t=await tones();
 const chunks=[];for(let i=0;i<t.length;i+=3)chunks.push(t.slice(i,i+3));
 const acts=chunks.filter(c=>isSeq(c,ACT)).length, deacts=chunks.filter(c=>isSeq(c,DEACT)).length;
 log('EV08 three sessions balanced',acts===3&&deacts===3,`acts=${acts} deacts=${deacts}`);

 // EV09 no duplicate terminal per session
 log('EV09 one terminal per session',deacts===3,`deacts=${deacts}`);

 // EV12 no restart after stop
 const starts=await ev(`window.__recs[window.__recs.length-1].started`);
 log('EV12 no restart after stop',starts===1,'starts='+starts);

 // EV05 view transition produces no extra sound (covered AL04). Explicit:
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(200);await clearTones();
 await emitResult('open gps');await sleep(2200);
 t=await tones();
 log('EV05 view disposal no extra error',t.indexOf(330)===-1&&isSeq(t,DEACT),JSON.stringify(t));

 // EV14 audio disabled
 await ev(`localStorage.setItem('sevt.siniAudio',JSON.stringify({enabled:false,activation:true,deactivation:true,error:true,volume:65}))`);
 await nav(SITE+'/index.html',1500);
 await clearTones();await clickTalk();await sleep(250);
 t=await tones();
 log('EV14 disabled audio respected',t.length===0,JSON.stringify(t));
 // restore defaults for later runs
 await ev(`localStorage.setItem('sevt.siniAudio',JSON.stringify({enabled:true,activation:true,deactivation:true,error:true,volume:65}))`);

 ch.kill();srv.close();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{ch.kill()}catch{}try{srv.close()}catch{}process.exit(1)});
