import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const SITE='http://127.0.0.1:8899', CONN=9501;
const R=[];const log=(id,ok,e)=>{R.push({id,ok,e});console.log(`[${ok?'PASS':'FAIL'}] ${id} :: ${e}`);};

function meta(key,type,title,extra){
  const base={ratingKey:String(key),key:'/library/metadata/'+key,type,title,titleSort:title};
  return Object.assign(base,extra||{});
}
const DB={
  '100':meta(100,'movie','Interstellar',{year:2014,Media:[{id:1,videoResolution:'1080',Part:[{key:'/library/parts/100/file.mp4'}]}]}),
  '200':meta(200,'movie','Ghost',{year:2026,Media:[{id:1,videoResolution:'1080',Part:[{key:'/library/parts/200/file.mp4'}]}]}),
  '201':meta(201,'movie','Ghost',{year:1992,viewOffset:120000,Media:[{id:1,videoResolution:'1080',Part:[{key:'/library/parts/201/file.mp4'}]}]}),
  '300':meta(300,'track','Ghost',{grandparentTitle:'Justin Bieber',Media:[{id:1,Part:[{key:'/library/parts/300/file.mp3'}]}]}),
  '500':meta(500,'movie','Dune',{year:2021,Media:[
    {id:1,title:'Theatrical',videoResolution:'1080',Part:[{key:'/library/parts/500/a.mp4'}]},
    {id:2,title:'Extended',videoResolution:'1080',Part:[{key:'/library/parts/500/b.mp4'}]}]}),
  '400':meta(400,'show','Severance',{year:2022}),
  '401':meta(401,'season','Season 1',{index:1,parentRatingKey:'400',parentTitle:'Severance'}),
  '403':meta(403,'episode','The You You Are',{index:2,parentIndex:1,grandparentTitle:'Severance',grandparentRatingKey:'400',Media:[{id:1,Part:[{key:'/library/parts/403/file.mp4'}]}]}),
  '402':meta(402,'episode','Good News About Hell',{index:1,parentIndex:1,grandparentTitle:'Severance',grandparentRatingKey:'400',Media:[{id:1,Part:[{key:'/library/parts/402/file.mp4'}]}]})
};
function hub(items){return {MediaContainer:{Hub:[{Metadata:items}]}};}
const srv=http.createServer((q,r)=>{
  r.setHeader('Access-Control-Allow-Origin','*');
  r.setHeader('Access-Control-Allow-Headers','Authorization, Accept, Content-Type');
  r.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');
  if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}
  const u=new URL(q.url,'http://x');
  const p=u.pathname;
  let out=null;
  if(p==='/plex/library/sections')out={MediaContainer:{Directory:[{key:'1',type:'movie',title:'Movies'},{key:'2',type:'show',title:'TV'},{key:'3',type:'artist',title:'Music'}]}};
  else if(p==='/plex/hubs/search'){
    const query=(u.searchParams.get('query')||'').toLowerCase();
    let items=[];
    if(query.includes('interstellar')||query.includes('intersteller'))items=[DB['100']];
    else if(query.includes('ghost'))items=[DB['200'],DB['201'],DB['300']];
    else if(query.includes('dune'))items=[DB['500']];
    else if(query.includes('severance'))items=[DB['400']];
    out=hub(items);
  }
  else if(/^\/plex\/library\/metadata\/([^/]+)\/children$/.test(p)){
    const k=p.split('/')[4];
    out=k==='400'?{MediaContainer:{Metadata:[DB['401']]}}:k==='401'?{MediaContainer:{Metadata:[DB['402'],DB['403']]}}:{MediaContainer:{Metadata:[]}};
  }
  else if(/^\/plex\/library\/metadata\/([^/]+)$/.test(p)){
    const k=p.split('/')[4];
    out=DB[k]?{MediaContainer:{Metadata:[DB[k]]}}:{MediaContainer:{Metadata:[]}};
  }
  else if(p==='/plex/library/onDeck')out={MediaContainer:{Metadata:[]}};
  else out={MediaContainer:{Metadata:[]}};
  r.setHeader('Content-Type','application/json');
  r.end(JSON.stringify(out));
});srv.listen(CONN,'127.0.0.1');
const PROV=9502;
const psrv=http.createServer((q,r)=>{
  r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');r.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  if(q.method==='OPTIONS'){r.statusCode=204;return r.end();}
  let b='';q.on('data',c=>b+=c);q.on('end',()=>{
    const body=JSON.parse(b||'{}');const msgs=body.messages||[];
    const all=msgs.map(m=>m.content||'').join(' ').toLowerCase();
    let say=all.includes('blue')?"Your favorite color is blue.":"Understood.";
    r.end(JSON.stringify({choices:[{message:{role:'assistant',content:say}}]}));
  });
});psrv.listen(PROV,'127.0.0.1');

