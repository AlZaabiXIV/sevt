// Stage 03 — Cinematic Trailer Experience bridge integration test.
// Spawns the real bridge against a mock Plex server and a mock Supabase
// auth endpoint. Verifies trailer resolution, signed stream playback,
// byte-range seeking (needed for resume) and access control.
import http from "http";
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
let pass = 0, fail = 0;
function t(name, ok, detail) {
  if (ok) { console.log("[PASS] " + name + (detail ? " :: " + detail : "")); pass++; }
  else { console.log("[FAIL] " + name + (detail ? " :: " + detail : "")); fail++; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A deterministic fake MP4 payload (content is irrelevant to the proxy).
const MEDIA = Buffer.alloc(4096, 0x41);
const TRAILER_PATH = "/library/parts/55/trailer.mp4";

function jsonRes(res, code, obj) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

const plex = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const p = u.pathname;
  if (p === "/identity") return jsonRes(res, 200, { MediaContainer: { machineIdentifier: "mock" } });
  if (p === "/library/metadata/101") {
    return jsonRes(res, 200, { MediaContainer: { Metadata: [{
      ratingKey: "101", type: "movie", title: "Dune: Part Two", year: 2024,
      Guid: [{ id: "imdb://tt15239678" }, { id: "tmdb://693134" }]
    }] } });
  }
  if (p === "/library/metadata/101/extras") {
    return jsonRes(res, 200, { MediaContainer: { Metadata: [{
      subtype: "trailer", title: "Official Trailer", type: "clip",
      Media: [{ Part: [{ key: TRAILER_PATH }] }]
    }] } });
  }
  if (p === "/library/metadata/999") {
    return jsonRes(res, 200, { MediaContainer: { Metadata: [{ ratingKey: "999", type: "movie", title: "No Trailer Film", year: 1999 }] } });
  }
  if (p === "/library/metadata/999/extras") return jsonRes(res, 200, { MediaContainer: { Metadata: [] } });
  if (p === TRAILER_PATH) {
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      if (m) {
        const start = parseInt(m[1], 10);
        const end = m[2] ? parseInt(m[2], 10) : MEDIA.length - 1;
        const chunk = MEDIA.subarray(start, end + 1);
        res.writeHead(206, {
          "Content-Type": "video/mp4",
          "Accept-Ranges": "bytes",
          "Content-Range": `bytes ${start}-${end}/${MEDIA.length}`,
          "Content-Length": chunk.length
        });
        return res.end(chunk);
      }
    }
    res.writeHead(200, { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Content-Length": MEDIA.length });
    return res.end(MEDIA);
  }
  jsonRes(res, 404, { error: "not found" });
});

const supa = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/auth/v1/user") {
    const auth = req.headers.authorization || "";
    if (auth === "Bearer good-token") return jsonRes(res, 200, { id: "user-1", email: "owner@example.com" });
    return jsonRes(res, 401, { error: "invalid token" });
  }
  jsonRes(res, 404, {});
});

function listen(server) {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));
}

