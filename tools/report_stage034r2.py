# -*- coding: utf-8 -*-
"""Stage 03.4-R2 — Advanced Unified Experience & Reliability report."""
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.2_Stage03.4-R2_Advanced_UX_Reliability_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots", "stage034r2")
JPG = os.path.join(ROOT, "DONE", "screenshots", "_pdf_s034r2"); os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")


def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.3, leading=11.6, textColor=INK, spaceAfter=3.2); b.update(kw); return ParagraphStyle(n, **b)


Body = S("body", alignment=TA_JUSTIFY); Small = S("small", fontSize=7.0, leading=9.5, textColor=MUTED)
Tiny = S("tiny", fontSize=6.6, leading=8.6); TinyB = S("tinyb", fontName="SegoeB", fontSize=6.6, leading=8.6)
H1 = S("h1", fontName="SegoeB", fontSize=11.2, leading=14.2, spaceBefore=5, spaceAfter=2)
H2 = S("h2", fontName="SegoeB", fontSize=9.6, leading=12.5, spaceBefore=4, spaceAfter=3, textColor=ACCENT)
H3 = S("h3", fontName="SegoeB", fontSize=8.7, leading=11.2, spaceBefore=3, spaceAfter=2)
Caption = S("cap", fontSize=6.7, leading=8.8, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=5)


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
        self.drawString(15 * mm, 8 * mm, "SEVT — Part 02 Rev 03.2 — Stage 03.4-R2 completion report")
        self.drawRightString(w - 15 * mm, 8 * mm, "Page %d of %d" % (self._pageNumber, tot))


def prep(name):
    src = os.path.join(SHOTS, name)
    if not os.path.exists(src): return None
    im = PILImage.open(src).convert("RGB")
    if im.width > 1500: im = im.resize((1500, int(im.height * 1500 / im.width)), PILImage.LANCZOS)
    dst = os.path.join(JPG, os.path.splitext(name)[0] + ".jpg"); im.save(dst, "JPEG", quality=82); return dst


def shot(name, cap, maxw=176 * mm):
    p = prep(name)
    if not p: return P("[missing screenshot: %s]" % name, Small)
    im = PILImage.open(p); w = min(maxw, im.width * 0.3528 * mm); h = w * im.height / im.width
    if h > 96 * mm: h = 96 * mm; w = h * im.width / im.height
    return KeepTogether([Image(p, width=w, height=h), P(cap, Caption)])


def table(rows, widths, header=True):
    data = [[cellb(c) if (header and i == 0) else cell(c) for c in r] for i, r in enumerate(rows)]
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("GRID", (0, 0), (-1, -1), 0.4, LINE),
          ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3),
          ("TOPPADDING", (0, 0), (-1, -1), 2.1), ("BOTTOMPADDING", (0, 0), (-1, -1), 2.1)]
    if header: st.append(("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F3F5F8")))
    t.setStyle(TableStyle(st)); return t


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
story.append(P("Stage 03.4-R2", S("c1", fontName="SegoeB", fontSize=27, textColor=INK, alignment=TA_CENTER, leading=33)))
story.append(P("IAUS 2.0 · Device Revocation · Plexla Unified UX ·<br/>Movable Assistant 2.0 · Connector R4",
               S("c2", fontName="Segoe", fontSize=12, textColor=MUTED, alignment=TA_CENTER, leading=18)))
story.append(Spacer(1, 7 * mm)); story.append(HLine(120 * mm, ACCENT, 1.4, 3)); story.append(Spacer(1, 7 * mm))
story.append(table([
    ["Field", "Value"],
    ["Report", "Part 02 — Revision 03.2 — Stage 03.4-R2"],
    ["Baseline", "504d11a (Stage 03.4-R1, tag stage03.4r1-complete)"],
    ["Website", "https://alzaabixiv.github.io/sevt/ (main.js?v=73)"],
    ["Plexla", "https://alzaabixiv.github.io/sevt/apps/plexla.html (v=39)"],
    ["Android", "v1.3.5 / versionCode 9 — SHA-256 f4c626d7…8c0f"],
    ["Connector", "PLEXLA Media Server Connector v2 R4 (2.2.2)"],
    ["Connector ZIP", "SHA-256 4959c5a150a2ddf476f2b7778a062c73886eb1a41020dbbcb0cbf410aac9c59b"],
    ["Database", "migrations 0018–0021 applied to hambdrilihbarknynxic"],
], [40 * mm, 136 * mm]))
story.append(Spacer(1, 5 * mm))
story.append(P("Automated browser/CLI evidence is separated from live backend execution and from owner-side physical checks. "
               "Browser-emulated Tesla viewports are not physical Tesla screenshots.", S("note", fontSize=8, leading=12, textColor=MUTED, alignment=TA_CENTER)))

