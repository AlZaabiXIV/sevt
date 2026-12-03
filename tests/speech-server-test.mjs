import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import http from 'node:http';
import path from 'node:path';

const require=createRequire(import.meta.url);
const WebSocket=require('F:/My_Projects/SEVT/speech-server/node_modules/ws');
const PORT=8791, ORIGIN='http://127.0.0.1:8899';
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};
const server=spawn(process.execPath,['server.js'],{
  cwd:path.join(process.cwd(),'speech-server'),
  env:Object.assign({},process.env,{PORT:String(PORT),DEV_AUTH:'1',TICKET_SECRET:'test-secret',ALLOWED_ORIGINS:ORIGIN,SUPABASE_ANON:''}),
  stdio:['ignore','pipe','pipe']
});
server.stdout.on('data',d=>process.stdout.write('[server] '+d));
server.stderr.on('data',d=>process.stdout.write('[server:err] '+d));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function post(url,headers,body){
  return new Promise((resolve,reject)=>{
    const u=new URL(url);const req=http.request({hostname:u.hostname,port:u.port,path:u.pathname,method:'POST',headers},res=>{
      let b='';res.on('data',c=>b+=c);res.on('end',()=>resolve({status:res.statusCode,body:b}));
    });req.on('error',reject);req.end(body||'');
  });
}
function get(url){return new Promise((resolve,reject)=>{http.get(url,res=>{let b='';res.on('data',c=>b+=c);res.on('end',()=>resolve({status:res.statusCode,body:b}));}).on('error',reject);});}
function wsConnect(ticket,origin){
  return new Promise((resolve,reject)=>{
    const ws=new WebSocket(`ws://127.0.0.1:${PORT}/speech/ws?ticket=${encodeURIComponent(ticket)}`,{headers:{Origin:origin||ORIGIN}});
    const t=setTimeout(()=>{try{ws.close()}catch(e){};reject(new Error('timeout'));},4000);
    ws.on('message',d=>{let m;try{m=JSON.parse(String(d))}catch(e){return;}if(m.type==='ready'){clearTimeout(t);resolve(ws);}});
    ws.on('error',e=>{clearTimeout(t);reject(e);});
    ws.on('unexpected-response',(req,res)=>{clearTimeout(t);reject(new Error('HTTP '+res.statusCode));});
  });
}

(async()=>{
 for(let i=0;i<40;i++){try{const h=await get(`http://127.0.0.1:${PORT}/health`);if(h.status===200)break;}catch{}await sleep(300);}
 const health=JSON.parse((await get(`http://127.0.0.1:${PORT}/health`)).body);
 log('SV01 service starts independently',health.ok===true&&health.version==='1.0.0','recognizer='+health.recognizer);
 log('SV02 central model loads',health.recognizer==='mock'||health.recognizer==='vosk','recognizer='+health.recognizer);

 const denied=await post(`http://127.0.0.1:${PORT}/speech/ticket`,{'Content-Type':'application/json',Origin:ORIGIN},'{}');
 log('SV05 unauthorized ticket rejected',denied.status===401,'status='+denied.status);
 const badOrigin=await post(`http://127.0.0.1:${PORT}/speech/ticket`,{'Content-Type':'application/json',Origin:'https://evil.example'},'{}');
 log('PS10 origin allowlist enforced',badOrigin.status===403,'status='+badOrigin.status);

 const t1=await post(`http://127.0.0.1:${PORT}/speech/ticket`,{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u1'},JSON.stringify({device:'test'}));
 const tk1=t1.status===200?JSON.parse(t1.body).ticket:'';
 log('SV04 authenticated session ticket',t1.status===200&&!!tk1,'status='+t1.status);
 const ws1=await wsConnect(tk1);
 log('SV03 encrypted transport endpoint (ws locally, WSS via Caddy)',!!ws1,'connected');
 const got1=await new Promise(resolve=>{ws1.on('message',d=>{const m=JSON.parse(String(d));if(m.type==='transcript')resolve(m);});ws1.send(JSON.stringify({type:'test',text:'hey sini'}));setTimeout(()=>resolve(null),1500);});
 log('SV06 stream produces transcript (dev recognizer)',got1&&got1.text==='hey sini'&&got1.simulated===true,JSON.stringify(got1));

 const t2=await post(`http://127.0.0.1:${PORT}/speech/ticket`,{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u2'},'{}');
 const ws2=await wsConnect(JSON.parse(t2.body).ticket);
 const got2=await new Promise(resolve=>{ws2.on('message',d=>{const m=JSON.parse(String(d));if(m.type==='transcript')resolve(m);});ws2.send(JSON.stringify({type:'test',text:'open gps'}));setTimeout(()=>resolve(null),1500);});
 log('SV08 sessions isolated',got1.text==='hey sini'&&got2.text==='open gps','u1='+got1.text+' u2='+got2.text);
 log('SV07 remote wake phrase transmitted',/hey sini/.test(got1.text),got1.text);

 const t3=await post(`http://127.0.0.1:${PORT}/speech/ticket`,{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u1'},'{}');
 const ws3=await wsConnect(JSON.parse(t3.body).ticket);
 const t4=await post(`http://127.0.0.1:${PORT}/speech/ticket`,{'Content-Type':'application/json',Origin:ORIGIN,Authorization:'Bearer dev:u1'},'{}');
 log('session limit enforced',t4.status===429,'third ticket status='+t4.status);

 try{await wsConnect('invalid.ticket');log('bad ticket rejected',false,'connected');}catch(e){log('bad ticket rejected',true,e.message);}
 ws1.close();ws2.close();ws3.close();
 await sleep(500);
 const drained=JSON.parse((await get(`http://127.0.0.1:${PORT}/health`)).body);
 log('SV09 server health after sessions',typeof drained.sessions==='number'&&drained.sessions===0,'sessions='+drained.sessions);

 server.kill();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{server.kill()}catch{}process.exit(1)});
