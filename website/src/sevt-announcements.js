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

  function start(options) {
    var strip = options.strip;
    var track = strip.firstElementChild;
    var rows = [];
    var rendered = "";
    var dismissTimer;
    var busy = false;
    var key = "sevt.announcement.lastRefresh." + options.audience;
    var seenKey = "sevt.announcement.popup." + options.audience;
    var seen = new Set(JSON.parse(sessionStorage.getItem(seenKey) || "[]"));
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
      if (!notice || !options.showStrip()) {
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
          track.dir = notice.direction;
          track.textContent = notice.message;
        }
        var distance = strip.clientWidth + track.scrollWidth;
        track.style.setProperty("--notice-width", strip.clientWidth + "px");
        track.style.setProperty("--notice-speed", Math.max(12, distance / 65) + "s");
        if (newNotice) track.getAnimations().forEach(function (animation) { animation.currentTime = 0; });
      }
      if (localStorage.getItem(popupKey) !== "off" && !document.hidden &&
          !document.querySelector(".sevt-notice-popup")) {
        var next = notices.find(function (row) { return !seen.has(revision(row)); });
        if (!next) return;
        seen.add(revision(next));
        sessionStorage.setItem(seenKey, JSON.stringify(Array.from(seen).slice(-50)));
        popup = document.createElement("aside");
        popup.dataset.noticeRevision = revision(next);
        popup.className = "sevt-notice-popup";
        popup.setAttribute("role", "status");
        var body = document.createElement("p");
        body.dir = next.direction;
        body.textContent = next.message;
        function dismiss() { popup.remove(); }
        popup.append(body);
        document.body.appendChild(popup);
        setTimeout(dismiss, Math.max(0, Math.min(15000, Date.parse(next.ends_at) - now)));
      }
    }
    window.addEventListener("focus", poll);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) poll(); });
    setInterval(poll, 5000);
    setInterval(render, 1000);
    poll();
    return { refresh: poll, render: render };
  }

  window.SevtAnnouncements = { start: start, bindPopupSetting: bindPopupSetting, shortcutHidden: shortcutHidden, shortcutKey: shortcutKey };
})();