group("Executive Summary")
sec("Approved scope",
    "Workstreams A–R: Android IAUS 2.0, device revocation and removal, artwork reliability, session coordination, "
    "connector R4, Plexla Unified UX (settings, sidebar, posters, multi-selection, playlists), assistant movement and "
    "adaptive chat, SEVT navigation, regression protection, ADS evidence and release deliverables. Stage 04 remains deferred.")
sec("Baseline versions",
    "HEAD 504d11a, main.js v72, Plexla v38, Android v1.3.4 / versionCode 8, connector 2.2.1. The installed APK still "
    "declared 1.3.3 / build 7 internally — the root cause of the permanent update offer.")
sec("Recovery checkpoints",
    "Tag `stage03.4r2-baseline` at 504d11a; scoped commits; `stage03.4r2-complete` after verification. Migrations 0018–0021.")
sec("Owner-reported defects",
    "Recurring missing posters; unusable tall Settings with duplicate dropdowns; confusing right-button assistant drag; "
    "device revocation appearing successful but changing nothing; an unexplained browser wake button; iOS-style update "
    "that re-downloads and never completes; obsolete #media on Back to SEVT; navigation still showing YouTube.")
sec("Implementation overview",
    "IAUS 2.0 reads the real installed version, caches and reuses verified APKs, persists results and reconciles on "
    "launch. Device revocation had two independent defects (wrong RPC parameter and an invalid SQL column) and is now "
    "verified live. Artwork is owned by the authenticated loader from bind time. Plexla gained a categorized Settings "
    "shell, clean sidebar, poster overlays, multi-selection, playlists and queue actions. The assistant moves with the "
    "middle button and positions its chat adaptively.")
sec("Release versions",
    table([["Component", "Version"], ["SEVT frontend", "main.js?v=73"], ["Plexla", "?v=39"],
           ["Android", "1.3.5 / 9 (same certificate 3d853599…88e1)"], ["Connector", "2.2.2 (R4)"],
           ["Migrations", "0018, 0019, 0020, 0021"]], [64 * mm, 112 * mm]))
sec("Final verdict",
    "Every owner-reported defect in this stage is reproduced and corrected, with functional tests (including live "
    "backend execution for device management). Physical acceptance on the Media PC, Samsung phone and Tesla remains "
    "owner-dependent and is listed at the end.")

group("Android IAUS 2.0")
sec("Installation failure investigation",
    "Four facts were confirmed in source. (1) `Config.APP_VERSION`/`APP_BUILD` were still 1.3.3/7 while the APK was "
    "1.3.4/8, so the app compared the manifest against a stale build and always found an update. (2) Update detection "
    "ran only after onboarding. (3) `downloadAndVerify` deleted any existing APK before downloading. (4) The installer "
    "used USER_ACTION_NOT_REQUIRED and the result receiver had no persistent feedback, so a cancelled security check "
    "left no visible state.")
sec("Confirmed root cause",
    "The repeated v1.3.3 → v1.3.4 offer was caused by the stale internal version constants, not by a failed download. "
    "The installer itself may have been cancelled or blocked; without result persistence the app could not tell.")
sec("Global update discovery",
    "`autoCheckUpdates()` now runs on every launch regardless of setup/sign-in state, 1.4 s after start, respecting a "
    "6-hour Later reminder. The manifest request carries no SEVT credentials.")
sec("Welcome and signed-out behaviour",
    "Because the check is outside the `setupDone` branch and requires no account, it runs on the Welcome page, during "
    "onboarding and while signed out.")
sec("Actual installed-version detection",
    "`AppUpdater.installedInfo()` reads packageName, versionName, longVersionCode and the signing certificate from "
    "PackageManager. No UI label, filename or session intention is trusted.")
sec("Persistent download storage",
    "APKs are stored in `filesDir/updates/sevt-companion-<versionCode>-<sha12>.apk` with an adjacent `.part` while "
    "downloading. The final name is only created after size, SHA-256, package identity, versionCode and signer checks.")
