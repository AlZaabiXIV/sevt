import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.9 — Series Navigation System acceptance (show → season → episode → play).
const SITE = 'http://127.0.0.1:8899', APP = SITE + '/apps/plexla.html';
const PORT = 9475, CONNECTOR_PORT = 9617;
const FIX = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');
const OUT = path.join(process.cwd(), 'DONE', 'screenshots', 'stage039');
fs.mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0; const obs = [];
const log = (id, ok, ev) => { obs.push({ id, ok: !!ok, evidence: String(ev).slice(0, 700) }); if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + ev); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + ev); } };

const show = { ratingKey: 900, key: '/library/metadata/900', type: 'show', title: 'AVRC Series', year: 2021,
  thumb: '/library/metadata/900/thumb/1', art: '', summary: 'A controlled series.', leafCount: 6, viewedLeafCount: 0,
  addedAt: Date.now(), librarySectionID: 2, childCount: 3, contentRating: 'TV-14', Genre: [{ tag: 'Drama' }] };
const seasons = [
  { ratingKey: 910, type: 'season', index: 1, title: 'Season 1', leafCount: 3, viewedLeafCount: 1, thumb: '/library/metadata/910/thumb/1' },
  { ratingKey: 911, type: 'season', index: 2, title: 'Season 2', leafCount: 2, viewedLeafCount: 0, thumb: '/library/metadata/911/thumb/1' },
  { ratingKey: 912, type: 'season', index: 0, title: 'Specials', leafCount: 1, viewedLeafCount: 0, thumb: '/library/metadata/912/thumb/1' }
];
const eps = (seasonKey) => [1, 2, 3].slice(0, seasonKey === 911 ? 2 : 1).map((n) => ({
  ratingKey: seasonKey * 10 + n, type: 'episode', index: n, parentIndex: seasonKey === 910 ? 1 : seasonKey === 911 ? 2 : 0,
  parentRatingKey: seasonKey, grandparentRatingKey: 900, grandparentTitle: 'AVRC Series',
  title: 'Episode ' + n, duration: 40000, viewOffset: n === 1 && seasonKey === 910 ? 8000 : 0,
  thumb: '', Media: [{ id: 'e', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [{ key: '/library/parts/' + (seasonKey * 10 + n) + '/e.mkv' }] }]
}));

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1'); const p = u.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/health') return json({ ok: true, upstream: 'online', version: '2.2.5-avrc' });
  if (p === '/plex/library/sections') return json({ MediaContainer: { size: 1, Directory: [{ key: 2, title: 'TV Shows', type: 'show' }] } });
  if (/sections\/2\/all$/.test(p)) return json({ MediaContainer: { size: 1, Metadata: [show] } });
  if (/metadata\/900$/.test(p)) return json({ MediaContainer: { Metadata: [show] } });
  if (/metadata\/900\/children$/.test(p)) return json({ MediaContainer: { size: seasons.length, Directory: seasons } });
  const sm = /^\/plex\/library\/metadata\/(91\d)$/.exec(p);
  if (sm) {
    const s = seasons.filter((x) => String(x.ratingKey) === sm[1])[0];
    return json({ MediaContainer: { Metadata: [s] } });
  }
  const sc = /^\/plex\/library\/metadata\/(91\d)\/children$/.exec(p);
  if (sc) return json({ MediaContainer: { size: 3, Metadata: eps(Number(sc[1])) } });
  const em = /^\/plex\/library\/metadata\/(91\d\d)$/.exec(p);
  if (em) {
    const sid = Math.floor(Number(em[1]) / 10);
    const e = eps(sid).filter((x) => String(x.ratingKey) === em[1])[0];
    return json({ MediaContainer: { Metadata: [e] } });
  }
  if (/children$/.test(p)) return json({ MediaContainer: { Metadata: [] } });
  if (p === '/plex/library/onDeck') return json({ MediaContainer: { size: 0, Metadata: [] } });
  if (p.includes('/thumb')) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(path.join(FIX, 'thumb.png'))); }
  if (p.includes('/transcode/universal/start.m3u8')) { res.setHeader('Content-Type', 'application/vnd.apple.mpegurl'); return res.end(fs.readFileSync(path.join(FIX, 'hls', 'index.m3u8'))); }
  const seg = /(seg\d+\.ts)$/.exec(p);
  if (seg) { res.setHeader('Content-Type', 'video/mp2t'); return res.end(fs.readFileSync(path.join(FIX, 'hls', seg[1]))); }
  if (p === '/plex/availability') return json({ status: 'available' });
  json({ MediaContainer: { Metadata: [], Directory: [] } });
});

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = 'F:/My_Projects/SEVT/.vs039-sns';
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const errors = [];
const send = (m, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params })); });
const ev = async (e) => { const m = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: (m.result.exceptionDetails.exception || {}).description }; return m.result && m.result.result ? m.result.result.value : undefined; };
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(m.result.data, 'base64')); }
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

