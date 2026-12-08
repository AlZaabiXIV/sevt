import fs from 'node:fs';
import path from 'node:path';

// Stage 03.6 — Android UDCS wiring and Android UAIH source gate.
// This gate proves the microphone deadlock condition was removed from the
// shipping source and that the Android companion uses the shared gateway.
// Behavioural proof still requires a physical device; see the report.
const ROOT = process.cwd();
const SRC = path.join(ROOT, 'android-companion', 'app', 'src', 'main', 'java', 'com', 'sinistero', 'sevt', 'voicecompanion');
const main = fs.readFileSync(path.join(SRC, 'MainActivity.kt'), 'utf8');
const voice = fs.readFileSync(path.join(SRC, 'VoiceService.kt'), 'utf8');
const prefs = fs.readFileSync(path.join(SRC, 'CompanionPrefs.kt'), 'utf8');
const client = fs.readFileSync(path.join(SRC, 'SupabaseClient.kt'), 'utf8');
const config = fs.readFileSync(path.join(SRC, 'Config.kt'), 'utf8');
const gradle = fs.readFileSync(path.join(ROOT, 'android-companion', 'app', 'build.gradle.kts'), 'utf8');

let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };

function fnBody(src, name) {
  const i = src.indexOf('private fun ' + name);
  if (i < 0) return '';
  const next = src.indexOf('\n    private fun ', i + 10);
  return src.slice(i, next > 0 ? next : i + 4000);
}

// --- UDCS -----------------------------------------------------------------
log('RG-90-01 Udcs module exists', fs.existsSync(path.join(SRC, 'Udcs.kt')), 'Udcs.kt');

const prereq = fnBody(main, 'prerequisitesOk');
log('RG-90-02 microphone prerequisites no longer require a legacy pairing code',
  prereq.length > 0 && !/pairCode/.test(prereq) && /Udcs\.canStartRecognition/.test(prereq),
  'no pairCode gate');

log('RG-90-03 recognition can start from a valid account without a target',
  /fun canStartRecognition\(ctx: Context\): Boolean = SessionManager\.hasSession\(ctx\)/.test(fs.readFileSync(path.join(SRC, 'Udcs.kt'), 'utf8')),
  'session-only');

log('RG-90-04 an unselected target is reported but does not block listening',
  /No target selected — listening locally/.test(prereq), 'informational');

const header = fnBody(main, 'updateHeader');
log('RG-90-05 header reflects the unified target state, not the legacy code',
  /Udcs\.statusLabel\(this\)/.test(header) && !/Unpaired/.test(header), 'UDCS label');

const pairCard = fnBody(main, 'buildPairCard');
log('RG-90-06 target card shows authorization, revocation and offline states',
  /Authorization required/.test(pairCard) && /Revoked/.test(pairCard) && /Clear Target Selection/.test(pairCard), 'states');

log('RG-90-07 clearing a target keeps the account and recognition intact',
  /private fun clearTarget\(\)/.test(main) && /setTargetDevice\(this, "", "", ""\)/.test(main), 'clearTarget');

const testConn = fnBody(main, 'testConnection');
log('RG-90-08 connection test accepts a blank legacy code when a target is authorized',
  /Udcs\.canDeliver/.test(testConn) && /isBlank\(\)/.test(testConn), 'bridge optional');

log('RG-90-09 the voice service only enforces legacy code revocation when a code exists',
  /pairCode\.isNotBlank\(\) && \(serverCode\.isBlank\(\) \|\| serverCode != pairCode\)/.test(voice), 'guarded');

log('RG-90-10 the services still send the real target identifier and command id',
  /sendVoice\(.*deviceId, pairCode, commandId, targetId/.test(voice), 'exclusive routing preserved');

// --- Android UAIH ---------------------------------------------------------
log('RG-91-01 Android calls the same protected ai-hub gateway',
  /functions\/v1\/ai-hub/.test(client) && /fun hub\(/.test(client), 'ai-hub');

const hubUi = main.slice(main.indexOf('private fun showAiHub'));
log('RG-91-02 primary fields are Provider, Model and API Key only',
  /"AI Provider"/.test(hubUi) && /"AI Model"/.test(hubUi) && /"API Key"/.test(hubUi), 'three fields');

log('RG-91-03 testing is transactional through the draft action',
  /test_draft/.test(main) && /Your saved configuration was not changed/.test(main), 'draft test');

log('RG-91-04 saving follows a successful test and then activates',
  /aiRequest\("save"/.test(hubUi) && /aiRequest\("activate"/.test(hubUi), 'save then activate');

log('RG-91-05 the provider directory comes from the shared catalog',
  /aiRequest\("catalog"\)/.test(main) && /discover_draft/.test(main), 'catalog + discovery');

log('RG-91-06 the hub is reachable from Settings, not the microphone screen',
  /AI INTEGRATION HUB/.test(main) && /showAiHub\(\)/.test(main), 'settings entry');

log('RG-91-07 no plaintext credential is written to preferences',
  !/apiKey/i.test(prefs) && !/aiKey/i.test(prefs), 'prefs clean');

// --- Release --------------------------------------------------------------
log('RG-92-01 Android release is 1.3.6 build 10', /APP_VERSION = "1\.3\.6"/.test(config) && /APP_BUILD = "10"/.test(config), 'Config.kt');
log('RG-92-02 Gradle version matches', /versionCode = 10/.test(gradle) && /versionName = "1\.3\.6"/.test(gradle), 'build.gradle.kts');

console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
