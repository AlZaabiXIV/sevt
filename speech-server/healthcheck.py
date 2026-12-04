import json, sys, urllib.request
port = int(__import__("os").environ.get("PORT", "8781"))
try:
    with urllib.request.urlopen(f"http://127.0.0.1:{port}/health", timeout=5) as r:
        data = json.load(r)
    print(json.dumps(data))
    sys.exit(0 if data.get("ok") else 1)
except Exception as e:
    print("health check failed:", e)
    sys.exit(1)
