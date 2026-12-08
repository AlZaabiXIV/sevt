import json, os
ROOT = r"F:/My_Projects/SEVT"
last = json.load(open(os.path.join(ROOT, "tests", ".rgps-last.json"), encoding="utf-8"))
suites = [{"file": s["file"], "total": s["total"], "failed": s["failed"]} for s in last["suites"]]
extra = []
for name in ["stage038-replay-results.json", "stage038-uacs-results.json", "stage038-phms-results.json", "stage038-akms-results.json"]:
    p = os.path.join(ROOT, "DONE", name)
    if os.path.exists(p):
        d = json.load(open(p, encoding="utf-8"))
        extra.append({"file": name.replace("stage038-", "").replace("-results.json", ""), "checks": d["pass"] + d["fail"], "failed": d["fail"], "observations": len(d.get("observations", []))})
out = {"at": last["at"], "total": last["total"], "failed": last["failed"], "suites": suites,
       "behavioural": extra,
       "classification": ("RGPS runner totals with every suite bounded by a timeout. Stage 03.8 behavioural suites are listed separately "
                          "with their observation counts. Live ITDM and live DPS ran in this execution.")}
json.dump(out, open(os.path.join(ROOT, "DONE", "stage038-results.json"), "w", encoding="utf-8"), indent=2)
print("total", last["total"], "failed", last["failed"], "suites", len(suites), "behavioural", extra)
