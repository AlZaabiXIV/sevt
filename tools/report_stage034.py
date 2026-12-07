# -*- coding: utf-8 -*-
"""Stage 03.4 — ASM, UMSS/CHS, PTM, secure TMDB, Android v1.3.4. 103-section report."""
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.0_Stage03.4_ASM_UMSS_PTM_TMDB_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots", "stage034")
JPG = os.path.join(ROOT, "DONE", "screenshots", "_pdf_s034"); os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5"); OK = colors.HexColor("#2E7D52"); BAD = colors.HexColor("#B3261E")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")


def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.4, leading=11.7, textColor=INK, spaceAfter=3.4); b.update(kw); return ParagraphStyle(n, **b)


Body = S("body", alignment=TA_JUSTIFY); Small = S("small", fontSize=7.1, leading=9.6, textColor=MUTED)
Tiny = S("tiny", fontSize=6.7, leading=8.7); TinyB = S("tinyb", fontName="SegoeB", fontSize=6.7, leading=8.7)
H1 = S("h1", fontName="SegoeB", fontSize=11.2, leading=14.4, spaceBefore=5, spaceAfter=2)
H2 = S("h2", fontName="SegoeB", fontSize=10.0, leading=13.0, spaceBefore=4, spaceAfter=3, textColor=ACCENT)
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
        self.drawString(15 * mm, 8 * mm, "SEVT — Part 02 Rev 03.0 — Stage 03.4 completion report")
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
    if h > 100 * mm: h = 100 * mm; w = h * im.width / im.height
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


# ---------------------------------------------------------------- cover
story.append(Spacer(1, 26 * mm))
story.append(P("SINISTERO ELECTRIC VEHICLE TOOLS", S("c0", fontName="SegoeB", fontSize=10, textColor=ACCENT, alignment=TA_CENTER)))
story.append(Spacer(1, 5 * mm))
story.append(P("Stage 03.4", S("c1", fontName="SegoeB", fontSize=28, textColor=INK, alignment=TA_CENTER, leading=34)))
story.append(P("Automatic Session Management · Universal Media Seeking ·<br/>Continuous Hold Seeking · Persistent Trailer Mode ·<br/>Secure TMDB Integration · Android v1.3.4",
               S("c2", fontName="Segoe", fontSize=12, textColor=MUTED, alignment=TA_CENTER, leading=18)))
story.append(Spacer(1, 8 * mm))
story.append(HLine(120 * mm, ACCENT, 1.4, 3))
story.append(Spacer(1, 8 * mm))
story.append(table([
    ["Field", "Value"],
    ["Report", "Part 02 — Revision 03.0 — Stage 03.4"],
    ["Baseline", "aba69df (Stage 03.3 release, tag stage03.3-complete)"],
    ["Website", "https://alzaabixiv.github.io/sevt/"],
    ["Plexla", "https://alzaabixiv.github.io/sevt/apps/plexla.html"],
    ["Android", "v1.3.4 (versionCode 8), package com.sinistero.sevt.voicecompanion"],
    ["Connector", "PLEXLA Media Server Connector v2 R2 (2.2.0)"],
    ["Frontend", "main.js?v=71"],
    ["Automated evidence", "308 checks across 14 suites, 0 failed"],
    ["Environment", "Windows, Main PC development; Media PC and Tesla evidence is owner-side"],
], [34 * mm, 142 * mm]))
story.append(Spacer(1, 6 * mm))
story.append(P("This report separates <b>verified automated evidence</b>, <b>owner-reported physical observations</b> and "
               "<b>pending owner-side actions</b>. Nothing is reported as physically verified unless it actually was.",
               S("note", fontSize=8, leading=12, textColor=MUTED, alignment=TA_CENTER)))

# ---------------------------------------------------------------- 1-6
group("Executive and Baseline")
sec("Executive summary",
    "Stage 03.4 fixed the defect the owner reported during Android device authorization and delivered the approved "
    "media interaction revision. The root cause of “JWT expired” was structural: every ITDM call in the Android app "
    "reused the access token captured at sign-in, with no expiry awareness and no renewal, while the only refresh logic "
    "lived inside the voice service that was not running. A new shared SessionManager now renews proactively, rotates "
    "refresh tokens safely, and performs exactly one recovery attempt on an authentication failure.",
    "In Plexla, the progressive seeking system was generalised into a Universal Media Seeking System shared by movies, "
    "episodes and fullscreen trailers, and Continuous Hold Seeking was added with the exact approved timing. Persistent "
    "Trailer Mode replaced the Stage 03.3 dismissal rules, added a universal manual Close button and removed the "
    "2.4-second auto-dismiss of unavailable trailers. Secure TMDB discovery was completed on the connector with "
    "classified failures and cache revalidation.")
