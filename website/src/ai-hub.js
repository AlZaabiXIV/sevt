/*
 * SEVT Stage 03.4-R3 — Universal AI Integration Hub (UAIH) frontend.
 * Provider registry + saved account configurations + model discovery/test.
 * Credentials are sent only to the ai-hub Edge Function, never to providers
 * directly and never stored in preferences.
 */
(function () {
  "use strict";

  var PROVIDERS = [
    // Major providers
    { id: "openai", name: "OpenAI", cat: "Major", status: "ready", base: "https://api.openai.com/v1", docs: "https://platform.openai.com/docs" },
    { id: "anthropic", name: "Anthropic", cat: "Major", status: "ready", base: "https://api.anthropic.com", docs: "https://docs.anthropic.com" },
    { id: "deepseek", name: "DeepSeek", cat: "Major", status: "ready", base: "https://api.deepseek.com/v1", docs: "https://api-docs.deepseek.com" },
    { id: "gemini", name: "Google Gemini", cat: "Major", status: "ready", base: "https://generativelanguage.googleapis.com/v1beta", docs: "https://ai.google.dev/gemini-api/docs" },
    { id: "xai", name: "xAI", cat: "Major", status: "ready", base: "https://api.x.ai/v1", docs: "https://docs.x.ai" },
    { id: "mistral", name: "Mistral AI", cat: "Major", status: "ready", base: "https://api.mistral.ai/v1", docs: "https://docs.mistral.ai" },
    { id: "cohere", name: "Cohere", cat: "Major", status: "catalog", base: "https://api.cohere.com", docs: "https://docs.cohere.com" },
    { id: "nvidia", name: "NVIDIA NIM", cat: "Major", status: "ready", base: "https://integrate.api.nvidia.com/v1", docs: "https://docs.nvidia.com/nim" },
    { id: "ibm", name: "IBM watsonx", cat: "Major", status: "catalog", base: "", docs: "https://www.ibm.com/watsonx" },
    { id: "perplexity", name: "Perplexity", cat: "Major", status: "ready", base: "https://api.perplexity.ai", docs: "https://docs.perplexity.ai" },
    { id: "ai21", name: "AI21 Labs", cat: "Major", status: "ready", base: "https://api.ai21.com/studio/v1", docs: "https://docs.ai21.com" },
    { id: "reka", name: "Reka AI", cat: "Major", status: "ready", base: "https://api.reka.ai/v1", docs: "https://docs.reka.ai" },
    { id: "microsoft", name: "Microsoft Azure AI", cat: "Major", status: "custom", base: "", docs: "https://learn.microsoft.com/azure/ai-services" },
    { id: "meta", name: "Meta (via provider)", cat: "Major", status: "catalog", base: "", docs: "https://www.llama.com" },
    // Asian providers
    { id: "qwen", name: "Alibaba Qwen", cat: "Asia", status: "ready", base: "https://dashscope.aliyuncs.com/compatible-mode/v1", docs: "https://help.aliyun.com/zh/model-studio" },
    { id: "zhipu", name: "Z.ai / Zhipu", cat: "Asia", status: "ready", base: "https://open.bigmodel.cn/api/paas/v4", docs: "https://docs.z.ai" },
    { id: "moonshot", name: "Moonshot / Kimi", cat: "Asia", status: "ready", base: "https://api.moonshot.cn/v1", docs: "https://platform.moonshot.cn/docs" },
    { id: "minimax", name: "MiniMax", cat: "Asia", status: "ready", base: "https://api.minimax.chat/v1", docs: "https://platform.minimaxi.com" },
    { id: "baidu", name: "Baidu", cat: "Asia", status: "catalog", base: "", docs: "https://cloud.baidu.com" },
    { id: "tencent", name: "Tencent", cat: "Asia", status: "catalog", base: "", docs: "https://cloud.tencent.com" },
    { id: "bytedance", name: "ByteDance Volcano", cat: "Asia", status: "ready", base: "https://ark.cn-beijing.volces.com/api/v3", docs: "https://www.volcengine.com" },
    { id: "sarvam", name: "Sarvam AI", cat: "Asia", status: "catalog", base: "", docs: "https://docs.sarvam.ai" },
    // Aggregators
    { id: "openrouter", name: "OpenRouter", cat: "Aggregator", status: "ready", base: "https://openrouter.ai/api/v1", docs: "https://openrouter.ai/docs" },
    { id: "together", name: "Together AI", cat: "Aggregator", status: "ready", base: "https://api.together.xyz/v1", docs: "https://docs.together.ai" },
    { id: "fireworks", name: "Fireworks AI", cat: "Aggregator", status: "ready", base: "https://api.fireworks.ai/inference/v1", docs: "https://docs.fireworks.ai" },
    { id: "cerebras", name: "Cerebras", cat: "Aggregator", status: "ready", base: "https://api.cerebras.ai/v1", docs: "https://inference-docs.cerebras.ai" },
    { id: "groq", name: "Groq", cat: "Aggregator", status: "ready", base: "https://api.groq.com/openai/v1", docs: "https://console.groq.com/docs" },
    { id: "deepinfra", name: "DeepInfra", cat: "Aggregator", status: "ready", base: "https://api.deepinfra.com/v1/openai", docs: "https://deepinfra.com/docs" },
    { id: "sambanova", name: "SambaNova", cat: "Aggregator", status: "ready", base: "https://api.sambanova.ai/v1", docs: "https://docs.sambanova.ai" },
    { id: "hyperbolic", name: "Hyperbolic", cat: "Aggregator", status: "ready", base: "https://api.hyperbolic.xyz/v1", docs: "https://docs.hyperbolic.xyz" },
    { id: "novita", name: "Novita AI", cat: "Aggregator", status: "ready", base: "https://api.novita.ai/v3/openai", docs: "https://novita.ai/docs" },
    { id: "nebius", name: "Nebius AI", cat: "Aggregator", status: "ready", base: "https://api.studio.nebius.ai/v1", docs: "https://docs.nebius.com" },
    { id: "chutes", name: "Chutes", cat: "Aggregator", status: "ready", base: "https://llm.chutes.ai/v1", docs: "https://chutes.ai" },
    { id: "featherless", name: "Featherless AI", cat: "Aggregator", status: "ready", base: "https://api.featherless.ai/v1", docs: "https://featherless.ai" },
    { id: "nanogpt", name: "NanoGPT", cat: "Aggregator", status: "ready", base: "https://nano-gpt.com/api/v1", docs: "https://nano-gpt.com/api" },
    { id: "huggingface", name: "Hugging Face", cat: "Aggregator", status: "ready", base: "https://router.huggingface.co/v1", docs: "https://huggingface.co/docs/inference-providers" },
    { id: "replicate", name: "Replicate", cat: "Aggregator", status: "catalog", base: "", docs: "https://replicate.com/docs" },
    { id: "portkey", name: "Portkey", cat: "Gateway", status: "custom", base: "", docs: "https://portkey.ai/docs" },
    { id: "requesty", name: "Requesty", cat: "Gateway", status: "custom", base: "", docs: "https://requesty.ai" },
    { id: "eden", name: "Eden AI", cat: "Gateway", status: "custom", base: "", docs: "https://docs.edenai.co" },
    { id: "vercel", name: "Vercel AI Gateway", cat: "Gateway", status: "custom", base: "", docs: "https://vercel.com/docs/ai-gateway" },
    { id: "publicai", name: "PublicAI", cat: "Aggregator", status: "pending", base: "", docs: "" },
    { id: "synthetic", name: "Synthetic", cat: "Aggregator", status: "pending", base: "", docs: "" },
    // Cloud platforms
    { id: "azure", name: "Azure OpenAI", cat: "Cloud", status: "custom", base: "", docs: "https://learn.microsoft.com/azure/ai-services/openai" },
    { id: "bedrock", name: "AWS Bedrock", cat: "Cloud", status: "catalog", base: "", docs: "https://docs.aws.amazon.com/bedrock" },
    { id: "vertex", name: "Google Vertex AI", cat: "Cloud", status: "catalog", base: "", docs: "https://cloud.google.com/vertex-ai/docs" },
    { id: "cloudflare", name: "Cloudflare Workers AI", cat: "Cloud", status: "catalog", base: "", docs: "https://developers.cloudflare.com/workers-ai" },
    { id: "oracle", name: "Oracle Cloud AI", cat: "Cloud", status: "catalog", base: "", docs: "" },
    { id: "databricks", name: "Databricks", cat: "Cloud", status: "catalog", base: "", docs: "" },
    { id: "githubmodels", name: "GitHub Models", cat: "Cloud", status: "ready", base: "https://models.inference.ai.azure.com", docs: "https://docs.github.com/github-models" },
    { id: "baseten", name: "Baseten", cat: "Cloud", status: "ready", base: "https://inference.baseten.co/v1", docs: "https://docs.baseten.co" },
    { id: "friendliai", name: "FriendliAI", cat: "Cloud", status: "ready", base: "https://api.friendli.ai/serverless/v1", docs: "https://docs.friendli.ai" },
    { id: "clarifai", name: "Clarifai", cat: "Cloud", status: "catalog", base: "", docs: "" },
    { id: "nlpcloud", name: "NLP Cloud", cat: "Cloud", status: "catalog", base: "", docs: "" },
    { id: "opencodezen", name: "OpenCode Zen", cat: "Cloud", status: "pending", base: "", docs: "" },
    // Community / uncensored
    { id: "venice", name: "Venice.ai", cat: "Community", status: "ready", base: "https://api.venice.ai/api/v1", docs: "https://docs.venice.ai" },
    { id: "abliteration", name: "Abliteration.ai", cat: "Community", status: "ready", base: "https://api.abliteration.ai/v1", docs: "https://abliteration.ai" },
    { id: "uncensoredllm", name: "UncensoredLLM.ai", cat: "Community", status: "pending", base: "", docs: "" },
    // Local
    { id: "ollama", name: "Ollama (this or another PC)", cat: "Local", status: "ready", base: "http://127.0.0.1:11434", docs: "https://docs.ollama.com/api" },
    { id: "lmstudio", name: "LM Studio (this or another PC)", cat: "Local", status: "ready", base: "http://127.0.0.1:1234/v1", docs: "https://lmstudio.ai/docs/api" },
    { id: "llamacpp", name: "llama.cpp server", cat: "Local", status: "custom", base: "", docs: "https://github.com/ggml-org/llama.cpp" },
    { id: "vllm", name: "vLLM", cat: "Local", status: "custom", base: "", docs: "https://docs.vllm.ai" },
    { id: "localai", name: "LocalAI", cat: "Local", status: "custom", base: "", docs: "https://localai.io" },
    { id: "jan", name: "Jan", cat: "Local", status: "custom", base: "", docs: "https://jan.ai/docs" },
    { id: "koboldcpp", name: "KoboldCpp", cat: "Local", status: "custom", base: "", docs: "https://github.com/LostRuins/koboldcpp" },
    { id: "sglang", name: "SGLang", cat: "Local", status: "custom", base: "", docs: "https://docs.sglang.ai" },
    { id: "textgenwebui", name: "text-generation-webui", cat: "Local", status: "custom", base: "", docs: "https://github.com/oobabooga/text-generation-webui" },
    // Custom last
    { id: "custom", name: "Custom Provider", cat: "Custom", status: "custom", base: "", docs: "" }
  ];

  var HUB = { configs: [], current: null, models: [], balance: null, test: null, busy: false };

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function byId(id) { return PROVIDERS.filter(function (p) { return p.id === id; })[0] || null; }
  function bridge() { return window.SEVT_AI_HUB_BRIDGE || null; }
  function call(action, data) {
    var b = bridge();
    if (!b) return Promise.resolve({ ok: false, data: { error: "AI Hub bridge unavailable; sign in again" } });
    return b.invoke(action, data || {});
  }
  function statusLabel(s) {
    return ({ ready: "Integration ready", custom: "Compatible — base URL required", catalog: "Catalog only", pending: "Verification pending" })[s] || s;
  }

  function render(root) {
    if (!root) return;
    root.innerHTML = '<div class="aihub">' +
      '<div class="aihub-head"><div><div class="aihub-kicker">UNIVERSAL AI</div><h3>Integration Hub</h3></div>' +
      '<button class="btn" id="aihubRefresh">Refresh</button></div>' +
      '<div class="aihub-grid">' +
        '<div class="aihub-col">' +
          '<label class="aihub-lbl">Provider</label><input class="input" id="aihubProviderSearch" placeholder="Search providers…" autocomplete="off">' +
          '<select class="input" id="aihubProvider"></select>' +
          '<div class="aihub-note" id="aihubProviderNote"></div>' +
          '<label class="aihub-lbl">Configuration name</label><input class="input" id="aihubName" placeholder="e.g. OpenRouter — Personal">' +
          '<label class="aihub-lbl">API key</label><div class="aihub-key"><input class="input" id="aihubKey" type="password" placeholder="Stored encrypted on the SEVT backend"><button class="btn" id="aihubKeyShow" type="button">Show</button></div>' +
          '<label class="aihub-lbl">Base URL <span class="aihub-opt">(required for custom/local, optional override)</span></label><input class="input" id="aihubBase" placeholder="https://…">' +
          '<label class="aihub-lbl">Model</label><div class="aihub-key"><input class="input" id="aihubModel" placeholder="Exact model ID"><button class="btn" id="aihubDiscover" type="button">Discover</button></div>' +
          '<div class="aihub-models" id="aihubModels"></div>' +
          '<div class="aihub-actions"><button class="btn primary" id="aihubSave">Save configuration</button><button class="btn" id="aihubTest">Test connection</button><button class="btn" id="aihubBalance">Balance</button></div>' +
          '<div class="aihub-status" id="aihubStatus">Sign in to manage AI configurations.</div>' +
        '</div>' +
        '<div class="aihub-col">' +
          '<div class="aihub-lbl">My AI configurations</div><div id="aihubList" class="aihub-list"></div>' +
          '<div class="aihub-note" style="margin-top:10px">One provider account can authorize many models. Changing the model keeps the same encrypted credential. Secrets never enter preferences, logs or the page source.</div>' +
        '</div>' +
      '</div></div>';
    var sel = root.querySelector("#aihubProvider");
    PROVIDERS.forEach(function (p) {
      var o = document.createElement("option");
      o.value = p.id; o.textContent = p.name + " — " + p.cat;
      sel.appendChild(o);
    });
    sel.value = "openai";
    root.querySelector("#aihubProviderSearch").addEventListener("input", function () {
      var q = this.value.toLowerCase();
      Array.prototype.forEach.call(sel.options, function (o) {
        var p = byId(o.value); o.hidden = !!(q && p && (p.name + " " + p.cat).toLowerCase().indexOf(q) === -1);
      });
    });
    sel.addEventListener("change", function () { onProvider(root); });
    root.querySelector("#aihubKeyShow").addEventListener("click", function () {
      var k = root.querySelector("#aihubKey");
      k.type = k.type === "password" ? "text" : "password";
      this.textContent = k.type === "password" ? "Show" : "Hide";
    });
    root.querySelector("#aihubSave").addEventListener("click", function () { save(root); });
    root.querySelector("#aihubTest").addEventListener("click", function () { test(root); });
    root.querySelector("#aihubDiscover").addEventListener("click", function () { discover(root); });
    root.querySelector("#aihubBalance").addEventListener("click", function () { balance(root); });
    root.querySelector("#aihubRefresh").addEventListener("click", function () { load(root); });
    onProvider(root);
    load(root);
  }

  function onProvider(root) {
    var p = byId(root.querySelector("#aihubProvider").value);
    if (!p) return;
    var base = root.querySelector("#aihubBase");
    if (!base.value || base.getAttribute("data-auto") === "1") {
      base.value = p.base || "";
      base.setAttribute("data-auto", "1");
    }
    base.addEventListener("input", function () { base.setAttribute("data-auto", "0"); }, { once: true });
    var note = root.querySelector("#aihubProviderNote");
    note.textContent = p.name + " · " + p.cat + " · " + statusLabel(p.status) + (p.docs ? " · docs: " + p.docs : "");
    root.querySelector("#aihubModel").placeholder = p.status === "catalog" ? "Catalog entry — use Custom Provider for a working endpoint" : "Exact model ID";
  }

  function load(root, quiet) {
    if (!root) return Promise.resolve();
    var status = root.querySelector("#aihubStatus");
    return call("list").then(function (r) {
      if (!r.ok) { if (!quiet && status) status.textContent = (r.data && r.data.error) || "Could not load configurations"; return; }
      HUB.configs = (r.data && r.data.configs) || [];
      renderList(root);
      if (!quiet && status) status.textContent = HUB.configs.length ? "Saved configurations: " + HUB.configs.length : "No saved configurations yet.";
    });
  }

  function renderList(root) {
    var host = root.querySelector("#aihubList");
    if (!host) return;
    if (!HUB.configs.length) { host.innerHTML = '<div class="aihub-note">Nothing saved yet.</div>'; return; }
    host.innerHTML = HUB.configs.map(function (c) {
      var p = byId(c.provider);
      var tested = c.last_test ? (c.last_test.ok ? "tested · " + c.last_test.latencyMs + " ms" : "test failed") : "not tested";
      return '<div class="aihub-row" data-id="' + esc(c.id) + '">' +
        '<div class="aihub-row-main"><div class="aihub-row-name">' + esc(c.name) + (c.active ? ' <span class="aihub-active">ACTIVE</span>' : '') + '</div>' +
        '<div class="aihub-note">' + esc(p ? p.name : c.provider) + ' · ' + esc(c.model || "") + ' · ' + esc(tested) + '</div></div>' +
        '<div class="aihub-row-actions"><button class="btn" data-act="use">Use</button><button class="btn" data-act="test">Test</button><button class="btn" data-act="del">Delete</button></div></div>';
    }).join("");
    Array.prototype.forEach.call(host.querySelectorAll(".aihub-row"), function (row) {
      var id = row.getAttribute("data-id");
      var cfg = HUB.configs.filter(function (x) { return x.id === id; })[0];
      row.querySelector('[data-act="use"]').addEventListener("click", function () { activate(root, cfg); });
      row.querySelector('[data-act="test"]').addEventListener("click", function () { testConfig(root, cfg); });
      row.querySelector('[data-act="del"]').addEventListener("click", function () { remove(root, cfg); });
    });
  }

  function setStatus(root, text, kind) {
    var s = root.querySelector("#aihubStatus");
    if (!s) return;
    s.textContent = text;
    s.className = "aihub-status" + (kind ? " " + kind : "");
  }

  function collect(root) {
    return {
      provider: root.querySelector("#aihubProvider").value,
      name: root.querySelector("#aihubName").value.trim() || (byId(root.querySelector("#aihubProvider").value) || {}).name,
      baseUrl: root.querySelector("#aihubBase").value.trim(),
      model: root.querySelector("#aihubModel").value.trim(),
      apiKey: root.querySelector("#aihubKey").value.trim()
    };
  }

  function save(root) {
    var d = collect(root);
    if (!d.model) { setStatus(root, "Enter or discover a model ID first.", "err"); return; }
    if (!d.apiKey && d.provider !== "ollama") { setStatus(root, "Enter the provider API key (it is stored encrypted).", "err"); return; }
    setStatus(root, "Saving configuration…");
    call("save", d).then(function (r) {
      if (!r.ok) { setStatus(root, (r.data && r.data.error) || "Save failed", "err"); return; }
      root.querySelector("#aihubKey").value = "";
      setStatus(root, "Saved. Use Test connection to verify the exact model.", "ok");
      load(root);
    });
  }

  function discover(root) {
    var d = collect(root);
    if (!d.apiKey) { setStatus(root, "Enter the API key, then Save before discovering models.", "err"); return; }
    setStatus(root, "Saving, then discovering models…");
    call("save", d).then(function (sr) {
      if (!sr.ok) { setStatus(root, (sr.data && sr.data.error) || "Save failed", "err"); return null; }
      return call("discover", { id: sr.data.id });
    }).then(function (r) {
      if (!r) return;
      if (!r.ok) { setStatus(root, "Model discovery unavailable: " + ((r.data && (r.data.error || r.data.reason)) || "provider refused"), "err"); return; }
      HUB.models = (r.data && r.data.models) || [];
      renderModels(root);
      root.querySelector("#aihubKey").value = "";
      setStatus(root, HUB.models.length + " models discovered. Select one or type an exact ID.", "ok");
    });
  }

  function renderModels(root) {
    var host = root.querySelector("#aihubModels");
    if (!host) return;
    if (!HUB.models.length) { host.innerHTML = ""; return; }
    host.innerHTML = '<input class="input" id="aihubModelSearch" placeholder="Filter ' + HUB.models.length + ' models…"><div class="aihub-model-list" id="aihubModelList"></div>';
    function list(q) {
      var ql = String(q || "").toLowerCase();
      var arr = HUB.models.filter(function (m) { return !ql || m.id.toLowerCase().indexOf(ql) !== -1; }).slice(0, 120);
      var el = root.querySelector("#aihubModelList");
      el.innerHTML = arr.map(function (m) { return '<button type="button" class="aihub-model" data-m="' + esc(m.id) + '">' + esc(m.id) + '</button>'; }).join("") || '<div class="aihub-note">No match.</div>';
      Array.prototype.forEach.call(el.querySelectorAll("[data-m]"), function (b) {
        b.addEventListener("click", function () { root.querySelector("#aihubModel").value = b.getAttribute("data-m"); root.querySelector("#aihubModel").focus(); });
      });
    }
    list("");
    root.querySelector("#aihubModelSearch").addEventListener("input", function () { list(this.value); });
  }

  function test(root) {
    var d = collect(root);
    if (!d.model) { setStatus(root, "Select or type the exact model ID first.", "err"); return; }
    setStatus(root, "Saving, then testing the exact model…");
    call("save", d).then(function (sr) {
      if (!sr.ok) { setStatus(root, (sr.data && sr.data.error) || "Save failed", "err"); return null; }
      return call("test", { id: sr.data.id });
    }).then(function (r) {
      if (!r) return;
      if (!r.ok) { setStatus(root, "Connection failed: " + ((r.data && (r.data.error || r.data.message)) || "no usable model response"), "err"); load(root); return; }
      var res = (r.data && r.data.result) || {};
      setStatus(root, "Connected. The model returned a valid response in " + (res.latencyMs || "?") + " ms.", "ok");
      load(root, true);
    });
  }

  function testConfig(root, cfg) {
    setStatus(root, "Testing " + cfg.name + "…");
    call("test", { id: cfg.id }).then(function (r) {
      if (!r.ok) { setStatus(root, "Test failed: " + ((r.data && r.data.error) || "no usable response"), "err"); }
      else setStatus(root, "Model responded successfully.", "ok");
      load(root, true);
    });
  }

  function activate(root, cfg) {
    setStatus(root, "Activating " + cfg.name + "…");
    call("activate", { id: cfg.id }).then(function (r) {
      if (!r.ok) { setStatus(root, (r.data && r.data.error) || "Activation failed", "err"); return; }
      setStatus(root, "Active. New assistant requests use this provider, account and model.", "ok");
      var b = bridge();
      if (b && b.applied) b.applied(cfg);
      load(root, true);
    });
  }

  function remove(root, cfg) {
    if (!window.confirm("Delete the saved configuration “" + cfg.name + "”? Its encrypted credential is deleted too. Other providers are not affected.")) return;
    call("delete", { id: cfg.id }).then(function (r) {
      setStatus(root, r.ok ? "Configuration deleted." : "Delete failed.", r.ok ? "ok" : "err");
      load(root);
    });
  }

  function balance(root) {
    var d = collect(root);
    setStatus(root, "Saving, then reading the provider balance…");
    call("save", d).then(function (sr) {
      if (!sr.ok) { setStatus(root, (sr.data && sr.data.error) || "Save failed", "err"); return null; }
      return call("balance", { id: sr.data.id });
    }).then(function (r) {
      if (!r) return;
      var b = r.data || {};
      if (b.ok && b.balance) {
        setStatus(root, "Remaining balance: " + b.balance.amount + " " + b.balance.currency + " (" + (b.balance.source || "provider") + ").", "ok");
      } else {
        setStatus(root, (b.reason || "Balance unavailable through this API") + ". Usage is not substituted for balance.", "warn");
      }
    });
  }

  window.AIHub = { render: render, providers: PROVIDERS };
})();
