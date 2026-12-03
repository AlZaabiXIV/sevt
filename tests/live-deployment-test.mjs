import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const SITE='https://alzaabixiv.github.io/sevt', PLEXLA=SITE+'/apps/plexla.html?v=29';
const SBKEY='sb-hambdrilihbarknynxic-auth-token';
const SESSION=JSON.stringify({access_token:'fake',refresh_token:'r',user:{id:'u1',email:'owner@example.com',user_metadata:{username:'Sinistero'}}});
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe', PORT=9384, dir=path.join(process.cwd(),'.vglive');
fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const chrome=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${dir}`,'--window-size=1280,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0;const pending=new Map();
function send(m,p={}){return new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});}
async function ev(x){const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});const r=m.result&&m.result.result;return r?r.value:undefined;}
async function nav(u,w=3000){await send('Page.navigate',{url:u});await sleep(w);}
async function shot(n){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data)fs.writeFileSync(path.join(process.cwd(),'DONE','screenshots',n+'.png'),Buffer.from(m.result.data,'base64'));}
const R=[];function log(i,ok,e){R.push({id:i,s:ok?'PASS':'FAIL',e});console.log(`[${ok?'PASS':'FAIL'}] ${i} :: ${e}`);}
(async()=>{
 for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)break;}catch{}await sleep(400);}
 const list=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();
 ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await nav(SITE+'/index.html',2500);
 const ver=await ev(`(function(){var s=document.querySelector('script[src*="main.js"]');return s?s.src:null;})()`);
 log('DR03 Live SEVT loads v50',/main\.js\?v=50/.test(ver||''),String(ver));
 await ev(`localStorage.setItem(${JSON.stringify(SBKEY)},${JSON.stringify(SESSION)});localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}));localStorage.removeItem('plexla.connector.dev');localStorage.removeItem('plexla.bridge')`);
 await nav(PLEXLA,6000);
 const cfg=await ev(`window.SEVT_CONNECTOR_CONFIG?window.SEVT_CONNECTOR_CONFIG.endpoint:null`);
 log('DR03 Live endpoint is production',cfg==='https://plexla-sinistero.duckdns.org',String(cfg));
 const name=await ev(`document.querySelector('#accountName')?document.querySelector('#accountName').textContent:null`);
 log('AU02 Live identity is Sinistero, not Guest',name==='Sinistero',String(name));
 const text=await ev(`document.body.innerText`);
 log('PT08 Live frontend does not show unconfigured state',!/Media connector not configured/.test(text||''),'unconfigured='+/Media connector not configured/.test(text||''));
 const auth=/Authentication required|Authorization unavailable/.test(text||'');
 log('PT03/PT08 Live production endpoint returns auth challenge',auth,'authChallenge='+auth);
 log('AU03 Live restricted overlay not shown for fake session',await ev(`(function(){var o=document.querySelector('#restrictedOverlay');return !o||o.hidden;})()`),'not restricted');
 await shot('ga03-live-production-endpoint-1180x919');
 chrome.kill();console.log('SUMMARY',R.length,'checks,',R.filter(x=>x.s==='FAIL').length,'FAIL');
 if(R.some(x=>x.s==='FAIL'))process.exitCode=1;
})().catch(e=>{console.error(e);try{chrome.kill()}catch{}process.exit(1)});
