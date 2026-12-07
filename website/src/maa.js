/*
 * SEVT / PLEXLA — Movable AI Assistant (MAA)
 * Stage 03.4-R1.
 *
 * The floating assistant launcher stays fully functional:
 *   - normal left click / short tap  -> opens the assistant (unchanged)
 *   - right-button press & hold 1 s  -> drag mode (desktop)
 *   - touch press & hold 1 s         -> drag mode (Tesla / phone / tablet)
 *
 * Position is stored per device and per application so moving the assistant on
 * the Tesla never moves it on the Main PC, and PLEXLA never overwrites SEVT.
 */
(function () {
  "use strict";
  var HOLD_MS = 1000;
  var MOVE_TOLERANCE = 10;      // px of pre-activation drift before cancelling
  var EDGE = 8;                 // viewport margin
  var VERSION = 1;

  function deviceKey() {
    try { return localStorage.getItem("sevt.deviceKey") || "local"; } catch (e) { return "local"; }
  }
  function storageKey(app) {
    return "sevt.maa." + app + "." + deviceKey();
  }
  function readPos(app) {
    try {
      var raw = localStorage.getItem(storageKey(app));
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || typeof p.x !== "number" || typeof p.y !== "number") return null;
      if (p.v !== VERSION) return null;
      return p;
    } catch (e) { return null; }
  }
  function savePos(app, x, y) {
    try {
      localStorage.setItem(storageKey(app), JSON.stringify({ x: Math.round(x), y: Math.round(y), v: VERSION, at: Date.now() }));
    } catch (e) {}
  }
  function viewport() {
    var vv = window.visualViewport;
    return { w: (vv && vv.width) || window.innerWidth, h: (vv && vv.height) || window.innerHeight };
  }
  function clamp(x, y, w, h) {
    var v = viewport();
    var maxX = Math.max(EDGE, v.w - w - EDGE);
    var maxY = Math.max(EDGE, v.h - h - EDGE);
    return {
      x: Math.min(Math.max(EDGE, x), maxX),
      y: Math.min(Math.max(EDGE, y), maxY)
    };
  }

  function bind(el, app) {
    if (!el || el._maaBound) return;
    el._maaBound = true;
    el.setAttribute("data-maa-app", app);
    el.style.touchAction = "none";
    el.style.willChange = "left, top";

    var armed = false;
    var dragging = false;
    var holdTimer = null;
    var startX = 0, startY = 0;
    var originLeft = 0, originTop = 0;
    var moved = false;
    var suppressClickUntil = 0;

    function applyPosition(left, top) {
      var r = el.getBoundingClientRect();
      var c = clamp(left, top, r.width, r.height);
      el.style.left = c.x + "px";
      el.style.top = c.y + "px";
      el.style.right = "auto";
      el.style.bottom = "auto";
      return c;
    }

    function restore() {
      var p = readPos(app);
      if (!p) return;
      // Wait for layout so the launcher has real dimensions.
      requestAnimationFrame(function () { applyPosition(p.x, p.y); });
    }

    function begin(x, y, pointerId) {
      var r = el.getBoundingClientRect();
      dragging = true;
      originLeft = r.left;
      originTop = r.top;
      startX = x;
      startY = y;
      moved = false;
      el.classList.add("maa-drag");
      try { if (pointerId != null && el.setPointerCapture) el.setPointerCapture(pointerId); } catch (e) {}
    }

    function move(x, y) {
      if (!dragging) return;
      var dx = x - startX, dy = y - startY;
      if (Math.abs(dx) + Math.abs(dy) > 1) moved = true;
      applyPosition(originLeft + dx, originTop + dy);
    }

    function finish(save) {
      clearTimeout(holdTimer); holdTimer = null;
      if (dragging) {
        el.classList.remove("maa-drag");
        if (moved && save) {
          var r = el.getBoundingClientRect();
          savePos(app, r.left, r.top);
        }
        suppressClickUntil = Date.now() + 450;
      }
      armed = false;
      dragging = false;
      moved = false;
      try { if (el.releasePointerCapture) el.releasePointerCapture(0); } catch (e) {}
    }

    el.addEventListener("pointerdown", function (e) {
      var isRight = e.pointerType === "mouse" && e.button === 2;
      var isTouch = e.pointerType !== "mouse";
      if (!isRight && !(isTouch && e.button === 0)) return; // left mouse click untouched
      armed = true;
      startX = e.clientX; startY = e.clientY;
      var pointerId = e.pointerId;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(function () {
        if (!armed) return;
        begin(e.clientX, e.clientY, pointerId);
      }, HOLD_MS);
    }, true);

    el.addEventListener("pointermove", function (e) {
      if (dragging) {
        e.preventDefault();
        move(e.clientX, e.clientY);
        return;
      }
      if (!armed) return;
      if (Math.abs(e.clientX - startX) > MOVE_TOLERANCE || Math.abs(e.clientY - startY) > MOVE_TOLERANCE) {
        // The pointer left the launcher before the hold completed: treat it as
        // an ordinary gesture (scroll / swipe), not a drag.
        armed = false; clearTimeout(holdTimer); holdTimer = null;
      }
    }, true);

    function onUp(e) {
      if (!armed && !dragging) return;
      var wasDrag = dragging;
      finish(true);
      if (wasDrag) {
        try { e.preventDefault(); e.stopPropagation(); } catch (err) {}
      }
    }
    el.addEventListener("pointerup", onUp, true);
    el.addEventListener("pointercancel", function (e) { finish(false); }, true);
    el.addEventListener("lostpointercapture", function () { finish(true); }, true);

    el.addEventListener("click", function (e) {
      if (Date.now() < suppressClickUntil) {
        e.preventDefault(); e.stopPropagation();
      }
    }, true);

    // Suppress the native context menu only on the assistant launcher while a
    // right-button interaction is in progress. The rest of the app is untouched.
    el.addEventListener("contextmenu", function (e) {
      if (armed || dragging || e.button === 2) { e.preventDefault(); }
    }, true);

    window.addEventListener("blur", function () { finish(false); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) finish(false); });
    window.addEventListener("resize", function () {
      var r = el.getBoundingClientRect();
      if (el.style.left && el.style.left !== "auto") applyPosition(r.left, r.top);
    });

    // Reset control inside the assistant panel.
    function ensureReset() {
      var head = el.querySelector(".sini-head, .sini-plex-head");
      if (!head || head.querySelector(".maa-reset")) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "maa-reset";
      b.title = "Reset assistant position";
      b.setAttribute("aria-label", "Reset assistant position");
      b.textContent = "\u2302";
      b.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation();
        reset(app);
      });
      var close = head.querySelector(".sini-x, .sini-plex-x");
      if (close && close.parentNode === head) head.insertBefore(b, close);
      else head.appendChild(b);
    }
    var mo = (typeof MutationObserver !== "undefined") ? new MutationObserver(ensureReset) : null;
    if (mo) mo.observe(el, { childList: true, subtree: true });
    setTimeout(ensureReset, 300);

    restore();
    el._maaReset = function () { reset(app); };
  }

  function reset(app) {
    try { localStorage.removeItem(storageKey(app)); } catch (e) {}
    var el = document.querySelector('[data-maa-app="' + app + '"]');
    if (!el) return;
    el.classList.remove("maa-drag");
    el.style.left = "";
    el.style.top = "";
    el.style.right = "";
    el.style.bottom = "";
  }

  function scan() {
    var sevt = document.getElementById("siniDock");
    if (sevt) bind(sevt, "sevt");
    var plex = document.getElementById("siniPlex");
    if (plex) bind(plex, "plexla");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scan);
  } else {
    scan();
  }
  if (typeof MutationObserver !== "undefined" && document.body) {
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  }
  setInterval(scan, 1500);

  window.SEVT_MAA = {
    bind: bind,
    reset: reset,
    resetAll: function () { reset("sevt"); reset("plexla"); },
    position: function (app) {
      var el = document.querySelector('[data-maa-app="' + app + '"]');
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    }
  };
})();
