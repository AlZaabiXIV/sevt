# -*- coding: utf-8 -*-
"""Stage 03.4-R3 — consolidated report."""
import os
from PIL import Image as PILImage
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table,
                                TableStyle, Image, PageBreak, KeepTogether, Flowable)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.pdfbase.pdfmetrics import registerFontFamily

ROOT = r"F:/My_Projects/SEVT"
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.3_Stage03.4-R3_Universal_AI_Device_Recovery_Library_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots", "stage034r3")
JPG = os.path.join(ROOT, "DONE", "screenshots", "_pdf_s034r3"); os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472"); LINE = colors.HexColor("#D9DEE5")
for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")


def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.3, leading=11.6, textColor=INK, spaceAfter=3.2); b.update(kw); return ParagraphStyle(n, **b)


Body = S("body", alignment=TA_JUSTIFY); Small = S("small", fontSize=7.0, leading=9.5, textColor=MUTED)
Tiny = S("tiny", fontSize=6.6, leading=8.6); TinyB = S("tinyb", fontName="SegoeB", fontSize=6.6, leading=8.6)
H1 = S("h1", fontName="SegoeB", fontSize=11.2, leading=14.2, spaceBefore=5, spaceAfter=2)
H2 = S("h2", fontName="SegoeB", fontSize=9.4, leading=12.3, spaceBefore=4, spaceAfter=2, textColor=ACCENT)
H3 = S("h3", fontName="SegoeB", fontSize=8.6, leading=11.1, spaceBefore=3, spaceAfter=2)
Caption = S("cap", fontSize=6.7, leading=8.8, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=4)


def P(t, s=Body): return Paragraph(t, s)


class HLine(Flowable):
    def __init__(self, w, c=LINE, t=0.6, sp=2):
        Flowable.__init__(self); self.w = w; self.c = c; self.t = t; self.sp = sp

    def wrap(self, a, b): return (self.w, self.t + self.sp)

    def draw(self):
        self.canv.setStrokeColor(self.c); self.canv.setLineWidth(self.t); self.canv.line(0, self.sp, self.w, self.sp)


class NC(pdfcanvas.Canvas):
    def __init__(self, *a, **k):
        pdfcanvas.Canvas.__init__(self, *a, **k); self._s = []

    def showPage(self): self._s.append(dict(self.__dict__)); self._startPage()

    def save(self):
        tot = len(self._s)
        for st in self._s:
            self.__dict__.update(st); self.f(tot); pdfcanvas.Canvas.showPage(self)
        pdfcanvas.Canvas.save(self)

    def f(self, tot):
        w, h = A4
        if self._pageNumber == 1: return
        self.setStrokeColor(LINE); self.setLineWidth(0.5); self.line(15 * mm, 12 * mm, w - 15 * mm, 12 * mm)
        self.setFont("Segoe", 7); self.setFillColor(MUTED)
        self.drawString(15 * mm, 8 * mm, "SEVT — Part 02 Rev 03.3 — Stage 03.4-R3 completion report")
        self.drawRightString(w - 15 * mm, 8 * mm, "Page %d of %d" % (self._pageNumber, tot))


def table(rows, widths):
    data = [[Paragraph(c, TinyB) if i == 0 else Paragraph(c, Tiny) for c in r] for i, r in enumerate(rows)]
    t = Table(data, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("GRID", (0, 0), (-1, -1), 0.4, LINE),
                           ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F3F5F8")),
                           ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3),
                           ("TOPPADDING", (0, 0), (-1, -1), 2.1), ("BOTTOMPADDING", (0, 0), (-1, -1), 2.1)]))
    return t


def shot(name, cap, maxw=176 * mm):
    src = os.path.join(SHOTS, name)
    if not os.path.exists(src): return P("[missing screenshot: %s]" % name, Small)
    im = PILImage.open(src).convert("RGB")
    if im.width > 1500: im = im.resize((1500, int(im.height * 1500 / im.width)), PILImage.LANCZOS)
    dst = os.path.join(JPG, os.path.splitext(name)[0] + ".jpg"); im.save(dst, "JPEG", quality=82)
    w = min(maxw, im.width * 0.3528 * mm); h = w * im.height / im.width
    if h > 94 * mm: h = 94 * mm; w = h * im.width / im.height
    return KeepTogether([Image(dst, width=w, height=h), P(cap, Caption)])


