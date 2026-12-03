"use strict";
const port = Number(process.env.PORT || 8781);
fetch("http://127.0.0.1:" + port + "/health").then(r => r.json()).then(j => {
  console.log(JSON.stringify(j));
  process.exit(j.ok ? 0 : 1);
}).catch(e => { console.error("health check failed:", e.message); process.exit(1); });
