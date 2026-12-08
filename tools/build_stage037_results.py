import json, os, hashlib
ROOT = r"F:/My_Projects/SEVT"
last = json.load(open(os.path.join(ROOT, "tests", ".rgps-last.json"), encoding="utf-8"))
suites = [{"file": s["file"], "total": s["total"], "failed": s["failed"]} for s in last["suites"]]
apk = os.path.join(ROOT, "website", "downloads", "SEVT_AI_Voice_Companion_1.3.7_release.apk")
sha = hashlib.sha256(open(apk, "rb").read()).hexdigest()
out = {
    "at": last["at"], "total": last["total"], "failed": last["failed"], "suites": suites,
    "apkSha256": sha, "apkSize": os.path.getsize(apk),
    "classification": ("RGPS runner totals. Every suite is bounded by a timeout and a hung suite counts as a failure. "
                       "Live ITDM and live DPS suites were executed in this run. Behavioural browser suites are separated "
                       "from source gates in the register.")
}
json.dump(out, open(os.path.join(ROOT, "DONE", "stage037-results.json"), "w", encoding="utf-8"), indent=2)
print("total", last["total"], "failed", last["failed"], "suites", len(suites), "apk", sha[:16])
