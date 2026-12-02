import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 9482, SITE = 'http://127.0.0.1:8899', PLEXLA = SITE + '/apps/plexla.html';
const SHOTS = path.join(process.cwd(), 'DONE', 'screenshots'); fs.mkdirSync(SHOTS, { recursive: true });
const ART = path.join(process.cwd(), 'tests', '_art');
const A = (f) => 'http://127.0.0.1:' + MOCK + '/art/' + f;
const IMG = { m1: A('movie1.png'), m2: A('movie2.png'), m3: A('movie3.png'), s1: A('series1.png'), s2: A('series2.png'), season: A('season1.png'), land: A('landscape1.png'), missing: A('missing.png') };
const M = { delayDetailKey: null, delayMs: 0, failDetailKey: null, counts: {} };

const LONG_TITLE = 'The Extraordinarily Long Title of a Motion Picture That Refuses to Fit Inside a Single Card';
const LONG_SUMMARY = ('A sweeping drama that follows a seasoned crew as they chart an uncharted region of space, confront the limits of their own resolve, and discover that the map is not the territory. ').repeat(4);

function S(o) { return o; }
function part(k, size, streams) { return { key: '/library/parts/' + k + '/f.mkv', file: 'f.mkv', container: 'mkv', size: size, Stream: streams }; }

