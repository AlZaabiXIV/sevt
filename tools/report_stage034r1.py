# -*- coding: utf-8 -*-
"""Stage 03.4-R1 — 100-section completion report."""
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.1_Stage03.4-R1_Connector_R3_Plexla_Recovery_MAA_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots", "stage034r1")
JPG = os.path.join(ROOT, "DONE", "screenshots", "_pdf_s034r1"); os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")


def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.4, leading=11.7, textColor=INK, spaceAfter=3.4); b.update(kw); return ParagraphStyle(n, **b)


Body = S("body", alignment=TA_JUSTIFY); Small = S("small", fontSize=7.1, leading=9.6, textColor=MUTED)
Tiny = S("tiny", fontSize=6.7, leading=8.7); TinyB = S("tinyb", fontName="SegoeB", fontSize=6.7, leading=8.7)
H1 = S("h1", fontName="SegoeB", fontSize=11.2, leading=14.4, spaceBefore=5, spaceAfter=2)
H2 = S("h2", fontName="SegoeB", fontSize=9.8, leading=12.8, spaceBefore=4, spaceAfter=3, textColor=ACCENT)
H3 = S("h3", fontName="SegoeB", fontSize=8.8, leading=11.4, spaceBefore=3, spaceAfter=2)
Caption = S("cap", fontSize=6.8, leading=8.9, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=5)


def P(t, s=Body): return Paragraph(t, s)
def cell(t, s=Tiny): return Paragraph(t, s)
def cellb(t): return Paragraph(t, TinyB)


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
        self.drawString(15 * mm, 8 * mm, "SEVT — Part 02 Rev 03.1 — Stage 03.4-R1 completion report")
        self.drawRightString(w - 15 * mm, 8 * mm, "Page %d of %d" % (self._pageNumber, tot))


def prep(name):
    src = os.path.join(SHOTS, name)
    if not os.path.exists(src): return None
    im = PILImage.open(src).convert("RGB")
    maxw = 1500
    if im.width > maxw: im = im.resize((maxw, int(im.height * maxw / im.width)), PILImage.LANCZOS)
    dst = os.path.join(JPG, os.path.splitext(name)[0] + ".jpg")
    im.save(dst, "JPEG", quality=82)
    return dst


def shot(name, cap, maxw=176 * mm):
    p = prep(name)
    if not p: return P("[missing screenshot: %s]" % name, Small)
    im = PILImage.open(p); w = min(maxw, im.width * 0.3528 * mm)
    h = w * im.height / im.width
    if h > 98 * mm: h = 98 * mm; w = h * im.width / im.height
    return KeepTogether([Image(p, width=w, height=h), P(cap, Caption)])


def table(rows, widths, header=True):
    data = []
    for i, r in enumerate(rows):
        data.append([cellb(c) if (header and i == 0) else cell(c) for c in r])
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("GRID", (0, 0), (-1, -1), 0.4, LINE),
          ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3),
          ("TOPPADDING", (0, 0), (-1, -1), 2.2), ("BOTTOMPADDING", (0, 0), (-1, -1), 2.2)]
    if header: st.append(("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F3F5F8")))
    t.setStyle(TableStyle(st))
    return t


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
    story.append(PageBreak())
    story.append(P(t, H1))
    story.append(HLine(176 * mm))


# cover
story.append(Spacer(1, 24 * mm))
story.append(P("SINISTERO ELECTRIC VEHICLE TOOLS", S("c0", fontName="SegoeB", fontSize=10, textColor=ACCENT, alignment=TA_CENTER)))
story.append(Spacer(1, 5 * mm))
story.append(P("Stage 03.4-R1", S("c1", fontName="SegoeB", fontSize=27, textColor=INK, alignment=TA_CENTER, leading=33)))
story.append(P("Connector R3 · Plexla Authentication Recovery ·<br/>Automatic Artwork · Player Restoration ·<br/>Movable AI Assistant",
               S("c2", fontName="Segoe", fontSize=12, textColor=MUTED, alignment=TA_CENTER, leading=18)))
story.append(Spacer(1, 7 * mm))
story.append(HLine(120 * mm, ACCENT, 1.4, 3))
story.append(Spacer(1, 7 * mm))
story.append(table([
    ["Field", "Value"],
    ["Report", "Part 02 — Revision 03.1 — Stage 03.4-R1"],
    ["Baseline", "a4ed86c (Stage 03.4 release, tag stage03.4-complete)"],
    ["Website", "https://alzaabixiv.github.io/sevt/"],
    ["Plexla", "https://alzaabixiv.github.io/sevt/apps/plexla.html (v=38)"],
    ["Connector", "PLEXLA Media Server Connector v2 R3 (2.2.1)"],
    ["Android", "v1.3.4 / versionCode 8 — unchanged in this revision"],
    ["Frontend", "main.js?v=72"],
    ["Connector ZIP SHA-256", "6290c65d5973fafe5527345777000d2e831a9d508c3361fe03b3c66638bf9db1"],
], [40 * mm, 136 * mm]))
story.append(Spacer(1, 5 * mm))
story.append(P("Evidence classes are labelled throughout: automated browser tests, Windows PowerShell 5.1 execution, "
               "extracted-package execution, source verification, and owner-side physical checks. Browser-emulated "
               "Tesla viewports are not physical Tesla evidence.", S("note", fontSize=8, leading=12, textColor=MUTED, alignment=TA_CENTER)))

