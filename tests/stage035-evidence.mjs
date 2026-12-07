import { spawn } from 'node:child_process'; import fs from 'node:fs';
const SITE='http://127.0.0.1:8899',PORT=9431,OUT='DONE/screenshots/stage035';
fs.mkdirSync(OUT,{recursive:true});
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe', dir='F:/My_Projects/SEVT/.vs035-ev';
fs.rmSync(dir,{recursive:true,force:true}); fs.mkdirSync(dir,{recursive:true});
const c=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${dir}`,'--window-size=1920,1140','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms)); let ws,id=0; const pend=new Map();
const send=(m,p={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p}))});
const ev=async e=>{const m=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return m.result?.result?.value};
const shot=async n=>{const m=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`${OUT}/${n}.png`,Buffer.from(m.result.data,'base64'));console.log('shot',n)};
(async()=>{for(let i=0;i<60;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)break}catch{}await sleep(300)}
const l=await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}}});
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:SITE+'/index.html'});await sleep(1000);
await ev(`localStorage.clear();localStorage.setItem('sevt.deviceKey','ev35');localStorage.setItem('sb-hambdrilihbarknynxic-auth-token',JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'u@e.com'}}));`);
await send('Page.navigate',{url:SITE+'/index.html'});await sleep(3200);
for(const [w,h] of [[1920,1140],[1180,980],[1920,1079],[1180,919]]){
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await ev(`(function(){
    window.SEVT_AI_HUB_BRIDGE={invoke:function(a,d){ if(a==='list')return Promise.resolve({ok:true,data:{ok:true,configs:[{id:'c1',name:'OpenRouter',provider:'openrouter',model:'anthropic/claude-3.5-sonnet',active:true}]}}); if(a==='save')return Promise.resolve({ok:true,data:{ok:true,id:'c1'}}); if(a==='test')return Promise.resolve({ok:true,data:{ok:true,result:{latencyMs:321}}}); if(a==='balance')return Promise.resolve({ok:true,data:{ok:false,reason:'Balance unavailable through this API'}}); if(a==='activate')return Promise.resolve({ok:true,data:{ok:true}}); return Promise.resolve({ok:true,data:{ok:true}}); },applied:function(){}};
    document.querySelector('.tab[data-view="settings"]').click();
  })()`);await sleep(500);
  await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(700);
  await shot(`uaih-three-field-${w}x${h}`);
  await ev(`document.getElementById('aihProviderBtn').click()`);await sleep(400);
  await shot(`uaih-provider-picker-${w}x${h}`);
  await ev(`document.querySelector('.aih-x').click()`);await sleep(200);
}
console.log('done');c.kill();process.exit(0)})().catch(e=>{console.error(e);c.kill();process.exit(1)});
