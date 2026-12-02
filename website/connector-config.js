/*
 * PLEXLA deployment configuration.
 *
 * Set endpoint to the public HTTPS hostname of the PLEXLA Media Server Connector
 * after the named Cloudflare Tunnel has been created, for example:
 *
 *   endpoint: "https://media.example.com"
 *
 * Leave empty until the connector hostname exists. An empty value makes PLEXLA
 * show a clear "connector not configured" state instead of contacting a retired
 * or unknown server.
 *
 * Do not add a Quick Tunnel URL here. Do not place credentials in this file.
 */
window.SEVT_CONNECTOR_CONFIG = {
  endpoint: "",
  version: "2.0.0"
};
