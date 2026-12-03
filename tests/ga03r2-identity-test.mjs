import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899';
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};
const C='C:/Program Files/Google/Chrome/Application/chrome.exe',P=9398,D=path.join(process.cwd(),'.vgid');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(C,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${P}`,`--user-data-dir=${D}`,'--window-size=1280,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(x=>setTimeout(x,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});const r=m.result&&m.result.result;return r?r.value:undefined;};
const nav=async(u,w)=>{await send('Page.navigate',{url:u});await sleep(w);};

const INIT=`
(function(){
  var real=window.fetch.bind(window);
  window.__reqs=[];
  function fake(url){
    if(/generativelanguage\\.googleapis\\.com/.test(url))return {candidates:[{content:{parts:[{text:"My name is Sini, your intelligent assistant within SEVT."}]}}]};
    if(/api\\.anthropic\\.com/.test(url))return {content:[{type:"text",text:"My name is Sini, your intelligent assistant within SEVT."}]};
    if(/api\\.openai\\.com|api\\.deepseek\\.com|127\\.0\\.0\\.1:9499/.test(url))return {choices:[{message:{role:"assistant",content:"My name is Sini, your intelligent assistant within SEVT."}}]};
    return null;
  }
  window.fetch=function(url,opts){
    var u=String(url||'');
    var f=fake(u);
    if(!f)return real(url,opts);
    var body=null;try{body=JSON.parse(opts&&opts.body||'null');}catch(e){}
    window.__reqs.push({url:u,body:body});
    return Promise.resolve({ok:true,status:200,
      json:function(){return Promise.resolve(f);},
      text:function(){return Promise.resolve(JSON.stringify(f));}});
  };
})();`;

const providers=[
  ['openai','gpt-4o-mini',''],
  ['deepseek','deepseek-chat',''],
  ['anthropic','claude-sonnet-4-5',''],
  ['gemini','gemini-2.0-flash',''],
  ['custom','my-model','http://127.0.0.1:9499/v1']
];
function sysOf(provider,body){
  if(!body)return '';
  if(body.systemInstruction&&body.systemInstruction.parts)return body.systemInstruction.parts.map(p=>p.text||'').join(' ');
  if(typeof body.system==='string')return body.system;
  if(Array.isArray(body.messages)){var s=body.messages.filter(m=>m.role==='system').map(m=>m.content).join(' ');return s;}
  return '';
}
(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${P}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${P}/json`)).json();
 ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await nav(SITE+'/index.html',1600);

 for(const [prov,model,base] of providers){
  await ev(`localStorage.setItem('sevt.ai',JSON.stringify({provider:${JSON.stringify(prov)},apiKey:'test-key',model:${JSON.stringify(model)},baseUrl:${JSON.stringify(base)}}))`);
  await nav(SITE+'/index.html',1500);
  await ev(`(function(){var b=document.querySelector('.tab[data-view="assistant"]');if(b)b.click();return 'ok';})()`);await sleep(500);
  const greet=await ev(`(function(){var l=document.querySelector('#chatLog');return l?l.innerText:'';})()`);
  const head=await ev(`document.querySelector('#view-assistant h1')?document.querySelector('#view-assistant h1').textContent:''`);
  if(prov==='openai'){
    log('ID11 greeting identifies Sini',/Hi, I'm Sini/i.test(greet)&&!/Hi, I'm SEVT/i.test(greet),greet.slice(0,80));
    log('Assistant page heading',head==='Sini','h1='+head);
  }
  await ev(`(function(){var i=document.querySelector('#chatInput');i.value="what's your name?";document.querySelector('#chatSend').click();return 'ok';})()`);
  await sleep(900);
  const reqs=await ev(`window.__reqs.slice(-1)`);
  const req=reqs&&reqs[0];
  const sys=sysOf(prov,req&&req.body);
  const good=sys.indexOf('Sini')!==-1&&sys.indexOf('Sinistero Electric Vehicle Tools')!==-1&&sys.indexOf('You are SEVT')===-1&&sys.indexOf('PLEXLA')!==-1;
  log(`ID06-10 ${prov} identity instruction`,!!good,`sys=${sys.slice(0,90)}...`);
  const reply=await ev(`(function(){var l=document.querySelector('#chatLog');return l?l.innerText.slice(-120):'';})()`);
  log(`ID01/02 ${prov} mocked identity reply`,/Sini/.test(reply),reply.replace(/\\n/g,' | ').slice(-90));
  if(prov==='custom'){
    log('ID03/04 identity instruction distinguishes SEVT and PLEXLA',/SEVT is the platform/.test(sys)&&/PLEXLA is its media entertainment application/.test(sys),'distinction present');
    log('ID05 provider/model accuracy instruction',/underlying AI provider or model/.test(sys),'instruction present');
    log('ID17 no unsupported capability claims instruction',/never claim that an action succeeded/.test(sys),'guard present');
  }
 }

 // Arabic identity question on custom provider: inspect outbound body carries the Arabic text and same identity instruction.
 await ev(`localStorage.setItem('sevt.ai',JSON.stringify({provider:'custom',apiKey:'t',model:'m',baseUrl:'http://127.0.0.1:9499/v1'}))`);
 await nav(SITE+'/index.html',1500);
 await ev(`(function(){document.querySelector('.tab[data-view="assistant"]').click();})()`);await sleep(400);
 await ev(`(function(){var i=document.querySelector('#chatInput');i.value='\\u0634\\u0648 \\u0627\\u0633\\u0645\\u0643\\u061f';document.querySelector('#chatSend').click();})()`);
 await sleep(900);
 const areq=await ev(`window.__reqs.slice(-1)`);
 const abody=areq&&areq[0]&&areq[0].body;
 const ausr=abody&&abody.messages?abody.messages.filter(m=>m.role==='user').map(m=>m.content).join(' '):'';
 const asys=sysOf('custom',abody);
 log('ID16 Arabic question reaches assistant with identity',/اسمك/.test(ausr)&&/Sini/.test(asys),'arabic='+/اسمك/.test(ausr)+' user='+ausr.slice(0,40)+' keys='+Object.keys(abody||{}).join(','));

 // Homepage gadget identity (chat mode placeholder)
 await ev(`localStorage.setItem('sevt.gadgets',JSON.stringify({ai:true}));localStorage.setItem('sevt.aiGadgetMode','chat')`);
 await nav(SITE+'/index.html',1600);
 const ph=await ev(`(function(){var i=document.querySelector('#gAiInput');return i?i.placeholder:'';})()`);
 log('ID14 homepage gadget uses Sini identity',/Ask Sini/.test(ph),'placeholder='+ph);
 const title=await ev(`document.title`);
 await ev(`(function(){var b=document.querySelector('.tab[data-view="media"]');if(b)b.click();})()`);await sleep(500);
 const bodyText=await ev(`document.body.innerText`);
 log('ID18 SEVT/PLEXLA branding preserved',/SEVT/.test(title)&&/PLEXLA/.test(bodyText),'title='+title+' plexla='+/PLEXLA/.test(bodyText));

 ch.kill();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{ch.kill()}catch{}process.exit(1)});