sec("Verified APK reuse",
    "`verifiedCachedApk()` re-checks every attribute before installation. The update dialog shows “Install Downloaded "
    "Update” when a valid copy exists, and the download callback reports “Using downloaded update”.")
sec("Package verification",
    "Size, SHA-256, package name, versionCode and signing certificate are compared with the installed app. A mismatched "
    "file is deleted and treated as absent.")
sec("Interrupted downloads",
    "A `.part` file is resumed with an HTTP Range request when the host returns 206; otherwise the partial file is "
    "discarded. A partial file is never verified or installed.")
sec("Installation state machine",
    "States are persisted in preferences: idle, available, downloading, downloaded, awaiting confirmation, success, "
    "cancelled and failed. `reconcileOnLaunch()` compares the stored pending version with the actual installed build.")
sec("Android confirmation handling",
    "The updater no longer requests USER_ACTION_NOT_REQUIRED. PackageInstaller returns PENDING_USER_ACTION, the receiver "
    "opens the system confirmation and posts a notification.")
sec("Security verification",
    "A cancelled Play Protect or installer confirmation produces STATUS_FAILURE_ABORTED, is recorded as cancelled, "
    "keeps the verified APK and offers Retry Installation. Nothing asks the owner to disable security features.")
sec("Installation results",
    "The receiver maps success, aborted, blocked, conflict, incompatible, invalid, storage and unknown statuses to "
    "user-facing explanations, persists a sanitized reason and notifies.")
sec("Cancellation recovery",
    "Cancellation is never reported as success. The verified package remains, and the next launch or the Retry button "
    "re-enters installation without downloading again.")
sec("Duplicate session prevention",
    "Before creating a session, the updater abandons its own outstanding PackageInstaller sessions, so only one commit "
    "can be pending.")
sec("Persistent state after closure",
    "Pending version, APK path and status are written before commit. After the process is killed, reconciliation reads "
    "the real installed version and either confirms success or offers retry.")
sec("Notification behaviour",
    "A dedicated `sevt_updates` channel notifies: confirmation required, success, cancelled, blocked and failed. "
    "Permission failures are caught and logged; no persistent notification is promised.")
sec("Automatic relaunch findings",
    "MY_PACKAGE_REPLACED handling remains, with the existing Open SEVT fallback. The app still cannot force a "
    "background launch when Android prohibits it; the success dialog is shown on the next actual open.")
sec("Actual installed-version verification",
    "The success dialog and About screen now read PackageManager, so they cannot claim a version that is not installed.")
sec("Manual bootstrap procedure",
    "Because the installed v1.3.3/v1.3.4 updater may be defective, the update dialog and pending-install dialog state "
    "that the official APK from SEVT Downloads can be installed once; the corrected updater takes effect afterwards.")
sec("New APK checksum",
    "`SEVT_AI_Voice_Companion_1.3.5_release.apk`, 38,709,506 bytes, SHA-256 "
    "`f4c626d7a24a59a5cab8c85e1c77e4c855ffdfa3ee6f1f01f3ef59c754358c0f`.")
sec("Signing continuity",
    "Certificate SHA-256 `3d853599bd8567a5b2ead6af042ed0de223f001f58dc8c026274ee3f4b2988e1`, identical to v1.3.3/v1.3.4.")
sec("Runtime test evidence",
    "Automated gates verified the version constants, PackageManager use, global check, cache reuse, Range resume, "
    "result handling, reconciliation and the packaged APK metadata (aapt: versionCode 9, versionName 1.3.5). Physical "
    "installation on the Samsung phone remains owner-side.")

group("Device Management and Voice")
sec("Revocation root cause",
    "Two independent defects. The browser called `itdm_revoke_device` with `p_id` while the SQL function takes "
    "`p_device_id`, producing PGRST202; and `itdmRpc` returned that error object, which is truthy, so the UI showed "
    "“Device revoked”. Separately, the function itself referenced `nav_requests.status`, a column that does not exist, "
    "so every revoke transaction rolled back.")
sec("Backend revocation evidence",
    "Live test on a temporary account: register two devices, revoke one → true; v2 list marks it revoked; the active "
    "list excludes it; a revoked device returns `not-authorized` for claim; code creation is rejected. 10/10 checks.")
sec("Active-device list",
    "`itdm_list_devices_v2` returns all registrations with a revoked flag. The UI shows active devices first and a "
    "separate “Show revoked registrations (n)” section, collapsed by default.")
