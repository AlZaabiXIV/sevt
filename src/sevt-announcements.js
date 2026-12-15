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
  var emojiPattern = /[#*0-9]\uFE0F?\u20E3|\p{Regional_Indicator}{1,2}|(?:\p{Extended_Pictographic}|\p{Emoji_Presentation})\uFE0F?\p{Emoji_Modifier}?(?:[\u{E0020}-\u{E007E}]+\u{E007F})?(?:\u200D(?:\p{Extended_Pictographic}|\p{Emoji_Presentation})\uFE0F?\p{Emoji_Modifier}?)*/gu;
  var rainbowColors = ["#ff8383","#ffad70","#ffe86f","#7bffcc","#8ccaff","#fbb0ff"];
  function appendText(target, text, rainbow) {
    function appendWords(value) {
      if (!rainbow) { target.append(value); return; }
      value.split(/(\s+)/).forEach(function (piece) {
        if (!piece || /^\s+$/.test(piece)) { target.append(piece); return; }
        var word = document.createElement("span");
        var index = rainbow.index++ % rainbowColors.length;
        word.className = "sevt-rainbow-word";
        word.style.color = rainbowColors[index];
        word.style.animationDelay = (-index * 0.7) + "s";
        word.textContent = piece;
        target.append(word);
      });
    }
    var last = 0;
    for (var match of text.matchAll(emojiPattern)) {
      if (match.index > last) appendWords(text.slice(last, match.index));
      var emoji = document.createElement("span");
      emoji.className = "sevt-emoji";
      emoji.textContent = match[0];
      target.append(emoji);
      last = match.index + match[0].length;
    }
    if (last < text.length) appendWords(text.slice(last));
  }

  function formatText(parent, text, style, rainbow) {
    var hex = /^#[0-9a-f]{6}$/i;
    if (!style || !Object.keys(style).some(function (key) { return key !== "start" && key !== "end"; })) {
      appendText(parent, text, rainbow);
      return;
    }
    var span = document.createElement("span");
    if (hex.test(style.color)) span.style.color = style.color;
    if (style.font) span.style.fontFamily = fontFamily(style.font);
    if (typeof style.bold === "boolean") span.style.fontWeight = style.bold ? "700" : "400";
    if (style.italic === true) span.style.fontStyle = "italic";
    if (style.underline === true) span.style.textDecoration = "underline";
    if (Number.isInteger(style.size) && style.size >= 14 && style.size <= 48) span.style.fontSize = style.size + "px";
    appendText(span, text, hex.test(style.color) ? null : rainbow);
    parent.append(span);
  }

  function legacyRuns(text, style) {
    var runs = [];
    var index = 0;
    for (var match of text.matchAll(/\S+/g)) {
      var format = Object.assign({}, style.wordFormats && style.wordFormats[index]);
      var color = style.mode === "words" && style.words && style.words[index];
      if (color) format.color = color;
      if (Object.keys(format).length) runs.push(Object.assign({ start:match.index,end:match.index + match[0].length },format));
      index++;
    }
    return runs;
  }

  function paint(target, message, direction, presentation) {
    var style = presentation || {};
    var hex = /^#[0-9a-f]{6}$/i;
    target.dir = direction === "rtl" || direction === "auto" ? direction : "ltr";
    target.style.fontFamily = fontFamily(style.font);
    target.style.fontWeight = style.bold === true ? "700" : "";
    target.style.fontSize = Number.isInteger(style.size) && style.size >= 14 && style.size <= 48 ? style.size + "px" : "";
    target.style.color = style.mode === "solid" && hex.test(style.color) ? style.color : "";
    var rainbow = style.mode === "rainbow" ? { index:0 } : null;
    target.replaceChildren();
    var runs = Array.isArray(style.messageRuns) ? style.messageRuns : legacyRuns(message, style);
    var cursor = 0;
    runs.forEach(function (run) {
      var end = Math.min(run.end, message.length);
      if (end <= cursor || run.start < cursor) return;
      appendText(target, message.slice(cursor, run.start), rainbow);
      formatText(target, message.slice(run.start, end), run, rainbow);
      cursor = end;
    });
    appendText(target, message.slice(cursor), rainbow);
  }

  function selectionEditor(surface, field, onChange) {
    var text = "";
    var styles = [];
    var selection = { start:0,end:0 };
    var typingStyle = null;
    var max = field.name === "title" ? 100 : 500;

    function collect(values) {
      var runs = [];
      var last = null;
      values.forEach(function (style,index) {
        if (!style || !Object.keys(style).length) { last = null; return; }
        var key = JSON.stringify(style);
        if (last && last.key === key) runs[runs.length - 1].end = index + 1;
        else runs.push(Object.assign({ start:index,end:index + 1 },style));
        last = { key:key };
      });
      return runs;
    }
    function readSelection() {
      var selected = window.getSelection();
      if (!selected.rangeCount || !surface.contains(selected.anchorNode) || !surface.contains(selected.focusNode)) return false;
      var range = selected.getRangeAt(0);
      var prefix = document.createRange();
      prefix.selectNodeContents(surface);
      prefix.setEnd(range.startContainer,range.startOffset);
      var start = prefix.toString().length;
      selection = { start:start,end:start + range.toString().length };
      return true;
    }
    function selectionRange() {
      var range = document.createRange();
      var walker = document.createTreeWalker(surface,NodeFilter.SHOW_TEXT);
      var offset = 0, node;
      range.selectNodeContents(surface);
      range.collapse(false);
      var startSet = false;
      while ((node = walker.nextNode())) {
        var end = offset + node.length;
        if (!startSet && selection.start <= end) {
          range.setStart(node,Math.max(0,selection.start - offset));
          startSet = true;
        }
        if (selection.end <= end) { range.setEnd(node,Math.max(0,selection.end - offset)); break; }
        offset = end;
      }
      return range;
    }
    function restoreSelection() {
      var selected = window.getSelection();
      selected.removeAllRanges();
      selected.addRange(selectionRange());
    }
    function render(restore) {
      field.value = text;
      paint(surface,text,"auto",{messageRuns:collect(styles)});
      surface.dir = "auto";
      if (restore) restoreSelection();
      onChange();
    }
    function insert(value) {
      var start = selection.start, end = selection.end;
      if (field.name === "title") value = value.replace(/[\r\n]+/g," ");
      if (text.length - (end - start) + value.length > max) return false;
      text = text.slice(0,start) + value + text.slice(end);
      styles.splice(start,end-start,...Array(value.length).fill(typingStyle));
      selection = { start:start + value.length,end:start + value.length };
      surface.focus({ preventScroll:true });
      render(true);
      return true;
    }
    surface.addEventListener("pointerdown",function () { typingStyle = null; });
    surface.addEventListener("keydown",function (event) {
      if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(event.key)) typingStyle = null;
    });
    surface.addEventListener("beforeinput",function (event) {
      if (event.inputType === "insertParagraph" || event.inputType === "insertLineBreak") {
        event.preventDefault();
        if (field.name !== "title") { readSelection(); insert("\n"); }
      }
    });
    surface.addEventListener("paste",function (event) {
      event.preventDefault();
      readSelection();
      insert(event.clipboardData.getData("text/plain"));
    });
    surface.addEventListener("drop",function (event) { event.preventDefault(); });
    surface.addEventListener("input",function (event) {
      if (event.isComposing) return;
      update();
    });
    surface.addEventListener("compositionend",update);
    function update() {
      readSelection();
      var next = surface.textContent;
      if (next.length > max) { selection = { start:text.length,end:text.length }; render(true); return; }
      var start = 0, end = 0;
      while (start < text.length && start < next.length && text[start] === next[start]) start++;
      while (end < text.length - start && end < next.length - start &&
          text[text.length - 1 - end] === next[next.length - 1 - end]) end++;
      var inherited = typingStyle || styles[start] || styles[start - 1] || null;
      styles.splice(start,text.length - start - end,...Array(next.length - start - end).fill(inherited));
      text = next;
      render(true);
    }
    return {
      surface:surface,
      read:readSelection,
      insert:insert,
      focus:function () {
        var saved = Object.assign({},selection);
        surface.focus({ preventScroll:true });
        selection = saved;
        restoreSelection();
      },
      set:function (value,runs) {
        text = value;
        typingStyle = null;
        styles = Array(text.length).fill(null);
        runs.forEach(function (run) {
          var style = Object.assign({},run);
          delete style.start;
          delete style.end;
          for (var i=run.start; i<Math.min(run.end,text.length); i++) styles[i] = style;
        });
        selection = { start:text.length,end:text.length };
        render(false);
      },
      selectionRange:selectionRange,
      hasSelection:function () { return selection.start < selection.end; },
      patch:function (patch,options) {
        options = options || {};
        var saved = Object.assign({},selection);
        if (saved.start === saved.end) {
          if (!options.allowCaret) return false;
          typingStyle = Object.assign({},styles[saved.start - 1],typingStyle,patch);
          return true;
        }
        for (var i=saved.start; i<saved.end; i++) {
          var style = Object.assign({},styles[i],patch);
          Object.keys(style).forEach(function (key) { if (style[key] == null) delete style[key]; });
          styles[i] = style;
        }
        if (!options.keepFocus) surface.focus({ preventScroll:true });
        selection = saved;
        render(!options.keepFocus);
        return true;
      },
      value:function (key,fallback) {
        if (selection.start === selection.end) {
          var style = typingStyle || styles[selection.start - 1];
          return style && style[key] != null ? style[key] : fallback;
        }
        var values = styles.slice(selection.start,selection.end).map(function (style) { return style && style[key] != null ? style[key] : fallback; });
        return values.every(function (value) { return value === values[0]; }) ? values[0] : undefined;
      },
      runs:function () { return collect(styles); },
      payload:function () {
        var leading = text.length - text.trimStart().length;
        return { text:text.trim(),runs:collect(styles.slice(leading,text.trimEnd().length)) };
      }
    };
  }

  var emojiData;
  function bindEmojiPicker(form, editors) {
    var picker = form.querySelector("#developerEmojiPicker");
    var search = picker.querySelector("input");
    var groups = picker.querySelector(".emoji-groups");
    var grid = picker.querySelector(".emoji-grid");
    var more = picker.querySelector("[data-emoji-more]");
    var status = picker.querySelector("[role=status]");
    var buttons = form.querySelectorAll("[data-emoji-target]");
    var target, data, group, limit;
    function close() {
      picker.hidden = true;
      buttons.forEach(function (button) { button.setAttribute("aria-expanded", "false"); });
    }
    function add(value) {
      if (!target || !form.isConnected) return;
      if (!target.insert(value)) {
        status.textContent = "This field has reached its character limit.";
        return;
      }
      close();
      target.focus({ preventScroll: true });
    }
    function render() {
      if (!data) return;
      var query = search.value.trim().toLowerCase().split(/\s+/);
      var entries = search.value.trim() ? Object.values(data.groups).flat().filter(function (entry) {
        var haystack = (entry[0] + " " + entry[1]).toLowerCase();
        return query.every(function (word) { return haystack.includes(word); });
      }) : data.groups[group] || [];
      grid.replaceChildren();
      entries.slice(0, limit).forEach(function (entry) {
        var button = document.createElement("button");
        button.className = "btn sevt-emoji";
        button.type = "button";
        button.textContent = entry[0];
        button.title = entry[1];
        button.setAttribute("aria-label", entry[1]);
        button.addEventListener("click", function () { add(entry[0]); });
        grid.appendChild(button);
      });
      more.hidden = entries.length <= limit;
      status.textContent = entries.length ? "" : "No matching emoji.";
    }
    async function open(button) {
      if (!picker.hidden && button.getAttribute("aria-expanded") === "true") { close(); return; }
      target = editors[button.dataset.emojiTarget];
      buttons.forEach(function (item) { item.setAttribute("aria-expanded", String(item === button)); });
      picker.hidden = false;
      picker.querySelector("[data-emoji-heading]").textContent = button.dataset.emojiTarget === "title" ?
        "Emoji for announcement name" : "Emoji for announcement message";
      search.value = "";
      limit = 72;
      search.focus({ preventScroll: true });
      if (!data) {
        status.textContent = "Loading emoji…";
        try {
          if (!emojiData) emojiData = fetch("src/emoji-picker-data.json?v=1").then(function (response) {
            if (!response.ok) throw new Error("Emoji data unavailable");
            return response.json();
          }).catch(function (error) { emojiData = null; throw error; });
          var loaded = await emojiData;
          if (!form.isConnected) return;
          if (!data) {
            data = loaded;
            var names = Object.keys(data.groups);
            group = names[0];
            names.forEach(function (name) {
              var tab = document.createElement("button");
              tab.type = "button";
              tab.className = "btn";
              tab.textContent = name;
              tab.setAttribute("aria-pressed", String(name === group));
              tab.addEventListener("click", function () {
                group = name;
                groups.querySelectorAll("button").forEach(function (item) {
                  item.setAttribute("aria-pressed", String(item === tab));
                });
                search.value = "";
                limit = 72;
                render();
              });
              groups.appendChild(tab);
            });
          }
        } catch (_) { status.textContent = "Emoji are unavailable. Close and reopen to retry."; return; }
      }
      render();
    }
    buttons.forEach(function (button) { button.addEventListener("click", function () { open(button); }); });
    search.addEventListener("input", function () { limit = 72; render(); });
    search.addEventListener("keydown", function (event) { if (event.key === "Enter") event.preventDefault(); });
    more.addEventListener("click", function () { limit += 72; render(); });
    picker.querySelector("[data-emoji-close]").addEventListener("click", function () {
      close();
      if (target) target.focus();
    });
    picker.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.preventDefault();
      close();
      if (target) target.focus();
    });
    form.addEventListener("reset", close);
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

  window.SevtAnnouncements = { start: start, paint: paint, fonts: fonts, bindEmojiPicker: bindEmojiPicker, legacyRuns: legacyRuns, selectionEditor: selectionEditor, bindPopupSetting: bindPopupSetting, shortcutHidden: shortcutHidden, shortcutKey: shortcutKey };
})();
