import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899', PROV=9506;
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};
let lastSystem='';
const psrv=http.createServer((q,r)=>{
  r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');r.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}
  let b='';q.on('data',c=>b+=c);q.on('end',()=>{
    const body=JSON.parse(b||'{}');const m=body.messages||[];
    lastSystem=(m.find(x=>x.role==='system')||{}).content||'';
    r.end(JSON.stringify({choices:[{message:{role:'assistant',content:"I'm here, ready to help."}}]}));
  });
});psrv.listen(PROV,'127.0.0.1');

const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe',PORT=9430,D=path.join(process.cwd(),'.vgr1');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${D}`,'--window-size=1280,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(m.result&&m.result.exceptionDetails)return {__err:m.result.exceptionDetails.text};const r=m.result&&m.result.result;return r?r.value:undefined;};
const nav=async(u,w=1600)=>{await send('Page.navigate',{url:u});await sleep(w);};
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
    if(/denied|deny/.test(localStorage.getItem('sevt.test.mic')||''))return Promise.reject(new Error('NotAllowedError'));
    return Promise.resolve({getTracks:function(){return [{stop:function(){}}];}});
  }}});}catch(e){}
  function av(){return localStorage.getItem('sevt.test.sr')||'available';}
  function FakeSR(){this.processLocally=false;this.started=0;window.__recs.push(this);}
  FakeSR.available=function(){
    var m=av();
    if(m==='downloading'){var t=Number(localStorage.getItem('sevt.test.dlAt')||0);if(!t){localStorage.setItem('sevt.test.dlAt',String(Date.now()));return Promise.resolve('downloading');}if(Date.now()-t>1200){localStorage.setItem('sevt.test.sr','available');return Promise.resolve('available');}return Promise.resolve('downloading');}
    return Promise.resolve(m);
  };
  FakeSR.install=function(){window.__installs=(window.__installs||0)+1;if(localStorage.getItem('sevt.test.installFail')==='1')return Promise.resolve(false);localStorage.setItem('sevt.test.sr','available');return Promise.resolve(true);};
  FakeSR.prototype.start=function(){this.started++;window.__starts=(window.__starts||0)+1;var s=this;
    if(localStorage.getItem('sevt.test.noStart')==='1')return;
    setTimeout(function(){if(!s._stopped&&s.onstart)s.onstart();},5);};
  FakeSR.prototype.stop=function(){this._stopped=true;var s=this;setTimeout(function(){if(s.onend)s.onend();},5);};
  FakeSR.prototype.abort=FakeSR.prototype.stop;
  if(localStorage.getItem('sevt.test.noSR')!=='1'){
    try{Object.defineProperty(window,'SpeechRecognition',{configurable:true,writable:true,value:FakeSR});window.__srMode=(window.SpeechRecognition===FakeSR)?'fake':'native-shadow';}catch(e){window.__srMode='err:'+e.message;}
    try{Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,writable:true,value:FakeSR});}catch(e){window.webkitSpeechRecognition=FakeSR;}
  } else {
    try{Object.defineProperty(window,'SpeechRecognition',{configurable:true,writable:true,value:undefined});}catch(e){}
    try{Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,writable:true,value:undefined});}catch(e){}
  }
  window.__emit=function(text,final){var r=window.__recs[window.__recs.length-1];if(!r||!r.onresult)return false;var res=[{transcript:text}];res.isFinal=final!==false;r.onresult({resultIndex:0,results:[res]});return true;};
  window.fetch=function(url,opts){var u=String(url||'');if(u.indexOf('127.0.0.1:${PROV}')!==-1)return real(url,opts);return real(url,opts);};
  try{Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:function(){
    if(/denied|deny/.test(localStorage.getItem('sevt.test.mic')||''))return Promise.resolve({state:'denied'});
    return Promise.resolve({state:'granted'});
  }}});}catch(e){}
  try{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4,longitude:55.5,accuracy:20}});},10);},watchPosition:function(ok){setTimeout(function(){ok({coords:{latitude:25.4,longitude:55.5,accuracy:20}});},10);return 1;},clearWatch:function(){}}});}catch(e){}
})();`;

const state=()=>ev(`window.SiniHandsFree?window.SiniHandsFree.status():null`);
const clearTones=()=>ev(`window.__tones=[]`);
const tones=()=>ev(`window.__tones.slice()`);
const emit=(t,f)=>ev(`window.__emit(${JSON.stringify(t)},${f===false?false:true})`);
const openAi=async()=>{await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(350);await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(500);};
const dock=async()=>{await ev(`document.querySelector('#siniDockBtn').click()`);await sleep(200);};
const setMode=(k,v)=>ev(`localStorage.setItem(${JSON.stringify('sevt.test.'+k)},${JSON.stringify(v)})`);

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();
 ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await nav(SITE+'/index.html',1400);
 await ev(`localStorage.setItem(${JSON.stringify(SBKEY)},${JSON.stringify(SESSION)});localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture');localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:false,continuous:true,timeout:15,engine:'native'}));localStorage.removeItem('sevt.siniPersona');localStorage.removeItem('sevt.test.sr');localStorage.removeItem('sevt.test.mic');localStorage.removeItem('sevt.test.noStart');localStorage.removeItem('sevt.test.noSR');localStorage.removeItem('sevt.test.dlAt');localStorage.removeItem('sevt.test.installFail');localStorage.setItem('sevt.ai',JSON.stringify({provider:'custom',apiKey:'t',model:'t',baseUrl:'http://127.0.0.1:${PROV}/v1'}))`);
 await nav(SITE+'/index.html',1800);

 // Downloadable model -> install workflow
 await setMode('sr','downloadable');
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(1200);
 let s=await state();
 let installBtn=await ev(`!!document.querySelector('#hfInstall')`);
 log('CP04 downloadable offers installation',s.state==='MODEL_REQUIRED'&&s.prefs.enabled===false&&installBtn===true,s.state+' enabled='+s.prefs.enabled);
 await shot('ga05r1-model-required-1180x919');
 await ev(`document.querySelector('#hfInstall').click()`);await sleep(1500);
 s=await state();
 log('CP06/CP07 install completes and rechecks',s.state==='MODEL_REQUIRED'&&/completed/i.test(s.detail||''),'state='+s.state+' detail='+s.detail);
 await shot('ga05r1-install-status-1180x919');
 await ev(`document.querySelector('#hfOn').click()`);await sleep(1500);
 s=await state();
 log('AC03 On only after readiness',s.active===true&&s.state==='WAKE_STANDBY',s.state+' active='+s.active);
 await shot('ga05r1-enabled-ready-1180x919');

 // Wake test with actual phrase
 await ev(`document.querySelector('#hfTest').click()`);await sleep(700);
 await clearTones();
 await emit('hey sini',true);await sleep(500);
 const testStatus=await ev(`(document.querySelector('#hfStatus')||{}).textContent||''`);
 let t=await tones();
 log('WK01/WK10 test recognizes phrase without commands',/Recognized/i.test(testStatus)&&t.indexOf(440)!==-1,testStatus+' tones='+JSON.stringify(t));
 await shot('ga05r1-wake-test-ok-1180x919');

 // Personalization
 await ev(`(function(){var n=document.querySelector('#hfName');n.value='  Sin  ';var a=document.querySelector('#hfAliases');a.value='Sunny, Nova, sunny';var p=document.querySelector('#hfPrefix');p.value='hey';document.querySelector('#hfSavePersona').click();})()`);
 await sleep(700);
 let per=await ev(`window.SiniHandsFree.getPersona()`);
 log('PN03/PN05 name saved and trimmed',per.name==='Sin',JSON.stringify(per));
 log('PN06/PN07 aliases parsed and deduped',JSON.stringify(per.aliases)===JSON.stringify(['Sunny','Nova']),JSON.stringify(per.aliases));
 const phrases=await ev(`window.SiniHandsFree.wakePhrases()`);
 log('PN10 prefix produces phrases',phrases.indexOf('Hey, Sin!')!==-1&&phrases.indexOf('Hey, Sunny!')!==-1,JSON.stringify(phrases));
 const dockName=await ev(`(function(){var b=document.querySelector('.sini-head b');return b?b.textContent:'';})()`);
 log('SY02 dock shows custom name',dockName==='Sin',dockName);
 await shot('ga05r1-personalization-1180x919');

 // Identity instruction uses custom name; old phrase does not activate
 await nav(SITE+'/index.html',1500);
 await ev(`document.querySelector('.tab[data-view="assistant"]').click()`);await sleep(400);
 await ev(`(function(){var i=document.querySelector('#chatInput');i.value="what's your name?";document.querySelector('#chatSend').click();})()`);
 await sleep(900);
 log('SY06 identity instruction carries name',/"Sin"/.test(lastSystem)&&!/Your user-facing name is Sini/.test(lastSystem),lastSystem.slice(0,120));
 const greeting=await ev(`document.querySelector('#chatLog').innerText`);
 log('SY03 assistant page uses custom name',/Hi, I'm Sin,/i.test(greeting),greeting.split('\n')[0]);
 const h1=await ev(`document.querySelector('#view-assistant h1').textContent`);
 log('SY03 assistant heading',h1==='Sin',h1);

 await setMode('sr','available');
 await nav(SITE+'/index.html',1500);
 await sleep(900);
 await clearTones();
 await emit('hey sini',true);await sleep(300);
 t=await tones();
 log('PN14 old name not retained',t.length===0,JSON.stringify(t));
 await clearTones();
 await emit('hey sunny',true);await sleep(300);
 t=await tones();
 log('WK05 alias activates',t.indexOf(440)!==-1,JSON.stringify(t));
 await emit('stop listening',true);await sleep(2600);
 await clearTones();
 await emit('hey nova',true);await sleep(300);
 t=await tones();
 log('PN06 second alias activates',t.indexOf(440)!==-1,JSON.stringify(t));
 await emit('stop listening',true);await sleep(500);

 // Prefix restriction
 await openAi();
 await ev(`(function(){var p=document.querySelector('#hfPrefix');p.value='hi';document.querySelector('#hfSavePersona').click();})()`);
 await sleep(500);
 await nav(SITE+'/index.html',1500);await sleep(800);
 await clearTones();
 await emit('hey sin',true);await sleep(300);
 const noHi=await tones();
 await emit('hi sin',true);await sleep(400);
 const yesHi=await tones();
 log('PN10 configured prefix only',noHi.length===0&&yesHi.indexOf(440)!==-1,'hey='+JSON.stringify(noHi)+' hi='+JSON.stringify(yesHi));
 await emit('stop listening',true);await sleep(400);

 // Already-enabled custom wake begins conversation + follow-up
 await sleep(2600);
 await clearTones();
 await emit('hi sin',true);await sleep(300);
 await emit('open gps',true);await sleep(900);
 const gps=await ev(`(function(){var v=document.getElementById('view-navigate');return v?!(v.hidden):false;})()`);
 log('CV02/CV03 custom wake + follow-up',gps===true,'gps='+gps);
 await ev(`window.SiniHandsFree.stopConversation('test')`);await sleep(400);

 // Validation: empty, unicode, multiword, malicious
 const val=await ev(`(function(){var HS=window.SiniHandsFree;var a=HS.setPersona({name:'',aliases:[],prefix:'hey'});var b=HS.setPersona({name:'  نور  ',aliases:[],prefix:'hello'});var c=HS.setPersona({name:'Hey Buddy',aliases:['<img src=x onerror=1>'],prefix:'any'});return {a:a,b:b,c:c};})()`);
 log('PN04 empty name restores default',val.a.name==='Sini',JSON.stringify(val.a));
 log('PN08 unicode name accepted',val.b.name==='نور',JSON.stringify(val.b));
 log('PN09/PN15 multiword + malicious input sanitized',val.c.name==='Hey Buddy'&&!/[<>]/.test(val.c.aliases[0]||''),JSON.stringify(val.c));

 // Restore default identity; unrelated prefs preserved
 await ev(`localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:false,continuous:true,timeout:5,engine:'native'}))`);
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfRestore').click()`);await sleep(600);
 per=await ev(`window.SiniHandsFree.getPersona()`);
 const to=await ev(`JSON.parse(localStorage.getItem('sevt.siniHands')||'{}').timeout`);
 log('PN11/PN12 restore default preserves other prefs',per.name==='Sini'&&per.aliases.length===0&&per.prefix==='hey'&&to===5,JSON.stringify(per)+' timeout='+to);
 await shot('ga05r1-restored-default-1180x919');

 // Persistence
 await nav(SITE+'/index.html',1500);await sleep(600);
 log('SY07 personalization persists',(await ev(`window.SiniHandsFree.getPersona().name`))==='Sini','name='+await ev(`window.SiniHandsFree.getPersona().name`));

 // Unsupported API (no constructor)
 await ev(`localStorage.setItem('sevt.test.noSR','1')`);
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(900);
 s=await state();
 const diag=await ev(`(document.querySelector('#hfDiag')||{}).textContent||''`);
 log('CP10 missing API handled distinctly',/API no/.test(diag)&&s.state==='UNSUPPORTED',diag);
 await shot('ga05r1-unsupported-api-1180x919');
 await ev(`localStorage.removeItem('sevt.test.noSR')`);

 // Unavailable model
 await ev(`localStorage.setItem('sevt.test.sr','unavailable');localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:false,continuous:true,timeout:15,engine:'native'}))`);
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(900);
 s=await state();
 log('CP09 unavailable model distinct',s.state==='UNSUPPORTED'&&s.prefs.enabled===false,s.state);
 await ev(`localStorage.removeItem('sevt.test.sr')`);

 // Cancel activation during initialization
 await ev(`localStorage.setItem('sevt.test.noStart','1');localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:false,continuous:true,timeout:15,engine:'native'}))`);
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(700);
 const cancelBtn=await ev(`!!document.querySelector('#hfCancel')`);
 if(cancelBtn) await ev(`document.querySelector('#hfCancel').click()`);
 await sleep(400);
 s=await state();
 log('AC09 cancel pending activation',cancelBtn===true&&s.state==='OFF','cancelVisible='+cancelBtn+' state='+s.state);
 await shot('ga05r1-cancel-activation-1180x919');
 await ev(`localStorage.removeItem('sevt.test.noStart')`);

 // Downloading model completes then activates
 await ev(`localStorage.setItem('sevt.test.sr','downloading');localStorage.removeItem('sevt.test.dlAt');localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:false,continuous:true,timeout:15,engine:'native'}))`);
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(3400);
 let dl=await state();
 log('CP05 downloading state then available',dl.active===true&&dl.state==='WAKE_STANDBY',dl.state+' active='+dl.active);
 await ev(`document.querySelector('#hfStop').click()`);await sleep(300);

 // Installation failure
 await ev(`localStorage.setItem('sevt.test.sr','downloadable');localStorage.removeItem('sevt.test.dlAt');localStorage.setItem('sevt.test.installFail','1');localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:false,continuous:true,timeout:15,engine:'native'}))`);
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(900);
 if(await ev(`!!document.querySelector('#hfInstall')`)) await ev(`document.querySelector('#hfInstall').click()`);
 await sleep(1200);
 let ifail=await state();
 log('CP08 installation failure handled',ifail.state==='FAILED'&&/install/i.test(ifail.detail||''),ifail.state+' '+ifail.detail);
 await ev(`localStorage.removeItem('sevt.test.installFail')`);

 // Duplicate installation prevented
 await ev(`localStorage.setItem('sevt.test.sr','downloadable');localStorage.removeItem('sevt.test.dlAt');window.__installs=0;localStorage.setItem('sevt.siniHands',JSON.stringify({enabled:false,continuous:true,timeout:15,engine:'native'}))`);
 await nav(SITE+'/index.html',1500);await openAi();
 await ev(`document.querySelector('#hfOn').click()`);await sleep(800);
 if(await ev(`!!document.querySelector('#hfInstall')`)) { await ev(`document.querySelector('#hfInstall').click()`); await ev(`document.querySelector('#hfInstall')&&document.querySelector('#hfInstall').click()`); }
 await sleep(1500);
 const instCount=await ev(`window.__installs||0`);
 log('CP12 duplicate installation prevented',instCount===1,'installs='+instCount);

 // PLEXLA personalized name
 await ev(`localStorage.setItem('sevt.siniPersona',JSON.stringify({name:'Sin',aliases:[],prefix:'hey'}));localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}))`);
 await nav(SITE+'/apps/plexla.html?v=34',2600);
 const plexName=await ev(`(function(){var b=document.querySelector('#siniPlexBtn span:last-child');return b?b.textContent:'';})()`);
 log('SY04 PLEXLA custom name',plexName==='Sin','name='+plexName);
 await shot('ga05r1-plexla-name-1180x919');

 ch.kill();psrv.close();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{ch.kill()}catch{}try{psrv.close()}catch{}process.exit(1)});
