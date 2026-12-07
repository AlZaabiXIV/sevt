# Remote Transport Decision - Required Before Production Activation

Status: **blocked pending owner decision**. The connector is installed locally and
works on loopback; no public video transport has been activated.

## Why this is blocked

Cloudflare's Service-Specific Terms (last updated 28 September 2026), section
"Content Delivery Network (Free, Pro, or Business)", state that unless the customer
is an Enterprise customer, Cloudflare's paid services must be used to serve video
and other large files via the CDN, and Cloudflare may limit or disable such use.

A Cloudflare Tunnel public hostname is a CDN path. Serving a Plex video library
through it on a Free, Pro or Business plan is therefore not an approved production
architecture for this project. The package includes `Setup\Cloudflare.ps1` only for
a genuinely eligible account; it refuses to run without `-AcknowledgeEligibility`
and does not verify plan eligibility.

Source: https://www.cloudflare.com/service-specific-terms-application-services/

## Options for owner review

| Option | Compliance | Cost / dependency | Notes |
|---|---|---|---|
| A. Cloudflare Enterprise or eligible paid video service | Only if current terms permit the traffic | Potentially significant | Do not purchase or activate without explicit approval |
| B. Direct HTTPS reverse proxy (Caddy) | Compliant; uses owner's bandwidth | Domain + public IP + router forwarding | Recommended for review; fails behind CGNAT |
| C. VPS relay (WireGuard + Caddy) | Compliant with VPS provider | Monthly VPS and bandwidth cost | Owner decision; not purchased |
| D. Cloudflare Tunnel for metadata only | Avoids video through the CDN but needs a second video transport | Complex | Not recommended |

## Direct HTTPS checklist (Option B)

1. Confirm the ISP provides a public IPv4 address or working IPv6 (not CGNAT).
2. Choose a hostname, for example `media.example.com`.
3. Create a DNS-only record pointing to the public address.
4. Install Caddy on the Media PC and use `Configuration\Caddyfile.example`.
5. Forward only 443 to the Media PC; allow it in Windows Firewall.
6. Never forward 32400 and never route the hostname directly to Plex.
7. Set the same HTTPS hostname in `website/connector-config.js`.
8. Verify from a second device: unauthenticated request rejected, signed-in
   PLEXLA library/artwork/playback work.

## Decision record

- Owner decision: ______________________
- Chosen option: ______________________
- Domain / hostname: __________________
- Public IP / CGNAT checked: __________
- Date: _______________________________

Do not mark remote production complete until this record is filled and the
verification in the installation manual has passed.
