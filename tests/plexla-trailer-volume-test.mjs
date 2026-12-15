import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";

const html = readFileSync(new URL("../website/apps/plexla.html", import.meta.url), "utf8");
const audio = html.slice(html.indexOf("  function cteSendEmbedCommand("), html.indexOf("  function cteWatchFor("));

function fixture(kind) {
  const node = () => ({ hidden: false, setAttribute(name, value) { this[name] = value; } });
  const ui = Object.fromEntries(["cteVolume", "cteFsVolume", "cteMute", "cteFsMute", "cteVideo", "cteFrame"].map(id => [id, node()]));
  ui.cteFrame.hidden = true;
  const CTE = { kind, open: true, volume: 25, muted: true, fs: false };
  return { CTE, ui, api: runInNewContext(audio + "\n({ cteSetMuted, cteSetVolume })", { CTE, $: selector => ui[selector.slice(1)], cteTrace() {} }) };
}

test("local trailer volume is quiet on first unmute and remembered when muted again", () => {
  const { CTE, ui, api } = fixture("plex-mp4");
  api.cteSetMuted(true);
  assert.equal(ui.cteVolume.hidden, true);
  api.cteSetMuted(false);
  assert.equal(ui.cteVolume.hidden, false);
  assert.equal(ui.cteVideo.volume, .25);
  assert.equal(ui.cteVideo.muted, false);
  api.cteSetVolume("42");
  CTE.fs = true;
  api.cteSetMuted(false);
  assert.equal(ui.cteFsVolume.value, "42");
  assert.equal(ui.cteFsVolume.hidden, false);
  api.cteSetMuted(true);
  assert.equal(ui.cteFsVolume.hidden, true);
  assert.equal(ui.cteVolume.hidden, true);
  api.cteSetMuted(false);
  assert.equal(ui.cteVideo.volume, .42);
});

test("YouTube sets the selected level before unmuting through the API and through its fallback", () => {
  const { CTE, ui, api } = fixture("youtube");
  const commands = [];
  CTE.ytReady = true;
  CTE.yt = { setVolume: level => commands.push(level), unMute: () => commands.push("unMute") };
  api.cteSetMuted(false);
  assert.deepEqual(commands, [25, "unMute"]);
  CTE.ytReady = false;
  ui.cteFrame.hidden = false;
  ui.cteFrame.contentWindow = { postMessage: (message, origin) => {
    assert.equal(origin, "https://www.youtube-nocookie.com");
    commands.push(JSON.parse(message).func);
  } };
  api.cteSetVolume(12);
  assert.deepEqual(commands.slice(2), ["setVolume", "unMute"]);
  api.cteSetMuted(true);
  assert.equal(ui.cteVolume.hidden, true);
  assert.equal(ui.cteVolume.value, "12");
});
