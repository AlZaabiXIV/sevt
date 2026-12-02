# PLEXLA Media Server Connector v2 R1 - Deployment

R1 corrects the installer credential-protection order and defaults. Protected ACLs
are applied and verified before the Plex token is written; a failure stops the
installation before a startup task is registered. Initial media access is a UUID
allowlist, not "all". Local-only installation needs no domain or Cloudflare.

This connector runs on the Media PC beside Plex. It is transport-agnostic: it
listens on loopback and can sit behind any compliant HTTPS reverse proxy.

## 1. What is installed

| Component | Location |
|---|---|
| Program files | `C:\Program Files\PLEXLA\Connector` |
| Configuration | `C:\ProgramData\PLEXLA\config.json` |
| Plex credential | `C:\ProgramData\PLEXLA\token.txt` |
| Logs | `C:\ProgramData\PLEXLA\logs\connector.log` |
| Scheduled task | `\PLEXLA\Connector` (runs at boot as SYSTEM) |

The connector binds to `127.0.0.1:4000` by default and never exposes Plex port
32400. It verifies every media request against Supabase using the project anon
key and enforces a read-only Plex path allowlist.

## 2. Prerequisites

- Windows 10/11 on the Media PC.
- Plex Media Server running locally on port 32400.
- Node.js 18 or newer (the installer can install the current LTS with winget).
- The SEVT Supabase project URL and public anon key.
- A Plex administrator token. It is written only to the protected token file.
- Migrations 0002 and 0003 are already installed. Do not run them again.

## 3. Install

1. Copy `PLEXLA_Media_Server_Connector_v2_R1.zip` to the Media PC.
2. Extract it to `C:\PLEXLA-Setup-R1`.
3. Verify the SHA-256 values.
4. Run `Setup\SetupLauncher.cmd` and approve elevation.
5. Confirm the inspection, choose local-only mode, and complete the prompts.
6. The installer verifies protected storage, registers the boot task and checks local Plex and library access.

Read-only inspection without changes:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Setup\Install.ps1 -InspectOnly
```

## 4. Configuration

The primary source is `C:\ProgramData\PLEXLA\config.json`. Environment variables
override it when present. The connector does not auto-load `.env` files.

Important fields:

| Field | Meaning |
|---|---|
| `plexUrl` | Local Plex URL, normally `http://127.0.0.1:32400` |
| `plexTokenFile` | Protected token path |
| `supabaseUrl` / `supabaseAnon` | SEVT project and public anon key |
| `sevtOrigin` | `https://alzaabixiv.github.io` |
| `port` / `bind` | Loopback listener |
| `mediaAccess` | `all` or comma-separated SEVT UUIDs |
| `managementKey` | Local-only key for Status/Diagnostics |
| `publicHostname` | Display value only; routing is external |

For initial verification use a UUID allowlist. The installer requires at least one UUID; `all` requires typing ALL. Empty access denies everyone.

## 5. Automatic startup and recovery

The scheduled task starts at boot as SYSTEM, before or after Plex. The connector
stays running if Plex is not ready and reports `upstream: offline` until Plex
answers. It does not terminate because of an initial Plex failure. The task is
configured to restart up to three times at one-minute intervals.

Plex startup depends on the Plex configuration on this PC. If Plex only starts
after a user signs in, the connector will still be running but media will be
unavailable until Plex starts. Automatic Windows login is not configured by this
package.

## 6. Remote transport - important compliance finding

The previously approved Cloudflare named tunnel is **not automatically approved
for sustained video** on Free, Pro or Business plans. Cloudflare's current
Service-Specific Terms state that, unless the customer is an Enterprise customer,
Cloudflare's paid services must be used to serve video and other large files via
the CDN, and Cloudflare may limit or disable such use. A Tunnel public hostname
is a CDN path.

Therefore this package prepares the connector but does not activate a production
video tunnel. Choose one of these paths with the owner before activation:

### Option A - Cloudflare Enterprise or an eligible paid video service

Compliant only if the account's current terms permit the intended media traffic.
Do not purchase or activate without explicit owner approval. `Setup\Cloudflare.ps1`
can install a named tunnel once eligibility is confirmed, but it refuses to run without
`-AcknowledgeEligibility` and is not proof of compliance.

### Option B - Direct HTTPS reverse proxy (recommended for review)