sec("Revoked-device handling",
    "Revoked rows are labelled REVOKED, are not selectable as targets, and cannot claim commands. Pending undelivered "
    "commands addressed to them are deleted during revocation.")
sec("Remove Device",
    "`itdm_remove_device(p_device_id, p_controller_key)` deletes an obsolete registration after proving the caller's "
    "controller key, and refuses to remove the calling browser. Live proof: remove → true; list shrinks to one.")
sec("Reauthorization",
    "A removed browser that registers again receives a new device id and requires a fresh six-digit authorization "
    "code; revocation is never silently undone.")
sec("Refresh",
    "Refresh calls the authoritative v2 list and only reports success when an array is returned; failures show "
    "“Could not refresh devices — check the connection”.")
sec("Custom confirmation",
    "Revoke and Remove use SEVT-owned dialogs showing device name, type, consequence, Confirm and Cancel; native "
    "`confirm()` is no longer used for these operations.")
sec("ITDM security preserved",
    "Device secrets, atomic target-bound claims, expiry, cross-account isolation and execution acknowledgement are "
    "unchanged; the revocation fix only adds correct parameter names and command cleanup.")
sec("Recently disconnected target",
    "The readiness gate, 30-second expiry and cancellation remain; the live Stage 03.3 proof stands. The exact "
    "disconnect-reconnect timing test remains pending on the deployed environment.")
sec("Browser wake control investigation",
    "The button enabled optional in-browser Vosk wake detection. It downloads `vosk-model-small-en-us-0.15` "
    "(41,206,587 bytes, SHA-256 5afb035f…7323) once into the browser cache, requires microphone permission, and is "
    "independent of the Android companion.")
sec("Unified recognition-source settings",
    "A single “Voice Recognition” selector now offers Automatic, Browser Microphone, Android Voice Companion and "
    "Disabled, each with an explanation. The old On/Off row moved into an “Advanced: browser microphone engine” "
    "details block that states the 41.2 MB model size and that it is unnecessary with the companion.")
sec("Browser capability detection",
    "Capability still comes from the existing API/permission/model diagnostics, not a user-agent string; the mode "
    "selector only changes preference and never claims a microphone exists.")
sec("Android Voice Companion",
    "Companion mode disables browser wake detection and selects the Mobile Voice Bridge, so no browser model is "
    "downloaded.")
sec("Wake phrase",
    "The displayed wake phrase follows the configured name (May by default, Tesla for the owner) and prefixes; nothing "
    "hardcodes “Hey Tesla”.")
sec("Push-to-Talk and routing",
    "PTT, continuous listening, IVSA arbitration, target selection and acknowledgement are unchanged. A microphone "
    "choice never changes the command destination.")
sec("Voice regression audit",
    "UVRS (29) and GPS/navigation (34) suites passed. Physical screen-locked and Bluetooth tests remain owner-side.")

group("Plexla Artwork")
sec("Reproduction of the v38 defect",
    "The owner reported missing posters on first open while featured art and metadata appeared, fixed only by clicking "
    "Home. The R2 harness reproduced the underlying condition with an expired token and a connector that rejects it.")
sec("Actual root cause",
    "Artwork depended on an `img` error event followed by a one-shot authenticated retry. On first paint, if the "
    "retry lost the race with session availability or hit a transient 401/503, the element was marked failed and never "
    "retried; a re-render created new elements, which is why Home appeared to fix it.")
sec("Production asset verification",
    "The deployed files were fetched: main.js v73 and Plexla v39 contain the loader changes; the connector contract "
    "still requires the Supabase bearer for `/plex/photo` and metadata.")
sec("Authentication readiness",
    "Boot awaits `ensureWebSession()` before the first protected request; the artwork loader also renews on 401.")
sec("Initial rendering",
    "`artify()` runs on every DOM insertion, sets a neutral placeholder, and hands the URL to the authenticated loader "
    "before the browser can issue an unauthenticated request.")
sec("Artwork scheduling",
    "Visible images load immediately; lazy images use IntersectionObserver with a 300 px margin. Duplicate URLs share "
    "one request.")
sec("Lazy loading",
    "The observer unobserves after scheduling; a fallback loads immediately when IntersectionObserver is unavailable.")