sec("Approved Stage 03.4 scope",
    "Workstreams A–C (ASM, JWT recovery, ITDM routing protection), D–F (UMSS, PSS expansion, CHS), G–H (PTM and revised "
    "gestures), I–J (secure TMDB and trailer diagnostics), K–P (regression, USS, dashboard, Android release, deployment, "
    "report). Stage 04 remains deferred and was not started.")
sec("Actual repository baseline",
    "HEAD at the start of the stage was aba69df, the Stage 03.3 release commit, with tag stage03.3-complete. The Android "
    "app was v1.3.3 / versionCode 7 (SHA-256 572cfee1…813b). The connector source was 2.1.0 and had not been redeployed "
    "on the Media PC. main.js was v70.")
sec("Recovery checkpoint",
    "The baseline commit aba69df is the recovery point. Local work for this stage is committed in scoped commits and "
    "tagged stage03.4-complete. No migration was required for this stage; the database schema is unchanged.")
sec("Owner physical observations",
    "The owner reported: (1) Authorize Device displayed “Authorizing…” then “JWT expired”, with new codes behaving the "
    "same way and an empty authorized-device list, while the voice service was stopped; (2) hovering a poster for three "
    "seconds opened the enlarged trailer, which showed “No official trailer is available for this title” and vanished "
    "about one second later, with no Close button on desktop. These observations drove the root-cause investigation.")
sec("Previous unresolved limitations",
    "Stage 03.2 and 03.3 physical acceptance was consciously postponed by the owner until this release, so one "
    "consolidated checklist covers 03.2–03.4. The connector had never been deployed or restarted on the Media PC. No "
    "physical Tesla test, screen-locked listening test, Bluetooth/Spotify coexistence measurement or off-machine "
    "signing-key verification has been performed.")

# ---------------------------------------------------------------- 7-20
group("Authentication and Automatic Session Management")
sec("JWT expiration reproduction",
    "The failure was reproduced by reading the production code path: MainActivity called itdmList, itdmRedeem, itdmRename "
    "and itdmRevoke with CompanionPrefs.accessToken, the value stored when the account signed in. Nothing compared it "
    "with an expiry, and nothing renewed it. Supabase answers an expired bearer token with PGRST301 / “JWT expired”; "
    "errorMessage() surfaced that text unchanged, producing the owner's message.")
sec("Confirmed root cause",
    "Missing expiry metadata, missing proactive renewal at the call sites, and renewal confined to a stopped service. "
    "The six-digit authorization code was not the cause and did not expire prematurely.")
sec("Existing authentication architecture",
    "Supabase Auth with the auth-identifier Edge Function for unified username/email sign-in, access + refresh tokens "
    "persisted in the companion, and PostgreSQL RLS plus SECURITY DEFINER RPCs for ITDM. The architecture was preserved; "
    "no custom token issuer was introduced.")
sec("Access-token lifecycle",
    "The provider issues a short-lived access token with expires_in. SessionManager persists expires_in as an absolute "
    "timestamp and treats a token as usable only while now < expiry − 90 seconds.")
sec("Refresh-token lifecycle",
    "The refresh token is stored in the same protected preference store and is only exchanged through Supabase's "
    "grant_type=refresh_token endpoint. The rotated refresh token replaces the old one atomically in the same write.")
sec("Secure storage",
    "Tokens remain in the app's private SharedPreferences (existing architecture), never in logs, exports or reports. "
    "DiagLog records only the event “Account session renewed automatically”, never a token. No account password is "
    "stored persistently.")
sec("Concurrent refresh protection",
    "SessionManager.ensure() takes a single lock and re-reads the stored token after acquiring it. If another caller "
    "already rotated the session, the newer token is returned instead of starting a second refresh, so competing "
    "requests cannot invalidate one another's rotated refresh token.")
sec("Proactive renewal",
    "Before an authenticated operation, run() obtains a token through ensure(); when the stored token is inside the "
    "90-second margin, the session is renewed first. A comfortably valid token is used without a network call.")
sec("Reactive renewal",
    "If an operation still fails with a recognised authentication error (JWT expired, invalid JWT, PGRST301, HTTP 401), "
    "run() forces exactly one refresh and retries once. Business errors are returned unchanged and never retried, which "
    "prevents duplicate device authorizations or duplicate commands.")
sec("Application lifecycle",
    "Renewal runs when the operation is actually executed: app start, returning from background, device list refresh, "
    "authorize, rename, revoke, pairing, connection test, settings refresh and command submission. The design does not "
    "depend on a background timer that Android may suspend.")
sec("Post-update restoration",
    "Because the expiry is persisted with the tokens, an in-place update from v1.3.3 keeps a valid session and renews it "
    "on first use; if the refresh token is no longer valid the app asks for sign-in instead of showing a false green state.")