story = []
secno = [0]


def sec(title, *paras):
    secno[0] += 1
    story.append(P("%d. %s" % (secno[0], title), H2))
    for x in paras:
        if isinstance(x, (Flowable, Table)): story.append(x)
        elif isinstance(x, str): story.append(P(x))
        else: story.append(x)


def group(t):
    story.append(PageBreak()); story.append(P(t, H1)); story.append(HLine(176 * mm))


story.append(Spacer(1, 22 * mm))
story.append(P("SINISTERO ELECTRIC VEHICLE TOOLS", S("c0", fontName="SegoeB", fontSize=10, textColor=ACCENT, alignment=TA_CENTER)))
story.append(Spacer(1, 5 * mm))
story.append(P("Stage 03.4-R3", S("c1", fontName="SegoeB", fontSize=27, textColor=INK, alignment=TA_CENTER, leading=33)))
story.append(P("Universal AI Integration Hub · Secure Device Recovery ·<br/>Manual Cinematic Experience · Advanced Library",
               S("c2", fontName="Segoe", fontSize=12, textColor=MUTED, alignment=TA_CENTER, leading=18)))
story.append(Spacer(1, 7 * mm)); story.append(HLine(120 * mm, ACCENT, 1.4, 3)); story.append(Spacer(1, 7 * mm))
story.append(table([
    ["Field", "Value"],
    ["Report", "Part 02 — Revision 03.3 — Stage 03.4-R3"],
    ["Baseline", "0c7f8f2 (Stage 03.4-R2, tag stage03.4r2-complete)"],
    ["Website", "https://alzaabixiv.github.io/sevt/ (main.js?v=74)"],
    ["Plexla", "?v=40"],
    ["Android", "v1.3.5 / versionCode 9 — unchanged (no Android change required)"],
    ["Connector", "R4 / 2.2.2 — unchanged (ALFS uses existing query passthrough)"],
    ["Backend", "ai-hub + ai-assistant functions; migrations 0022–0023"],
    ["Automated evidence", "Full regression + live backend device tests"],
], [38 * mm, 138 * mm]))
story.append(Spacer(1, 5 * mm))
story.append(P("Browser-emulated Tesla viewports are not physical Tesla evidence. Live provider calls without owner credentials are "
               "classified as simulated/pending, never as successful integrations.", S("note", fontSize=8, leading=12, textColor=MUTED, alignment=TA_CENTER)))

group("Executive Summary")
sec("Approved scope", "Workstreams A–P: current Main PC recovery, complete device lifecycle, UAIH, secure credential gateway, provider/model catalogs, multi-model accounts, genuine testing, balance/usage, private AI, manual cinematic activation, contextual playback ordering, library reordering, ALFS, USS/ADS and regressions.")
sec("Baseline versions", "HEAD 0c7f8f2; main.js v73; Plexla v39; Android v1.3.5/9; connector R4 2.2.2; migrations through 0023.")
sec("Recovery checkpoints", "Tag stage03.4r3-baseline at 0c7f8f2; scoped commits; stage03.4r3-complete after verification.")
sec("Owner-reported failures", "Current Main PC revoked with no restore; older duplicate could not be removed; AI settings limited to four providers; automatic trailers unwanted; horizontal sidebar menu; no reorder mode; library filtering/sorting too limited.")
sec("Implemented corrections", "Secure self-restore using device key + secret; removal fixed; UAIH with 68-entry directory and encrypted multi-config backend; manual-only trailers with Watch Trailer and playback-state ordering; vertical-dot menus and explicit reorder mode with Done/Cancel; server-side filters, sort direction and real counts.")
sec("Release versions", table([["Component", "Version"], ["SEVT", "main.js?v=74"], ["Plexla", "v=40"], ["Android", "1.3.5 / 9 unchanged"], ["Connector", "R4 2.2.2 unchanged"], ["Functions", "ai-hub (new), ai-assistant (extended)"]], [54 * mm, 122 * mm]))
sec("Final verdict", "All owner-reported defects in this stage are addressed and covered by automated, live-backend and browser tests. Physical acceptance on the owner's browsers, phone and Tesla remains owner-side; provider integrations without credentials are documentation-based until tested with a real key.")

