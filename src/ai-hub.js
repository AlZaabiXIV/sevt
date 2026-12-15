/*
 * SEVT Stage 03.5 — Universal AI Integration Hub.
 * Standard flow: AI Provider → AI Model → API Key → Test / Save.
 * Provider/model selection uses SEVT-owned single-scroll pickers.
 * Credentials go only to the ai-hub Edge Function.
 */
(function () {
  "use strict";
  var P = [
    ["openai", "OpenAI", ["gpt-4o", "gpt-4o-mini", "o3-mini", "o1", "gpt-4.1", "gpt-4.1-mini"]],
    ["anthropic", "Anthropic", ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest", "claude-3-opus-latest", "claude-sonnet-4-20250514"]],
    ["deepseek", "DeepSeek", ["deepseek-chat", "deepseek-reasoner"]],
    ["gemini", "Google Gemini", ["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"]],
    ["xai", "xAI", ["grok-2-latest", "grok-beta"]],
    ["mistral", "Mistral AI", ["mistral-large-latest", "mistral-small-latest", "codestral-latest"]],
    ["openrouter", "OpenRouter", ["anthropic/claude-3.5-sonnet", "openai/gpt-4o", "google/gemini-flash-1.5", "deepseek/deepseek-chat", "meta-llama/llama-3.1-70b-instruct"]],
    ["together", "Together AI", ["meta-llama/Llama-3.3-70B-Instruct-Turbo", "Qwen/Qwen2.5-72B-Instruct-Turbo", "deepseek-ai/DeepSeek-V3"]],
    ["fireworks", "Fireworks AI", ["accounts/fireworks/models/llama-v3p1-70b-instruct", "accounts/fireworks/models/deepseek-v3"]],
    ["cerebras", "Cerebras", ["llama-3.3-70b", "llama3.1-8b"]],
    ["groq", "Groq", ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"]],
    ["deepinfra", "DeepInfra", ["meta-llama/Meta-Llama-3.1-70B-Instruct", "mistralai/Mixtral-8x7B-Instruct-v0.1"]],
    ["sambanova", "SambaNova", ["Meta-Llama-3.3-70B-Instruct", "Meta-Llama-3.1-8B-Instruct"]],
    ["hyperbolic", "Hyperbolic", ["meta-llama/Meta-Llama-3.1-70B-Instruct"]],
    ["novita", "Novita AI", ["meta-llama/llama-3.1-70b-instruct", "deepseek/deepseek-r1"]],
    ["nebius", "Nebius AI", ["meta-llama/Meta-Llama-3.1-70B-Instruct"]],
    ["venice", "Venice.ai", ["venice-uncensored", "llama-3.3-70b", "qwen-2.5-coder-32b"]],
    ["abliteration", "Abliteration.ai", ["abliterated-model"]],
    ["perplexity", "Perplexity", ["sonar", "sonar-pro", "sonar-reasoning"]],
    ["ai21", "AI21 Labs", ["jamba-1.5-large", "jamba-1.5-mini"]],
    ["reka", "Reka AI", ["reka-core", "reka-flash"]],
    ["nvidia", "NVIDIA NIM", ["meta/llama-3.1-70b-instruct", "mistralai/mixtral-8x7b-instruct-v0.1"]],
    ["qwen", "Alibaba Qwen", ["qwen-max", "qwen-plus", "qwen-turbo"]],
    ["zhipu", "Z.ai / Zhipu", ["glm-4-plus", "glm-4-air", "glm-4-flash"]],
    ["moonshot", "Moonshot AI", ["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k"]],
    ["minimax", "MiniMax", ["abab6.5s-chat", "abab6.5-chat"]],
    ["bytedance", "ByteDance", ["doubao-pro-32k", "doubao-lite-32k"]],
    ["githubmodels", "GitHub Models", ["gpt-4o", "gpt-4o-mini", "Phi-3.5-MoE-instruct"]],
    ["baseten", "Baseten", ["llama-3-70b"]],
    ["friendliai", "FriendliAI", ["meta-llama-3.1-70b-instruct"]],
    ["chutes", "Chutes", ["deepseek-ai/DeepSeek-V3"]],
    ["featherless", "Featherless AI", ["meta-llama/Meta-Llama-3.1-8B-Instruct"]],
    ["nanogpt", "NanoGPT", ["gpt-4o-mini"]],
    ["huggingface", "Hugging Face", ["meta-llama/Llama-3.3-70B-Instruct"]],
    ["ollama", "Ollama (this or another PC)", []],
    ["lmstudio", "LM Studio (this or another PC)", []],
    ["custom", "Custom Provider", []]
  ].map(function (x) { return { id: x[0], name: x[1], models: x[2] }; });
  // Remaining directory entries (catalog/custom) stay available but are not
  // presented as ready integrations.
  [["cohere", "Cohere"], ["ibm", "IBM watsonx"], ["azure", "Azure AI"], ["bedrock", "AWS Bedrock"],
   ["vertex", "Google Vertex AI"], ["cloudflare", "Cloudflare Workers AI"], ["oracle", "Oracle Cloud"],
   ["databricks", "Databricks"], ["clarifai", "Clarifai"], ["nlpcloud", "NLP Cloud"],
   ["replicate", "Replicate"], ["portkey", "Portkey"], ["requesty", "Requesty"], ["eden", "Eden AI"],
   ["vercel", "Vercel AI Gateway"], ["publicai", "PublicAI"], ["synthetic", "Synthetic"],
   ["uncensoredllm", "UncensoredLLM.ai"], ["baidu", "Baidu"], ["tencent", "Tencent"],
   ["sarvam", "Sarvam AI"], ["meta", "Meta"], ["microsoft", "Microsoft AI"], ["opencodezen", "OpenCode Zen"],
   ["llamacpp", "llama.cpp"], ["vllm", "vLLM"], ["localai", "LocalAI"], ["jan", "Jan"],
   ["koboldcpp", "KoboldCpp"], ["sglang", "SGLang"], ["textgenwebui", "text-generation-webui"]
  ].forEach(function (x) { P.splice(P.length - 1, 0, { id: x[0], name: x[1], models: [], catalog: true }); });

  var H = { configs: [], provider: "openai", model: "", models: [], balance: null, busy: false, picker: null };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function prov(id) { return P.filter(function (p) { return p.id === id; })[0] || null; }
  function bridge() { return window.SEVT_AI_HUB_BRIDGE || null; }
  function call(a, d) { var b = bridge(); return b ? b.invoke(a, d || {}) : Promise.resolve({ ok: false, data: { error: "Sign in again to use the AI Hub" } }); }

  function render(root) {
    if (!root) return;
    root.innerHTML =
      '<div class="aih">' +
        '<div class="aih-title">AI Integration Hub</div>' +
        '<div class="aih-sub">Connect your preferred AI.</div>' +
        '<label class="aih-lbl" for="aihProviderBtn">AI Provider</label>' +
        '<button type="button" class="aih-field" id="aihProviderBtn" aria-haspopup="listbox"><span id="aihProviderLabel">OpenAI</span><span class="aih-caret">▾</span></button>' +
        '<label class="aih-lbl" for="aihModelBtn">AI Model</label>' +
        '<button type="button" class="aih-field" id="aihModelBtn" aria-haspopup="listbox"><span id="aihModelLabel">Select a model</span><span class="aih-caret">▾</span></button>' +
        '<label class="aih-lbl" for="aihKey">API Key</label>' +
        '<div class="aih-key"><input class="input" id="aihKey" type="password" autocomplete="off" placeholder="Stored encrypted on your SEVT account"><button type="button" class="aih-mini" id="aihShow">Show</button></div>' +
        '<div class="aih-actions"><button type="button" class="btn primary" id="aihTest">Test Connection</button><button type="button" class="btn" id="aihSave">Save</button></div>' +
        '<div class="aih-status" id="aihStatus"></div>' +
        '<div class="aih-balance" id="aihBalance" hidden></div>' +
        '<details class="aih-adv"><summary>Advanced</summary>' +
          '<div class="aih-adv-body">' +
            '<label class="aih-lbl">Account label <span class="aih-opt">(optional)</span></label><input class="input" id="aihName" placeholder="e.g. Personal">' +
            '<div id="aihExtra"></div>' +
            '<div class="aih-saved"><div class="aih-lbl">Saved accounts</div><div id="aihList"></div></div>' +
          '</div>' +
        '</details>' +
        '<div class="aih-note" id="aihNote"></div>' +
      '</div>';
    root.querySelector("#aihProviderBtn").addEventListener("click", function () { openPicker(root, "provider"); });
    root.querySelector("#aihModelBtn").addEventListener("click", function () { openPicker(root, "model"); });
    root.querySelector("#aihShow").addEventListener("click", function () {
      var k = root.querySelector("#aihKey"); k.type = k.type === "password" ? "text" : "password"; this.textContent = k.type === "password" ? "Show" : "Hide";
    });
    root.querySelector("#aihKey").addEventListener("change", function () { if (this.value.trim()) refreshModels(root); });
    root.querySelector("#aihTest").addEventListener("click", function () { test(root, false); });
    root.querySelector("#aihSave").addEventListener("click", function () { test(root, true); });
    setProvider(root, "openai", true);
    load(root);
    if (!H.catalogSynced) {
      H.catalogSynced = true;
      call("catalog").then(function (r) {
        var list = r && r.ok && r.data && r.data.providers;
        if (!Array.isArray(list) || !list.length) return;
        list.forEach(function (c) {
          var e = prov(c.id);
          if (!e) { P.splice(P.length - 1, 0, { id: c.id, name: c.name, models: (c.models || []).slice(), catalog: !!c.catalog }); return; }
          if (c.name) e.name = c.name;
          if (c.models && c.models.length) e.models = c.models.slice();
          e.catalog = !!c.catalog;
        });
        setProvider(root, H.provider, true);
      });
    }
  }

  function setProvider(root, id, initial) {
    H.provider = id;
    var p = prov(id); if (!p) return;
    root.querySelector("#aihProviderLabel").textContent = p.name;
    var extra = root.querySelector("#aihExtra");
    if (extra) {
      extra.innerHTML = (id === "custom" || id === "ollama" || id === "lmstudio")
        ? '<label class="aih-lbl">Server address</label><input class="input" id="aihBase" placeholder="' + (id === "ollama" ? "http://192.168.1.20:11434" : id === "lmstudio" ? "http://192.168.1.20:1234/v1" : "https://api.example.com/v1") + '">' +
          (id === "custom" ? '<label class="aih-lbl">Protocol</label><select class="input" id="aihProtocol"><option value="openai">OpenAI-compatible</option><option value="anthropic">Anthropic-compatible</option><option value="gemini">Gemini-compatible</option><option value="ollama">Ollama native</option></select>' : '')
        : '';
    }
    H.models = (p.models || []).slice();
    if (!H.models.length) {
      H.model = "";
    } else if (!initial || H.model === "" || !p.models.some(function (m) { return m === H.model; })) {
      H.model = H.models[0];
    }
    root.querySelector("#aihModelLabel").textContent = H.model || (id === "ollama" || id === "lmstudio" ? "Enter the server address, then type the model" : "Select a model");
    var note = root.querySelector("#aihNote");
    if (note) note.textContent = p.catalog ? "Catalog entry. Use Custom Provider or a documented adapter for a working endpoint." : (id === "ollama" || id === "lmstudio" ? "Models are discovered from your private server. Balance is not applicable." : "");
  }

  // AKMS: on a vehicle or coarse-pointer touch device the picker opens in
  // browsing mode; the search field (and the native keyboard) appear only when
  // the owner presses Search.
  function akmOnDemand() {
    var mode = "auto";
    try { mode = localStorage.getItem("sevt.keyboardMode") || "auto"; } catch (e) {}
    if (mode === "off") return false;
    if (mode === "manual") return true;
    var dev = "";
    try { dev = String(localStorage.getItem("sevt.deviceType") || "").toLowerCase(); } catch (e) {}
    if (dev === "vehicle" || dev === "tesla") return true;
    var touch = ("ontouchstart" in window) || (navigator.maxTouchPoints || 0) > 0;
    var coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    return touch && coarse;
  }

  function openPicker(root, kind) {
    closePicker();
    var items = kind === "provider"
      ? P.map(function (p) { return { value: p.id, label: p.name, sub: p.catalog ? "catalog" : "" }; })
      : H.models.map(function (m) { return { value: m, label: m, sub: "" }; });
    var ov = document.createElement("div");
    ov.className = "aih-overlay";
    ov.setAttribute("role", "dialog");
    ov.innerHTML = '<div class="aih-pop"><div class="aih-pop-head"><span>' + (kind === "provider" ? "AI Provider" : "AI Model") + '</span><button type="button" class="aih-x" aria-label="Close">✕</button></div>' +
      '<div class="aih-search-wrap"><button type="button" class="aih-search-launch" id="aihPickLaunch" hidden>Search…</button>' +
        '<input class="input" id="aihPickSearch" placeholder="Search…" autocomplete="off">' +
        '<button type="button" class="aih-search-done" id="aihPickDone" hidden>Done</button></div>' +
      '<div class="aih-results" id="aihPickResults"></div></div>';
    document.body.appendChild(ov);
    document.body.classList.add("aih-modal-open");
    H.picker = ov;
    function close() { closePicker(); }
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    ov.querySelector(".aih-x").addEventListener("click", close);
    var input = ov.querySelector("#aihPickSearch"), res = ov.querySelector("#aihPickResults");
    function list(q) {
      var ql = String(q || "").toLowerCase();
      var f = items.filter(function (x) { return !ql || x.label.toLowerCase().indexOf(ql) !== -1 || x.value.toLowerCase().indexOf(ql) !== -1; });
      res.innerHTML = f.map(function (x) {
        var cur = kind === "provider" ? x.value === H.provider : x.value === H.model;
        return '<button type="button" class="aih-result' + (cur ? " on" : "") + '" data-v="' + esc(x.value) + '"><span class="aih-r-main">' + esc(x.label) + '</span>' + (x.sub ? '<span class="aih-r-sub">' + esc(x.sub) + '</span>' : '') + '</button>';
      }).join("") || '<div class="aih-empty">No match.</div>';
      Array.prototype.forEach.call(res.querySelectorAll("[data-v]"), function (b) {
        b.addEventListener("click", function () {
          var v = b.getAttribute("data-v");
          if (kind === "provider") {
            setProvider(root, v, false);
          } else { H.model = v; root.querySelector("#aihModelLabel").textContent = v; }
          close();
        });
      });
    }
    list("");
    input.addEventListener("input", function () { list(this.value); });
    var launch = ov.querySelector("#aihPickLaunch"), done = ov.querySelector("#aihPickDone");
    if (akmOnDemand()) {
      input.hidden = true; launch.hidden = false;
      launch.addEventListener("click", function () {
        input.hidden = false; launch.hidden = true; done.hidden = false;
        try { input.focus(); } catch (e) {}
      });
      done.addEventListener("click", function () {
        try { input.blur(); } catch (e) {}
        input.hidden = true; done.hidden = true; launch.hidden = false;
        if (input.value.trim()) launch.textContent = "Search: " + input.value.trim();
        var first = res.querySelector("[data-v]"); if (first) { try { first.focus(); } catch (e) {} }
      });
      try { var firstItem = res.querySelector("[data-v]"); if (firstItem) firstItem.focus(); } catch (e) {}
    } else {
      setTimeout(function () { try { input.focus(); } catch (e) {} }, 30);
    }
    ov._key = function (e) { if (e.key === "Escape") close(); };
  }
  function closePicker() {
    if (H.picker && H.picker.parentNode) H.picker.parentNode.removeChild(H.picker);
    H.picker = null; document.body.classList.remove("aih-modal-open");
  }
  document.addEventListener("keydown", function (e) { if (H.picker && H.picker._key) H.picker._key(e); });

  function collect(root) {
    var base = root.querySelector("#aihBase");
    var proto = root.querySelector("#aihProtocol");
    return {
      provider: H.provider,
      name: (root.querySelector("#aihName") || {}).value || prov(H.provider).name,
      baseUrl: base ? base.value.trim() : "",
      protocol: proto ? proto.value : "",
      model: H.model || (root.querySelector("#aihModelLabel").textContent === "Select a model" ? "" : root.querySelector("#aihModelLabel").textContent),
      apiKey: root.querySelector("#aihKey").value.trim()
    };
  }
  function setStatus(root, text, kind) {
    var s = root.querySelector("#aihStatus");
    if (!s) return; s.textContent = text || ""; s.className = "aih-status" + (kind ? " " + kind : "");
  }
  function showBalance(root, b) {
    var el = root.querySelector("#aihBalance");
    if (!el) return;
    if (b && b.ok && b.balance) {
      el.hidden = false;
      el.innerHTML = '<b>' + esc(b.balance.amount) + ' ' + esc(b.balance.currency) + '</b> remaining · ' + esc(b.balance.source || "provider") + ' · checked ' + new Date().toLocaleTimeString();
    } else if (b) {
      el.hidden = false; el.textContent = b.reason || "Balance unavailable through this API";
    }
  }

  function savedConfigFor(provider) {
    var list = (H.configs || []).filter(function (c) { return c.provider === provider; });
    var active = list.filter(function (c) { return c.active; })[0];
    return active || list[0] || null;
  }

  /** Model discovery runs against a draft. Nothing is saved before it works. */
  function refreshModels(root) {
    var key = root.querySelector("#aihKey").value.trim();
    var d = collect(root);
    var saved = savedConfigFor(H.provider);
    if (!key && !saved) return;
    setStatus(root, "Discovering models for " + prov(H.provider).name + "…");
    call("discover_draft", {
      provider: d.provider, protocol: d.protocol, baseUrl: d.baseUrl,
      apiKey: key, id: saved ? saved.id : ""
    }).then(function (r) {
      if (!r.ok) { setStatus(root, "Models could not be discovered: " + ((r.data && (r.data.error || r.data.reason)) || "provider refused"), "err"); return; }
      var ids = ((r.data && r.data.models) || []).map(function (m) { return m.id; });
      if (ids.length) {
        H.models = ids;
        if (!H.model || ids.indexOf(H.model) === -1) H.model = ids[0];
        root.querySelector("#aihModelLabel").textContent = H.model;
        setStatus(root, ids.length + " models available for this account. Select one, then Test Connection.", "ok");
      }
    });
  }

  /** Test first, save only on success. A failed test never replaces the
   *  working provider, credential or active selection. */
  function test(root, saveAfter) {
    var d = collect(root);
    if (!d.model) { setStatus(root, "Choose or enter a model first.", "err"); return; }
    var saved = savedConfigFor(d.provider);
    setStatus(root, "Testing the selected model…");
    call("test_draft", {
      provider: d.provider, protocol: d.protocol, baseUrl: d.baseUrl, model: d.model,
      apiKey: d.apiKey, id: saved ? saved.id : ""
    }).then(function (r) {
      if (!r.ok) {
        setStatus(root, "Connection failed: " + ((r.data && (r.data.result && r.data.result.error)) || (r.data && r.data.error) || "no usable model response") + ". Your saved configuration was not changed.", "err");
        return null;
      }
      var ms = (r.data && r.data.result && r.data.result.latencyMs) || "?";
      setStatus(root, "Connected. The model returned a valid response in " + ms + " ms.", "ok");
      root.querySelector("#aihKey").value = "";
      if (r.data && r.data.balance) showBalance(root, r.data.balance);
      if (!saveAfter) {
        var id = saved ? saved.id : "";
        if (id) call("balance", { id: id }).then(function (b) { if (b && b.ok) showBalance(root, b.data); });
        return null;
      }
      setStatus(root, "Saving the verified configuration…");
      var payload = {
        provider: d.provider, name: d.name, baseUrl: d.baseUrl,
        protocol: d.protocol, model: d.model, apiKey: d.apiKey
      };
      if (saved) payload.id = saved.id;
      return call("save", payload).then(function (sr) {
        if (!sr.ok) { setStatus(root, "Save failed: " + ((sr.data && sr.data.error) || "unknown error"), "err"); return null; }
        return call("activate", { id: sr.data.id }).then(function (ar) {
          if (!ar.ok) { setStatus(root, "Saved, but activation failed.", "err"); return null; }
          var bb = bridge(); if (bb && bb.applied) bb.applied(d);
          setStatus(root, "Connected, saved and active.", "ok");
          return call("balance", { id: sr.data.id }).then(function (b) { if (b && b.ok) showBalance(root, b.data); });
        });
      });
    }).then(function () { load(root, true); });
  }

  function load(root, quiet) {
    return call("list").then(function (r) {
      if (!r.ok) return;
      H.configs = (r.data && r.data.configs) || [];
      var host = root.querySelector("#aihList");
      if (!host) return;
      host.innerHTML = H.configs.length ? H.configs.map(function (c) {
        return '<div class="aih-srow"><span>' + esc(c.name) + ' · ' + esc(c.model || "") + (c.active ? ' <b class="aih-on">active</b>' : '') + '</span><span><button class="aih-mini" data-use="' + esc(c.id) + '">Use</button><button class="aih-mini" data-del="' + esc(c.id) + '">Delete</button></span></div>';
      }).join("") : '<div class="aih-empty">No saved accounts yet.</div>';
      Array.prototype.forEach.call(host.querySelectorAll("[data-use]"), function (b) {
        b.addEventListener("click", function () {
          var c = H.configs.filter(function (x) { return x.id === b.getAttribute("data-use"); })[0];
          call("activate", { id: c.id }).then(function (r) {
            if (!r.ok) { setStatus(root, "Activation failed", "err"); return; }
            setProvider(root, c.provider, false); H.model = c.model; root.querySelector("#aihModelLabel").textContent = c.model;
            var bb = bridge(); if (bb && bb.applied) bb.applied(c);
            setStatus(root, "Active: " + c.name + " · " + c.model, "ok");
            load(root, true);
          });
        });
      });
      Array.prototype.forEach.call(host.querySelectorAll("[data-del]"), function (b) {
        b.addEventListener("click", function () {
          if (!confirm("Delete this saved account? Its encrypted key is deleted too.")) return;
          call("delete", { id: b.getAttribute("data-del") }).then(function () { load(root); });
        });
      });
    });
  }

  window.AIHub = { render: render, providers: P };
})();