sec("Automatic recovery",
    "Auth failures trigger renewal and requeue; 5xx/network failures requeue with backoff; at most three attempts per "
    "URL, then a consistent placeholder. A scheduled recovery (1.5 s, 3 s, 6 s, 12 s, 20 s) retries placeholders after "
    "renewal, reconnect or visibility changes.")
sec("Initial launch evidence",
    "ART test: expired token + delayed 1.2 s renewal + four forced 503 image responses → 16/16 poster elements "
    "resolved to blob URLs, zero placeholders, Connected indicator, without Home/second click.")
sec("Reconnection evidence",
    "Renewal persists the rotated session and triggers `retryFailedArtwork()`; reconnect handlers do the same.")
sec("Actual versus simulated artwork",
    "The request lifecycle, expiry, renewal and failure injection are real browser behaviour against a controlled "
    "connector. Private owner-library artwork remains an owner-side acceptance item.")

group("Advanced Plexla User Experience")
sec("PUX design system",
    "Plexla keeps its dark/gold identity with tighter spacing, consistent 10–12 px radii, restrained borders and "
    "consistent hover/focus states. No new branding was introduced.")
sec("Categorized Settings",
    "Settings is a bounded shell (min(1040px, 96vw) × min(86vh,760px)) with seven categories: General, Playback, "
    "Cinematic Trailers, Smart Discovery, AI Assistant, Library & Server, About.")
sec("Settings boundaries and scrolling",
    "The body is a CSS grid with an independently scrolling pane; the title, categories, footer and Done button stay "
    "fixed. At 1180×919 the shell fits inside the viewport.")
sec("USS corrections",
    "The native select behind every enhanced control was only hidden inside `.restricted`; `select.uss-native` is now "
    "hidden globally, leaving exactly one visible control per setting. The hidden select still carries the value and "
    "change semantics.")
sec("Boolean and state accuracy",
    "On/Off settings use segmented USS controls reading the real `<select>` value; opening Settings repopulates them "
    "from preferences, so the displayed state cannot drift.")
sec("Settings synchronisation",
    "Existing save functions are unchanged, and new preferences (autoplay next, reduce motion, library view) are "
    "stored through the same AutoSync path. No preference was reset.")
sec("Responsive settings",
    "Below 760 px the categories become a horizontal strip above a scrolling pane; desktop uses a side rail. Touch "
    "targets are ≥40 px.")
sec("Clean sidebar",
    "Library rows are transparent navigation rows with a content-type icon, name, active state and a three-dot menu "
    "revealed on hover/focus (always visible on touch). Heavy cards and permanent borders were removed.")
sec("Navigation structure",
    "Home, Movies, TV Shows, Watchlist, Playlists, then Your Media libraries, with Settings in the footer.")
sec("Library icons",
    "Movie, TV, music and photo icons are chosen from the library type reported by Plex; no permission inference.")
sec("Contextual library menus",
    "The three-dot menu no longer navigates; it opens pin/unpin/reorder/refresh/shuffle/play actions from the existing "
    "supported set.")
sec("Pinning and reordering",
    "Existing pin state, drag reordering and persistence are preserved; only the presentation changed.")
sec("Sidebar collapse and scrolling",
    "The existing collapse control remains; the library list scrolls independently and keeps Settings reachable. Long "
    "and non-English names truncate with a title tooltip.")
sec("Interactive poster overlays",
    "On hover/focus a gradient appears with a centre Play/Resume circle, an upper-left selection circle, watched tick, "
    "badge and upper-right menu. No layout shift; the overlay is pointer-transparent except for its controls.")
sec("Gold Play hover",
    "The circular Play control turns gold on direct hover/focus and uses the real resume position.")
sec("Multi-selection",
    "The upper-left circle toggles selection; the poster gets a gold outline and check. The first selection opens the "
    "bulk toolbar with a live count.")
sec("Bulk-action toolbar",
    "Play, Add to Queue, Watchlist, Add to Playlist, New Playlist, Mark Watched, Mark Unwatched and Deselect All are "
    "shown only when selection is active, fixed under the top bar and wrapped on mobile.")
sec("Deselect All",
    "Clears the set, removes outlines and the toolbar, and restores normal poster and trailer behaviour without "
    "touching media state.")
sec("Supported playlists",
    "Plexla playlists are stored with the SEVT account and explicitly labelled as not written back to Plex. Create, "
    "add, remove, reorder by add order, play all and shuffle are implemented.")
