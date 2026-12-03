import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK=9498, SITE='http://127.0.0.1:8899';
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};
function appFor(t){
  t=t.toLowerCase();
  if(t.includes('youtube'))return 'youtube';
  if(/gps|navigation|navigate|maps/.test(t))return 'gps';
  if(/ev car|\bcar\b|vehicle/.test(t))return 'car';
  if(/home/.test(t))return 'home';
  if(/settings|preferences/.test(t))return 'settings';
  return 'nonsense';
}
const srv=http.createServer((q,r)=>{
  r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');r.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}
  let b='';q.on('data',c=>b+=c);q.on('end',()=>{
    const m=JSON.parse(b||'{}').messages||[];
    if(!m.some(x=>x.role==='tool')){
      const t=((m.filter(x=>x.role==='user').pop()||{}).content||'');
      return r.end(JSON.stringify({choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'c1',type:'function',function:{name:'open_app',arguments:JSON.stringify({app:appFor(t)})}}]}}]}));
    }
    let say='Done.';try{say=JSON.parse(m[m.length-1].content).message||say;}catch{}
    r.end(JSON.stringify({choices:[{message:{role:'assistant',content:say}}]}));
  });
});srv.listen(MOCK,'127.0.0.1');
const C='C:/Program Files/Google/Chrome/Application/chrome.exe',P=9394,D=path.join(process.cwd(),'.vgyx');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(C,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${P}`,`--user-data-dir=${D}`,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(x=>setTimeout(x,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
async function ev(x){const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});const r=m.result&&m.result.result;return r?r.value:undefined;}
async function nav(u,w){await send('Page.navigate',{url:u});await sleep(w);}
async function ask(t){await ev(`(function(){var b=document.querySelector('.tab[data-view="assistant"]');if(b)b.click();return 'ok';})()`);await sleep(450);
  await ev(`(function(){var i=document.querySelector('#chatInput');i.value=${JSON.stringify(t)};document.querySelector('#chatSend').click();return 'ok';})()`);}
(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${P}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${P}/json`)).json();
 ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await nav(SITE+'/index.html',1400);
 await ev(`localStorage.setItem('sevt.ai',JSON.stringify({provider:'custom',apiKey:'t',model:'t',baseUrl:'http://127.0.0.1:${MOCK}/v1'}))`);

 // CR03 / Section 20: ten identical YouTube commands.
 let ok=0, notFound=0, confirms=0;
 for(let i=1;i<=10;i++){
   await nav(SITE+'/index.html',1500);
   await ask('open youtube');
   let dest=null,toast='',conf=false;
   for(let s=0;s<40;s++){
     const st=await ev(`(function(){var t=document.getElementById('toast');var m=document.getElementById('confirmModal');return {h:location.hostname,p:location.pathname,t:t?t.textContent:'',ts:t?t.classList.contains('show'):false,c:m?!(m.hidden):false};})()`);
     if(st){if(st.c)conf=true;if(st.ts&&st.t)toast=st.t;if(/youtube\.com$/.test(st.h)){dest=st.h+st.p;break;}}
     await sleep(150);
   }
   const good=!!dest&&!/App not found/i.test(toast);
   if(good)ok++; if(/App not found/i.test(toast))notFound++; if(conf)confirms++;
   console.log(`attempt ${i}: dest=${dest} toast="${toast}" confirm=${conf}`);
 }
 log('CR03 Ten identical YouTube commands dispatch',ok===10,`${ok}/10 dispatched`);
 log('CR03b No "App not found" on repeated commands',notFound===0,`notFound=${notFound}`);
 log('CF04/CR14 No confirmation and no duplicate listeners',confirms===0,`confirm=${confirms}`);

 // Alias and view resolution.
 const alias=[['open GPS','view-navigate'],['open navigation','view-navigate'],['open EV Car','view-car'],['open vehicle','view-car'],['go home','view-home'],['open preferences','view-settings']];
 let aliasOk=0;
 for(const [cmd,view] of alias){
   await nav(SITE+'/index.html',1400);
   await ask(cmd);
   await sleep(1200);
   const r=await ev(`(function(){var v=document.getElementById(${JSON.stringify(view)});var t=document.getElementById('toast');return {vis:v?!(v.hidden):false,toast:t&&t.classList.contains('show')?t.textContent:''};})()`);
   const good=!!r&&r.vis===true&&!/App not found/i.test(r.toast||'');
   if(good)aliasOk++;
   console.log(`alias "${cmd}" -> ${view}: vis=${r?r.vis:'?'} toast="${r?r.toast:''}"`);
 }
 log('CR04/CR05/CR06/CR07 Alias and view resolution',aliasOk===alias.length,`${aliasOk}/${alias.length}`);

 ch.kill();srv.close();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{ch.kill()}catch{}try{srv.close()}catch{}process.exit(1)});