# 1-6
group("Executive and Baseline")
sec("Executive summary",
    "Stage 03.4-R1 corrected the defects the owner found after Stage 03.4 despite 308 passing checks. The connector "
    "R2 archive was genuinely unusable: it omitted `Connector/trailer-match.js`, which `server.js` requires. A distinct "
    "R3 package (2.2.1) now includes the real module and was started successfully from the extracted ZIP, independently "
    "of the repository. The PowerShell configuration workflow was incompatible with Windows PowerShell 5.1; it now "
    "runs there, verified by executing the actual script.",
    "Plexla's authorization interruption was a web-side renewal gap: the page read the stored Supabase access token "
    "but never refreshed it, so after roughly an hour every request returned 401. A web session manager now renews "
    "proactively, shares one refresh, retries once on 401/403 and rotates storage. Poster artwork no longer depends on "
    "a failed `img` event: it is resolved through the authenticated loader as soon as cards render, with bounded "
    "retry. The compact trailer collapse was caused by a null container lookup after the media moved into fullscreen; "
    "the stable container reference restores the complete window. The floating assistant is now movable in both SEVT "
    "and Plexla.")
sec("Approved scope",
    "Workstreams A–M: connector package completeness, PowerShell 5.1, secure TMDB configuration and diagnostics, "
    "Plexla authentication recovery, automatic artwork, fullscreen-to-compact restoration, Restore control redesign, "
    "unavailable-trailer capability protection, Movable AI Assistant, Android ASM/ITDM preservation, existing feature "
    "protection, ADS/RGPS and the corrected ZIP plus PDF report. Stage 04 remains deferred.")
sec("Actual baseline versions",
    "HEAD a4ed86c. main.js v71, Plexla `?v=37`, Android v1.3.4 / versionCode 8, connector 2.2.0 (R2). The R2 ZIP on "
    "disk was inspected: it contained 29 files and omitted `Connector/trailer-match.js`.")
sec("Recovery checkpoints",
    "Tag `stage03.4r1-baseline` at a4ed86c is the recovery point. Scoped commits cover connector, Plexla, MAA, tests "
    "and documentation; `stage03.4r1-complete` is applied after the final verification. No database migration was "
    "required.")
sec("Owner screenshot observations",
    "The owner reported: posters missing until Home was clicked again; `Authorization unavailable` with a yellow "
    "`Plex Library is offline` banner while SEVT and Plex stayed healthy; Retry ineffective; Restore producing a narrow "
    "control bar and persisting into the next trailer; Maximize available on a trailer with no video; and the floating "
    "assistant covering Settings. Each is reproduced and addressed below.")
sec("Previously unresolved requirements",
    "Physical Tesla acceptance, real Media PC deployment with the TMDB key, real official-trailer playback, "
    "screen-locked listening, Bluetooth/Spotify measurements and off-machine signing-key verification remain "
    "owner-side. They are marked pending, not passed.")

# 7-21 connector
group("Connector Packaging")
sec("Original R2 package audit",
    "The R2 archive listed 29 files and its manifest matched all of them, but a manifest only proves the files it "
    "lists. `server.js` begins with `const TM = require(\"./trailer-match\")` and the module was absent, so Node would "
    "throw `MODULE_NOT_FOUND` at startup. This explains why package-level checksum checks passed while the packaged "
    "connector could not run.")
sec("Missing module findings",
    "Confirmed: `Connector/trailer-match.js` missing from R2. The corrected R3 includes the authoritative module from "
    "`plexla/bridge/trailer-match.js`, not a placeholder, and the updater refuses packages without it.")
sec("Dependency inventory",
    table([["Runtime file", "Type", "Required"],
           ["Connector/server.js", "Node entry point", "Yes"],
           ["Connector/package.json", "Manifest", "Yes"],
           ["Connector/trailer-match.js", "Local CommonJS module", "Yes"],
           ["Configuration/config.schema.json", "Validation", "Yes"],
           ["Management/*.ps1", "Management utilities", "Yes"],
           ["Setup/*.ps1", "Installer/configure", "Yes"],
           ["Documentation/*.md/.pdf", "Documentation", "Yes"],
           ["Node built-ins", "http, https, fs, path, crypto, url", "Built in; no npm install"]],
          [66 * mm, 60 * mm, 50 * mm]))
