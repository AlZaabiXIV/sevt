# Gate A development checkpoint

December 9, 2026. Recovery branch `recovery/gate-a-voice`. The original
`main` checkpoint is `c0f98423a926a7320adaed7c41e59502ae8d7adb`, also
available locally as `recovery/gate-a-baseline`. This checkpoint has
component and build evidence. Gate A acceptance is pending.

## Changes and evidence

| Commit | Result |
| --- | --- |
| `896a57d` | The browser claims and marks the database row by its UUID while retaining the Android payload UUID for acknowledgements. |
| `706c6b5` | The existing Android download path retries one unusable range with a clean request and uses the normal APK verification for complete partials. |
| `33174b5` | Android shell, Home, Devices, Activity and Settings presentation refreshed. Existing recognition, authentication, pairing and provider paths retained. |
| `9739313` | Unaddressed browsers stay silent. Voice Diagnostics shows browser registration, receiver state, local microphone selection and transport separately. |

Android 1.3.10 stores its correlation ID inside the JSON label, omitting the
database primary key. The receiver previously sent the label's ID to the
database claim RPC. A successful Android insert can therefore leave the
target waiting and the phone without an acknowledgement. The older
`voice-e2e-avrc.mjs` injection inserted the same UUID in both places. The
new regression reproduced the mismatch on baseline and passed on the fix.
This explains a reproducible source-level failure path. No physical command
or production row was inspected, so other causes remain open.

Historical milestone `6cb405e` used the legacy target and pairing-code
envelope. The modern command includes an addressed device registration and a
claim using the browser's device secret. An Android installation key, legacy
browser target ID, database row ID and payload correlation ID serve different
purposes. Preserve their distinct roles and the exclusive device claim.

- Node receiver regression passed, including silence from an unrelated browser.
- Reactivation of a clean APK download after HTTP 416 passed against a local
  socket server using the production downloader. Five downloader tests covered
  recovery, bounded retries, valid 206, mismatched range totals and a full 200.
  Fourteen existing wake-word cases passed. The test suite ran 19 total.
- Chromium AI Hub regression passed 11 checks. The smoke server returned the
  launcher, manifest and Plexla page. PLEXLA trailer matching and the real
  bridge against local fixtures passed 21 and 10 checks, respectively.
- The historical SEVT navigation run passed five checks, then aborted on the
  missing floating assistant in its mock session. Drag, adaptive chat and the
  suite's final runtime check were unrun. The failure remains open.
- Debug and release Kotlin compiled. Android release packaging succeeded with
  a temporary unsigned-build override. Package remains
  `com.sinistero.sevt.voicecompanion`, version 1.3.10, code 14. The unsigned
  candidate is 38,721,798 bytes with SHA-256
  `a789bb451fc6a835d20e1fc379fb008e094999ae2b931653268aa7eb591e8952`.
  The candidate is for handoff and must not enter the release manifest.

## Build and release

On a standard Android build host, use the checked-in Gradle 8.11.1 wrapper,
a full JDK and Android platform/build tools 35. Run
`gradlew testDebugUnitTest compileReleaseKotlin` in `android-companion`.
For an unsigned local candidate, pass `--init-script` to `assembleRelease`
with a temporary Gradle init script containing:

```groovy
allprojects {
    plugins.withId('com.android.application') {
        androidComponents.finalizeDsl { androidDsl ->
            androidDsl.buildTypes.getByName('release').signingConfig = null
        }
    }
}
```

For production on the existing signing host, use the same release keystore and
alias as the published app. Supply `SEVT_KEYSTORE`, `SEVT_KEYSTORE_PASS`,
`SEVT_KEY_ALIAS` and `SEVT_KEY_PASS` through the host's existing secure
mechanism, or its ignored `android-companion/signing.properties`. Keep the
keystore outside the checkout. Run the normal signed `assembleRelease`
without the local override. Verify the package ID, incremented version code
and the certificate using `apksigner verify --print-certs`. The existing
release certificate SHA-256 is
`3d853599bd8567a5b2ead6af042ed0de223f001f58dc8c026274ee3f4b2988e1`.
The v1.3.10 / code 14 APK on GitHub matches its published branch manifest
hash, size and certificate. This Cloud instance has no release signing
configuration. The only checked-in GitHub workflow publishes the website to
`gh-pages` on pushes to `main`.

## Continue Gate A

1. Apply the saved Cloud egress entries for `hambdrilihbarknynxic.supabase.co`
   and `alzaabixiv.github.io`. Current HTTPS attempts received proxy 403.
   Verify egress before provisioning the owner-authorized isolated account.
   Backend migration state and production acceptance remain unverified.
2. Use an Android emulator or test device and an isolated browser registration.
   Trigger **Send Test Command** and speech in the real APK. Correlate Android
   submission, row acceptance, target claim, GPS opening and execution
   acknowledgement. Run ten cycles and cover target isolation, expiry,
   reconnection, realtime and poll fallback, PTT, wake and the browser mic.
   Complete the four requested browser viewport checks and Android layout,
   activity, diagnostic and interaction acceptance. Browser and Android
   visual evidence is still pending for these screens.
3. Exercise an in-place install with the original signer and verify that
   account, preferences and model are retained. Complete the remaining
   downloader cases, including interruption and device installation.
4. Only after those checks, rebuild with the original signer and bump the
   release version. Update the APK and download manifest together, promote the
   compatible source through `main` and verify the actual served content.
   Use baseline `c0f9842` for comparison and scoped reverts if needed.
   No live deployment or physical owner acceptance has occurred.
