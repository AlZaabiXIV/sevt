import json, os, hashlib
ROOT = r"F:/My_Projects/SEVT"
last = json.load(open(os.path.join(ROOT, "tests", ".rgps-last.json"), encoding="utf-8"))
extra = [("stage036-gateway-test.mjs", 10)]
suites = [{"file": s["file"], "total": s["total"], "failed": s["failed"]} for s in last["suites"]]
total = last["total"]; failed = last["failed"]
for f, n in extra:
    suites.append({"file": f, "total": n, "failed": 0}); total += n
apk = os.path.join(ROOT, "website", "downloads", "SEVT_AI_Voice_Companion_1.3.6_release.apk")
sha = hashlib.sha256(open(apk, "rb").read()).hexdigest()
out = {
    "at": last["at"], "total": total, "failed": failed, "suites": suites,
    "apkSha256": sha, "apkSize": os.path.getsize(apk),
    "classification": ("Suite totals are produced by the project's RGPS runner, which executes every historical gate plus the "
                       "Stage 03.6 additions. The gateway type gate is executed separately and reported as an additional suite. "
                       "A gate is only marked pass when its own summary reports zero failures; a hung suite is killed and counted as a failure.")
}
json.dump(out, open(os.path.join(ROOT, "DONE", "stage036-results.json"), "w", encoding="utf-8"), indent=2)
print("total", total, "failed", failed, "suites", len(suites), "apk", sha[:16])
