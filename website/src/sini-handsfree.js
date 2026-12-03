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
  var LANGS = ["en-US"];
  var DEFAULTS = { enabled: false, continuous: true, timeout: 15 };
  var VALID = [5, 10, 15, 20, 25, 30, 60, 120];
  var state = "OFF", convActive = false, prefs = loadPrefs(), persona = loadPersona();
  var rec = null, running = false, stopping = false, fatal = false, busy = false, desired = false;
  var owner = null, deadline = 0, timer = null, lastWake = 0, lastFinal = "", lastFinalAt = 0;
  var opts = {}, cap = { api: false, available: false, install: false, supported: false, model: "", reason: "Not initialized", policy: "" };
  var testUntil = 0, testActive = false, restarts = [], backoffTimer = null, submitToken = 0, gen = 0;
  var lastError = "", lastDetail = "", installBusy = false, diag = {};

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
    TEST_READY: "Test: say the wake phrase",
    TEST_OK: "Wake phrase recognized",
    SUSPENDED: "Paused",
    UNSUPPORTED: "Wake word unavailable",
    FAILED: "Wake word failed"
  };

  /* ---------------- personalization ---------------- */
  function sanitizeName(v) {
    return String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 32);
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
  function loadPersona() {
    try {
      var j = JSON.parse(localStorage.getItem(PKEY) || "null") || {};
      var name = sanitizeName(j.name) || "Sini";
      var prefix = ["hey", "hi", "hello", "any"].indexOf(String(j.prefix).toLowerCase()) !== -1 ? String(j.prefix).toLowerCase() : "hey";
      return { name: name, aliases: sanitizeAliases(j.aliases), prefix: prefix };
    } catch (e) { return { name: "Sini", aliases: [], prefix: "hey" }; }
  }
  function savePersona() { try { localStorage.setItem(PKEY, JSON.stringify(persona)); } catch (e) {} }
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
  function wakeMatch(text) {
    var t = String(text || "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff ]+/g, " ").replace(/\s+/g, " ").trim();
    if (!t) return null;
    var prefixes = prefixList();
    for (var i = 0; i < prefixes.length; i++) {
      if (t.indexOf(prefixes[i] + " ") !== 0) continue;
      var rest = t.slice(prefixes[i].length + 1);
      var names = wakeNames().slice().sort(function (a, b) { return b.length - a.length; });
      for (var j = 0; j < names.length; j++) {
        var nm = String(names[j]).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff ]+/g, " ").replace(/\s+/g, " ").trim();
        if (!nm) continue;
        if (rest === nm) return { rest: "", name: names[j] };
        if (rest.indexOf(nm + " ") === 0) return { rest: rest.slice(nm.length + 1).trim(), name: names[j] };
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
        continuous: j.continuous !== false,
        timeout: VALID.indexOf(Number(j.timeout)) !== -1 ? Number(j.timeout) : DEFAULTS.timeout
      };
    } catch (e) { return { enabled: false, continuous: true, timeout: 15 }; }
  }
  function savePrefs() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} }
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
    pauseTimer();
    var text = resultsToText(e), fin = finalText(e), w = wakeMatch(text);
    if (testActive) {
      if (w) {
        testActive = false; lastWake = now();
        sound("activation");
        setState("TEST_OK", "Recognized \u201c" + wakePhrases()[0] + "\u201d. Test only — no command was executed.");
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
  function activate() {
    if (busy) return Promise.resolve({ ok: false, reason: "Activation already running." });
    busy = true; desired = true; fatal = false;
    setState("CHECKING");
    return detect().then(function (c) {
      cap.permission = "";
      if (!c.api) { busy = false; desired = false; prefs.enabled = false; savePrefs(); setState("UNSUPPORTED", c.reason); return { ok: false, reason: c.reason }; }
      if (c.policy === "blocked") { busy = false; desired = false; prefs.enabled = false; savePrefs(); setState("FAILED", c.reason); return { ok: false, reason: c.reason }; }
      if (!c.available) { busy = false; desired = false; prefs.enabled = false; savePrefs(); setState("UNSUPPORTED", c.reason); return { ok: false, reason: c.reason }; }
      if (c.model === "downloadable") {
        busy = false; desired = false; prefs.enabled = false; savePrefs();
        setState("MODEL_REQUIRED", "A local speech model must be installed before wake detection can start.");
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
    }).catch(function (e) {
      busy = false; desired = false; setState("FAILED", "Capability check failed: " + (e && e.message || e));
      return { ok: false, reason: String(e) };
    });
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
  function resume() {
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
    endConversation("disable"); pauseTimer(); stopRec(true); fatal = false; busy = false;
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
    getPrefs: function () { return { enabled: !!prefs.enabled, continuous: prefs.continuous, timeout: prefs.timeout }; },
    status: function () { return { state: state, label: labelFor(state), detail: lastDetail, conv: convActive, active: active(), desired: desired, prefs: this.getPrefs(), cap: cap, persona: persona, diag: makeDiag() }; },
    getPersona: function () { return { name: persona.name, aliases: persona.aliases.slice(), prefix: persona.prefix }; },
    setPersona: function (p) {
      var name = sanitizeName(p && p.name) || "Sini";
      var aliases = sanitizeAliases(p && p.aliases);
      var prefix = ["hey", "hi", "hello", "any"].indexOf(String(p && p.prefix).toLowerCase()) !== -1 ? String(p.prefix).toLowerCase() : "hey";
      persona = { name: name, aliases: aliases, prefix: prefix };
      savePersona();
      // No restart is required: matching happens on the transcript. Pending
      // commands are untouched and no microphone activation occurs.
      return this.getPersona();
    },
    restorePersona: function () { return this.setPersona({ name: "Sini", aliases: [], prefix: "hey" }); },
    wakePhrases: wakePhrases,
    identityName: function () { return persona.name; },
    setPrefs: function (p) {
      p = p || {};
      if (typeof p.enabled === "boolean") {
        if (p.enabled) activate(); else disable();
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
      owner = who || "tap"; pauseTimer(); testActive = false; stopRec(true);
      setState("SUSPENDED", "Microphone handed to " + owner + ".");
    },
    release: function (who) {
      if (owner && who && owner !== who) return;
      owner = null;
      if (prefs.enabled && !document.hidden) resume();
      else if (!prefs.enabled) setState("OFF");
    },
    stopConversation: function (reason) { endConversation(reason || "manual"); },
    shutdown: function (label) {
      endConversation("shutdown"); pauseTimer(); testActive = false; stopRec(true); owner = null;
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
    if (document.hidden) { pauseTimer(); stopRec(true); setState(prefs.enabled ? "SUSPENDED" : "OFF", "Page hidden."); }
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
