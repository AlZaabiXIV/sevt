// Connector R6 — Media Availability System (MAS) behaviour test.
// The MAS block is extracted from the shipped server.js and executed with a
// stubbed filesystem, so this exercises the real release code rather than a
// reimplementation of it.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] || ".");
const serverPath = path.join(root, "plexla", "bridge", "server.js");
const src = fs.readFileSync(serverPath, "utf8");

const start = src.indexOf("// ---- Media Availability System (MAS)");
const end = src.indexOf("function availabilityHandler");
if (start < 0 || end < 0) {
  console.error("MAS block not found");
  process.exit(1);
}
const block = src.slice(start, end);

let results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || "" });
}

function build({ files, media }) {
  const fakeFs = {
    constants: { R_OK: 4 },
    promises: {
      access(file) {
        const state = files[file];
        if (state === "ok") return Promise.resolve();
        if (state === "eacces") { const e = new Error("denied"); e.code = "EACCES"; return Promise.reject(e); }
        if (state === "hang") return new Promise(() => {});
        const e = new Error("missing"); e.code = "ENOENT"; return Promise.reject(e);
      },
    },
  };
  const plexJson = async () => ({ MediaContainer: { Metadata: [{ Media: media }] } });
  const factory = new Function("fs", "plexJson", block + "\nreturn { computeAvailability, summarizeAvailability };");
  return factory(fakeFs, plexJson);
}

// 1. All parts readable -> available
{
  const { computeAvailability } = build({
    files: { "D:\\m\\a.mkv": "ok", "D:\\m\\b.srt": "ok" },
    media: [{ id: "1", Part: [{ file: "D:\\m\\a.mkv" }, { file: "D:\\m\\b.srt" }] }],
  });
  const r = await computeAvailability("1");
  check("all parts readable => available", r.status === "available" && r.versions[0].complete === true, r.status);
  check("source label is drive only", r.versions[0].source === "D:\\", r.versions[0].source);
  check("file paths are not returned", r.versions[0].parts.every((p) => p.file === undefined));
}

// 2. One alternative version unavailable, another complete -> available
{
  const { computeAvailability } = build({
    files: { "D:\\4k.mkv": "missing", "D:\\1080.mkv": "ok" },
    media: [{ id: "4k", Part: [{ file: "D:\\4k.mkv" }] }, { id: "hd", Part: [{ file: "D:\\1080.mkv" }] }],
  });
  const r = await computeAvailability("2");
  check("alternative version => available", r.status === "available", r.status);
  check("alternative reason recorded", r.reason === "available-alternative-version", r.reason);
  check("counts expose 1 of 2 complete", r.counts.completeVersions === 1 && r.counts.versions === 2);
}

// 3. Multipart version with a missing part -> not complete
{
  const { computeAvailability } = build({
    files: { "D:\\p1.mkv": "ok", "D:\\p2.mkv": "missing" },
    media: [{ id: "mp", Part: [{ file: "D:\\p1.mkv" }, { file: "D:\\p2.mkv" }] }],
  });
  const r = await computeAvailability("3");
  check("incomplete multipart => partial", r.status === "partial", r.status);
  check("multipart version marked incomplete", r.versions[0].complete === false);
  check("partial does not claim unavailable", r.reason === "no-complete-version", r.reason);
}

// 4. Everything missing -> unavailable
{
  const { computeAvailability } = build({
    files: { "E:\\x.mkv": "missing" },
    media: [{ id: "x", Part: [{ file: "E:\\x.mkv" }] }],
  });
  const r = await computeAvailability("4");
  check("all missing => unavailable", r.status === "unavailable" && r.reason === "all-versions-missing", r.status);
}

// 5. Permission denied is not "deleted"
{
  const { computeAvailability } = build({
    files: { "E:\\locked.mkv": "eacces" },
    media: [{ id: "l", Part: [{ file: "E:\\locked.mkv" }] }],
  });
  const r = await computeAvailability("5");
  check("permission denied => unknown, not unavailable", r.status === "unknown", r.status);
  check("permission state preserved", r.versions[0].parts[0].state === "permission-denied", r.versions[0].parts[0].state);
}

// 6. Timeout stays unknown and does not hang the request
{
  const { computeAvailability } = build({
    files: { "Z:\\slow.mkv": "hang" },
    media: [{ id: "s", Part: [{ file: "Z:\\slow.mkv" }] }],
  });
  const t0 = Date.now();
  const r = await computeAvailability("6");
  check("timeout bounded", Date.now() - t0 < 9000, String(Date.now() - t0) + "ms");
  check("timeout => unknown/storage-timeout", r.status === "unknown" && r.reason === "storage-timeout", r.status + "/" + r.reason);
}

// 7. Metadata unavailable
{
  const fakeFs = { constants: { R_OK: 4 }, promises: { access: () => Promise.resolve() } };
  const plexJson = async () => ({ MediaContainer: {} });
  const factory = new Function("fs", "plexJson", block + "\nreturn { computeAvailability };");
  const r = await factory(fakeFs, plexJson).computeAvailability("7");
  check("metadata unavailable => unknown with cause", r.status === "unknown" && r.reason === "metadata-unavailable", r.reason);
}

// 8. Version grouping is preserved
{
  const { computeAvailability } = build({
    files: { "D:\\a.mkv": "ok", "D:\\b.mkv": "ok" },
    media: [{ id: "v1", Part: [{ file: "D:\\a.mkv" }] }, { id: "v2", Part: [{ file: "D:\\b.mkv" }] }],
  });
  const r = await computeAvailability("8");
  check("two versions reported separately", r.versions.length === 2 && r.versions.every((v) => v.complete));
}

const failed = results.filter((r) => !r.ok);
results.forEach((r) => console.log((r.ok ? "PASS " : "FAIL ") + r.name + (r.ok ? "" : " -> " + r.detail)));
console.log("SUMMARY " + results.length + " checks, " + failed.length + " FAIL");
if (failed.length) process.exit(1);
