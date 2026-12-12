(function () {
  "use strict";

  function sessionId() {
    var key = "sevt.activity.session";
    try {
      var id = sessionStorage.getItem(key);
      if (!id) {
        id = crypto.randomUUID();
        sessionStorage.setItem(key, id);
      }
      return id;
    } catch (_) { return crypto.randomUUID(); }
  }

  function start(options) {
    var id = sessionId();
    var link = options.link;
    var identity = "";
    var roleCheck = 0;
    var retryAt = 0;
    var busy = false;
    var queued = false;
    var timer;
    function canReport() { return !document.hidden || options.activeWhenHidden && options.activeWhenHidden(); }
    async function update() {
      var uid = options.uid();
      if (link && uid !== identity) link.hidden = true;
      if (!canReport() || !uid || uid === identity && Date.now() < retryAt) return;
      if (busy) { queued = true; return; }
      busy = true;
      try {
        if (uid !== identity || Date.now() >= roleCheck) {
          identity = uid;
          roleCheck = Date.now() + 60000;
          if (link) {
            var access = await options.request("sevt_activity_access_status", {});
            if (options.uid() !== uid) return;
            link.hidden = !(access && (access.viewer || access.manager));
          }
        }
        if (options.uid() === uid && canReport()) {
          await options.request("sevt_activity_record", Object.assign({ p_session: id }, options.state()));
        }
      } catch (_) {
        // Back off when the optional backend is unavailable.
        retryAt = Date.now() + 60000;
      } finally {
        busy = false;
        if (queued) {
          queued = false;
          update();
        }
      }
    }
    function changed() {
      clearTimeout(timer);
      timer = setTimeout(update, 1100);
    }
    document.addEventListener("visibilitychange", update);
    window.addEventListener("pageshow", update);
    window.addEventListener("online", update);
    setInterval(update, 10000);
    update();
    return { changed: changed, refresh: update };
  }

  function isLocalPreview() {
    return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === "8765";
  }

  async function request(name, args, getToken, hosted) {
    if (!isLocalPreview()) return hosted(name, args);
    var token = await getToken();
    if (!token) throw new Error("The browser's SEVT session is unavailable.");
    var reply = await fetch("http://127.0.0.1:8766/rpc/" + name, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(args || {}),
      signal: AbortSignal.timeout(12000)
    });
    var data = await reply.json();
    if (!reply.ok) throw new Error(data && data.message || "Local activity request failed.");
    return data;
  }

  window.SevtActivity = { start: start, request: request, isLocalPreview: isLocalPreview };
})();
