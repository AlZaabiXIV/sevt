(function () {
  "use strict";
  var byId = function (id) { return document.getElementById(id); };
  var pageNames = { home: "SEVT Home", gps: "GPS", media: "Media", car: "EV Car", assistant: "AI Assist", settings: "Settings", plexla: "PLEXLA", dashboard: "Vehicle dashboard", weather: "Weather" };
  var source = null;
  if (!source && window.supabase) source = window.supabase.createClient("https://hambdrilihbarknynxic.supabase.co", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE");
  var status = byId("connection");
  if (source && window.SevtActivity.hasDeveloperSession()) {
    window.SevtActivity.configure(source.supabaseUrl, source.supabaseKey);
  }
  if (window.SevtActivity.isLocalPreview()) {
    connector = "";
    byId("networkStatus").textContent = "IP and bandwidth require the monitored Plex connector. Local activity uses the isolated test database.";
  }
  if (!source) { status.textContent = "Account service unavailable."; return; }

  var historyPage = 0;
  var historySize = 10;
  var snapshot = null;
  var snapshotAt = 0;
  var identity = "";
  var signedSession = null;
  var refreshing = false;
  var access = null;
  var nextNetwork = 0;
  var networkPending = false;
  var connector = (window.SEVT_CONNECTOR_CONFIG || {}).endpoint || "";
  if (!/^https:\/\//i.test(connector)) connector = "";
  function element(tag, text, cls) {
    var node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function clock(seconds) {
    var value = Math.max(0, Math.floor(seconds));
    return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
  }
  function description(row) {
    if (!row.media) return "Using " + (pageNames[row.page] || row.page);
    return ({ playing: "Playing", paused: "Paused", buffering: "Buffering" }[row.playback] || "Opened") + " " + row.media;
  }
  function renderHistory() {
    var query = byId("historyFilter").value.trim().toLowerCase();
    var rows = snapshot.recent.filter(function (row) {
      return !query || (row.username + " " + (pageNames[row.page] || row.page) + " " + description(row)).toLowerCase().includes(query);
    });
    var lastPage = Math.max(0, Math.ceil(rows.length / historySize) - 1);
    historyPage = Math.max(0, Math.min(historyPage, lastPage));
    var start = historyPage * historySize;
    var end = Math.min(start + historySize, rows.length);
    byId("historyPrevious").disabled = historyPage === 0;
    byId("historyNext").disabled = historyPage === lastPage;
    var summary = rows.length ? (start + 1) + "–" + end + " of " + rows.length : "0 results";
    if (byId("historyPageStatus").textContent !== summary) byId("historyPageStatus").textContent = summary;
    byId("historyRows").replaceChildren.apply(byId("historyRows"), rows.slice(start, end).map(function (entry) {
      var row = element("tr");
      var time = element("time", new Date(entry.occurred_at).toLocaleString());
      time.dateTime = entry.occurred_at;
      var dateCell = element("td");
      dateCell.append(time);
      row.append(dateCell, element("td", entry.username), element("td", pageNames[entry.page] || entry.page), element("td", description(entry)));
      return row;
    }));
    byId("historyEmpty").hidden = rows.length > 0;
  }
  function renderLive() {
    if (!snapshot || byId("dashboard").hidden) return;
    var rows = snapshot.active;
    byId("accounts").textContent = new Set(rows.map(function (row) { return row.user_id; })).size;
    byId("sessions").textContent = rows.length;
    byId("streams").textContent = rows.filter(function (row) { return row.playback === "playing"; }).length;
    byId("gps").textContent = rows.filter(function (row) { return row.page === "gps"; }).length;
    var counts = {};
    var cards = rows.map(function (row) {
      counts[row.page] = (counts[row.page] || 0) + 1;
      var card = element("li");
      card.append(element("strong", row.username), element("div", description(row)), element("div", pageNames[row.page] || row.page, "session-meta"));
      if (row.media && Number.isFinite(row.position_seconds)) {
        var position = row.position_seconds;
        if (row.playback === "playing") {
          position += Math.max(0, Math.min(10, (Date.parse(snapshot.generated_at) - Date.parse(row.seen_at) + performance.now() - snapshotAt) / 1000));
        }
        if (row.duration_seconds) {
          position = Math.min(position, row.duration_seconds);
          var progress = element("progress");
          progress.max = row.duration_seconds;
          progress.value = position;
          progress.setAttribute("aria-label", "Playback progress");
          card.append(progress);
        }
        card.append(element("div", clock(position) + (row.duration_seconds ? " / " + clock(row.duration_seconds) : ""), "session-meta"));
      }
      return card;
    });
    byId("activeList").replaceChildren.apply(byId("activeList"), cards.length ? cards : [element("li", "No active sessions.", "muted")]);
    var bars = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).map(function (key) {
      var bar = element("li", (pageNames[key] || key) + " · " + counts[key]);
      var meter = element("meter");
      meter.max = rows.length;
      meter.value = counts[key];
      meter.setAttribute("aria-label", pageNames[key] || key);
      bar.append(meter);
      return bar;
    });
    byId("pageBars").replaceChildren.apply(byId("pageBars"), bars.length ? bars : [element("li", "No feature activity.", "muted")]);
  }
  function networkBytes(value) {
    if (value >= 1048576) return (value / 1048576).toFixed(1) + " MiB";
    if (value >= 1024) return (value / 1024).toFixed(1) + " KiB";
    return value + " B";
  }
  async function refreshNetwork(session) {
    if (networkPending || !connector || Date.now() < nextNetwork) return;
    nextNetwork = Date.now() + 10000;
    networkPending = true;
    try {
      var response = await fetch(connector.replace(/\/$/, "") + "/activity/network", {
        headers: { Authorization: "Bearer " + session.access_token,
          "X-SEVT-Developer-Session": window.SevtActivity.developerSession() }
      });
      if (!response.ok) throw new Error("Network metrics unavailable");
      var data = await response.json();
      if (identity !== session.user.id || !access || !access.viewer || !snapshot || !snapshot.capture) return;
      var names = new Map(snapshot.active.map(function (row) { return [row.user_id, row.username]; }));
      var rows = data.rows.map(function (row) {
        var item = element("li");
        item.append(element("strong", names.get(row.user_id) || "Recent connector session"),
          element("div", (row.ip || "Client IP unavailable") + " · Server sent " + networkBytes(row.sent) + " · Server received " + networkBytes(row.received), "session-meta"),
          element("div", "Last request " + new Date(row.seen_at).toLocaleTimeString(), "session-meta"));
        return item;
      });
      byId("networkStatus").textContent = data.enabled ? "Connector payload totals for the last hour." : "Connector network measurement is off.";
      byId("networkList").hidden = !rows.length;
      byId("networkList").replaceChildren.apply(byId("networkList"), rows);
    } catch (_) {
      if (identity !== session.user.id) return;
      byId("networkStatus").textContent = "Connector measurements unavailable.";
      byId("networkList").hidden = true;
      byId("networkList").replaceChildren();
    } finally { networkPending = false; }
  }
  function clearDashboard() {
    snapshot = null;
    byId("dashboard").hidden = true;
    nextNetwork = 0;
    byId("networkList").hidden = true;
    ["activeList", "historyRows", "pageBars", "networkList"].forEach(function (id) { byId(id).replaceChildren(); });
  }
  async function call(name, params) {
    return window.SevtActivity.request(name, params, function () {
      return signedSession && signedSession.user.id === identity ? signedSession.access_token : "";
    }, async function (rpc, args) {
      var result = await source.rpc(rpc, args || {});
      if (result.error) throw result.error;
      return result.data;
    });
  }
  async function refresh() {
    if (refreshing || document.hidden) return;
    refreshing = true;
    try {
      var current = (await source.auth.getSession()).data.session;
      var uid = current && current.user.id;
      signedSession = current;
      if (uid !== identity) {
        clearDashboard();
        access = null;
        byId("manager").hidden = true;
        identity = uid;
      }
      if (!uid) { status.textContent = "Sign in to SEVT to open this dashboard."; return; }
      var permissions = await call("sevt_activity_access_status");
      if (identity !== uid) return;
      byId("dashboardTitle").textContent = permissions && permissions.username ? permissions.username + " — Dashboard" : "Activity Dashboard";
      byId("manager").hidden = !(permissions && permissions.manager);
      if (permissions && permissions.manager && (!access || access.assigned_username !== permissions.assigned_username || access.capture !== permissions.capture)) {
        byId("accountName").value = permissions.assigned_username || "";
        byId("capture").checked = permissions.capture;
      }
      access = permissions;
      if (!permissions || !permissions.viewer) {
        clearDashboard();
        status.textContent = permissions && permissions.manager ? "Assign dashboard access to the account you want to use." :
          window.SevtActivity.hasDeveloperSession() ? "This account does not have activity dashboard access." :
          "Developer mode is required. Open Settings → About in SEVT to activate it.";
        return;
      }
      var data = await call("sevt_activity_snapshot");
      if (identity !== uid) return;
      snapshot = data;
      snapshotAt = performance.now();
      byId("dashboard").hidden = false;
      status.textContent = data.capture ? "Live · updates every 3 seconds" : "Activity collection is off.";
      renderLive();
      renderHistory();
      if (data.capture) refreshNetwork(current);
      else {
        byId("networkStatus").textContent = "Network measurement is off.";
        byId("networkList").hidden = true;
        byId("networkList").replaceChildren();
      }
    } catch (error) {
      clearDashboard();
      status.textContent = window.SevtActivity.isLocalPreview()
        ? "Local activity unavailable. " + (error.message || "Check the local service.")
        : "Activity data is currently unavailable.";
    } finally { refreshing = false; }
  }

  byId("historyFilter").addEventListener("input", function () {
    historyPage = 0;
    if (snapshot) renderHistory();
  });
  byId("historySizes").addEventListener("click", function (event) {
    var button = event.target.closest("button[data-size]");
    if (!button || Number(button.dataset.size) === historySize) return;
    historySize = Number(button.dataset.size);
    historyPage = 0;
    byId("historySizes").querySelectorAll("button").forEach(function (choice) {
      choice.setAttribute("aria-pressed", String(choice === button));
    });
    if (snapshot) renderHistory();
  });
  byId("historyPrevious").addEventListener("click", function () {
    historyPage--;
    if (snapshot) renderHistory();
  });
  byId("historyNext").addEventListener("click", function () {
    historyPage++;
    if (snapshot) renderHistory();
  });
  byId("accessForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!access || !access.manager) return;
    var button = event.currentTarget.querySelector("button");
    button.disabled = true;
    try {
      await call("sevt_activity_configure", {
        p_username: byId("accountName").value.trim() || null,
        p_capture: byId("capture").checked
      });
      byId("accessResult").textContent = "Activity settings saved.";
      await refresh();
    } catch (error) { byId("accessResult").textContent = error.message || "Could not save activity settings."; }
    finally { button.disabled = false; }
  });
  source.auth.onAuthStateChange(function (_event, session) {
    if ((session && session.user.id) !== identity) {
      identity = "";
      signedSession = null;
      access = null;
      clearDashboard();
      byId("manager").hidden = true;
      byId("dashboardTitle").textContent = "Activity Dashboard";
      setTimeout(refresh, 0);
    }
  });
  document.addEventListener("visibilitychange", refresh);
  setInterval(refresh, 3000);
  setInterval(renderLive, 1000);
  refresh();
})();