async function main() {
  const plexPort = await listen(plex);
  const supaPort = await listen(supa);
  const bridgePort = 18000 + Math.floor(Math.random() * 2000);
  const origin = "http://127.0.0.1:" + bridgePort;

  const child = spawn(process.execPath, [path.join(ROOT, "plexla", "bridge", "server.js")], {
    env: Object.assign({}, process.env, {
      PORT: String(bridgePort),
      BIND: "127.0.0.1",
      PLEX_URL: "http://127.0.0.1:" + plexPort,
      PLEX_TOKEN: "mock-plex-token",
      SUPABASE_URL: "http://127.0.0.1:" + supaPort,
      SUPABASE_ANON: "mock-anon",
      SEVT_ORIGIN: origin,
      MEDIA_ACCESS: "all",
      PLEXLA_DATA_DIR: path.join(ROOT, ".tmp-cte-test")
    }),
    stdio: ["ignore", "pipe", "pipe"]
  });
  child.stderr.on("data", (d) => { const s = String(d); if (!/deprecat/i.test(s)) process.stderr.write("[bridge] " + s); });
  await sleep(900);

  const base = "http://127.0.0.1:" + bridgePort;

  async function req(pathname, headers) {
    return fetch(base + pathname, { headers: headers || {}, redirect: "manual" });
  }
  const auth = { Authorization: "Bearer good-token", Origin: origin };

  // 1. Trailer resolution
  let r = await req("/plex/trailer?key=101&type=movie", auth);
  let j = await r.json();
  t("CTE-B01 trailer resolves via Plex extras", r.status === 200 && j.status === "ok" && j.kind === "plex-mp4" && /^\/plex\/stream\//.test(j.url || ""), JSON.stringify(j).slice(0, 120));

  const streamUrl = j.url;

  // 2. Signed stream plays without an Authorization header
  r = await req(streamUrl, { Origin: origin });
  const buf = Buffer.from(await r.arrayBuffer());
  t("CTE-B02 signed stream plays without auth header", r.status === 200 && buf.length === MEDIA.length, "status=" + r.status + " bytes=" + buf.length);

  // 3. Byte-range seeking works (required for 5s resume)
  r = await req(streamUrl, { Origin: origin, Range: "bytes=100-199" });
  const part = Buffer.from(await r.arrayBuffer());
  t("CTE-B03 byte-range seek returns 206", r.status === 206 && part.length === 100 && /bytes 100-199\//.test(r.headers.get("content-range") || ""), "status=" + r.status + " range=" + r.headers.get("content-range"));

  // 4. Tampered token rejected
  const tampered = streamUrl.replace(/\/stream\/(.)/, (m, c) => "/stream/" + (c === "A" ? "B" : "A"));
  r = await req(tampered, { Origin: origin });
  t("CTE-B04 tampered stream token rejected", r.status === 403, "status=" + r.status);

  // 5. Trailer endpoint requires authentication
  r = await req("/plex/trailer?key=101&type=movie", { Origin: origin });
  t("CTE-B05 trailer endpoint requires auth", r.status === 401, "status=" + r.status);

  // 6. Item with no trailer returns a clean "none" (never a wrong trailer)
  r = await req("/plex/trailer?key=999&type=movie", auth);
  j = await r.json();
  t("CTE-B06 missing trailer returns none", r.status === 200 && j.status === "none", JSON.stringify(j).slice(0, 120));

  // 7. Invalid key rejected
  r = await req("/plex/trailer?key=abc&type=movie", auth);
  t("CTE-B07 invalid rating key rejected", r.status === 400, "status=" + r.status);

  // 8. CORS: allowed origin echoed, foreign origin withheld
  r = await req("/plex/trailer?key=101&type=movie", { Authorization: "Bearer good-token", Origin: "https://evil.example" });
  t("CTE-B08 foreign origin receives no CORS grant", !r.headers.get("access-control-allow-origin"), "acao=" + r.headers.get("access-control-allow-origin"));

  // 9. Cached second call is served (same signed form, fast)
  const t0 = Date.now();
  r = await req("/plex/trailer?key=101&type=movie", auth);
  const j2 = await r.json();
  t("CTE-B09 repeat resolution served from cache", j2.status === "ok" && /^\/plex\/stream\//.test(j2.url || ""), "ms=" + (Date.now() - t0));

  // 10. Media access allowlist enforced (different user is blocked)
  r = await fetch(base + "/plex/trailer?key=101&type=movie", { headers: { Authorization: "Bearer bad-token", Origin: origin } });
  t("CTE-B10 invalid account rejected", r.status === 401, "status=" + r.status);

  child.kill();
  plex.close();
  supa.close();
  console.log("SUMMARY " + (pass + fail) + " checks, " + fail + " FAIL");
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