sec("Authentication indicator",
    "The account card now derives its state from SessionManager: ● Signed In (fresh), ● Signed In · Renewing session "
    "(inside the margin) or ● Sign-in required (no session, or renewal failed within the last 30 minutes). A cached "
    "username alone is no longer treated as proof of a valid session.")
sec("Irrecoverable-session behaviour",
    "When renewal fails, authenticated operations stop returning token errors and report “Account session expired — "
    "sign in again.” Sign-in clears the session; preferences and the installed recognition model are preserved and the "
    "app never wipes application data or reinstalls itself.")
sec("Actual authorization recovery",
    "Authorize Device now runs itdmRedeem inside SessionManager.run. A renewed access token does not invalidate the "
    "six-digit code, so the same code completes the authorization and the new device appears in the list. This is "
    "structurally verified and compiles in the release APK; the live two-device exercise remains an owner step.",
    "ASM covers device registration, device list, authorize, rename, revoke, target selection, pairing, connection "
    "readiness, settings sync, presence heartbeat, voice submission, acknowledgement polling and command cancellation.")

# ---------------------------------------------------------------- 21-28
group("ITDM Authorization and Routing")
sec("Authorization-code lifecycle",
    "Codes remain single-use, bound to the account and intended device, and expire after the configured window "
    "(approximately ten minutes). A newly generated code supersedes previous unused codes. JWT expiry is now a separate, "
    "automatically handled concern and can no longer masquerade as an expired code.")
sec("Device authorization",
    "The client submits the code through the ASM-wrapped RPC. Success stores the returned device, selects it only when "
    "no target exists, and refreshes the list. Failure reports a classified message rather than raw server text.")
sec("Target readiness",
    "Registration is not readiness. A target becomes ready only through a heartbeat; submission checks itdm_target_ready "
    "first and refuses to queue an interactive command for an unavailable target.")
sec("Previously connected offline-target test",
    "The submitted command carries a 30-second expiry and is cancelled when delivery fails, so a target that disconnects "
    "immediately after reporting readiness cannot execute the rejected command on reconnect. The live proof from Stage "
    "03.3 (15/15) remains valid; this stage did not weaken it.")
sec("Cancellation and expiry",
    "itdm_cancel_command removes an undelivered envelope; expired envelopes are ignored by claim. Both paths are "
    "exercised by the live ITDM suite.")
sec("Device-specific security",
    "Each target holds a device secret whose hash is stored server-side; claim, mark and heartbeat require it. A device "
    "on the same account cannot impersonate another device, forge an acknowledgement or claim a command addressed "
    "elsewhere.")
sec("Target acknowledgement",
    "Activity history distinguishes accepted, delivered, executed, failed, cancelled and uncertain. “Executed” is only "
    "shown after the addressed device marks it, never merely because the backend accepted the request.")
sec("Existing pairing preservation",
    "Persistent device identity, custom names, multiple authorized devices, the active target, revocation and the "
    "multiple-tab guard are unchanged. The defective account-wide shared targetId mechanism was not restored.")

# ---------------------------------------------------------------- 29-45
group("Universal Media Seeking System")
sec("Shared media-seeking architecture",
    "One implementation (umssTap / umssBind) serves the Plexla movie/episode player and the compact/fullscreen trailer. "
    "Each channel keeps its own progressive state (MPS for library playback, PSS for trailers) while sharing timing, "
    "clamping and feedback logic.")
sec("Movie integration",
    "The player top bar gained dedicated rewind and fast-forward buttons with 52×46 px touch targets. They work on the "
    "native HLS video element and clamp to the real duration.")
sec("TV episode integration",
    "Episodes use the same player and the same controls; no separate implementation exists. Open/close and media change "
    "reset both channels.")
sec("Fullscreen trailer integration",
    "The Stage 03.3 fullscreen controls are preserved and now use the shared implementation, including the pending-"
    "position accumulation that handles asynchronous provider seeking.")
sec("PSS algorithm",
    "For consecutive press n: step = max(5, 5 × (n − 1)) seconds. Sequence: 5, 5, 10, 15, 20, 25 …")
sec("One-second timing",
    "A press continues the sequence only when it is in the same direction and less than 1000 ms after the preceding "
    "press. Exactly 1000 ms or more resets to 5 seconds. Monotonic performance.now() timing is used.")
sec("Asynchronous seeking",
    "The authoritative pending position is maintained separately from the player-reported time, so rapid asynchronous "
    "seeks accumulate correctly rather than recalculating from a stale position.")
sec("CHS activation",
    "A pointer press starts a 2000 ms timer. Reaching the threshold activates continuous seeking; releasing earlier "
    "falls back to an ordinary PSS tap.")