sec("Watchlist and watched state",
    "Uses the existing Plexla account state; bulk watchlist and watched/unwatched call the same functions as the "
    "context menu. Trailer playback never marks a title watched.")
sec("Queue management",
    "Add to Queue and Play Next persist a queue; playback consumes it before autoplay-next. Operations target the "
    "current application only.")
sec("Permission enforcement",
    "Only endpoints already available through the connector are used. No administrator token is used to bypass a "
    "profile's permissions, and unavailable actions are not shown.")
sec("Excluded destructive operations",
    "Delete media, empty trash, library access changes and server administration are absent.")
sec("CTE conflict protection",
    "Poster hover and touch activation are skipped while selection mode is active and when the pointer is over a "
    "poster control. The approved 3/5-second trailer contract is unchanged.")

group("AI Assistant and Navigation")
sec("Middle-button movement",
    "MAA 2.0 starts dragging immediately on middle-button press, prevents browser autoscroll only on the launcher, "
    "and keeps right-button hold as a secondary method. Verified by real CDP middle-button events.")
sec("Touchscreen movement",
    "One-second hold then drag; normal tap opens the assistant. Verified with emulated touch.")
sec("Movement discoverability",
    "The launcher title reads “Hold the mouse wheel and drag to move · Touch: hold 1 s”; the assistant header carries "
    "a reset house button.")
sec("Saved positions and reset",
    "Positions are stored per app and per device key; reset clears only that key and restores the CSS default.")
sec("Adaptive chat placement",
    "The panel is fixed-positioned from the launcher rectangle, opens below when there is room and flips above "
    "otherwise, clamps horizontally to the visual viewport, and caps its height with internal scrolling.")
sec("Viewport and keyboard handling",
    "Placement recalculates on drag, click, resize, orientation, fullscreen and visualViewport resize/scroll, keeping "
    "header, log, input, Send and Close accessible.")
sec("Assistant functionality preserved",
    "Name, responses, voice commands, GPS and Plexla playback routing are untouched.")
sec("SEVT primary navigation",
    "The primary tabs are Home → Plexla → Media → GPS → EV Car → AI Assist → Settings; YouTube is no longer primary.")
sec("Media entries",
    "Media still lists PLEXLA and YouTube; both entry points open the same Plexla instance with the same session and "
    "preferences.")
sec("Canonical Home URL",
    "Switching to Home replaces the URL with the pathname (no `#media`), while legitimate deep links for other views "
    "remain. Back to SEVT targets https://alzaabixiv.github.io/sevt/.")
sec("Authentication preservation",
    "Navigation does not clear or duplicate the Supabase session; Plexla launch uses the existing `plexla.launch` "
    "handoff.")

group("Connector R4")
sec("Previous R3 findings",
    "R3 restored trailer-match.js, PowerShell 5.1 configuration, provider status and validation. R4 addresses the "
    "remaining script-level concerns found in review.")
sec("Management option 7",
    "The menu now enables delayed expansion, reads the path into PKGZIP on a separate line, strips surrounding "
    "quotes, verifies existence and passes `!PKGZIP!`. A static gate checks the pattern.")
sec("Expected version verification",
    "The updater parses VERSION.txt and requires `/local/status.version` to match after start; a mismatch triggers "
    "rollback.")
sec("Upstream connectivity",
    "The updater reports Plex upstream separately. A connector that updates correctly while Plex is offline is kept, "
    "with a warning, instead of being rolled back.")
sec("Complete rollback",
    "Files introduced by the package but absent from the backup are deleted before the previous service is restarted "
    "and health-checked.")
sec("BOM compatibility",
    "`loadConfigFile()` strips a leading U+FEFF before JSON.parse, while newly written configuration remains UTF-8 "
    "without BOM.")
sec("Credential confirmation",
    "Both TMDB and YouTube removal require typing YES; empty input preserves the stored key.")
sec("Manifest completeness",
    "`Test-PlexlaPackageCompleteness` requires the runtime/management/setup files and rejects any packaged file in the "
    "key directories that is not listed in SHA256SUMS.txt.")
sec("Independent extracted-package test",
    "The R4 ZIP extracted into a temporary directory starts with an isolated data directory and stub Plex; health "
    "reports 2.2.2, upstream online, provider flags, and 403 without the management key. 12/12.")
sec("Windows runtime evidence",
    "Windows PowerShell 5.1.26100.9818 parsed all 14 scripts; the real Set-TrailerKeys script was executed for set, "
    "preserve, remove and unrelated-key preservation.")
