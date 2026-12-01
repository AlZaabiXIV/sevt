import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Gate B.2 — SEVT + PLEXLA unified branding verification (BG01-BG25) + 11-viewport sweep.
const MOCK = 9460, SITE = 'http://127.0.0.1:8899';
const PLEXLA = SITE + '/apps/plexla.html', SEVT = SITE + '/index.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const BR = 'website/assets/branding';
const SRC = {
  sevtLogo: 'C:/Users/Sinistero/.kimi-code/sessions/wm_58c551d7-94bc-4007-8ab4-ba7dda7ac66f/session_b491a352-162a-47e2-a350-a593ca589a3f/media/f_b99ff10f-ae46-44ae-adb9-51172c11b7c6.png',
  sevtIcon: 'C:/Users/Sinistero/.kimi-code/sessions/wm_58c551d7-94bc-4007-8ab4-ba7dda7ac66f/session_b491a352-162a-47e2-a350-a593ca589a3f/media/f_dcbb3ada-d857-4ba8-bfe3-14052569b9fe.png',
  plLogo: 'C:/Users/Sinistero/.kimi-code/sessions/wm_58c551d7-94bc-4007-8ab4-ba7dda7ac66f/session_b491a352-162a-47e2-a350-a593ca589a3f/media/f_e143aa65-12a3-4cc9-8b6e-8517c1c5f267.png',
  plIcon: 'C:/Users/Sinistero/.kimi-code/sessions/wm_58c551d7-94bc-4007-8ab4-ba7dda7ac66f/session_b491a352-162a-47e2-a350-a593ca589a3f/media/f_dfdb4a6a-4581-4c0b-b1b0-c547f2d60130.png',
};

