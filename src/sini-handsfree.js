/* SINI hands-free engine — shared by SEVT and PLEXLA (v2).
 *
 * Standby detection uses the browser's on-device speech recognition only
 * (SpeechRecognition.available/install + processLocally). When the language
 * model is downloadable the engine offers installation instead of calling the
 * browser unsupported. When local recognition is genuinely unavailable it
 * refuses to enable and Tap to Talk remains the fallback; it never substitutes
 * continuous cloud recognition for standby.
 *
 * Also owns assistant personalization (name, aliases, greeting prefix) so SEVT
 * and PLEXLA share one wake-phrase matcher and one identity source. */
(function (global) {
  "use strict";
  var SR = global.SpeechRecognition || global.webkitSpeechRecognition;
  var KEY = "sevt.siniHands", PKEY = "sevt.siniPersona";
  var AC = global.SEVT_ASSISTANT || {};
  function acDefaultName() { return AC.defaultName ? AC.defaultName() : "Assistant"; }
  function acSchema() { return AC.SCHEMA_VERSION || 2; }
  function acLegacyName() { return AC.LEGACY_DEFAULT_NAME || "Sini"; }
  var LANGS = ["en-US"];
  var DEFAULTS = { enabled: false, userEnabled: false, source: "auto", continuous: true, timeout: 15, engine: "auto", centralUrl: "" };
  var VALID = [5, 10, 15, 20, 25, 30, 60, 120];
  var state = "OFF", convActive = false, prefs = loadPrefs(), persona = loadPersona();
  var rec = null, running = false, stopping = false, fatal = false, busy = false, desired = false;
  var owner = null, deadline = 0, timer = null, lastWake = 0, lastFinal = "", lastFinalAt = 0;
  var opts = {}, cap = { api: false, available: false, install: false, supported: false, model: "", reason: "Not initialized", policy: "" };
  var testUntil = 0, testActive = false, restarts = [], backoffTimer = null, submitToken = 0, gen = 0;
  var lastError = "", lastDetail = "", installBusy = false, diag = {};
  var activeEngine = "", central = { ws: null, stream: null, ctx: null, node: null, retries: 0, timer: null };
  var embedded = { model: null, rec: null, blob: "", version: "" };
  function assetBase() { return location.pathname.indexOf("/apps/") !== -1 ? "../" : ""; }
  var EMBEDDED_SCRIPT = assetBase() + "vendor/vosk/vosk.js";
  var EMBEDDED_MANIFEST = assetBase() + "speech-models/manifest.json";

  var LABELS = {
    OFF: "Wake word off",
    CHECKING: "Checking device capabilities…",
    MODEL_REQUIRED: "Speech model required",
    DOWNLOADING: "Downloading local speech model…",
    INSTALLING: "Installing local speech model…",
    VERIFYING: "Verifying installation…",
    REQUESTING_PERMISSION: "Microphone permission…",
    INITIALIZING: "Starting wake detection…",
    WAKE_STANDBY: "Ready for wake phrase",
    ACTIVATING: "Activating…",
    LISTENING: "Listening…",
    PROCESSING: "Processing…",
    EXECUTING: "Executing…",
    FOLLOW_UP: "Listening for follow-up…",
    RETURNING: "Returning to standby…",
    MOBILE_BRIDGE: "Mobile Voice Bridge",
    TEST_READY: "Test: say the wake phrase",
    TEST_OK: "Wake phrase recognized",
    SUSPENDED: "Paused",
    UNSUPPORTED: "Wake word unavailable",
    FAILED: "Wake word failed"
  };

  /* ---------------- personalization ---------------- */
  function sanitizeName(v) {
    return AC.sanitizeName ? AC.sanitizeName(v) : String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 32);
  }
  function sanitizeAliases(v) {
    var arr = Array.isArray(v) ? v : String(v || "").split(",");
    var out = [], seen = {};
    arr.forEach(function (a) {
      var s = sanitizeName(a);
      if (!s) return;
      var k = s.toLowerCase();
      if (seen[k]) return;
      seen[k] = 1; out.push(s);
    });
    return out.slice(0, 8);
  }
  function personaRecord(name, aliases, prefix, isCustomName) {
    return {
      name: name, aliases: aliases, prefix: prefix,
      isCustomName: !!isCustomName, schemaVersion: acSchema()
    };
  }
  function persistPersona(p) {
    try { localStorage.setItem(PKEY, JSON.stringify(personaRecord(p.name, p.aliases, p.prefix, p.isCustomName))); } catch (e) {}
  }
  function loadPersona() {
    var raw = null, stored = false;
    try {
      raw = JSON.parse(localStorage.getItem(PKEY) || "null");
      stored = !!(raw && typeof raw === "object");
    } catch (e) { raw = null; }
    raw = raw || {};
    var name = sanitizeName(raw.name);
    var aliases = sanitizeAliases(raw.aliases);
    var prefix = ["hey", "hi", "hello", "any"].indexOf(String(raw.prefix).toLowerCase()) !== -1 ? String(raw.prefix).toLowerCase() : "hey";
    var schema = Number(raw.schemaVersion || 0);
    if (!stored || !name) return personaRecord(acDefaultName(), aliases, prefix, false);
    if (raw.isCustomName === true) return personaRecord(name, aliases, prefix, true);
    if (schema >= acSchema() && raw.isCustomName === false) {
      // A record explicitly written as a system default. A legacy default name
      // stored this way is identifiable and is migrated to the current default.
      var migrated = (name === acLegacyName()) ? acDefaultName() : name;
      var out = personaRecord(migrated, aliases, prefix, false);
      if (migrated !== name) persistPersona(out);
      return out;
    }
    if (name === acLegacyName()) {
      // Legacy storage cannot prove whether "Sini" was a system default or an
      // intentional choice. Preserve the saved value and record it as custom so
      // future migrations never silently overwrite it.
      var preserved = personaRecord(name, aliases, prefix, true);
      persistPersona(preserved);
      return preserved;
    }
    var custom = personaRecord(name, aliases, prefix, true);
    persistPersona(custom);
    return custom;
  }
  function savePersona() { try { localStorage.setItem(PKEY, JSON.stringify(personaRecord(persona.name, persona.aliases, persona.prefix, persona.isCustomName))); } catch (e) {} }
  function prefixList() { return persona.prefix === "any" ? ["hey", "hi", "hello"] : [persona.prefix]; }
  function wakeNames() { return [persona.name].concat(persona.aliases); }
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function wakePhrases() {
    var out = [];
    prefixList().forEach(function (p) {
      wakeNames().forEach(function (n) {
        out.push(p.charAt(0).toUpperCase() + p.slice(1) + ", " + n + "!");
      });
    });
    return out;
  }
  var PHONETIC = {
    "may": ["may", "mai", "mae", "mei", "mey"],
    "sini": ["sini", "siney", "cini", "cinny", "seeny", "see nee", "see knee", "sinee", "city", "sitting", "sitty"],
    "sin": ["sin", "sign", "seen", "sen", "sinn", "sing"]
  };
  function lev(a, b) {
    var m = a.length, n = b.length, prev = [], cur = [], i, j;
    if (!m) return n; if (!n) return m;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      prev = cur.slice();
    }
    return prev[n];
  }
  function nameHit(rest, nmRaw) {
    var nm = String(nmRaw).toLowerCase().replace(/[^a-z0-9؀-ۿ ]+/g, " ").replace(/\s+/g, " ").trim();
    if (!nm) return 0;
    if (rest === nm || rest.indexOf(nm + " ") === 0) return nm.length;
    if (nm.indexOf(" ") !== -1) return 0;
    var first = rest.split(" ")[0];
    if ((PHONETIC[nm] || []).indexOf(first) !== -1) return first.length;
    if (nm.length >= 5 && first.length >= 4 && Math.abs(first.length - nm.length) <= 2 && lev(first, nm) <= 2) return first.length;
    return 0;
  }
  function wakeMatch(text) {
    var t = String(text || "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff ]+/g, " ").replace(/\s+/g, " ").trim();
    if (!t) return null;
    var prefixes = prefixList();
    for (var i = 0; i < prefixes.length; i++) {
      if (t.indexOf(prefixes[i] + " ") !== 0) continue;
      var rest = t.slice(prefixes[i].length + 1);
      var names = wakeNames().slice().sort(function (a, b) { return b.length - a.length; });
      for (var j = 0; j < names.length; j++) {
        var used = nameHit(rest, names[j]);
        if (used) {
          return { rest: rest.slice(used).trim(), name: names[j] };
        }
      }
    }
    return null;
  }

  /* ---------------- prefs/state ---------------- */
  function loadPrefs() {
    try {
      var j = JSON.parse(localStorage.getItem(KEY) || "null") || {};
      return {
        enabled: !!j.enabled,
        userEnabled: j.userEnabled === true || (j.enabled === true && j.userEnabled === undefined),
        source: ["auto", "vehicle", "mobile"].indexOf(String(j.source)) !== -1 ? String(j.source) : "auto",
        continuous: j.continuous !== false,
        timeout: VALID.indexOf(Number(j.timeout)) !== -1 ? Number(j.timeout) : DEFAULTS.timeout,
        engine: ["auto", "native", "embedded", "central"].indexOf(String(j.engine)) !== -1 ? String(j.engine) : "auto",
        centralUrl: String(j.centralUrl || "").replace(/\/+$/, "")
      };
    } catch (e) { return { enabled: false, continuous: true, timeout: 15, engine: "auto", centralUrl: "" }; }
  }
  function savePrefs() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} }
  function centralConsent() { try { return localStorage.getItem("sevt.siniCentralConsent") === "1"; } catch (e) { return false; } }
  function setCentralConsent(on) { try { localStorage.setItem("sevt.siniCentralConsent", on ? "1" : "0"); } catch (e) {} }
  function active() { return running && !owner && state !== "UNSUPPORTED" && state !== "FAILED"; }
  function labelFor(s) {
    if (s === "WAKE_STANDBY") return "Ready for “" + (wakePhrases()[0] || "Hey, " + persona.name + "!") + "”";
    if (s === "TEST_READY") return "Test: say “" + (wakePhrases()[0] || "Hey, " + persona.name + "!") + "”";
    return LABELS[s] || s;
  }
  function setState(s, detail) {
    state = s; lastDetail = detail || "";
    if (s === "FAILED" || s === "UNSUPPORTED") lastError = detail || labelFor(s);
    diag = makeDiag();
    if (opts.onState) try {
      opts.onState(s, {
        label: labelFor(s), detail: detail || "", cap: cap, conv: convActive,
        active: active(), desired: desired, canInstall: /MODEL_REQUIRED|DOWNLOADING/.test(s),
        prefs: prefs, persona: persona, diag: diag
      });
    } catch (e) {}
  }
  function makeDiag() {
    return {
      api: !!SR, available: typeof (SR && SR.available) === "function", install: typeof (SR && SR.install) === "function",
      lang: LANGS[0], model: cap.model || "", permission: cap.permission || "",
      runtime: state, lastError: lastError || "", policy: cap.policy || ""
    };
  }
  function sound(kind) { if (opts.playSound) { try { opts.playSound(kind); return; } catch (e) {} } fallbackSound(kind); }
  var actx = null;
  function fallbackSound(kind) {
    var cfg = { enabled: true, activation: true, deactivation: true, error: true, volume: 65 };
    try { var j = JSON.parse(localStorage.getItem("sevt.siniAudio") || "null"); if (j) cfg = Object.assign(cfg, j); } catch (e) {}
    if (!cfg.enabled || !cfg[kind]) return;
    try {
      var AC = global.AudioContext || global.webkitAudioContext; if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === "suspended") actx.resume().catch(function () {});
      var patterns = { activation: [[440,0],[554,.10],[698,.20]], deactivation: [[698,0],[554,.10],[440,.20]], error: [[330,0],[247,.14]] };
      var seq = patterns[kind] || patterns.activation;
      var vol = Math.max(0, Math.min(100, Number(cfg.volume))) / 100 * 0.16, t0 = actx.currentTime + 0.01;
      seq.forEach(function (st) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = "sine"; o.frequency.value = st[0];
        var start = t0 + st[1], end = start + (kind === "error" ? 0.12 : 0.16);
        g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(g); g.connect(actx.destination); o.start(start); o.stop(end + 0.02);
      });
    } catch (e) {}
  }
  function now() { return Date.now(); }
  function visible() { return !document.hidden; }

  /* ---------------- capability ---------------- */
  function policyAllowsMic() {
    try {
      if (document.featurePolicy && typeof document.featurePolicy.allowsFeature === "function") return document.featurePolicy.allowsFeature("microphone");
      if (document.permissionsPolicy && typeof document.permissionsPolicy.allowsFeature === "function") return document.permissionsPolicy.allowsFeature("microphone");
    } catch (e) {}
    return true;
  }
  function detect() {
    cap = { api: !!SR, available: !!(SR && typeof SR.available === "function"), install: !!(SR && typeof SR.install === "function"), supported: false, model: "", reason: "", policy: "" };
    if (!SR) { cap.reason = "This browser does not expose SpeechRecognition."; return Promise.resolve(cap); }
    if (!cap.available) { cap.reason = "This browser does not expose on-device speech recognition (available/processLocally)."; return Promise.resolve(cap); }
    if (!policyAllowsMic()) { cap.policy = "blocked"; cap.reason = "Microphone access is blocked by the page Permissions-Policy."; return Promise.resolve(cap); }
    return Promise.resolve(SR.available({ langs: LANGS, processLocally: true })).then(function (a) {
      a = a === true ? "available" : a === false ? "unavailable" : String(a || "unavailable");
      cap.model = a; cap.supported = true;
      cap.reason = a === "available" ? "On-device recognition is available."
        : a === "downloadable" ? "The local speech model can be downloaded."
        : a === "downloading" ? "The local speech model is downloading."
        : "The local speech model is unavailable for " + LANGS[0] + ".";
      return cap;
    }).catch(function (e) {
      cap.supported = false; cap.reason = "Capability check failed: " + (e && e.message || e);
      return cap;
    });
  }
  function pollAvailable(ms) {
    var end = now() + (ms || 45000);
    return new Promise(function (resolve) {
      (function tick() {
        Promise.resolve(SR.available({ langs: LANGS, processLocally: true })).then(function (a) {
          a = a === true ? "available" : a === false ? "unavailable" : String(a || "");
          cap.model = a;
          if (a === "available" || a === "unavailable" || now() > end) return resolve(a);
          setState("DOWNLOADING");
          setTimeout(tick, 2000);
        }).catch(function () { resolve("unavailable"); });
      })();
    });
  }
  function installModel() {
    if (installBusy) return Promise.resolve({ ok: false, reason: "Installation already running." });
    if (cap.model === "available") return Promise.resolve({ ok: true, already: true });
    if (!SR || typeof SR.install !== "function") {
      setState("UNSUPPORTED", "This browser cannot install a local speech model.");
      return Promise.resolve({ ok: false, reason: "install() is not available." });
    }
    installBusy = true;
    setState("INSTALLING");
    return Promise.resolve(SR.install({ langs: LANGS })).then(function (ok) {
      if (!ok) throw new Error("The browser did not confirm installation.");
      setState("VERIFYING");
      return pollAvailable(60000);
    }).then(function (a) {
      installBusy = false;
      if (a === "available") {
        cap.model = "available"; cap.supported = true;
        setState("MODEL_REQUIRED", "Installation completed. You can enable wake detection now.");
        return { ok: true };
      }
      setState("FAILED", "Installation finished but the model is still " + (a || "unavailable") + ".");
      return { ok: false, reason: "Model not available after install." };
    }).catch(function (e) {
      installBusy = false;
      try { sessionStorage.setItem("sevt.nativeInstallFailedAt", String(Date.now())); } catch (e2) {}
      setState("FAILED", "Model installation failed: " + (e && e.message || e));
      return { ok: false, reason: String(e && e.message || e) };
    });
  }

  /* ---------------- recognition lifecycle ---------------- */
  function permissionState() {
    try {
      if (navigator.permissions && navigator.permissions.query) return navigator.permissions.query({ name: "microphone" }).then(function (p) { return p.state; }).catch(function () { return "prompt"; });
    } catch (e) {}
    return Promise.resolve("prompt");
  }
  function requestMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(true);
    setState("REQUESTING_PERMISSION");
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      return true;
    }).catch(function (e) {
      fatal = true;
      setState("FAILED", "Microphone permission was denied or no microphone is available.");
      desired = false; prefs.enabled = false; savePrefs();
      return false;
    });
  }
  function startRecWithReady(force) {
    return new Promise(function (resolve, reject) {
      if (!SR) return reject(new Error("SpeechRecognition unavailable"));
      stopRec(true);
      var settled = false;
      try {
        rec = new SR();
        var g = ++gen;
        rec.lang = LANGS[0]; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
        try { rec.processLocally = true; } catch (e) {}
        rec.onstart = function () {
          if (g !== gen) return;
          running = true;
          if (!settled) { settled = true; resolve(true); }
          if (testActive) setState("TEST_READY");
          else setState(convActive ? "FOLLOW_UP" : "WAKE_STANDBY");
        };
        rec.onresult = function (e) { if (g === gen) onResult(e); };
        rec.onerror = function (e) {
          if (g !== gen) return;
          if (!settled) { settled = true; reject(new Error((e && e.error) || "Recognition error")); return; }
          onError(e);
        };
        rec.onend = function () { if (g === gen) onEnd(); };
        rec.onspeechstart = function () { if (g === gen) pauseTimer(); };
        setState("INITIALIZING");
        rec.start();
        setTimeout(function () {
          if (!settled && !running) { settled = true; reject(new Error("Recognition did not become ready in time.")); }
        }, 9000);
      } catch (e) { reject(e); }
    });
  }
  function stopRec(silent) {
    gen++;
    running = false;
    if (!rec) return;
    stopping = true;
    try { rec.abort(); } catch (e) { try { rec.stop(); } catch (e2) {} }
    rec = null;
    if (!silent) setState(prefs.enabled ? "SUSPENDED" : "OFF");
  }
  function scheduleRestart(delay) {
    clearTimeout(backoffTimer);
    backoffTimer = setTimeout(function () {
      if (prefs.enabled && !owner && visible() && !fatal && !testActive) startRecWithReady().catch(function () { scheduleRestart(4000); });
    }, delay || 350);
  }
  function onError(e) {
    var code = (e && e.error) || "";
    if (code === "aborted" || code === "no-speech") return;
    if (/not-allowed|service-not-allowed|audio-capture/.test(code)) {
      fatal = true; desired = false; prefs.enabled = false; savePrefs();
      setState("FAILED", code === "not-allowed" ? "Microphone permission is blocked." : "Microphone is unavailable.");
      sound("error"); stopRec(true);
      return;
    }
    setState("FAILED", "Recognition error: " + code);
    if (!convActive) sound("error");
  }
  function onEnd() {
    running = false;
    if (stopping) { stopping = false; return; }
    if (owner) return;
    if (testActive) { setState("TEST_READY"); return; }
    if (convActive) { scheduleRestart(250); return; }
    var t = now(); restarts.push(t); restarts = restarts.filter(function (x) { return t - x < 10000; });
    if (restarts.length > 5) { setState("FAILED", "Recognition keeps stopping; wake detection paused."); return; }
    setState("WAKE_STANDBY");
    scheduleRestart(restarts.length > 2 ? 2000 : 300);
  }

  /* ---------------- conversation ---------------- */
  function armTimer() {
    pauseTimer();
    if (!convActive) return;
    deadline = now() + prefs.timeout * 1000;
    timer = setInterval(function () {
      if (!convActive || (state !== "FOLLOW_UP" && state !== "LISTENING")) return;
      if (now() >= deadline) endConversation("timeout");
    }, 250);
  }
  function pauseTimer() { if (timer) { clearInterval(timer); timer = null; } deadline = 0; }
  function beginConversation() {
    if (convActive) return;
    convActive = true; setState("ACTIVATING"); sound("activation"); setState("LISTENING");
  }
  function endConversation(reason) {
    if (!convActive) return;
    convActive = false; pauseTimer(); setState("RETURNING"); sound("deactivation");
    setTimeout(function () { if (!convActive && prefs.enabled && active()) setState("WAKE_STANDBY"); }, 350);
  }
  function submit(text) {
    if (!text) return;
    pauseTimer();
    var token = ++submitToken;
    setState("PROCESSING");
    if (opts.onCommand) {
      var done = false;
      opts.onCommand(text, function () {
        if (done || token !== submitToken) return;
        done = true;
        if (!convActive) return;
        if (prefs.continuous) { setState("FOLLOW_UP"); armTimer(); }
        else endConversation("completed");
      });
    } else if (prefs.continuous) { setState("FOLLOW_UP"); armTimer(); }
    else endConversation("completed");
  }
  function resultsToText(e) {
    var out = "";
    for (var i = e.resultIndex; i < e.results.length; i++) out += e.results[i][0].transcript + " ";
    return out.replace(/\s+/g, " ").trim();
  }
  function finalText(e) {
    var out = "";
    for (var i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) out += e.results[i][0].transcript + " ";
    return out.replace(/\s+/g, " ").trim();
  }
  function stopPhrase(text) {
    return /^(stop listening|that'?s all|thank you( [a-z]+)?|go to standby|standby|dismiss|that is all)\s*$/i.test(String(text || "").trim());
  }
  function onResult(e) {
    if (owner) return;
    feedTranscript(resultsToText(e), !!finalText(e));
  }
  function feedTranscript(text, isFinal) {
    pauseTimer();
    var fin = isFinal ? String(text || "").trim() : "";
    var w = wakeMatch(text);
    if (testActive) {
      if (w) {
        testActive = false; lastWake = now();
        sound("activation");
        setState("TEST_OK", "Recognized “" + wakePhrases()[0] + "”. Test only — no command was executed.");
        setTimeout(function () { if (!prefs.enabled) stopRec(); else setState("WAKE_STANDBY"); }, 1600);
      }
      return;
    }
    if (state === "WAKE_STANDBY" || state === "ACTIVATING" || state === "RETURNING") {
      if (w) {
        if (now() - lastWake < 2500) return;
        lastWake = now();
        beginConversation();
        if (fin && w.rest) submit(w.rest); else armTimer();
        return;
      }
      if (state === "WAKE_STANDBY") return;
    }
    if (state === "LISTENING" || state === "FOLLOW_UP" || state === "ACTIVATING") {
      if (!fin) return;
      if (fin === lastFinal && now() - lastFinalAt < 1500) return;
      lastFinal = fin; lastFinalAt = now();
      var cmd = fin, w2 = wakeMatch(cmd);
      if (w2) cmd = w2.rest;
      if (!cmd) { armTimer(); return; }
      if (stopPhrase(cmd)) { endConversation("user-stop"); return; }
      submit(cmd);
    }
  }

  /* ---------------- activation ---------------- */
  function validateCentralUrl(raw) {
    var u;
    try { u = new URL(String(raw || "")); } catch (e) { throw new Error("Invalid speech-server address."); }
    if (u.username || u.password) throw new Error("The speech-server address must not contain credentials.");
    var local = /^(localhost|127\.0\.0\.1)$/.test(u.hostname);
    if (!local && u.protocol !== "https:") throw new Error("The speech server must use HTTPS.");
    if (!local && u.hostname !== "plexla-sinistero.duckdns.org") throw new Error("Untrusted speech-server host. Only the approved SEVT endpoint is allowed.");
    var path = u.pathname.replace(/\/+$/, "");
    if (path !== "/speech") throw new Error("The speech-server path must be /speech.");
    return u.origin + path;
  }
  function getSpeechToken() {
    try {
      if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
        var t = localStorage.getItem("sevt.test.speechToken");
        if (t) return Promise.resolve(t);
      }
    } catch (e) {}
    if (opts.getToken) { try { return Promise.resolve(opts.getToken()); } catch (e) {} }
    return Promise.resolve("");
  }
  function loadScript(src) {
    return new Promise(function (resolve) {
      if (window.Vosk) return resolve(true);
      var s = document.createElement("script");
      s.src = src; s.async = true;
      s.onload = function () { resolve(!!window.Vosk); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
  }
  function downsample(buf, inRate, outRate) {
    if (inRate === outRate) return buf;
    var ratio = inRate / outRate, len = Math.floor(buf.length / ratio), out = new Float32Array(len);
    for (var i = 0; i < len; i++) {
      var start = Math.floor(i * ratio), end = Math.min(buf.length, Math.floor((i + 1) * ratio)), sum = 0, n = 0;
      for (var j = start; j < end; j++) { sum += buf[j]; n++; }
      out[i] = n ? sum / n : 0;
    }
    return out;
  }
  function toPcm16(f32) {
    var out = new Int16Array(f32.length);
    for (var i = 0; i < f32.length; i++) { var s = Math.max(-1, Math.min(1, f32[i])); out[i] = s < 0 ? s * 0x8000 : s * 0x7fff; }
    return out;
  }
  function stopRemote() {
    try { if (central.ws) central.ws.close(1000, "client stop"); } catch (e) {}
    central.ws = null;
    try { if (central.node) { central.node.disconnect(); central.node.onaudioprocess = null; } } catch (e) {}
    central.node = null;
    try { if (central.stream) central.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
    central.stream = null;
    try { if (central.ctx) central.ctx.close(); } catch (e) {}
    central.ctx = null;
    clearTimeout(central.timer);
    try { if (embedded.rec) embedded.rec.remove(); } catch (e) {}
    try { if (embedded.model) embedded.model.terminate(); } catch (e) {}
    embedded.rec = null; embedded.model = null;
    try { if (embedded.blob) URL.revokeObjectURL(embedded.blob); } catch (e) {}
    embedded.blob = "";
  }
  function startAudio(onFrame) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error("Microphone is unavailable."));
    return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
      central.stream = stream;
      var AC = window.AudioContext || window.webkitAudioContext;
      central.ctx = new AC();
      var src = central.ctx.createMediaStreamSource(stream);
      var node = central.ctx.createScriptProcessor(4096, 1, 1);
      central.node = node;
      node.onaudioprocess = function (e) {
        try { onFrame(e.inputBuffer.getChannelData(0), central.ctx.sampleRate); } catch (err) {}
      };
      src.connect(node); node.connect(central.ctx.destination);
      return true;
    });
  }
  function connectCentral(base, ticket) {
    return new Promise(function (resolve, reject) {
      var ws = new WebSocket(base.replace(/^http/i, "ws") + "/ws?ticket=" + encodeURIComponent(ticket));
      central.ws = ws;
      var settled = false;
      var timer = setTimeout(function () { if (!settled) { settled = true; try { ws.close(); } catch (e) {} reject(new Error("Server did not become ready.")); } }, 9000);
      ws.onmessage = function (ev) {
        var m = null; try { m = JSON.parse(ev.data); } catch (e) {}
        if (!m) return;
        if (m.type === "ready") {
          if (settled) return; settled = true; clearTimeout(timer);
          resolve(m);
        } else if (m.type === "transcript") {
          feedTranscript(m.text || "", !!m.isFinal);
        } else if (m.type === "error") {
          setState("FAILED", "Speech server error: " + (m.error || "unknown"));
        }
      };
      ws.onerror = function () { if (!settled) { settled = true; clearTimeout(timer); reject(new Error("Connection failed.")); } };
      ws.onclose = function () {
        central.ws = null;
        if (!settled) { settled = true; clearTimeout(timer); reject(new Error("Connection closed.")); return; }
        if (desired && prefs.enabled && activeEngine === "central") {
          central.retries = (central.retries || 0) + 1;
          if (central.retries <= 3) {
            setState("CHECKING", "Reconnecting to the speech server…");
            central.timer = setTimeout(function () { activateCentral(); }, 1000 * Math.pow(2, central.retries - 1));
          } else setState("FAILED", "The central speech server is unavailable.");
        }
      };
    });
  }
  function activateCentral() {
    if (!centralConsent()) {
      busy = false; desired = false; prefs.enabled = false; savePrefs();
      setState("FAILED", "Remote recognition needs explicit consent on this device.");
      return Promise.resolve({ ok: false });
    }
    var base;
    try { base = validateCentralUrl(prefs.centralUrl); }
    catch (e) { busy = false; desired = false; prefs.enabled = false; savePrefs(); setState("FAILED", e.message); return Promise.resolve({ ok: false }); }
    if (!base) {
      busy = false; desired = false; setState("FAILED", "No central speech-server address is configured.");
      return Promise.resolve({ ok: false });
    }
    prefs.centralUrl = base;
    desired = true;
    activeEngine = "central";
    setState("CHECKING");
    return getSpeechToken().then(function (token) {
      if (!token) throw new Error("Sign in to authorize the speech server.");
      return fetch(base + "/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify({ device: String(navigator.userAgent || "").slice(0, 60) })
      });
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status === 401 ? "Speech-server authentication failed." : "Speech server HTTP " + r.status);
      return r.json();
    }).then(function (j) {
      return connectCentral(base, j.ticket);
    }).then(function () {
      return permissionState().then(function (p) {
        if (p === "denied") throw new Error("Microphone permission is blocked.");
        setState("REQUESTING_PERMISSION");
        return startAudio(function (frame, rate) {
          if (!central.ws || central.ws.readyState !== 1) return;
          var pcm = toPcm16(downsample(frame, rate, 16000));
          try { central.ws.send(pcm.buffer); } catch (e) {}
        });
      });
    }).then(function () {
      busy = false; running = true; central.retries = 0; prefs.enabled = true; savePrefs();
      setState("WAKE_STANDBY");
      return { ok: true, engine: "central" };
    }).catch(function (e) {
      busy = false; desired = false; prefs.enabled = false; savePrefs(); stopRemote();
      var msg = (e && e.message) || "Central speech server unavailable.";
      if (/failed to fetch|networkerror|load failed/i.test(msg)) msg = "Central speech server unavailable.";
      setState("FAILED", msg);
      return { ok: false, reason: String(e) };
    });
  }
  async function sha256Hex(buf) {
    var d = await crypto.subtle.digest("SHA-256", buf);
    return Array.prototype.map.call(new Uint8Array(d), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  async function prepareEmbeddedModel() {
    var mr = await fetch(EMBEDDED_MANIFEST, { cache: "no-store" });
    if (!mr.ok) throw new Error("The SEVT Embedded model package is not published on this deployment. Use the Central Speech Server or Native recognition.");
    var manifest = await mr.json();
    var archiveUrl = new URL(manifest.archive, mr.url).toString();
    var cache = null;
    try { cache = await caches.open("sevt-vosk-v1"); } catch (e) {}
    var buf = null;
    if (cache) {
      var hit = await cache.match(archiveUrl);
      if (hit) {
        var ab = await hit.arrayBuffer();
        if (await sha256Hex(ab) === manifest.sha256) buf = ab;
        else await cache.delete(archiveUrl);
      }
    }
    if (!buf) {
      setState("DOWNLOADING", "Downloading the speech model…");
      var r = await fetch(archiveUrl, { cache: "no-store" });
      if (!r.ok) throw new Error("The embedded speech model could not be downloaded (HTTP " + r.status + ").");
      var total = Number(r.headers.get("content-length") || manifest.bytes || 0);
      if (r.body && r.body.getReader) {
        var reader = r.body.getReader(), chunks = [], got = 0;
        while (true) {
          var step = await reader.read();
          if (step.done) break;
          chunks.push(step.value); got += step.value.length;
          if (total) {
            var pct = Math.min(99, Math.floor(got / total * 100));
            setState("DOWNLOADING", "Downloading the speech model… " + pct + "%");
          }
        }
        var all = new Uint8Array(got), off = 0;
        chunks.forEach(function (c) { all.set(c, off); off += c.length; });
        buf = all.buffer;
      } else buf = await r.arrayBuffer();
      var hash = await sha256Hex(buf);
      if (hash !== manifest.sha256) throw new Error("Speech model verification failed. The download was corrupted; try again.");
      if (cache) { try { await cache.put(archiveUrl, new Response(buf, { headers: { "Content-Type": "application/gzip" } })); } catch (e) {} }
    }
    embedded.version = manifest.version || "";
    try { localStorage.setItem("sevt.voskModelVersion", embedded.version); } catch (e) {}
    return buf;
  }
  function activateEmbedded() {
    activeEngine = "embedded";
    setState("CHECKING");
    return loadScript(EMBEDDED_SCRIPT).then(function (ok) {
      if (!ok || !window.Vosk) {
        throw new Error("The SEVT Embedded runtime is not published on this deployment (vendor/vosk). Use the Central Speech Server or Native recognition.");
      }
      return prepareEmbeddedModel();
    }).then(function (buf) {
      setState("VERIFYING", "Model verified. Initializing recognition…");
      var blob = new Blob([buf], { type: "application/gzip" });
      embedded.blob = URL.createObjectURL(blob);
      return window.Vosk.createModel(embedded.blob, -1);
    }).then(function (model) {
      embedded.model = model;
      setState("INITIALIZING");
      var rec = new model.KaldiRecognizer(16000);
      embedded.rec = rec;
      rec.on("result", function (m) {
        try { var j = m.result || {}; if (j.text) feedTranscript(j.text, true); } catch (e) {}
      });
      rec.on("partialresult", function (m) {
        try { var j = m.result || {}; if (j.partial) feedTranscript(j.partial, false); } catch (e) {}
      });
      return permissionState().then(function (p) {
        if (p === "denied") throw new Error("Microphone permission is blocked.");
        setState("REQUESTING_PERMISSION");
        return startAudio(function (frame, rate) {
          try { rec.acceptWaveformFloat(downsample(frame, rate, 16000), 16000); } catch (e) {}
        });
      }).then(function () {
        busy = false; running = true; prefs.enabled = true; savePrefs();
        setState("WAKE_STANDBY");
        return { ok: true, engine: "embedded" };
      });
    }).catch(function (e) {
      busy = false; desired = false; prefs.enabled = false; savePrefs(); stopRemote();
      setState("FAILED", (e && e.message) || "Embedded recognition could not start.");
      return { ok: false, reason: String(e) };
    });
  }
  function nativeContinue(c) {
    if (!c.api) { busy = false; desired = false; prefs.enabled = false; savePrefs(); setState("UNSUPPORTED", c.reason); return { ok: false, reason: c.reason }; }
    if (c.policy === "blocked") { busy = false; desired = false; prefs.enabled = false; savePrefs(); setState("FAILED", c.reason); return { ok: false, reason: c.reason }; }
    if (!c.available) { busy = false; desired = false; prefs.enabled = false; savePrefs(); setState("UNSUPPORTED", c.reason); return { ok: false, reason: c.reason }; }
    activeEngine = "native";
    if (c.model === "downloadable") {
      busy = false; desired = false; prefs.enabled = false; savePrefs();
      setState("MODEL_REQUIRED", "A local speech model must be installed, or choose Embedded/Central recognition.");
      return { ok: false, modelRequired: true };
    }
    if (c.model === "downloading") {
      return pollAvailable(60000).then(function (a) {
        if (a === "available") { busy = false; desired = true; return continueActivation(); }
        busy = false; desired = false; setState("FAILED", "The speech model did not finish downloading.");
        return { ok: false, reason: "model not ready" };
      });
    }
    if (c.model !== "available") {
      busy = false; desired = false; prefs.enabled = false; savePrefs(); setState("UNSUPPORTED", c.reason);
      return { ok: false, reason: c.reason };
    }
    return continueActivation();
  }
  function continueActivation() {
    return permissionState().then(function (p) {
      cap.permission = p;
      if (p === "denied") { busy = false; desired = false; prefs.enabled = false; savePrefs(); setState("FAILED", "Microphone permission is blocked."); return null; }
      return requestMic();
    }).then(function (ok) {
      if (ok !== true) { busy = false; return { ok: false }; }
      return startRecWithReady().then(function () {
        busy = false; running = true; prefs.enabled = true; savePrefs();
        setState("WAKE_STANDBY");
        return { ok: true };
      }).catch(function (e) {
        busy = false;
        if (!desired) return { ok: false, canceled: true };
        prefs.enabled = false; savePrefs();
        setState("FAILED", "Wake detection could not start: " + (e && e.message || e));
        return { ok: false, reason: String(e) };
      });
    });
  }
  function activate() {
    if (prefs.source === "mobile") {
      busy = false; desired = true; fatal = false;
      endConversation("mobile-source"); stopRec(true); stopRemote();
      setState("MOBILE_BRIDGE", "Mobile Voice Bridge selected; vehicle microphone is not used.");
      return Promise.resolve({ ok: true, mobile: true });
    }
    if (busy) return Promise.resolve({ ok: false, reason: "Activation already running." });
    busy = true; desired = true; fatal = false;
    setState("CHECKING");
    var pref = prefs.engine || "auto";
    if (pref === "central") { busy = false; return activateCentral(); }
    if (pref === "embedded") { busy = false; return activateEmbedded(); }
    return detect().then(function (c) {
      cap.permission = "";
      if (pref === "auto") {
        if (c.api && c.available && c.model === "available") return nativeContinue(c);
        busy = false;
        return activateEmbedded().then(function (r) {
          if (r && r.ok) return r;
          if (centralConsent() && prefs.centralUrl) return activateCentral();
          return r;
        });
      }
      return nativeContinue(c);
    }).catch(function (e) {
      busy = false; desired = false; setState("FAILED", "Capability check failed: " + (e && e.message || e));
      return { ok: false, reason: String(e) };
    });
  }
  function resume() {
    if (prefs.source === "mobile") { setState("MOBILE_BRIDGE", "Mobile Voice Bridge selected."); return; }
    if (!prefs.enabled || owner || fatal) return;
    permissionState().then(function (p) {
      cap.permission = p;
      if (p === "denied") { fatal = true; prefs.enabled = false; savePrefs(); setState("FAILED", "Microphone permission is blocked."); return; }
      return detect().then(function (c) {
        if (c.model === "downloadable") { setState("MODEL_REQUIRED", "A local speech model must be installed first."); return; }
        if (c.model !== "available") { prefs.enabled = false; savePrefs(); setState("UNSUPPORTED", c.reason); return; }
        return startRecWithReady().catch(function () { scheduleRestart(1500); });
      });
    });
  }
  function disable(reason) {
    desired = false; prefs.enabled = false; savePrefs();
    endConversation("disable"); pauseTimer(); stopRec(true); stopRemote(); fatal = false; busy = false;
    setState("OFF", reason || "");
  }
  function cancelActivation() {
    desired = false; busy = false; stopRec(true); setState("OFF", "Activation canceled.");
  }

  /* ---------------- wake test ---------------- */
  function startTest(ms) {
    if (busy || installBusy) return Promise.resolve({ ok: false, reason: "Busy." });
    if (testActive) return Promise.resolve({ ok: true });
    setState("CHECKING");
    return detect().then(function (c) {
      if (!c.api || !c.available) { setState("UNSUPPORTED", c.reason); return { ok: false }; }
      if (c.policy === "blocked") { setState("FAILED", c.reason); return { ok: false }; }
      if (c.model === "downloadable") { setState("MODEL_REQUIRED", "Install the local speech model before testing."); return { ok: false, modelRequired: true }; }
      if (c.model === "downloading") { setState("DOWNLOADING"); return { ok: false }; }
      if (c.model !== "available") { setState("UNSUPPORTED", c.reason); return { ok: false }; }
      return permissionState().then(function (p) {
        if (p === "denied") { setState("FAILED", "Microphone permission is blocked."); return { ok: false }; }
        return requestMic();
      }).then(function (ok) {
        if (!ok) return { ok: false };
        testActive = true; testUntil = now() + (ms || 12000);
        if (running) { setState("TEST_READY"); return { ok: true }; }
        return startRecWithReady().then(function () { return { ok: true }; }).catch(function (e) {
          testActive = false; setState("FAILED", "Test could not start: " + (e && e.message || e)); return { ok: false };
        });
      });
    });
  }
  function stopTest() {
    testActive = false; testUntil = 0;
    if (!prefs.enabled) stopRec(true);
    else setState("WAKE_STANDBY");
    return Promise.resolve();
  }

  /* ---------------- public API ---------------- */
  var api = {
    detect: detect,
    cap: function () { return cap; },
    diagnostics: function () { return makeDiag(); },
    installModel: installModel,
    cancelActivation: cancelActivation,
    retry: function () { return activate(); },
    getPrefs: function () { return { enabled: !!prefs.enabled, userEnabled: !!prefs.userEnabled, source: prefs.source, continuous: prefs.continuous, timeout: prefs.timeout }; },
    status: function () { return { state: state, label: labelFor(state), detail: lastDetail, conv: convActive, active: active(), desired: desired, source: prefs.source, userEnabled: !!prefs.userEnabled, prefs: this.getPrefs(), cap: cap, persona: persona, diag: makeDiag(), engine: { pref: prefs.engine, active: activeEngine, centralUrl: prefs.centralUrl, consent: centralConsent() } }; },
    getEngine: function () { return { pref: prefs.engine, active: activeEngine, centralUrl: prefs.centralUrl, consent: centralConsent() }; },
    setEngine: function (pref, url) {
      if (["auto", "native", "embedded", "central"].indexOf(String(pref)) !== -1) prefs.engine = String(pref);
      if (url != null) prefs.centralUrl = String(url).trim().replace(/\/+$/, "");
      savePrefs();
      return this.getEngine();
    },
    setUserEnabled: function (on) {
      prefs.userEnabled = !!on;
      if (!on) { savePrefs(); disable("Hands-Free Assistant disabled."); return false; }
      if (prefs.source === "mobile") {
        prefs.enabled = false; savePrefs();
        busy = false; desired = true; endConversation("mobile-source"); stopRec(true); stopRemote();
        setState("MOBILE_BRIDGE", "Mobile Voice Bridge selected; vehicle microphone is not used.");
        return true;
      }
      savePrefs();
      activate();
      return true;
    },
    setSource: function (src) {
      if (["auto", "vehicle", "mobile"].indexOf(String(src)) === -1) return prefs.source;
      prefs.source = String(src); savePrefs();
      if (!prefs.userEnabled) { setState("OFF"); return prefs.source; }
      if (prefs.source === "mobile") {
        busy = false; desired = true; endConversation("mobile-source"); stopRec(true); stopRemote();
        setState("MOBILE_BRIDGE", "Mobile Voice Bridge selected; vehicle microphone is not used.");
      } else {
        busy = false; desired = false; stopRec(true); stopRemote(); activate();
      }
      return prefs.source;
    },
    setMobileBridgeStatus: function (ready, detail) {
      if (prefs.source !== "mobile" && !(prefs.source === "auto" && !active())) return state;
      if (ready) setState("MOBILE_BRIDGE", detail || "Mobile Voice Bridge connected.");
      else if (prefs.source === "mobile") setState("MOBILE_BRIDGE", detail || "Mobile Voice Bridge not connected.");
      return state;
    },
    setCentralConsent: function (on) { setCentralConsent(!!on); if (!on) { stopRemote(); if (activeEngine === "central") disable("Remote microphone consent revoked."); } return centralConsent(); },
    getCentralConsent: function () { return centralConsent(); },
    _injectTranscript: function (text, final) { feedTranscript(String(text || ""), final !== false); },
    _embedFeed: function (f32) {
      try { if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || !embedded.rec) return false; embedded.rec.acceptWaveformFloat(f32, 16000); return true; } catch (e) { return false; }
    },
    _embedFinalize: function () {
      try { if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || !embedded.rec) return false; embedded.rec.retrieveFinalResult(); return true; } catch (e) { return false; }
    },
    defaultName: function () { return acDefaultName(); },
    resolveName: function (v) { return sanitizeName(v) || acDefaultName(); },
    getPersona: function () {
      return {
        name: persona.name, aliases: persona.aliases.slice(), prefix: persona.prefix,
        isCustomName: !!persona.isCustomName, schemaVersion: acSchema()
      };
    },
    setPersona: function (p) {
      p = p || {};
      var rawName = sanitizeName(p.name);
      var name = rawName || acDefaultName();
      var aliases = sanitizeAliases(p.aliases);
      var prefix = ["hey", "hi", "hello", "any"].indexOf(String(p.prefix).toLowerCase()) !== -1 ? String(p.prefix).toLowerCase() : "hey";
      // An explicit save is a custom preference; reset/default writes pass
      // isCustomName:false so later migrations do not mistake it for a user choice.
      var custom = p.isCustomName === false ? false : !!rawName;
      persona = personaRecord(name, aliases, prefix, custom);
      savePersona();
      // No restart is required: matching happens on the transcript. Pending
      // commands are untouched and no microphone activation occurs.
      return this.getPersona();
    },
    applySyncedPersona: function (p) {
      if (!p || typeof p !== "object") return { applied: false, reason: "empty" };
      var name = sanitizeName(p.name);
      if (!name) return { applied: false, reason: "invalid" };
      var schema = Number(p.schemaVersion || 0);
      if (schema >= acSchema()) {
        if (p.isCustomName === false) {
          var target = (name === acLegacyName()) ? acDefaultName() : name;
          this.setPersona({ name: target, aliases: p.aliases, prefix: p.prefix, isCustomName: false });
          return { applied: true, migrated: target !== name };
        }
        this.setPersona(p);
        return { applied: true };
      }
      if (name === acLegacyName()) {
        // Unmarked legacy default: cannot be distinguished from an intentional
        // "Sini". Never let outdated sync data overwrite May or a custom name.
        return { applied: false, reason: "ambiguous-legacy-default" };
      }
      // Any other legacy name is clearly a personalized value.
      this.setPersona(p);
      return { applied: true, legacyCustom: true };
    },
    restorePersona: function () { return this.setPersona({ name: acDefaultName(), aliases: [], prefix: "hey", isCustomName: false }); },
    wakePhrases: wakePhrases,
    identityName: function () { return persona.name; },
    setPrefs: function (p) {
      p = p || {};
      if (typeof p.enabled === "boolean") {
        if (p.enabled) { prefs.userEnabled = true; activate(); }
        else disable();
      }
      if (typeof p.continuous === "boolean") prefs.continuous = p.continuous;
      if (p.timeout != null) { var t = Number(p.timeout); if (VALID.indexOf(t) !== -1) prefs.timeout = t; }
      savePrefs();
      if (convActive && state === "FOLLOW_UP") armTimer();
      return this.getPrefs();
    },
    startTest: startTest,
    stopTest: stopTest,
    claim: function (who) {
      owner = who || "tap"; pauseTimer(); testActive = false; stopRec(true); stopRemote();
      setState("SUSPENDED", "Microphone handed to " + owner + ".");
    },
    release: function (who) {
      if (owner && who && owner !== who) return;
      owner = null;
      if (prefs.enabled && !document.hidden) { if (activeEngine === "central") activateCentral(); else resume(); }
      else if (!prefs.enabled) setState("OFF");
    },
    stopConversation: function (reason) { endConversation(reason || "manual"); },
    shutdown: function (label) {
      endConversation("shutdown"); pauseTimer(); testActive = false; stopRec(true); stopRemote(); owner = null;
      desired = false; setState("SUSPENDED", label || "Signed out.");
    },
    isConversationActive: function () { return convActive; },
    validTimeouts: VALID.slice(),
    installTimeoutOptions: VALID.slice()
  };
  api.init = function (options) {
    opts = options || {};
    detect().then(function () {
      if (prefs.enabled) {
        activate();
      } else setState("OFF");
    });
  };

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { pauseTimer(); stopRec(true); stopRemote(); setState(prefs.enabled ? "SUSPENDED" : "OFF", "Page hidden."); }
    else resume();
  });
  try {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: "microphone" }).then(function (p) {
        p.onchange = function () {
          cap.permission = p.state;
          if (p.state === "denied") { fatal = true; prefs.enabled = false; savePrefs(); endConversation("permission"); stopRec(); setState("FAILED", "Microphone permission was revoked."); }
          else if (p.state === "granted" && desired) activate();
        };
      }).catch(function () {});
    }
  } catch (e) {}

  global.SiniHandsFree = api;
})(window);