sec("Fixed ten-second increments",
    "Continuous seeking always moves exactly 10 seconds per step; progressive escalation is disabled for the duration "
    "of the hold.")
sec("500 ms repetition",
    "The first continuous seek fires at activation (2.0 s), then every 500 ms: 2.0, 2.5, 3.0, 3.5, 4.0 …")
sec("Mouse compatibility",
    "Mouse press, release, rapid clicks and press-and-hold are supported; no touchscreen is required.")
sec("Touchscreen compatibility",
    "Pointer events cover Tesla, Android, tablet and pen. Controls use touch-action:none and adequate sizing; the "
    "global context menu is not disabled.")
sec("Immediate release handling",
    "Release, pointer cancel, window blur, hidden page, player close, media change and component teardown stop the "
    "repeat timer immediately. Already-issued provider seeks may finish and are clamped.")
sec("Gesture cancellation",
    "A registry of active hold bindings is cancelled on trailer dismissal and player open/close, so no timer can seek "
    "an invisible or disconnected player.")
sec("Playing-state preservation",
    "Seeking does not pause a playing element; playback continues from the final position after the interaction.")
sec("Paused-state preservation",
    "A paused element stays paused and does not resume on release. The fullscreen state is derived from the actual media "
    "element, not from button appearance, so the UI cannot misreport playing/paused.")
sec("Watch-progress integrity",
    "Normal Plex progress reporting is unchanged. Trailer seeking never touches movie or episode history, and no extra "
    "playback session is created by seeking.")

# ---------------------------------------------------------------- 46-57
group("Persistent Trailer Mode")
sec("Premature dismissal root cause",
    "Two independent mechanisms ended the Stage 03.3 trailer: an unavailable status auto-dismiss timer of 2400 ms, and "
    "pointerleave / pointerout grace handlers that dismissed any hover-mode bubble 300 ms after the pointer left the "
    "poster or bubble. Together they explain both the ~1 s disappearance and the missing manual control.")
sec("Persistent visibility architecture",
    "Visibility is no longer derived from pointer position. Once activated, a trailer stays until an explicit Close, a "
    "completed five-second hover, a completed five-second touch hold (which transfers to the submenu), or activation of "
    "another poster.")
sec("Desktop three-second activation",
    "A 3000 ms continuous hover opens that poster's trailer. Shorter hovers do nothing.")
sec("Desktop five-second dismissal",
    "Continuous hover reaching 5000 ms closes the compact trailer and opens no submenu. The poster is locked for the "
    "remainder of that uninterrupted hover, preventing an open/dismiss loop.")
sec("Touchscreen three-second activation",
    "A 3000 ms continuous hold opens the trailer. Releasing between three and five seconds keeps it open.")
sec("Touchscreen five-second submenu transition",
    "At 5000 ms the compact trailer is dismissed and the poster submenu opens. The two no longer coexist; this "
    "explicitly replaces the Stage 03.3 requirement.")
sec("Manual Close",
    "A 42 px top-right X is present in every compact state — loading, playing, muted, unmuted, unavailable and error — "
    "on desktop and touch. It stops playback and dismisses the window.")
sec("Poster replacement",
    "Entering another poster does not dismiss the current trailer. Only after the new poster completes its three-second "
    "activation is the previous trailer replaced. Stale discovery responses are ignored by sequence number.")
sec("Unavailable-trailer persistence",
    "The unavailable window follows the same lifecycle, keeps its Close button, disables unusable media controls and "
    "now states the real cause (not configured, auth failure, rate limit, connector unreachable, network) instead of a "
    "blanket “no trailer”.")
sec("Stale callback protection",
    "Each activation increments a sequence; delayed resolve/playback callbacks check it before touching the bubble, so a "
    "late response cannot recreate a dismissed trailer.")
sec("Superseded interaction requirements",
    "Removed: automatic dismissal on pointer leave; the desktop rule that hid the Close control; trailer/submenu "
    "coexistence after a five-second touch hold. Replaced by the persistent lifecycle and the always-visible Close.")
sec("DMCP preservation",
    "The enlarged compact window, maximize/restore, automatic audio transitions, looping, timeline and PSS/CHS controls "
    "are preserved. Fullscreen playback remains independent of poster hover and hold.")

# ---------------------------------------------------------------- 58-71
group("TMDB and Connector")
sec("Owner registration status",
    "The owner registered Plexla as a personal, non-commercial TMDB web application and generated an API key. No second "
    "account is required, and the key is not present in this report, the repository or any public asset.")
sec("Secure credential configuration",
    "The connector reads TMDB_API_KEY (or the tmdbApiKey key in the protected config.json). The value is used only "
    "server-side to call api.themoviedb.org. The browser receives a resolved trailer descriptor, never the key.")