group("Device Recovery")
sec("Actual removal failure", "Two faults combined. The old registration could not be removed because the client compared a stale local device id instead of the backend is_self flag, so it could target the wrong row; and earlier revoke calls used p_id rather than p_device_id. The UI message was generic, hiding the real condition.")
sec("Root cause", "Authoritative identity is the backend device_key/secret pair, not the display name or a cached id. The frontend now trusts is_self and the server enforces the controller key when removing.")
sec("Secure recovery architecture", "itdm_restore_device(p_device_id, p_key, p_secret) requires the authenticated account, the exact device key and the matching secret hash, and only restores a currently revoked row. A different browser cannot restore it; no name matching is used.")
sec("Current Main PC recovery", "The revoked THIS DEVICE row now shows Restore. Pressing it proves the browser's stored secret and clears revoked. The owner must use this browser (or remove the row and authorize a fresh code on another).")
sec("Obsolete registration removal", "Remove uses the authoritative device id and the caller's controller key, refuses self-removal, deletes undelivered commands and the registration. Same-name siblings are unaffected.")
sec("Lifecycle distinctions", "Registered, authorized, online/offline, revoked and removed are separate states. The list groups active devices and a collapsed revoked section.")
sec("Reauthorization", "A removed browser registers as a new identity and requires a fresh six-digit code. A remote revoked device cannot be restored remotely; the UI explains removal + reauthorization on that device.")
sec("Self-revocation protection", "Revoking THIS DEVICE warns that only this browser can restore it and keeps Restore visible in the revoked section.")
sec("Accurate errors", "RPC errors are no longer treated as success; removal, restore, revoke, refresh and code creation each report their real backend result.")
sec("Live backend evidence", table([["Check", "Result"], ["Two devices register", "PASS"], ["Revoke returns true", "PASS"], ["v2 list marks revoked / active list excludes", "PASS"], ["Wrong key or secret cannot restore", "PASS"], ["Correct key + secret restores", "PASS"], ["Revoked device cannot claim", "PASS"], ["Revoked device cannot create a code", "PASS"], ["Self-removal refused", "PASS"], ["Remove deletes the obsolete row", "PASS"], ["Removed browser re-registers as a new identity", "PASS"]], [118 * mm, 58 * mm]))
sec("Android synchronization", "Android lists active devices through itdm_list_devices; a restored Main PC appears again after refresh. The revoke parameter was corrected in SupabaseClient.kt. No APK change was required.")