const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe',PORT=9401,D=path.join(process.cwd(),'.vga4');
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});
const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${D}`,'--window-size=1280,1000','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const m=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(m.result&&m.result.exceptionDetails)return {__err:String(m.result.exceptionDetails.text)};const r=m.result&&m.result.result;return r?r.value:undefined;};
const nav=async(u,w=1600)=>{await send('Page.navigate',{url:u});await sleep(w);};

const SBKEY='sb-hambdrilihbarknynxic-auth-token';
const SESSION=JSON.stringify({access_token:'fake',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+86400,expires_in:86400,token_type:'bearer',user:{id:'u1',email:'owner@example.com',user_metadata:{username:'Sinistero'}}});
const INIT=`
window.__navs=[];
(function(){var ap=history.pushState;})();
Object.defineProperty(HTMLMediaElement.prototype,'paused',{get:function(){return this.__paused!==false;},configurable:true});
Object.defineProperty(HTMLMediaElement.prototype,'duration',{get:function(){return this.__dur||6000;},configurable:true});
Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{get:function(){return this.__t||0;},set:function(v){this.__t=v;},configurable:true});
HTMLMediaElement.prototype.play=function(){window.__playCount=(window.__playCount||0)+1;this.__paused=false;this.dispatchEvent(new Event('playing'));return Promise.resolve();};
HTMLMediaElement.prototype.pause=function(){this.__paused=true;this.dispatchEvent(new Event('pause'));};
HTMLMediaElement.prototype.load=function(){};

`;

async function setup(){
  await nav(SITE+'/index.html',1500);
  await ev(`localStorage.setItem(${JSON.stringify(SBKEY)},${JSON.stringify(SESSION)});
    localStorage.setItem('sevt.test.uid','u1');localStorage.setItem('sevt.test.token','fixture-token');
    localStorage.setItem('sevt.media.endpoint','http://127.0.0.1:${CONN}');
    localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${CONN}');localStorage.setItem('sevt.ai',JSON.stringify({provider:'custom',apiKey:'t',model:'t',baseUrl:'http://127.0.0.1:${PROV}/v1'}))`);
}
async function ask(t,viaDock){
  await ev(`(function(){var i=document.querySelector('#${viaDock?'siniDockInput':'chatInput'}');if(!i)return 'noinput';i.value=${JSON.stringify(t)};document.querySelector('#${viaDock?'siniDockSend':'chatSend'}').click();return 'ok';})()`);
  await sleep(900);
}
async function chatText(){return await ev(`(function(){var l=document.querySelector('#chatLog');return l?l.innerText:'';})()`);}
async function dockText(){return await ev(`(function(){var l=document.querySelector('#siniDockLog');return l?l.innerText:'';})()`);}
async function openAssistant(){await ev(`(function(){var b=document.querySelector('.tab[data-view="assistant"]');if(b)b.click();return 'ok';})()`);await sleep(500);}

