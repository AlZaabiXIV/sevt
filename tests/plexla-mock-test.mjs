import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK=9445, SITE='http://127.0.0.1:8899', PLEX=SITE+'/apps/plexla.html';
const SHOTS=path.join(process.cwd(),'DONE','screenshots'); fs.mkdirSync(SHOTS,{recursive:true});

function movie(k,t,y,extra){return Object.assign({ratingKey:k,type:'movie',title:t,year:y,duration:5400000,contentRating:'PG-13',summary:'A summary for '+t+'.',thumb:'',art:'',genres:[{tag:'Action'}],viewOffset:0,addedAt:Date.now()-k,librarySectionID:1,viewCount:extra&&extra.viewCount||0,Media:[{videoResolution:'1080',audioCodec:'aac'}]},extra||{});}
function show(k,t,y){return {ratingKey:k,type:'show',title:t,year:y,duration:0,contentRating:'TV-14',summary:'Series.',thumb:'',art:'',genres:[{tag:'Drama'}],addedAt:Date.now()-k,librarySectionID:2,viewCount:0,childCount:2,leafCount:12};}
const sections={MediaContainer:{friendlyName:'Home Theatre',size:4,Directory:[{key:1,title:'Movies',type:'movie'},{key:2,title:'TV Shows',type:'show'},{key:3,title:'Arabic Movies',type:'movie'},{key:4,title:'Documentaries',type:'movie'}]}};
const onDeck={MediaContainer:{Metadata:[{ratingKey:501,type:'episode',title:'Episode 5',index:5,duration:2700000,summary:'',thumb:'',viewOffset:1200000,addedAt:Date.now(),Media:[{videoResolution:'1080'}]}]}};
const movies={MediaContainer:{Metadata:[movie(101,'Movie One',2021,{viewOffset:600000,originallyAvailableAt:'2021-05-01',lastViewedAt:Date.now()-3600000}),movie(102,'A Very Long Movie Title That Should Wrap Nicely On The Poster',2019,{originallyAvailableAt:'2019-03-01'}),movie(103,'Another Film',2023,{viewCount:1,originallyAvailableAt:'2023-11-01'}),movie(104,'Watched Film',2020,{viewCount:1,originallyAvailableAt:'2020-01-01',lastViewedAt:Date.now()-7200000})]}};
const shows={MediaContainer:{Metadata:[show(201,'Series Alpha',2020),show(202,'Series Beta With A Long Name',2022)]}};
const episodes={MediaContainer:{Metadata:[{ratingKey:601,type:'episode',title:'Episode One',index:1,parentIndex:1,grandparentTitle:'Series Alpha',grandparentThumb:'',duration:2700000,summary:'',thumb:'',viewOffset:0,addedAt:Date.now()-10,librarySectionID:2,Media:[{videoResolution:'1080'}]},{ratingKey:602,type:'episode',title:'Episode Two',index:2,parentIndex:1,grandparentTitle:'Series Alpha',grandparentThumb:'',duration:2700000,summary:'',thumb:'',viewOffset:0,addedAt:Date.now()-20,librarySectionID:2,Media:[{videoResolution:'1080'}]}]}};
const server=http.createServer((req,res)=>{res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Content-Type','application/json');const p=req.url.split('?')[0];const q=req.url.split('?')[1]||'';let b=null;
  if(p==='/health')b={ok:true,upstream:'online',version:'2.2.4'}; else if(p==='/plex/library/sections')b=sections; else if(p==='/plex/library/onDeck')b=onDeck;
  else if(p==='/plex/library/sections/1/all'||p==='/plex/library/sections/3/all'||p==='/plex/library/sections/4/all')b=movies;
  else if(p==='/plex/library/sections/2/all')b=(q.indexOf('type=4')>-1?episodes:shows);
  else if(p==='/plex/hubs/search')b={MediaContainer:{Hub:[{type:'movie',Metadata:[movie(101,'Movie One',2021),movie(103,'Another Film',2023)]}]}};
  else b={MediaContainer:{Metadata:[],Directory:[]}};
  res.end(JSON.stringify(b));});
server.listen(MOCK,'127.0.0.1');

