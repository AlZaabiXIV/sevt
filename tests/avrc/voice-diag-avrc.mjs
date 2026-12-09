import { spawn } from 'node:child_process';
const APP='http://127.0.0.1:8899/index.html', PORT=9479;
let pass=0, fail=0; const obs=[];
const log=(id,ok,ev)=>{obs.push({id,ok:!!ok,evidence:String(ev).slice(0,400)}); if(ok){pass++;console.log('[PASS] '+id+' :: '+ev);}else{fail++;console.log('[FAIL] '+id+' :: '+ev);}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p}))});
const ev=async e=>{const m=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true}); if(m.result&&m.result.exceptionDetails) return {__err:(m.result.exceptionDetails.exception||{}).description}; return m.result&&m.result.result?m.result.result.value:undefined;};
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,'--user-data-dir=F:/My_Projects/SEVT/.vs039r2-diag','--window-size=1440,900','about:blank'],{stdio:'ignore'});
(async()=>{
  for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)break;}catch{} await sleep(400);}
  const l=await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate',{url:APP}); await sleep(1200);
  await ev(`localStorage.clear(); localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'a@b.c'}}));`);
  await send('Page.navigate',{url:APP}); await sleep(3500);
  await ev(`(function(){var t=document.querySelector('.tab[data-view="settings"]'); if(t)t.click();})()`); await sleep(700);
  await ev(`(function(){var b=document.querySelector('[data-stab="ai"]'); if(b)b.click();})()`); await sleep(900);
  const card=await ev(`(function(){var all=document.body.innerText;return {has:/Voice Diagnostics/.test(all), copy:!!document.getElementById('vdCopy'), exportBtn:!!document.getElementById('vdExport'), readiness:/Command readiness/.test(all), realtime:/Realtime/.test(all)};})()`);
  log('VD-01 the Voice Diagnostics panel is reachable without developer tools', card&&card.has&&card.copy&&card.exportBtn, JSON.stringify(card));
  log('VD-02 it reports readiness and transport state', card&&card.readiness&&card.realtime, JSON.stringify(card));
  const exported=await ev(`(function(){var d=window.SEVT_ITDM?{id:window.SEVT_ITDM.id(),ready:window.SEVT_ITDM.ready()}:null;return {has:!!d, ready:d&&d.ready};})()`);
  log('VD-03 the browser exposes its own registration state', exported&&exported.has===true, JSON.stringify(exported));
  console.log(`SUMMARY ${pass+fail} checks, ${fail} FAIL`);
  chrome.kill(); process.exit(fail?1:0);
})().catch(e=>{console.error(e);chrome.kill();process.exit(1);});