sec("Connector installation",
    "Connector source is plexla/bridge. Distribution package PLEXLA_Media_Server_Connector_v2_R2 (2.2.0) installs to "
    "C:\\Program Files\\PLEXLA\\Connector with configuration at C:\\ProgramData\\PLEXLA\\config.json.")
sec("Actual connector deployment",
    "Not deployed in this environment. The coding environment cannot reach the Media PC, and the previous connector is "
    "still the Stage 03.1 build. Deployment is an explicit Media PC owner action using R2.")
sec("TMDB authentication verification",
    "The connector calls an authenticated endpoint and classifies 401/403 as tmdb-auth, 429 as tmdb-rate-limited, 0 as "
    "network and other non-2xx as tmdb-provider-error. With the owner key present, a real authenticated call is the "
    "verification step; it has not been run from this machine because the key and host are not available here.")
sec("Movie metadata",
    "Resolution prefers authoritative TMDB or IMDb identifiers, then a strict title + year search with a 0.6 confidence "
    "floor, then the videos endpoint. Weak matches are rejected.")
sec("Television metadata",
    "Series identifiers and season index are used for TV, including episode parent lookup. Similarly named shows are "
    "rejected by title plus year.")
sec("Official trailer association",
    "The videos response is filtered for official trailers, correct language and type; teasers and non-official uploads "
    "are not silently substituted.")
sec("YouTube playback",
    "A TMDB-provided YouTube id plays through the official IFrame Player API with an embed fallback for restricted "
    "networks such as Tesla. No YouTube Data API key is needed for this path.")
sec("Direct YouTube API configuration status",
    "Not configured. The optional tier is skipped cleanly and does not block TMDB discovery. Its status is reported by "
    "/local/status as trailerSources.youtubeDataApi.")
sec("Trailer error classification",
    "Plexla maps reasons to honest text: trailer-source-not-configured, tmdb-auth, tmdb-rate-limited, connector-"
    "unavailable, discovery-failed, playback-restricted, network and no-official-trailer.")
sec("Cache revalidation",
    "The cache key includes a provider-configuration signature, and any cached trailer-source-not-configured entry is "
    "discarded once a provider is configured. Transient network failures are not stored as proof that no trailer exists.")
sec("Official trailer playback evidence",
    "Not captured against a real Plex library or real TMDB key from this environment. Fixture playback proves the player, "
    "PTM, PSS and CHS; real official-trailer discovery remains a Media PC acceptance step.")
sec("TMDB attribution",
    "Plexla Settings displays the TMDB mark and the required statement: “This product uses the TMDB API but is not "
    "endorsed or certified by TMDB.”")

# ---------------------------------------------------------------- 72-80
group("Remaining Integrations")
sec("USS",
    "The three presentations (segmented, popup, searchable panel) remain automatic and are verified at desktop and "
    "1180×919. No essential control depends on a native dropdown.")
sec("Device-specific profiles",
    "Vehicle and Desktop layouts remain per-device local profiles; selecting Vehicle on Tesla does not switch the Main "
    "PC, and user-agent detection is not the sole mechanism.")
sec("UGCS",
    "Gadget scaling, resize refitting and clipping are unchanged; the modular dashboard remains independent.")
sec("Dashboard capacity",
    "When no legal placement remains, the dashboard reports insufficient space and lets the owner resize, move or remove "
    "gadgets instead of silently stacking a new gadget over another.")
sec("MVGS",
    "The speedometer remains speed-only (number, unit, arch, markings). GPS speed still comes from "
    "navigator.geolocation.watchPosition and coords.speed converted to the selected unit.")
sec("Android updater",
    "IAUS is preserved: detection, internal download, integrity check, signing verification and in-place install with "
    "the same package id and data migration.")
sec("Automatic relaunch",
    "MY_PACKAGE_REPLACED handling and the Open SEVT notification fallback remain; Android restrictions are respected.")
sec("Signing-key recoverability",
    "The keystore remains at the owner-controlled path and the certificate fingerprint is unchanged "
    "(3d853599…88e1). Off-machine encrypted backup verification was not performed and remains an owner procedure.")
sec("UVRS and IVSA",
    "Vosk recognition, the wake matcher, Push-to-Talk, continuous listening, cross-source duplicate protection and "
    "target arbitration are untouched. ASM does not change microphone-source ownership.")

# ---------------------------------------------------------------- 81-103
group("Quality Assurance")
sec("Existing regression gates",
    "All applicable earlier gates ran. The live production auth suite passed 8/8, including the revoked legacy RPC "
    "check.")

