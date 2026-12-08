import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Stage 03.6 — AI gateway source and type gate.
// Verifies that the deployed function type-checks and that the transactional
// test path exists in both the gateway and the website client.
const ROOT = process.cwd();
const FN = path.join(ROOT, 'supabase', 'functions', 'ai-hub', 'index.ts');
const src = fs.readFileSync(FN, 'utf8');
const web = fs.readFileSync(path.join(ROOT, 'website', 'src', 'ai-hub.js'), 'utf8');

let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };

const hasDeno = spawnSync('deno', ['--version'], { encoding: 'utf8' }).status === 0;
if (hasDeno) {
  const chk = spawnSync('deno', ['check', '--no-lock', FN], { encoding: 'utf8', timeout: 120000 });
  log('GW-01 the gateway type-checks', chk.status === 0, chk.status === 0 ? 'deno check clean' : (chk.stderr || '').split('\n').slice(0, 3).join(' '));
} else {
  log('GW-01 the gateway type-checks', false, 'deno unavailable');
}

log('GW-02 the shared catalog action is exposed', /action === "catalog"/.test(src) && /const CATALOG/.test(src), 'catalog');
log('GW-03 transactional draft test and discovery exist', /action === "test_draft" \|\| action === "discover_draft"/.test(src), 'draft actions');
log('GW-04 a draft test performs a real model call and never writes', /if \(action === "test_draft" \|\| action === "discover_draft"\)[\s\S]*?callModel\(/.test(src) && !/test_draft[\s\S]{0,2000}from\("ai_configs"\)\.(insert|update)/.test(src), 'no writes');
log('GW-05 outbound destinations are resolved and private ranges refused', /async function validateOutbound/.test(src) && /Deno\.resolveDns/.test(src) && /blockedAddress/.test(src), 'resolveDns');
log('GW-06 redirects are refused by the fetch wrapper', /redirect: "error"/.test(src), 'redirect:error');
log('GW-07 saving a custom endpoint applies the same destination policy', /async function validateOutbound[\s\S]*?if \(baseUrl\) \{\s*\n\s*const bad = await validateOutbound\(baseUrl\)/.test(src), 'save policy');
log('GW-08 the website tests before it saves', /call\("test_draft"/.test(web) && web.indexOf('call("test_draft"') < web.indexOf('call("save"'), 'order');
log('GW-09 a failed test states that the saved configuration is unchanged', /saved configuration was not changed/.test(web), 'message');
log('GW-10 model discovery no longer saves first', /call\("discover_draft"/.test(web) && !/call\("save", d\)\.then\(function \(sr\) \{\s*if \(!sr\.ok\) \{ setStatus\(root, \(sr\.data && sr\.data\.error\)/.test(web), 'discover_draft');

console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