Use Cloudflare DNS in **DNS-only (grey cloud)** mode, or any DNS provider, and
terminate TLS on the Media PC with Caddy or another reverse proxy. Forward only
to the connector, never to Plex port 32400.

Example Caddyfile:

```
media.example.com {
    reverse_proxy 127.0.0.1:4000
}
```

Requirements:

- A public IPv4 address or working IPv6, not carrier-grade NAT.
- Router port forwarding for 443 (or an agreed alternate port) to the Media PC.
- Windows Firewall allowing only that port.
- A DNS record pointing the hostname to the public address, DNS-only.
- Caddy obtains and renews the certificate automatically.

This path uses the owner's own bandwidth and does not rely on the Cloudflare CDN.
It also exposes the home IP address and depends on the ISP's terms and router.

### Option C - VPS relay

A small cloud server with a WireGuard link to the Media PC and Caddy on the VPS.
This is compliant with the VPS provider's terms but adds monthly cost and
bandwidth charges. Do not purchase without owner approval.

### Option D - Cloudflare Tunnel for metadata only

Not recommended: video would still need a second transport, and the frontend
would require origin switching during playback. It adds complexity without
removing the core restriction.

**Current status: remote production connectivity is blocked pending the owner's
choice. Local connector installation and LAN verification can proceed now.**

## 7. Frontend endpoint

After a compliant public HTTPS hostname exists, set it in
`website/connector-config.js`:

```js
window.SEVT_CONNECTOR_CONFIG = {
  endpoint: "https://media.example.com",
  version: "2.0.0"
};
```

Deploy the frontend with a new cache version. PLEXLA refuses retired
`trycloudflare.com` overrides and ignores production browser overrides.

## 8. Verification

```powershell
.\Management\Status.ps1
.\Management\Diagnostics.ps1
```

Expected local states:

```
Connector: RUNNING v2.0.0
Local endpoint: 127.0.0.1:4000
Plex upstream: online
Media policy: ...
```

Remote authorization is verified from PLEXLA, not by the local script. The
diagnostics output is sanitized and contains no tokens.

## 9. Operations

| Task | Command |
|---|---|
| Status | `Management\Status.ps1` |
| Start | `Management\Start.ps1` |
| Stop | `Management\Stop.ps1` |
| Restart | `Management\Restart.ps1` |
| Diagnostics | `Management\Diagnostics.ps1` |
| Update | `Management\Update.ps1 -PackageZip <zip>` |
| Uninstall | `Management\Uninstall.ps1` |
| Menu | `Management\Manage.cmd` |

Updates preserve configuration, credentials and the hostname, validate
SHA256SUMS, back up the previous version, and restore it if startup fails.

## 10. Credential protection sequence

1. Create `C:\ProgramData\PLEXLA`.
2. Apply a protected ACL with inheritance disabled: Local SYSTEM and Administrators only.
3. Create empty token/config files and protect them.
4. Verify the resulting ACLs by reading them back and rejecting broad identities.
5. Only then prompt for and write the Plex token.
6. Re-verify the token/config ACLs after writing.

If any step fails, the installer stops before writing the token and does not
register the startup task. `Status.ps1` and `Diagnostics.ps1` report protected
storage as VERIFIED or FAILED. The scheduled task runs as SYSTEM, which is one of
the two permitted identities.

## 11. Security boundaries

- Loopback bind; no direct LAN or internet exposure of port 4000.
- Supabase token verification on every media request and on `/health`.
- `MEDIA_ACCESS` allowlist and revocation.
- Read-only method and path allowlist.
- Browser headers are not forwarded; only Accept, Range and cache validators.
- Plex token injected server-side; stripped from redirects.
- `/local/status` requires a local management key and is not CORS-enabled.
- The connector never returns the Plex token in responses or logs.

## 12. Owner-history migration

`Migration\Run-DryRun.ps1` performs a non-destructive dry run. It prompts for the
Supabase service-role key and the owner's SEVT UUID. The key is used only for
that process and is not stored. A real import requires typing `IMPORT`; do not
run it until the dry-run counts have been reviewed and the owner approves.

## 13. Uninstall

`Management\Manage.cmd` -> 8. Plex, libraries, media files, SEVT accounts and
Supabase records are not touched. Configuration and credentials are preserved
unless `-RemoveConfiguration` is supplied.
