import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../website/src/main.js", import.meta.url), "utf8");
const phoneVoice = readFileSync(new URL("../website/src/phone-voice.js", import.meta.url), "utf8");
const receiver = source.slice(
  source.indexOf("  function uvrsHandleVoice(row)"),
  source.indexOf("  function uvrsHandlePresence(row)")
);

test("the Android command ID correlates acknowledgements while the row ID addresses RPCs", async () => {
  const commandId = "00000000-0000-4000-8000-000000000001";
  const rowId = "00000000-0000-4000-8000-000000000002";
  const targetId = "00000000-0000-4000-8000-000000000003";
  const claims = [];
  const executed = [];
  const acknowledgements = [];
  const actions = [];
  const notices = [];
  const context = {
    ITDM: { ready: true, id: targetId, name: "Main PC" },
    VOICE_MOBILE: {},
    window: {},
    document: { hidden: false },
    VOICE_PROCESSED: [],
    sessionStorage: { getItem() {}, setItem() {} },
    itdmClaim: async (id) => {
      claims.push(id);
      return id === rowId ? "claimed" : "unaddressed";
    },
    itdmMarkExecuted: (id) => executed.push(id),
    save() {},
    ivsaCheckDuplicate() { return false; },
    ivsaClaimOwner() {},
    ivsaRecordExecution() {},
    siniParseIntent: () => ({ isMedia: false }),
    siniPendingGet: () => null,
    pimcLauncherIntent: () => false,
    uvrsAck: (id, status) => acknowledgements.push([id, status]),
    siniDockAppend() {},
    respond: (command, _message, done) => {
      actions.push(command);
      queueMicrotask(done);
    },
    uvrsRefreshSettings() {}
  };
  runInNewContext(phoneVoice + receiver, context);
  context.vcmdNotice = (state) => notices.push(state);
  const row = {
    id: rowId,
    target_device_id: targetId,
    created_at: new Date().toISOString(),
    label: JSON.stringify({ v: 2, id: commandId, targetDeviceId: targetId, command: "open GPS" })
  };

  // The account's realtime feed can deliver this row to another browser.
  context.ITDM = { ready: false, id: "different-browser" };
  context.uvrsHandleVoice(row);
  assert.deepEqual(acknowledgements, []);
  assert.deepEqual(notices, []);

  context.ITDM = { ready: true, id: targetId, name: "Main PC" };
  context.uvrsHandleVoice({ ...row, created_at: new Date(Date.now() - 13000).toISOString() });
  context.uvrsHandleVoice({ ...row, status: "cancelled" });
  context.document.hidden = true;
  context.uvrsHandleVoice(row);
  assert.deepEqual(claims, []);

  context.document.hidden = false;
  context.uvrsHandleVoice(row);
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(claims, [rowId]);
  assert.deepEqual(actions, ["open GPS"]);
  assert.deepEqual(executed, [rowId]);
  assert.deepEqual(acknowledgements, [[commandId, "executed"]]);
});

test("a failed phone movie lookup is shown as failure and never marked executed", () => {
  const acks = [];
  const notices = [];
  const context = {
    window: {},
    VOICE_MOBILE: {},
    ITDM: { id: "main-pc", name: "Main PC" },
    ivsaCheckDuplicate: () => false,
    ivsaClaimOwner() {},
    ivsaRecordExecution() {},
    siniParseIntent: () => ({ isMedia: true }),
    siniPendingGet: () => null,
    pimcLauncherIntent: () => false,
    siniDockAppend() {},
    vcmdLog() {},
    uvrsRefreshSettings() {},
    uvrsAck: (id, status) => acks.push([id, status]),
    vcmdNotice: (state, info) => notices.push([state, info.result]),
    itdmMarkExecuted() { assert.fail("A failed lookup was marked executed."); },
    respond(_command, _bot, callback) { callback("Movie was not found.", false, "ok"); }
  };
  const execute = source.slice(source.indexOf("  function uvrsExecute("), source.indexOf("  function uvrsHandlePresence("));
  runInNewContext(phoneVoice + execute, context);
  context.uvrsExecute({ deviceId: "phone" }, "phone-id", "play missing title", "row-id", Date.now() + 12000);
  assert.deepEqual(acks, [["phone-id", "execution-error"]]);
  assert.deepEqual(notices, [["received", undefined], ["failed", "Movie was not found."]]);
});
