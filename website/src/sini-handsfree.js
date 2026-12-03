/* SINI hands-free engine — shared by SEVT and PLEXLA.
 * Uses the browser's on-device speech recognition (processLocally) only.
 * If the browser cannot run recognition locally, the feature reports itself
 * unsupported and Tap to Talk remains the fallback. No continuous cloud
 * standby streaming is performed. */
(function (global) {
  "use strict";
  var SR = global.SpeechRecognition || global.webkitSpeechRecognition;
  var KEY = "sevt.siniHands";
  var DEFAULTS = { enabled: false, continuous: true, timeout: 15 };
  var VALID = [5, 10, 15, 20, 25, 30, 60, 120];
  var state = "DISABLED", convActive = false, prefs = loadPrefs();
  var rec = null, running = false, stopping = false, fatal = false;
  var owner = null, deadline = 0, timer = null, lastWake = 0, lastFinal = "", lastFinalAt = 0;
  var opts = {}, cap = { supported: false, reason: "Not initialized", model: "" };
  var testUntil = 0, restarts = [], backoffTimer = null, submitToken = 0, gen = 0;

  var LABELS = {
    DISABLED: "Wake word off",
    UNAVAILABLE: "Wake word unavailable",
    REQUESTING_PERMISSION: "Microphone permission…",
    INITIALIZING: "Starting wake detection…",
    WAKE_STANDBY: "Ready for \u201cHey, Sini!\u201d",
    ACTIVATING: "Activating\u2026",
    LISTENING: "Listening\u2026",
    PROCESSING: "Processing\u2026",
    EXECUTING: "Executing\u2026",
    FOLLOW_UP: "Listening for follow-up\u2026",
    RETURNING: "Returning to standby\u2026",
    ERROR: "Microphone problem",
    SUSPENDED: "Paused"
  };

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
  function setState(s, detail) {
    state = s;
    if (opts.onState) try { opts.onState(s, { label: LABELS[s] || s, detail: detail || "", cap: cap, conv: convActive, prefs: prefs }); } catch (e) {}
  }
  var actx = null;
  function fallbackSound(kind) {
    var cfg = { enabled: true, activation: true, deactivation: true, error: true, volume: 65 };
    try { var j = JSON.parse(localStorage.getItem("sevt.siniAudio") || "null"); if (j) cfg = Object.assign(cfg, j); } catch (e) {}
    if (!cfg.enabled || !cfg[kind]) return;
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === "suspended") actx.resume().catch(function () {});
      var patterns = { activation: [[440,0],[554,.10],[698,.20]], deactivation: [[698,0],[554,.10],[440,.20]], error: [[330,0],[247,.14]] };
      var seq = patterns[kind] || patterns.activation;
      var vol = Math.max(0, Math.min(100, Number(cfg.volume))) / 100 * 0.16;
      var t0 = actx.currentTime + 0.01;
      seq.forEach(function (st) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = "sine"; o.frequency.value = st[0];
        var start = t0 + st[1], end = start + (kind === "error" ? 0.12 : 0.16);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(g); g.connect(actx.destination); o.start(start); o.stop(end + 0.02);
      });
    } catch (e) {}
  }
  function sound(kind) { if (opts.playSound) { try { opts.playSound(kind); return; } catch (e) {} } fallbackSound(kind); }
  function now() { return Date.now(); }
  function visible() { return !document.hidden; }
  function permissionState() {
    try {
      if (navigator.permissions && navigator.permissions.query) return navigator.permissions.query({ name: "microphone" }).then(function (p) { return p.state; }).catch(function () { return "prompt"; });
    } catch (e) {}
    return Promise.resolve("prompt");
  }
  function detect() {
    if (!SR) { cap = { supported: false, reason: "Speech recognition is not available in this browser.", model: "" }; return Promise.resolve(cap); }
    var available = typeof SR.available === "function" ? SR.available({ langs: ["en-US"], processLocally: true }) : null;
    if (!available) { cap = { supported: false, reason: "This browser does not expose on-device recognition (processLocally).", model: "" }; return Promise.resolve(cap); }
    return Promise.resolve(available).then(function (a) {
      if (a === "available") { cap = { supported: true, reason: "On-device recognition is available.", model: a }; return cap; }
      cap = { supported: false, reason: "On-device model is " + (a || "unavailable") + ". Wake detection stays off.", model: String(a || "") };
      return cap;
    }).catch(function () {
      cap = { supported: false, reason: "On-device recognition could not be queried.", model: "" };
      return cap;
    });
  }

  function wakeMatch(text) {
    var t = String(text || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
    if (!t) return null;
    var m = t.match(/^(hey|hi|ok|okay|hello)\s+(sini|siney|sunny|cini|cinny|seeny|see nee|see knee|sinee|sini\.)\b(.*)$/);
    if (!m) return null;
    return { rest: (m[3] || "").trim() };
  }
  function stopPhrase(text) {
    return /^(stop listening|that'?s all|thank you sini|go to standby|standby|dismiss|that is all)\s*$/i.test(String(text || "").trim());
  }

  function armTimer() {
    pauseTimer();
    if (!convActive) return;
    deadline = now() + prefs.timeout * 1000;
    timer = setInterval(function () {
      if (!convActive || state !== "FOLLOW_UP" && state !== "LISTENING") return;
      if (now() >= deadline) endConversation("timeout");
    }, 250);
  }
  function pauseTimer() {
    if (timer) { clearInterval(timer); timer = null; }
    deadline = 0;
  }
  function beginConversation() {
    if (convActive) return;
    convActive = true;
    setState("ACTIVATING");
    sound("activation");
    setState("LISTENING");
  }
  function endConversation(reason) {
    if (!convActive) return;
    convActive = false;
    pauseTimer();
    setState("RETURNING");
    sound("deactivation");
    setTimeout(function () {
      if (!convActive && prefs.enabled && cap.supported && !owner) setState("WAKE_STANDBY");
    }, 350);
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
        if (prefs.continuous) {
          setState("FOLLOW_UP");
          armTimer();
        } else endConversation("completed");
      });
    } else {
      if (prefs.continuous) { setState("FOLLOW_UP"); armTimer(); }
      else endConversation("completed");
    }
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
  function onResult(e) {
    if (owner) return;
    pauseTimer();
    var text = resultsToText(e);
    var fin = finalText(e);
    if (state === "WAKE_STANDBY" || state === "ACTIVATING" || state === "RETURNING") {
      var w = wakeMatch(text);
      if (w) {
        if (now() - lastWake < 2500) return;
        lastWake = now();
        if (testUntil) {
          testUntil = 0;
          if (opts.onState) try { opts.onState("TEST_OK", { label: "Recognized \u201cHey, Sini!\u201d", detail: "Test only — no command was executed.", cap: cap, conv: false, prefs: prefs }); } catch (err) {}
          if (!prefs.enabled) setTimeout(stopRec, 1200);
          return;
        }
        beginConversation();
        if (fin && w.rest) submit(w.rest);
        else armTimer();
        return;
      }
      if (state === "WAKE_STANDBY") return;
    }
    if (state === "LISTENING" || state === "FOLLOW_UP" || state === "ACTIVATING") {
      if (!fin) return;
      if (fin === lastFinal && now() - lastFinalAt < 1500) return;
      lastFinal = fin; lastFinalAt = now();
      var cmd = fin;
      var w2 = wakeMatch(cmd);
      if (w2) cmd = w2.rest;
      if (!cmd) { armTimer(); return; }
      if (stopPhrase(cmd)) { endConversation("user-stop"); return; }
      submit(cmd);
    }
  }
  function onError(e) {
    var code = (e && e.error) || "";
    if (code === "aborted" || code === "no-speech") return;
    if (/not-allowed|service-not-allowed|audio-capture/.test(code)) {
      fatal = true;
      setState("ERROR", code === "not-allowed" ? "Microphone permission is blocked." : "Microphone is unavailable.");
      sound("error");
      stopRec();
      return;
    }
    setState("ERROR", "Recognition error: " + code);
    if (opts.playSound && !convActive) sound("error");
  }
  function scheduleRestart(delay) {
    clearTimeout(backoffTimer);
    backoffTimer = setTimeout(function () {
      if (prefs.enabled && cap.supported && !owner && visible() && !fatal) startRec();
    }, delay || 350);
  }
  function onEnd() {
    running = false;
    if (stopping) { stopping = false; return; }
    if (owner) return;
    if (convActive) {
      // The engine ended mid-conversation: recover once, quietly.
      scheduleRestart(250);
      return;
    }
    var t = now(); restarts.push(t);
    restarts = restarts.filter(function (x) { return t - x < 10000; });
    if (restarts.length > 5) { setState("ERROR", "Recognition keeps stopping; wake detection paused."); return; }
    setState("WAKE_STANDBY");
    scheduleRestart(restarts.length > 2 ? 2000 : 300);
  }
  function startRec() {
    if (!prefs.enabled || !cap.supported || owner || fatal) return;
    if (!SR) return;
    stopRec(true);
    try {
      rec = new SR();
      rec.lang = "en-US";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      try { rec.processLocally = true; } catch (e) {}
      var g = ++gen;
      rec.onstart = function () { if (g !== gen) return; running = true; setState(convActive ? "FOLLOW_UP" : "WAKE_STANDBY"); };
      rec.onresult = function (e) { if (g !== gen) return; onResult(e); };
      rec.onerror = function (e) { if (g !== gen) return; onError(e); };
      rec.onend = function () { if (g !== gen) return; onEnd(); };
      rec.onspeechstart = function () { if (g !== gen) return; pauseTimer(); };
      setState("INITIALIZING");
      rec.start();
    } catch (e) {
      setState("ERROR", "Wake detection could not start.");
      scheduleRestart(3000);
    }
  }
  function stopRec(silent) {
    gen++;
    if (!rec) return;
    stopping = true;
    try { rec.abort(); } catch (e) { try { rec.stop(); } catch (e2) {} }
    rec = null;
    running = false;
    if (!silent) setState(prefs.enabled ? "SUSPENDED" : "DISABLED");
  }

  function enable(on) {
    prefs.enabled = !!on; savePrefs();
    if (!on) { endConversation("disable"); stopRec(); pauseTimer(); setState("DISABLED"); return Promise.resolve(false); }
    return detect().then(function (c) {
      if (!c.supported) { prefs.enabled = false; savePrefs(); setState("UNAVAILABLE", c.reason); return false; }
      return permissionState().then(function (p) {
        if (p === "denied") { setState("ERROR", "Microphone permission is blocked."); return false; }
        setState("INITIALIZING");
        startRec();
        return true;
      });
    });
  }

  var api = {
    detect: detect,
    cap: function () { return cap; },
    getPrefs: function () { return { enabled: prefs.enabled, continuous: prefs.continuous, timeout: prefs.timeout }; },
    status: function () { return { state: state, label: LABELS[state] || state, conv: convActive, prefs: this.getPrefs(), cap: cap }; },
    setPrefs: function (p) {
      p = p || {};
      if (typeof p.enabled === "boolean") { enable(p.enabled); }
      if (typeof p.continuous === "boolean") prefs.continuous = p.continuous;
      if (p.timeout != null) { var t = Number(p.timeout); if (VALID.indexOf(t) !== -1) prefs.timeout = t; }
      savePrefs();
      if (convActive && state === "FOLLOW_UP") armTimer();
      return this.getPrefs();
    },
    startTest: function (ms) {
      testUntil = now() + (ms || 12000);
      var begin = function () {
        if (!running) {
          if (!cap.supported) { detect().then(function (c) { if (c.supported) startRec(); else if (opts.onState) try { opts.onState("UNAVAILABLE", { label: c.reason, detail: "Wake-word test unavailable.", cap: c, conv: false, prefs: prefs }); } catch (e) {} }); return; }
          startRec();
        }
        if (opts.onState) try { opts.onState("TEST_READY", { label: "Say \u201cHey, Sini!\u201d now", detail: "Test only — commands are ignored.", cap: cap, conv: false, prefs: prefs }); } catch (e) {}
      };
      begin();
      setTimeout(function () { testUntil = 0; if (!prefs.enabled && !convActive) stopRec(); }, ms || 12000);
    },
    startTestStop: function () { testUntil = 0; if (!prefs.enabled) stopRec(); },
    claim: function (who) {
      owner = who || "tap";
      pauseTimer();
      stopRec(true);
      setState("SUSPENDED", "Microphone handed to " + owner + ".");
    },
    release: function (who) {
      if (owner && who && owner !== who) return;
      owner = null;
      if (prefs.enabled && cap.supported && !fatal && !document.hidden) scheduleRestart(250);
      else if (!prefs.enabled) setState("DISABLED");
    },
    stopConversation: function (reason) { endConversation(reason || "manual"); },
    shutdown: function (label) {
      endConversation("shutdown");
      pauseTimer(); stopRec(true); owner = null;
      setState("SUSPENDED", label || "Signed out.");
    },
    isConversationActive: function () { return convActive; },
    validTimeouts: VALID.slice()
  };

  // Visibility and permission changes.
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { pauseTimer(); stopRec(true); setState(prefs.enabled ? "SUSPENDED" : "DISABLED", "Page hidden."); }
    else if (prefs.enabled && !owner) startRec();
  });
  try {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: "microphone" }).then(function (p) {
        p.onchange = function () {
          if (p.state === "denied") { fatal = true; endConversation("permission"); stopRec(); setState("ERROR", "Microphone permission was revoked."); }
          else if (p.state === "granted" && prefs.enabled && !owner) startRec();
        };
      }).catch(function () {});
    }
  } catch (e) {}

  api.init = function (options) {
    opts = options || {};
    detect().then(function (c) {
      if (!prefs.enabled) { setState("DISABLED"); return; }
      if (!c.supported) { setState("UNAVAILABLE", c.reason); return; }
      permissionState().then(function (p) {
        if (p === "denied") { setState("ERROR", "Microphone permission is blocked."); return; }
        startRec();
      });
    });
  };
  global.SiniHandsFree = api;
})(window);
