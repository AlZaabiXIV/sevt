/* SEVT — Sinistero Electric Vehicle Tools — main application logic */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var LS_SITES = "sevt.customSites";
  var LS_AI = "sevt.ai";
  var LS_YT = "sevt.youtubeId";

  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var state = { view: "home" };
  var manifest = [];
  var customSites = load(LS_SITES, []);
  var aiCfg = load(LS_AI, { provider: "", apiKey: "", model: "", baseUrl: "" });
  var lastPos = null;
  var watchId = null;
  var SUPABASE_URL = "https://hambdrilihbarknynxic.supabase.co";
  var SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE";
  var sb = null;
  var currentUser = null;
  var authMode = "signin";

  var PROVIDERS = {
    openai: { label: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
    anthropic: { label: "Anthropic", baseUrl: "https://api.anthropic.com/v1", model: "claude-sonnet-4-5" },
    deepseek: { label: "DeepSeek", baseUrl: "https://api.deepseek.com", model: "deepseek-chat" },
    gemini: { label: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-2.0-flash" },
    custom: { label: "Custom (OpenAI-compatible)", baseUrl: "", model: "" }
  };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("show"); }, 2600); }

  /* ---------- Clock ---------- */
  function tick() {
    var d = new Date();
    var h = d.getHours(), m = d.getMinutes();
    $("#clockTime").textContent = (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
    $("#clockDate").textContent = d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  }
  setInterval(tick, 1000); tick();

  /* ---------- Tabs / routing ---------- */
  function switchView(name) {
    if (name === "youtube") { openYoutubeNormal(); return; }
    state.view = name;
    if (name !== "car" && watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
    $$(".tab").forEach(function (t) { t.classList.toggle("active", t.getAttribute("data-view") === name); });
    $$(".view").forEach(function (v) { v.hidden = v.id !== "view-" + name; });
    renderView(name);
  }
  $$(".tab").forEach(function (t) { t.addEventListener("click", function () { switchView(t.getAttribute("data-view")); }); });
  var fsBtn = $("#fsBtn");
  if (fsBtn) fsBtn.addEventListener("mousedown", function () { goFullScreenYoutube(); });

  function renderView(name) {
    if (name === "home") renderHome();
    else if (name === "media") renderMedia();
    else if (name === "navigate") renderNavigate();
    else if (name === "car") renderCar();
    else if (name === "assistant") renderAssistant();
    else if (name === "settings") renderSettings();
  }

  /* ---------- Home / app grid ---------- */
  var YT_SVG = '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>';
  var SITE_SVG = '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18zM3 12h18"/>';

  function renderHome() {
    var c = $("#view-home");
    c.innerHTML = '<div class="head"><h1>Apps</h1><span class="sub">Tap to open · sorted A–Z</span></div><div class="grid" id="homeGrid"></div>';
    var g = $("#homeGrid");
    var items = manifest.map(function (a) { return { kind: "app", name: a.name, desc: a.desc, url: a.url, svg: a.svg }; });
    items.push({ kind: "youtube", name: "YouTube", desc: "Open YouTube", svg: YT_SVG });
    customSites.forEach(function (s, i) { items.push({ kind: "site", name: s.name, desc: s.url, url: s.url, svg: SITE_SVG, idx: i }); });
    items.sort(function (a, b) { return (a.name || "").toLowerCase().localeCompare((b.name || "").toLowerCase()); });

    items.forEach(function (it) {
      var tile = document.createElement("button");
      tile.className = "tile";
      tile.innerHTML = '<span class="ico"><svg viewBox="0 0 24 24">' + it.svg + '</svg></span>' +
        '<span class="t-name">' + esc(it.name) + '</span><span class="t-desc">' + esc(it.desc) + '</span>';
      tile.addEventListener("click", function () { openItem(it); });
      g.appendChild(tile);
    });

    var add = document.createElement("button");
    add.className = "tile add";
    add.innerHTML = '<span class="plus">+</span><span class="t-name">Add site</span><span class="t-desc">Your favorite link</span>';
    add.addEventListener("click", openAddSite);
    g.appendChild(add);
  }

  function openItem(it) {
    if (it.kind === "youtube") { openYoutubeNormal(); return; }
    if (it.kind === "site") { openExternal(it.url); return; }
    location.href = it.url;
  }
  function openExternal(url) {
    var w = window.open(url, "_blank", "noopener");
    if (!w) location.href = url;
  }
  function openApp(id) {
    var map = { plexer: "apps/plexer.html", dashboard: "apps/dashboard.html", weather: "apps/weather.html" };
    if (map[id]) location.href = map[id];
    else toast("App not found: " + id);
  }

  function openAddSite() {
    var name = prompt("Site name:");
    if (name === null || !name.trim()) return;
    var url = prompt("Site URL (https://…):");
    if (!url || !url.trim()) return;
    url = url.trim();
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    addSite(name.trim(), url);
  }

  /* ---------- Fullscreen ---------- */
  function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function enterFullscreen() {
    var el = document.documentElement;
    if (el.requestFullscreen) return el.requestFullscreen();
    if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
    return Promise.reject(new Error("unsupported"));
  }
  function exitFullscreen() {
    if (document.exitFullscreen) return document.exitFullscreen();
    if (document.webkitExitFullscreen) return document.webkitExitFullscreen();
    return Promise.resolve();
  }
  function toggleFullscreen() {
    if (isFull()) exitFullscreen().catch(function () {});
    else enterFullscreen().catch(function () { toast("Full screen not available"); });
  }
  function openYoutubeNormal(url) {
    window.location.href = url || "https://www.youtube.com";
  }

  /* ---------- YouTube (redirect + fullscreen) ---------- */
  function goFullScreenYoutube() {
    // A Better Theater / Fullscreen Tesla mechanism: send the current page
    // through YouTube's outbound-link confirmation to trigger the Theater view.
    window.location.href = "https://www.youtube.com/redirect?q=" + encodeURIComponent(window.location.href);
  }
  function renderYouTube() {
    // Unused: the YouTube tab/tile redirects directly via openYoutubeNormal().
  }

  /* ---------- Media ---------- */
  function renderMedia() {
    var c = $("#view-media");
    c.innerHTML =
      '<div class="head"><h1>Media</h1><span class="sub">Stream your home library</span></div>' +
      '<div class="panel" style="text-align:center;padding:40px 24px">' +
      '<div style="font-family:Space Grotesk,sans-serif;font-size:1.5rem;font-weight:700">Plexer</div>' +
      '<div class="sub" style="margin:8px 0 22px">Your movies & TV shows, streamed from home.</div>' +
      '<button class="btn primary" id="openPlexer">Open Plexer</button>' +
      '</div>';
    $("#openPlexer").addEventListener("click", function () { location.href = "apps/plexer.html"; });
  }

  /* ---------- Navigate ---------- */
  function navLinkFor(addr) { return location.origin + location.pathname + "#nav=" + encodeURIComponent(addr); }
  function renderNavigate() {
    var c = $("#view-navigate");
    c.innerHTML =
      '<div class="head"><h1>Navigate</h1><span class="sub">Send a destination to the car</span></div>' +
      '<div class="panel">' +
      '<div class="field"><label>Destination</label><input class="input" id="navDest" placeholder="e.g. Burj Khalifa, Dubai"></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" id="navGo">Open in Google Maps</button><button class="btn" id="navLink">Copy link + QR</button></div>' +
      '<div id="navQr" style="margin-top:18px"></div>' +
      '</div>';
    $("#navGo").addEventListener("click", function () { startNav($("#navDest").value); });
    $("#navLink").addEventListener("click", function () { copyNavLink($("#navDest").value); });
    if (location.hash.indexOf("#nav=") === 0) {
      try { $("#navDest").value = decodeURIComponent(location.hash.slice(5)); } catch (e) {}
    }
  }
  function startNav(addr) {
    if (!addr || !addr.trim()) { toast("Enter a destination"); return; }
    openExternal("https://www.google.com/maps/dir//" + encodeURIComponent(addr.trim()));
  }
  function copyNavLink(addr) {
    if (!addr || !addr.trim()) { toast("Enter a destination"); return; }
    var url = navLinkFor(addr.trim());
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast("Link copied"); }, function () { prompt("Copy this link:", url); });
    } else { prompt("Copy this link:", url); }
    $("#navQr").innerHTML =
      '<img class="qr" src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(url) + '" alt="QR code">' +
      '<div style="margin-top:10px;color:var(--muted);font-size:.85rem">Scan from your phone to open on the car.</div>';
  }
  function setDestination(addr) {
    switchView("navigate");
    setTimeout(function () { var i = $("#navDest"); if (i) i.value = addr; }, 30);
  }

  /* ---------- Car (GPS dashboard) ---------- */
  var COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  function renderCar() {
    var c = $("#view-car");
    c.innerHTML =
      '<div class="head"><h1>Car</h1><span class="gps-pill" id="carGps">Searching</span></div>' +
      '<div class="panel"><div class="dash">' +
      '<div class="speed"><span id="carSpeed">--</span><span class="u">km/h</span></div>' +
      '<div class="h" id="carHeading">Heading —</div>' +
      '<div class="row">' +
      '<div class="stat"><div class="k">Latitude</div><div class="v" id="carLat">—</div></div>' +
      '<div class="stat"><div class="k">Longitude</div><div class="v" id="carLon">—</div></div>' +
      '<div class="stat"><div class="k">Altitude</div><div class="v" id="carAlt">—</div></div>' +
      '<div class="stat"><div class="k">Accuracy</div><div class="v" id="carAcc">—</div></div>' +
      '</div></div></div>';
    if (!navigator.geolocation) { setGps("err", "Unavailable"); return; }
    watchId = navigator.geolocation.watchPosition(onCarPos, function () { setGps("", "No fix"); }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  }
  function setGps(cls, text) { var p = $("#carGps"); if (!p) return; p.className = "gps-pill" + (cls ? " " + cls : ""); p.textContent = text; }
  function onCarPos(pos) {
    lastPos = pos;
    setGps("ok", "GPS locked");
    var c = pos.coords;
    var speed = 0;
    if (typeof c.speed === "number" && !isNaN(c.speed)) speed = c.speed * 3.6;
    $("#carSpeed").textContent = Math.max(0, Math.round(speed));
    if (typeof c.heading === "number" && !isNaN(c.heading) && c.heading >= 0) {
      var idx = Math.round(c.heading / 22.5) % 16;
      $("#carHeading").textContent = "Heading " + COMPASS[idx] + " " + Math.round(c.heading) + "°";
    } else $("#carHeading").textContent = "Heading —";
    $("#carLat").textContent = c.latitude.toFixed(5);
    $("#carLon").textContent = c.longitude.toFixed(5);
    $("#carAlt").textContent = (typeof c.altitude === "number" && !isNaN(c.altitude)) ? c.altitude.toFixed(0) + " m" : "—";
    $("#carAcc").textContent = (typeof c.accuracy === "number") ? "±" + Math.round(c.accuracy) + " m" : "—";
  }

  /* ---------- Assistant (AI) ---------- */
  function renderAssistant() {
    var c = $("#view-assistant");
    c.innerHTML =
      '<div class="head"><h1>Assistant</h1><span class="sub">Voice or text · controls the dashboard</span></div>' +
      '<div class="panel" style="flex:1;display:flex;flex-direction:column;min-height:440px">' +
      '<div class="chat"><div class="chat-log" id="chatLog"></div>' +
      '<div class="chat-input">' +
      '<input class="input" id="chatInput" placeholder="Ask SEVT… e.g. open YouTube">' +
      '<button class="mic" id="micBtn" aria-label="Voice"><svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg></button>' +
      '<button class="btn primary" id="chatSend">Send</button>' +
      '</div></div></div>';
    var log = $("#chatLog");
    log.innerHTML = "";
    addMsg("bot", "Hi, I'm SEVT. I can open apps, play videos, navigate, and check your location. Try \u201copen YouTube\u201d or \u201cnavigate to the mall\u201d.");
    $("#chatSend").addEventListener("click", sendChat);
    $("#chatInput").addEventListener("keydown", function (e) { if (e.key === "Enter") sendChat(); });
    $("#micBtn").addEventListener("click", toggleVoice);
  }
  function addMsg(role, text) {
    var log = $("#chatLog");
    if (!log) return;
    var m = document.createElement("div");
    m.className = "msg " + role;
    m.textContent = text;
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
    return m;
  }
  function sendChat() {
    var input = $("#chatInput");
    var t = input.value.trim();
    if (!t) return;
    input.value = "";
    addMsg("user", t);
    var bot = addMsg("bot", "…");
    respond(t, bot);
  }

  /* ---- command fallback (no API key) ---- */
  function commandParser(t) {
    var s = t.toLowerCase();
    if (/open youtube|youtube/.test(s)) { openYoutubeNormal(); return "Opening YouTube."; }
    if (/open media|plexer|movies/.test(s)) { switchView("media"); return "Opening Media."; }
    if (/open home|go home/.test(s)) { switchView("home"); return "Going home."; }
    if (/open car|car/.test(s)) { switchView("car"); return "Opening the Car dashboard."; }
    if (/settings/.test(s)) { switchView("settings"); return "Opening Settings."; }
    if (/navigate to (.+)|go to (.+)/.test(s)) {
      var m = s.match(/(?:navigate to|go to) (.+)/);
      setDestination(m[1]);
      return "Setting destination to " + m[1] + ".";
    }
    if (/play (.+)/.test(s)) {
      var p = s.match(/play (.+)/);
      openYoutubeNormal("https://www.youtube.com/results?search_query=" + encodeURIComponent(p[1]));
      return "Searching YouTube for " + p[1] + ".";
    }
    if (/weather/.test(s)) { location.href = "apps/weather.html"; return "Opening Weather."; }
    if (/location|where am i/.test(s)) { return getLocationText(); }
    if (/help/.test(s)) return "I can open apps, play YouTube, set a destination, and check your location. Say \u201copen YouTube\u201d or \u201cnavigate to Burj Khalifa\u201d.";
    return "I'm in simple mode (no AI key set yet). Add your AI key in Settings for full conversation. Meanwhile try \u201copen YouTube\u201d or \u201cnavigate to…\u201d";
  }
  function getLocationText() {
    if (!lastPos) return "I don't have a GPS fix yet. Open the Car tab first.";
    var c = lastPos.coords;
    return "You're at " + c.latitude.toFixed(5) + ", " + c.longitude.toFixed(5) + " (speed " + Math.round(c.speed * 3.6) + " km/h).";
  }

  /* ---- AI tool definitions ---- */
  var TOOLS = [
    { name: "navigate_to_tab", description: "Switch to a dashboard tab.", params: { type: "object", properties: { tab: { type: "string", enum: ["home", "youtube", "media", "navigate", "car", "assistant", "settings"] } }, required: ["tab"] } },
    { name: "open_app", description: "Open an app.", params: { type: "object", properties: { app: { type: "string", enum: ["plexer", "dashboard", "weather"] } }, required: ["app"] } },
    { name: "play_youtube", description: "Play a YouTube video or run a YouTube search.", params: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
    { name: "set_destination", description: "Set a navigation destination.", params: { type: "object", properties: { address: { type: "string" } }, required: ["address"] } },
    { name: "get_location", description: "Get the car's current GPS position.", params: { type: "object", properties: {} } }
  ];
  function runTool(name, args) {
    if (name === "navigate_to_tab") { switchView(args.tab); return "Switched to " + args.tab + "."; }
    if (name === "open_app") { openApp(args.app); return "Opened " + args.app + "."; }
    if (name === "play_youtube") { openYoutubeNormal("https://www.youtube.com/results?search_query=" + encodeURIComponent(args.query)); return "Searching YouTube for " + args.query + "."; }
    if (name === "set_destination") { setDestination(args.address); return "Destination set to " + args.address + "."; }
    if (name === "get_location") { return getLocationText(); }
    return "Unknown tool";
  }

  function respond(userText, botEl) {
    if (!aiCfg.provider || !aiCfg.apiKey) {
      botEl.textContent = commandParser(userText);
      return;
    }
    var sys = "You are SEVT, the in-car voice assistant for a Tesla dashboard. Use tools to control the car. Keep replies short and friendly.";
    var messages = [{ role: "system", content: sys }, { role: "user", content: userText }];
    dispatch(messages).then(function (res) {
      var text = res.text, calls = res.calls;
      var guard = 0;
      function next() {
        if (!calls || !calls.length || guard >= 5) { botEl.textContent = text || "Done."; return; }
        var results = calls.map(function (c) { return runTool(c.name, c.args || {}); });
        messages.push({ role: "assistant", content: text || null, tool_calls: calls });
        calls.forEach(function (c, i) { messages.push({ role: "tool", tool_call_id: c.id, content: results[i] }); });
        guard++;
        return dispatch(messages).then(function (r2) { text = r2.text; calls = r2.calls; return next(); });
      }
      next().catch(function (e) { botEl.textContent = "Error: " + e.message; });
    }).catch(function (e) { botEl.textContent = "Sorry, I couldn't reach the AI (" + e.message + "). Check your key in Settings."; });
  }

  function dispatch(messages) {
    var p = aiCfg.provider;
    if (p === "anthropic") return anthropicChat(messages);
    if (p === "gemini") return geminiChat(messages);
    return openaiChat(messages); // openai / deepseek / custom
  }

  function openaiTool(t) { return { type: "function", function: { name: t.name, description: t.description, parameters: t.params } }; }
  function openaiChat(messages) {
    var base = (aiCfg.baseUrl || PROVIDERS[aiCfg.provider] ? PROVIDERS[aiCfg.provider].baseUrl : "").replace(/\/$/, "");
    var url = base + "/chat/completions";
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + aiCfg.apiKey },
      body: JSON.stringify({ model: aiCfg.model, messages: messages, tools: TOOLS.map(openaiTool), tool_choice: "auto" })
    }).then(function (r) { if (!r.ok) return r.text().then(function (t) { throw new Error("HTTP " + r.status + " " + t.slice(0, 120)); }); return r.json(); })
      .then(function (d) {
        var m = d.choices[0].message;
        var calls = (m.tool_calls || []).map(function (tc) { var a; try { a = JSON.parse(tc.function.arguments || "{}"); } catch (e) { a = {}; } return { id: tc.id, name: tc.function.name, args: a }; });
        return { text: m.content, calls: calls };
      });
  }

  function anthropicChat(messages) {
    var system = "";
    var rest = messages.filter(function (m) { if (m.role === "system") { system = m.content; return false; } return true; });
    var body = {
      model: aiCfg.model,
      max_tokens: 600,
      system: system,
      messages: rest.map(function (m) {
        if (m.role === "assistant") {
          var out = { role: "assistant", content: m.content || "" };
          if (m.tool_calls) out.content = [{ type: "tool_use", id: m.tool_calls[0].id, name: m.tool_calls[0].name, input: m.tool_calls[0].args || {} }];
          return out;
        }
        if (m.role === "tool") return { role: "user", content: [{ type: "tool_result", tool_use_id: m.tool_call_id, content: m.content }] };
        return { role: m.role, content: m.content };
      }),
      tools: TOOLS.map(function (t) { return { name: t.name, description: t.description, input_schema: t.params }; })
    };
    return fetch(PROVIDERS.anthropic.baseUrl + "/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": aiCfg.apiKey, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
      body: JSON.stringify(body)
    }).then(function (r) { if (!r.ok) return r.text().then(function (t) { throw new Error("HTTP " + r.status + " " + t.slice(0, 120)); }); return r.json(); })
      .then(function (d) {
        var text = "", calls = [];
        (d.content || []).forEach(function (b) { if (b.type === "text") text += b.text; if (b.type === "tool_use") calls.push({ id: b.id, name: b.name, args: b.input || {} }); });
        return { text: text, calls: calls };
      });
  }

  function geminiChat(messages) {
    var sys = "";
    var history = [];
    messages.forEach(function (m) {
      if (m.role === "system") { sys = m.content; return; }
      if (m.role === "user") history.push({ role: "user", parts: [{ text: m.content }] });
      else if (m.role === "assistant") {
        var parts = m.content ? [{ text: m.content }] : [];
        if (m.tool_calls) m.tool_calls.forEach(function (c) { parts.push({ functionCall: { name: c.name, args: c.args || {} } }); });
        history.push({ role: "model", parts: parts });
      } else if (m.role === "tool") {
        history.push({ role: "function", parts: [{ functionResponse: { name: "tool", response: { result: m.content } } }] });
      }
    });
    var url = PROVIDERS.gemini.baseUrl + "/models/" + aiCfg.model + ":generateContent?key=" + encodeURIComponent(aiCfg.apiKey);
    var decls = TOOLS.map(function (t) { return { name: t.name, description: t.description, parameters: t.params }; });
    var body = { systemInstruction: { parts: [{ text: sys }] }, contents: history, tools: [{ functionDeclarations: decls }] };
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) return r.text().then(function (t) { throw new Error("HTTP " + r.status + " " + t.slice(0, 120)); }); return r.json(); })
      .then(function (d) {
        var text = "", calls = [];
        var cand = d.candidates && d.candidates[0];
        (cand && cand.content && cand.content.parts || []).forEach(function (p) {
          if (p.text) text += p.text;
          if (p.functionCall) calls.push({ id: "gc" + Math.random().toString(36).slice(2), name: p.functionCall.name, args: p.functionCall.args || {} });
        });
        return { text: text, calls: calls };
      });
  }

  /* ---- Voice ---- */
  var rec = null;
  function toggleVoice() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast("Voice not supported in this browser"); return; }
    if (rec) { rec.stop(); return; }
    rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    $("#micBtn").classList.add("listening");
    rec.onresult = function (e) { var t = e.results[0][0].transcript; $("#chatInput").value = t; sendChat(); };
    rec.onerror = function () { toast("Voice error"); };
    rec.onend = function () { $("#micBtn").classList.remove("listening"); rec = null; };
    rec.start();
  }

  /* ---------- Settings ---------- */
  function renderSettings() {
    var c = $("#view-settings");
    var p = aiCfg.provider || "openai";
    var opts = Object.keys(PROVIDERS).map(function (k) { return '<option value="' + k + '"' + (k === p ? " selected" : "") + '>' + PROVIDERS[k].label + '</option>'; }).join("");
    c.innerHTML =
      '<div class="head"><h1>Settings</h1><span class="sub">AI assistant · custom sites</span></div>' +
      '<div style="display:grid;gap:18px">' +
      '<div class="panel"><h2 style="font-size:1.1rem;margin-bottom:14px">AI Assistant</h2>' +
      '<div class="field"><label>Provider</label><select class="input" id="aiProvider">' + opts + '</select></div>' +
      '<div class="field"><label>Model</label><input class="input" id="aiModel" placeholder="e.g. gpt-4o-mini" value="' + esc(aiCfg.model || "") + '"></div>' +
      '<div class="field"><label>API key</label><input class="input" id="aiKey" type="password" placeholder="Your key (stays in this browser)" value="' + esc(aiCfg.apiKey || "") + '"></div>' +
      '<div class="field"><label>Base URL (optional)</label><input class="input" id="aiBase" placeholder="Auto per provider" value="' + esc(aiCfg.baseUrl || "") + '"></div>' +
      '<div style="display:flex;gap:10px"><button class="btn primary" id="aiSave">Save</button><button class="btn" id="aiClear">Clear</button></div>' +
      '<div style="margin-top:12px;color:var(--muted);font-size:.82rem">Your key never leaves this browser — it is sent directly to your chosen AI provider.</div></div>' +

      '<div class="panel"><h2 style="font-size:1.1rem;margin-bottom:14px">Custom sites</h2><div class="list" id="siteList"></div>' +
      '<button class="btn" id="addSite" style="margin-top:10px">+ Add site</button></div>' +
      '</div>';

    $("#aiProvider").addEventListener("change", function () {
      var k = $("#aiProvider").value;
      if (!aiCfg.model) $("#aiModel").placeholder = PROVIDERS[k].model;
    });
    $("#aiSave").addEventListener("click", function () {
      aiCfg.provider = $("#aiProvider").value;
      aiCfg.model = $("#aiModel").value.trim() || PROVIDERS[aiCfg.provider].model;
      aiCfg.apiKey = $("#aiKey").value.trim();
      aiCfg.baseUrl = $("#aiBase").value.trim();
      save(LS_AI, aiCfg);
      toast("AI settings saved");
    });
    $("#aiClear").addEventListener("click", function () {
      aiCfg = { provider: "", apiKey: "", model: "", baseUrl: "" };
      save(LS_AI, aiCfg);
      renderSettings();
      toast("AI settings cleared");
    });
    $("#addSite").addEventListener("click", openAddSite);
    renderSiteList();
  }
  function renderSiteList() {
    var list = $("#siteList");
    if (!list) return;
    if (!customSites.length) { list.innerHTML = '<div style="color:var(--muted)">No custom sites yet.</div>'; return; }
    list.innerHTML = "";
    customSites.forEach(function (s, i) {
      var li = document.createElement("div");
      li.className = "li";
      li.innerHTML = '<div class="grow"><div class="name">' + esc(s.name) + '</div><div class="url">' + esc(s.url) + '</div></div><button class="x" data-i="' + i + '" aria-label="Remove">×</button>';
      li.querySelector(".x").addEventListener("click", function () {
        removeSite(i);
      });
      list.appendChild(li);
    });
  }

  /* ---------- Account / Supabase ---------- */
  function initSupabase() {
    if (window.supabase && window.supabase.createClient) {
      try { sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON, { persistSession: true, autoRefreshToken: true }); } catch (e) { sb = null; }
    }
    wireAuthUI();
    if (sb) {
      sb.auth.onAuthStateChange(function (event, session) {
        currentUser = session && session.user ? session.user : null;
        updateAcctBtn();
        loadSites().then(function () {
          if (state.view === "home") renderHome();
          if (state.view === "settings") renderSettings();
        });
      });
      return sb.auth.getSession().then(function (r) {
        currentUser = r.data && r.data.session && r.data.session.user ? r.data.session.user : null;
        updateAcctBtn();
        return loadSites();
      }).catch(function () { currentUser = null; updateAcctBtn(); return loadSites(); });
    }
    updateAcctBtn();
    return loadSites();
  }
  function updateAcctBtn() {
    var b = $("#acctBtn");
    if (!b) return;
    b.textContent = currentUser ? (currentUser.email ? currentUser.email.split("@")[0] : "Account") : "Sign in";
  }
  function loadSites() {
    if (sb && currentUser) {
      return sb.from("custom_sites").select("id,name,url").order("name").then(function (r) {
        if (r.error) { customSites = load(LS_SITES, []); return; }
        customSites = (r.data || []).map(function (s) { return { id: s.id, name: s.name, url: s.url }; });
        save(LS_SITES, customSites);
      }).catch(function () { customSites = load(LS_SITES, []); });
    }
    customSites = load(LS_SITES, []);
    return Promise.resolve();
  }
  function addSite(name, url) {
    var entry = { name: name, url: url };
    customSites.push(entry);
    if (sb && currentUser) {
      sb.from("custom_sites").insert({ name: name, url: url }).then(function (r) {
        if (r.error) { toast("Saved locally only: " + r.error.message); }
        else { if (r.data && r.data[0]) entry.id = r.data[0].id; toast("Site added"); }
      }).catch(function () { toast("Saved locally only"); });
    } else { toast("Site added"); }
    save(LS_SITES, customSites);
    renderHome();
  }
  function removeSite(idx) {
    var entry = customSites[idx];
    if (!entry) return;
    customSites.splice(idx, 1);
    if (sb && currentUser && entry.id) {
      sb.from("custom_sites").delete().eq("id", entry.id).then(function (r) {});
    }
    save(LS_SITES, customSites);
    renderSiteList();
    if (state.view === "home") renderHome();
    toast("Site removed");
  }
  function wireAuthUI() {
    var acctBtn = $("#acctBtn");
    if (acctBtn) acctBtn.addEventListener("click", openAuth);
    var c1 = $("#authCancel"); if (c1) c1.addEventListener("click", closeAuth);
    var c2 = $("#authCancel2"); if (c2) c2.addEventListener("click", closeAuth);
    var go = $("#authGo"); if (go) go.addEventListener("click", doAuth);
    var tg = $("#authToggle"); if (tg) tg.addEventListener("click", function () { authMode = authMode === "signin" ? "signup" : "signin"; openAuth(); });
    var out = $("#authSignOut"); if (out) out.addEventListener("click", function () { if (sb) sb.auth.signOut(); closeAuth(); toast("Signed out"); });
    var modal = $("#authModal"); if (modal) modal.addEventListener("click", function (e) { if (e.target === this) closeAuth(); });
    var pass = $("#authPass"); if (pass) pass.addEventListener("keydown", function (e) { if (e.key === "Enter") doAuth(); });
  }
  function openAuth() {
    var err = $("#authErr"); if (err) err.textContent = "";
    var t = $("#authTitle"), form = $("#authForm"), acct = $("#authAccount"), actions = $("#authActions"), acctActions = $("#authAccountActions"), go = $("#authGo"), tg = $("#authToggle");
    if (currentUser) {
      t.textContent = "Account";
      form.hidden = true; acct.hidden = false; actions.hidden = true; acctActions.hidden = false;
      $("#authEmailDisplay").textContent = currentUser.email || "";
    } else {
      t.textContent = authMode === "signin" ? "Sign in" : "Create account";
      form.hidden = false; acct.hidden = true; actions.hidden = false; acctActions.hidden = true;
      go.textContent = authMode === "signin" ? "Sign in" : "Sign up";
      tg.textContent = authMode === "signin" ? "Create account" : "Sign in";
    }
    $("#authModal").hidden = false;
  }
  function closeAuth() { $("#authModal").hidden = true; }
  function setAuthError(msg) { var e = $("#authErr"); if (e) e.textContent = msg; }
  function doAuth() {
    var email = $("#authEmail").value.trim();
    var pass = $("#authPass").value;
    if (!email || !pass) { setAuthError("Enter email and password."); return; }
    if (!sb) { setAuthError("Accounts unavailable (client not loaded)."); return; }
    var p = authMode === "signin" ? sb.auth.signInWithPassword({ email: email, password: pass }) : sb.auth.signUp({ email: email, password: pass });
    p.then(function (r) {
      if (r.error) { setAuthError(r.error.message); return; }
      if (authMode === "signup" && r.data && r.data.user && !r.data.session) {
        setAuthError("Check your email to confirm, then sign in."); return;
      }
      closeAuth();
      toast(authMode === "signin" ? "Signed in" : "Account created");
    }).catch(function (e) { setAuthError(e.message); });
  }

  /* ---------- Boot ---------- */
  function boot() {
    var siteP = initSupabase();
    var manifestP = fetch("apps.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (d) { manifest = Array.isArray(d) ? d : (d.apps || []); })
      .catch(function () { manifest = []; });
    Promise.all([siteP, manifestP]).then(function () {
      if (location.hash.indexOf("#nav=") === 0) switchView("navigate");
      else switchView("home");
    });
  }
  boot();
})();
