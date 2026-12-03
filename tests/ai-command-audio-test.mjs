import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK=9494, SITE='http://127.0.0.1:8899';
const S={calls:0,bad:0};
const srv=http.createServer((q,r)=>{
  r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');r.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}
  if(q.method!=='POST'||q.url.indexOf('/v1/chat/completions')!==0){r.statusCode=404;return r.end();}
  let b='';q.on('data',c=>b+=c);q.on('end',()=>{
    const body=JSON.parse(b||'{}');S.calls++;
    if(!body.messages.some(x=>x.role==='tool')){
      const t=((body.messages.filter(x=>x.role==='user').pop()||{}).content||'').toLowerCase();
      const app=t.indexOf('nothing')!==-1?'nonsense':'settings';
      return r.end(JSON.stringify({choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'c'+S.calls,type:'function',function:{name:'open_app',arguments:JSON.stringify({app:app})}}]}}]}));
    }
    const asst=body.messages.filter(x=>x.role==='assistant').pop();const tc=asst&&asst.tool_calls&&asst.tool_calls[0];
    if(!tc||tc.type!=='function'||!tc.function){S.bad++;r.statusCode=400;return r.end('{"error":{"message":"bad tool call"}}');}
    r.end(JSON.stringify({choices:[{message:{role:'assistant',content:'Done.'}}]}));
  });
});srv.listen(MOCK,'127.0.0.1');
const C='C:/Program Files/Google/Chrome/Application/chrome.exe',P=9387,D=path.join(process.cwd(),'.vgcmd');fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(C,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${P}`,`--user-data-dir=${D}`,'--window-size=1280,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(x=>setTimeout(x,ms));let ws,id=0;const pend=new Map();
function send(m,p={}){return new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});}
async function ev(x){const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});const r=m.result&&m.result.result;return r?r.value:undefined;}
async function nav(u,w){await send('Page.navigate',{url:u});await sleep(w);}
async function shot(n){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data)fs.writeFileSync(path.join(process.cwd(),'DONE','screenshots',n+'.png'),Buffer.from(m.result.data,'base64'));}
const R=[];function log(i,ok,e){R.push({id:i,s:ok?'PASS':'FAIL',e});console.log(`[${ok?'PASS':'FAIL'}] ${i} :: ${e}`);}
(async()=>{
 for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${P}/json/version`);if(r.ok)break;}catch{}await sleep(400);}
 const list=await(await fetch(`http://127.0.0.1:${P}/json`)).json();ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await nav(SITE+'/index.html',1200);
 await ev(`localStorage.setItem('sevt.ai',JSON.stringify({provider:'custom',apiKey:'test',model:'test',baseUrl:'http://127.0.0.1:${MOCK}/v1'}))`);
 await nav(SITE+'/index.html',1600);
 await ev(`(function(){var b=document.querySelector('.tab[data-view="assistant"]');if(b)b.click();return 'ok';})()`);await sleep(600);
 await ev(`(function(){var i=document.querySelector('#chatInput');i.value='open settings';var b=document.querySelector('#chatSend');b.click();return 'ok';})()`);await sleep(2500);
 const settings=await ev(`(function(){var v=document.getElementById('view-settings');var m=document.getElementById('confirmModal');return {view:v&&!v.hidden,confirm:m&&!m.hidden,log:(document.querySelector('#chatLog')||{}).innerText};})()`);
 log('CR08 open settings resolved',!!settings&&settings.view===true,'view='+(settings?settings.view:'?'));
 log('CF04 AI bypasses confirmation',!!settings&&settings.confirm===false,'confirm='+(settings?settings.confirm:'?'));
 await ev(`(function(){var b=document.querySelector('.tab[data-view="assistant"]');if(b)b.click();return 'ok';})()`);await sleep(500);
 await ev(`(function(){var i=document.querySelector('#chatInput');i.value='open nothing';var b=document.querySelector('#chatSend');b.click();return 'ok';})()`);await sleep(2500);
 const unk=await ev(`(function(){var l=document.querySelector('#chatLog');return l?l.innerText:'';})()`);
 log('CR12 unknown app reports failure',/couldn.t find/i.test(unk||'')&&!/Done\./.test(unk||''),(unk||'').slice(-120));
 log('AF09 tool structure',S.bad===0,'bad='+S.bad);
 await ev(`(function(){var b=document.querySelector('.tab[data-view="settings"]');if(b)b.click();return 'ok';})()`);await sleep(400);
 await ev(`(function(){var b=document.querySelector('[data-stab="ai"]');if(b)b.click();return 'ok';})()`);await sleep(400);
 const ui=await ev(`(function(){return {on:!!document.querySelector('#siniOn'),vol:!!document.querySelector('#siniVolume'),prev:!!document.querySelector('#siniPrevAct'),val:(document.querySelector('#siniVolume')||{}).value};})()`);
 log('ST01/ST05 audio controls present',!!ui&&ui.on&&ui.vol&&ui.prev,'volume='+(ui?ui.val:'?'));
 await ev(`(function(){var v=document.querySelector('#siniVolume');v.value='35';v.dispatchEvent(new Event('input',{bubbles:true}));v.dispatchEvent(new Event('change',{bubbles:true}));return 'ok';})()`);await sleep(300);
 const cfg=await ev(`localStorage.getItem('sevt.siniAudio')`);
 log('ST11 audio preference persists',!!cfg&&/\"volume\":35/.test(cfg),String(cfg));
 await ev(`(function(){var b=document.querySelector('#siniPrevAct');if(b)b.click();var c=document.querySelector('#siniPrevDeact');if(c)c.click();var d=document.querySelector('#siniPrevErr');if(d)d.click();return 'ok';})()`);await sleep(500);
 const mic=await ev(`(function(){return {chat:document.querySelector('#chatInput')?document.querySelector('#chatInput').value:'',listening:!!document.querySelector('.listening'),toast:(document.getElementById('toast')||{}).textContent};})()`);
 log('ST10 preview does not activate microphone',!!mic&&!mic.listening,'listening='+(mic?mic.listening:'?'));
 log('ST07/08/09 previews do not submit commands',!!mic&&mic.chat===''&&!/App not found|Opening/i.test(mic.toast||''),'toast='+(mic?mic.toast:'?'));

 await ev(`(function(){var b=document.querySelector('#siniOff');if(b)b.click();return 'ok';})()`);await sleep(400);
 const off=await ev(`JSON.parse(localStorage.getItem('sevt.siniAudio')||'{}').enabled`);
 log('ST01 master off persists',off===false,'enabled='+off);
 await ev(`(function(){var b=document.querySelector('#siniOn');if(b)b.click();return 'ok';})()`);await sleep(300);
 const on=await ev(`JSON.parse(localStorage.getItem('sevt.siniAudio')||'{}').enabled`);
 log('ST01 master on persists',on===true,'enabled='+on);

 await ev(`(function(){document.querySelector('[data-sini-toggle="activation"]').click();return 'ok';})()`);await sleep(350);
 const act=await ev(`JSON.parse(localStorage.getItem('sevt.siniAudio')||'{}').activation`);
 log('ST02 activation toggle persists',act===false,'activation='+act);
 await ev(`(function(){document.querySelector('[data-sini-toggle="activation"]').click();document.querySelector('[data-sini-toggle="error"]').click();return 'ok';})()`);await sleep(400);
 const errSnd=await ev(`JSON.parse(localStorage.getItem('sevt.siniAudio')||'{}').error`);
 log('ST04 error toggle persists',errSnd===false,'error='+errSnd);
 await shot('ga03r1-ai-audio-settings-1180x919');
 ch.kill();srv.close();console.log('SUMMARY',R.length,'checks,',R.filter(x=>x.s==='FAIL').length,'FAIL');
})().catch(e=>{console.error(e);try{ch.kill()}catch{}try{srv.close()}catch{}process.exit(1)});
