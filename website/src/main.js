const DEFAULT_APPS = [
  {
    id: "dashboard",
    name: "Drive Dashboard",
    desc: "Live GPS speed, heading and position",
    url: "apps/dashboard.html",
    svg: "<circle cx='12' cy='13' r='8'/><path d='M12 13l4-4'/>"
  },
  {
    id: "weather",
    name: "Weather",
    desc: "Local forecast from your GPS position",
    url: "apps/weather.html",
    svg: "<circle cx='12' cy='12' r='4'/><path d='M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1'/>"
  }
];

const grid = document.getElementById("appGrid");
const errorBox = document.getElementById("errorBox");
const netStatus = document.getElementById("netStatus");

function renderTiles(apps) {
  grid.innerHTML = "";
  for (const app of apps) {
    const a = document.createElement("a");
    a.className = "tile";
    a.href = app.url;
    a.innerHTML =
      '<span class="icon"><svg viewBox="0 0 24 24" aria-hidden="true">' + app.svg + "</svg></span>" +
      '<span class="name">' + app.name + "</span>" +
      '<span class="desc">' + app.desc + "</span>" +
      '<span class="open">Open</span>';
    grid.appendChild(a);
  }
}

function setLive(ok) {
  netStatus.textContent = ok ? "Online" : "Offline";
  netStatus.className = "status " + (ok ? "live" : "err");
}

async function load() {
  setLive(navigator.onLine);
  try {
    const res = await fetch("apps.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const apps = Array.isArray(data) ? data : data.apps;
    if (!apps || !apps.length) throw new Error("empty manifest");
    renderTiles(apps);
    setLive(true);
  } catch (err) {
    console.error("[launcher] apps.json failed, using built-in list:", err);
    renderTiles(DEFAULT_APPS);
  }
  grid.hidden = false;
}

window.addEventListener("online", () => setLive(true));
window.addEventListener("offline", () => setLive(false));

document.getElementById("retryBtn").addEventListener("click", () => {
  errorBox.hidden = true;
  load();
});

load();
