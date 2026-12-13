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
            link.hidden = !(access && (access.viewer || access.manager)) ||
              !!(window.SevtAnnouncements && window.SevtAnnouncements.shortcutHidden());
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
    window.addEventListener("storage", function (event) {
      if (event.key === "sevt.activity.shortcut" || event.key === "sevt.developer.session") {
        roleCheck = 0;
        update();
      }
    });
    setInterval(update, 10000);
    update();
    return { changed: changed, refresh: update, refreshRole: function () {
      roleCheck = 0;
      retryAt = 0;
      if (link) link.hidden = true;
      update();
    } };
  }

  function isLocalPreview() {
    return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === "8765";
  }

  var accessKey = "sevt.developer.session";
  var authEndpoint = "";
  var apiKey = "";
  function configure(endpoint, key) {
    authEndpoint = endpoint;
    apiKey = key;
  }
  function developerSession() {
    try {
      var entry = JSON.parse(localStorage.getItem(accessKey));
      if (entry && Date.parse(entry.expires_at) > Date.now()) return entry.session;
      localStorage.removeItem(accessKey);
    } catch (_) {}
    return "";
  }
  async function request(name, args, getToken, hosted) {
    if (!isLocalPreview() && (name === "sevt_activity_record" || !authEndpoint)) return hosted(name, args);
    var token = await getToken();
    if (!token) throw new Error("The browser's SEVT session is unavailable.");
    var endpoint = isLocalPreview() ? "http://127.0.0.1:8766/rpc/" : authEndpoint + "/rest/v1/rpc/";
    var headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    if (!isLocalPreview()) headers.apikey = apiKey;
    var developer = developerSession();
    if (developer) headers["X-SEVT-Developer-Session"] = developer;
    var reply = await fetch(endpoint + name, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(args || {}),
      signal: AbortSignal.timeout(name === "sevt_developer_github" ? 22000 : 12000)
    });
    var data = reply.status === 204 ? null : await reply.json();
    if (!reply.ok) throw new Error(data && data.message || "Local activity request failed.");
    return data;
  }

  async function unlock(value, getToken) {
    var entry;
    if (isLocalPreview()) {
      entry = await request("sevt_developer_github", { token: value }, getToken);
    } else {
      var session = await getToken();
      if (!session || !authEndpoint) throw new Error("Sign in to SEVT first.");
      var result = await fetch(authEndpoint + "/functions/v1/developer-github", {
        method: "POST",
        headers: { apikey: apiKey, Authorization: "Bearer " + session, "Content-Type": "application/json" },
        body: JSON.stringify({ token: value }),
        signal: AbortSignal.timeout(22000)
      });
      entry = await result.json();
      if (!result.ok) throw new Error(entry.message || "GitHub developer verification is unavailable.");
    }
    if (!entry || !entry.session) return false;
    localStorage.setItem(accessKey, JSON.stringify(entry));
    return true;
  }
  async function lock(getToken) {
    try { await request("sevt_developer_lock", {}, getToken); }
    finally { localStorage.removeItem(accessKey); }
  }
  window.SevtActivity = {
    start: start, request: request, isLocalPreview: isLocalPreview, configure: configure,
    developerSession: developerSession, hasDeveloperSession: function () { return !!developerSession(); },
    unlock: unlock, lock: lock
  };
})();