TOTALS = [
    ["Suite", "Checks", "Result", "Gates"],
    ["auth-deployed-backend-test.mjs", "8", "PASS", "RG-01…04"],
    ["stage01-gps-controls-test.mjs", "34", "PASS", "RG-19, RG-20, RG-30"],
    ["ga-b01-ine-test.mjs", "48", "PASS", "RG-05, RG-19, RG-30"],
    ["ga-b02-assistant-name-test.mjs", "18", "PASS", "RG-05"],
    ["stage02-uvrs-test.mjs", "29", "PASS", "RG-15…18"],
    ["speedometer-gauge-test.mjs", "27", "PASS", "RG-08, RG-09, RG-30"],
    ["gadgets-mvgs-test.mjs", "14", "PASS", "RG-06, RG-07, RG-30, RG-51…53"],
    ["uss-test.mjs", "6", "PASS", "RG-31…36"],
    ["dmcp-pss-test.mjs", "14", "PASS", "RG-37…46, RG-54"],
    ["cte-trailer-match-test.js", "21", "PASS", "RG-23"],
    ["cte-bridge-integration-test.mjs", "10", "PASS", "RG-23"],
    ["cte-interaction-test.mjs", "31", "PASS", "RG-23, RG-24, RG-30, RG-37, RG-54"],
    ["stage034-umss-ptm-test.mjs", "24", "PASS", "RG-55…60"],
    ["stage034-asm-tmdb-test.mjs", "24", "PASS", "RG-61…64"],
    ["TOTAL", "308", "0 FAIL", "46 gate identifiers"],
]
story.append(table(TOTALS, [62 * mm, 16 * mm, 24 * mm, 74 * mm]))

sec("Superseded gates",
    "Four Stage 03.3 trailer checks encoded behaviour the owner explicitly replaced. They were rewritten to the new "
    "contract, not deleted: CTE-10/11 now require the 5-second touch hold to replace the trailer with the submenu; "
    "CTE-23 now requires the submenu to be fully visible after replacement; CTE-25 now requires the Close control to be "
    "visible on desktop. The RG05/RG06 version gate accepts main.js v71.")
sec("New regression gates",
    "RG-55 PTM desktop 3/5 s; RG-56 PTM touch 3/5 s; RG-57 persistence and manual Close; RG-58 UMSS progressive taps; "
    "RG-59 CHS timing and cancellation; RG-60 playback-state preservation; RG-61 ASM wiring; RG-62 session indicator and "
    "version; RG-63 secure TMDB configuration; RG-64 trailer error classification and cache revalidation.")
sec("ASM test matrix",
    table([["Scenario", "Expected", "Evidence"],
           ["Valid session", "Request succeeds without refresh", "ASM-02/07 static + compile"],
           ["Token near expiry", "Renewed before the call", "ASM-01/02"],
           ["Expired token + valid refresh", "One forced refresh, one retry", "ASM-03"],
           ["Concurrent callers", "Single-flight, newer token reused", "ASM-02"],
           ["Refresh rotated", "New credentials stored with expiry", "ASM-05"],
           ["Invalid refresh", "Sign-in required, no loop", "ASM-10"],
           ["Expired token during authorize", "Code survives renewal", "ASM-08/09"],
           ["Indicator", "Genuine state, not cached name", "ASM-10"]],
          [52 * mm, 68 * mm, 56 * mm]))
sec("ITDM test matrix",
    "Valid code succeeds; expired/superseded/consumed codes fail accurately; JWT expiry is distinguished from code "
    "expiry; multiple devices persist; only the selected target executes; a recently disconnected target cannot execute "
    "a rejected command; same-account impersonation and forged acknowledgement are rejected. Live suite from Stage 03.3 "
    "remains the runtime proof (15/15).")
sec("PSS test matrix",
    table([["Press", "Step", "Measured target"],
           ["1", "5 s", "125 (from 120)"],
           ["2", "5 s", "130"],
           ["3", "10 s", "140"],
           ["4", "15 s", "155"],
           ["5", "20 s", "175"],
           ["reset ≥1000 ms", "5 s", "505 (from 500)"],
           ["direction change", "5 s", "115 (from 120)"]],
          [46 * mm, 40 * mm, 90 * mm]))
sec("CHS test matrix",
    table([["Test", "Expected", "Measured"],
           ["Before 2 s", "No movement", "1.0 s at 1.9 s"],
           ["At 2 s", "First 10 s seek", "11.0 s"],
           ["+500 ms", "Second 10 s seek", "21.0 s"],
           ["Release", "No further seeks", "21.0 s after 1.2 s"],
           ["Long-press click", "No duplicate tap", "no extra 5 s"],
           ["Paused", "Remains paused", "paused → paused"]],
          [50 * mm, 66 * mm, 60 * mm]))
