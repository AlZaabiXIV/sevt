import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899', CONN=9503;
const meta=(k,t,title,x)=>Object.assign({ratingKey:String(k),key:'/library/metadata/'+k,type:t,title},x||{});
const DB={
 '100':meta(100,'movie','Interstellar',{year:2014,Media:[{id:1,videoResolution:'1080',Part:[{key:'/library/parts/100/file.mp4'}]}]}),
 '200':meta(200,'movie','Ghost',{year:2026,Media:[{id:1,videoResolution:'1080',Part:[{key:'/library/parts/200/file.mp4'}]}]}),
 '201':meta(201,'movie','Ghost',{year:1992,viewOffset:120000,Media:[{id:1,videoResolution:'1080',Part:[{key:'/library/parts/201/file.mp4'}]}]}),
 '300':meta(300,'track','Ghost',{grandparentTitle:'Justin Bieber',Media:[{id:1,Part:[{key:'/library/parts/300/file.mp3'}]}]}),
 '500':meta(500,'movie','Dune',{year:2021,Media:[{id:1,title:'Theatrical',Part:[{key:'/library/parts/500/a.mp4'}]},{id:2,title:'Extended',Part:[{key:'/library/parts/500/b.mp4'}]}]})
};
const srv=http.createServer((q,r)=>{
 r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','Authorization, Accept, Content-Type');r.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');
 if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}
 const u=new URL(q.url,'http://x'),p=u.pathname;let out={MediaContainer:{Metadata:[]}};
 if(p==='/plex/library/sections')out={MediaContainer:{Directory:[{key:'1',type:'movie',title:'Movies'},{key:'2',type:'show',title:'TV'}]}};
 else if(p==='/plex/hubs/search'){const qq=(u.searchParams.get('query')||'').toLowerCase();let it=[];if(qq.includes('interstellar'))it=[DB['100']];else if(qq.includes('ghost'))it=[DB['200'],DB['201'],DB['300']];else if(qq.includes('dune'))it=[DB['500']];out={MediaContainer:{Hub:[{Metadata:it}]}};}
 else if(/^\/plex\/library\/metadata\/([^/]+)$/.test(p)){const k=p.split('/')[4];out=DB[k]?{MediaContainer:{Metadata:[DB[k]]}}:{MediaContainer:{Metadata:[]}};}
 r.setHeader('Content-Type','application/json');r.end(JSON.stringify(out));
});srv.listen(CONN,'127.0.0.1');
const psrv=http.createServer((q,r)=>{r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');r.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}let b='';q.on('data',c=>b+=c);q.on('end',()=>{r.end(JSON.stringify({choices:[{message:{role:'assistant',content:'My name is Sini, your intelligent assistant within SEVT.'}}]}));});});psrv.listen(9504,'127.0.0.1');

const C='C:/Program Files/Google/Chrome/Application/chrome.exe',P=9405,D=path.join(process.cwd(),'.vgev4');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(C,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${P}`,`--user-data-dir=${D}`,'--window-size=1400,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(x=>setTimeout(x,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return m.result&&m.result.result?m.result.result.value:undefined;};
const nav=async(u,w)=>{await send('Page.navigate',{url:u});await sleep(w);};
async function shot(n){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data){fs.writeFileSync(path.join(process.cwd(),'DONE','screenshots',n+'.png'),Buffer.from(m.result.data,'base64'));console.log('shot',n);}}
const SB='sb-hambdrilihbarknynxic-auth-token';
const SESSION=JSON.stringify({access_token:'fake',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+86400,expires_in:86400,token_type:'bearer',user:{id:'u1',email:'owner@example.com',user_metadata:{username:'Sinistero'}}});
const INIT=`
Object.defineProperty(HTMLMediaElement.prototype,'paused',{get:function(){return this.__p!==false;},configurable:true});
Object.defineProperty(HTMLMediaElement.prototype,'duration',{get:function(){return 6660;},configurable:true});
Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{get:function(){return this.__t||0;},set:function(v){this.__t=v;},configurable:true});
HTMLMediaElement.prototype.play=function(){this.__p=false;this.dispatchEvent(new Event('playing'));return Promise.resolve();};
HTMLMediaElement.prototype.pause=function(){this.__p=true;this.dispatchEvent(new Event('pause'));};
HTMLMediaElement.prototype.load=function(){};`;
const fakeHls=`window.Hls=function(){this.h={};};window.Hls.isSupported=function(){return true;};window.Hls.Events={MANIFEST_PARSED:'mp',ERROR:'err'};window.Hls.ErrorTypes={NETWORK_ERROR:'n',MEDIA_ERROR:'m',OTHER_ERROR:'o'};window.Hls.prototype.loadSource=function(){var s=this;setTimeout(function(){if(s.h.mp)s.h.mp();},40);};window.Hls.prototype.attachMedia=function(){};window.Hls.prototype.on=function(e,cb){this.h[e]=cb;};window.Hls.prototype.destroy=function(){};window.Hls.prototype.startLoad=function(){};window.Hls.prototype.recoverMediaError=function(){};`;

const openAssistant=async()=>{await ev(`document.querySelector('.tab[data-view="assistant"]').click()`);await sleep(400);};
const ask=async t=>{await ev(`(function(){var i=document.querySelector('#chatInput');i.value=${JSON.stringify(t)};document.querySelector('#chatSend').click();})()`);await sleep(1000);};

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${P}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${P}/json`)).json();ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');
 await send('Fetch.enable',{patterns:[{urlPattern:'*hls.min.js*',requestStage:'Request'}]});
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method==='Fetch.requestPaused'){const u2=m.params.request.url;if(u2.indexOf('hls.min.js')!==-1)send('Fetch.fulfillRequest',{requestId:m.params.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/javascript'}],body:Buffer.from(fakeHls).toString('base64')}).catch(()=>{});else send('Fetch.continueRequest',{requestId:m.params.requestId}).catch(()=>{});}});
 await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 const vp=(w,h,m)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!m});
 await vp(1180,919,false);
 await nav(SITE+'/index.html',1600);
 await ev(`localStorage.setItem(${JSON.stringify(SB)},${JSON.stringify(SESSION)});localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture');localStorage.setItem('sevt.media.endpoint','http://127.0.0.1:${CONN}');localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${CONN}');localStorage.setItem('sevt.ai',JSON.stringify({provider:'custom',apiKey:'t',model:'t',baseUrl:'http://127.0.0.1:9504/v1'}))`);
 await nav(SITE+'/index.html',1800);

 // Global dock on SEVT
 await ev(`document.querySelector('#siniDockBtn').click()`);await sleep(400);
 await shot('ga04-sini-dock-sevt-1180x919');

 // Clarifications
 await ev(`document.querySelector('#siniPanel').hidden=true`);
 await openAssistant();
 await ask('play ghost');
 await shot('ga04-clarify-movie-song-1180x919');
 await ask('the movie');
 await shot('ga04-clarify-year-1180x919');

 // Fresh page: trailer confirmation and cancellation without executing playback.
 await nav(SITE+'/index.html',1500);
 await openAssistant();
 await ask('play ghost trailer');
 await ask('2026');
 await shot('ga04-trailer-confirm-1180x919');
 await ev(`(function(){var i=document.querySelector('#chatInput');i.value='cancel';document.querySelector('#chatSend').click();return 'clicked';})()`);
 await sleep(300);
 await sleep(900);
 await shot('ga04-cancelled-1180x919');

 // PLEXLA player + bar (Interstellar handoff)
 await ask('play interstellar in plexla');
 await sleep(2400);
 await ev(`document.querySelector('#siniPlexBtn').click()`);await sleep(400);
 await shot('ga04-player-and-sini-plexla-1180x919');

 // Audio settings (fresh v53 UI)
 await nav(SITE+'/index.html',1500);
 await ev(`document.querySelector('.tab[data-view="settings"]').click()`);await sleep(350);
 await ev(`document.querySelector('[data-stab="ai"]').click()`);await sleep(450);
 await ev(`(function(){var p=document.getElementById('siniVolume');var c=p&&p.closest('.panel');if(c)c.scrollIntoView({block:'start'});})()`);await sleep(300);
 await shot('ga04-audio-settings-1180x919');

 // Mobile portrait dock + clarification
 await vp(390,844,true);
 await nav(SITE+'/index.html',1500);
 await ev(`document.querySelector('#siniDockBtn').click()`);await sleep(300);
 await ev(`(function(){var i=document.querySelector('#siniDockInput');i.value='play ghost';document.querySelector('#siniDockSend').click();})()`);await sleep(1200);
 await shot('ga04-mobile-clarification-390x844');

 ch.kill();srv.close();psrv.close();
})().catch(e=>{console.error(e);try{ch.kill()}catch{}try{srv.close()}catch{}try{psrv.close()}catch{}process.exit(1)});
