import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK=9495, SITE='http://127.0.0.1:8899';
const appFor=t=>(t.indexOf('nothing')!==-1?'nonsense':t.indexOf('youtube')!==-1?'youtube':'assistant');
const srv=http.createServer((q,r)=>{
  r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');r.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}
  let b='';q.on('data',c=>b+=c);q.on('end',()=>{
    const body=JSON.parse(b||'{}');const msgs=body.messages||[];
    if(!msgs.some(m=>m.role==='tool')){
      const t=((msgs.filter(x=>x.role==='user').pop()||{}).content||'').toLowerCase();
      r.end(JSON.stringify({choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'c1',type:'function',function:{name:'open_app',arguments:JSON.stringify({app:appFor(t)})}}]}}]}));
      return;
    }
    let say='Done.';
    try{say=JSON.parse(msgs[msgs.length-1].content).message||say;}catch{}
    r.end(JSON.stringify({choices:[{message:{role:'assistant',content:say}}]}));
  });
});srv.listen(MOCK,'127.0.0.1');
const C='C:/Program Files/Google/Chrome/Application/chrome.exe',P=9389,D=path.join(process.cwd(),'.vgev');fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(C,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${P}`,`--user-data-dir=${D}`,'--window-size=1400,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(x=>setTimeout(x,ms));let ws,id=0;const pend=new Map();
function send(m,p={}){return new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});}
async function ev(x){const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});const r=m.result&&m.result.result;return r?r.value:undefined;}
async function nav(u,w){await send('Page.navigate',{url:u});await sleep(w);}
async function shot(n){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data){fs.writeFileSync(path.join(process.cwd(),'DONE','screenshots',n+'.png'),Buffer.from(m.result.data,'base64'));console.log('shot',n);}}
(async()=>{
 for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${P}/json/version`);if(r.ok)break;}catch{}await sleep(400);}
 const list=await(await fetch(`http://127.0.0.1:${P}/json`)).json();ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');
 const vp=async(w,h,mobile=false)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile});
 const openTab=async v=>{await ev(`(function(){var b=document.querySelector('.tab[data-view="${v}"]');if(b)b.click();return 'ok';})()`);await sleep(500);};
 const chat=async t=>{await ev(`(function(){var i=document.querySelector('#chatInput');i.value=${JSON.stringify(t)};document.querySelector('#chatSend').click();return 'ok';})()`);await sleep(2200);};
 const boot=async()=>{await nav(SITE+'/index.html',2600);};

 await vp(1180,919);await boot();
 await ev(`localStorage.setItem('sevt.ai',JSON.stringify({provider:'custom',apiKey:'test',model:'test',baseUrl:'http://127.0.0.1:${MOCK}/v1'}))`);
 await boot();
 await openTab('assistant');
 await chat('open assistant');
 await shot('ga03r1-command-success-1180x919');
 await chat('open nothing');
 await shot('ga03r1-command-failure-1180x919');

 // Manual YouTube click still requires Leave SEVT confirmation.
 await openTab('media');
 await ev(`(function(){var ts=[].slice.call(document.querySelectorAll('#mediaGrid .media-tile'));var t=ts.find(function(b){return /YouTube/.test(b.innerText)});if(t)t.click();return 'ok';})()`);
 await sleep(600);
 const conf=await ev(`(function(){var m=document.getElementById('confirmModal');return m&&!m.hidden;})()`);
 console.log('manual confirm visible =',conf);
 await shot('ga03r1-manual-leave-sevt-1180x919');
 await ev(`(function(){var b=document.getElementById('confirmCancel');if(b)b.click();return 'ok';})()`);await sleep(300);

 // Audio settings across reference viewports.
 for(const [w,h,n] of [[1180,919,'ga03r1-audio-settings-1180x919'],[1180,980,'ga03r1-audio-settings-1180x980'],[1920,1080,'ga03r1-audio-settings-1920x1080'],[390,844,'ga03r1-audio-settings-390x844'],[844,390,'ga03r1-audio-settings-844x390']]){
   await vp(w,h,w<900);await nav(SITE+'/index.html',1500);await openTab('settings');
   await ev(`(function(){var b=document.querySelector('[data-stab="ai"]');if(b)b.click();return 'ok';})()`);await sleep(700);
   await ev(`(function(){var p=document.getElementById('siniVolume');var c=p&&p.closest('.panel');if(c)c.scrollIntoView({block:'start'});return 'ok';})()`);await sleep(400);
   await shot(n);
 }
 ch.kill();srv.close();
})().catch(e=>{console.error(e);try{ch.kill()}catch{}try{srv.close()}catch{}process.exit(1)});
