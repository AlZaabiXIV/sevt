(async function () {
  "use strict";

  var usagePage = document.currentScript && document.currentScript.dataset.activity;
  var voice = window.SevtPhoneVoice;
  if (!voice || !window.supabase) return;
  var endpoint = "https://hambdrilihbarknynxic.supabase.co";
  var publicKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE";
  var client = window.supabase.createClient(endpoint, publicKey);
  var session = (await client.auth.getSession()).data.session;
  if (!session) return;
  var uid = session.user.id;
  client.auth.onAuthStateChange(function (_event, next) { session = next; });
  if (usagePage && window.SevtActivity) window.SevtActivity.start({
    uid: function () { return session ? session.user.id : ""; },
    request: function (name, args) {
      return window.SevtActivity.request(name, args, function () { return session && session.access_token; },
        async function (rpc, params) {
          var result = await client.rpc(rpc, params);
          if (result.error) throw result.error;
          return result.data;
        });
    },
    state: function () { return { p_page: usagePage }; }
  });
  voice.start({
    uid: function () { return session ? session.user.id : ""; },
    dispatch: function (_command, deadline, _canStart, payload, row, deviceId) {
      return voice.forward("launcher", uid, deviceId, payload, row, deadline, function () { location.assign("../"); });
    },
    request: async function (path, body) {
      var current = (await client.auth.getSession()).data.session;
      if (!current || current.user.id !== uid) throw new Error("The SEVT session changed.");
      var response = await fetch(endpoint + "/rest/v1/" + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { apikey: publicKey, Authorization: "Bearer " + current.access_token, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      if (!response.ok) throw new Error(path.split("?")[0] + " returned HTTP " + response.status);
      return response.status === 201 || response.status === 204 ? null : response.json();
    }
  });
})().catch(function (error) { console.warn("[SEVT] Phone receiver:", error.message); });
