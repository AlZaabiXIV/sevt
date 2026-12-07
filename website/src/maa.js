/*
 * SEVT / PLEXLA — Movable AI Assistant 2.0 (MAA) + Adaptive Assistant Window (AAW)
 * Stage 03.4-R2.
 *
 * Desktop primary: press and hold the MIDDLE mouse button (wheel), drag.
 * Desktop secondary: right-button hold for one second, drag.
 * Touchscreen: press and hold for one second, drag.
 * A normal left click / short tap still opens the assistant.
 */
(function () {
  "use strict";
  var HOLD_MS = 1000;
  var MOVE_TOLERANCE = 10;
  var EDGE = 8;
  var VERSION = 2;

  function deviceKey() {
    try { return localStorage.getItem("sevt.deviceKey") || "local"; } catch (e) { return "local"; }
  }
  function storageKey(app) { return "sevt.maa." + app + "." + deviceKey(); }
  function readPos(app) {
    try {
      var raw = localStorage.getItem(storageKey(app));
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || typeof p.x !== "number" || typeof p.y !== "number" || p.v !== VERSION) return null;
      return p;
    } catch (e) { return null; }
  }
  function savePos(app, x, y) {
    try { localStorage.setItem(storageKey(app), JSON.stringify({ x: Math.round(x), y: Math.round(y), v: VERSION, at: Date.now() })); } catch (e) {}
  }
  function viewport() {
    var vv = window.visualViewport;
    return { w: (vv && vv.width) || window.innerWidth, h: (vv && vv.height) || window.innerHeight,
             top: (vv && vv.offsetTop) || 0, left: (vv && vv.offsetLeft) || 0 };
  }
  function clamp(x, y, w, h) {
    var v = viewport();
    return {
      x: Math.min(Math.max(EDGE, x), Math.max(EDGE, v.w - w - EDGE)),
      y: Math.min(Math.max(EDGE, y), Math.max(EDGE, v.h - h - EDGE))
    };
  }

  function positionPanel(el, panel) {
    if (!panel) return;
    var v = viewport();
    var r = el.getBoundingClientRect();
    var pw = Math.min(370, v.w - 16);
    panel.style.position = "fixed";
    panel.style.width = pw + "px";
    panel.style.maxWidth = (v.w - 16) + "px";
    panel.style.overflowY = "auto";
    var left = Math.min(Math.max(EDGE, r.left), Math.max(EDGE, v.w - pw - EDGE));
    panel.style.left = left + "px";
    panel.style.right = "auto";
    // Prefer below; flip above when there is not enough room.
    var availBelow = v.h - r.bottom - 12;
    var availAbove = r.top - 12;
    panel.style.maxHeight = Math.max(220, Math.min(560, Math.max(availBelow, availAbove))) + "px";
    panel.style.top = (r.bottom + 10) + "px";
    panel.style.bottom = "auto";
    var ph = panel.getBoundingClientRect().height;
    if (r.bottom + 10 + ph > v.h - EDGE && availAbove > availBelow) {
      panel.style.top = Math.max(EDGE, r.top - 10 - ph) + "px";
    }
    panel.setAttribute("data-aa", r.top > v.h / 2 ? "above" : "below");
  }

  function bind(el, app) {
    if (!el || el._maaBound) return;
    el._maaBound = true;
    el.setAttribute("data-maa-app", app);
    el.style.touchAction = "none";
    el.style.willChange = "left, top";
    el.title = "Hold the mouse wheel and drag to move · Touch: hold 1 s";
    el.setAttribute("aria-describedby", "");

    var panel = el.querySelector(".sini-panel, .sini-plex-panel");
    var rafPanel = null;
    function queuePanel() {
      if (!panel) return;
      if (rafPanel) cancelAnimationFrame(rafPanel);
      rafPanel = requestAnimationFrame(function () { rafPanel = null; positionPanel(el, panel); });
    }
    if (panel && typeof MutationObserver !== "undefined") {
      new MutationObserver(function () { if (!panel.hidden) queuePanel(); })
        .observe(panel, { attributes: true, attributeFilter: ["hidden", "class"] });
    }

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
      requestAnimationFrame(function () { applyPosition(p.x, p.y); queuePanel(); });
    }
    function begin(x, y, pointerId) {
      var r = el.getBoundingClientRect();
      dragging = true;
      originLeft = r.left; originTop = r.top;
      startX = x; startY = y; moved = false;
      el.classList.add("maa-drag");
      try { if (pointerId != null && el.setPointerCapture) el.setPointerCapture(pointerId); } catch (e) {}
    }
    function move(x, y) {
      if (!dragging) return;
      var dx = x - startX, dy = y - startY;
      if (Math.abs(dx) + Math.abs(dy) > 1) moved = true;
      applyPosition(originLeft + dx, originTop + dy);
      queuePanel();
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
        queuePanel();
      }
      armed = false; dragging = false; moved = false;
      try { if (el.releasePointerCapture) el.releasePointerCapture(0); } catch (e) {}
    }

    // Middle button must not start browser autoscroll.
    el.addEventListener("mousedown", function (e) { if (e.button === 1) { e.preventDefault(); } }, true);
    el.addEventListener("auxclick", function (e) { if (e.button === 1) { e.preventDefault(); e.stopPropagation(); } }, true);

    el.addEventListener("pointerdown", function (e) {
      var isMiddle = e.pointerType === "mouse" && e.button === 1;
      var isRight = e.pointerType === "mouse" && e.button === 2;
      var isTouch = e.pointerType !== "mouse";
      if (isMiddle) {
        // Primary desktop method: move immediately, no hold delay.
        e.preventDefault();
        try { if (el.setPointerCapture) el.setPointerCapture(e.pointerId); } catch (err) {}
        begin(e.clientX, e.clientY, e.pointerId);
        return;
      }
      if (!isRight && !(isTouch && e.button === 0)) return;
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
      if (dragging) { e.preventDefault(); move(e.clientX, e.clientY); return; }
      if (!armed) return;
      if (Math.abs(e.clientX - startX) > MOVE_TOLERANCE || Math.abs(e.clientY - startY) > MOVE_TOLERANCE) {
        armed = false; clearTimeout(holdTimer); holdTimer = null;
      }
    }, true);

    function onUp(e) {
      if (!armed && !dragging) return;
      var wasDrag = dragging;
      finish(true);
      if (wasDrag) { try { e.preventDefault(); e.stopPropagation(); } catch (err) {} }
    }
    el.addEventListener("pointerup", onUp, true);
    el.addEventListener("pointercancel", function () { finish(false); }, true);
    el.addEventListener("lostpointercapture", function () { finish(true); }, true);

    el.addEventListener("click", function (e) {
      if (Date.now() < suppressClickUntil) { e.preventDefault(); e.stopPropagation(); return; }
      // Reposition the adaptive chat window the moment it opens.
      setTimeout(queuePanel, 0);
      setTimeout(queuePanel, 120);
    }, true);

    el.addEventListener("contextmenu", function (e) {
      if (armed || dragging || e.button === 2) e.preventDefault();
    }, true);

    window.addEventListener("blur", function () { finish(false); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) finish(false); else queuePanel(); });
    window.addEventListener("resize", function () {
      var r = el.getBoundingClientRect();
      if (el.style.left && el.style.left !== "auto") applyPosition(r.left, r.top);
      queuePanel();
    });
    window.addEventListener("orientationchange", queuePanel);
    document.addEventListener("fullscreenchange", queuePanel);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", queuePanel);
      window.visualViewport.addEventListener("scroll", queuePanel);
    }

    function ensureReset() {
      var head = el.querySelector(".sini-head, .sini-plex-head");
      if (!head || head.querySelector(".maa-reset")) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "maa-reset";
      b.title = "Reset assistant position";
      b.setAttribute("aria-label", "Reset assistant position");
      b.textContent = "\u2302";
      b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); reset(app); });
      var close = head.querySelector(".sini-x, .sini-plex-x");
      if (close && close.parentNode === head) head.insertBefore(b, close); else head.appendChild(b);
    }
    var mo = (typeof MutationObserver !== "undefined") ? new MutationObserver(ensureReset) : null;
    if (mo) mo.observe(el, { childList: true, subtree: true });
    setTimeout(ensureReset, 300);

    restore();
    el._maaReset = function () { reset(app); };
    el._maaPanel = function () { queuePanel(); };
  }

  function reset(app) {
    try { localStorage.removeItem(storageKey(app)); } catch (e) {}
    var el = document.querySelector('[data-maa-app="' + app + '"]');
    if (!el) return;
    el.classList.remove("maa-drag");
    el.style.left = ""; el.style.top = ""; el.style.right = ""; el.style.bottom = "";
  }

  function scan() {
    var sevt = document.getElementById("siniDock"); if (sevt) bind(sevt, "sevt");
    var plex = document.getElementById("siniPlex"); if (plex) bind(plex, "plexla");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
  else scan();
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
    },
    panel: function (app) {
      var el = document.querySelector('[data-maa-app="' + app + '"]');
      if (!el || !el._maaPanel) return null;
      el._maaPanel();
      var p = el.querySelector(".sini-panel, .sini-plex-panel");
      if (!p || p.hidden) return null;
      var r = p.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height, side: p.getAttribute("data-aa"),
               inView: r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1 };
    }
  };
})();
