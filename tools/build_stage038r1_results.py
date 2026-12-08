import json, os
ROOT = r"F:/My_Projects/SEVT"
last = json.load(open(os.path.join(ROOT, "tests", ".rgps-last.json"), encoding="utf-8"))
out = {"at": last["at"], "total": last["total"], "failed": last["failed"],
       "suites": [{"file": s["file"], "total": s["total"], "failed": s["failed"]} for s in last["suites"]],
       "classification": ("RGPS totals with a per-suite timeout. Stage 03.8-R1 adds a stateful upstream replay suite, "
                          "the connector R7 package test and the sidebar reordering suite.")}
json.dump(out, open(os.path.join(ROOT, "DONE", "stage038-r1-results.json"), "w", encoding="utf-8"), indent=2)
print("total", last["total"], "failed", last["failed"], "suites", len(out["suites"]))