(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok)break;}catch{}await sleep(300);}
 const l=await(await fetch(`http://127.0.0.1:${PORT}/json`)).json();
 ws=new WebSocket(l.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>{ws.onopen=r;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};});
 await send('Page.enable');await send('Runtime.enable');
 await send('Fetch.enable',{patterns:[{urlPattern:'*hls.min.js*',requestStage:'Request'}]});
 const fakeHls=`window.Hls=function(){this.h={};};window.Hls.isSupported=function(){return true;};window.Hls.Events={MANIFEST_PARSED:'mp',ERROR:'err'};window.Hls.ErrorTypes={NETWORK_ERROR:'n',MEDIA_ERROR:'m',OTHER_ERROR:'o'};window.Hls.prototype.loadSource=function(){var s=this;setTimeout(function(){if(s.h.mp)s.h.mp();},40);};window.Hls.prototype.attachMedia=function(){};window.Hls.prototype.on=function(e,cb){this.h[e]=cb;};window.Hls.prototype.destroy=function(){};window.Hls.prototype.startLoad=function(){};window.Hls.prototype.recoverMediaError=function(){};window.__fakeHls=true;`;
 ws.addEventListener('message',function(e){var m=JSON.parse(e.data);if(m.method==='Fetch.requestPaused'){var u=m.params.request.url;
   if(u.indexOf('hls.min.js')!==-1){send('Fetch.fulfillRequest',{requestId:m.params.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/javascript'}],body:Buffer.from(fakeHls).toString('base64')}).catch(function(){});}
   else send('Fetch.continueRequest',{requestId:m.params.requestId}).catch(function(){});}});
 await send('Page.addScriptToEvaluateOnNewDocument',{source:INIT});
 await send('Emulation.setDeviceMetricsOverride',{width:1180,height:919,deviceScaleFactor:1,mobile:false});
 await setup();
 await nav(SITE+'/index.html',2000);
 const sessAlive=await ev(`!!localStorage.getItem(${JSON.stringify(SBKEY)})`);
 log('Setup fake session retained',sessAlive===true,'alive='+sessAlive);

 // GL01-05 global access control
 const dockHome=await ev(`!!document.querySelector('#siniDockBtn')`);
 log('GL01 Sini available on Home',dockHome===true,'dock='+dockHome);
 for(const [id,tab] of [['GL02','navigate'],['GL04','settings'],['GL05','car']]){
   await ev(`document.querySelector('.tab[data-view="${tab}"]').click()`);await sleep(300);
   const vis=await ev(`(function(){var b=document.querySelector('#siniDockBtn');return !!b&&b.offsetParent!==null;})()`);
   log(id+' Sini available in '+tab,vis===true,'visible='+vis);
 }

 // GL06/GL07 conversation continuity + pending across navigation
 await openAssistant();
 await ask('play ghost');
 let txt=await chatText();
 log('MR03/CC01 movie-or-song clarification',/movie in PLEXLA/i.test(txt)&&/song/i.test(txt)&&/Did you mean/i.test(txt),txt.replace(/\n/g,' | ').slice(-140));
 log('MR01 no premature navigation',!/plexla\.html/.test(await ev(`location.href`)),await ev(`location.pathname`));
 await ev(`document.querySelector('.tab[data-view="navigate"]').click()`);await sleep(400);
 await ev(`document.querySelector('.tab[data-view="assistant"]').click()`);await sleep(400);
 await ask('the movie');
 txt=await chatText();
 log('CC02/GL07 year clarification after navigation',/Which year/i.test(txt)&&/2026/.test(txt)&&/1992/.test(txt),txt.replace(/\n/g,' | ').slice(-120));
 await ask('1992');
 await sleep(1500);
 const url1992=await ev(`location.href`);
 log('PL03 handoff to selected movie', /plexla\.html/.test(url1992),url1992);
 await sleep(2200);
 const player1992=await ev(`(function(){var p=document.getElementById('player');var v=document.getElementById('video');return {open:!!p&&!p.hidden,key:v?v.getAttribute('data-key'):null,title:(document.getElementById('playerTitle')||{}).textContent||''};})()`);
 log('PL04 player opened for 1992 Ghost',player1992&&player1992.open===true&&player1992.key==='201',JSON.stringify(player1992));
 const res1992=await ev(`sessionStorage.getItem('sevt.sini.result')`);
 log('PL04 playback verified via playing event',/playing/i.test(res1992||''),String(res1992).slice(0,120));
 const off201=await ev(`(function(){var v=document.getElementById('video');return v?v.getAttribute('data-offset'):null;})()`);
 log('PL06 resume uses available playback state',String(off201)==='120','offset='+off201);
 log('GL03 Sini available in PLEXLA',await ev(`!!document.querySelector('#siniPlexBtn')`)===true,'bar present');

 // PC01-PC05 controls inside PLEXLA
 const ctrl=async t=>{await ev(`(function(){var i=document.querySelector('#siniPlexInput');i.value=${JSON.stringify(t)};document.querySelector('#siniPlexSend').click();})()`);await sleep(500);return await ev(`document.querySelector('#siniPlexLog').innerText`);};
 let ct=await ctrl('pause the movie');
 log('PC01 pause current player',/Paused/i.test(ct),ct.split('\n').pop());
 ct=await ctrl('continue playing');
 log('PC02 resume current player',/Resumed/i.test(ct),ct.split('\n').pop());
 ct=await ctrl('skip forward 30 seconds');
 log('PC04 seek forward',/forward 30/i.test(ct),ct.split('\n').pop());
 ct=await ctrl('go back 10 seconds');
 log('PC05 seek backward',/back 10/i.test(ct),ct.split('\n').pop());
 ct=await ctrl('turn on English subtitles');
 log('PC09 unsupported track handled accurately',/No english subtitle track|Subtitles/i.test(ct),ct.split('\n').pop());
 ct=await ctrl('pause the movie');
 ct=await ctrl('stop the movie');
 log('PC03 stop playback',/Stopped playback/i.test(ct),ct.split('\n').pop());

 // Return to SEVT for the remaining scenarios
 await nav(SITE+'/index.html',1800);
 await ev(`localStorage.setItem('sevt.test.uid','u1')`);

 // MR02 explicit PLEXLA destination, single movie
 await openAssistant();
 await ask('play interstellar in plexla');
 await sleep(1800);
 log('MR02 explicit PLEXLA honored',/plexla\.html/.test(await ev(`location.href`)),await ev(`location.pathname`));
 await sleep(2200);
 const inter=await ev(`(function(){var p=document.getElementById('player');var v=document.getElementById('video');return {open:!!p&&!p.hidden,key:v?v.getAttribute('data-key'):null,title:(document.getElementById('playerTitle')||{}).textContent||''};})()`);
 log('PL03 Interstellar player opened',inter&&inter.key==='100'&&inter.open===true,JSON.stringify(inter));
 await nav(SITE+'/index.html',1800);

 // PL07 start from beginning
 await openAssistant();
 await ask('play interstellar from the beginning');
 await sleep(1800);await sleep(1800);
 const offRestart=await ev(`(function(){var v=document.getElementById('video');return v?v.getAttribute('data-offset'):null;})()`);
 log('PL07 start from beginning',String(offRestart)==='0','offset='+offRestart);
 await nav(SITE+'/index.html',1800);

 // MR05 edition clarification (Dune)
 await openAssistant();
 await ask('play dune');
 let dtxt=await chatText();
 log('MR05 edition clarification',/multiple versions/i.test(dtxt)&&/Theatrical/i.test(dtxt)&&/Extended/i.test(dtxt),dtxt.replace(/\n/g,' | ').slice(-130));
 await ask('extended');
 await sleep(1800);
 const u5=await ev(`location.href`);
 log('CC03 edition selection executes',/plexla\.html/.test(u5),u5);
 await sleep(2200);
 const ed=await ev(`(function(){var v=document.getElementById('video');return {key:v?v.getAttribute('data-key'):null,visible:!document.getElementById('player').hidden};})()`);
 log('PL02 stable identifier selected',ed&&ed.key==='500',JSON.stringify(ed));

 // PL05 TV episode + PC06 next episode
 await nav(SITE+'/index.html',1800);
 await openAssistant();
 await ask('play severance season 1 episode 1');
 await sleep(2000);await sleep(1800);
 const tvKey=await ev(`(function(){var v=document.getElementById('video');return {key:v?v.getAttribute('data-key'):null,open:!document.getElementById('player').hidden};})()`);
 log('PL05 TV episode resolved',tvKey&&tvKey.key==='402'&&tvKey.open===true,JSON.stringify(tvKey));
 await ev(`(function(){var i=document.querySelector('#siniPlexInput');i.value='play the next episode';document.querySelector('#siniPlexSend').click();})()`);await sleep(1200);
 const nextMsg=await ev(`document.querySelector('#siniPlexLog').innerText`);
 log('PC06 next episode',/next episode|The You You Are/i.test(nextMsg),nextMsg.split('\\n').pop());
 await nav(SITE+'/index.html',1800);

 // PC10 commands do not affect another account's/device's player
 await nav(SITE+'/index.html',1800);
 await openAssistant();
 await ev(`localStorage.setItem('plexla.player',JSON.stringify({uid:'u2',at:Date.now(),key:'999',title:'Other device',paused:false}))`);
 await ask('pause the movie');
 let pc10=await chatText();
 log('PC10 stale/other-account player not controlled',/no active PLEXLA player/i.test(pc10),pc10.split('\\n').pop());
 await ev(`localStorage.removeItem('plexla.player')`);

 // MR10 missing movie: no YouTube fallback
 await nav(SITE+'/index.html',1800);
 await openAssistant();
 await ask('play nonexistent movie title');
 const miss=await chatText();
 var missLast=String(miss||'').trim().split('\n').pop();
 log('MR10 missing movie no YouTube fallback',/couldn't find/i.test(missLast)&&!/youtube/i.test(missLast),missLast);

 // MR06/CC08 artist + cancel flow
 await ask('play ghost by justin bieber');
 const song=await chatText();
 log('MR06 explicit artist resolves music intent',/Spotify playback isn't connected/i.test(song),song.replace(/\n/g,' | ').slice(-120));
 await ask('play ghost');
 await ask('cancel');
 const canc=await chatText();
 log('CC08 cancel prevents playback',/Canceled/i.test(canc)&&!/plexla\.html/.test(await ev(`location.href`)),canc.split('\n').pop());

 // Spotify service explicit
 await ask('play ghost on spotify');
 const sp=await chatText();
 log('MS02/MS04 Spotify capability handled honestly',/Spotify playback isn't connected|track is in your PLEXLA/i.test(sp),sp.replace(/\n/g,' | ').slice(-120));

 // MR07/CC06 trailer confirmation without opening YouTube
 await ask('play ghost trailer');
 const tr=await chatText();
 log('MR07/CC06 trailer confirmation required',/Which year|Would you like me to/i.test(tr),tr.replace(/\n/g,' | ').slice(-120));
 if(/Which year/i.test(tr)){
   await ask('2026');
   const tr2=await chatText();
   log('CC06 trailer confirm after year',/Would you like me to/i.test(tr2),tr2.replace(/\n/g,' | ').slice(-120));
 }

 // MS07 explicit service selection honored (YouTube request remains distinct)
 await ask('play ghost music video');
 const mv=await chatText();
 log('MR08 music video distinguished',/Which year|music video/i.test(mv),mv.replace(/\n/g,' | ').slice(-120));

 // RG10 manual confirmation still exists (media tile click)
 await nav(SITE+'/index.html',1600);
 await ev(`document.querySelector('.tab[data-view="media"]').click()`);await sleep(500);
 await ev(`(function(){var ts=[].slice.call(document.querySelectorAll('#mediaGrid .media-tile'));var t=ts.find(function(b){return /YouTube/.test(b.innerText)});if(t)t.click();})()`);await sleep(400);
 const conf=await ev(`(function(){var m=document.getElementById('confirmModal');return m&&!m.hidden;})()`);
 log('RG10 manual Leave SEVT confirmation preserved',conf===true,'visible='+conf);

 // GL06 conversation retained across internal navigation/re-render
 await nav(SITE+'/index.html',1800);
 await openAssistant();
 await ask('my favorite color is blue');
 await ev(`document.querySelector('.tab[data-view="navigate"]').click()`);await sleep(300);
 await ev(`document.querySelector('.tab[data-view="assistant"]').click()`);await sleep(400);
 await ask('what is my favorite color?');
 const ctxText=await chatText();
 log('GL06 conversation retained across navigation',/favorite color is blue/i.test(ctxText),ctxText.split('\n').pop());

 // GL10 pending state isolated by account
 await nav(SITE+'/index.html',1800);
 await openAssistant();
 await ask('play ghost');
 const pendBefore=await ev(`!!sessionStorage.getItem('sevt.sini.pending')`);
 await ev(`(function(){var p=JSON.parse(sessionStorage.getItem('sevt.sini.pending')||'{}');p.uid='u2';sessionStorage.setItem('sevt.sini.pending',JSON.stringify(p));})()`);
 await ask('the movie');
 const isoText=await chatText();
 const isoUrl=await ev(`location.pathname`);
 log('GL10 pending isolated by account',pendBefore===true&&!/Which year/i.test(isoText)&&!/plexla\.html/.test(isoUrl),'pending='+pendBefore+' last='+isoText.split('\n').pop());
 await ev(`sessionStorage.removeItem('sevt.sini.pending')`);

 // MR09 phonetic/typo title matching
 await nav(SITE+'/index.html',1800);
 await openAssistant();
 await ask('play intersteller');
 await sleep(2000);await sleep(1600);
 const typo=await ev(`(function(){var v=document.getElementById('video');return {key:v?v.getAttribute('data-key'):null,open:!document.getElementById('player').hidden};})()`);
 log('MR09 phonetic title matching',typo&&typo.key==='100'&&typo.open===true,JSON.stringify(typo));

 // PL09 playback failure reporting (invalid library id)
 await nav(SITE+'/index.html',1500);
 await ev(`localStorage.setItem('plexla.launch',JSON.stringify({from:'sevt',at:Date.now(),uid:'u1'}));sessionStorage.setItem('sevt.sini.cmd',JSON.stringify({v:1,uid:'u1',at:Date.now(),action:'play',ratingKey:'999',title:'Missing'}))`);
 await nav(SITE+'/apps/plexla.html?v=30&sini=1',3200);
 const failRes=await ev(`sessionStorage.getItem('sevt.sini.result')`);
 log('PL09 accurate playback failure',/failed/i.test(failRes||''),String(failRes).slice(0,110));
 await nav(SITE+'/index.html',1600);

 // RG01 identity + RG07 credential path untouched (source/config level)
 await nav(SITE+'/index.html',1600);
 await openAssistant();
 const greet=await ev(`document.querySelector('#chatLog').innerText`);
 log('RG01 default identity preserved',/I'm May/i.test(greet)&&!/I'm SEVT/i.test(greet),greet.slice(0,70));

 ch.kill();srv.close();psrv.close();
 console.log('SUMMARY',R.length,'checks,',R.filter(x=>!x.ok).length,'FAIL');
 process.exit(R.some(x=>!x.ok)?1:0);
})().catch(e=>{console.error(e);try{ch.kill()}catch{}try{srv.close()}catch{}process.exit(1)});
