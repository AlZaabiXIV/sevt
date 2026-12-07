import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

// Stage 03.4-R1 — connector R3 source and Windows PowerShell 5.1 workflow.
const ROOT = process.cwd();
const PKG = path.join(ROOT, 'connector-package', 'PLEXLA_Media_Server_Connector_v2_R3');
let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };
const read = (p) => fs.readFileSync(path.join(PKG, p), 'utf8');

log('C-01 R3 includes the trailer-match.js runtime module', fs.existsSync(path.join(PKG, 'Connector', 'trailer-match.js')), 'Connector/trailer-match.js');
log('C-02 the runtime module exports the matcher used by server.js',
  /module\.exports/.test(read('Connector/trailer-match.js')) && /require\("\.\/trailer-match"\)/.test(read('Connector/server.js')),
  'exports + require');

const scripts = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.ps1$/i.test(f)) scripts.push(p); } })(PKG);
const ps7 = [];
for (const s of scripts) {
  const lines = fs.readFileSync(s, 'utf8').split(/\r?\n/).filter((l) => !/^\s*#/.test(l));
  const t = lines.join('\n');
  if (/-AsHashtable/.test(t)) ps7.push(path.relative(PKG, s) + ': AsHashtable');
  if (/\?\?/.test(t)) ps7.push(path.relative(PKG, s) + ': null-coalescing');
}
log('C-03 no Windows PowerShell 7-only syntax remains', ps7.length === 0, ps7.length ? JSON.stringify(ps7) : scripts.length + ' scripts');

const parseCmd = "$bad=0; Get-ChildItem -Path '" + PKG.replace(/'/g, "''") + "' -Recurse -Filter *.ps1 | ForEach-Object { $e=$null; [void][System.Management.Automation.PSParser]::Tokenize((Get-Content $_.FullName -Raw),[ref]$e); if ($e.Count -gt 0) { $bad++ } }; if ($bad -eq 0) { 'PARSE_OK' } else { 'PARSE_FAIL' }";
const parse = spawnSync('powershell.exe', ['-NoProfile', '-Command', parseCmd], { encoding: 'utf8' });
log('C-04 every packaged script parses under Windows PowerShell 5.1', (parse.stdout || '').indexOf('PARSE_OK') !== -1, (parse.stdout || '').trim().slice(0, 120));

const keys = read('Management/Set-TrailerKeys.ps1');
log('C-05 configuration utility retains the BSTR and frees it in finally',
  /SecureStringToBSTR/.test(keys) && /finally/.test(keys) && /ZeroFreeBSTR/.test(keys) && (keys.match(/SecureStringToBSTR/g) || []).length === 1,
  'single allocation + finally');
log('C-06 configuration is written as UTF-8 without BOM and validated first',
  /UTF8Encoding\(\$false\)/.test(keys) && /ConvertFrom-Json/.test(keys) && /Move-Item/.test(keys),
  'atomic + no BOM');
log('C-07 empty input preserves the existing key; REMOVE requires confirmation',
  /REMOVE/.test(keys) && /Type YES to confirm/.test(keys) && /unchanged/.test(keys),
  'preserve/remove');
log('C-08 keys are masked, never printed', /Mask-Key/.test(keys) && /configured \.\.\./.test(keys), 'masked');

const status = read('Management/Status.ps1');
log('C-09 Status reports TMDB/YouTube configured and validated state',
  /Invoke-PlexlaTmdbTest/.test(status) && /TMDB loaded by connector/.test(status) && /YouTube Data API/.test(status),
  'provider lines');
log('C-10 Status verifies the runtime modules', /trailer-match\.js/.test(status) && /Runtime modules/.test(status), 'runtime check');

const upd = read('Management/Update.ps1');
log('C-11 update preflight validates checksums, structure, modules and version',
  /Test-PlexlaPackage/.test(upd) && /Test-PlexlaRuntimeFiles/.test(upd) && /older than the installed/.test(upd),
  'preflight');
log('C-12 update backs up, health-checks and restores on failure',
  /backups\\connector-/.test(upd) && /Wait-PlexlaHealth/.test(upd) && /Restoring the previous installation/.test(upd),
  'rollback');

log('C-13 the R3 manual replaces the R1 manual', fs.existsSync(path.join(PKG, 'Documentation', 'PLEXLA_Media_Server_Connector_v2_R3_Installation_Manual.pdf')) && !fs.existsSync(path.join(PKG, 'Documentation', 'PLEXLA_Media_Server_Connector_v2_R1_Installation_Manual.pdf')), 'R3 manual present');

// ---- executor: run the real Set-TrailerKeys.ps1 with mocked Read-Host ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plexla-r3-keys-'));
const cfgPath = path.join(tmp, 'config.json');
fs.writeFileSync(cfgPath, JSON.stringify({ plexUrl: 'http://127.0.0.1:32400', port: 4000, bind: '127.0.0.1', mediaAccess: 'all', managementKey: 'keep-me', plexTokenFile: 'tok.txt' }));
const runner = path.join(tmp, 'run.ps1');
const q = (v) => v.replace(/'/g, "''");
const scriptPath = q(path.join(PKG, 'Management', 'Set-TrailerKeys.ps1'));
fs.writeFileSync(runner, [
  "$ErrorActionPreference='Stop'",
  "$env:PLEXLA_DATA_DIR = '" + q(tmp) + "'",
  "$script:KeyMode='set'",
  "function Read-Host {",
  "  param([string]$Prompt,[switch]$AsSecureString)",
  "  if ($Prompt -like '*confirm*') { return 'YES' }",
  "  if ($Prompt -like '*TMDB*' -and $script:KeyMode -eq 'set') { return (ConvertTo-SecureString 'abcdef1234567890abcdef1234567890' -AsPlainText -Force) }",
  "  if ($Prompt -like '*TMDB*' -and $script:KeyMode -eq 'remove') { return (ConvertTo-SecureString 'REMOVE' -AsPlainText -Force) }",
  "  return (New-Object System.Security.SecureString)",
  "}",
  "$s = '" + scriptPath + "'",
  "$p = '" + q(cfgPath) + "'",
  ". $s -ConfigPath $p",
  "$c = Get-Content $p -Raw | ConvertFrom-Json",
  "if ($c.tmdbApiKey -ne 'abcdef1234567890abcdef1234567890') { throw 'set failed' }",
  "if ($c.plexUrl -ne 'http://127.0.0.1:32400') { throw 'unrelated key lost' }",
  "if ($c.managementKey -ne 'keep-me') { throw 'management key lost' }",
  "$b = [IO.File]::ReadAllBytes($p)",
  "if ($b[0] -eq 0xEF -and $b[1] -eq 0xBB -and $b[2] -eq 0xBF) { throw 'BOM written' }",
  "$script:KeyMode='empty'",
  ". $s -ConfigPath $p",
  "$c2 = Get-Content $p -Raw | ConvertFrom-Json",
  "if ($c2.tmdbApiKey -ne 'abcdef1234567890abcdef1234567890') { throw 'empty input erased' }",
  "$script:KeyMode='remove'",
  ". $s -ConfigPath $p",
  "$c3 = Get-Content $p -Raw | ConvertFrom-Json",
  "if ($c3.PSObject.Properties.Name -contains 'tmdbApiKey') { throw 'removal failed' }",
  "if ($c3.managementKey -ne 'keep-me') { throw 'removal damaged config' }",
  "'KEYS_WORKFLOW_OK'"
].join('\n'));
const run = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', runner], { encoding: 'utf8' });
const okKeys = (run.stdout || '').indexOf('KEYS_WORKFLOW_OK') !== -1;
log('C-14 the real key utility sets, preserves, removes and keeps other keys under PowerShell 5.1', okKeys,
  okKeys ? 'set/preserve/remove verified' : ((run.stderr || run.stdout || '').slice(0, 240)));
fs.rmSync(tmp, { recursive: true, force: true });

console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
