(function () {
  "use strict";

  var small = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  var tens = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  var numberPattern = "(?:\\d+(?:\\.\\d+)?|(?:" + small.concat(tens.slice(2), "hundred", "and").join("|") + ")(?:[ -]+(?:" + small.concat(tens.slice(2), "hundred", "and").join("|") + "))*)";

  function number(text) {
    if (!text) return NaN;
    if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text);
    var value = 0;
    for (var word of text.split(/[ -]+/)) {
      if (word === "and") continue;
      if (word === "hundred") value = Math.max(1, value) * 100;
      else if (small.includes(word)) value += small.indexOf(word);
      else if (tens.includes(word)) value += tens.indexOf(word) * 10;
      else return NaN;
    }
    return value;
  }

  function seconds(text) {
    if (/^\d+(?::[0-5]?\d){1,2}$/.test(text)) {
      return text.split(":").reduce(function (total, part) { return total * 60 + Number(part); }, 0);
    }
    var remainder = text;
    var result = 0;
    var pattern = new RegExp("(" + numberPattern + ")\\s*(hours?|minutes?|seconds?)\\b", "g");
    remainder = remainder.replace(pattern, function (_, quantity, unit) {
      result += number(quantity) * (/^h/.test(unit) ? 3600 : /^m/.test(unit) ? 60 : 1);
      return "";
    }).replace(/\band\b/g, "").trim();
    return remainder ? number(text) : result;
  }

  function parse(text) {
    var q = String(text || "").trim().toLowerCase().replace(/[!?]+$/, "").replace(/\.$/, "")
      .replace(/^(?:(?:please|can you|could you|hold on)\s*,?\s+)+/, "").replace(/\s+please$/, "")
      .replace(/\bsci[- ]?fi\b/g, "science fiction");
    var control = window.SevtPhoneVoice.playbackControl(q);
    if (control) return { id: "player." + control };
    if (/^(?:stop playing|close (?:the )?player|turn it off)$/.test(q)) return { id: "player.stop" };
    if (/^(?:carry on|continue|continue watching|play (?:the |this )?(?:movie|film|video))$/.test(q)) return { id: "player.resume" };
    if (/^(?:toggle play(?:[ /-]pause)?|toggle playback)$/.test(q)) return { id: "player.toggle" };
    if (/^(?:(?:start|play) (?:over|from (?:the )?(?:start|beginning))|restart(?: (?:the )?(?:movie|film|video|episode))?)$/.test(q)) return { id: "player.seek", seconds: 0 };
    if (/^(?:mute|unmute)(?: (?:the )?(?:movie|video|audio|sound|player))?$/.test(q)) return { id: "player.mute", muted: /^mute/.test(q) };
    var match = q.match(new RegExp("^(?:set|change) (?:the )?(?:(?:movie|player) )?volume to (" + numberPattern + ")(?: ?%| percent)?$"));
    if (match) return { id: "player.volume", level: number(match[1]) };
    match = q.match(new RegExp("^(?:turn (?:the )?(?:sound|volume) (up|down)|(?:increase|decrease) (?:the )?volume)(?: by (" + numberPattern + ")(?: ?%| percent)?)?$"));
    if (match) return { id: "player.volume", delta: (match[1] === "down" || q.startsWith("decrease") ? -1 : 1) * (match[2] ? number(match[2]) : 10) };
    match = q.match(/^(?:skip|seek|jump|go) (forward|back(?:ward)?) (?:by )?(.+)$/) || q.match(/^(rewind) (.+)$/);
    if (match && Number.isFinite(seconds(match[2]))) return { id: "player.seek", delta: seconds(match[2]) * (match[1] === "forward" ? 1 : -1) };
    match = q.match(/^(?:seek|skip|jump|go) to (.+)$/);
    if (match) {
      var percent = match[1].match(/^(.+?)(?:\s*%| percent)$/);
      if (percent && Number.isFinite(number(percent[1]))) return { id: "player.seek", percent: number(percent[1]) };
      if (/^(?:the )?middle$/.test(match[1])) return { id: "player.seek", percent: 50 };
      if (Number.isFinite(seconds(match[1]))) return { id: "player.seek", seconds: seconds(match[1]) };
    }
    match = q.match(/^(?:set (?:the )?(?:playback )?speed to|play at) (\d+(?:\.\d+)?)(?:x| times| speed)?$/);
    if (match || /^(?:normal speed|play faster|play slower)$/.test(q)) return { id: "player.speed", rate: match ? Number(match[1]) : ({ "normal speed": 1, "play faster": 1.25, "play slower": 0.75 })[q] };
    if (/^(?:enter|exit|toggle|make it) full ?screen$/.test(q)) return { id: "player.fullscreen", mode: q.startsWith("exit") ? "exit" : q.startsWith("toggle") ? "toggle" : "enter" };
    if (/^(?:enter|exit|open|close) (?:picture[- ]in[- ]picture|pip)$/.test(q)) return { id: "player.pip", mode: /^(exit|close)/.test(q) ? "exit" : "enter" };
    if (/^(?:skip (?:the )?(?:intro|introduction|recap|credits)|(?:next|previous) chapter|.+(?:streaming quality|original quality))$/.test(q)) return { id: "player.unavailable", topic: q };
    if (/^(?:play (?:the )?)?next episode$/.test(q)) return { id: "player.next" };
    if (/^(?:turn on|turn off|enable|disable|remove|show|hide)(?: the)? subtitles$/.test(q)) return { id: "player.subtitle", disable: /^(?:turn off|disable|remove|hide)/.test(q) };
    match = q.match(/^(?:change|switch|set|put|enable|turn on) (?:the )?(?:(audio|subtitles?) (?:language )?to ([a-z]+)|([a-z]+) (subtitles?))$/);
    if (match) return { id: "player." + (match[1] === "audio" ? "audio" : "subtitle"), language: match[2] || match[3] };
    match = q.match(/^(?:open|show)(?: my| the)? (movies|tv shows|watchlist|playlists|plexla home|recently played|continue watching)$/);
    if (match) return { id: "library.open", view: ({ "tv shows": "shows", "plexla home": "home", "recently played": "recent", "continue watching": "continue" })[match[1]] || match[1] };
    if (/^(?:find|search for) (?:movies? (?:starring|directed by)|films? (?:starring|directed by)) /.test(q)) {
      match = String(text).trim().match(/\b(starring|directed by)\s+(.+?)\s*[.!?]*$/i);
      if (match) return { id: "library.filter", filters: { [match[1].toLowerCase() === "starring" ? "actor" : "director"]: match[2] } };
    }
    match = String(text).trim().match(/^(?:find|search for) (.+?)\s*[.!?]*$/i);
    if (match) return { id: "library.search", query: match[1] };
    match = q.match(/^(?:sort(?: (?:the movies|them|results))? by (?:audience )?(rating|title|release date|year|duration|date added)(?: (ascending|descending|shortest first|longest first|newest first|oldest first))?|sort (alphabetically|reverse alphabetically))$/);
    if (match) {
      var order = match[2] || match[3];
      var sort = ({ rating: "audienceRating", title: "titleSort", "release date": "originallyAvailableAt", year: "year", duration: "duration", "date added": "addedAt" })[match[1]] || "titleSort";
      return { id: "library.sort", sort: sort, direction: order ? (/ascending|shortest|oldest|^alphabetically$/.test(order) ? "asc" : "desc") : (sort === "titleSort" ? "asc" : "desc") };
    }
    if (/^(?:clear|reset)(?: all| the)? filters$/.test(q)) return { id: "library.clear" };
    match = q.match(/^play (?:the )?(first|second|third) (?:filtered )?result$/);
    if (match) return { id: "library.playResult", index: ["first", "second", "third"].indexOf(match[1]) };
    if (/^(?:add|remove) (?:this|the current) (?:movie|show|film) (?:to|from) (?:my |the )?watchlist$/.test(q)) {
      return { id: "watchlist.change", add: q.startsWith("add ") };
    }
    match = String(text).trim().match(/^(?:please )?create (?:a )?playlist (?:called|named) (.{1,60})$/i);
    if (match) return { id: "playlist.create", name: match[1].trim() };
    if (/^(?:who directed|when was|how long is) this (?:movie|film)(?: released)?$/.test(q)) {
      return { id: "media.info", field: q.startsWith("who") ? "director" : q.startsWith("when") ? "released" : "duration" };
    }
    if (/^(?:show|filter|only)\b/.test(q) && /\b(?:movies?|films?|ones|results|unwatched|watched|4k|1080p|720p)\b/.test(q)) {
      var filters = {};
      var year = q.match(/\b(19\d{2}|20\d{2})\b/);
      var genre = q.match(/\b(action|adventure|animation|comedy|documentary|drama|family|fantasy|horror|romance|science fiction|thriller|western)\b/);
      var resolution = q.match(/\b(4k|1080p|720p)\b/);
      var advanced = {};
      var range = q.match(/\bbetween (19\d{2}|20\d{2}) and (19\d{2}|20\d{2})\b/);
      var bound = q.match(/\b(after|before) (19\d{2}|20\d{2})\b/);
      if (range) { advanced.minYear = Math.min(+range[1], +range[2]); advanced.maxYear = Math.max(+range[1], +range[2]); }
      else if (bound) advanced[bound[1] === "after" ? "minYear" : "maxYear"] = +bound[2] + (bound[1] === "after" ? 1 : -1);
      else if (year) filters.year = year[1];
      var duration = q.match(/\b(?:under|shorter than) (.+? (?:hours?(?: and .+? minutes?)?|minutes?))\b/);
      if (duration && Number.isFinite(seconds(duration[1]))) advanced.maxDuration = seconds(duration[1]) * 1000;
      var rating = q.match(/\b(?:an? )?(?:audience )?rating (?:above|over|greater than) (\d+(?:\.\d+)?)\b/);
      if (rating) advanced.minRating = Number(rating[1]);
      if (/\bdolby atmos\b/.test(q)) advanced.atmos = !/\bwithout dolby atmos\b/.test(q);
      if (/\b(?:hdr|hdr10|hdr10\+|dolby vision)\b/.test(q)) {
        advanced.video = /\bdolby vision\b/.test(q) ? "dolby vision" : /\bhdr10\+/.test(q) ? "hdr10+" : /\bhdr10\b/.test(q) ? "hdr10" : "hdr";
        advanced.videoAbsent = /\bwithout (?:hdr|dolby vision)/.test(q);
      }
      var genreAlternatives = q.match(/\b(action|adventure|animation|comedy|documentary|drama|family|fantasy|horror|romance|science fiction|thriller|western) or (action|adventure|animation|comedy|documentary|drama|family|fantasy|horror|romance|science fiction|thriller|western)\b/);
      var genreExclusion = q.match(/\b(?:except|excluding) (action|adventure|animation|comedy|documentary|drama|family|fantasy|horror|romance|science fiction|thriller|western)\b/);
      if (genreAlternatives) advanced.genres = genreAlternatives.slice(1);
      else if (genre && (!genreExclusion || genre[1] !== genreExclusion[1])) filters.genre = genre[1].replace(/(^| )\w/g, function (letter) { return letter.toUpperCase(); });
      if (genreExclusion) advanced.excludeGenre = genreExclusion[1];
      if (resolution) filters.resolution = resolution[1].replace(/p$/, "");
      if (/\bunwatched\b/.test(q)) filters.watched = "unwatched";
      else if (/\bwatched\b/.test(q)) filters.watched = "watched";
      if (Object.keys(advanced).length) filters.advanced = advanced;
      if (Object.keys(filters).length) return { id: "library.filter", filters: filters };
    }
    return null;
  }

  function parseSequence(text) {
    var parts = String(text || "").split(/\s*(?:,?\s+and then\s+|,?\s+then\s+|\s+and\s+(?=(?:pause|resume|stop|seek|sort|show|open|mute|unmute|enter|exit|clear)\b))\s*/i);
    var actions = parts.map(parse);
    return actions.length <= 6 && actions.every(Boolean) ? actions : null;
  }

  function matchesAdvanced(item, filter, genres) {
    var year = Number(item.year);
    if (filter.minYear != null && (!year || year < filter.minYear)) return false;
    if (filter.maxYear != null && (!year || year > filter.maxYear)) return false;
    if (filter.maxDuration != null && (!Number(item.duration) || Number(item.duration) >= filter.maxDuration)) return false;
    if (filter.minRating != null && !(Number(item.audienceRating) > filter.minRating)) return false;
    var tags = genres.map(function (genre) { return genre.toLowerCase(); });
    if (filter.genres && !filter.genres.some(function (genre) { return tags.includes(genre); })) return false;
    if (filter.excludeGenre && (!tags.length || tags.includes(filter.excludeGenre))) return false;
    if (filter.atmos == null && !filter.video) return true;
    return (item.Media || []).some(function (media) {
      var streams = (media.Part || []).flatMap(function (part) { return part.Stream || []; });
      if (filter.atmos != null) {
        var audio = streams.filter(function (stream) { return Number(stream.streamType) === 2; });
        var labels = audio.map(function (stream) { return [stream.displayTitle, stream.extendedDisplayTitle, stream.profile].filter(Boolean).join(" "); }).filter(Boolean);
        var atmos = labels.some(function (label) { return /\batmos\b/i.test(label); });
        if (!labels.length || atmos !== filter.atmos) return false;
      }
      if (!filter.video) return true;
      var video = streams.filter(function (stream) { return Number(stream.streamType) === 1; });
      var tags = [media.videoDynamicRange].concat(video.flatMap(function (stream) {
        return [stream.videoDynamicRange, stream.colorTrc, stream.DOVIPresent === true || stream.DOVIPresent === 1 ? "Dolby Vision" : ""];
      })).filter(Boolean).join(" ").toLowerCase();
      if (!tags) return false;
      var hdr = filter.video === "hdr" ? /hdr|dolby vision|smpte2084|arib-std-b67/.test(tags) : tags.includes(filter.video);
      return hdr === !filter.videoAbsent;
    });
  }

  window.PlexlaPimc = { parse: parse, parseSequence: parseSequence, matchesAdvanced: matchesAdvanced };
})();