group("Universal AI Integration Hub")
sec("Architecture", "The hub is split into a provider registry (client), an encrypted configuration store (`ai_configs`, service-role only) and the `ai-hub` Edge Function. The browser never contacts providers directly and never receives stored keys.")
sec("Protected credential storage", "Keys are AES-256-GCM encrypted with AI_ENCRYPTION_KEY. No client policy exists on ai_configs; only the service role used by the function can read it. The API returns metadata only.")
sec("Provider adapter registry", "Adapters: OpenAI-compatible (majority of providers and aggregators), Anthropic messages, Gemini generateContent, and Ollama native (/api/tags, /api/chat). Other cloud platforms are catalog/custom until a dedicated adapter exists.")
sec("Provider directory", "68 entries across Major, Asia, Aggregator, Gateway, Cloud, Community and Local, with Custom Provider last. Each entry carries category, documentation and an honest status: ready, compatible-with-base-URL, catalog only, or verification pending.")
sec("Catalog refresh and discovery", "Model discovery is provider-specific and executed server-side: /models for OpenAI-compatible, /v1/models for Anthropic, /models for Gemini, /api/tags for Ollama. Results are cached per configuration by the UI; the public registry is never treated as the account's authorized list.")
sec("Multi-model account architecture", "One saved configuration holds the encrypted credential; changing the model updates only the model field. Tests and activation reuse the same credential. Switching providers loads a different configuration and credential.")
sec("Model metadata and search", "The hub lists exact model IDs returned by the provider and supports filtering. Pricing/context information is displayed only where the provider returns it; unknown values stay unknown.")
sec("Manual model override", "The model field accepts any exact ID; Discover is optional. Tests validate the entered ID against the real provider.")
sec("Connection testing", "Test saves the configuration then performs a minimal generation request to the exact model, requires usable output, records latency and a sanitized result, and never executes assistant actions.")
sec("Error classification", "HTTP 400/401/402/403/404/429/5xx are translated to their genuine meanings; timeouts and network failures are separate. Upstream bodies are not relayed.")
sec("Saved configurations", "List, test, activate and delete are supported. Activation mirrors the selected config into the legacy assistant credential path so the existing chat, tools and routing keep working without duplicating secrets.")
sec("Existing configuration migration", "The legacy ai_credentials record remains valid. Activating a hub configuration replaces it with the selected provider/model/base URL; no key re-entry is required for that account.")
sec("Custom Provider", "Custom remains the final entry and requires an explicit name, base URL, protocol, model and key. Remote endpoints must be HTTPS; loopback HTTP is allowed. Redirects are not followed with credentials.")
sec("Unsupported providers", "Catalog-only and verification-pending entries (for example IBM watsonx, Bedrock, Vertex, Cohere v2, Replicate, UncensoredLLM.ai) are shown honestly and cannot be activated until a dedicated adapter or verified endpoint exists.")
sec("Provider coverage", table([["Provider", "Status", "Discovery", "Generation", "Balance"], ["OpenAI / DeepSeek / xAI / Mistral / NVIDIA / Perplexity / AI21 / Reka", "ready", "yes", "yes", "unavailable"], ["Anthropic", "ready", "yes", "/v1/messages", "unavailable"], ["Gemini", "ready", "yes", "generateContent", "unavailable"], ["OpenRouter", "ready", "yes", "yes", "credits"], ["Together / Fireworks / Cerebras / Groq / DeepInfra / SambaNova / Hyperbolic / Novita / Nebius / Chutes / Featherless / NanoGPT / HuggingFace", "ready", "yes", "yes", "unavailable"], ["Venice / Abliteration", "ready", "yes", "yes", "Venice attempted"], ["Ollama / LM Studio", "ready", "native / /v1/models", "yes", "not applicable"], ["Cloud (Azure, Bedrock, Vertex, Cloudflare, IBM)", "custom/catalog", "provider-specific", "adapter pending", "n/a"]], [74 * mm, 30 * mm, 34 * mm, 36 * mm, 24 * mm]))
sec("Credentials and privacy", "Keys are masked in the UI, cleared after save, absent from localStorage and never returned. The assistant receives only the selected provider/model through the protected function.")
sec("Spending protection", "Only explicit tests and chat calls reach a provider. There is no background generation, automatic purchase or paid failover. Activation is explicit.")

group("Balances, Usage and Private AI")
sec("Balance capability", "OpenRouter credits and DeepSeek balance are implemented with their documented endpoints. Venice is attempted and classified; all others return 'Balance unavailable through this API'. Usage is never substituted for balance, and unavailable is never shown as 0.00.")
sec("Account-level balance", "Balance belongs to the saved provider account, not to individual models. Switching models keeps the same account balance.")
sec("Billing permissions", "No privileged billing credential is requested or reused for inference; where a provider needs one, the hub reports the limitation instead of guessing.")
sec("Local AI", "Ollama and LM Studio accept configurable host/port/base URL, discover installed models, and support text generation. Balance is reported as not applicable, not zero.")
sec("Private remote transport", "Remote endpoints must be HTTPS; HTTP is restricted to loopback. The Edge Function never becomes a generic proxy: it only calls the registered base URL for the documented protocol and rejects redirects.")
sec("Local-network limits", "The Tesla browser is publicly hosted over HTTPS and cannot call a home HTTP server directly. A secure connector/tunnel is required; the hub stores an HTTPS base URL. This is documented rather than bypassed.")
sec("Private server failures", "Offline/timeout/auth/model-not-loaded errors are shown; the saved configuration remains and no paid provider is selected automatically.")

