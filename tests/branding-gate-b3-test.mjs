import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Gate B.3 — enlarged logos + full-surface PLEXLA media tile (BS01-BS15) + 11-viewport sweep.
const MOCK = 9462, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html', SEVT = SITE + '/index.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const BR = 'website/assets/branding';
const SRC = {
  sl: 'C:/Users/Sinistero/.kimi-code/sessions/wm_58c551d7-94bc-4007-8ab4-ba7dda7ac66f/session_b491a352-162a-47e2-a350-a593ca589a3f/media/f_b99ff10f-ae46-44ae-adb9-51172c11b7c6.png',
  si: 'C:/Users/Sinistero/.kimi-code/sessions/wm_58c551d7-94bc-4007-8ab4-ba7dda7ac66f/session_b491a352-162a-47e2-a350-a593ca589a3f/media/f_dcbb3ada-d857-4ba8-bfe3-14052569b9fe.png',
  pl: 'C:/Users/Sinistero/.kimi-code/sessions/wm_58c551d7-94bc-4007-8ab4-ba7dda7ac66f/session_b491a352-162a-47e2-a350-a593ca589a3f/media/f_e143aa65-12a3-4cc9-8b6e-8517c1c5f267.png',
  pi: 'C:/Users/Sinistero/.kimi-code/sessions/wm_58c551d7-94bc-4007-8ab4-ba7dda7ac66f/session_b491a352-162a-47e2-a350-a593ca589a3f/media/f_dfdb4a6a-4581-4c0b-b1b0-c547f2d60130.png',
};
function movie(k, t, y) { return { ratingKey: k, type: 'movie', key: '/library/metadata/' + k, title: t, year: y, duration: 5400000, thumb: '', art: '', addedAt: Date.now() - k, viewCount: 0, librarySectionID: 1, Media: [{ videoResolution: '1080', audioCodec: 'aac', container: 'mp4', videoCodec: 'h264', Part: [{ key: '/library/parts/' + k + '/f.mp4', file: 'f.mp4', container: 'mp4', size: 1000 }] }] }; }
const sections = { MediaContainer: { friendlyName: 'Home Theatre', Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }, { key: 3, title: 'Arabic Movies', type: 'movie' }, { key: 4, title: 'Documentaries', type: 'movie' }] } };
const onDeck = { MediaContainer: { Metadata: [{ ratingKey: 501, type: 'episode', title: 'Episode 5', index: 5, duration: 2700000, thumb: '', viewOffset: 1200000, addedAt: Date.now(), Media: [{ videoResolution: '1080' }] }] } };
const movies = { MediaContainer: { Metadata: [movie(101, 'Movie One', 2021), movie(102, 'Another Film', 2023)] } };
const shows = { MediaContainer: { Metadata: [{ ratingKey: 201, type: 'show', title: 'Series Alpha', year: 2020, thumb: '', addedAt: Date.now(), viewCount: 0 }] } };
const server = http.createServer((req, res) => { res.setHeader('Access-Control-Allow-Origin', '*'); const p = req.url.split('?')[0]; const q = req.url.split('?')[1] || ''; const s = b => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); };
  if (p === '/plex/library/sections') return s(sections);
  if (p === '/plex/library/onDeck') return s(onDeck);
  if (p === '/plex/library/sections/1/all' || p === '/plex/library/sections/3/all' || p === '/plex/library/sections/4/all') return s(movies);
  if (p === '/plex/library/sections/2/all') return s(q.indexOf('type=4') > -1 ? { MediaContainer: { Metadata: [] } } : shows);
  if (p === '/plex/hubs/search') return s({ MediaContainer: { Hub: [{ type: 'movie', Metadata: [movie(101, 'Movie One', 2021)] }] } });
  if (/^\/plex\/library\/metadata\/\d+$/.test(p)) return s({ MediaContainer: { Metadata: [movie(101, 'Movie One', 2021)] } });
  return s({ MediaContainer: { Metadata: [] } }); });
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9360, dir = path.join(process.cwd(), '.vgb3');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, wait = 1900) { await send('Page.navigate', { url: u }); await sleep(wait); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(name) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', name); } }
async function shotClip(name, x, y, w, h) { const m = await send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: w, height: h, scale: 2 } }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', name); } }
const RESULTS = []; function log(id, status, evidence) { RESULTS.push({ id, status, evidence }); console.log(`[${status}] ${id} :: ${evidence}`); }
function sha(p) { try { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'); } catch (e) { return null; } }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['*supabase*'] });
  async function freshPlexla() { await nav(PLEXLA, 400); await ev(`localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}');`); await nav(PLEXLA, 2000); }

  // BS14 masters unchanged
  const same = sha(BR + '/sevt/sevt-logo.png') === sha(SRC.sl) && sha(BR + '/sevt/sevt-app-icon.png') === sha(SRC.si) && sha(BR + '/plexla/plexla-logo.png') === sha(SRC.pl) && sha(BR + '/plexla/plexla-app-icon.png') === sha(SRC.pi);
  log('BS14 masters unchanged', same ? 'PASS' : 'FAIL', 'sha256 == supplied');

  // SEVT expanded (1920x1140)
  await setV(1920, 1140); await nav(SEVT, 2600);
  const sevt = await ev(`(function(){var i=document.querySelector('.brand .brand-logo');var r=i.getBoundingClientRect();return{w:r.width,h:r.height,nw:i.naturalWidth,nh:i.naturalHeight,bg:getComputedStyle(i).backgroundColor,topbarH:document.querySelector('.topbar').getBoundingClientRect().height};})()`);
  await shot('b3-sevt-home-1920x1140');
  // BS01 larger than B.2 (119.78x40)
  log('BS01 SEVT logo larger', (sevt && sevt.h > 55 && sevt.w > 150) ? 'PASS' : 'FAIL', `${sevt.w.toFixed(1)}x${sevt.h.toFixed(1)} (was ~119.8x40)`);
  // BS03 aspect
  const aS = sevt.nw / sevt.nh, dS = sevt.w / sevt.h;
  log('BS03 SEVT logo aspect', Math.abs(aS - dS) / aS < 0.03 ? 'PASS' : 'FAIL', `natural ${aS.toFixed(3)} vs displayed ${dS.toFixed(3)}`);
  // BS12 header controls accessible
  const hdr = await ev(`(function(){var ids=['fsBtn','gadgetsBtn','themeBtn','signinBtn','signupBtn','aiBtn'];var bad=[];ids.forEach(function(id){var e=document.getElementById(id);if(!e){bad.push(id+':missing');return;}var r=e.getBoundingClientRect();if(r.right>window.innerWidth+1||r.width===0)bad.push(id+':offscreen');});return{bad:bad};})()`);
  log('BS12 SEVT header controls accessible', hdr.bad.length === 0 ? 'PASS' : 'FAIL', hdr.bad.length ? hdr.bad.join(',') : 'all in view');

  // SEVT 1180x919 + mobile
  await setV(1180, 919); await nav(SEVT, 2200);
  const s1180 = await ev(`(function(){var i=document.querySelector('.brand .brand-logo');var r=i.getBoundingClientRect();return{w:r.width,h:r.height};})()`);
  await shot('b3-sevt-1180x919');
  await setV(390, 844); await nav(SEVT, 2200);
  const s390 = await ev(`(function(){var l=document.querySelector('.brand .brand-logo');var ic=document.querySelector('.brand .brand-icon');function s(e){return e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;}var r=ic?ic.getBoundingClientRect():{width:0,height:0};return{logo:s(l),icon:s(ic),iw:r.width,ih:r.height};})()`);
  await shot('b3-sevt-mobile-390x844');
  log('BS05 SEVT compact icon visible', (s390.icon && !s390.logo && s390.iw >= 40) ? 'PASS' : 'FAIL', JSON.stringify(s390));

  // PLEXLA expanded (1920x1140)
  await setV(1920, 1140); await freshPlexla();
  const pl = await ev(`(function(){var i=document.querySelector('.brand .brand-logo');var r=i.getBoundingClientRect();var sb=document.querySelector('.sidebar');var bs=getComputedStyle(document.querySelector('.brand'));var pad=(parseFloat(bs.paddingLeft)||0)+(parseFloat(bs.paddingRight)||0);return{w:r.width,h:r.height,nw:i.naturalWidth,nh:i.naturalHeight,sidebar:sb.clientWidth,brandPad:pad,centered:Math.abs((r.left-sb.getBoundingClientRect().left)+(r.right-sb.getBoundingClientRect().right)-sb.clientWidth)<8};})()`);
  await shot('b3-plexla-home-1920x1140');
  log('BS02 PLEXLA logo larger', (pl && pl.h > 45 && pl.w > 130) ? 'PASS' : 'FAIL', `${pl.w.toFixed(1)}x${pl.h.toFixed(1)} (was ~92.8x30)`);
  const aP = pl.nw / pl.nh, dP = pl.w / pl.h;
  log('BS03 PLEXLA logo aspect', Math.abs(aP - dP) / aP < 0.03 ? 'PASS' : 'FAIL', `natural ${aP.toFixed(3)} vs displayed ${dP.toFixed(3)}`);
  const frac = pl.w / (pl.sidebar - pl.brandPad);
  log('BS04 PLEXLA width occupancy', (frac >= 0.82 && frac <= 0.98) ? 'PASS' : 'FAIL', `logo/sidebarContent = ${(frac * 100).toFixed(0)}% (${pl.w.toFixed(0)}/${(pl.sidebar - pl.brandPad).toFixed(0)}), centered=${pl.centered}`);
  // PLEXLA 1180 + collapsed + mobile
  await setV(1180, 919); await freshPlexla();
  const p1180 = await ev(`(function(){var i=document.querySelector('.brand .brand-logo');var r=i.getBoundingClientRect();return{w:r.width,h:r.height};})()`);
  await shot('b3-plexla-1180x919');
  await ev(`document.querySelector('#sidebarToggle').click()`); await sleep(300);
  const pcoll = await ev(`(function(){var tb=document.querySelector('.topbar-brand');var s=getComputedStyle(tb);return{shown:s.display!=='none',nw:tb.naturalWidth,bg:s.backgroundColor,w:tb.getBoundingClientRect().width};})()`);
  await shot('b3-plexla-collapsed-1180x919');
  await ev(`(function(){var b=document.querySelector('#sidebarToggle');if(document.body.classList.contains('sidebar-collapsed'))b.click();return 'ok';})()`); await sleep(200);
  await setV(390, 844); await freshPlexla();
  await shot('b3-plexla-mobile-390x844');
  log('BS05 PLEXLA compact icon visible', (pcoll && pcoll.shown && pcoll.nw > 0) ? 'PASS' : 'FAIL', JSON.stringify(pcoll));

  // Media tab full-surface tile
  await setV(1366, 768); await nav(SEVT, 2400);
  await ev(`(function(){var t=document.querySelector('.tab[data-view="media"]');if(t)t.click();return 'ok';})()`); await sleep(900);
  const tile = await ev(`(function(){var b=Array.from(document.querySelectorAll('.media-tile')).find(function(x){return /PLEXLA/.test(x.textContent)});if(!b)return{found:false};var img=b.querySelector('.media-app-icon');var br=b.getBoundingClientRect();var ir=img?img.getBoundingClientRect():{width:0,height:0};return{found:true,cls:b.className,hasWrapper:!!b.querySelector('.media-logo'),imgW:ir.width,imgH:ir.height,tileW:br.width,tileH:br.height,tileBg:getComputedStyle(b).backgroundColor,tileBorder:getComputedStyle(b).borderTopWidth,imgBg:img?getComputedStyle(img).backgroundColor:null,src:img?img.getAttribute('src'):null};})()`);
  await shot('b3-sevt-media-1366x768');
  log('BS06 full-surface tile', (tile.found && tile.imgW >= 110 && Math.abs(tile.imgW - tile.imgH) < 2 && !tile.hasWrapper) ? 'PASS' : 'FAIL', `icon ${tile.imgW}x${tile.imgH}, tile ${tile.tileW.toFixed(0)}x${tile.tileH.toFixed(0)}, cls=${tile.cls}`);
  log('BS07 no surrounding plate', (tile && !tile.hasWrapper && /rgba\(0, 0, 0, 0\)/.test(tile.tileBg) && (tile.tileBorder === '0px') && /rgba\(0, 0, 0, 0\)/.test(tile.imgBg || '')) ? 'PASS' : 'FAIL', `tileBg=${tile.tileBg} border=${tile.tileBorder} wrapper=${tile.hasWrapper}`);
  // closeup
  const tr = await ev(`(function(){var b=Array.from(document.querySelectorAll('.media-tile')).find(function(x){return /PLEXLA/.test(x.textContent)});var r=b.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  if (tr && tr.w > 0) await shotClip('b3-tile-closeup', Math.max(0, tr.x - 8), Math.max(0, tr.y - 8), tr.w + 16, tr.h + 16);
  // BS08 golden border present in the tile derivative (canvas)
  const gold = await ev(`new Promise(function(res){var im=new Image();im.onload=function(){var c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;var x=c.getContext('2d');x.drawImage(im,0,0);var d=x.getImageData(0,0,c.width,c.height).data;var g=0,op=0;for(var i=0;i<d.length;i+=4){if(d[i+3]>200){op++;if(d[i]>140&&d[i+1]>80&&d[i+1]<200&&d[i+2]<90)g++;}}res({opaque:op,goldFrac:op?g/op:0});};im.onerror=function(){res({err:1});};im.src='../assets/branding/plexla/plexla-app-tile.png';})`);
  log('BS08 golden border/artwork present', (gold && gold.goldFrac > 0.06) ? 'PASS' : 'FAIL', 'goldFrac=' + (gold ? gold.goldFrac.toFixed(2) : '?'));
  // BS09 whole tile clickable (click the icon image -> navigates)
  await ev(`(function(){var img=document.querySelector('.media-tile.tile-app .media-app-icon');if(img){img.click();return 'ok';}return 'none';})()`); await sleep(1700);
  const opened = await ev(`({path:location.pathname})`);
  log('BS09/BS10 tile (icon) opens PLEXLA', (opened && /\/apps\/plexla\.html$/.test(opened.path)) ? 'PASS' : 'FAIL', JSON.stringify(opened));

  // BS11 back to SEVT + BS15 config
  const back = await ev(`(function(){var a=document.querySelector('#backSevt');return a?a.href:null;})()`);
  log('BS11 Back to SEVT', (back && back.indexOf('/sevt/#media') > -1) ? 'PASS' : 'FAIL', 'href=' + back);
  await freshPlexla();
  const cfg = await ev(`({bridge:localStorage.getItem('plexla.bridge'),conn:(document.querySelector('#connInd')||{}).className})`);
  log('BS15 config/prefs intact', (cfg.bridge && cfg.bridge.indexOf('9462') > -1 && cfg.conn === 'conn ok') ? 'PASS' : 'FAIL', JSON.stringify(cfg));

  // Responsive sweep (both apps)
  const VPS = [[1920,1140],[1920,1079],[1180,980],[1180,919],[1366,768],[1024,768],[773,601],[768,1024],[390,844],[844,390],[320,568]];
  for (const [w,h] of VPS) {
    await setV(w,h); await nav(SEVT, 2200);
    const s = await ev(`(function(){var de=document.documentElement;var lg=document.querySelector('.brand .brand-logo');var ic=document.querySelector('.brand .brand-icon');function shown(e){return e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;}var r=shown(lg)?lg.getBoundingClientRect():(ic?ic.getBoundingClientRect():{width:0,height:0});return{sw:de.scrollWidth,iw:window.innerWidth,logo:shown(lg),icon:shown(ic),w:r.width,h:r.height,fs:!!document.querySelector('#fsBtn')};})()`);
    const ok = (s.sw - s.iw) <= 1 && (s.logo || s.icon) && s.fs && s.h >= 40;
    log('SEVT VP ' + w + 'x' + h, ok ? 'PASS' : 'FAIL', `overflow=${s.sw - s.iw} logo=${s.logo}(${s.w.toFixed(0)}x${s.h.toFixed(0)}) icon=${s.icon}`);
    await setV(w,h); await freshPlexla();
    const p = await ev(`(function(){var de=document.documentElement;var lg=document.querySelector('.brand .brand-logo');var tb=document.querySelector('.topbar-brand');function shown(e){return e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;}var lr=lg.getBoundingClientRect();return{sw:de.scrollWidth,iw:window.innerWidth,logoW:lr.width,logoH:lr.height,back:!!document.querySelector('#backSevt'),home:!!document.querySelector('#homeRows .section')};})()`);
    const pok = (p.sw - p.iw) <= 1 && p.back && p.home && (p.logoH >= 40 || p.logoW > 0);
    log('PLEXLA VP ' + w + 'x' + h, pok ? 'PASS' : 'FAIL', `overflow=${p.sw - p.iw} logo=${p.logoW.toFixed(0)}x${p.logoH.toFixed(0)}`);
  }

  // store measured dims for report
  const dims = { sevt1920: sevt, sevt1180: s1180, sevt390: s390, plexla1920: pl, plexla1180: p1180, tile: tile };
  fs.writeFileSync(path.join(SHOTS, '_b3_dims.json'), JSON.stringify(dims, null, 1));

  chrome.kill(); server.close();
  console.log('\n=== RESULTS JSON ==='); console.log(JSON.stringify(RESULTS, null, 1)); console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
