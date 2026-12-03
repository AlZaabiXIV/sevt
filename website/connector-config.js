/*
 * PLEXLA production deployment configuration.
 *
 * Authoritative permanent endpoint: DuckDNS + Caddy HTTPS on the Media PC.
 * The Connector stays on 127.0.0.1:4000; only Caddy is public on TCP 443.
 *
 * Do not hardcode the public IPv4 address. Do not add a Quick Tunnel URL.
 * Do not place credentials in this file.
 */
window.SEVT_CONNECTOR_CONFIG = {
  endpoint: "https://plexla-sinistero.duckdns.org",
  version: "2.0.0"
};