group("Manual Cinematic Experience")
sec("Automatic activation removed", "Hovering a poster no longer schedules any trailer, and a touch hold no longer opens one. The obsolete 3/5-second instructions were removed.")
sec("Desktop interaction", "Right-click and the three-dot control open the contextual menu. Hover only reveals poster controls.")
sec("Touchscreen interaction", "A continuous three-second hold opens the contextual menu. Scrolling cancels the hold before activation.")
sec("Watch Trailer", "Watch Trailer is an explicit action in the menu. It resolves the poster card and opens the cinematic player; nothing else can start passive playback.")
sec("Playback-state ordering", "Partial progress: Continue Watching → Play from Beginning → Watch Trailer. No progress: Play → Watch Trailer. Fully watched with no resume point: Play → Watch Trailer.")
sec("Direct Play", "The poster Play control resumes a valid unfinished position and starts at the beginning otherwise.")
sec("DMCP and UMSS preserved", "Enlarged compact window, Close, mute, maximize, Restore Compact, capability-aware controls, audio transitions, looping, PSS and CHS are unchanged. Video fixtures still pass the DMCP/UMSS suites.")
sec("Evidence", "CIN-01 through CIN-05 pass: hover 3.6 s and 10 s open nothing; partial menu order; Watch Trailer opens; unwatched order; touch hold opens the menu with no trailer.")

group("Library Organization")
sec("Vertical menu", "Library rows use a vertical-dot (⋮) menu; hover/focus reveals it on desktop and it stays visible on touch.")
sec("Reorder mode", "The library menu offers Reorder libraries…, opening a draft list with six-dot grips, Done and Cancel.")
sec("Dragging", "Pointer-based dragging works with mouse and touch; the draft updates as the pointer crosses rows, with auto-scroll near the edges.")
sec("Done and Cancel", "Done commits prefs.libOrder and syncs through AutoSync. Cancel restores the most recently committed order, not the factory order.")
sec("Persistence and pinning", "Order survives reload and is keyed by stable library ids; pin state is unchanged by reordering.")
sec("Evidence", "LRS-01 through LRS-05 pass, including Cancel after a previously committed order and reload persistence.")

group("Advanced Library Filtering & Sorting")
sec("Toolbar", "The library toolbar shows Filters, sort, direction, real count and the active-filter chips. The count comes from Plex totalSize.")
sec("Server-side filters", "Genre, year, decade, content rating, resolution and unwatched are sent to Plex in the query; the library is not fully downloaded to filter.")
sec("Dynamic values", "Filter values are derived from the loaded library metadata; genre values are searchable in the filter panel.")
sec("Sorting", "Title, release date, date added, rating, audience rating, runtime, last played, year, progress, plays and random. Direction can be reversed for applicable sorts.")
sec("Labels", "The filter button reflects the active count; chips name each filter; the count shows the actual total.")
sec("Content types and advanced filters", "Existing mode/type controls remain. Compound filters beyond server-supported fields fall back to filtering the loaded set; unsupported technical filters are not presented as complete-library filters.")
sec("Evidence", "ALFS-01..04 pass: toolbar, searchable genre server query, year sort with reversal, and real totalSize count.")
sec("Limitations", "Per-field OR across different metadata and some people/folder filters need additional connector endpoints; they are listed as incomplete rather than falsely complete.")

group("Quality Assurance and Release")
sec("Regression inventory", "All previously passing gates were retained. The Stage 03.4 automatic-trailer interaction suite was superseded by RG-85 (manual cinematic) and removed rather than weakened. PTM checks were rewritten to manual semantics; UMSS/CHS retained.")

TOTALS = [
    ["Suite", "Checks", "Result"],
    ["All retained Stage 03.4/03.4-R1/03.4-R2 suites", "394", "PASS"],
    ["stage034r3-plexla-test.mjs (manual cinematic, LRS, ALFS)", "15", "PASS"],
    ["stage034r3-aihub-test.mjs", "12", "PASS"],
    ["TOTAL automated", "421", "0 FAIL"],
    ["itdm-r2-device-test.mjs (live)", "11", "PASS"],
    ["ai-hub live storage (save/list/delete)", "4", "PASS"],
]
story.append(table(TOTALS, [100 * mm, 24 * mm, 24 * mm]))