sec("TMDB configuration",
    "`tmdbApiKey` in the protected config.json or TMDB_API_KEY in the service environment. No key is present in the "
    "site, APK, repository or this report.")
sec("Provider authentication testing",
    "`Test-Providers.ps1` performs real requests and distinguishes not-configured, invalid, valid, rate-limited, "
    "network and provider errors. A deliberately invalid key returned INVALID during R1.")
sec("Final package contents",
    "31 files: Connector (server.js, package.json, trailer-match.js), Configuration, Documentation (INSTALL_R4 + "
    "manual PDF), Management (including Set-TrailerKeys, Test-Providers, Update), Setup, Migration.")
sec("ZIP checksum",
    "`PLEXLA_Media_Server_Connector_v2_R4.zip`, 124,672 bytes, SHA-256 "
    "`4959c5a150a2ddf476f2b7778a062c73886eb1a41020dbbcb0cbf410aac9c59b`.")
sec("Media PC instructions",
    "Copy the R4 ZIP, verify SHA-256, extract to C:\\PLEXLA-Setup-R4, run Management\\Manage.cmd → 7 and select the ZIP, "
    "confirm Status shows 2.2.2, then option 9 for the private TMDB key, Restart, and option 10 to validate. Do not "
    "install R2.")

group("Quality Assurance and Release")
sec("Existing regression inventory",
    "All previously passing gates through RG-74 were retained; only the main.js version gate was extended to v73.")

TOTALS = [
    ["Suite", "Checks", "Result"],
    ["All Stage 03.4 / 03.4-R1 suites", "363", "PASS"],
    ["stage034r2-plexla-pux-test.mjs", "17", "PASS"],
    ["stage034r2-sevt-nav-test.mjs", "9", "PASS"],
    ["stage034r2-artwork-test.mjs", "6", "PASS"],
    ["stage034r2-android-device-test.mjs", "25", "PASS"],
    ["connector-r4-package-test.mjs", "12", "PASS"],
    ["TOTAL (automated)", "432", "0 FAIL"],
    ["itdm-r2-device-test.mjs (live)", "10", "PASS"],
]
story.append(table(TOTALS, [92 * mm, 24 * mm, 26 * mm]))

sec("New regression gates",
    "RG-75 settings shell and single USS control; RG-76 sidebar and poster overlays; RG-77 multi-selection and bulk "
    "actions; RG-78 playlists; RG-79 navigation and canonical URL; RG-80 SEVT assistant/adaptive chat; RG-81 artwork "
    "under delayed auth; RG-82 IAUS/device source gates; RG-83 R4 package startup; RG-84 Manage option 7/version "
    "manifest.")
sec("Test matrices",
    table([["Area", "Evidence", "Result"],
           ["Android updater", "source + APK metadata + SHA", "PASS"],
           ["Device lifecycle", "live Supabase RPCs", "10/10"],
           ["Artwork", "delayed auth + 401/503 retry", "6/6"],
           ["Settings/USS", "bounded shell + single control", "PASS"],
           ["MMS/playlists", "selection, bulk, playback queue", "PASS"],
           ["Assistant/AAW", "middle drag, above/below chat", "PASS"],
           ["Navigation", "tabs, media, canonical Home", "PASS"],
           ["Connector R4", "extracted ZIP + scripts", "12/12"]], [36 * mm, 90 * mm, 50 * mm]))
sec("Actual versus simulated evidence",
    "Actual: extracted connector execution, Windows PowerShell execution, live Supabase device RPCs, browser "
    "interaction tests and the packaged APK. Simulated: Plex/TMDB responses, media fixtures, emulated touch and "
    "viewports. Not performed: physical Samsung installation, physical Tesla interaction, Media PC deployment, real "
    "owner-library artwork and trailer playback.")
sec("Modified files",
    "Android: AppUpdater.kt (rewritten), UpdateReceiver.kt, UpdateNotifier.kt (new), MainActivity.kt, CompanionPrefs.kt, "
    "SupabaseClient.kt, Config.kt, build.gradle.kts. Web: plexla.html, main.js, maa.js (rewritten), index.html. "
    "Connector: server.js 2.2.2; new R4 package. Database: 0018–0021. Tests/docs as listed.")
sec("New dependencies",
    "None. No new libraries were added to the website, connector or Android app.")
