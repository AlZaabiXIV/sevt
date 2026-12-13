import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { once } from "node:events";

const require = createRequire(import.meta.url);
const visitor = "visitor-id";
const administrator = "administrator-id";
const body = "PEXLA fixture media bytes";
let capture = true;
const upstream = createServer((req, res) => {
  const token = req.headers.authorization;
  if (req.url === "/auth/v1/user") {
    if (token === "Bearer viewer") return res.end(JSON.stringify({ id: administrator }));
    if (token === "Bearer visitor") return res.end(JSON.stringify({ id: visitor }));
    res.writeHead(401).end();
  } else if (req.url.endsWith("/sevt_activity_access_status")) {
    res.end(JSON.stringify(token === "Bearer viewer" && req.headers["x-sevt-developer-session"] === "fixture-session"
      ? { viewer: true, capture } : null));
  } else if (req.url.endsWith("/sevt_activity_capture_enabled")) {
    res.end(JSON.stringify(capture));
  } else {
    res.end(body);
  }
});
const reserved = createServer();
for (const server of [upstream, reserved]) {
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
}
const port = reserved.address().port;
await new Promise(resolve => reserved.close(resolve));
const target = "http://127.0.0.1:" + upstream.address().port;
const dataDir = await mkdtemp(join(tmpdir(), "sevt-network-"));
const child = spawn(process.execPath, [require.resolve("../plexla/bridge/server.js")], {
  env: {...process.env, PORT: String(port), BIND: "127.0.0.1", SUPABASE_URL: target, SUPABASE_ANON: "test",
    PLEX_URL: target, PLEX_TOKEN: "test", MEDIA_ACCESS: "all", PLEXLA_DATA_DIR: dataDir,
    PLEXLA_CONFIG: join(dataDir, "unused.json"), ACTIVITY_NETWORK: "true", ACTIVITY_TRUST_CLOUDFLARE: "false" },
  stdio: ["ignore","pipe","inherit"]
});
try {
  await Promise.race([
    new Promise(resolve => child.stdout.on("data", chunk => { if (chunk.toString().includes("listening on")) resolve(); })),
    once(child, "exit").then(() => { throw new Error("Fixture connector exited"); })
  ]);
  const request = (path, token, session = "") => fetch("http://127.0.0.1:" + port + path, {
    headers: { Authorization: "Bearer " + token, "cf-connecting-ip": "203.0.113.99",
      "X-SEVT-Developer-Session": session }
  });
  assert.equal((await request("/activity/network", "visitor")).status, 403);
  assert.equal((await request("/activity/network", "viewer")).status, 403);
  assert.equal((await request("/activity/network", "expired")).status, 401);
  const stream = await request("/plex/library/sections", "visitor");
  assert.equal(await stream.text(), body);
  let data;
  for (let i=0; i<20; i++) {
    data = await (await request("/activity/network", "viewer", "fixture-session")).json();
    if (data.rows.length) break;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.equal(data.enabled, true);
  assert.equal(data.rows[0].user_id, visitor);
  assert.equal(data.rows[0].sent, Buffer.byteLength(body));
  assert.equal(data.rows[0].received, 0);
  assert.equal(data.rows[0].ip, null, "Ignore client-supplied IP unless the proxy is explicitly trusted");
  console.log("PASS only the dashboard viewer reads server-measured proxy payload and untrusted IP headers are ignored");
  capture = false;
  data = await (await request("/activity/network", "viewer", "fixture-session")).json();
  assert.deepEqual(data, { enabled: false, rows: [] });
  console.log("PASS disabled collection hides and clears the connector metrics");
} finally {
  child.kill();
  await new Promise(resolve => upstream.close(resolve));
  await rm(dataDir, { recursive:true, force:true });
}
