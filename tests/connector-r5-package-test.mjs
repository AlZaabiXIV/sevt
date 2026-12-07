import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

// Stage 03.4-R2 — corrected connector R4 package acceptance.
// Extracts the actual release ZIP into an isolated directory and starts the
// packaged connector there. It must not inherit anything from the repository.
const ROOT = process.cwd();
const ZIP = path.join(ROOT, 'DONE', 'PLEXLA_Media_Server_Connector_v2_R5.zip');
const PLEX = 9574, PORT = 4575, MGMT = 'r3-package-test-management-key-0001';
let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const stub = http.createServer((req, res) => {
  if (req.url.split('?')[0] === '/identity') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ MediaContainer: { machineIdentifier: 'stub' } })); }
  res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"MediaContainer":{"Directory":[]}}');
});

(async () => {
  log('PKG-01 release ZIP exists', fs.existsSync(ZIP), fs.existsSync(ZIP) ? (fs.statSync(ZIP).size + ' bytes') : 'missing');
  if (!fs.existsSync(ZIP)) process.exit(1);

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'plexla-r3-'));
  const extract = path.join(work, 'extract');
  fs.mkdirSync(extract, { recursive: true });
  const ps = spawnSync('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${ZIP.replace(/'/g, "''")}' -DestinationPath '${extract.replace(/'/g, "''")}' -Force`], { encoding: 'utf8' });
  log('PKG-02 ZIP extracts cleanly', ps.status === 0, ps.status === 0 ? 'expanded' : (ps.stderr || '').slice(0, 200));

  const root = path.join(extract, 'PLEXLA_Media_Server_Connector_v2_R5');
  const connector = path.join(root, 'Connector');
  log('PKG-03 runtime module trailer-match.js is present', fs.existsSync(path.join(connector, 'trailer-match.js')), 'Connector/trailer-match.js');
  log('PKG-04 server.js and package.json are present', fs.existsSync(path.join(connector, 'server.js')) && fs.existsSync(path.join(connector, 'package.json')), 'runtime files');

  const sums = fs.readFileSync(path.join(root, 'SHA256SUMS.txt'), 'utf8').trim().split(/\r?\n/);
  let bad = [];
  for (const line of sums) {
    const m = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(line);
    if (!m) continue;
    const f = path.join(root, m[2].trim());
    if (!fs.existsSync(f)) { bad.push('missing ' + m[2]); continue; }
    const h = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
    if (h !== m[1].toLowerCase()) bad.push('mismatch ' + m[2]);
  }
  log('PKG-05 manifest verifies every packaged file', bad.length === 0, bad.length ? JSON.stringify(bad.slice(0, 4)) : sums.length + ' files');

  const ver = fs.readFileSync(path.join(root, 'VERSION.txt'), 'utf8').split(/\r?\n/)[0];
  const manage = fs.readFileSync(path.join(root, 'Management', 'Manage.cmd'), 'utf8');
  log('PKG-06a option 7 uses delayed expansion and never expands a stale %ZIP%',
    /EnableDelayedExpansion/.test(manage) && /!PKGZIP!/.test(manage) && !/"%ZIP%"/.test(manage),
    'delayed expansion');
  log('PKG-06 package is R5 / 2.2.3', /R5 \(2\.2\.3\)/.test(ver), ver);

  // Isolated runtime data.
  const data = path.join(work, 'data');
  fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, 'token.txt'), 'stub-plex-token\n');
  const cfg = {
    version: '2.2.3', plexUrl: `http://127.0.0.1:${PLEX}`, plexTokenFile: path.join(data, 'token.txt'),
    supabaseUrl: 'https://example.invalid', supabaseAnon: 'x'.repeat(40), sevtOrigin: 'https://alzaabixiv.github.io',
    port: PORT, bind: '127.0.0.1', mediaAccess: 'all', authCacheMs: 0,
    managementKey: MGMT, tmdbApiKey: ''
  };
  fs.writeFileSync(path.join(data, 'config.json'), JSON.stringify(cfg));

  await new Promise((r) => stub.listen(PLEX, '127.0.0.1', r));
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
  log('PKG-07 extracted connector starts independently', !!status, status ? 'listening' : out.slice(0, 240));
  log('PKG-08 health endpoint reports Plex online', !!status && status.plex && status.plex.upstream === 'online', status ? JSON.stringify(status.plex) : 'none');
  log('PKG-09 running connector is version 2.2.3', !!status && status.version === '2.2.3', status ? status.version : 'none');
  log('PKG-10 status reports trailer provider flags', !!status && !!status.configured && !!status.configured.trailerSources, status ? JSON.stringify(status.configured && status.configured.trailerSources) : 'none');

  const unauthorized = await fetch(`http://127.0.0.1:${PORT}/local/status`);
  log('PKG-11 management status requires the management key', unauthorized.status === 403, 'HTTP ' + unauthorized.status);

  proc.kill();
  await sleep(300);
  stub.close();
  fs.rmSync(work, { recursive: true, force: true });
  console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); try { stub.close(); } catch {} process.exit(1); });
