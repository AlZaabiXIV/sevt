import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PLEX = 32501, SB = 54322;
const R = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function log(id, ok, detail) { R.push({ id, s: ok ? 'PASS' : 'FAIL', e: detail }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${id} :: ${detail}`); }

const plex = http.createServer((req, res) => {
  if (req.url.split('?')[0] === '/identity') { res.writeHead(200); return res.end('{}'); }
  res.writeHead(404); res.end();
});
const sb = http.createServer((req, res) => {
  if (req.url.split('?')[0] === '/auth/v1/user') {
    if ((req.headers.authorization || '') === 'Bearer good1') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ id: 'u1', email: 'a@example.com' }));
    }
    res.writeHead(401); return res.end('{}');
  }
  res.writeHead(404); res.end();
});

const tokenFile = path.join(os.tmpdir(), 'plexla-policy-token.txt');
fs.writeFileSync(tokenFile, 'test-token');

function config(port, mediaAccess) {
  const c = {
    plexUrl: 'http://127.0.0.1:' + PLEX,
    plexTokenFile: tokenFile,
    supabaseUrl: 'http://127.0.0.1:' + SB,
    supabaseAnon: 'anon',
    sevtOrigin: 'https://alzaabixiv.github.io',
    port, bind: '127.0.0.1', managementKey: 'b'.repeat(64)
  };
  if (mediaAccess !== undefined) c.mediaAccess = mediaAccess;
  const p = path.join(os.tmpdir(), `plexla-policy-${port}.json`);
  fs.writeFileSync(p, JSON.stringify(c));
  return p;
}

async function start(port, mediaAccess) {
  const cfg = config(port, mediaAccess);
  const env = Object.assign({}, process.env, { PLEXLA_CONFIG: cfg });
  delete env.MEDIA_ACCESS;
  const child = spawn(process.execPath, [path.join(process.cwd(), 'plexla', 'bridge', 'server.js')], {
    env, stdio: ['ignore', 'pipe', 'pipe']
  });
  let out = '';
  child.stdout.on('data', d => out += d);
  child.stderr.on('data', d => out += d);
  for (let i = 0; i < 50 && out.indexOf('listening') === -1; i++) await sleep(100);
  if (out.indexOf('listening') === -1) throw new Error('no start: ' + out);
  return { child, cfg };
}

async function main() {
  await new Promise(r => plex.listen(PLEX, '127.0.0.1', r));
  await new Promise(r => sb.listen(SB, '127.0.0.1', r));

  // No mediaAccess in config and MEDIA_ACCESS='' => deny all authenticated users.
  let a = await start(4021, undefined);
  let r = await fetch('http://127.0.0.1:4021/health', { headers: { Authorization: 'Bearer good1' } });
  log('AU01/AU06 missing allowlist denies authenticated account', r.status === 403, 'HTTP ' + r.status);
  a.child.kill(); fs.rmSync(a.cfg, { force: true });
  await sleep(400);

  // Explicit 'all' is honored.
  let b = await start(4022, 'all');
  r = await fetch('http://127.0.0.1:4022/health', { headers: { Authorization: 'Bearer good1' } });
  log('AU01 explicit all permits registered account', r.status === 200, 'HTTP ' + r.status);
  b.child.kill(); fs.rmSync(b.cfg, { force: true });

  plex.close(); sb.close();
  console.log('\nSUMMARY', R.length, 'checks,', R.filter(x => x.s === 'FAIL').length, 'FAIL');
  if (R.some(x => x.s === 'FAIL')) process.exitCode = 1;
}
main().catch(e => { console.error(e); try { plex.close(); } catch { } try { sb.close(); } catch { } process.exit(1); });
