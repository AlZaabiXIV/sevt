import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const require=createRequire(import.meta.url);
const WebSocket=require('F:/My_Projects/SEVT/speech-server/node_modules/ws');
const VOSK_MODEL='F:/My_Projects/SEVT/speech-server/models/vosk-model-small-en-us-0.15';
const AUDIO='F:/My_Projects/SEVT/DONE/audio';
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ORIGIN='http://127.0.0.1:8899';

function start(port,dev){
  const p=spawn('python',['server.py'],{cwd:path.join(process.cwd(),'speech-server'),env:Object.assign({},process.env,{
    PORT:String(port),DEV_AUTH:dev?'1':'0',TICKET_SECRET:'test-secret',ALLOWED_ORIGINS:ORIGIN,
    SUPABASE_ANON:'',VOSK_MODEL,TICKET_TTL_MS:'1500'}),stdio:['ignore','pipe','pipe']});
  p.stdout.on('data',d=>process.stdout.write('[py] '+d));
  p.stderr.on('data',d=>process.stdout.write('[py:err] '+d));
  return p;
}
function get(url){return new Promise((resolve,reject)=>{http.get(url,res=>{let b='';res.on('data',c=>b+=c);res.on('end',()=>resolve({status:res.statusCode,body:b}));}).on('error',reject);});}
function post(url,headers,body){return new Promise((resolve,reject)=>{const u=new URL(url);const req=http.request({hostname:u.hostname,port:u.port,path:u.pathname,method:'POST',headers},res=>{let b='';res.on('data',c=>b+=c);res.on('end',()=>resolve({status:res.statusCode,body:b}));});req.on('error',reject);req.end(body||'');});}
function wsConnect(port,ticket,origin){
  return new Promise((resolve,reject)=>{
    const ws=new WebSocket(`ws://127.0.0.1:${port}/speech/ws?ticket=${encodeURIComponent(ticket)}`,{headers:{Origin:origin||ORIGIN}});
    const t=setTimeout(()=>{try{ws.close()}catch(e){};reject(new Error('timeout'));},6000);
    ws.on('message',d=>{let m;try{m=JSON.parse(String(d))}catch(e){return;}if(m.type==='ready'){clearTimeout(t);resolve(ws);}});
    ws.on('error',e=>{clearTimeout(t);reject(e);});
    ws.on('unexpected-response',(req,res)=>{clearTimeout(t);reject(new Error('HTTP '+res.statusCode));});
  });
}
async function sendAudio(ws,file){
  const buf=fs.readFileSync(path.join(AUDIO,file));
  for(let i=0;i<buf.length;i+=4096){ ws.send(buf.slice(i,i+4096)); await sleep(3); }
  ws.send(Buffer.alloc(32000)); // 1s silence to flush final result
  const texts=[];let finals=[];
  const onMsg=d=>{let m;try{m=JSON.parse(String(d))}catch(e){return;}if(m.type==='transcript'){texts.push(m.text);if(m.isFinal)finals.push(m.text);}};
  ws.on('message',onMsg);
  await sleep(2500);
  ws.off('message',onMsg);
  return {last:texts[texts.length-1]||'',final:finals.filter(x=>x).pop()||''};
}

(async()=>{
 const srv=start(8793,true);
 const prod=start(8794,false);
 for(let i=0;i<50;i++){try{const h=await get('http://127.0.0.1:8793/health');if(h.status===200)break;}catch{}await sleep(300);}
 for(let i=0;i<50;i++){try{const h=await get('http://127.0.0.1:8794/health');if(h.status===200)break;}catch{}await sleep(300);}
 const health=JSON.parse((await get('http://127.0.0.1:8793/health')).body);
 log('SV01/SV02 real Vosk model loaded',health.recognizer==='vosk'&&health.ok===true,JSON.stringify(health));
 const prodHealth=JSON.parse((await get('http://127.0.0.1:8794/health')).body);
 log('production recognizer ready',prodHealth.recognizer==='vosk',JSON.stringify(prodHealth));

 const denied=await post('http://127.0.0.1:8793/speech/ticket',{'Content-Type':'application/json',Origin:ORIGIN},'{}');
 log('SC01/SC02 auth required',denied.status===401,'status='+denied.status);
 const badOrigin=await post('http://127.0.0.1:8793/speech/ticket',{'Content-Type':'application/json',Origin:'https://evil.example'},'{}');
 log('SC05 origin rejected',badOrigin.status===403,'status='+badOrigin.status);
 const prodDev=await post('http://127.0.0.1:8794/speech/ticket',{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u1'},'{}');
 log('production rejects dev auth',prodDev.status===401,'status='+prodDev.status);

 const t1=await post('http://127.0.0.1:8793/speech/ticket',{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u1'},'{}');
 const tk1=JSON.parse(t1.body).ticket;
 const ws1=await wsConnect(8793,tk1);
 log('SV04 ticket upgrade + ready',!!ws1,'connected');
 const rec1=await sendAudio(ws1,'hey_sunny.raw');
 log('SV03/SV06 real audio decoded',/hey sunny/i.test(rec1.final||rec1.last),JSON.stringify(rec1));

 const t2=await post('http://127.0.0.1:8793/speech/ticket',{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u2'},'{}');
 const ws2=await wsConnect(8793,t2&&JSON.parse(t2.body).ticket);
 const rec2=await sendAudio(ws2,'hi_nova.raw');
 log('SV06 two sessions isolated',!!ws2&&/hi nova/i.test(rec2.final||rec2.last),JSON.stringify(rec2));

 // Replay same ticket
 let replayRejected=false;
 try{await wsConnect(8793,tk1);}catch(e){replayRejected=/401/.test(e.message);}
 log('SC04 replay rejected',replayRejected,'replay');

 // Test-text injection with real Vosk
 const testReply=await new Promise(resolve=>{ws1.once('message',d=>{try{const m=JSON.parse(String(d));if(m.type==='error'||m.type==='transcript')resolve(m);}catch(e){}});ws1.send(JSON.stringify({type:'test',text:'hey sini'}));setTimeout(()=>resolve(null),1500);});
 log('SV08 mock text rejected in real mode',testReply&&testReply.type==='error','reply='+JSON.stringify(testReply));

 // Expired ticket
 const t3=await post('http://127.0.0.1:8793/speech/ticket',{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u2'},'{}');
 await sleep(1800);
 let expiredRejected=false;
 try{await wsConnect(8793,JSON.parse(t3.body).ticket);}catch(e){expiredRejected=/401/.test(e.message);}
 log('SC03 expired ticket rejected',expiredRejected,'expired');

 // Session limit (u1 has one open; open one more then third ticket 429)
 const t4=await post('http://127.0.0.1:8793/speech/ticket',{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u1'},'{}');
 const ws3=await wsConnect(8793,t4&&JSON.parse(t4.body).ticket);
 const t5=await post('http://127.0.0.1:8793/speech/ticket',{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u1'},'{}');
 log('session limit enforced',t5.status===429,'status='+t5.status);
 ws1.close();ws2.close();ws3.close();
 await sleep(800);
 const drained=JSON.parse((await get('http://127.0.0.1:8793/health')).body);
 log('sessions released',drained.sessions===0,'sessions='+drained.sessions);

 srv.kill();prod.kill();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{srv.kill()}catch{}try{prod.kill()}catch{}process.exit(1)});