sec("Database changes",
    "0018 device list v2 / revoke / remove; 0019 schema reload + test cleanup; 0020 corrected revoke/remove; 0021 test "
    "account cleanup. All applied to production.")
sec("Git commits",
    "Scoped commits cover IAUS, device management, artwork, PUX/settings/sidebar/MMS/playlists, assistant/nav, "
    "connector R4, tests and documentation. Tags: stage03.4r2-baseline / stage03.4r2-complete.")
sec("Known limitations",
    "Physical Android installation and updater round-trip are unverified. The connector must be installed by the owner. "
    "Plexla playlists are account-synced but not server-side Plex playlists; Plex file operations remain read-only by "
    "design. Physical Tesla layout and voice behaviour remain pending.")
sec("Environmental blockers",
    "Media PC access and the owner's private TMDB key; a physical Samsung device and the parked Tesla for final checks.")
sec("Recovery procedures",
    "Website: redeploy the previous commit. Android: forward corrective build preferred; do not assume a downgrade "
    "installs over a higher versionCode. Connector: the updater auto-rolls back; manual restore from "
    "C:\\ProgramData\\PLEXLA\\backups.")
sec("Consolidated physical acceptance checklist",
    table([["Device", "Checks"],
           ["Media PC", "R4 checksum; Manage 7 update; Status 2.2.2 + modules; TMDB VALID; Plex online; trailer discovery."],
           ["Main PC", "Posters on first open; Settings bounded/one control per setting; sidebar menus; gold Play; multi-select and Deselect All; playlist play; middle-button drag; adaptive chat; fullscreen restore; UMSS; Plexla tab; Back to SEVT URL."],
           ["Samsung", "Install v1.3.5 manually once if needed; Welcome/signed-out update check; cached APK reuse; installer result; version 1.3.5 confirmed; JWT renewal; authorization; PTT; screen-locked."],
           ["Tesla", "Tabs; device registration; authorization; exclusive routing; touch assistant drag; chat placement; Plexla Settings/sidebar/posters; GPS; gadgets."]],
          [26 * mm, 150 * mm]))
sec("Release information",
    table([["Item", "Value"], ["SEVT", "main.js?v=73"], ["Plexla", "v=39"],
           ["Android", "1.3.5 / 9 · f4c626d7…8c0f"], ["Connector", "2.2.2 R4 · 4959c5a1…c59b"]], [46 * mm, 130 * mm]))
sec("Final implementation verdict",
    "Stage 03.4-R2 corrects every defect the owner reported in this round, including two previously hidden backend "
    "faults in device revocation. Automated evidence totals 432 checks with zero failures, plus 10 live backend checks. "
    "Physical acceptance remains owner-dependent and is not claimed.")

group("Figures — Browser-Emulated Tesla Viewports")
story.append(P("Emulated viewport captures, not physical Tesla evidence.", Small))
for w, h in [(1920, 1140), (1180, 980), (1920, 1079), (1180, 919)]:
    story.append(P("Home, poster overlay and selection — %d×%d" % (w, h), H3))
    story.append(shot("plexla-home-%dx%d.png" % (w, h), "Clean sidebar, poster grid and hover-ready controls at %d×%d." % (w, h)))
    story.append(shot("plexla-selection-%dx%d.png" % (w, h), "Multiple selection with the bulk toolbar at %d×%d." % (w, h)))
    story.append(P("Categorized Settings — %d×%d" % (w, h), H3))
    story.append(shot("plexla-settings-%dx%d.png" % (w, h), "Bounded Settings shell with categories at %d×%d." % (w, h)))
    story.append(P("Assistant and adaptive chat — %d×%d" % (w, h), H3))
    story.append(shot("plexla-assistant-chat-%dx%d.png" % (w, h), "Chat positioned inside the viewport at %d×%d." % (w, h)))
story.append(P("SEVT navigation and device management", H3))
story.append(shot("sevt-navigation-1920x1140.png", "Home → Plexla → Media → GPS → EV Car → AI Assist → Settings."))
story.append(shot("sevt-device-management-1920x1140.png", "Device Management with authoritative list and confirmation flow."))
story.append(shot("sevt-navigation-1180x919.png", "Compact navigation at 1180×919."))

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=14 * mm, bottomMargin=16 * mm,
                      title="SEVT Stage 03.4-R2 Report", author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height)])])
doc.build(story, canvasmaker=NC)
print("written", OUT, "sections", secno[0])