function movie(k, t, y) { return { ratingKey: k, type: 'movie', key: '/library/metadata/' + k, title: t, year: y, duration: 5400000, thumb: '', art: '', addedAt: Date.now() - k, viewCount: 0, librarySectionID: 1, Media: [{ videoResolution: '1080', audioCodec: 'aac', container: 'mp4', videoCodec: 'h264', Part: [{ key: '/library/parts/' + k + '/f.mp4', file: 'f.mp4', container: 'mp4', size: 1000 }] }] }; }
const sections = { MediaContainer: { friendlyName: 'Home Theatre', Directory: [{ key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' }, { key: 3, title: 'Arabic Movies', type: 'movie' }, { key: 4, title: 'Documentaries', type: 'movie' }] } };
const onDeck = { MediaContainer: { Metadata: [{ ratingKey: 501, type: 'episode', title: 'Episode 5', index: 5, duration: 2700000, thumb: '', viewOffset: 1200000, addedAt: Date.now(), Media: [{ videoResolution: '1080' }] }] } };
const movies = { MediaContainer: { Metadata: [movie(101, 'Movie One', 2021), movie(102, 'Another Film', 2023)] } };
const shows = { MediaContainer: { Metadata: [{ ratingKey: 201, type: 'show', title: 'Series Alpha', year: 2020, thumb: '', addedAt: Date.now(), viewCount: 0 }] } };
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); const p = req.url.split('?')[0]; const q = req.url.split('?')[1] || '';
  const send = (b) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); };
  if (p === '/plex/library/sections') return send(sections);
  if (p === '/plex/library/onDeck') return send(onDeck);
  if (p === '/plex/library/sections/1/all' || p === '/plex/library/sections/3/all' || p === '/plex/library/sections/4/all') return send(movies);
  if (p === '/plex/library/sections/2/all') return send(q.indexOf('type=4') > -1 ? { MediaContainer: { Metadata: [] } } : shows);
  if (p === '/plex/hubs/search') return send({ MediaContainer: { Hub: [{ type: 'movie', Metadata: [movie(101, 'Movie One', 2021)] }] } });
  if (/^\/plex\/library\/metadata\/\d+$/.test(p)) return send({ MediaContainer: { Metadata: [movie(101, 'Movie One', 2021)] } });
  return send({ MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9358, dir = path.join(process.cwd(), '.vgb2');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, wait = 1800) { await send('Page.navigate', { url: u }); await sleep(wait); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(name) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', name); } }
async function shotClip(name, x, y, w, h) { const m = await send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: w, height: h, scale: 2 } }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', name); } }
const RESULTS = []; function log(id, status, evidence) { RESULTS.push({ id, status, evidence }); console.log(`[${status}] ${id} :: ${evidence}`); }
function pngSize(p) { try { const b = fs.readFileSync(p); if (b.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') return null; return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; } catch (e) { return null; } }
function sha(p) { try { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'); } catch (e) { return null; } }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['*supabase*'] });

  async function freshPlexla(prefsObj) {
    await nav(PLEXLA, 400);
    const pj = prefsObj ? `localStorage.setItem('plexla.prefs', ${JSON.stringify(JSON.stringify(prefsObj))});` : '';
    await ev(`localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}'); ${pj}`);
    await nav(PLEXLA, 2000);
  }

  // ---- BG01/BG02/BG03: masters exist, decode, correct roles ----
  const m = { sl: pngSize(BR + '/sevt/sevt-logo.png'), si: pngSize(BR + '/sevt/sevt-app-icon.png'), pl: pngSize(BR + '/plexla/plexla-logo.png'), pi: pngSize(BR + '/plexla/plexla-app-icon.png') };
  log('BG01 four masters exist', (m.sl && m.si && m.pl && m.pi) ? 'PASS' : 'FAIL', JSON.stringify(m));
  const rolesOk = m.sl && m.pl && Math.abs(m.sl.w / m.sl.h - 3) < 0.2 && Math.abs(m.pl.w / m.pl.h - 3) < 0.2 && m.si.w === m.si.h && m.pi.w === m.pi.h;
  log('BG02/03 decode + correct roles', rolesOk ? 'PASS' : 'FAIL', `logos ~3:1, icons square`);
  // BG04 masters unmodified (sha equal to supplied)
  const same = sha(BR + '/sevt/sevt-logo.png') === sha(SRC.sevtLogo) && sha(BR + '/sevt/sevt-app-icon.png') === sha(SRC.sevtIcon) && sha(BR + '/plexla/plexla-logo.png') === sha(SRC.plLogo) && sha(BR + '/plexla/plexla-app-icon.png') === sha(SRC.plIcon);
  log('BG04 masters unmodified', same ? 'PASS' : 'FAIL', 'sha256 matches supplied files');
  // BG05 derivatives aspect
  const dh = pngSize(BR + '/sevt/sevt-logo-header.png'), dpl = pngSize(BR + '/plexla/plexla-logo-header.png');
  const di = pngSize(BR + '/plexla/plexla-icon-128.png');
  const bg05 = dh && dpl && di && Math.abs(dh.w / dh.h - m.sl.w / m.sl.h) < 0.2 && Math.abs(dpl.w / dpl.h - m.pl.w / m.pl.h) < 0.2 && di.w === di.h;
  log('BG05 derivatives preserve aspect', bg05 ? 'PASS' : 'FAIL', `sevtHeader=${dh && dh.w + 'x' + dh.h} plHeader=${dpl && dpl.w + 'x' + dpl.h} icon128=${di && di.w + 'x' + di.h}`);

  // ---- SEVT integration ----
  await setV(1366, 768); await nav(SEVT, 2400);
  const bg06 = await ev(`(function(){var i=document.querySelector('.brand .brand-logo');if(!i)return{found:false};var r=i.getBoundingClientRect();return{found:true,nw:i.naturalWidth,dw:r.width,dh:r.height,bg:getComputedStyle(i).backgroundColor};})()`);
  log('BG06 SEVT horizontal logo in header', (bg06 && bg06.found && bg06.nw > 0 && bg06.dw > 0) ? 'PASS' : 'FAIL', JSON.stringify(bg06));
  await shot('b2-sevt-home-1366x768');
  // BG08 favicon links resolve
  const favLinks = await ev(`Array.from(document.querySelectorAll('link[rel~=icon]')).map(function(l){return l.getAttribute('href')})`);
  let favOk = favLinks && favLinks.length > 0; const badFav = [];
  for (const h of favLinks || []) { const r = await fetch(SITE + '/' + h.replace(/^\.?\//, '')); if (r.status !== 200) { favOk = false; badFav.push(h + ':' + r.status); } }
  log('BG08 SEVT favicon loads', favOk ? 'PASS' : 'FAIL', 'links=' + JSON.stringify(favLinks) + (badFav.length ? ' bad=' + badFav.join(',') : ''));
  // BG09/BG10 manifest + identity/share unchanged
  let man = null; try { man = await (await fetch(SITE + '/manifest.webmanifest')).json(); } catch (e) {}
  let manOk = man && man.icons && man.icons.length >= 4; const badMan = [];
  for (const ic of (man && man.icons) || []) { const r = await fetch(SITE + '/' + ic.src); if (r.status !== 200) { manOk = false; badMan.push(ic.src + ':' + r.status); } }
  log('BG09 PWA manifest icons valid', manOk ? 'PASS' : 'FAIL', 'icons=' + (man ? man.icons.length : 0) + (badMan.length ? ' bad=' + badMan.join(',') : ''));
  const identityOk = man && /^SEVT/.test(man.name || '') && man.short_name === 'SEVT' && man.share_target && man.share_target.action === 'share.html';
  log('BG10 PWA identity/share unchanged', identityOk ? 'PASS' : 'FAIL', JSON.stringify({ name: man && man.name, short: man && man.short_name, share: man && man.share_target && man.share_target.action }));
  // BG07 compact icon at narrow viewport
  await setV(390, 844); await nav(SEVT, 2400);
  const bg07 = await ev(`(function(){var l=document.querySelector('.brand .brand-logo');var ic=document.querySelector('.brand .brand-icon');function shown(e){return e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;}return{logoShown:shown(l),iconShown:shown(ic),iconNw:ic?ic.naturalWidth:0};})()`);
  log('BG07 SEVT icon in compact', (bg07 && bg07.iconShown && bg07.iconNw > 0 && !bg07.logoShown) ? 'PASS' : 'FAIL', JSON.stringify(bg07));
  await shot('b2-sevt-mobile-390x844');
  await setV(844, 390); await nav(SEVT, 2200); await shot('b2-sevt-landscape-844x390');
  await setV(1180, 919); await nav(SEVT, 2200); await shot('b2-sevt-compact-1180x919');
  // BG11 share page branding + functionality
  await setV(1366, 768); await nav(SITE + '/share.html', 1600);
  const bg11 = await ev(`(function(){var im=document.querySelector('.mark');var h=document.querySelector('h1');var btn=document.querySelector('.btn');return{imgNw:im?im.naturalWidth:0, h1:h?h.textContent:null, btn:btn?btn.textContent:null};})()`);
  log('BG11 share page branding + function', (bg11 && bg11.imgNw > 0 && bg11.h1 === 'SEVT' && /Open SEVT/.test(bg11.btn || '')) ? 'PASS' : 'FAIL', JSON.stringify(bg11));
  await shot('b2-sevt-share-1366x768');
  // BG25 SEVT functionality preserved (tabs/gadgets)
  await nav(SEVT, 2400);
  const sevtFn = await ev(`(function(){var tabs=document.querySelectorAll('.tab').length;var gadgets=document.querySelectorAll('.gadget').length;return{tabs:tabs,gadgets:gadgets};})()`);
  log('BG25 SEVT functionality preserved', (sevtFn.tabs >= 5) ? 'PASS' : 'FAIL', JSON.stringify(sevtFn));

  // ---- SEVT media tile ----
  await setV(1366, 768); await nav(SEVT, 2400);
  await ev(`(function(){var t=document.querySelector('.tab[data-view="media"]');if(t){t.click();return 'ok';}return 'none';})()`); await sleep(900);
  const tile = await ev(`(function(){var b=Array.from(document.querySelectorAll('.media-tile')).find(function(x){return /PLEXLA/.test(x.textContent)});if(!b)return{found:false};var img=b.querySelector('img');var lm=b.querySelector('.media-logo');return{found:true,name:b.textContent.trim(),src:img?img.getAttribute('src'):null,nw:img?img.naturalWidth:0,logoBg:lm?getComputedStyle(lm).backgroundColor:null};})()`);
  log('BG13 PLEXLA icon in SEVT tile (no white plate)', (tile && tile.found && tile.src && tile.src.indexOf('branding/plexla') > -1 && tile.nw > 0 && !/255, 255, 255/.test(tile.logoBg || '')) ? 'PASS' : 'FAIL', JSON.stringify(tile));
  await shot('b2-sevt-media-1366x768');
  // BG19 tile opens canonical app
  await ev(`(function(){var b=Array.from(document.querySelectorAll('.media-tile')).find(function(x){return /PLEXLA/.test(x.textContent)});if(b)b.click();return 'ok';})()`);
  await sleep(1800);
  const bg19 = await ev(`({path:location.pathname, title:document.title})`);
  log('BG19 SEVT tile opens PLEXLA', (bg19 && /\/apps\/plexla\.html$/.test(bg19.path)) ? 'PASS' : 'FAIL', JSON.stringify(bg19));

  // ---- PLEXLA integration ----
  await setV(1180, 919); await freshPlexla(null);
  const bg12 = await ev(`(function(){var i=document.querySelector('.brand .brand-logo');if(!i)return{found:false};var r=i.getBoundingClientRect();return{found:true,nw:i.naturalWidth,dw:r.width,dh:r.height,parentBg:getComputedStyle(i.parentElement).backgroundColor};})()`);
  log('BG12 PLEXLA horizontal logo in header', (bg12 && bg12.found && bg12.nw > 0 && bg12.dw > 0) ? 'PASS' : 'FAIL', JSON.stringify(bg12));
  await shot('b2-plexla-home-1180x919');
  // BG16 no white plates (logo parent + topbar)
  const bg16 = await ev(`(function(){var lg=document.querySelector('.brand .brand-logo');var tb=document.querySelector('.topbar-brand');return{logoParentBg:lg?getComputedStyle(lg.parentElement).backgroundColor:null, logoBg:lg?getComputedStyle(lg).backgroundColor:null, topbarBg:tb?getComputedStyle(tb).backgroundColor:null};})()`);
  const notWhite = (s) => s && !/255, 255, 255/.test(s) && !/^rgb\(255/.test(s);
  log('BG16 white plates removed', (notWhite(bg16.logoParentBg) && notWhite(bg16.logoBg) && notWhite(bg16.topbarBg)) ? 'PASS' : 'FAIL', JSON.stringify(bg16));
  // BG17/BG18: image transparency at corners + bright lettering (canvas)
  const imgCheck = await ev(`new Promise(function(res){var im=new Image();im.onload=function(){var c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;var x=c.getContext('2d');x.drawImage(im,0,0);var W=im.naturalWidth,H=im.naturalHeight;function a(px,py){return x.getImageData(px,py,1,1).data[3];}var corners=[a(1,1),a(W-2,1),a(1,H-2),a(W-2,H-2)];var d=x.getImageData(0,0,W,H).data;var bright=0,op=0;for(var i=0;i<d.length;i+=4){if(d[i+3]>200){op++;var b=(d[i]+d[i+1]+d[i+2])/3;if(b>170)bright++;}}res({corners:corners,opaque:op,brightFrac:op?bright/op:0});};im.onerror=function(){res({err:1});};im.src='../assets/branding/plexla/plexla-logo.png';})`);
  const cornersTransparent = imgCheck && imgCheck.corners && imgCheck.corners.every(v => v < 20);
  log('BG17 no dark rectangle (transparent corners)', cornersTransparent ? 'PASS' : 'FAIL', JSON.stringify(imgCheck && imgCheck.corners));
  log('BG18 metallic-white lettering readable', (imgCheck && imgCheck.brightFrac > 0.2) ? 'PASS' : 'FAIL', 'brightFrac=' + (imgCheck ? imgCheck.brightFrac.toFixed(2) : '?'));
  // BG14 compact/collapsed icon
  await ev(`document.querySelector('#sidebarToggle').click()`); await sleep(300);
  const bg14 = await ev(`(function(){var tb=document.querySelector('.topbar-brand');if(!tb)return{found:false};var s=getComputedStyle(tb);return{shown:s.display!=='none',nw:tb.naturalWidth,bg:s.backgroundColor};})()`);
  log('BG14 PLEXLA compact uses square icon', (bg14 && bg14.shown && bg14.nw > 0 && !/255, 255, 255/.test(bg14.bg || '')) ? 'PASS' : 'FAIL', JSON.stringify(bg14));
  await shot('b2-plexla-collapsed-1180x919');
  // close-up of logo (before collapsing ideally) — capture expanded logo rect
  await ev(`(function(){var b=document.querySelector('#sidebarToggle');if(document.body.classList.contains('sidebar-collapsed'))b.click();return 'ok';})()`); await sleep(300);
  const rect = await ev(`(function(){var i=document.querySelector('.brand .brand-logo');if(!i)return null;var r=i.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  if (rect && rect.w > 0) await shotClip('b2-plexla-logo-closeup', Math.max(0, rect.x - 10), Math.max(0, rect.y - 10), rect.w + 20, rect.h + 20);
  // BG15 favicon
  const plFav = await ev(`Array.from(document.querySelectorAll('link[rel~=icon]')).map(function(l){return l.getAttribute('href')})`);
  let plFavOk = plFav && plFav.length > 0;
  for (const h of plFav || []) { const r = await fetch(SITE + '/apps/' + h); if (r.status !== 200) plFavOk = false; }
  log('BG15 PLEXLA favicon loads', plFavOk ? 'PASS' : 'FAIL', JSON.stringify(plFav));
  // BG20 back to SEVT
  const back = await ev(`(function(){var a=document.querySelector('#backSevt');return a?a.href:null;})()`);
  log('BG20 Back to SEVT target', (back && back.indexOf('/sevt/#media') > -1) ? 'PASS' : 'FAIL', 'href=' + back);
  // BG21 legacy redirect
  await nav(SITE + '/apps/plexer.html?z=2#k', 1600);
  const red = await ev(`({path:location.pathname, search:location.search, hash:location.hash})`);
  log('BG21 legacy redirect', (red && /\/apps\/plexla\.html$/.test(red.path) && red.search === '?z=2' && red.hash === '#k') ? 'PASS' : 'FAIL', JSON.stringify(red));
  // BG22-24 server config + prefs + controls
  await freshPlexla({ customRows: [], arrangement: [{ id: 'b:continue', kind: 'builtin', key: 'continue', hidden: false }, { id: 'b:movies', kind: 'builtin', key: 'movies', hidden: false }] });
  const cfg = await ev(`({bridge:localStorage.getItem('plexla.bridge'), conn:(document.querySelector('#connInd')||{}).className})`);
  log('BG22 server config preserved', (cfg.bridge && cfg.bridge.indexOf('9460') > -1 && cfg.conn === 'conn ok') ? 'PASS' : 'FAIL', JSON.stringify(cfg));
  const prefs = await ev(`(function(){try{return JSON.parse(localStorage.getItem('plexla.prefs')||'{}').arrangement.length;}catch(e){return 0;}})()`);
  log('BG23 arrangement preserved', prefs >= 2 ? 'PASS' : 'FAIL', 'arrangement=' + prefs);
  const ctrl = await ev(`(function(){return{back:!!document.querySelector('#backSevt'),search:!!document.querySelector('#searchInput'),settings:!!document.querySelector('#settingsBtn'),nav:document.querySelectorAll('.nav-item').length};})()`);
  log('BG24 application controls accessible', (ctrl.back && ctrl.search && ctrl.settings && ctrl.nav >= 3) ? 'PASS' : 'FAIL', JSON.stringify(ctrl));

  // ---- responsive sweep: SEVT + PLEXLA ----
  const VPS = [[1920,1140],[1920,1079],[1180,980],[1180,919],[1366,768],[1024,768],[773,601],[768,1024],[390,844],[844,390],[320,568]];
  for (const [w,h] of VPS) {
    await setV(w,h); await nav(SEVT, 2200);
    const s = await ev(`(function(){var de=document.documentElement;var lg=document.querySelector('.brand .brand-logo');var ic=document.querySelector('.brand .brand-icon');function shown(e){return e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;}return{sw:de.scrollWidth,iw:window.innerWidth,logo:shown(lg),icon:shown(ic),fs:!!document.querySelector('#fsBtn'),acct:!!document.querySelector('#signinBtn')};})()`);
    const ok = (s.sw - s.iw) <= 1 && (s.logo || s.icon) && s.fs;
    log('SEVT VP ' + w + 'x' + h, ok ? 'PASS' : 'FAIL', `overflow=${s.sw - s.iw} logo=${s.logo} icon=${s.icon} fs=${s.fs} acct=${s.acct}`);
    await setV(w,h); await freshPlexla(null);
    const p = await ev(`(function(){var de=document.documentElement;var lg=document.querySelector('.brand .brand-logo');var ic=document.querySelector('.topbar-brand');function shown(e){return e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;}return{sw:de.scrollWidth,iw:window.innerWidth,logo:shown(lg),icon:shown(ic),back:!!document.querySelector('#backSevt'),home:!!document.querySelector('#homeRows .section')};})()`);
    const pok = (p.sw - p.iw) <= 1 && (p.logo || p.icon) && p.back && p.home;
    log('PLEXLA VP ' + w + 'x' + h, pok ? 'PASS' : 'FAIL', `overflow=${p.sw - p.iw} logo=${p.logo} icon=${p.icon} home=${p.home}`);
  }
  // mobile screenshots
  await setV(390,844); await freshPlexla(null); await shot('b2-plexla-mobile-390x844');
  await setV(844,390); await freshPlexla(null); await shot('b2-plexla-landscape-844x390');
  await setV(1180,919); await freshPlexla(null); await shot('b2-plexla-compact-1180x919');

  chrome.kill(); server.close();
  console.log('\n=== RESULTS JSON ==='); console.log(JSON.stringify(RESULTS, null, 1)); console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch {} try { server.close(); } catch {} process.exit(1); });
