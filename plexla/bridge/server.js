// Plexla Bridge — proxy between the Plexla web app and Plex Media Server.
// Holds the Plex token server-side (never exposed to the browser) and adds CORS headers.
// Zero dependencies; Node >= 18.

const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 4000;
const PLEX_URL = process.env.PLEX_URL || "http://192.168.0.165:32400";

function readToken() {
  if (process.env.PLEX_TOKEN) return process.env.PLEX_TOKEN.trim();
  const p = path.join(__dirname, "token.txt");
  try {
    return fs.readFileSync(p, "utf8").trim();
  } catch (e) {
    return "";
  }
}
const PLEX_TOKEN = readToken();

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Expose-Headers":
    "Content-Length, Content-Range, Content-Type, Accept-Ranges, Content-Disposition",
};

function send(res, status, headers, body) {
  res.writeHead(status, { ...CORS, ...headers });
  res.end(body);
}

function proxy(req, res, plexPath) {
  const target = new URL(plexPath, PLEX_URL + "/");

  const lib = target.protocol === "https:" ? https : http;
  const headers = { ...req.headers, host: target.host };
  if (PLEX_TOKEN) headers["X-Plex-Token"] = PLEX_TOKEN;
  if (!headers["accept"]) headers["accept"] = "application/json";
  // Request identity encoding so the upstream returns uncompressed bodies;
  // the bridge does not re-encode, so a compressed body would break the client.
  delete headers["accept-encoding"];
  // Plex signs/streams fine without a token in query; header is enough.
  delete headers["origin"];
  delete headers["referer"];

  const upstream = lib.request(
    target,
    { method: req.method, headers },
    (up) => {
      const respHeaders = { ...CORS };
      for (const k of ["content-type", "content-length", "content-range", "accept-ranges", "content-disposition"]) {
        if (up.headers[k]) respHeaders[k] = up.headers[k];
      }
      console.log("[bridge]", up.statusCode || "ERR", req.method, decodeURIComponent(target.pathname + target.search).slice(0, 160));
      // keep any plex-specific headers that the client might want
      for (const k of Object.keys(up.headers)) {
        if (k.startsWith("x-plex-")) respHeaders[k] = up.headers[k];
      }
      res.writeHead(up.statusCode || 200, respHeaders);
      up.pipe(res);
    }
  );

  upstream.on("error", (err) => {
    console.error("[bridge] upstream error:", err.message);
    if (!res.headersSent) send(res, 502, { "Content-Type": "application/json" }, JSON.stringify({ error: "upstream unreachable" }));
    else res.end();
  });

  req.pipe(upstream);
}

const server = http.createServer((req, res) => {
  // CORS preflight
  if (req.method === "OPTIONS") return send(res, 204, {}, "");

  if (req.url === "/health") {
    return send(res, 200, { "Content-Type": "application/json" }, JSON.stringify({ ok: true, token: PLEX_TOKEN ? "set" : "missing" }));
  }

  // Route everything else to Plex. The app calls with a /plex prefix; Plex's
  // own absolute URLs (HLS playlists, transcode segments, images) have none.
  let p = req.url;
  if (p.indexOf("/plex") === 0) p = p.slice(5) || "/";
  return proxy(req, res, p);
});

server.listen(PORT, () => {
  console.log("[bridge] Plexla Bridge listening on http://localhost:" + PORT);
  console.log("[bridge] PLEX_URL =", PLEX_URL);
  console.log("[bridge] token =", PLEX_TOKEN ? "set" : "MISSING");
});