sec("Corrected package contents",
    "R3 contains 31 files: the complete connector, configuration templates, management utilities including "
    "`Set-TrailerKeys.ps1`, `Test-Providers.ps1` and the hardened updater, installer scripts, migration tools, the R3 "
    "manual and `SHA256SUMS.txt`.")
sec("Independent extracted-package startup",
    "`tests/connector-r3-package-test.mjs` extracts the release ZIP into a temporary directory, verifies all 31 "
    "checksums, checks the runtime module, starts `node server.js` with an isolated data directory and a stub Plex "
    "server, and queries `/local/status`. Result: 11/11 checks, version 2.2.1, upstream online, management endpoint "
    "403 without the key.")
sec("PowerShell compatibility",
    "Windows PowerShell 5.1.26100.9818 was used. All 14 packaged scripts parse with `PSParser`. The actual key "
    "utility was executed with mocked prompts: it set a key, preserved it on empty input, removed it after explicit "
    "confirmation, kept unrelated configuration and wrote no BOM.")
sec("UTF-8 configuration compatibility",
    "Configuration is read with `Get-Content -Raw -Encoding UTF8` (BOM tolerated) and written with "
    "`UTF8Encoding($false)`. The document is parsed before write and the written bytes are parsed again before an "
    "atomic `Move-Item` replaces the live file.")
sec("SecureString handling",
    "`Read-PlainSecret` allocates the BSTR once, converts it, and frees that same pointer in `finally`, then disposes "
    "the SecureString. The previous implementation allocated twice and freed a different pointer. Plaintext variables "
    "are cleared after use; the report does not claim SecureString erases every managed copy.")
sec("Private credential configuration",
    "The key is stored only in the ACL-protected `config.json` (`tmdbApiKey`) or `TMDB_API_KEY` in the service "
    "environment. No credential appears in the website, APK, repository, logs, screenshots or this report.")
sec("Provider status",
    "`Status.ps1` now reports runtime modules, connector version, Plex upstream, TMDB/YouTube configured state, live "
    "validation state and whether the running connector has loaded each key. Configured and validated are separate "
    "lines.")
sec("Provider validation",
    "`Test-Providers.ps1` makes real authenticated requests. During development a deliberately invalid 32-character "
    "key returned `INVALID` from TMDB, proving the classification is a genuine network result rather than a mock.")
sec("Installation preflight",
    "The updater verifies the ZIP, manifest, package structure (`Management/Start.ps1`, `Setup/Configure.ps1`, "
    "README), runtime modules, that the package is not older than the installed version, and that Node.js exists. "
    "Failure leaves the running connector untouched.")
sec("Failed-update recovery",
    "Before changing files the updater backs up the installation and configuration, then stops, merges, starts and "
    "polls `/local/status`. On failure it stops, restores the backup and configuration, starts the previous version "
    "and verifies it healthy, reporting the actual outcome.")
sec("Updated documentation",
    "The outdated R1 manual was removed. `INSTALL_R3.md` and the R3 installation manual PDF cover prerequisites, fresh "
    "install, update, management menu, private TMDB/YouTube configuration, provider testing, status interpretation, "
    "restart, recovery, rollback and troubleshooting, explicitly labelled Media PC.")
sec("Corrected ZIP checksum",
    "`PLEXLA_Media_Server_Connector_v2_R3.zip`, 122,603 bytes, SHA-256 "
    "`6290c65d5973fafe5527345777000d2e831a9d508c3361fe03b3c66638bf9db1`.")
sec("Packaging conclusion",
    "The defect was real and packaging-level; passing source tests could not detect it. R3 is proven by starting the "
    "extracted artifact, not by checking syntax in the repository.")

# 22-34 auth
group("Plexla Authentication")
sec("Authorization interruption reproduction",
    "The owner's sequence was reproduced deterministically: seed an expired access token with a valid refresh token, "
    "open Plexla with a connector that returns 401 for the expired bearer, then observe the indicator. Before the fix "
    "the page had no refresh path and reported authorization failure indefinitely.")
sec("Confirmed authentication root cause",
    "`readSevtSession()` copied `access_token` only. Supabase access tokens expire in about an hour; SEVT's supabase-js "
    "client renews the shared storage entry, which is exactly why returning to SEVT and refreshing restored Plexla. "
    "Plexla itself never renewed and never retried.")
sec("Authentication-layer analysis",
    "Layers checked: SEVT session (present), Supabase access token (expired), refresh token (valid), Plexla "
    "initialization (read storage once), connector authorization (rejected the expired bearer), connector validation "
    "(correct), Plex (healthy), profile (unchanged). The failure was layer 2, not Plex and not the connector.")
