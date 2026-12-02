import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PLEX = 32500, SB = 54321, CONN = 4020;
const TOKEN = 'test-plex-token-not-real';
const MGMT = 'a'.repeat(64);
const CONFIG = path.join(os.tmpdir(), 'plexla-connector-test-config.json');
const TOKENFILE = path.join(os.tmpdir(), 'plexla-connector-test-token.txt');
const R = [];
function log(id, ok, detail) { R.push({ id, s: ok ? 'PASS' : 'FAIL', e: detail }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${id} :: ${detail}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

const plexState = { headers: null, hits: 0 };
const plex = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/identity') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ MediaContainer: { machineIdentifier: 'test' } })); }
  if (u === '/library/sections') {
    plexState.headers = req.headers; plexState.hits++;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ MediaContainer: { friendlyName: 'Test', Directory: [{ key: 1, title: 'Movies', type: 'movie' }] } }));
  }
  if (u === '/library/metadata/1') {
    res.writeHead(302, { Location: 'http://127.0.0.1:' + PLEX + '/library/parts/1/2?X-Plex-Token=leak' });
    return res.end();
  }
  if (u === '/library/parts/1/2') {
    const range = req.headers.range;
    if (range) { res.writeHead(206, { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-3/10', 'Accept-Ranges': 'bytes' }); return res.end('abcd'); }
    res.writeHead(200, { 'Content-Type': 'video/mp4' }); return res.end('abcdefghij');
  }
  res.writeHead(404); res.end();
});
const sb = http.createServer((req, res) => {
  if (req.url.split('?')[0] === '/auth/v1/user') {
    const a = req.headers.authorization || '';
    const map = { 'Bearer good1': 'u1', 'Bearer good2': 'u2' };
    const id = map[a];
    if (!id) { res.writeHead(401); return res.end('{}'); }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ id, email: id + '@example.com', user_metadata: { username: id } }));
  }
  res.writeHead(404); res.end();
});

fs.writeFileSync(TOKENFILE, TOKEN);
fs.writeFileSync(CONFIG, JSON.stringify({
  plexUrl: 'http://127.0.0.1:' + PLEX,
  plexTokenFile: TOKENFILE,
  supabaseUrl: 'http://127.0.0.1:' + SB,
  supabaseAnon: 'test-anon',
  sevtOrigin: 'https://alzaabixiv.github.io',
  port: CONN,
  bind: '127.0.0.1',
  mediaAccess: 'u1',
  authCacheMs: 60000,
  managementKey: MGMT,
  publicHostname: ''
}));

async function main() {
  await new Promise(r => plex.listen(PLEX, '127.0.0.1', r));
  await new Promise(r => sb.listen(SB, '127.0.0.1', r));
  const child = spawn(process.execPath, [path.join(process.cwd(), 'plexla', 'bridge', 'server.js')], {
    env: Object.assign({}, process.env, { PLEXLA_CONFIG: CONFIG }), stdio: ['ignore', 'pipe', 'pipe']
  });
  let out = '';
  child.stdout.on('data', d => out += d.toString());
  child.stderr.on('data', d => out += d.toString());
  for (let i = 0; i < 50 && out.indexOf('listening') === -1; i++) await sleep(100);
  if (out.indexOf('listening') === -1) throw new Error('connector did not start: ' + out);

  const base = 'http://127.0.0.1:' + CONN;
  const H = (tok, extra) => Object.assign({}, tok ? { Authorization: 'Bearer ' + tok } : {}, extra || {});
  const req = (p, opts) => fetch(base + p, opts);

  let r = await req('/health');
  log('IS04 no authentication rejected', r.status === 401, 'HTTP ' + r.status);
  r = await req('/health', { headers: H('bad') });
  log('IS05 invalid token rejected', r.status === 401, 'HTTP ' + r.status);
  r = await req('/health', { headers: H('good1') });
  const j = await r.json();
  log('IS04 valid token health online', r.status === 200 && j.ok === true && j.upstream === 'online', 'HTTP ' + r.status + ' upstream=' + j.upstream);
  r = await req('/health', { headers: H('good2') });
  log('IS06 unauthorized account rejected', r.status === 403, 'HTTP ' + r.status);
  r = await req('/plex/library/sections', { headers: H('good1') });
  log('IS11 authorized library retrieval', r.status === 200, 'HTTP ' + r.status);
  const h = plexState.headers || {};
  log('IS10 token injected, browser headers stripped', !!h['x-plex-token'] && !h['authorization'] && !h['cookie'] && !h['x-evil'],
      'plex-token=' + !!h['x-plex-token'] + ' auth=' + !!h['authorization'] + ' cookie=' + !!h['cookie'] + ' x-evil=' + !!h['x-evil']);
  r = await req('/plex/library/sections', { headers: H('good1', { Cookie: 'secret=1', 'X-Evil': '1' }) });
  await r.text();
  const h2 = plexState.headers || {};
  log('IS08 browser headers not forwarded', !h2['cookie'] && !h2['x-evil'], 'cookie=' + !!h2['cookie'] + ' x-evil=' + !!h2['x-evil']);
  for (const p of ['/plex/system', '/plex/:/scrobble?key=1', '/plex/library/sections/1/refresh', '/plex/identity']) {
    r = await req(p, { headers: H('good1') });
    log('IS09 blocked path ' + p, r.status === 403, 'HTTP ' + r.status);
  }
  r = await req('/plex/library/sections', { method: 'POST', headers: H('good1') });
  log('IS09 non-GET rejected', r.status === 405, 'HTTP ' + r.status);
  r = await req('/local/status');
  log('IS14 local status without key rejected', r.status === 403, 'HTTP ' + r.status);
  r = await req('/local/status', { headers: { 'X-PLEXLA-Management': MGMT } });
  const st = await r.json();
  log('IS14 local status with key', r.status === 200 && st.version === '2.0.0', 'HTTP ' + r.status + ' version=' + st.version);
  r = await req('/plex/library/metadata/1', { headers: H('good1'), redirect: 'manual' });
  const loc = r.headers.get('location') || '';
  log('IS12 redirect token stripped', r.status === 302 && loc.indexOf('X-Plex-Token') === -1, 'HTTP ' + r.status + ' location=' + loc);
  r = await req('/plex/library/parts/1/2', { headers: H('good1', { Range: 'bytes=0-3' }) });
  log('IS11 range request preserved', r.status === 206 && (r.headers.get('content-range') || '').indexOf('bytes') === 0, 'HTTP ' + r.status + ' range=' + r.headers.get('content-range'));
  r = await req('/plex/library/sections', { headers: H('good1', { Origin: 'https://evil.example' }) });
  const acao = r.headers.get('access-control-allow-origin');
  log('IS08 disallowed origin gets no CORS grant', !acao, 'ACAO=' + acao);
  r = await req('/plex/library/sections', { headers: H('good1', { Origin: 'https://alzaabixiv.github.io' }) });
  const acao2 = r.headers.get('access-control-allow-origin');
  log('IS08 approved origin reflected', acao2 === 'https://alzaabixiv.github.io', 'ACAO=' + acao2);

  child.kill();
  plex.close(); sb.close();
  fs.rmSync(CONFIG, { force: true }); fs.rmSync(TOKENFILE, { force: true });
  console.log('\nSUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
  if (R.some(x => x.s === 'FAIL')) process.exitCode = 1;
}
main().catch(e => { console.error(e); try { plex.close(); } catch { } try { sb.close(); } catch { } process.exit(1); });
