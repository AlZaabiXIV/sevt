(function () {
  "use strict";
  var THEMES = [
    { id: "default", name: "Amber", vars: { "--accent": "#f0a820", "--accent2": "#ffd97a", "--bg": "#07090c", "--bg2": "#0c1015", "--panel": "#10151b", "--panel2": "#151b22", "--border": "#1e252e", "--text": "#f2f4f7", "--muted": "#8a94a0" } },
    { id: "vintage", name: "Vintage", vars: { "--accent": "#c9a06a", "--accent2": "#e6cfa6", "--bg": "#0e0b08", "--bg2": "#15110b", "--panel": "#1a150e", "--panel2": "#221b12", "--border": "#332a1e", "--text": "#f3ece0", "--muted": "#a69582" } },
    { id: "golden", name: "Golden", vars: { "--accent": "#ffcf3f", "--accent2": "#ffe9a3", "--bg": "#0a0906", "--bg2": "#12100a", "--panel": "#181509", "--panel2": "#201b0e", "--border": "#31290f", "--text": "#fff8e6", "--muted": "#b3a576" } },
    { id: "tiffany", name: "Tiffany", vars: { "--accent": "#0abab5", "--accent2": "#7ff0ea", "--bg": "#04100f", "--bg2": "#071a19", "--panel": "#0a2221", "--panel2": "#0e2b29", "--border": "#14403d", "--text": "#e6fbf9", "--muted": "#7fb8b3" } },
    { id: "rose", name: "Rose", vars: { "--accent": "#ff5c8a", "--accent2": "#ffb3c7", "--bg": "#0f0709", "--bg2": "#170b10", "--panel": "#1e1016", "--panel2": "#28141c", "--border": "#3a1e29", "--text": "#ffeef2", "--muted": "#b98a99" } },
    { id: "ocean", name: "Ocean", vars: { "--accent": "#3aa0ff", "--accent2": "#9ccbff", "--bg": "#050a12", "--bg2": "#081020", "--panel": "#0b1730", "--panel2": "#0f1f3f", "--border": "#1a2f55", "--text": "#e6f1ff", "--muted": "#7f97bb" } },
    { id: "forest", name: "Forest", vars: { "--accent": "#3ecf7a", "--accent2": "#a3f0c4", "--bg": "#060f09", "--bg2": "#0a1810", "--panel": "#0d2016", "--panel2": "#11291d", "--border": "#1a3d2b", "--text": "#e8fff1", "--muted": "#84b39a" } },
    { id: "mono", name: "Mono", vars: { "--accent": "#cfd6df", "--accent2": "#ffffff", "--bg": "#070809", "--bg2": "#0e1013", "--panel": "#14171b", "--panel2": "#1b1f24", "--border": "#2a3037", "--text": "#f2f4f7", "--muted": "#8a94a0" } },
    { id: "ev", name: "EV", vars: { "--accent": "#2ee6d6", "--accent2": "#a8ff60", "--bg": "#04090c", "--bg2": "#07141a", "--panel": "#0a1a22", "--panel2": "#0e232c", "--border": "#163a44", "--text": "#e8feff", "--muted": "#7fb0b8" } },
    { id: "tesla", name: "Tesla", vars: { "--accent": "#ffffff", "--accent2": "#cfd6df", "--bg": "#000000", "--bg2": "#0a0a0a", "--panel": "#0f0f0f", "--panel2": "#171717", "--border": "#2a2a2a", "--text": "#ffffff", "--muted": "#8a8a8a" } }
  ];
  function apply(id) {
    var theme = THEMES.find(function (entry) { return entry.id === id; }) || THEMES[0];
    Object.entries(theme.vars).forEach(function (entry) {
      document.documentElement.style.setProperty(entry[0], entry[1]);
    });
  }
  function sync() {
    try { apply(localStorage.getItem("sevt.theme")); } catch (_) { apply("default"); }
  }
  window.SevtTheme = { list: THEMES, apply: apply, sync: sync };
  window.addEventListener("storage", function (event) {
    if (event.key === "sevt.theme") sync();
  });
  sync();
})();