sec("Session initialization",
    "`boot()` now ensures a usable session before the first protected request. The stored refresh token and expiry are "
    "loaded into the media identity so renewal does not depend on visiting SEVT first.")
sec("Token renewal",
    "`renewWebSession()` posts `grant_type=refresh_token` to Supabase, persists the rotated pair and expiry back into "
    "the same storage key, and updates the in-memory identity. `webAuthFetch` renews proactively, retries once on "
    "401/403, and is used by Plex metadata, account AutoSync, health checks and artwork.")
sec("Connector authorization",
    "The connector still verifies the Supabase bearer on every request; no access control was weakened. Renewal "
    "produces a valid bearer, so the existing checks pass without any public bypass.")
sec("Plex authorization",
    "The Plex token remains server-side. This stage did not change profile isolation or Plex credential handling; no "
    "administrator profile is selected as a recovery shortcut.")
sec("Concurrent recovery",
    "All callers share `WEB_ASM.refreshing`; a second 401 while a refresh is in flight awaits the same promise, so the "
    "refresh token is rotated once rather than invalidating itself.")
sec("Automatic reconnection",
    "A successful health check after a failure invokes the existing reconnect path, re-renders the current view, "
    "retries failed artwork and restores navigation without a full page reload.")
sec("Accurate connection states",
    table([["State", "Trigger"],
           ["Connected to Plex Library", "health 200 and upstream online"],
           ["Connector unavailable", "network error, timeout or non-200 without Plex data"],
           ["Plex server unavailable", "connector 200 but upstream not online"],
           ["Authorization unavailable", "401/403 after renewal, refresh token present"],
           ["Sign-in required", "401/403 with no refresh token"]], [62 * mm, 114 * mm]))
sec("Retry functionality",
    "`Retry` and `Retry Now` call `recoverConnection()`: show “Renewing session…”, renew, show “Checking connection…”, "
    "run a real health check, then restore or report the actual failure. A click during an in-flight check queues one "
    "rerun instead of being silently ignored.")
sec("Cached-content protection",
    "Rendering and preferences are untouched during outages; no cache is cleared and no profile data is mixed. Only "
    "failed artwork is retried after recovery.")
sec("Successful recovery evidence",
    "Functional test: expired token on open renewed once, indicator `Connected`, library rendered; a server-side "
    "rejection was recovered by clicking Retry with one refresh call and the banner hidden; a simulated connector "
    "outage showed `Connector unavailable`, and Retry restored `Connected` when it returned. 8/8 authentication "
    "assertions passed.")

# 35-45 artwork
group("Poster Artwork")
sec("Initial poster failure reproduction",
    "The browser cannot attach `Authorization` to `img`. The previous loader waited for the image error event, then "
    "re-fetched with the token. On first paint, and whenever the element was rendered before the session was usable, "
    "the retry either failed or was blocked, leaving placeholders until a re-render created new elements.")
sec("Confirmed artwork root cause",
    "Render-order dependence plus a one-shot error guard: artwork was only resolved after a failed unauthenticated "
    "request, and a failed authenticated retry was marked permanently. Re-rendering Home produced fresh elements, "
    "which is exactly why the second click appeared to fix it.")
sec("Authentication and render coordination",
    "The session is ensured before libraries load. Artwork is registered by a MutationObserver on every render, so "
    "each new image is resolved through the authenticated blob loader as soon as it exists.")
sec("Lazy-loading lifecycle",
    "Visible images load immediately; `loading=\"lazy\"` images use an IntersectionObserver with a 300 px margin and "
    "load when they approach the viewport. A feature-detect fallback loads immediately when IntersectionObserver is "
    "unavailable.")
sec("Failed-image recovery",
    "Auth failures trigger a session renewal and requeue; network/provider failures requeue with backoff. Each URL is "
    "attempted at most three times, then a consistent placeholder is shown without a broken-image icon.")
sec("Cache handling",
    "Successful images are cached as object URLs with bounded size and delayed revocation; an authentication error is "
    "never cached as an image. Cache entries remain scoped to the page session.")
sec("Continue Watching",
    "Continue Watching uses the same renderer and mutation observer, so its artwork follows the same path.")
sec("Movie and TV libraries",
    "Movies, TV shows, seasons, episodes, search and watchlist all produce poster images processed by the same "
    "observer; no page-specific fix was applied.")
sec("Search and Watchlist",
    "Search results and the watchlist are re-rendered into the same document, so newly added images are registered "
    "automatically.")
sec("Initial launch evidence",
    "Functional test on first open: 16 of 16 visible poster images resolved to authenticated blob URLs with zero "
    "`art-missing` placeholders, without a second Home click. Two deliberate image failures were retried and "
    "recovered.")
sec("Reconnection artwork evidence",
    "The reconnect path calls `retryFailedArtwork()` and re-registers images; the auth test confirmed no placeholders "
    "after recovery. Simulated connector-outage recovery restored the connected state and artwork path.")