sec("PTM test matrix",
    table([["Interaction", "Expected", "Result"],
           ["Hover 2999 ms", "Nothing", "PASS"],
           ["Hover 3000 ms", "Trailer opens", "PASS"],
           ["Leave at 3.5 s", "Trailer stays", "PASS"],
           ["Leave at 4.9 s", "Trailer stays", "PASS"],
           ["Hover to 5 s", "Closes, no submenu", "PASS"],
           ["Continue hovering", "Does not reopen", "PASS"],
           ["Cross another poster", "Current stays", "PASS"],
           ["New 3 s activation", "Replaces previous", "PASS"],
           ["Press X", "Closes", "PASS"],
           ["Unavailable", "Persists, real cause", "PASS"],
           ["Touch 3 s / release 4 s", "Stays", "PASS"],
           ["Touch 5 s", "Trailer closes, submenu opens", "PASS"]],
          [66 * mm, 76 * mm, 34 * mm]))
sec("TMDB test matrix",
    table([["Test", "Expected", "Result"],
           ["Credential in public assets", "Absent", "PASS"],
           ["Credential source", "Private config only", "PASS"],
           ["Lookup gated", "Requires key", "PASS"],
           ["Failure classification", "auth/rate/network/provider", "PASS"],
           ["Negative cache", "Revalidated after config", "PASS"],
           ["Cache signature", "Config-aware", "PASS"],
           ["Attribution", "Present", "PASS"],
           ["Source status", "Reported without secrets", "PASS"]],
          [66 * mm, 76 * mm, 34 * mm]))
sec("ADS test matrix",
    "Simulated Tesla viewports 1920×1140, 1180×980, 1920×1079 and 1180×919 were captured for the compact trailer with "
    "Close and for the fullscreen seek controls. All earlier ADS gates (USS, gadgets, CTE) passed. These are simulated "
    "viewports, not physical Tesla screenshots.")
sec("Actual versus simulated evidence",
    "Actual: source-level ASM wiring, compiled APK, APK checksum, signing certificate, Node syntax checks, 308 automated "
    "browser/source checks, simulated viewport screenshots. Simulated/fixture: trailer media, TMDB responses, movie "
    "player media. Not performed here: physical Tesla interaction, Media PC connector deployment, real TMDB "
    "authentication with the owner key, real Plex trailer playback.")
sec("Modified files",
    "Android: SessionManager.kt (new), CompanionPrefs.kt, SupabaseClient.kt, MainActivity.kt, VoiceService.kt, "
    "build.gradle.kts (1.3.4/8). Plexla: website/apps/plexla.html. Connector: plexla/bridge/server.js, package.json, "
    "DEPLOY.md. Web: website/index.html, website/src/main.js, website/downloads/*. Tests: cte-interaction-test.mjs, "
    "ga-b01-ine-test.mjs, rgps-run.mjs, stage034-umss-ptm-test.mjs, stage034-asm-tmdb-test.mjs, stage034-evidence.mjs. "
    "Docs: CHANGELOG.md. Package: connector-package/..._v2_R2.")
sec("Database changes",
    "None. No migration was added or applied in Stage 03.4; migrations 0005–0017 remain the current schema.")
sec("New dependencies",
    "None. The connector is still zero-dependency; the Android app keeps Vosk 0.3.47 and JUnit only for tests.")
sec("Release information",
    table([["Field", "Value"],
           ["versionName", "1.3.4"],
           ["versionCode", "8"],
           ["package", "com.sinistero.sevt.voicecompanion"],
           ["bytes", "38,709,506"],
           ["SHA-256", "a0b7ba798242c4bb5b7cb0a27ca4a74c5f69869793bbf9b99490c8c683da6b73"],
           ["certificate SHA-256", "3d853599bd8567a5b2ead6af042ed0de223f001f58dc8c026274ee3f4b2988e1 (unchanged)"],
           ["update path", "in-place from v1.3.3"]], [46 * mm, 130 * mm]))
sec("APK checksum",
    "SHA-256 a0b7ba798242c4bb5b7cb0a27ca4a74c5f69869793bbf9b99490c8c683da6b73 for "
    "SEVT_AI_Voice_Companion_1.3.4_release.apk. The signing certificate fingerprint is identical to v1.3.3, so the "
    "integrated updater can replace it in place.")
sec("Git commits",
    "Scoped commits cover authentication recovery, UMSS/CHS, PTM, TMDB/connector, dashboard/Android release, tests and "
    "documentation. stage03.3-complete is the baseline; stage03.4-complete is applied after the final verification run. "
    "No credential is committed.")
sec("Known limitations",
    "The Media PC connector has not been redeployed. No real TMDB request has been made from this environment. Physical "
    "Tesla, screen-locked voice, Bluetooth/Spotify coexistence and off-machine signing-key backup remain unverified. "
    "Live authorization with a second physical device was not exercised here.")
