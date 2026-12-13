(function () {
  "use strict";
  var popupKey = "sevt.announcements.popups";
  var shortcutKey = "sevt.activity.shortcut";

  function shortcutHidden() { return localStorage.getItem(shortcutKey) === "off"; }
  function bindPopupSetting(input) {
    input.checked = localStorage.getItem(popupKey) !== "off";
    input.addEventListener("change", function () {
      localStorage.setItem(popupKey, input.checked ? "on" : "off");
      if (!input.checked) document.querySelector(".sevt-notice-popup")?.remove();
    });
  }

  function revision(row) { return row.id + ":" + (row.updated_at || ""); }

  var fonts = {
    site: ["Site font", "inherit"],
    serif: ["Serif", "Georgia, serif"],
    mono: ["Monospace", "ui-monospace, monospace"],
    "noto-sans-arabic": ["Noto Sans Arabic", '"Noto Sans Arabic", Tahoma, sans-serif'],
    "noto-naskh-arabic": ["Noto Naskh Arabic", '"Noto Naskh Arabic", "Times New Roman", serif'],
    cairo: ["Cairo", "Cairo, Tahoma, sans-serif"],
    tajawal: ["Tajawal", "Tajawal, Tahoma, sans-serif"],
    amiri: ["Amiri", 'Amiri, "Times New Roman", serif'],
    "plex-arabic": ["IBM Plex Sans Arabic", '"IBM Plex Sans Arabic", Tahoma, sans-serif']
  };
  function fontFamily(font) { return Object.hasOwn(fonts, font) ? fonts[font][1] : ""; }
  function paint(target, message, direction, presentation) {
    var style = presentation || {};
    var hex = /^#[0-9a-f]{6}$/i;
    target.dir = direction === "rtl" ? "rtl" : "ltr";
    target.style.fontFamily = fontFamily(style.font);
    target.style.fontWeight = style.bold === true ? "700" : "";
    target.style.fontSize = Number.isInteger(style.size) && style.size >= 14 && style.size <= 48 ? style.size + "px" : "";
    target.style.color = style.mode === "solid" && hex.test(style.color) ? style.color : "";
    target.classList.toggle("sevt-notice-rainbow", style.mode === "rainbow");
    target.replaceChildren();
    var wordFormats = style.wordFormats || {};
    if (style.mode !== "words" && !Object.keys(wordFormats).length) {
      target.textContent = message;
      return;
    }
    var index = 0;
    message.split(/(\s+)/).forEach(function (token) {
      if (!token || /^\s+$/.test(token)) { target.append(token); return; }
      var color = style.mode === "words" && style.words && style.words[index];
      var format = wordFormats[index++];
      if (!format && !hex.test(color)) { target.append(token); return; }
      var word = document.createElement("span");
      if (hex.test(color)) word.style.color = color;
      if (format) {
        if (format.font) word.style.fontFamily = fontFamily(format.font);
        if (typeof format.bold === "boolean") word.style.fontWeight = format.bold ? "700" : "400";
        if (format.italic === true) word.style.fontStyle = "italic";
        if (format.underline === true) word.style.textDecoration = "underline";
        if (Number.isInteger(format.size) && format.size >= 14 && format.size <= 48) word.style.fontSize = format.size + "px";
      }
      word.textContent = token;
      target.append(word);
    });
  }

  function start(options) {
    var strip = options.strip;
    var track = strip.firstElementChild;
    var rows = [];
    var rendered = "";
    var dismissTimer;
    var busy = false;
    var key = "sevt.announcement.lastRefresh." + options.audience;
    var identity = "";
    var presentSince = 0;
    var checkedClaims = new Set();
    var claiming = false;
    var overlay;
    function presence() {
      var uid = document.hidden ? "" : options.uid();
      if (uid !== identity) {
        identity = uid;
        presentSince = uid ? Date.now() : 0;
        checkedClaims.clear();
        if (overlay) overlay.remove();
      }
    }
    if (window.ResizeObserver) new ResizeObserver(function () {
      document.documentElement.style.setProperty("--sevt-notice-height", strip.getBoundingClientRect().height + "px");
    }).observe(strip);

    async function showNotice(notices) {
      if (!identity || claiming || localStorage.getItem(popupKey) === "off" ||
          document.querySelector(".sevt-notice-popup")) return;
      var next = notices.find(function (row) {
        return !checkedClaims.has(row.id) && Date.parse(row.activated_at || row.starts_at) > presentSince;
      });
      if (!next) return;
      claiming = true;
      var uid = identity;
      var entry = presentSince;
      try {
        var claimed = await options.claim(next.id, new Date(entry).toISOString());
        if (identity !== uid || presentSince !== entry) return;
        checkedClaims.add(next.id);
        if (!claimed || document.hidden || localStorage.getItem(popupKey) === "off" ||
            !rows.some(function (row) { return revision(row) === revision(next) && Date.parse(row.ends_at) > Date.now(); })) return;

        var popup = overlay = document.createElement("aside");
        popup.dataset.noticeRevision = revision(next);
        popup.className = "sevt-notice-popup";
        popup.setAttribute("role", "status");
        var body = document.createElement("p");
        paint(body, next.message, next.direction, next.presentation);
        popup.append(body);
        document.body.appendChild(popup);
        var duration = Math.min(4000, Date.parse(next.ends_at) - Date.now());
        setTimeout(function () { popup.classList.add("removing"); }, Math.max(0, duration - 400));
        setTimeout(function () { popup.remove(); }, Math.max(0, duration));
      } catch (_) {} finally { claiming = false; }
    }
    async function poll() {
      if (busy) return;
      busy = true;
      try {
        var local = window.SevtActivity.isLocalPreview();
        var endpoint = local ? "http://127.0.0.1:8766/rpc/" : options.url + "/rest/v1/rpc/";
        var headers = { "Content-Type": "application/json" };
        if (!local) headers.apikey = options.publicKey;
        var response = await fetch(endpoint + "sevt_announcements_active", {
          method: "POST", headers: headers, body: JSON.stringify({ p_audience: options.audience }),
          signal: AbortSignal.timeout(4500)
        });
        if (response.ok) rows = await response.json();
      } catch (_) {} finally { busy = false; render(); }
    }
    function render() {
      presence();
      var now = Date.now();
      var active = rows.filter(function (row) { return Date.parse(row.starts_at) <= now && Date.parse(row.ends_at) > now; });
      var refresh = active.filter(function (row) { return row.kind === "refresh"; }).at(-1);
      if (refresh && Number(sessionStorage.getItem(key) || 0) < refresh.id && options.canReload()) {
        sessionStorage.setItem(key, String(refresh.id));
        location.reload();
        return;
      }
      var notices = active.filter(function (row) { return row.kind === "notice"; });
      var notice = notices.length ? notices.at(Math.floor(now / 25000) % notices.length) : null;
      var popup = document.querySelector(".sevt-notice-popup");
      if (popup && !notices.some(function (row) { return revision(row) === popup.dataset.noticeRevision; })) popup.remove();
      if (!notice) {
        if (!strip.hidden && !strip.classList.contains("removing")) {
          strip.classList.add("removing");
          dismissTimer = setTimeout(function () { strip.hidden = true; }, 350);
        }
      } else {
        clearTimeout(dismissTimer);
        strip.classList.remove("removing");
        strip.hidden = false;
        var newNotice = rendered !== revision(notice);
        if (newNotice) {
          rendered = revision(notice);
          paint(track, notice.message, notice.direction, notice.presentation);
        }
        var distance = strip.clientWidth + track.scrollWidth;
        track.style.setProperty("--notice-width", strip.clientWidth + "px");
        track.style.setProperty("--notice-speed", Math.max(12, distance / 65) + "s");
        if (newNotice) track.getAnimations().forEach(function (animation) { animation.currentTime = 0; });
      }
      showNotice(notices);
    }
    window.addEventListener("focus", poll);
    document.addEventListener("visibilitychange", function () { presence(); if (!document.hidden) poll(); });
    setInterval(poll, 5000);
    setInterval(render, 1000);
    poll();
    return { refresh: poll, render: render };
  }

  window.SevtAnnouncements = { start: start, paint: paint, fonts: fonts, bindPopupSetting: bindPopupSetting, shortcutHidden: shortcutHidden, shortcutKey: shortcutKey };
})();