const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT=9348, dir=path.join(process.cwd(),'.v171p');
fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const chrome=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox',`--remote-debugging-port=${PORT}`,`--user-data-dir=${dir}`,'--window-size=1280,800','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws,msgId=0;const pending=new Map();
function connect(u){ws=new WebSocket(u);return new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};});}
function send(method,params={}){return new Promise(res=>{const id=++msgId;pending.set(id,res);ws.send(JSON.stringify({id,method,params}));});}
async function ev(expression){const m=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(m.result&&m.result.exceptionDetails)return {__err:m.result.exceptionDetails.text};const ro=m.result&&m.result.result;return ro?ro.value:undefined;}
async function nav(u){await send('Page.navigate',{url:u});await sleep(1800);}
async function setV(w,h){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:(w<=600)});}
async function shot(name){const m=await send('Page.captureScreenshot',{format:'png'});if(m.result&&m.result.data){fs.writeFileSync(path.join(SHOTS,name+'.png'),Buffer.from(m.result.data,'base64'));console.log('shot',name);}}
function log(id,status,evidence){console.log(`[${status}] ${id} :: ${evidence}`);}

async function main(){
  for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)break;}catch{}await sleep(400);}
  const list=await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x=>x.type==='page').webSocketDebuggerUrl);
  await send('Page.enable');await send('Runtime.enable');

  async function fresh(bridge, prefs){
    await nav(PLEX); await sleep(800);
    await ev(`localStorage.clear(); localStorage.setItem('plexla.bridge','${bridge}'); localStorage.setItem('plexla.connector.dev','${bridge}');
      localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'mock',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'mock-user',email:'mock@example.invalid'}}));
      sessionStorage.setItem('plexla.session', JSON.stringify({uid:'mock-user',at:Date.now()})); ${prefs||''}`);
    await nav(PLEX); await sleep(6000);
  }

  // success
  await setV(1180,919); await fresh(`http://127.0.0.1:${MOCK}`,'');
  const ok=await ev(`document.querySelector('#connInd').className`);
  log('C01 success', ok==='conn ok'?'PASS':'FAIL', ok);
  await shot('home-1180x919');

  // failure (dead port)
  await fresh('http://127.0.0.1:9','');
  const err=await ev(`document.querySelector('#connInd').className`);
  log('C02 unreachable', err==='conn err'?'PASS':'FAIL', err);
  await shot('conn-failure');

  // reconnect
  await fresh(`http://127.0.0.1:${MOCK}`,'');
  const rec=await ev(`document.querySelector('#connInd').className`);
  log('C05 reconnect', rec==='conn ok'?'PASS':'FAIL', rec);

  // section hide + reorder via prefs
  await fresh(`http://127.0.0.1:${MOCK}`,`localStorage.setItem('plexla.prefs', JSON.stringify({sections:["shows","movies","continue"],hiddenSections:["continue"]}));`);
  const heads=await ev(`Array.from(document.querySelectorAll('.section-head h2')).map(function(h){return h.innerText}).join('|')`);
  log('H10/H12 sections hide+reorder', (heads==='Recently Added TV Shows|Recently Added Movies')?'PASS':'FAIL', heads);

  // spotlight source unwatched
  await fresh(`http://127.0.0.1:${MOCK}`,`localStorage.setItem('plexla.prefs', JSON.stringify({spotlightSource:'unwatched'}));`);
  const spotTitle=await ev(`(document.querySelector('#spot .spot-title')||{}).innerText`);
  log('S03 unwatched spotlight', spotTitle==='Movie One'?'PASS':'FAIL', spotTitle);

  // sidebar collapse
  await fresh(`http://127.0.0.1:${MOCK}`,'');
  await ev(`document.querySelector('#sidebarToggle').click()`); await sleep(300);
  const collapsed=await ev(`document.body.classList.contains('sidebar-collapsed')`);
  log('N02 collapse', collapsed===true?'PASS':'FAIL', 'collapsed='+collapsed);
  await ev(`document.querySelector('#sidebarToggle').click()`); await sleep(200);

  // screenshots
  await setV(1920,1140); await fresh(`http://127.0.0.1:${MOCK}`,''); await shot('home-1920x1140');
  await setV(390,844); await fresh(`http://127.0.0.1:${MOCK}`,''); await shot('mobile-390x844');
  await setV(844,390); await fresh(`http://127.0.0.1:${MOCK}`,''); await shot('mobile-844x390');
  await setV(1180,919); await fresh(`http://127.0.0.1:${MOCK}`,''); await ev(`document.querySelector('#customizeBtn').click()`); await sleep(300); await shot('customize-1180x919');

  chrome.kill(); server.close(); console.log('DONE');
}
main().catch(e=>{console.error(e);chrome.kill();server.close();process.exit(1);});
