import fs from 'node:fs';
import path from 'node:path';

// Stage 03.4 — Automatic Session Management (ASM), secure TMDB configuration
// and connector error classification. These are structural source gates: the
// Android APK requires a physical device to exercise the live flow, so this
// suite proves the wiring and the absence of secrets in public assets.
const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let pass = 0, fail = 0;
function log(id, ok, e) { if (ok) { pass++; console.log('[PASS] ' + id + ' :: ' + e); } else { fail++; console.log('[FAIL] ' + id + ' :: ' + e); } }

const dir = 'android-companion/app/src/main/java/com/sinistero/sevt/voicecompanion/';
const sm = read(dir + 'SessionManager.kt');
const prefs = read(dir + 'CompanionPrefs.kt');
const main = read(dir + 'MainActivity.kt');
const svc = read(dir + 'VoiceService.kt');
const client = read(dir + 'SupabaseClient.kt');
const gradle = read('android-companion/app/build.gradle.kts');

log('ASM-01 SessionManager exists with a safety margin and single-flight lock',
  /object SessionManager/.test(sm) && /MARGIN_MS/.test(sm) && /synchronized\(lock\)/.test(sm),
  'object + margin + lock');
log('ASM-02 proactive renewal re-checks the token after acquiring the lock',
  /Another caller may have renewed/.test(sm) && /isFresh\(ctx\)\) return now/.test(sm),
  'single-flight');
log('ASM-03 reactive recovery performs exactly one refresh and one retry',
  (sm.match(/ensure\(ctx, force = true\)/g) || []).length === 1 && /return block\(t2\)/.test(sm),
  'one retry');
log('ASM-04 authentication failures are classified, not treated as business errors',
  /jwt expired/.test(sm) && /pgrst301/.test(sm) && /401/.test(sm),
  'JWT/PGRST301/401');
log('ASM-05 refresh tokens are stored with an absolute expiry timestamp',
  /tokenExpiresAt/.test(prefs) && /expiresInSeconds/.test(prefs),
  'expiry persisted');
log('ASM-06 access tokens carry the provider expiry into the Session model',
  /expiresIn: Long = 3600/.test(client) && (client.match(/optLong\("expires_in", 3600L\)/g) || []).length >= 3,
  'expires_in captured');

const rawItdm = /SupabaseClient\.(itdmList|itdmRedeem|itdmRename|itdmRevoke)\(\s*CompanionPrefs\.accessToken/.exec(main);
log('ASM-07 no ITDM call uses a raw stored access token', !rawItdm, rawItdm ? rawItdm[0] : 'none');
log('ASM-08 every ITDM operation is wrapped by SessionManager.run',
  (main.match(/SessionManager\.run\(/g) || []).length >= 4,
  'run() call sites=' + (main.match(/SessionManager\.run\(/g) || []).length);
log('ASM-09 sign-in persists the refresh token and its expiry',
  /setTokens\(this, s\.accessToken, s\.refreshToken, s\.expiresIn\)/.test(main),
  'setTokens(..., expiresIn)');
log('ASM-10 the account card reflects a genuine session, not just a cached user id',
  /Sign-in required/.test(main) && /Renewing session/.test(main) && /SessionManager\.lastAuthFailureAt/.test(main),
  'indicator states');
log('ASM-11 the voice service renews through the shared SessionManager',
  /SessionManager\.ensure\(this, force = true\)/.test(svc) && /SessionManager\.ensure\(this\)/.test(svc),
  'ensure()');
log('ASM-12 no unguarded raw-token command submission remains in the service',
  !/SupabaseClient\.sendVoice\(accessToken/.test(svc) && !/itdmTargetReady\(accessToken/.test(svc),
  'guarded');
log('ASM-13 Android release is v1.3.6 with versionCode 10',
  /versionName = "1\.3\.6"/.test(gradle) && /versionCode = 10/.test(gradle),
  'version');
log('ASM-14 the website keeps automatic token refresh enabled',
  /autoRefreshToken: true/.test(read('website/src/main.js')),
  'autoRefreshToken');

// ---- Secure TMDB configuration ----
const plexla = read('website/apps/plexla.html');
const server = read('plexla/bridge/server.js');
const websiteFiles = fs.readdirSync(path.join(root, 'website'), { recursive: true }).filter((f) => /\.(js|html|css)$/.test(String(f)));
let leaked = [];
for (const f of websiteFiles) {
  const p = path.join('website', String(f));
  const t = fs.readFileSync(path.join(root, p), 'utf8');
  // A real TMDB credential is a 32-character hex string. Environment variable
  // names and documentation placeholders are allowed.
  const m = t.match(/(?:TMDB_API_KEY|tmdb_api_key)\s*[:=]\s*['"]([0-9a-fA-F]{32})['"]/);
  if (m) leaked.push(p);
  if (/api_key=[0-9a-fA-F]{32}/.test(t)) leaked.push(p);
}
log('TMDB-01 no TMDB credential is embedded in public website assets', leaked.length === 0, JSON.stringify(leaked));
log('TMDB-02 the connector reads TMDB_API_KEY from private configuration only',
  /const TMDB_API_KEY = String\(pick\("TMDB_API_KEY"/.test(server) && !/TMDB_API_KEY\s*=\s*"[0-9a-fA-F]{32}"/.test(server),
  'private config');
log('TMDB-03 TMDB trailer lookup is present and gated on the configured key',
  /async function tmdbLookup/.test(server) && /if \(!TMDB_API_KEY\) return/.test(server),
  'gated');
log('TMDB-04 provider failures are classified instead of masked',
  /tmdb-auth/.test(server) && /tmdb-rate-limited/.test(server) && /tmdb-provider-error/.test(server),
  'classified');
log('TMDB-05 stale "not configured" cache entries are revalidated',
  /staleSource/.test(server) && /trailer-source-not-configured/.test(server),
  'revalidation');
log('TMDB-06 configuration signature separates pre- and post-configuration caches',
  /cfgSig/.test(server), 'cfgSig');
log('TMDB-07 Plexla surfaces the classification and the TMDB attribution',
  /tmdb-auth/.test(plexla) && /not endorsed or certified by TMDB/.test(plexla),
  'attribution');
log('TMDB-08 the connector exposes which trailer sources are configured',
  /trailerSources:\s*\{\s*plex:/.test(server), 'status flags');

// ---- PTM CSS source gate ----
log('PTM-SRC the compact Close button is not hidden in desktop hover mode',
  !/\[data-mode="hover"\]\s*#cteClose\{display:none\}/.test(plexla) && /\.cte-bubble #cteClose\{position:absolute/.test(plexla),
  'visible');
log('PTM-SRC the unavailable window has no auto-dismiss timer',
  !/CTE\.unavailableTimer = setTimeout/.test(plexla),
  'persistent');

console.log(`SUMMARY ${pass + fail} checks, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