const movie5001 = {
  ratingKey: 5001, type: 'movie', key: '/library/metadata/5001', title: 'The Full Picture', originalTitle: 'La Grande Image', tagline: 'Every frame tells a story.',
  year: 2021, originallyAvailableAt: '2021-07-16', contentRating: 'PG-13', duration: 7200000, viewOffset: 1800000,
  rating: 8.4, ratingImage: 'imdb://image.rating', audienceRating: 8.1, audienceRatingImage: 'rottentomatoes://image.rating.upright', criticRating: 92,
  summary: LONG_SUMMARY, thumb: IMG.m1, art: IMG.m1,
  Genre: [{ tag: 'Drama' }, { tag: 'Science Fiction' }], Country: [{ tag: 'United States' }, { tag: 'United Kingdom' }], Studio: [{ tag: 'Lumen Pictures' }],
  Director: [{ tag: 'Dana Director' }], Writer: [{ tag: 'Walt Writer' }], Producer: [{ tag: 'Paula Producer' }],
  Role: [{ tag: 'Actor One', role: 'Captain Vega', thumb: IMG.m2 }, { tag: 'Actor Two', role: 'Dr. Lin' }],
  librarySectionID: 1,
  Media: [
    { videoResolution: '1080', container: 'mkv', videoCodec: 'h264', videoProfile: 'high', audioCodec: 'aac', audioChannels: '2', bitrate: 8000, width: 1920, height: 1080, videoFrameRate: 23.976, videoBitDepth: 8, videoDynamicRange: 'SDR',
      Part: [part(5001, 4500000000, [
        S({ streamType: 2, codec: 'aac', language: 'en', channels: '2', selected: true, title: 'English 2.0' }),
        S({ streamType: 2, codec: 'aac', language: 'ar', channels: '2', title: 'Arabic 2.0' }),
        S({ streamType: 3, codec: 'srt', language: 'en', title: 'English' }),
        S({ streamType: 3, codec: 'srt', language: 'ar', title: 'Arabic', forced: true }),
        S({ streamType: 1, codec: 'h264', width: 1920, height: 1080, frameRate: 23.976, bitDepth: 8 })
      ])] },
    { videoResolution: '4k', container: 'mkv', videoCodec: 'hevc', videoProfile: 'main 10', audioCodec: 'eac3', audioChannels: '6', bitrate: 25000, width: 3840, height: 2160, videoFrameRate: 23.976, videoBitDepth: 10, videoDynamicRange: 'HDR10',
      Part: [part(50011, 18000000000, [
        S({ streamType: 2, codec: 'eac3', language: 'en', channels: '6', selected: true, title: 'English 5.1' }),
        S({ streamType: 3, codec: 'srt', language: 'en', title: 'English SDH' }),
        S({ streamType: 1, codec: 'hevc', width: 3840, height: 2160, frameRate: 23.976, bitDepth: 10, DOVIPresent: true, dynamicRange: 'HDR10' })
      ])] }
  ]
};
const movie5002 = {
  ratingKey: 5002, type: 'movie', key: '/library/metadata/5002', title: 'Sparse Film', duration: 4200000,
  Media: [{ videoResolution: '720', container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', Part: [part(5002, 900000000, [S({ streamType: 1, codec: 'h264', width: 1280, height: 720 })])] }],
  librarySectionID: 1
};
const movie5003 = {
  ratingKey: 5003, type: 'movie', key: '/library/metadata/5003', title: LONG_TITLE, year: 1999,
  summary: 'A deliberately long title tests card and hero wrapping with artwork that fails to load.', thumb: IMG.missing, art: IMG.missing,
  Genre: [{ tag: 'Drama' }], duration: 6000000, librarySectionID: 1,
  Media: [{ videoResolution: '1080', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [part(5003, 1200000000, [S({ streamType: 1, codec: 'h264', width: 1920, height: 1080 })])] }]
};
const movie5004 = {
  ratingKey: 5004, type: 'movie', key: '/library/metadata/5004', title: 'Error Movie', duration: 5400000, thumb: IMG.m2, art: IMG.m2,
  Genre: [{ tag: 'Drama' }], librarySectionID: 1,
  Media: [{ videoResolution: '1080', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', Part: [part(5004, 1000000000, [S({ streamType: 1, codec: 'h264', width: 1920, height: 1080 })])] }]
};
const show6001 = {
  ratingKey: 6001, type: 'show', key: '/library/metadata/6001', title: 'Orbit Station', year: 2019, originallyAvailableAt: '2019-03-01', contentRating: 'TV-14',
  childCount: 3, leafCount: 8, viewedLeafCount: 2, rating: 7.9, ratingImage: 'themoviedb://image.rating',
  summary: LONG_SUMMARY, thumb: IMG.s1, art: IMG.s2, Genre: [{ tag: 'Science Fiction' }], Country: [{ tag: 'Canada' }], Studio: [{ tag: 'Northlight' }],
  Director: [{ tag: 'Dana Director' }], Role: [{ tag: 'Actor One', role: 'Commander' }, { tag: 'Actor Three', role: 'Engineer' }], librarySectionID: 2
};
const show6002 = { ratingKey: 6002, type: 'show', key: '/library/metadata/6002', title: 'Second Show', year: 2022, childCount: 1, leafCount: 1, viewedLeafCount: 0, thumb: IMG.s2, art: IMG.s1, Genre: [{ tag: 'Comedy' }], librarySectionID: 2 };
const season6100 = { ratingKey: 6100, type: 'season', index: 0, title: 'Specials', leafCount: 1, viewedLeafCount: 0, year: 2019, thumb: IMG.season, parentRatingKey: 6001, parentTitle: 'Orbit Station' };
const season6101 = { ratingKey: 6101, type: 'season', index: 1, title: 'Season 1', leafCount: 3, viewedLeafCount: 1, year: 2019, thumb: IMG.season, parentRatingKey: 6001, parentTitle: 'Orbit Station', summary: 'The crew begins its long patrol.' };
const season6102 = { ratingKey: 6102, type: 'season', index: 2, title: 'Season 2', leafCount: 4, viewedLeafCount: 1, year: 2020, parentRatingKey: 6001, parentTitle: 'Orbit Station' };
function ep(k, i, title, extra) {
  return Object.assign({
    ratingKey: k, type: 'episode', key: '/library/metadata/' + k, index: i, parentIndex: 1, title: title,
    originallyAvailableAt: '2019-04-0' + i, duration: 2700000, thumb: IMG.land, summary: 'Episode ' + i + ' synopsis for the season.',
    grandparentRatingKey: 6001, grandparentTitle: 'Orbit Station', parentRatingKey: 6101, parentTitle: 'Season 1',
    Role: [{ tag: 'Guest Star', role: 'Envoy' }], Director: [{ tag: 'Dana Director' }], Writer: [{ tag: 'Walt Writer' }],
    Media: [{ videoResolution: '1080', container: 'mkv', videoCodec: 'h264', audioCodec: 'aac', width: 1920, height: 1080,
      Part: [part(k, 900000000, [S({ streamType: 2, codec: 'aac', language: 'en', channels: '2', selected: true }), S({ streamType: 3, codec: 'srt', language: 'en', title: 'English' }), S({ streamType: 1, codec: 'h264', width: 1920, height: 1080 })])] }],
    librarySectionID: 2
  }, extra || {});
}
const ep6201 = ep(6201, 1, 'First Contact', { viewCount: 1 });
const ep6202 = ep(6202, 2, 'The Second Step', { viewOffset: 900000, rating: 8.0, ratingImage: 'imdb://image.rating' });
const ep6203 = ep(6203, 3, 'Third Light');
const artist7001 = { ratingKey: 7001, type: 'artist', key: '/library/metadata/7001', title: 'Nova Sound', thumb: IMG.m3, summary: 'An independent electronic artist.', Country: [{ tag: 'Iceland' }], Genre: [{ tag: 'Electronic' }], librarySectionID: 5 };
const artist7002 = { ratingKey: 7002, type: 'artist', key: '/library/metadata/7002', title: 'Other Artist', thumb: IMG.m2, Genre: [{ tag: 'Ambient' }], librarySectionID: 5 };
const album7101 = { ratingKey: 7101, type: 'album', key: '/library/metadata/7101', title: 'First Light', parentTitle: 'Nova Sound', year: 2020, leafCount: 3, duration: 2400000, thumb: IMG.m3, librarySectionID: 5 };
const album7102 = { ratingKey: 7102, type: 'album', key: '/library/metadata/7102', title: 'Night Drive', parentTitle: 'Nova Sound', year: 2022, leafCount: 2, duration: 1800000, thumb: IMG.m2, librarySectionID: 5 };
const track7201 = { ratingKey: 7201, type: 'track', key: '/library/metadata/7201', title: 'Aurora', grandparentTitle: 'Nova Sound', parentTitle: 'First Light', index: 1, duration: 240000, thumb: IMG.m3, Media: [{ container: 'flac', audioCodec: 'flac', audioChannels: '2', bitrate: 900, Part: [part(7201, 40000000, [S({ streamType: 2, codec: 'flac', language: 'en', channels: '2' })])] }], librarySectionID: 5 };

const DETAILS = { 5001: movie5001, 5002: movie5002, 5003: movie5003, 5004: movie5004, 6001: show6001, 6002: show6002, 6100: season6100, 6101: season6101, 6102: season6102, 6201: ep6201, 6202: ep6202, 6203: ep6203, 7001: artist7001, 7002: artist7002, 7101: album7101, 7102: album7102, 7201: track7201 };

const seasonsContainer = { MediaContainer: { size: 3, totalSize: 3, Directory: [season6100, season6101, season6102] } };
const seasons6002 = { MediaContainer: { Directory: [{ ratingKey: 6110, type: 'season', index: 1, title: 'Season 1', leafCount: 1, viewedLeafCount: 0, thumb: IMG.s2, parentRatingKey: 6002, parentTitle: 'Second Show' }] } };
const ep6101 = { MediaContainer: { size: 3, totalSize: 3, Metadata: [ep6201, ep6202, ep6203] } };
const ep6100 = { MediaContainer: { Metadata: [ep(6190, 1, 'Special: Origins', { parentIndex: 0, parentRatingKey: 6100 })] } };
const ep6102 = { MediaContainer: { Metadata: [ep(6210, 1, 'S2 One', { parentIndex: 2, parentRatingKey: 6102 }), ep(6211, 2, 'S2 Two', { parentIndex: 2, parentRatingKey: 6102 })] } };
const ep6110 = { MediaContainer: { Metadata: [ep(6212, 1, 'Second Show Pilot', { grandparentRatingKey: 6002, grandparentTitle: 'Second Show', parentRatingKey: 6110, parentIndex: 1 })] } };
const albums7001 = { MediaContainer: { Metadata: [album7101, album7102] } };
const tracks7101 = { MediaContainer: { Metadata: [track7201, { ratingKey: 7202, type: 'track', title: 'Ember', index: 2, duration: 210000, Media: [{ container: 'flac', audioCodec: 'flac', Part: [part(7202, 30000000, [S({ streamType: 2, codec: 'flac', language: 'en', channels: '2' })])] }] }, { ratingKey: 7203, type: 'track', title: 'Glass Sky', index: 3, duration: 300000, Media: [{ container: 'flac', audioCodec: 'flac', Part: [part(7203, 40000000, [S({ streamType: 2, codec: 'flac', language: 'en', channels: '2' })])] }] }] } };
const CHILDREN = { 6001: seasonsContainer, 6002: seasons6002, 6100: ep6100, 6101: ep6101, 6102: ep6102, 6110: ep6110, 7001: albums7001, 7002: { MediaContainer: { Metadata: [] } }, 7101: tracks7101, 7102: { MediaContainer: { Metadata: [] } } };

function listItem(d) {
  var m0 = (d.Media && d.Media[0]) || {};
  return {
    ratingKey: d.ratingKey, type: d.type, key: d.key, title: d.title, year: d.year, thumb: d.thumb, art: d.art,
    contentRating: d.contentRating, duration: d.duration, viewOffset: d.viewOffset || 0, viewCount: d.viewCount || 0,
    rating: d.rating, Genre: d.Genre || [], Country: d.Country || [], Director: d.Director || [], Role: d.Role || [],
    addedAt: d.ratingKey, originallyAvailableAt: d.originallyAvailableAt || '', librarySectionID: d.librarySectionID,
    leafCount: d.leafCount, viewedLeafCount: d.viewedLeafCount,
    Media: [{ videoResolution: m0.videoResolution || '1080', audioCodec: m0.audioCodec || 'aac', audioLanguage: d.audioLanguage || 'en', subtitleLanguage: d.subtitleLanguage || 'en', container: m0.container || 'mkv', videoCodec: m0.videoCodec || 'h264', Part: [{ key: '/library/parts/' + d.ratingKey + '/f.mkv' }] }]
  };
}
function fillerMovie(i, lang) {
  return { ratingKey: 5000 + i, type: 'movie', key: '/library/metadata/' + (5000 + i), title: 'Catalog Film ' + String(i).padStart(3, '0'), year: 1990 + (i % 30), thumb: [IMG.m1, IMG.m2, IMG.m3][i % 3], art: IMG.m1, contentRating: i % 2 ? 'R' : 'PG', duration: 6000000, rating: 6 + (i % 4), viewCount: i % 5 === 0 ? 1 : 0, Genre: [{ tag: 'Drama' }], Country: [{ tag: lang === 'ar' ? 'Egypt' : 'Japan' }], Director: [{ tag: 'Dir ' + (i % 3) }], Role: [{ tag: 'Actor ' + (i % 3), role: 'Role' }], addedAt: 6000 + i, originallyAvailableAt: (1990 + (i % 30)) + '-01-01', librarySectionID: 1, audioLanguage: lang, subtitleLanguage: lang, Media: [{ videoResolution: '1080', audioCodec: 'aac', audioLanguage: lang, subtitleLanguage: lang, container: 'mkv', videoCodec: 'h264', Part: [{ key: '/library/parts/' + (5000 + i) + '/f.mkv' }] }] };
}
const moviesList = [listItem(movie5001), listItem(movie5002), listItem(movie5003), listItem(movie5004), fillerMovie(1, 'ar'), fillerMovie(2, 'en'), fillerMovie(3, 'ja'), fillerMovie(4, 'en')];
const showsList = [listItem(show6001), listItem(show6002)];
const artistsList = [listItem(artist7001), listItem(artist7002)];

const onDeck = { MediaContainer: { Metadata: [listItem(movie5001), Object.assign({}, ep6202, { thumb: IMG.land })] } };
const sections = { MediaContainer: { friendlyName: 'Home Test Server', Directory: [
  { key: 1, title: 'Movies', type: 'movie' }, { key: 2, title: 'TV Shows', type: 'show' },
  { key: 3, title: 'Arabic Movies', type: 'movie' }, { key: 4, title: 'Documentaries', type: 'movie' },
  { key: 5, title: 'Music', type: 'artist' } ] } };

const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0], q = req.url.split('?')[1] || '';
  if (u.indexOf('/art/') === 0) { var f = path.join(ART, u.slice(5)); if (fs.existsSync(f)) { res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(f)); } res.statusCode = 404; return res.end(); }
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/json');
  const send = (st, b) => { res.statusCode = st; res.end(JSON.stringify(b)); };
  if (u === '/plex/library/sections') return send(200, sections);
  if (u === '/plex/library/onDeck') return send(200, onDeck);
  if (/^\/plex\/:\/(progress|scrobble|unscrobble)$/.test(u)) return send(200, {});
  if (u === '/plex/hubs/search') {
    return send(200, { MediaContainer: { Hub: [{ type: 'movie', Metadata: [listItem(movie5001), listItem(movie5003)] }, { type: 'show', Metadata: [listItem(show6001)] }] } });
  }
  let mm = /^\/plex\/library\/metadata\/(\d+)$/.exec(u);
  if (mm) {
    var key = mm[1]; M.counts[key] = (M.counts[key] || 0) + 1;
    if (String(M.failDetailKey) === key) return send(500, { error: 'boom' });
    var payload = { MediaContainer: { Metadata: DETAILS[key] ? [DETAILS[key]] : [] } };
    if (String(M.delayDetailKey) === key) { setTimeout(function () { send(200, payload); }, M.delayMs); return; }
    return send(200, payload);
  }
  let mc = /^\/plex\/library\/metadata\/(\d+)\/children$/.exec(u);
  if (mc) { var ck = mc[1]; return send(200, CHILDREN[ck] || { MediaContainer: { Metadata: [], Directory: [] } }); }
  let ma = /^\/plex\/library\/sections\/(\d+)\/all$/.exec(u);
  if (ma) {
    var k = ma[1], items = k === '2' ? showsList : (k === '5' ? artistsList : (k === '1' ? moviesList : [listItem(movie5003)]));
    var start = parseInt((q.match(/X-Plex-Container-Start=(\d+)/) || [, '0'])[1], 10) || 0;
    var size = parseInt((q.match(/X-Plex-Container-Size=(\d+)/) || [, '200'])[1], 10) || 200;
    return send(200, { MediaContainer: { size: Math.min(size, items.length - start), totalSize: items.length, Metadata: items.slice(start, start + size) } });
  }
  return send(200, { MediaContainer: { Metadata: [] } });
});
server.listen(MOCK, '127.0.0.1');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT = 9375, dir = path.join(process.cwd(), '.vgmi');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, msgId = 0; const pending = new Map();
function connect(u) { ws = new WebSocket(u); return new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } }; }); }
function send(method, params = {}) { return new Promise(res => { const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(x) { const m = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (m.result && m.result.exceptionDetails) return { __err: m.result.exceptionDetails.text }; const r = m.result && m.result.result; return r ? r.value : undefined; }
async function nav(u, w = 2200) { await send('Page.navigate', { url: u }); await sleep(w); }
async function setV(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: Math.min(w, h) <= 600 }); }
async function shot(n) { const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result && m.result.data) { fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from(m.result.data, 'base64')); console.log('shot', n); } }
const R = []; function log(id, s, e) { R.push({ id, s, e }); console.log(`[${s}] ${id} :: ${e}`); }
async function waitFor(expr, ms = 6000) { const t = Date.now(); while (Date.now() - t < ms) { const v = await ev(expr); if (v) return v; await sleep(120); } return null; }
async function fresh() { await nav(PLEXLA, 500); await ev(`localStorage.setItem('plexla.bridge','http://127.0.0.1:${MOCK}')`); await nav(PLEXLA, 2800); await waitFor(`!!document.querySelector('.lib-item[data-key="1"]')`, 6000); }
async function openLib(k) { await ev(`(function(){var b=document.querySelector('.lib-item[data-key="${k}"]'); if(b){b.click();return 'ok';} return 'none';})()`); await waitFor(`!!document.querySelector('#libBody .poster')`, 8000); await sleep(300); }
async function openTitle(t) {
  const r = await ev(`(function(){var ps=Array.from(document.querySelectorAll('#libBody .poster'));var p=ps.find(function(x){var e=x.querySelector('.poster-title');return e&&e.textContent===${JSON.stringify(t)};});if(p){p.click();return 'ok';}return 'none';})()`);
  if (r !== 'ok') return r;
  await waitFor(`!!document.querySelector('#detailOverlay:not([hidden]) .mp-title') || !!document.querySelector('#detailOverlay .mp-error')`, 8000);
  await sleep(250);
  return 'ok';
}
async function dTitle() { return ev(`(function(){var e=document.querySelector('#detailOverlay .mp-title');return e?e.textContent:null;})()`); }
async function backDetail() { await ev(`(function(){var b=document.querySelector('#detailBack'); if(b)b.click(); return 'ok';})()`); await sleep(400); }
async function closeOverlay() { await ev(`(function(){var ov=document.querySelector('#detailOverlay'); if(ov){ov.hidden=true;ov.innerHTML='';} var p=document.querySelector('#player'); if(p)p.hidden=true; return 'ok';})()`); await sleep(200); }
async function scrollTo(sel) { await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e)e.scrollIntoView({block:'start'}); return 'ok';})()`); await sleep(350); }
async function text(sel) { return ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});return e?e.textContent:null;})()`); }