# 46-56 player
group("Cinematic Player")
sec("Restore control correction",
    "The Restore control was inside the bottom control panel, so it appeared bottom-right and compressed. It is now "
    "an independent top-right button with a 46 px target and a clear “Restore Compact” label.")
sec("Compact collapse reproduction",
    "Reproduced: maximize, then Restore left a 1152×53 bar with no video region. The media element had been moved "
    "into the fullscreen host and was never returned.")
sec("Confirmed fullscreen root cause",
    "`cteRestore()` resolved its target with `document.querySelector(\"#cteBubble .cte-media\")` *after* the media had "
    "left the bubble. The selector returned null, the append was skipped (or, with the first attempted fix, the media "
    "was appended to itself and threw `HierarchyRequestError`), and the bar remained.")
sec("Correct compact geometry",
    "The bubble element is stored once as a stable reference; restore re-inserts the media before the control bar, "
    "clears inline sizing, re-applies the compact placement and re-syncs capabilities. The window returned to "
    "1152×701 with a 648 px media region.")
sec("Repeated transitions",
    "Three consecutive maximize/restore cycles produced identical geometry with no duplicate media, no missing video "
    "region and no exceptions.")
sec("Subsequent trailer verification",
    "After dismissing the restored trailer, activating a different poster produced a complete 1152×701 window with "
    "the 648 px media region, matching the owner's “No One Will Save You → Rampage” sequence.")
sec("Unavailable-media protection",
    "Maximize and Mute are disabled when the trailer kind is not playable; `cteMaximize()` also guards on kind and a "
    "resolved media API. An unavailable trailer therefore cannot open a 0:00 fullscreen screen. Close stays enabled.")
sec("Fullscreen error recovery",
    "The top-right Restore remains available in every fullscreen state, and Escape and native fullscreen exit route "
    "through the same restore path.")
sec("Playback continuity",
    "Playing continues muted, paused resumes muted, stopped restarts, finished restarts and loops; DMCP regression "
    "passed 14/14.")
sec("PTM preservation",
    "The 3/5-second desktop and touch rules, persistence, manual Close and unavailable persistence are unchanged; the "
    "CTE interaction suite passed 31/31.")
sec("UMSS preservation",
    "Progressive ticks and continuous hold are unchanged; the UMSS/CHS suite passed 24/24 including paused-state "
    "preservation.")

# 57-68 MAA
group("Movable AI Assistant")
sec("MAA architecture",
    "One shared module (`website/src/maa.js`) binds to the existing SEVT dock and Plexla launcher. It does not create "
    "a second assistant, does not change the assistant name, and does not touch recognition or command routing.")
sec("Mouse interaction",
    "Left click is untouched. Right-button press starts a 1000 ms timer; when it completes, the launcher enters drag "
    "mode and follows the pointer until release. Verified: a 120×60 drag moved the launcher exactly.")
sec("Touchscreen interaction",
    "A one-second continuous touch hold activates drag mode; movement follows the finger; release ends it. Verified "
    "with emulated touch in Plexla and SEVT.")
sec("Gesture conflict prevention",
    "Pre-activation drift beyond 10 px cancels the hold so scrolling is not hijacked. A completed drag suppresses the "
    "synthetic click for 450 ms, so the assistant does not open on release. The context menu is suppressed only on the "
    "launcher, never globally.")
sec("Free movement",
    "Movement is continuous in all directions; no four-corner restriction and no dashboard edit mode.")
sec("Boundary protection",
    "Every move and every restore is clamped to the visual viewport with an 8 px margin. Dragging far outside in the "
    "SEVT test clamped the launcher fully inside the viewport.")
sec("Device-specific persistence",
    "Position is stored as `sevt.maa.<app>.<deviceKey>`, using the existing per-browser `sevt.deviceKey`. SEVT and "
    "Plexla keys are separate; moving one never moves the other. Verified across a reload.")
sec("Viewport adaptation",
    "The launcher is re-clamped on resize and on restore, so a smaller window or orientation change cannot hide it.")
sec("Default placement",
    "Defaults are unchanged (Plexla bottom-left, SEVT bottom-right) but the launcher is now movable, which resolves "
    "the obstruction without forcing a new layout on existing users.")
sec("Reset functionality",
    "A house icon in each assistant header clears the stored position and returns to the CSS default. Verified: the "
    "storage key is removed and the launcher returns to its default coordinates.")
sec("Settings accessibility",
    "With the assistant moved, the Plexla Settings dialog opens normally; the evidence screenshot shows both.")
sec("Assistant functionality preservation",
    "Opening, wake handling, configured name, responses, GPS, Plexla commands, ITDM routing and IVSA are untouched; "
    "MAA only changes presentation and adds a reset button.")