(async () => {
  await new Promise((r) => server.listen(CONNECTOR_PORT, '127.0.0.1', r));
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(((m.params.exceptionDetails.exception || {}).description || '').slice(0, 160));
  }; });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: APP }); await sleep(1200);
  await ev(`localStorage.clear();
    localStorage.setItem('plexla.bridge','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('plexla.connector.dev','http://127.0.0.1:${CONNECTOR_PORT}');
    localStorage.setItem('sb-hambdrilihbarknynxic-auth-token', JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u',email:'a@b.c'}}));
    sessionStorage.setItem('plexla.session', JSON.stringify({uid:'u',at:Date.now()}));`);
  await send('Page.navigate', { url: APP }); await sleep(7000);

  // Open the show from the sidebar library.
  await ev(`(function(){var n=document.querySelector('.nav-item[data-nav="shows"]'); if(n) n.click();})()`);
  await sleep(3500);
  const listed = await ev(`(function(){return {posters:document.querySelectorAll('.poster').length, keys:Array.prototype.map.call(document.querySelectorAll('[data-key]'),function(x){return x.getAttribute('data-key');}).slice(0,6), body:document.body.innerText.slice(0,140)};})()`);
  console.log('  shows view:', JSON.stringify(listed));
  const opened = await ev(`(function(){var c=document.querySelector('[data-key="900"]'); if(!c) return {found:false, rows:document.querySelectorAll('.poster,.lib-row').length};
    c.click(); return {found:true};})()`);
  await sleep(1600);
  const detail = await ev(`(function(){var t=document.querySelector('.mp-title');return {title:t?t.textContent:'', seasons:document.querySelectorAll('#seasonGrid .season-card').length, hasCast:/Cast|Actors/i.test(document.body.innerText)};})()`);
  log('SNS-01 the show opens its own page', opened.found && detail && /AVRC Series/.test(detail.title || ''), JSON.stringify({ opened, detail }));
  log('SNS-02 the actual seasons are listed', detail && detail.seasons === 3, 'seasons=' + (detail && detail.seasons));
  await shot('sns-show-seasons');

  const order = await ev(`(function(){var h=Array.prototype.map.call(document.querySelectorAll('.mp-main h3'),function(x){return x.textContent;});return h;})()`);
  log('SNS-03 seasons appear before cast and secondary information', order && order[0] === 'Seasons', JSON.stringify(order));

  // Open season 1 and read episodes.
  await ev(`(function(){var b=document.querySelector('#seasonGrid .season-card'); if(b) b.click();})()`);
  await sleep(1500);
  const seasonView = await ev(`(function(){return {episodes:document.querySelectorAll('.ep-card, .epi, [data-ep-key]').length, text:document.body.innerText.slice(0,120)};})()`);
  log('SNS-04 a season opens its actual episodes', seasonView && seasonView.episodes >= 1, JSON.stringify(seasonView));
  await shot('sns-season-episodes');

  // Play the first episode.
  await ev(`(function(){var b=document.querySelector('.ep-card .poster-play, .ep-card [data-play], [data-ep-key] [data-play]') || document.querySelector('[data-play]'); if(b) b.click();})()`);
  await sleep(2600);
  const play = await ev(`(function(){var p=document.getElementById('player'),v=document.getElementById('video');return {hidden:p.hidden,w:v.videoWidth,paused:v.paused,t:Number(v.currentTime.toFixed(1)),title:(document.getElementById('playerTitle')||{}).textContent};})()`);
  log('SNS-05 an episode plays with real video', play && play.hidden === false && play.w > 0 && !play.paused, JSON.stringify(play));
  await ev(`(function(){var b=document.getElementById('playerBack'); if(b) b.click();})()`); await sleep(600);

  // Voice: open the series by name.
  await ev(`(function(){var i=document.getElementById('siniPlexInput'); if(!i) return;
    i.value='open AVRC Series'; var b=document.getElementById('siniPlexSend'); if(b) b.click();})()`);
  await sleep(2500);
  const voice = await ev(`(function(){var t=document.querySelector('.mp-title');return {title:t?t.textContent:'', open:!document.getElementById('detailOverlay').hidden};})()`);
  log('SNS-06 a spoken request opens the series', voice && voice.open && /AVRC Series/.test(voice.title || ''), JSON.stringify(voice));

  log('SNS-07 no uncaught runtime exceptions', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  finish();
})().catch((e) => { console.error('FATAL', e); finish(1); });

function finish(code) {
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  fs.writeFileSync('F:/My_Projects/SEVT/DONE/stage039-sns-results.json', JSON.stringify({ at: new Date().toISOString(), pass, fail, observations: obs }, null, 2));
  try { chrome.kill(); } catch (e) {}
  try { server.close(); } catch (e) {}
  process.exit(code === undefined ? (fail ? 1 : 0) : code);
}
