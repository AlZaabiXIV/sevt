import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

// Stage 03.6 — connector R6 package acceptance.
// Extracts the actual release ZIP into an isolated directory, starts the
// packaged connector there and exercises the Media Availability System through
// real HTTP calls against stub Plex and stub Supabase-auth upstreams.
const ROOT = process.cwd();
const ZIP = path.join(ROOT, 'DONE', 'PLEXLA_Media_Server_Connector_v2_R7.zip');
const PLEX = 9584, PORT = 4585, MGMTPORT = 0, MGMT = 'r6-package-test-management-key-0001';
let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let presentFile = '';
let missingFile = '';

const plexHits = [];
const stub = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u.indexOf('/transcode/universal/') > -1) {
    plexHits.push({ path: u, url: req.url, at: Date.now() });
    if (u.indexOf('/stop') > -1) { res.setHeader('Content-Type', 'application/json'); return res.end('{"ok":true}'); }
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    res.end(['#EXTM3U','#EXT-X-TARGETDURATION:2','#EXTINF:2,','seg0.ts','#EXT-X-ENDLIST',''].join(String.fromCharCode(10)));
    return;
  }
  res.setHeader('Content-Type', 'application/json');
  if (u === '/identity') return res.end(JSON.stringify({ MediaContainer: { machineIdentifier: 'stub' } }));
  const md = /^\/library\/metadata\/(\d+)$/.exec(u);
  if (md) {
    const key = md[1];
    if (key === '125') return res.end(JSON.stringify({ MediaContainer: {} }));
    if (key === '124') return res.end(JSON.stringify({ MediaContainer: { Metadata: [{
      ratingKey: '124', type: 'movie',
      Media: [{ id: 'a', Part: [{ file: missingFile }, { file: missingFile }] }]
    }] } }));
    return res.end(JSON.stringify({ MediaContainer: { Metadata: [{
      ratingKey: key, type: 'movie',
      Media: [
        { id: 'v-4k', videoResolution: '4k', Part: [{ file: missingFile }] },
        { id: 'v-1080', videoResolution: '1080', Part: [{ file: presentFile }] }
      ]
    }] } }));
  }
  res.end('{"MediaContainer":{"Directory":[]}}');
});

const authStub = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.url.startsWith('/auth/v1/user')) return res.end(JSON.stringify({ id: 'owner-1', email: 'owner@example.invalid' }));
  res.statusCode = 404; res.end('{}');
});

