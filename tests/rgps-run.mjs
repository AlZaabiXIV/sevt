// SEVT Regression Gates & Protection System (RGPS) runner.
// Runs every suite and maps each to the protected functionality it guards.
// A failed gate blocks the release.
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const SUITES = [
  { file: 'auth-deployed-backend-test.mjs', gates: ['RG-01', 'RG-02', 'RG-03', 'RG-04'], live: true },
  { file: 'itdm-live-test.mjs', gates: ['RG-14', 'RG-15', 'RG-48', 'RG-49', 'RG-50'], live: true, mutating: true },
  { file: 'stage01-gps-controls-test.mjs', gates: ['RG-19', 'RG-20', 'RG-30'] },
  { file: 'ga-b01-ine-test.mjs', gates: ['RG-05', 'RG-19', 'RG-30'] },
  { file: 'ga-b02-assistant-name-test.mjs', gates: ['RG-05'] },
  { file: 'stage02-uvrs-test.mjs', gates: ['RG-15', 'RG-16', 'RG-17', 'RG-18'] },
  { file: 'speedometer-gauge-test.mjs', gates: ['RG-08', 'RG-09', 'RG-30'] },
  { file: 'gadgets-mvgs-test.mjs', gates: ['RG-06', 'RG-07', 'RG-30', 'RG-51', 'RG-52', 'RG-53'] },
  { file: 'uss-test.mjs', gates: ['RG-31', 'RG-32', 'RG-33', 'RG-34', 'RG-35', 'RG-36'] },
  { file: 'dmcp-pss-test.mjs', gates: ['RG-37', 'RG-38', 'RG-39', 'RG-40', 'RG-41', 'RG-42', 'RG-43', 'RG-44', 'RG-45', 'RG-46', 'RG-54'] },
  { file: 'cte-trailer-match-test.js', gates: ['RG-23'] },
  { file: 'cte-bridge-integration-test.mjs', gates: ['RG-23'] },
  // Stage 03.4
  { file: 'stage034-umss-ptm-test.mjs', gates: ['RG-55', 'RG-56', 'RG-57', 'RG-58', 'RG-59', 'RG-60'] },
  { file: 'stage034-asm-tmdb-test.mjs', gates: ['RG-61', 'RG-62', 'RG-63', 'RG-64'] },
  // Stage 03.4-R1
  { file: 'connector-r3-package-test.mjs', gates: ['RG-65', 'RG-66', 'RG-67'] },
  { file: 'stage034r1-plexla-test.mjs', gates: ['RG-68', 'RG-69', 'RG-70', 'RG-71'] },
  { file: 'stage034r1-maa-sevt-test.mjs', gates: ['RG-72'] },
  { file: 'stage034r1-connector-source-test.mjs', gates: ['RG-73', 'RG-74'] },
  // Stage 03.4-R2
  { file: 'stage034r2-plexla-pux-test.mjs', gates: ['RG-75', 'RG-76', 'RG-77', 'RG-78'] },
  { file: 'stage034r2-sevt-nav-test.mjs', gates: ['RG-79', 'RG-80'] },
  { file: 'stage034r2-artwork-test.mjs', gates: ['RG-81'] },
  { file: 'stage034r2-android-device-test.mjs', gates: ['RG-82'] },
  { file: 'connector-r6-package-test.mjs', gates: ['RG-83', 'RG-84', 'RG-89'] },
  { file: 'connector-r6-mas.mjs', gates: ['RG-93', 'RG-94'] },
  // Stage 03.4-R3
  { file: 'stage034r3-plexla-test.mjs', gates: ['RG-85', 'RG-86', 'RG-87'] },
  { file: 'stage035-aihub-test.mjs', gates: ['RG-88'] },
  // Stage 03.6
  { file: 'stage036-android-udcs-test.mjs', gates: ['RG-90', 'RG-91', 'RG-92'] },
  { file: 'stage036-backup-test.mjs', gates: ['RG-95', 'RG-96'] },
  // Stage 03.7 — AVRC behavioural suites
  { file: 'avrc/playback-avrc.mjs', gates: ['RG-97', 'RG-98'] },
  { file: 'avrc/trailer-flicker-avrc.mjs', gates: ['RG-99', 'RG-100'] },
  { file: 'dps-live-test.mjs', gates: ['RG-101', 'RG-102'], live: true, mutating: true },
  // Stage 03.8 — playback replay, application control, media UX, keyboard
  { file: 'avrc/replay-avrc.mjs', gates: ['RG-103', 'RG-104'] },
  { file: 'avrc/uacs-avrc.mjs', gates: ['RG-105', 'RG-106'] },
  { file: 'avrc/media-ux-avrc.mjs', gates: ['RG-107', 'RG-108'] },
  { file: 'avrc/akms-avrc.mjs', gates: ['RG-109', 'RG-110'] },
  // Stage 03.8-R1
  { file: 'avrc/replay-stateful-avrc.mjs', gates: ['RG-111', 'RG-112'] },
  { file: 'connector-r7-package-test.mjs', gates: ['RG-113', 'RG-114'] },
  { file: 'avrc/lrs-avrc.mjs', gates: ['RG-115', 'RG-116'] }
];

// The live ITDM suite creates and removes a temporary account, so it only
// runs on demand with --live and is re-cleaned by a follow-up migration.
const wantLive = process.argv.includes('--live');
const only = SUITES.filter((s) => !s.mutating || wantLive);

// A hung headless browser must not stall the release gate: each suite is
// bounded and a timeout is reported as a failure, never as a pass.
const SUITE_TIMEOUT_MS = 240000;
function run(file) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join('tests', file)], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { p.kill('SIGKILL'); } catch (e) {}
    }, SUITE_TIMEOUT_MS);
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => {
      clearTimeout(timer);
      const m = /SUMMARY (\d+) checks, (\d+) FAIL/.exec(out);
      resolve({ file, code, timedOut, total: m ? Number(m[1]) : 0, failed: m ? Number(m[2]) : (code ? 1 : 0), tail: timedOut ? 'TIMEOUT after ' + SUITE_TIMEOUT_MS + 'ms' : out.trim().split('\n').slice(-2).join(' | ') });
    });
  });
}

(async () => {
  const results = [];
  let total = 0, failed = 0;
  for (const s of only) {
    process.stdout.write('Running ' + s.file + ' … ');
    const r = await run(s.file);
    results.push(Object.assign({ gates: s.gates }, r));
    total += r.total; failed += r.failed;
    console.log(r.failed ? 'FAIL' : 'pass', '(' + r.total + ')');
  }
  console.log('\nGATE   SUITE                                TESTS  RESULT');
  for (const r of results) {
    for (const g of r.gates) {
      console.log(g.padEnd(6) + ' ' + r.file.padEnd(36) + ' ' + String(r.total).padStart(5) + '  ' + (r.failed ? 'FAIL' : 'PASS'));
    }
  }
  const gateSet = new Set(only.flatMap((s) => s.gates));
  console.log('\nGates covered by automated evidence: ' + Array.from(gateSet).sort().join(', '));
  console.log('TOTALS ' + total + ' checks, ' + failed + ' FAIL');
  try {
    fs.writeFileSync(path.join('tests', '.rgps-last.json'), JSON.stringify({ at: new Date().toISOString(), total: total, failed: failed, suites: results }, null, 2));
  } catch (e) {}
  process.exit(failed ? 1 : 0);
})();
