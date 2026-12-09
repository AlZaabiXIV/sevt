import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const page = readFileSync(new URL('../website/apps/plexla.html', import.meta.url), 'utf8');
const player = page.slice(page.indexOf('  // ---- Player ----'), page.indexOf('  function onGenuineTick()'));

function createPlayer() {
  const streams = [];
  const requests = [];
  const events = [];
  const scheduled = new Set();
  const video = {
    play() { events.push('play'); return Promise.resolve(); },
    pause() {},
    load() {},
    removeAttribute() {}
  };
  const elements = new Map([['#video', video]]);
  let serial = 0;
  class Hls {
    static Events = { MANIFEST_PARSED: 'manifest', ERROR: 'error' };
    static ErrorTypes = { MEDIA_ERROR: 'media', NETWORK_ERROR: 'network' };
    static isSupported() { return true; }
    callbacks = {};
    loadSource(session) { this.session = session; streams.push(this); events.push('start ' + session); }
    attachMedia() {}
    on(event, callback) { this.callbacks[event] = callback; }
    destroy() { events.push('destroy ' + this.session); }
    manifest() { this.callbacks.manifest(); }
    fail() { this.callbacks.error(null, { fatal: true, type: 'network', response: { code: 400 } }); }
  }
  const noop = () => {};
  const context = vm.createContext({
    window: { Hls }, console: { warn: noop }, MPS: {}, SINI_PLAY_PENDING: false,
    $(key) {
      if (!elements.has(key)) elements.set(key, { classList: { add: noop, remove: noop } });
      return elements.get(key);
    },
    clientId: () => 'browser',
    uuid: () => 'session-' + ++serial,
    buildTranscodeUrl: (_item, session) => session,
    pmde(path) {
      const session = new URL(path, 'http://local').searchParams.get('session');
      events.push('stop ' + session);
      return new Promise(resolve => requests.push(() => resolve({ status: 'empty' })));
    },
    cancelPreview: noop, umssCancelAll: noop, umssReset: noop, stateFor: () => null,
    startProgress: noop, stopProgress: noop, pssReset: noop,
    siniHeartbeatStart: noop, siniHeartbeatStop: noop,
    reportProgress: status => events.push(status),
    setTimeout: callback => { scheduled.add(callback); return callback; },
    clearTimeout: callback => scheduled.delete(callback)
  });
  vm.runInContext(player, context);
  const movie = { ratingKey: '7', title: 'Seventh Son', Media: [{ Part: [{ key: '/part' }] }] };
  return { context, movie, streams, requests, events, scheduled };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('closing and immediately replaying the same title waits for stop and starts a fresh session', async () => {
  const { context, movie, streams, requests, events } = createPlayer();
  context.openPlayer(movie);
  await flush();
  streams[0].manifest();
  context.closePlayer();
  context.openPlayer(movie);
  await flush();
  assert.deepEqual(events, ['start session-1', 'play', 'stopped', 'destroy session-1', 'stop session-1']);
  requests[0]();
  await flush();
  streams[0].manifest();
  streams[1].manifest();
  assert.deepEqual(events.slice(5), ['start session-2', 'play']);
});

test('retry tears down the failed attempt and closing while waiting prevents a late start', async () => {
  const { context, movie, streams, requests, events, scheduled } = createPlayer();
  context.openPlayer(movie);
  await flush();
  streams[0].fail();
  assert.deepEqual(events, ['start session-1', 'destroy session-1', 'stop session-1']);
  for (const callback of [...scheduled]) { scheduled.delete(callback); callback(); }
  await flush();
  assert.equal(streams.length, 1);
  requests[0]();
  await flush();
  assert.equal(streams[1].session, 'session-2');

  context.retryPlayback();
  context.closePlayer();
  context.openPlayer(movie);
  await flush();
  assert.equal(streams.length, 2);
  requests[1]();
  await flush();
  assert.equal(streams.length, 3);
  assert.equal(streams[2].session, 'session-3');
});


test('a rejected fresh start can reuse the last playable session for the same edition once', async () => {
  const { context, movie, streams, requests, scheduled } = createPlayer();
  context.openPlayer(movie);
  await flush();
  streams[0].manifest();
  context.closePlayer();
  context.openPlayer(movie);
  requests[0]();
  await flush();
  assert.equal(streams[1].session, 'session-2');
  streams[1].fail();
  for (const callback of [...scheduled]) { scheduled.delete(callback); callback(); }
  requests[1]();
  await flush();
  assert.equal(streams[2].session, 'session-1');
});