sec("Deployment blockers",
    "Only owner-side actions: install R2 on the Media PC, add the private TMDB key, restart the service, then install "
    "the v1.3.4 APK and re-run the authorization scenario.")
sec("Recovery instructions",
    "Website: redeploy the previous commit and restore main.js?v=70 if a rollback is required. Android: install the "
    "previous v1.3.3 APK (same certificate) — data is preserved. Connector: restore the backed-up Connector folder and "
    "restart the service.")
sec("Device-specific owner instructions",
    table([["Device", "Action"],
           ["Main PC", "Install/extract R2 source if desired; verify the website build and this report."],
           ["Media PC", "Extract PLEXLA_Media_Server_Connector_v2_R2.zip, run Management\\Set-TrailerKeys.ps1 (or add tmdbApiKey to C:\\ProgramData\\PLEXLA\\config.json), then Management\\Restart.ps1 and Status.ps1. Expect trailerSources.tmdb = true."],
           ["Samsung phone", "Install v1.3.4 over v1.3.3. Open the app, confirm ● Signed In, generate a code on Tesla, authorize, then confirm the device appears."],
           ["Tesla", "While parked: register the vehicle, authorize the controller, select the Tesla target, test a command, then hold a Plexla poster 3 s and 5 s to confirm the new trailer behaviour."]],
          [30 * mm, 146 * mm]))
sec("Consolidated physical acceptance checklist",
    table([["Area", "Check", "Owner"],
           ["Auth", "Sign in, session persists, indicator accurate, no JWT error during authorize", "Phone + Tesla"],
           ["ITDM", "Authorized device appears; only the selected target executes", "Phone + Tesla"],
           ["Voice", "Wake, PTT, continuous, duplicate suppression, acknowledgement", "Phone + Tesla"],
           ["PSS/CHS", "Tap sequence 5,5,10,15,20; hold 2 s then 10 s every 500 ms; release stops", "Main PC + Tesla"],
           ["PTM", "3 s open, leave 3–5 s keeps, 5 s closes, X works, unavailable persists", "Main PC + Tesla"],
           ["DMCP", "Maximize, unmute, restore, loop", "Main PC + Tesla"],
           ["TMDB", "trailerSources.tmdb true; real movie and TV trailer plays", "Media PC"],
           ["USS", "Segmented, popup and searchable controls on Tesla", "Tesla"],
           ["Gadgets", "Speedometer and independent gadgets fit and resize", "Tesla"],
           ["Updater", "v1.3.3 → v1.3.4 in place with data intact", "Phone"]],
          [24 * mm, 118 * mm, 34 * mm]))
sec("Final verdict",
    "Stage 03.4 is <b>implemented and automatically verified</b>: the JWT root cause is fixed and wired through every "
    "authenticated Android operation, the release APK compiles and is signed with the unchanged certificate, UMSS and "
    "CHS match the approved timing, PTM matches the new 3/5-second contract, and TMDB configuration is private and "
    "classified. Stage 03.4 is <b>not physically accepted</b> until the owner deploys connector R2 with the TMDB key, "
    "installs v1.3.4 and completes the consolidated checklist on the Media PC, phone and parked Tesla. Stage 04 remains "
    "deferred pending explicit approval.")

# ---------------------------------------------------------------- figures
group("Figures — Simulated Tesla Viewports")
story.append(P("All images below are captured at the named emulated viewport, not on a physical Tesla. Fixture media is "
               "used for the trailer surface; the UI, PTM lifecycle and controls are the shipping build.", Small))
for w, h in [(1920, 1140), (1180, 980), (1920, 1079), (1180, 919)]:
    story.append(P("Compact trailer with the always-visible Close — %d×%d" % (w, h), H3))
    story.append(shot("ptm-compact-trailer-close-%dx%d.png" % (w, h),
                      "Persistent compact trailer and 42 px Close control at %d×%d." % (w, h)))
for w, h in [(1920, 1140), (1180, 919)]:
    story.append(P("Fullscreen seek controls — %d×%d" % (w, h), H3))
    story.append(shot("ptm-fullscreen-seek-%dx%d.png" % (w, h),
                      "DMCP fullscreen with UMSS rewind/forward, timeline and restore at %d×%d." % (w, h)))
story.append(P("Unavailable trailer — persistent", H3))
story.append(shot("ptm-unavailable-persistent-1920x1140.png",
                  "Unavailable window remains visible, states the real cause and keeps the Close control."))

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=14 * mm, bottomMargin=16 * mm,
                      title="SEVT Stage 03.4 Completion Report", author="Sinistero Electric Vehicle Tools")
frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")
doc.addPageTemplates([PageTemplate(id="p", frames=[frame])])
doc.build(story, canvasmaker=NC)
print("written", OUT)