(async () => {
  log('PKG-R7-01 release ZIP exists', fs.existsSync(ZIP), fs.existsSync(ZIP) ? (fs.statSync(ZIP).size + ' bytes') : 'missing');
  if (!fs.existsSync(ZIP)) process.exit(1);

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'plexla-r6-'));
  const extract = path.join(work, 'extract');
  fs.mkdirSync(extract, { recursive: true });
  const ps = spawnSync('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${ZIP.replace(/'/g, "''")}' -DestinationPath '${extract.replace(/'/g, "''")}' -Force`], { encoding: 'utf8' });
  log('PKG-R7-02 ZIP extracts cleanly', ps.status === 0, ps.status === 0 ? 'expanded' : (ps.stderr || '').slice(0, 200));

  const root = path.join(extract, 'PLEXLA_Media_Server_Connector_v2_R7');
  const connector = path.join(root, 'Connector');

  const sums = fs.readFileSync(path.join(root, 'SHA256SUMS.txt'), 'utf8').trim().split(/\r?\n/);
  const bad = [];
  for (const line of sums) {
    const m = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(line);
    if (!m) continue;
    const f = path.join(root, m[2].trim());
    if (!fs.existsSync(f)) { bad.push('missing ' + m[2]); continue; }
    if (crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== m[1].toLowerCase()) bad.push('mismatch ' + m[2]);
  }
  log('PKG-R7-03 manifest verifies every packaged file', bad.length === 0, bad.length ? JSON.stringify(bad.slice(0, 4)) : sums.length + ' files');

  const ver = fs.readFileSync(path.join(root, 'VERSION.txt'), 'utf8').split(/\r?\n/)[0];
  log('PKG-R7-04 package is R7 / 2.2.5', /R7 \(2\.2\.5\)/.test(ver), ver);
  log('PKG-R7-05 packaged runtime is 2.2.5', /"version":\s*"2\.2\.5"/.test(fs.readFileSync(path.join(connector, 'package.json'), 'utf8')), 'package.json');

  const serverSrc = fs.readFileSync(path.join(connector, 'server.js'), 'utf8');
  const availBlock = serverSrc.slice(serverSrc.indexOf('function availabilityHandler'), serverSrc.indexOf('function trailerHandler'));
  log('PKG-R7-06 availability no longer uses synchronous existence checks',
    !/existsSync/.test(availBlock) && /fs\.promises\.access/.test(serverSrc), 'async access');
  log('PKG-R7-07 bounded concurrency and part timeout are present',
    /AVAIL_CONCURRENCY/.test(serverSrc) && /AVAIL_PART_TIMEOUT_MS/.test(serverSrc) && /mapLimited/.test(serverSrc), 'bounded');

  const data = path.join(work, 'data');
  fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, 'token.txt'), 'stub-plex-token\n');
  presentFile = path.join(data, 'present.mkv');
  fs.writeFileSync(presentFile, 'video-bytes');
  missingFile = path.join(data, 'missing.mkv');

  await new Promise((r) => stub.listen(PLEX, '127.0.0.1', r));
  await new Promise((r) => authStub.listen(0, '127.0.0.1', r));
  const authPort = authStub.address().port;

  const cfg = {
    version: '2.2.5', plexUrl: `http://127.0.0.1:${PLEX}`, plexTokenFile: path.join(data, 'token.txt'),
    supabaseUrl: `http://127.0.0.1:${authPort}`, supabaseAnon: 'x'.repeat(40), sevtOrigin: 'https://alzaabixiv.github.io',
    port: PORT, bind: '127.0.0.1', mediaAccess: 'all', authCacheMs: 0,
    managementKey: MGMT, tmdbApiKey: ''
  };
  fs.writeFileSync(path.join(data, 'config.json'), JSON.stringify(cfg));

  const proc = spawn(process.execPath, ['server.js'], {
    cwd: connector,
    env: Object.assign({}, process.env, { PLEXLA_DATA_DIR: data, PLEXLA_CONFIG: path.join(data, 'config.json') }),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let out = '';
  proc.stdout.on('data', (d) => { out += d; });
  proc.stderr.on('data', (d) => { out += d; });

  let status = null;
  for (let i = 0; i < 30; i++) {
    await sleep(400);
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/local/status`, { headers: { 'x-plexla-management': MGMT } });
      if (r.ok) { status = await r.json(); break; }
    } catch (e) {}
  }
  log('PKG-R7-08 extracted connector starts independently', !!status, status ? 'listening' : out.slice(0, 240));
  log('PKG-R7-09 running connector reports version 2.2.5', !!status && status.version === '2.2.5', status ? status.version : 'none');
  log('PKG-R7-10 health endpoint reports Plex online', !!status && status.plex && status.plex.upstream === 'online', status ? JSON.stringify(status.plex) : 'none');

  const H = { Authorization: 'Bearer valid-owner-token', Origin: 'https://alzaabixiv.github.io' };
  const a1 = await fetch(`http://127.0.0.1:${PORT}/plex/availability?key=123`, { headers: H });
  const d1 = await a1.json();
  log('PKG-R7-11 alternative version with a complete copy reports available',
    a1.status === 200 && d1.status === 'available' && d1.reason === 'available-alternative-version' && d1.counts.versions === 2 && d1.counts.completeVersions === 1,
    JSON.stringify({ status: d1.status, reason: d1.reason, counts: d1.counts }));
  log('PKG-R7-12 versions and part states are grouped in the response',
    Array.isArray(d1.versions) && d1.versions.length === 2 && d1.versions[0].state === 'unavailable' && d1.versions[1].complete === true,
    JSON.stringify((d1.versions || []).map((v) => ({ id: v.id, state: v.state, complete: v.complete }))));
  log('PKG-R7-13 responses never contain filesystem paths',
    JSON.stringify(d1).indexOf(data.replace(/\\/g, '\\\\')) === -1 && JSON.stringify(d1).indexOf('present.mkv') === -1,
    'path-free');
  log('PKG-R7-14 a coarse source label is reported', !!d1.versions && !!d1.versions[0].source, d1.versions && d1.versions[0].source);

  const a2 = await fetch(`http://127.0.0.1:${PORT}/plex/availability?key=124`, { headers: H });
  const d2 = await a2.json();
  log('PKG-R7-15 all versions missing reports unavailable', d2.status === 'unavailable' && d2.reason === 'all-versions-missing', d2.status + '/' + d2.reason);

  const a3 = await fetch(`http://127.0.0.1:${PORT}/plex/availability?key=125`, { headers: H });
  const d3 = await a3.json();
  log('PKG-R7-16 missing metadata stays unknown with an accurate cause', d3.status === 'unknown' && d3.reason === 'metadata-unavailable', d3.status + '/' + d3.reason);

  const a4 = await fetch(`http://127.0.0.1:${PORT}/plex/availability?key=123`, { headers: H });
  const d4 = await a4.json();
  log('PKG-R7-17 repeat request is served from the bounded cache', d4.cached === true, String(d4.cached));

  const noAuth = await fetch(`http://127.0.0.1:${PORT}/plex/availability?key=123`);
  log('PKG-R7-18 availability requires authentication', noAuth.status === 401, 'HTTP ' + noAuth.status);

  // Transcode session ownership: a second start for the same media must release
  // the session the connector proxied first.
  plexHits.length = 0;
  const startUrl = (sid) => `http://127.0.0.1:${PORT}/plex/video/:/transcode/universal/start.m3u8?path=%2Flibrary%2Fmetadata%2F1001&session=${sid}`;
  const s1 = await fetch(startUrl('sess-aaa'), { headers: H });
  await s1.text();
  const s2 = await fetch(startUrl('sess-bbb'), { headers: H });
  await s2.text();
  await sleep(600);
  const stops = plexHits.filter((h) => h.path.indexOf('/stop') > -1);
  const starts = plexHits.filter((h) => h.path.indexOf('/start') > -1);
  log('PKG-R7-19 a second start for the same media releases the previous session',
    starts.length >= 2 && stops.length >= 1 && /sess-aaa/.test(stops[0].url),
    JSON.stringify({ starts: starts.length, stops: stops.map((x) => x.url) }));

  proc.kill();
  await sleep(300);
  stub.close();
  authStub.close();
  fs.rmSync(work, { recursive: true, force: true });
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { stub.close(); authStub.close(); } catch {} process.exit(1); });
