import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../website/src/main.js", import.meta.url), "utf8");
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
    uvrsAck: (id, status) => acknowledgements.push([id, status]),
    siniDockAppend() {},
    respond: (command, _message, done) => {
      actions.push(command);
      queueMicrotask(done);
    },
    uvrsRefreshSettings() {}
  };
  runInNewContext(receiver, context);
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
  context.uvrsHandleVoice(row);
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(claims, [rowId]);
  assert.deepEqual(actions, ["open GPS"]);
  assert.deepEqual(executed, [rowId]);
  assert.deepEqual(acknowledgements, [[commandId, "delivered"], [commandId, "executed"]]);
});
