import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";

const page = readFileSync(new URL("../website/apps/plexla.html", import.meta.url), "utf8");
const source = (from, to) => page.slice(page.indexOf("  " + from), page.indexOf("  " + to));

function fixture() {
  const video = new EventTarget();
  Object.assign(video, {
    currentTime: 0, videoWidth: 0, paused: true, seeking: false,
    play() { this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; },
    removeAttribute() {}, load() {}
  });
  const streams = [];
  const retry = [];
  const errors = [];
  let nextId = 0;
  class Hls {
    static Events = { MANIFEST_PARSED: "manifest", ERROR: "error" };
    static ErrorTypes = { MEDIA_ERROR: "mediaError", NETWORK_ERROR: "networkError" };
    static isSupported() { return true; }
    handlers = {};
    on(event, handler) { this.handlers[event] = handler; }
    loadSource(url) { this.query = new URL(url).searchParams; streams.push(this); }
    attachMedia() {}
    destroy() { this.destroyed = true; }
  }
  const current = { item: { ratingKey: "1" }, attempts: 0, offset: 31, mediaIndex: 1 };
  const context = {
    current, window: { Hls }, $: () => video, BRIDGE: "https://fixture.invalid",
    uuid: () => String(++nextId), clientId: () => "fixture",
    pmde: async () => ({ status: "ok" }), hidePlayerError() {},
    showPlayerError: message => errors.push(message),
    setTimeout: handler => retry.push(handler), clearTimeout() {}
  };
  runInNewContext([
    source("function buildTranscodeQuery", "function addSubtitleTracks"),
    source("async function beginPlayback", "function closePlayer"),
  ].join("\n"), context);
  return { context, video, streams, current, retry, errors };
}

test("decode failure starts a new fully transcoded stream and stops retrying on a second decode failure", async () => {
  const { context, current, streams, errors, retry } = fixture();
  await context.beginPlayback(current);
  assert.equal(streams[0].query.get("directStream"), "1");
  streams[0].handlers.error(null, { fatal: true, type: "mediaError" });
  assert.equal(streams[0].destroyed, true);
  assert.equal(retry.length, 1);
  retry.shift()();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(streams[1].query.get("directStream"), "0");
  assert.equal(streams[1].query.get("directStreamAudio"), "0");
  assert.equal(streams[1].query.get("mediaIndex"), "1");
  assert.notEqual(streams[1].query.get("session"), streams[0].query.get("session"));
  streams[1].handlers.error(null, { fatal: true, type: "mediaError" });
  assert.equal(errors.length, 1);
  assert.equal(retry.length, 0);
});

test("only audio-only playback triggers the video-track fallback", async () => {
  for (const width of [0, 1920]) {
    const { context, current, streams, video, retry } = fixture();
    await context.beginPlayback(current);
    streams[0].handlers.manifest();
    video.videoWidth = width;
    video.currentTime = 31;
    video.dispatchEvent(new Event("timeupdate"));
    video.currentTime = 33.2;
    video.dispatchEvent(new Event("timeupdate"));
    assert.equal(retry.length, width ? 0 : 1);
    assert.equal(current.offset, 31);
  }
});