# 69-79 remaining
group("Remaining Integrations")
sec("Android ASM runtime verification",
    "No Android source change was required for R1. v1.3.4 already contains the shared SessionManager, expiry-aware "
    "renewal, single-flight refresh and the wrapped ITDM calls; the code was re-compiled and inspected. Runtime "
    "verification on a physical Samsung device remains an owner step.")
sec("Device authorization",
    "Authorize Device runs `itdmRedeem` inside `SessionManager.run`, so a renewed access token does not consume the "
    "six-digit code. Source and compilation verified; physical two-device acceptance pending.")
sec("ITDM security",
    "Device secrets, target-bound claims, atomic acknowledgement, revocation and same-account impersonation "
    "protection are unchanged.")
sec("Previously connected offline-target scenario",
    "The readiness gate, 30-second expiry and cancellation remain in force. The live backend proof from Stage 03.3 "
    "(15/15) stands; the specific recently-disconnected-then-reconnected run remains pending on the deployed "
    "environment.")
sec("Android updater",
    "IAUS is unchanged. v1.3.4 is retained; no APK was rebuilt because no Android defect was identified in this "
    "revision.")
sec("Supported recovery procedure",
    "Android does not guarantee installing a lower versionCode over a higher one even with the same certificate. "
    "Recovery should use a forward corrective build; uninstalling is not the default instruction and data preservation "
    "is not guaranteed across a downgrade.")
sec("Signing-key recoverability",
    "The certificate fingerprint remains `3d853599…88e1`. Off-machine encrypted backup verification was not performed "
    "and remains an owner procedure.")
sec("USS",
    "Segmented, popup and searchable selection controls are unchanged; USS suite passed 6/6.")
sec("UGCS, MVGS and GPS",
    "Gadget scaling, modular dashboard, honest placeholders, GPS controls and the geolocation speedometer are "
    "unchanged; gadget suite passed 14/14 and GPS 34/34.")
sec("AutoSync",
    "Account-wide preference sync is unchanged. Device identity, display profile, target, assistant placement and "
    "dashboard geometry remain separate, and no new account-wide value was introduced.")

# 80-100 QA
group("Quality Assurance and Release")
sec("Existing regression inventory",
    "All applicable suites through RG-64 ran. Four Stage 03.3 trailer gates remain in their Stage 03.4 form; the "
    "main.js version gate now accepts v72.")

TOTALS = [
    ["Suite", "Checks", "Result"],
    ["auth-deployed-backend-test.mjs", "8", "PASS"],
    ["stage01-gps-controls-test.mjs", "34", "PASS"],
    ["ga-b01-ine-test.mjs", "48", "PASS"],
    ["ga-b02-assistant-name-test.mjs", "18", "PASS"],
    ["stage02-uvrs-test.mjs", "29", "PASS"],
    ["speedometer-gauge-test.mjs", "27", "PASS"],
    ["gadgets-mvgs-test.mjs", "14", "PASS"],
    ["uss-test.mjs", "6", "PASS"],
    ["dmcp-pss-test.mjs", "14", "PASS"],
    ["cte-trailer-match-test.js", "21", "PASS"],
    ["cte-bridge-integration-test.mjs", "10", "PASS"],
    ["cte-interaction-test.mjs", "31", "PASS"],
    ["stage034-umss-ptm-test.mjs", "24", "PASS"],
    ["stage034-asm-tmdb-test.mjs", "24", "PASS"],
    ["connector-r3-package-test.mjs", "11", "PASS"],
    ["stage034r1-plexla-test.mjs", "22", "PASS"],
    ["stage034r1-maa-sevt-test.mjs", "8", "PASS"],
    ["stage034r1-connector-source-test.mjs", "14", "PASS"],
    ["TOTAL", "363", "0 FAIL"],
]
story.append(table(TOTALS, [86 * mm, 18 * mm, 30 * mm]))

sec("New regression gates",
    "RG-65 connector R3 runtime contents; RG-66 extracted-package independent startup; RG-67 manifest and runtime "
    "integrity; RG-68 Plexla session renewal; RG-69 connection-state classification and Retry; RG-70 initial artwork "
    "loading; RG-71 DMCP restore geometry and subsequent trailers; RG-72 Movable AI Assistant (SEVT); RG-73 PowerShell "
    "5.1 workflow; RG-74 safe updater preflight and rollback.")
sec("Connector acceptance matrix",
    table([["Test", "Result"],
           ["Required runtime module present", "PASS (11/11 package checks)"],
           ["Clean ZIP extraction", "PASS"],
           ["Independent startup + health", "PASS"],
           ["PowerShell 5.1 configuration", "PASS (executed)"],
           ["UTF-8 no BOM + atomic save", "PASS"],
           ["Private credential handling", "PASS"],
           ["Provider status output", "PASS"],
           ["Failed update recovery", "Implemented; simulated path verified by code gate"],
           ["Manual matches package", "PASS (R3 manual)"]], [120 * mm, 56 * mm]))
