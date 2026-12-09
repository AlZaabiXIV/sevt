import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../website");
const tempRoot = resolve(tmpdir());
const profile = await mkdtemp(join(tempRoot, "sevt-pimc-browser-"));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const path = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
    if (!path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    if (url.pathname === "/src/supabase.min.js") {
      res.writeHead(200, { "Content-Type": types[".js"] }).end("window.supabase = window.mockSupabase;");
      return;
    }
    // Keep launcher startup underway when the registered-device RPC resolves.
    if (url.pathname === "/apps.json") await delay(650);
    const contents = await readFile(path);
    res.writeHead(200, { "Content-Type": types[extname(path)] || "application/octet-stream" }).end(contents);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = "http://127.0.0.1:" + server.address().port;
const chrome = spawn(process.env.SEVT_TEST_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless=new", "--disable-gpu", "--disable-background-networking", "--no-first-run",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank"], { stdio: "ignore" });
let socket;
async function waitFor(check, name, timeout = 10000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await check()) return; } catch {}
    await delay(80);
  }
  throw new Error("Timed out waiting for " + name);
}

function setup() {
  const targetId = "registered-browser";
  const user = { id: "mock-owner", email: "fixture@example.invalid" };
  const session = { access_token: "fixture", refresh_token: "fixture", user };
  const state = window.mockPhone = { acks: [], marks: [], bootEvents: [] };
  sessionStorage.setItem("sevt.phoneVoice.handoff", JSON.stringify({
    destination: "launcher", uid: user.id, targetId, rowId: "claimed-fixture-row", expires: Date.now() + 12000,
    payload: { command: "open GPS", id: "fixture-command", deviceId: "fixture-phone", targetDeviceId: targetId }
  }));
  window.mockSupabase = { createClient() {
    return {
      auth: { onAuthStateChange() {}, getSession: async () => ({ data: { session } }) },
      async rpc(name, args) {
        if (name === "itdm_register_device") {
          state.bootEvents.push("registered");
          return { data: [{ id: targetId, name: "Fixture browser", revoked: false }] };
        }
        if (name === "itdm_mark_executed") state.marks.push(args.p_id);
        return { data: [] };
      },
      from(table) {
        let single = false;
        return {
          select() { return this; }, eq() { return this; }, lt() { return this; }, in() { return this; },
          delete() { return this; }, order() { return this; }, limit() { return this; },
          upsert() { return this; }, maybeSingle() { single = true; return this; },
          insert(row) { if (row.kind === "voice-ack") state.acks.push(JSON.parse(row.label)); return this; },
          then(done, fail) {
            const value = single ? (table === "profiles" ? { username: "Fixture" } : null) : [];
            return Promise.resolve({ data: value }).then(done, fail);
          }
        };
      },
      channel() { return { state: "joined", on() { return this; }, subscribe() { return this; } }; },
      removeChannel() {}
    };
  } };
}

try {
  let port;
  await waitFor(async () => (port = (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split(/\r?\n/)[0]), "Chrome");
  const tabs = await (await fetch("http://127.0.0.1:" + port + "/json")).json();
  socket = new WebSocket(tabs.find((tab) => tab.type === "page").webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  const calls = new Map();
  let next = 0;
  function send(method, params = {}) {
    return new Promise((done, fail) => {
      const id = ++next; calls.set(id, { done, fail });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const call = calls.get(message.id); calls.delete(message.id);
      if (message.error) call.fail(new Error(message.error.message)); else call.done(message.result);
    } else if (message.method === "Fetch.requestPaused") {
      const { requestId, request } = message.params;
      if (request.url.startsWith(base + "/")) send("Fetch.continueRequest", { requestId });
      else send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" });
    }
  };
  await send("Page.enable");
  await send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: "(" + setup.toString() + ")()" });
  await send("Page.navigate", { url: base + "/" });
  async function evaluate(expression) {
    const evaluated = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (evaluated.exceptionDetails) throw new Error(evaluated.exceptionDetails.text);
    return evaluated.result.value;
  }
  await waitFor(() => evaluate("window.mockPhone && mockPhone.acks.some(a => a.commandId === 'fixture-command' && a.status === 'executed')"), "GPS handoff acknowledgement");
  assert.deepEqual(await evaluate("mockPhone.marks"), ["claimed-fixture-row"]);
  assert.equal(await evaluate("mockPhone.acks.filter(a => a.commandId === 'fixture-command').length"), 1);
  const output = process.env.SEVT_PIMC_EVIDENCE;
  if (output) await mkdir(output, { recursive: true });
  for (const [width, height] of [[1920, 1140], [1180, 980], [1920, 1079], [1180, 919]]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    assert.deepEqual(await evaluate("({width: innerWidth, height: innerHeight, gps: !document.querySelector('#view-navigate').hidden})"), {
      width, height, gps: true
    });
    if (output) {
      const capture = await send("Page.captureScreenshot", { format: "png" });
      await writeFile(join(output, "gps-handoff-" + width + "x" + height + ".png"), Buffer.from(capture.data, "base64"));
    }
    console.log("PASS GPS still open after boot at " + width + " x " + height);
  }
} finally {
  socket?.close();
  chrome.kill();
  server.close();
  await delay(700);
  if (dirname(resolve(profile)) === tempRoot) {
    await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 }).catch(() => {});
  }
}