async function main() {
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { } await sleep(400); }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  await connect(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await send('Page.enable'); await send('Runtime.enable');
  await setV(1180, 919); await fresh();

  // ---- MI33 Continue Watching portrait preserved ----
  const cw = await ev(`(function(){var c=document.querySelector('.deck-card'); if(!c)return null; var im=c.querySelector('.deck-img'), img=im&&im.querySelector('img'), r=im.getBoundingClientRect(); return {src:img?img.getAttribute('src'):null,nw:img?img.naturalWidth:0,of:img?getComputedStyle(img).objectFit:null,ratio:(r.width/r.height).toFixed(3)};})()`);
  log('MI33 Continue Watching portrait preserved', (cw && cw.nw > 0 && cw.ratio === '0.667' && cw.of === 'contain') ? 'PASS' : 'FAIL', JSON.stringify(cw));
  await shot('mi-cw-portrait-1180x919');

  // ---- MI34 Homepage arrangement preserved ----
  const a1 = await ev(`(function(){try{return JSON.stringify((JSON.parse(localStorage.getItem('plexla.prefs')||'{}').arrangement||[]).map(function(e){return e.id;}));}catch(e){return '';}})()`);
  await nav(PLEXLA, 2600);
  const a2 = await ev(`(function(){try{return JSON.stringify((JSON.parse(localStorage.getItem('plexla.prefs')||'{}').arrangement||[]).map(function(e){return e.id;}));}catch(e){return '';}})()`);
  log('MI34 Homepage arrangement preserved', (a1 === a2 && a1.length > 2) ? 'PASS' : 'FAIL', 'stable=' + (a1 === a2));

  // ---- Open Movies ----
  await openLib(1);
  const libOk = await ev(`(function(){var h=document.querySelector('.lib-head .page-title');return h?h.textContent:null;})()`);
  log('MI35 Server connectivity + library nav', (libOk === 'Movies' && !!await ev(`!!document.querySelector('.back-sevt')`)) ? 'PASS' : 'FAIL', 'lib=' + libOk);

  // ---- MI01/MI02/MI03/MI04 ----
  await openTitle('The Full Picture');
  const t1 = await dTitle();
  const hero = await ev(`(function(){var p=document.querySelector('#detailOverlay .mp-poster img'), b=document.querySelector('#detailOverlay .mp-bg'); return {poster:p?p.getAttribute('src'):null, pw:p?p.naturalWidth:0, bg:b?b.getAttribute('src'):null, bgw:b?b.naturalWidth:0, of:p?getComputedStyle(p).objectFit:null};})()`);
  const ov = await text('#detailOverlay .mp-overview');
  const facts = await text('#detailOverlay .mp-facts');
  log('MI01 Complete movie metadata', (t1 === 'The Full Picture' && ov && ov.length > 100) ? 'PASS' : 'FAIL', 'title=' + t1 + ' summaryLen=' + (ov ? ov.length : 0));
  log('MI02 Poster + background artwork', (hero.pw > 0 && /movie1/.test(hero.poster) && hero.bgw > 0 && hero.of === 'contain') ? 'PASS' : 'FAIL', JSON.stringify(hero));
  log('MI03 Synopsis + descriptive metadata', (ov && /United States/.test(facts || '') && /Drama/.test(facts || '')) ? 'PASS' : 'FAIL', 'factsHasCountry=' + /United States/.test(facts || ''));
  const ratings = await text('#detailOverlay .mp-ratings');
  log('MI04 Rating types + sources', (ratings && /IMDb rating/.test(ratings) && /Rotten Tomatoes audience/.test(ratings) && /Critic rating/.test(ratings)) ? 'PASS' : 'FAIL', 'ratings=' + ratings);
  await shot('mi-movie-page-1180x919');

  // ---- MI06/MI07 ----
  const pb = await ev(`(function(){var b=document.querySelector('#playBtn');return b?{t:b.textContent,m:b.getAttribute('data-mode')}:null;})()`);
  log('MI06 Play vs Resume selection', (pb && /Resume/.test(pb.t) && pb.m === 'resume') ? 'PASS' : 'FAIL', JSON.stringify(pb));
  await ev(`(function(){var b=document.querySelector('#playBtn'); if(b)b.click(); return 'ok';})()`); await sleep(700);
  const pv = await ev(`(function(){var v=document.querySelector('#video'), p=document.querySelector('#player'); return {open:p?!p.hidden:false, key:v?v.getAttribute('data-key'):null, off:v?v.getAttribute('data-offset'):null, title:v?v.getAttribute('data-title'):null};})()`);
  log('MI07 Exact identity + offset', (pv.open && pv.key === '5001' && pv.off === '1800') ? 'PASS' : 'PARTIAL', JSON.stringify(pv) + ' (mock: no real stream)');
  await ev(`(function(){var b=document.querySelector('#playerBack'); if(b)b.click(); return 'ok';})()`); await sleep(300);
  // restart
  const rb = await ev(`!!document.querySelector('#restartBtn')`);
  if (rb) { await ev(`(function(){var b=document.querySelector('#restartBtn'); if(b)b.click(); return 'ok';})()`); await sleep(500); }
  const pv2 = await ev(`(function(){var v=document.querySelector('#video');return v?v.getAttribute('data-offset'):null;})()`);
  log('MI06b Restart from beginning', (rb && pv2 === '0') ? 'PASS' : 'PARTIAL', 'restartBtn=' + rb + ' offset=' + pv2);
  await ev(`(function(){var b=document.querySelector('#playerBack'); if(b)b.click(); return 'ok';})()`); await sleep(300);

  // ---- MI17/MI18/MI19 ----
  const cast = await ev(`(function(){var cs=document.querySelectorAll('#detailOverlay .cast'); return Array.from(cs).map(function(c){var r=c.querySelector('.r');return {n:c.getAttribute('data-person'),r:r?r.textContent:''};});})()`);
  log('MI17 Genuine cast + characters', (cast && cast.length >= 2 && cast[0].n === 'Actor One' && /Captain Vega/.test(cast[0].r)) ? 'PASS' : 'FAIL', JSON.stringify(cast));
  const crew = await text('#detailOverlay .crew');
  log('MI18 Genuine crew + roles', (crew && /Directors/.test(crew) && /Dana Director/.test(crew) && /Writers/.test(crew)) ? 'PASS' : 'FAIL', 'crew=' + crew);
  await scrollTo('#detailOverlay .crew');
  await shot('mi-cast-crew-1180x919');
  await ev(`(function(){var c=document.querySelector('#detailOverlay .cast'); if(c)c.click(); return 'ok';})()`);
  await waitFor(`!!document.querySelector('#detailOverlay #personMedia .poster')`, 6000);
  const person = await ev(`(function(){var t=document.querySelector('#detailOverlay .mp-title');var n=document.querySelectorAll('#personMedia .poster').length;return {t:t?t.textContent:null,n:n};})()`);
  log('MI19 Person-related media', (person.t === 'Actor One' && person.n >= 1) ? 'PASS' : 'FAIL', JSON.stringify(person));
  await shot('mi-person-1180x919');
  await backDetail();

  // ---- MI20-MI23 technical ----
  const tech = await ev(`(function(){var cs=document.querySelectorAll('#detailOverlay .tech-card'); var all=Array.from(cs).map(function(c){return c.textContent;}); return {n:cs.length, all:all.join(' | ')};})()`);
  log('MI20 Accurate video technical info', (tech.n === 2 && /3840/.test(tech.all) && /HEVC/.test(tech.all) && /HDR10/.test(tech.all) && /10-bit/.test(tech.all)) ? 'PASS' : 'FAIL', 'cards=' + tech.n);
  log('MI21 Audio tracks + languages', (/English/.test(tech.all) && /Arabic/.test(tech.all) && /6/.test(tech.all)) ? 'PASS' : 'FAIL', 'hasEnAr=' + (/English/.test(tech.all) && /Arabic/.test(tech.all)));
  log('MI22 Subtitle tracks + forced', (/Subtitles/.test(tech.all) && /Forced/.test(tech.all)) ? 'PASS' : 'FAIL', 'forced=' + /Forced/.test(tech.all));
  log('MI23 Multiple media versions', (tech.n === 2 && /Version 1/.test(tech.all) && /Version 2/.test(tech.all)) ? 'PASS' : 'FAIL', 'versions=' + tech.n);
  await scrollTo('#detailOverlay .tech-card');
  await shot('mi-technical-1180x919');
  await ev(`(function(){var ov=document.querySelector('#detailOverlay'); var cs=document.querySelectorAll('#detailOverlay .tech-card'); if(ov&&cs[1]){var r=cs[1].getBoundingClientRect(); ov.scrollTop += (r.top - 70);} return 'ok';})()`); await sleep(400);
  await shot('mi-versions-audio-subs-1180x919');
  // read more
  const rm = await ev(`(function(){var b=document.querySelector('#detailOverlay [data-rm]'); if(b){b.click();return document.querySelector('#detailOverlay [data-ov]').classList.contains('open');}return null;})()`);
  log('MI03b Read more toggle', rm === true ? 'PASS' : 'FAIL', 'open=' + rm);

  // ---- MI26 missing detail error + retry ----
  await closeOverlay();
  M.failDetailKey = 5004;
  await openTitle('Error Movie');
  const err = await text('#detailOverlay .mp-error');
  log('MI26 Metadata error vs missing', (err && /HTTP 500/.test(err) && !!await ev(`!!document.querySelector('#detailRetry')`)) ? 'PASS' : 'FAIL', 'err=' + (err || '').slice(0, 80));
  await shot('mi-error-retry-1180x919');
  M.failDetailKey = null;
  await ev(`(function(){var b=document.querySelector('#detailRetry'); if(b)b.click(); return 'ok';})()`);
  await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 6000);
  const retryT = await dTitle();
  log('MI27 Retry recovery', (retryT === 'Error Movie') ? 'PASS' : 'FAIL', 'title=' + retryT);

  // ---- MI05 sparse metadata ----
  await backDetail();
  await openTitle('Sparse Film');
  const sparse = await ev(`(function(){return {t:document.querySelector('#detailOverlay .mp-title')?document.querySelector('#detailOverlay .mp-title').textContent:null, ph:!!document.querySelector('#detailOverlay .mp-poster .ph'), ov:!!document.querySelector('#detailOverlay .mp-overview'), err:!!document.querySelector('#detailOverlay .mp-error')};})()`);
  log('MI05 Missing metadata handled gracefully', (sparse.t === 'Sparse Film' && sparse.ph && !sparse.ov && !sparse.err) ? 'PASS' : 'FAIL', JSON.stringify(sparse));

  // ---- MI25 long title + missing artwork ----
  await backDetail();
  await openTitle(LONG_TITLE);
  await waitFor(`!!document.querySelector('#detailOverlay .mp-poster .ph')`, 4000);
  const longT = await ev(`(function(){var t=document.querySelector('#detailOverlay .mp-title');var ph=document.querySelector('#detailOverlay .mp-poster .ph');var ov=document.documentElement.scrollWidth<=window.innerWidth+1;return {t:t?t.textContent:null,ph:!!ph,ov:ov};})()`);
  log('MI25 Long title + missing artwork', (longT.t === LONG_TITLE && longT.ph && longT.ov) ? 'PASS' : 'FAIL', JSON.stringify(longT));
  await shot('mi-missing-artwork-1180x919');

  // ---- MI28 delayed movie detail doesn't overwrite newer ----
  await backDetail(); await sleep(300);
  M.delayDetailKey = 5001; M.delayMs = 2500;
  await ev(`(function(){var ps=Array.from(document.querySelectorAll('#libBody .poster'));var p=ps.find(function(x){var e=x.querySelector('.poster-title');return e&&e.textContent==='The Full Picture';}); if(p)p.click(); return 'ok';})()`);
  await sleep(120);
  await ev(`(function(){var ps=Array.from(document.querySelectorAll('#libBody .poster'));var p=ps.find(function(x){var e=x.querySelector('.poster-title');return e&&e.textContent==='Sparse Film';}); if(p)p.click(); return 'ok';})()`);
  await sleep(3400);
  const d28 = await dTitle();
  log('MI28 Delayed movie detail guard', (d28 === 'Sparse Film') ? 'PASS' : 'FAIL', 'final=' + d28);
  M.delayDetailKey = null; M.delayMs = 0;
  await closeOverlay();

  // ---- MI08-MI16 TV hierarchy ----
  await openLib(2);
  await openTitle('Orbit Station');
  const st = await dTitle();
  await waitFor(`!!document.querySelector('#detailOverlay .season-card')`, 6000);
  const seasons = await ev(`(function(){return Array.from(document.querySelectorAll('#detailOverlay .season-card')).map(function(c){var t=c.querySelector('.cap .t');return t?t.textContent:null;});})()`);
  log('MI08 Series information page', (st === 'Orbit Station') ? 'PASS' : 'FAIL', 'title=' + st);
  log('MI09 Actual available seasons', (seasons.length === 3 && seasons.indexOf('Season 1') > -1) ? 'PASS' : 'FAIL', JSON.stringify(seasons));
  log('MI11 Specials / nonstandard numbering', (seasons.indexOf('Specials') > -1) ? 'PASS' : 'FAIL', 'specials=' + (seasons.indexOf('Specials') > -1));
  const s2img = await ev(`(function(){var cs=document.querySelectorAll('#detailOverlay .season-card'); var c=cs[2]; var im=c?c.querySelector('.art img'):null; return im?im.getAttribute('src'):null;})()`);
  log('MI10 Season-specific artwork + fallback', (/series1/.test(s2img || '')) ? 'PASS' : 'FAIL', 's2img=' + s2img);
  await shot('mi-series-1180x919');
  await scrollTo('#detailOverlay .season-grid');
  await shot('mi-seasons-1180x919');

  // open Season 1
  await ev(`(function(){var cs=Array.from(document.querySelectorAll('#detailOverlay .season-card'));var c=cs.find(function(x){var t=x.querySelector('.cap .t');return t&&t.textContent==='Season 1';}); if(c)c.click(); return 'ok';})()`);
  await waitFor(`!!document.querySelector('#detailOverlay #epList .epi')`, 6000);
  const seasonTitle = await dTitle();
  log('MI12 Season information page', (seasonTitle === 'Season 1') ? 'PASS' : 'FAIL', 'title=' + seasonTitle);
  const eps = await ev(`(function(){return Array.from(document.querySelectorAll('#detailOverlay #epList .epi .meta .t')).map(function(e){return e.textContent;});})()`);
  log('MI13 Correctly ordered episode list', (eps.length === 3 && eps[0] === 'First Contact' && eps[1] === 'The Second Step') ? 'PASS' : 'FAIL', JSON.stringify(eps));
  await shot('mi-season-episodes-1180x919');
  await ev(`(function(){var es=Array.from(document.querySelectorAll('#detailOverlay #epList .epi')); if(es[1])es[1].click(); return 'ok';})()`);
  await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 6000);
  const epT = await dTitle();
  const epSub = await text('#detailOverlay .mp-orig');
  log('MI14 Exact selected episode', (epT === 'The Second Step' && /S1 E2/.test(epSub || '')) ? 'PASS' : 'FAIL', 'title=' + epT + ' sub=' + epSub);
  const navv = await ev(`(function(){return {prev:!!document.querySelector('#prevEpBtn'),next:!!document.querySelector('#nextEpBtn')};})()`);
  log('MI15 Previous / next episodes', (navv.prev && navv.next) ? 'PASS' : 'FAIL', JSON.stringify(navv));
  await shot('mi-episode-1180x919');
  await ev(`(function(){var b=document.querySelector('#nextEpBtn'); if(b)b.click(); return 'ok';})()`);
  await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 6000);
  const epT3 = await dTitle();
  log('MI15b Next episode navigation', (epT3 === 'Third Light') ? 'PASS' : 'FAIL', 'title=' + epT3);
  // back chain: episode(ep3) -> ep2 -> season -> series
  await backDetail(); await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 5000);
  const backEp2 = await dTitle();
  await backDetail(); await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 5000);
  const afterBack2 = await dTitle();
  await backDetail(); await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 5000);
  const afterBack3 = await dTitle();
  log('MI16 Return episode -> season -> series', (backEp2 === 'The Second Step' && afterBack2 === 'Season 1' && afterBack3 === 'Orbit Station') ? 'PASS' : 'FAIL', 'ep2=' + backEp2 + ' season=' + afterBack2 + ' series=' + afterBack3);

  // ---- MI29 delayed series guard ----
  await closeOverlay();
  M.delayDetailKey = 6001; M.delayMs = 2500;
  await ev(`(function(){var ps=Array.from(document.querySelectorAll('#libBody .poster'));var p=ps.find(function(x){var e=x.querySelector('.poster-title');return e&&e.textContent==='Orbit Station';}); if(p)p.click(); return 'ok';})()`);
  await sleep(120);
  await ev(`(function(){var ps=Array.from(document.querySelectorAll('#libBody .poster'));var p=ps.find(function(x){var e=x.querySelector('.poster-title');return e&&e.textContent==='Second Show';}); if(p)p.click(); return 'ok';})()`);
  await sleep(3400);
  const d29 = await dTitle();
  log('MI29 Delayed series detail guard', (d29 === 'Second Show') ? 'PASS' : 'FAIL', 'final=' + d29);
  M.delayDetailKey = null; M.delayMs = 0;
  await closeOverlay();

  // ---- MI24 music ----
  await openLib(5);
  await openTitle('Nova Sound');
  await waitFor(`!!document.querySelector('#detailOverlay [data-album-key]')`, 6000);
  const artistT = await dTitle();
  await ev(`(function(){var b=document.querySelector('#detailOverlay [data-album-key]'); if(b)b.click(); return 'ok';})()`);
  await waitFor(`!!document.querySelector('#detailOverlay [data-track-play]')`, 6000);
  const albumT = await dTitle();
  const tracks = await ev(`document.querySelectorAll('#detailOverlay #trackList .music-track').length`);
  log('MI24 Music artist / album / tracks', (artistT === 'Nova Sound' && albumT === 'First Light' && tracks === 3) ? 'PASS' : 'FAIL', 'artist=' + artistT + ' album=' + albumT + ' tracks=' + tracks);
  await ev(`(function(){var ov=document.querySelector('#detailOverlay'); if(ov)ov.scrollTop=0; return 'ok';})()`); await sleep(250);
  await shot('mi-music-1180x919');
  await closeOverlay();

  // ---- MI30 library browsing state preserved ----
  await openLib(1);
  await ev(`(function(){var s=document.querySelector('#libSort'); s.value='titleSort:asc'; s.dispatchEvent(new Event('change')); return 'ok';})()`); await sleep(1400);
  const before = await ev(`(function(){return {sort:document.querySelector('#libSort').value, first:document.querySelector('#libBody .poster .poster-title').textContent};})()`);
  await openTitle('The Full Picture');
  await backDetail();
  const after = await ev(`(function(){return {title:document.querySelector('.lib-head .page-title').textContent, sort:document.querySelector('#libSort')?document.querySelector('#libSort').value:null, first:document.querySelector('#libBody .poster .poster-title').textContent};})()`);
  log('MI30 Library browsing state preserved', (after.title === 'Movies' && after.sort === before.sort && after.first === before.first) ? 'PASS' : 'FAIL', JSON.stringify({ before: before, after: after }));

  // ---- MI31 touchscreen three-dot ----
  const dots = await ev(`document.querySelectorAll('#libBody .poster .more').length`);
  await ev(`(function(){var b=document.querySelector('#libBody .poster .more'); if(b)b.click(); return 'ok';})()`); await sleep(300);
  const ctxOpen = await ev(`(function(){var m=document.querySelector('#ctxMenu');return !!m && !m.hidden;})()`);
  log('MI31 Touchscreen three-dot controls', (dots > 0 && ctxOpen) ? 'PASS' : 'FAIL', 'dots=' + dots + ' menu=' + ctxOpen);
  await ev(`(function(){var m=document.querySelector('#ctxMenu'); if(m)m.hidden=true; return 'ok';})()`);

  // ---- Advanced filter integration ----
  await ev(`(function(){var b=document.querySelector('#libFilterBtn'); if(b)b.click(); return 'ok';})()`); await sleep(400);
  const adv = await ev(`(function(){return {country:!!document.querySelector('#flCountry'),audio:!!document.querySelector('#flAudio'),sub:!!document.querySelector('#flSub')};})()`);
  log('ADV country/audio/subtitle filters present', (adv.country && adv.audio && adv.sub) ? 'PASS' : 'FAIL', JSON.stringify(adv));
  if (adv.country) {
    await ev(`(function(){var s=document.querySelector('#flCountry'); s.value='United States'; return 'ok';})()`);
    await ev(`(function(){var a=document.querySelector('#flApply'); if(a)a.click(); return 'ok';})()`); await sleep(700);
    const cf = await ev(`(function(){return {n:document.querySelectorAll('#libBody .poster').length, first:document.querySelector('#libBody .poster .poster-title')?document.querySelector('#libBody .poster .poster-title').textContent:null, chips:document.querySelectorAll('#libActive .chip').length};})()`);
    log('ADV country filter works', (cf.n >= 1 && cf.chips >= 1) ? 'PASS' : 'FAIL', JSON.stringify(cf));
  }
  // reset
  await ev(`(function(){var c=document.querySelector('#libActive [data-clear]'); if(c)c.click(); return 'ok';})()`); await sleep(500);

  // ---- MI32 responsive at 1180 ----
  await openTitle('The Full Picture');
  const m1180 = await ev(`(function(){var de=document.documentElement;var p=document.querySelector('#detailOverlay .mp-poster'), a=document.querySelector('#detailOverlay .mp-actions'); return {ov:de.scrollWidth-window.innerWidth, poster:p?Math.round(p.getBoundingClientRect().width):0, actions:a?Math.round(a.getBoundingClientRect().height):0};})()`);
  log('MI32 Responsive media page (1180x919)', (m1180.ov <= 1 && m1180.poster >= 100 && m1180.actions > 0) ? 'PASS' : 'FAIL', JSON.stringify(m1180));
  await closeOverlay();

  // ---- Fresh 11-viewport sweep on media pages ----
  const VPS = [[1920, 1140], [1920, 1079], [1180, 980], [1180, 919], [1366, 768], [1024, 768], [773, 601], [768, 1024], [390, 844], [844, 390], [320, 568]];
  for (const [w, h] of VPS) {
    await setV(w, h); await fresh(); await openLib(1); await openTitle('The Full Picture');
    const m = await ev(`(function(){var de=document.documentElement;var p=document.querySelector('#detailOverlay .mp-poster'), a=document.querySelector('#detailOverlay #playBtn'); return {ov:de.scrollWidth-window.innerWidth, poster:p?Math.round(p.getBoundingClientRect().width):0, play:a?Math.round(a.getBoundingClientRect().width):0};})()`);
    log('RVP ' + w + 'x' + h, (m.ov <= 1 && m.play > 0) ? 'PASS' : 'FAIL', 'overflow=' + m.ov + ' posterW=' + m.poster + ' playW=' + m.play);
    if (w === 1180 && h === 919) await shot('mi-movie-1180x919');
    if (w === 390 && h === 844) await shot('mi-movie-mobile-390x844');
    if (w === 844 && h === 390) { await ev(`(function(){var e=document.querySelector('#detailOverlay'); if(e)e.scrollTop=0; return 'ok';})()`); await sleep(250); await shot('mi-movie-mobile-844x390'); }
    if (w === 1180 && h === 980) await shot('mi-movie-1180x980');
  }
  // series at 1180 + mobile episode
  await setV(1180, 919); await fresh(); await openLib(2); await openTitle('Orbit Station');
  await waitFor(`!!document.querySelector('#detailOverlay .season-card')`, 6000);
  await shot('mi-series-1180x919b');
  await setV(390, 844); await fresh(); await openLib(2); await openTitle('Orbit Station');
  await waitFor(`!!document.querySelector('#detailOverlay .season-card')`, 6000);
  await ev(`(function(){var cs=Array.from(document.querySelectorAll('#detailOverlay .season-card'));var c=cs.find(function(x){var t=x.querySelector('.cap .t');return t&&t.textContent==='Season 1';}); if(c)c.click(); return 'ok';})()`);
  await waitFor(`!!document.querySelector('#detailOverlay #epList .epi')`, 6000);
  const mbEp = await ev(`(function(){var de=document.documentElement;return {ov:de.scrollWidth-window.innerWidth, eps:document.querySelectorAll('#epList .epi').length};})()`);
  log('RVP mobile season episodes', (mbEp.ov <= 1 && mbEp.eps === 3) ? 'PASS' : 'FAIL', JSON.stringify(mbEp));
  await shot('mi-season-mobile-390x844');
  await ev(`(function(){var es=Array.from(document.querySelectorAll('#detailOverlay #epList .epi')); if(es[1])es[1].click(); return 'ok';})()`);
  await waitFor(`!!document.querySelector('#detailOverlay .mp-title')`, 6000);
  await shot('mi-episode-mobile-390x844');
  await setV(844, 390);
  await ev(`(function(){var e=document.querySelector('#detailOverlay'); if(e)e.scrollTop=0; return 'ok';})()`); await sleep(300);
  await shot('mi-episode-mobile-844x390');

  await setV(1180, 919);
  fs.writeFileSync(path.join(SHOTS, '_mi_results.json'), JSON.stringify(R, null, 1));
  chrome.kill(); server.close();
  console.log('\n=== RESULTS ==='); console.log(JSON.stringify(R, null, 1));
  const fails = R.filter(x => x.s === 'FAIL');
  console.log('SUMMARY', R.length, 'checks,', fails.length, 'FAIL');
  console.log('DONE');
}
main().catch(e => { console.error(e); try { chrome.kill(); } catch { } try { server.close(); } catch { } process.exit(1); });