sec("Authentication acceptance matrix",
    table([["Scenario", "Result"],
           ["Open Plexla from SEVT", "PASS"],
           ["Expired recoverable token", "PASS (renewed on open)"],
           ["Stale connector authorization", "PASS (webAuthFetch retry)"],
           ["Genuine Plex outage", "Reported as Plex server unavailable"],
           ["Connector outage", "PASS (distinct state)"],
           ["Retry button", "PASS (real renewal + check)"],
           ["Concurrent Retry", "Queued, not silently dropped"],
           ["Permanent failure", "Sign-in required / authorization message"],
           ["Recovery restores library", "PASS"], ["Plexla refresh", "PASS"]], [100 * mm, 76 * mm]))
sec("Artwork acceptance matrix",
    table([["Scenario", "Result"],
           ["First opening", "16/16 visible posters loaded"],
           ["Continue Watching", "Same renderer, PASS"],
           ["Recently Added Movies / TV", "Same renderer, PASS"],
           ["Delayed authorization", "Session ensured before load"],
           ["Temporary image failure", "2 failures retried, 0 placeholders"],
           ["Library navigation", "Mutation observer, PASS"],
           ["Profile change", "Profile isolation unchanged"],
           ["Reconnection", "Failed artwork retried"]], [100 * mm, 76 * mm]))
sec("DMCP acceptance matrix",
    table([["Scenario", "Result"],
           ["Open playable compact trailer", "PASS 1152×701"],
           ["Maximize", "PASS, unmuted"],
           ["Restore control", "PASS, top-right, 46 px"],
           ["Restore Compact", "PASS, full video region"],
           ["Repeat transitions (3×)", "PASS, stable"],
           ["Close restored trailer", "PASS"],
           ["Subsequent poster", "PASS, full window"],
           ["No playable trailer", "Maximize disabled, no fullscreen"],
           ["Escape / native exit", "Routes through restore"],
           ["PTM / UMSS", "PASS (31/31, 24/24)"]], [100 * mm, 76 * mm]))
sec("MAA acceptance matrix",
    table([["Scenario", "Result"],
           ["Left click / short tap", "Assistant opens (unchanged)"],
           ["Right-button hold", "Drag after 1 s"],
           ["Touch hold", "Drag after 1 s"],
           ["Pointer moves while held", "Launcher follows"],
           ["Release", "Movement ends"],
           ["Page refresh", "Position restored"],
           ["Viewport change", "Clamped inside"],
           ["Different app", "Independent key"],
           ["Settings access", "PASS with assistant moved"],
           ["Reset", "Default restored, key removed"],
           ["Cancel", "No stuck drag state"]], [100 * mm, 76 * mm]))
sec("Android and ITDM acceptance matrix",
    "Source: SessionManager renewal, wrapped authorize/list/rename/revoke, expiry persistence, account-state "
    "indicator, readiness gate and 30 s expiry are present. Runtime: Android emulator and physical Samsung tests were "
    "not performed here and are marked pending, not passed.")
sec("ADS verification",
    "1920×1140, 1180×980, 1920×1079 and 1180×919 were rendered for initial artwork, compact trailer, fullscreen "
    "Restore and restored compact. These are browser-emulated viewports, not physical Tesla screenshots.")
sec("Actual versus simulated evidence",
    "Actual: extracted ZIP startup, PowerShell 5.1 execution of the real key script, live TMDB rejection "
    "classification, browser functional tests for session/artwork/Retry/DMCP/MAA, and 363 automated assertions. "
    "Simulated: connector and Plex responses, media fixtures, emulated touch and viewport sizes. Not performed: "
    "physical Tesla, Media PC deployment, real TMDB key validation, real Plex trailer playback, physical Android.")
sec("Modified files",
    "Plexla: `website/apps/plexla.html` (web ASM, artwork loader, DMCP restore, capabilities). SEVT: `website/index.html`, "
    "`website/src/main.js` (v72, Plexla v38). New: `website/src/maa.js`. Connector: `plexla/bridge/server.js` (2.2.1), "
    "`package.json`; new `connector-package/..._v2_R3` with corrected scripts and manual. Tests: four new suites, "
    "RGPS runner, version gate. Docs: `CHANGELOG.md`, reports.")
sec("New dependencies",
    "None. The connector remains zero-dependency; the browser uses existing platform APIs (fetch, IntersectionObserver, "
    "MutationObserver, Pointer Events).")
