(function () {
  "use strict";

  // Build 16 waits 12 seconds after a successful submission. Count from
  // the database insert so delayed delivery cannot extend that window.
  var timeoutMs = 12000;
  var handoffKey = "sevt.phoneVoice.handoff";

  function deadline(row) {
    var created = Date.parse(row.created_at || "");
    var expires = Date.parse(row.expires_at || "");
    if (!Number.isFinite(created)) return 0;
    return Math.min(created + timeoutMs, Number.isFinite(expires) ? expires : Infinity);
  }

  async function receivePlayback(row, targetId, receiver) {
    if (!row || !row.id || row.target_device_id !== targetId || row.claimed_by ||
        row.executed_at || row.status === "cancelled" || row.status === "failed") return;
    var payload;
    try { payload = JSON.parse(row.label); } catch (_) { return; }
    if (!payload || !payload.id || payload.targetDeviceId !== targetId ||
        typeof payload.command !== "string" || !receiver.isPlayback(payload.command)) return;

    var expires = deadline(row);
    if (!receiver.isActive() || Date.now() >= expires || await receiver.claim(row.id) !== "claimed") return;
    var status = await dispatch(receiver, row, payload, expires);
    await complete(receiver, row.id, payload, status);
    return status;
  }

  async function dispatch(receiver, row, payload, expires) {
    var canStart = function () { return receiver.isActive() && Date.now() < expires; };
    if (!canStart()) return "expired";
    var timer;
    try {
      return await Promise.race([
        receiver.play(payload.command, expires, canStart, payload, row),
        new Promise(function (resolve) { timer = setTimeout(function () { resolve("expired"); }, Math.max(0, expires - Date.now())); })
      ]);
    } catch (_) { return "execution-error"; }
    finally { clearTimeout(timer); }
  }

  async function complete(receiver, rowId, payload, result) {
    if (result === "handoff") return;
    var status = typeof result === "string" ? result : result.status;
    var acknowledgement = receiver.acknowledge(payload, status, result.message);
    if (status === "executed") await Promise.all([acknowledgement, receiver.finish(rowId)]);
    else await acknowledgement;
  }

  function forward(destination, uid, targetId, payload, row, expires, go) {
    if (Date.now() >= expires || document.hidden) return "expired";
    sessionStorage.setItem(handoffKey, JSON.stringify({
      destination: destination, uid: uid, targetId: targetId, payload: payload, rowId: row.id, expires: expires
    }));
    try { go(); } catch (error) { sessionStorage.removeItem(handoffKey); throw error; }
    return "handoff";
  }

  function take(destination, uid, targetId) {
    var entry;
    try { entry = JSON.parse(sessionStorage.getItem(handoffKey)); } catch (_) { return null; }
    if (!entry || entry.destination !== destination) return null;
    sessionStorage.removeItem(handoffKey);
    if (entry.uid !== uid || entry.targetId !== targetId || !Number.isFinite(entry.expires) || Date.now() >= entry.expires ||
        !entry.payload || entry.payload.targetDeviceId !== targetId) return null;
    return entry;
  }

  function start(options) {
    var key = localStorage.getItem("sevt.deviceKey");
    var secret = localStorage.getItem("sevt.deviceSecret");
    var uid = options.uid();
    if (!key || !secret || !uid) return;

    var deviceId = "";
    var nextHeartbeat = 0;
    var suspended = false;
    var busy = false;
    var timer;
    var state = "";

    function report(message, error) {
      if (state === message) return;
      state = message;
      (error ? console.warn : console.info)("[SEVT] Phone receiver:", message);
    }
    function active() {
      return !suspended && !document.hidden && options.uid() === uid &&
        localStorage.getItem("sevt.deviceKey") === key && localStorage.getItem("sevt.deviceSecret") === secret;
    }
    function rpc(name, body) { return options.request("rpc/itdm_" + name, body); }
    function args(id) { return { p_id: id, p_device_id: deviceId, p_secret: secret }; }
    var receiver = {
      isActive: active,
      isPlayback: function (command) { return !!command.trim(); },
      claim: function (id) { return rpc("claim_command", args(id)); },
      play: function (command, expires, canStart, payload, row) {
        return options.dispatch(command, expires, canStart, payload, row, deviceId);
      },
      acknowledge: function (payload, status, message) {
        return options.request("nav_requests", {
          user_id: uid, kind: "voice-ack", label: JSON.stringify({
            commandId: payload.id, status: status, deviceId: payload.deviceId || "", ts: Date.now(),
            message: message ? String(message).slice(0, 600) : ""
          })
        });
      },
      finish: function (id) { return rpc("mark_executed", args(id)); }
    };

    async function poll() {
      clearTimeout(timer);
      if (busy || !active()) return;
      busy = true;
      try {
        if (!deviceId) {
          var devices = await rpc("list_devices_v2", { p_controller_key: key });
          var self = devices.find(function (device) { return device.is_self && !device.revoked; });
          if (!self) { report("this browser has no active registration", true); return; }
          deviceId = self.id;
        }
        if (!active()) return;
        if (Date.now() >= nextHeartbeat) {
          if (!await rpc("heartbeat", { p_key: key, p_secret: secret })) {
            deviceId = "";
            report("browser registration could not be renewed", true);
            return;
          }
          nextHeartbeat = Date.now() + 30000;
        }
        if (!active()) return;
        var forwarded = options.destination && take(options.destination, uid, deviceId);
        if (forwarded) {
          var outcome = await dispatch(receiver, { id: forwarded.rowId }, forwarded.payload, forwarded.expires);
          await complete(receiver, forwarded.rowId, forwarded.payload, outcome);
          if (outcome === "handoff") { suspended = true; return; }
        }
        var query = new URLSearchParams({
          select: "id,label,target_device_id,created_at,expires_at",
          user_id: "eq." + uid, target_device_id: "eq." + deviceId,
          kind: "eq.voice", claimed_by: "is.null", executed_at: "is.null",
          created_at: "gte." + new Date(Date.now() - timeoutMs).toISOString(),
          order: "created_at.asc", limit: "8"
        });
        var rows = await options.request("nav_requests?" + query);
        report("ready");
        for (var row of rows) {
          if (!active()) break;
          if (await receivePlayback(row, deviceId, receiver) === "handoff") {
            suspended = true;
            break;
          }
        }
      } catch (error) {
        report(error.message, true);
      } finally {
        busy = false;
        if (active()) timer = setTimeout(poll, deviceId ? 1500 : 8000);
      }
    }

    document.addEventListener("visibilitychange", poll);
    window.addEventListener("pagehide", function () { suspended = true; clearTimeout(timer); });
    window.addEventListener("pageshow", function () { suspended = false; poll(); });
    poll();
  }

  var yearUnits = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  var yearTens = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

  function movieReleaseYear(value) {
    var digits = value.match(/\b(?:19\d{2}|20\d{2})\b/);
    if (digits) return Number(digits[0]);
    var pair = "(?:" + yearTens.slice(2).join("|") + ")(?: (?:"
      + yearUnits.slice(1, 10).join("|") + "))?";
    var suffix = "(?:" + pair + "|" + yearUnits.join("|") + ")";
    var spoken = value.match(new RegExp("\\b(two thousand|twenty|nineteen) (?:(?:and|oh) )?(" + suffix +
      ")(?=$|[.!?,]| (?:please|and|with|from|on)\\b)"));
    if (!spoken) return /\btwo thousand(?:[.!?]*$|\s+please[.!?]*$)/.test(value) ? 2000 : null;
    var words = spoken[2].split(" ");
    var first = yearUnits.indexOf(words[0]);
    var base = spoken[1] === "nineteen" ? 1900 : 2000;
    return base + (first >= 0 ? first : yearTens.indexOf(words[0]) * 10 + (words[1] ? yearUnits.indexOf(words[1]) : 0));
  }

  function movieRequest(text) {
    var value = String(text || "").toLowerCase().replace(/[-–—]/g, " ").replace(/\s+/g, " ").trim();
    var spokenChoice = value.replace(/\b(number|option) (won|to|too|tree)\b/g, function (_, prefix, word) {
      return prefix + " " + ({ won: "one", to: "two", too: "two", tree: "three" })[word];
    });
    var choice = spokenChoice.match(/^(?:please\s+)?(?:(?:i mean|i meant|i choose)\s+|(?:(?:play|pick|choose|go with|select)\s+)?(?=(?:the\s+)?(?:number\s+|option\s+|first\b|second\b|third\b))|(?=(?:1|2|3|one|two|three)[.!?]*$))(?:the\s+)?(?:number\s+|option\s+)?(1|2|3|one|two|three|first|second|third)(?:\s+(?:one|movie|film|please))?[.!?]*$/);
    if (choice) return { play: true, choice: ["1", "2", "3", "one", "two", "three", "first", "second", "third"].indexOf(choice[1]) % 3 };
    var when = movieReleaseYear(value);
    var releasePhrase = value.match(/\b(?:movies?|films?|something)\s+(?:(?:that (?:was|were) )?released(?:\s+(?:in|during))?(?:\s+|$)|from(?:\s+|$)|in\s+(?=(?:the year|\d|twenty|nineteen|two thousand))|(?=\d{2,3}[.!?]*$))(.*)$/);
    var needsYear = !when && !!releasePhrase &&
      !/^(?:(?:my|your|the)\s+)?(?:watchlist|library|plex(?:la)?)\b/.test(releasePhrase[1]);
    var genre = value.match(/\b(action|adventure|animation|comedy|documentary|drama|family|fantasy|horror|romance|science fiction|thriller|western)\b/);
    var playback = { play: true, year: when, needsYear: needsYear, genre: genre ? genre[1] : "",
      unwatched: /\bunwatched\b/.test(value), resolution: /\b4k\b/.test(value) ? "4k" : "",
      watchlist: /\bwatchlist\b/.test(value),
      unsupported: /\b(?:dolby|atmos|hdr|sdr|between|after|before|above|under|except)\b/.test(value) };
    if (/\b(?:play|start|put on|choose|pick)\b/.test(value) && (
        /\b(?:random|any|surprise me)\b/.test(value) &&
        /\b(?:movies?|films?|something)\b/.test(value) ||
        (when || needsYear) && /\b(?:play|start|put on)\s+(?:me\s+)?(?:a|one)\s+(?:movie|film)\b/.test(value))) {
      return playback;
    }
    if (/\bsurprise me\b|\bplay (?:anything|whatever)\b|\bplay (?:something else|another movie)\b/.test(value)) return playback;
    if (/\b(should i watch|should watch|do you think.+watch|what (?:movie|film|kind of movies))\b/.test(value) ||
        /\b(recommend|suggest|recommendations?)\b/.test(value) && /\b(movies?|films?|watch|plexla)\b/.test(value)) {
      return { play: false, year: when, needsYear: needsYear, genre: genre ? genre[1] : "" };
    }
    return null;
  }

  function playbackControl(text) {
    var match = String(text || "").trim().toLowerCase().match(
      /^(?:please\s+)?(?:can you\s+)?(pause|stop|resume|unpause)(?:\s+(?:(?:the|this|my)\s+)?(?:movie|video|film|playback|episode|player|it))?(?:\s+please)?[.!?]*$/
    );
    return match ? (match[1] === "unpause" ? "resume" : match[1]) : "";
  }

  function launcherCommand(text) {
    var command = String(text || "").trim().toLowerCase().replace(/^(?:please\s+|can you\s+)+/, "");
    return /^(?:open|show|go to|bring up|navigate|take me|drive me|route me|directions|find|turn on|turn off|cancel|end)\b/.test(command) ||
      /\b(?:gps|navigation|destination|eta|route|weather|google maps|how far|where am i)\b/.test(command);
  }

  window.SevtPhoneVoice = { timeoutMs: timeoutMs, deadline: deadline, receivePlayback: receivePlayback,
    start: start, forward: forward, take: take, movieRequest: movieRequest, playbackControl: playbackControl,
    launcherCommand: launcherCommand };
})();
