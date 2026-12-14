import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(process.env.SEVT_ACTIVITY_PLAYWRIGHT));
const files = new Map([
  ["/apps/activity.html", ["../website/apps/activity.html", "text/html"]],
  ["/src/sevt-version.js", ["../website/src/sevt-version.js", "text/javascript"]],
  ["/src/sevt-theme.js", ["../website/src/sevt-theme.js", "text/javascript"]],
  ["/src/sevt-activity.js", ["../website/src/sevt-activity.js", "text/javascript"]],
  ["/src/sevt-activity-dashboard.js", ["../website/src/sevt-activity-dashboard.js", "text/javascript"]]
]);
const server = createServer(async (req, res) => {
  const entry = files.get(new URL(req.url, "http://localhost").pathname);
  if (!entry) { res.writeHead(404).end(); return; }
  res.setHeader("Content-Type", entry[1]);
  res.end(await readFile(new URL(entry[0], import.meta.url)));
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({
  executablePath: process.env.SEVT_TEST_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true
});
try {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("sevt.theme", "ocean");
    localStorage.setItem("sevt.developer.session", JSON.stringify({
      session: "isolated-test-session", expires_at: new Date(Date.now() + 300000).toISOString()
    }));
  });
  await page.route("**/connector-config.js?*", route => route.fulfill({
    contentType: "text/javascript",
    body: 'window.SEVT_CONNECTOR_CONFIG = { endpoint: "https://fixture.example" };'
  }));
  await page.route("https://fixture.example/activity/network", route => route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    json: { enabled: true, rows: [{ user_id: "a", ip: "203.0.113.10", sent: 2048, received: 32, seen_at: new Date().toISOString() }] }
  }));
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js/, route => route.fulfill({
    contentType: "text/javascript",
    body: `
      var fixtureAccount = new URLSearchParams(location.search).get("account");
      var authListener;
      var recorded;
      var currentUsername = 'Developer';
      window.supabase = { createClient: () => ({
        auth: {
          getSession: async () => ({ data: { session: fixtureAccount ? { user: { id: fixtureAccount } } : null } }),
          onAuthStateChange: callback => { authListener = callback; }
        },
        rpc: async (name, args) => {
          const now = new Date().toISOString();
          if (name === 'sevt_activity_access_status') return { data: fixtureAccount !== 'visitor' && {
            manager: fixtureAccount === 'owner', viewer: fixtureAccount === 'owner',
            username: 'Sinistero', assigned_username: currentUsername, capture: true } };
          if (name === 'sevt_activity_configure') {
            recorded = args;
            currentUsername = args.p_username;
            return { data: null };
          }
          if (name === 'sevt_activity_snapshot') return { data: { capture: true, generated_at: now, active: [
            { user_id: 'a', username: 'Viewer', page: 'plexla', media: 'Example film', playback: 'playing', position_seconds: 122, duration_seconds: 600, seen_at: now },
            { user_id: 'b', username: 'Driver', page: 'gps', playback: 'idle', seen_at: now }
          ], recent: Array.from({ length: 104 }, (_, i) => ({ username: 'Driver ' + (i + 1), page: 'gps', playback: 'idle', occurred_at: now })) } };
          throw new Error('Unexpected RPC');
        }
      }) };
    `
  }));
  const url = `http://127.0.0.1:${server.address().port}/apps/activity.html`;
  await page.goto(url + "?account=owner");
  await page.getByRole("heading", { name: "Sinistero — Dashboard" }).waitFor();
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()), "#3aa0ff");
  await page.evaluate(() => {
    localStorage.setItem("sevt.theme", "rose");
    window.dispatchEvent(new StorageEvent("storage", { key: "sevt.theme" }));
  });
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()), "#ff5c8a");
  await page.getByText("Playing Example film", { exact: true }).first().waitFor();
  assert.equal(await page.locator("#accounts").textContent(), "2");
  assert.equal(await page.locator("#streams").textContent(), "1");
  assert.equal(await page.locator("#gps").textContent(), "1");
  await page.getByRole("progressbar").waitFor();
  await page.getByText("203.0.113.10 · Server sent 2.0 KiB · Server received 32 B").waitFor();
  const historyRows = page.locator("#historyRows tr");
  assert.equal(await historyRows.count(), 10);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  assert.equal(await historyRows.first().locator("td").nth(1).textContent(), "Driver 11");
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  assert.equal(await historyRows.first().locator("td").nth(1).textContent(), "Driver 1");
  for (const size of [20, 30, 40, 50, 100]) {
    await page.getByRole("button", { name: String(size), exact: true }).click();
    assert.equal(await historyRows.count(), size);
  }
  await page.getByRole("button", { name: "Next", exact: true }).click();
  assert.equal(await historyRows.count(), 4);
  assert.ok(await page.getByRole("button", { name: "Next", exact: true }).isDisabled());
  await page.getByRole("searchbox", { name: "Filter activity history" }).fill("no match");
  await page.getByText("No matching activity.").waitFor();
  await page.getByRole("textbox", { name: "Dashboard account username" }).fill("OtherAccount");
  await page.getByRole("button", { name: "Save access" }).click();
  await page.getByText("Activity settings saved.").waitFor();
  assert.deepEqual(await page.evaluate(() => recorded), { p_username: "OtherAccount", p_capture: true });
  console.log("PASS live dashboard counts, progress, history filters and assignment form");
  await page.getByRole("searchbox", { name: "Filter activity history" }).fill("");
  if (process.env.SEVT_ACTIVITY_SCREENSHOT) await page.screenshot({ path: process.env.SEVT_ACTIVITY_SCREENSHOT, fullPage: true });
  await page.goto(url + "?account=visitor");
  await page.getByText("This account does not have activity dashboard access.").waitFor();
  assert.equal(await page.locator("#dashboard").isVisible(), false);
  assert.equal(await page.locator("#manager").isVisible(), false);
  console.log("PASS ordinary users see neither activity nor access controls");
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