sec("Release versions",
    table([["Component", "Version"],
           ["SEVT frontend", "main.js?v=72"],
           ["Plexla", "?v=38"],
           ["Connector", "2.2.1 (R3)"],
           ["Android", "1.3.4 / versionCode 8 (unchanged)"],
           ["Connector ZIP", "122,603 bytes, SHA-256 6290c65d…9db1"]], [70 * mm, 106 * mm]))
sec("Production deployment",
    "The website commit is pushed to `main`, which publishes `website/` to GitHub Pages. The R3 ZIP is delivered in "
    "`DONE/` and must be installed on the Media PC by the owner; it is not deployed from here.")
sec("Git commits",
    "Scoped commits: connector R3, Plexla web recovery/artwork/DMCP, MAA, tests, documentation. Baseline tag "
    "`stage03.4r1-baseline`; completion tag `stage03.4r1-complete`.")
sec("Known limitations",
    "No real TMDB key or Media PC access in this environment, so real provider authentication and official trailer "
    "playback are unverified. No physical Tesla, Samsung, Bluetooth, Spotify or battery measurements. The update "
    "rollback path is verified by code inspection and package tests, not by a real failed deployment.")
sec("Environmental blockers",
    "Media PC connectivity and the owner's private TMDB key. These are the only blockers to closing the remaining "
    "provider acceptance items.")
sec("Recovery procedures",
    "Website: redeploy the previous commit. Connector: the updater restores the backup automatically; manual restore "
    "from `C:\\ProgramData\\PLEXLA\\backups`. Android: forward corrective build preferred; downgrade not guaranteed.")
sec("Media PC installation instructions",
    "1) Copy `PLEXLA_Media_Server_Connector_v2_R3.zip` to the Media PC. 2) Verify SHA-256. 3) Extract to "
    "`C:\\PLEXLA-Setup-R3`. 4) Run `Management\\Manage.cmd` → 7 and select the ZIP. 5) Confirm Status shows the R3 "
    "modules and connector 2.2.1. 6) Run option 9 to enter the private TMDB key. 7) Restart, then option 10 to "
    "validate. Do not install the defective R2 package.")
sec("Consolidated owner acceptance checklist",
    table([["Device", "Checks"],
           ["Media PC", "R3 installed; Status shows modules + 2.2.1; TMDB VALID; Plex online; trailer discovery works."],
           ["Main PC", "Open Plexla from SEVT; posters load immediately; leave it an hour and confirm recovery; Retry works; fullscreen restore is complete and repeatable; unavailable trailer cannot maximize; move assistant and confirm Settings; reload restores position; seeking and pause behaviour."],
           ["Samsung", "v1.3.4 session renews; authorize a code without JWT error; target routing; voice acknowledgement; screen-locked recognition."],
           ["Tesla", "USS; vehicle profile; authorization; exclusive target; GPS; assistant one-second touch drag; Settings access; gadgets."]],
          [26 * mm, 150 * mm]))
sec("Final implementation verdict",
    "The connector packaging defect, PowerShell incompatibility, Plexla renewal gap, initial artwork failure, compact "
    "collapse, Restore placement, unavailable-media Maximize and assistant immobility are all corrected and covered by "
    "repeatable tests (363 checks, 0 failed). The revision is <b>implemented and automatically verified</b>. It is not "
    "physically accepted until the owner installs R3 with the private TMDB key and completes the checklist above. "
    "Stage 04 remains deferred.")

# figures
group("Figures — Browser-Emulated Tesla Viewports")
story.append(P("All images are emulated viewport captures, not physical Tesla evidence. Media and artwork are controlled "
               "fixtures; the UI and lifecycle are the shipping build.", Small))
for w, h in [(1920, 1140), (1180, 980), (1920, 1079), (1180, 919)]:
    story.append(P("Initial artwork — %d×%d" % (w, h), H3))
    story.append(shot("initial-artwork-%dx%d.png" % (w, h), "Posters load on first open without a second Home click at %d×%d." % (w, h)))
    story.append(P("Compact → fullscreen → restored — %d×%d" % (w, h), H3))
    story.append(shot("restored-compact-%dx%d.png" % (w, h), "Restored compact window after fullscreen at %d×%d." % (w, h)))
story.append(P("Fullscreen Restore Compact control", H3))
story.append(shot("fullscreen-restore-1920x1140.png", "Independent top-right Restore Compact control."))
story.append(P("Subsequent trailer and movable assistant", H3))
story.append(shot("subsequent-trailer-and-moved-assistant-1920x1140.png", "A new poster after restoration, with the assistant repositioned."))
story.append(P("Settings accessible after moving the assistant", H3))
story.append(shot("moved-assistant-settings-accessible-1920x1140.png", "Settings open with the assistant moved away."))

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=14 * mm, bottomMargin=16 * mm,
                      title="SEVT Stage 03.4-R1 Completion Report", author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height)])])
doc.build(story, canvasmaker=NC)
print("written", OUT, "sections", secno[0])