sec("New gates", "RG-85 manual cinematic activation and menu ordering; RG-86 library reordering with Done/Cancel; RG-87 server-side filtering, sort direction and real counts; RG-88 UAIH directory, discovery, credential reuse, testing, balance honesty and activation.")
sec("Test classifications", "Browser integration: PUX, navigation, artwork, cinematic, LRS, ALFS, UAIH UI. Live backend: device lifecycle (11). Package: connector R4 (12). Simulated: provider responses in AIH tests, Plex media fixtures. Pending: real provider keys, physical devices.")
sec("Actual versus simulated", "No live AI provider call was made; the UI/backend contract was tested with a controlled bridge. Device lifecycle ran against production Supabase. Android installation and Media PC deployment remain owner-side.")
sec("Modified files", "Plexla HTML; main.js; new ai-hub.js and ai-hub Edge Function; ai-assistant extended; migrations 0022–0023; tests; changelog.")
sec("Database changes", "0022 secure restore; 0023 ai_configs (service-role only) + cleanup. Applied to production.")
sec("New dependencies", "None added to the website or connector. The Edge Function uses the existing Supabase/Deno runtime.")
sec("Deployment", "Website v74/v40 published through GitHub Pages. ai-hub and ai-assistant deployed. Android unchanged; connector unchanged.")
sec("Known limitations", "Provider integrations without owner credentials are documentation-based. Catalog-only providers cannot chat. Compound OR filters and some people/folder filters are partial. Physical Android/Media PC/Tesla checks pending.")
sec("Recovery", "Website: redeploy previous commit. Device: Restore in the revoked section. AI: configurations can be deleted without affecting others. Connector: R4 updater rollback.")
sec("Physical checklist", table([["Device", "Checks"], ["Main PC", "Restore THIS DEVICE; remove obsolete duplicate; preserve Tesla/Mobile; AI provider switch, model reuse, test, balance, custom provider; Plexla manual trailer, menus, reorder, filters, sorting."], ["AI Host PC", "Ollama/LM Studio base URL, discovery, model response, failure handling."], ["Media PC", "Plex connectivity, filters/sort/count, TMDB, trailers."], ["Samsung", "Session, device list, restored Main PC, target, voice, updater."], ["Tesla", "Authorization, exclusive routing, UAIH selection, menus, reorder, filters, assistant, GPS, gadgets."]], [26 * mm, 150 * mm]))
sec("Final verdict", "Stage 03.4-R3 addresses the critical recovery deadlock, delivers a genuine extensible AI hub with secure storage, and implements the manual cinematic and library organization requirements with functional evidence. Remaining physical and credential-dependent verification is clearly pending.")

group("Figures — Browser-Emulated Tesla Viewports")
for w, h in [(1920, 1140), (1180, 980), (1920, 1079), (1180, 919)]:
    story.append(P("Library toolbar, filter, menu and reorder — %d×%d" % (w, h), H3))
    story.append(shot("alfs-toolbar-%dx%d.png" % (w, h), "ALFS toolbar at %d×%d." % (w, h)))
    story.append(shot("manual-watch-trailer-menu-%dx%d.png" % (w, h), "Manual Watch Trailer menu at %d×%d." % (w, h)))
    story.append(P("AI Integration Hub — %d×%d" % (w, h), H3))
    story.append(shot("uaih-settings-%dx%d.png" % (w, h), "UAIH with provider directory and saved configuration at %d×%d." % (w, h)))
story.append(P("Device recovery and library organization", H3))
story.append(shot("device-management-1920x1140.png", "Device management with authoritative lifecycle actions."))
story.append(shot("library-reorder-1920x1140.png", "Reorder mode with grips, Done and Cancel."))
story.append(shot("alfs-filter-genre-1920x1140.png", "Searchable genre filter panel."))

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=14 * mm, bottomMargin=16 * mm,
                      title="SEVT Stage 03.4-R3 Report", author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height)])])
doc.build(story, canvasmaker=NC)
print("written", OUT, "sections", secno[0])
