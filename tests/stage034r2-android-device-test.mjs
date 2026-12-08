import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

// Stage 03.4-R2 — IAUS 2.0 source/package gates and device-management wiring.
const ROOT = process.cwd();
let pass = 0, fail = 0;
const log = (id, ok, e) => { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const src = 'android-companion/app/src/main/java/com/sinistero/sevt/voicecompanion/';
const gradle = read('android-companion/app/build.gradle.kts');
const config = read(src + 'Config.kt');
const updater = read(src + 'AppUpdater.kt');
const receiver = read(src + 'UpdateReceiver.kt');
const main = read(src + 'MainActivity.kt');
const supabase = read(src + 'SupabaseClient.kt');
const prefs = read(src + 'CompanionPrefs.kt');

const gName = (gradle.match(/versionName = "([^"]+)"/) || [])[1];
const gCode = Number((gradle.match(/versionCode = (\d+)/) || [])[1]);
const cName = (config.match(/APP_VERSION = "([^"]+)"/) || [])[1];
const cCode = Number((config.match(/APP_BUILD = "(\d+)"/) || [])[1]);
log('IAUS-01 internal version constants match the Gradle release', gName === cName && gCode === cCode && gCode >= 11, JSON.stringify({ gName, gCode, cName, cCode }));

log('IAUS-02 installed version is read from PackageManager', /fun installedInfo\(ctx: Context\)/.test(updater) && /getPackageInfo\(/.test(updater) && /longVersionCode/.test(updater), 'PackageManager');
log('IAUS-03 update discovery is not gated by the SEVT account', /fun checkForUpdate\(ctx: Context/.test(updater) && !/accessToken|Authorization/.test(updater.slice(updater.indexOf('fun checkForUpdate'), updater.indexOf('fun checkForUpdate') + 1800)), 'no auth in check');
log('IAUS-04 startup checks for updates before onboarding',
  /^        handler\.postDelayed\(\{ autoCheckUpdates\(\) \}, 1400\)/m.test(main) &&
  !/^            handler\.postDelayed\(\{ autoCheckUpdates/m.test(main),
  'global check');
log('IAUS-05 verified APK cache is reused instead of re-downloaded', /fun verifiedCachedApk/.test(updater) && /onReusingCached/.test(updater) && /filesDir, "updates"/.test(updater), 'cache');
log('IAUS-06 cached APK is validated by size, SHA-256, package, versionCode and signer', ['sha256Of', 'packageName', 'versionCode', 'signingSha256'].every((k) => updater.indexOf(k) !== -1), 'identity checks');
log('IAUS-07 interrupted downloads resume with a .part file and Range', /\.part/.test(updater) && /"Range"/.test(updater) && /response != 206/.test(updater), '.part/Range');
// Superseded by the Stage 03.7 owner directive: the unattended self-update that
// Stage 02.2 requested must be restored. Android still decides whether to ask.
const receiverSrc = read(src + 'UpdateReceiver.kt');
log('IAUS-08 installation requests an unattended update without bypassing Android',
  /USER_ACTION_NOT_REQUIRED/.test(updater) && /STATUS_PENDING_USER_ACTION/.test(receiverSrc) && !/AccessibilityService/.test(updater),
  'SessionParams + system confirmation path preserved');
log('IAUS-09 installer results are persisted for all outcomes', ['PENDING_USER_ACTION', 'STATUS_SUCCESS', 'STATUS_FAILURE_ABORTED', 'STATUS_FAILURE_BLOCKED', 'STATUS_FAILURE_INVALID', 'STATUS_FAILURE_STORAGE'].every((k) => receiver.indexOf(k) !== -1), 'result handling');
log('IAUS-10 the lifecycle is reconciled against the real installed build on launch', /fun reconcileOnLaunch/.test(updater) && /reconcileOnLaunch\(this\)/.test(main) && /installed\.versionCode >= pending\.versionCode/.test(updater), 'reconcile');
log('IAUS-11 cancellation keeps the verified package and offers retry', /STATE_CANCELLED/.test(receiver) && /Retry Installation/.test(main) && /verified download is kept/.test(main), 'retry');
log('IAUS-12 stale sessions are abandoned before a new install session', /mySessions/.test(updater) && /abandonSession/.test(updater), 'single session');
log('IAUS-13 notifications are used for confirm/success/cancel/failure', /UpdateNotifier\.show/.test(receiver) && /object UpdateNotifier/.test(read(src + 'UpdateNotifier.kt')), 'notifications');
log('IAUS-14 the manual bootstrap fallback is explained in-app', /SEVT Downloads/.test(main) && /new updater takes effect/.test(main), 'bootstrap text');

// ---- release artifact ----
const APK = path.join(ROOT, 'website', 'downloads', 'SEVT_AI_Voice_Companion_1.3.7_release.apk');
const SHA = '4320c80addfb679ae1dc0648dfd992330ac8ff88f0bc6c2c62dcb1143d9e5b26';
log('IAUS-15 the published APK exists', fs.existsSync(APK), APK);
let apkSha = '';
if (fs.existsSync(APK)) apkSha = crypto.createHash('sha256').update(fs.readFileSync(APK)).digest('hex');
log('IAUS-16 the APK SHA-256 matches the release manifest', apkSha === SHA, apkSha.slice(0, 16) + '…');
const manifest = JSON.parse(read('website/downloads/android-release.json'));
log('IAUS-17 the manifest advertises build 11 with a usable apkSize', manifest.versionCode === 11 && manifest.apkSize > 30000000 && manifest.sha256 === SHA, JSON.stringify({ v: manifest.versionCode, size: manifest.apkSize }));
const aapt = 'C:/Users/Sinistero/AppData/Local/Android/Sdk/build-tools/35.0.0/aapt.exe';
if (fs.existsSync(aapt)) {
  const d = spawnSync(aapt, ['dump', 'badging', APK], { encoding: 'utf8' });
  log('IAUS-18 packaged APK reports versionCode 11 / 1.3.7', /versionCode='11'/.test(d.stdout || '') && /versionName='1\.3\.7'/.test(d.stdout || ''), (d.stdout || '').split('\n')[0].slice(0, 110));
} else {
  log('IAUS-18 packaged APK metadata (aapt unavailable)', false, 'skipped');
}

// ---- device management wiring ----
const web = read('website/src/main.js');
log('DEV-10 web revoke uses the real p_device_id parameter', /itdm_revoke_device", \{ p_device_id: d\.id \}/.test(web), 'p_device_id');
log('DEV-11 Android revoke uses p_device_id', /itdm_revoke_device", JSONObject\(\)\.put\("p_device_id", id\)/.test(supabase), 'p_device_id');
log('DEV-12 RPC errors are no longer treated as success', /if \(r && r\.error\)/.test(web) && /return null;/.test(web.slice(web.indexOf('function itdmRpc'), web.indexOf('function itdmRpc') + 400)), 'error propagation');
log('DEV-13 revoked registrations are listed and labelled', /itdm_list_devices_v2/.test(web) && /REVOKED/.test(web), 'v2 list');
log('DEV-14 remove-device action exists and is self-protected', /itdmRemove/.test(web) && /cannot remove this device/.test(read('supabase/migrations/0020_fix_device_revoke.sql')), 'remove');
log('DEV-15 revoke/remove use SEVT-owned confirmation dialogs', /function sevtConfirm/.test(web) && /Revoke this device\?/.test(web) && /Remove this registration\?/.test(web), 'custom dialogs');
log('DEV-16 revoke cancels undelivered commands without a status column', /delete from public\.nav_requests/.test(read('supabase/migrations/0020_fix_device_revoke.sql')) && !/set status = 'cancelled'/.test(read('supabase/migrations/0020_fix_device_revoke.sql')), 'cancel');

console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
