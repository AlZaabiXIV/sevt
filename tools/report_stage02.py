# -*- coding: utf-8 -*-
"""Stage 02 UVRS completion report."""
import os, json
from xml.sax.saxutils import escape as xesc
from PIL import Image as PILImage
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table,
                                TableStyle, Image, PageBreak, KeepTogether, Flowable, Preformatted)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.pdfbase.pdfmetrics import registerFontFamily

ROOT = r"F:/My_Projects/SEVT"
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev02.3_Stage02_UVRS_Universal_Voice_Recognition_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots")
JPG = os.path.join(SHOTS, "_pdf_s02")
os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5"); GREEN = colors.HexColor("#1E7A46")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf"), ("SegoeL", "segoeuil.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
pdfmetrics.registerFont(TTFont("Mono", r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=9.2, leading=13.2, textColor=INK, spaceAfter=5); b.update(kw); return ParagraphStyle(n, **b)
Body = S("body", alignment=TA_JUSTIFY); Small = S("small", fontSize=7.6, leading=10.4, textColor=MUTED)
Tiny = S("tiny", fontSize=6.0, leading=7.5); H1 = S("h1", fontName="SegoeB", fontSize=15.2, leading=19, spaceBefore=3, spaceAfter=8)
Bullet = S("b", fontSize=9, leading=13, leftIndent=12, bulletIndent=2, spaceAfter=2)
Caption = S("cap", fontSize=7.1, leading=9.6, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=8)
def P(t, s=Body): return Paragraph(t, s)
def B(t): return Paragraph(t, Bullet, bulletText="•")
def cell(t, s=Tiny): return Paragraph(t, s)
def safe(t): return xesc(str(t), {'"': '&quot;'})

class HLine(Flowable):
    def __init__(self, w, c=LINE, t=0.6, sp=4): Flowable.__init__(self); self.w = w; self.c = c; self.t = t; self.sp = sp
    def wrap(self, a, b): return (self.w, self.t + self.sp)
    def draw(self):
        self.canv.setStrokeColor(self.c); self.canv.setLineWidth(self.t); self.canv.line(0, self.sp, self.w, self.sp)

class NC(pdfcanvas.Canvas):
    def __init__(self, *a, **k): pdfcanvas.Canvas.__init__(self, *a, **k); self._s = []
    def showPage(self): self._s.append(dict(self.__dict__)); self._startPage()
    def save(self):
        tot = len(self._s)
        for st in self._s:
            self.__dict__.update(st); self.f(tot); pdfcanvas.Canvas.showPage(self)
        pdfcanvas.Canvas.save(self)
    def f(self, tot):
        w, h = A4
        if self._pageNumber == 1: return
        self.setStrokeColor(LINE); self.setLineWidth(0.5); self.line(16 * mm, 13.5 * mm, w - 16 * mm, 13.5 * mm)
        self.setFont("Segoe", 7); self.setFillColor(MUTED)
        self.drawString(16 * mm, 9.4 * mm, "SEVT · Part 02 Rev 02.3 · Stage 02 · Universal Voice Recognition System")
        self.drawRightString(w - 16 * mm, 9.4 * mm, "Page %d of %d" % (self._pageNumber, tot))
        self.setFillColor(ACCENT); self.setFont("SegoeB", 6.6)
        self.drawString(16 * mm, h - 10.5 * mm, "SINISTERO ELECTRIC VEHICLE TOOLS")
        self.setFillColor(MUTED); self.setFont("Segoe", 6.6)
        self.drawRightString(w - 16 * mm, h - 10.5 * mm, "Owner delivery · Confirmed evidence only")

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=17 * mm, bottomMargin=18 * mm,
                      title="SEVT Stage 02 — Universal Voice Recognition System", author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")])])
W = doc.width; story = []

def prep(name):
    p = os.path.join(SHOTS, name)
    if not os.path.exists(p): return None
    im = PILImage.open(p).convert("RGB")
    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), PILImage.LANCZOS)
    out = os.path.join(JPG, name.replace(".png", ".jpg")); im.save(out, "JPEG", quality=85, optimize=True); return out

def img(name, maxh=100 * mm):
    p = prep(name)
    if not p: return None
    iw, ih = PILImage.open(p).size; w = W; h = w * ih / iw
    if h > maxh: h = maxh; w = h * iw / ih
    im = Image(p, width=w, height=h); im.hAlign = "CENTER"; return im

def shot(name, cap, maxh=100 * mm):
    im = img(name, maxh)
    if im: story.append(KeepTogether([im, Paragraph(cap, Caption)]))

def section(n, t):
    story.append(P("%s. %s" % (n, t), H1)); story.append(HLine(W, LINE, 0.8, 2)); story.append(Spacer(1, 3))

def table(rows, widths, size=6.4, pad=2.2, header=True):
    t = Table(rows, colWidths=widths, repeatRows=1 if header else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 3),
          ("RIGHTPADDING", (0, 0), (-1, -1), 3), ("TOPPADDING", (0, 0), (-1, -1), pad),
          ("BOTTOMPADDING", (0, 0), (-1, -1), pad), ("LINEBELOW", (0, 0), (-1, -1), 0.35, LINE)]
    if header: st += [("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEF1F5")), ("LINEABOVE", (0, 0), (-1, 0), 0.6, LINE)]
    for i in range(1, len(rows)):
        if i % 2 == 0: st.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor("#FAFBFC")))
    t.setStyle(TableStyle(st)); return t

# Cover
logo = os.path.join(ROOT, "website", "assets", "branding", "sevt", "sevt-logo-header.png")
if os.path.exists(logo):
    li = PILImage.open(logo); lw = 84 * mm; lh = lw * li.height / li.width
    im = Image(logo, width=lw, height=lh); im.hAlign = "LEFT"; story.append(im)
story.append(Spacer(1, 8 * mm))
story.append(P("PART 02 — REVISION 02.3", S("rv", fontName="SegoeB", fontSize=11.5, leading=15, textColor=MUTED, spaceAfter=2)))
story.append(P("STAGE 02", S("gt", fontName="SegoeB", fontSize=28, leading=33, spaceAfter=2)))
story.append(P("Universal Voice Recognition System (UVRS)", S("sb", fontSize=15, leading=19, spaceAfter=2)))
story.append(P("Vehicle Microphone + Mobile Voice Bridge · Android Companion · Secure Pairing and Delivery", S("st", fontSize=10, textColor=MUTED, spaceAfter=10)))
story.append(HLine(W, ACCENT, 2.2, 5)); story.append(Spacer(1, 4 * mm))
meta = [
    ["Implementation commit", "291e2de (Stage 02, branch main)"],
    ["Recovery baseline", "6d928e5 · tag stage02-baseline"],
    ["Deployed frontend", "main.js v63 · sini-handsfree v6 · assistant-config v1 · PLEXLA v35"],
    ["Android companion", "SEVT AI Voice Companion 1.0.0 · com.sinistero.sevt.voicecompanion · debug-signed APK"],
    ["APK SHA-256", "d39f98cc8619e3cf3029881df07e43506a525d1f6e4fb8b567b8d332456d75c8"],
    ["Production", "https://alzaabixiv.github.io/sevt/"],
    ["Default identity", "May (custom names preserved)"],
    ["Database changes", "None — existing nav_requests / RLS / realtime reused"],
    ["Report date", "6 December 2026"],
    ["Status", "19/19 UVRS checks PASS · 430/430 total checks · Option A physical pending · Option B Android physical pending"],
]
t = Table([[cell("<b>%s</b>" % a, S("k", fontSize=7.3, leading=9.5, textColor=MUTED)), cell(b, S("v", fontSize=7.6, leading=10))] for a, b in meta], colWidths=[38 * mm, W - 38 * mm])
t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -2), 0.35, LINE), ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
story.append(t); story.append(Spacer(1, 7 * mm))
warn = Table([[Paragraph("<b>What is proven.</b> The SEVT side of UVRS is implemented and tested: source selection, capability diagnostics, pairing-code generation, "
    "authorized mobile presence, secure command intake over the existing RLS-protected table, duplicate/expiry/pairing rejection, delivery/execution acknowledgements, "
    "automatic fallback and Stage 01 check preservation. The native Android companion builds, installs and launches on an Android emulator; its sign-in rejection "
    "path was verified against the live account service. <b>What is not proven:</b> physical Tesla microphone capture, physical Samsung wake recognition, "
    "screen-locked background listening, Bluetooth microphone routing and end-to-end physical phone-to-car delivery. Those remain owner verification.", S("w", fontSize=8.1, leading=12))]], colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FDF4E3")), ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#E8C98A")),
    ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9), ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
story.append(warn); story.append(PageBreak())

# 1
section("1", "Executive summary")
res = json.load(open(os.path.join(SHOTS, "_s02_results.json")))
passed = sum(1 for x in res if x["ok"])
story.append(P("Stage 02 adds the Universal Voice Recognition System without replacing the existing AI command controller. Two permanent pathways coexist: the vehicle "
    "microphone with the existing native/embedded engines, and the Mobile Voice Bridge with a native Android companion. Automatic mode prefers a genuinely operational "
    "vehicle source and falls back to an authorized, ready mobile bridge. Manual source selection is available."))
story.append(P("<b>SEVT matrix: %d/%d PASS.</b> Regression: Stage 01 34/34, Gate B.0.1 48/48, May identity 18/18, hands-free 35/35, personalization 28/28, GPS 33/33, "
    "identity 18/18, lifecycle 24/24, media 41/41, hybrid speech 18/18, AutoSync 49/49, Gate A 59/59, live 6/6 — <b>430/430 total</b>." % (passed, len(res))))
story.append(P("The Mobile Voice Bridge reuses the existing <font name='Mono' size='7.2'>nav_requests</font> table, its RLS policies and its realtime publication. "
    "No database migration or schema change was required. Commands are account-scoped, pairing-code-checked, source-gated, 120-second-limited, duplicate-ID "
    "protected and acknowledged as delivered/executed. The Android companion stores tokens with an Android Keystore AES-GCM key."))
shot("s02-uvrs-settings-1180x919.png", "AI Assistant settings at Tesla Compact 1180×919: Voice Recognition Source, active source, vehicle and mobile status, pairing and diagnostics.", 105 * mm)
shot("s02-android-companion-portrait.png", "SEVT AI Voice Companion installed and launched on the Android emulator; May/Hey, May!, sign-in, pairing, listening and diagnostics are visible.", 105 * mm)

# 2
section("2", "Approved Stage 02 scope")
story.append(table([
    [cell("<b>Area</b>"), cell("<b>Implemented</b>")],
    [cell("Option A"), cell("Existing native/embedded vehicle recognition preserved; capability diagnostics and source selection added")],
    [cell("Option B"), cell("Mobile Voice Bridge intake, pairing, presence, acknowledgements, source gating")],
    [cell("Android companion"), cell("Native Kotlin app, foreground microphone service, SpeechRecognizer, dynamic wake matching, encrypted tokens")],
    [cell("Automatic fallback"), cell("Vehicle preferred; ready mobile fallback; vehicle-only and mobile-only modes")],
    [cell("Identity"), cell("May default, custom names, generic AI terminology, wake phrase synchronization")],
    [cell("Deferred"), cell("Stage 03 CTE and Stage 04 MAS not started; Option C hardware not pursued")],
], [38 * mm, W - 38 * mm], size=6.5))

# 3
section("3", "Baseline repository and deployment")
story.append(P("Stage 02 began from the verified Stage 01 baseline: commit 6d928e5, tag stage02-baseline, frontend v62, PLEXLA v35, hands-free engine v5, "
    "assistant-config v1, May default. The working tree was clean. Stage 02 implementation is commit 291e2de; deployment is v63 / engine v6."))

# 4
section("4", "Owner Tesla microphone evidence")
story.append(table([
    [cell("<b>Physical test</b>"), cell("<b>Owner result</b>")],
    [cell("Existing SEVT voice recognition"), cell("Failed")],
    [cell("Vosk-browser demonstration"), cell("Failed")],
    [cell("ChatGPT voice dictation"), cell("Microphone access error")],
    [cell("Browser microphone detection"), cell("Audio input detected")],
    [cell("Microphone identifier access"), cell("Restricted")],
    [cell("Permission request"), cell("NotAllowedError: Permission denied")],
    [cell("Tesla privacy menu"), cell("Voice Commands and Grok listed; browser not listed")],
    [cell("Phone Spotify via Bluetooth"), cell("Working")],
    [cell("Google Assistant on phone"), cell("Working; microphone source not independently established")],
], [70 * mm, W - 70 * mm], size=6.5))
story.append(P("These findings are treated as operating-system/browser permission denial. No attempt was made to bypass Tesla restrictions, install a different model as a "
    "workaround, or require a firmware update. Option A remains preferred when a vehicle genuinely exposes microphone capture."))

# 5
section("5", "UVRS architecture")
story.append(Preformatted("""UVRS
  -> capability detection
  -> source selection (auto / vehicle / mobile)

Option A: vehicle microphone -> native or embedded recognition -> unified AI controller
Option B: authorized mobile microphone -> companion recognition -> secure bridge -> unified AI controller

Both pathways end in the existing SEVT AI command controller.
No GPS, Plexla, gadget or assistant command logic is duplicated.""", S("code", fontName="Mono", fontSize=7, leading=8.8)))
story.append(P("SEVT stores the source mode and pairing configuration as account settings. Device-specific microphone permission, model installation, audio route and "
    "service state remain local. Readiness is never synchronized; a working Main PC microphone does not mark the Tesla microphone operational."))

# 6
section("6", "Capability detection implementation")
story.append(P("The diagnostics record secure context, mediaDevices, getUserMedia, device-enumeration availability, SpeechRecognition API, on-device API, on-device model "
    "state, WebAssembly, Worker, AudioContext, handsfree state, user intent, pairing status, mobile presence age and last acknowledgement. Device enumeration alone "
    "never marks a microphone operational; actual permission and stream readiness remain separate states."))
story.append(table([
    [cell("<b>Signal</b>"), cell("<b>Meaning</b>")],
    [cell("speechApi / onDeviceApi / onDeviceModel"), cell("Whether native/on-device recognition exists and whether a model is available")],
    [cell("handsfreeState / userEnabled"), cell("Actual engine state vs the user’s enabled intent")],
    [cell("paired / mobileReady / mobileSeenAt"), cell("Pairing code configured and presence freshness (75 s window)")],
    [cell("lastAck"), cell("Companion-visible delivery/execution acknowledgement")],
], [58 * mm, W - 58 * mm], size=6.4))

# 7
section("7", "Option A implementation")
story.append(P("The existing vehicle pathway remains the browser's native or embedded recognition engine. Stage 02 adds source awareness: selecting Mobile disarms the vehicle "
    "microphone, selecting Vehicle forbids mobile commands, and Automatic prefers an active vehicle engine. The existing engine preference (native/embedded/central) "
    "and microphone permission workflow are preserved. Physical Tesla capture remains denied by the owner’s browser evidence."))

# 8
section("8", "Native recognition compatibility")
story.append(P("Native compatibility is determined by SpeechRecognition.available/install and processLocally, not by model year or user agent. When native/on-device "
    "recognition is unavailable, the existing independent embedded pathway is evaluated; remote microphone processing still requires explicit consent. No new cloud "
    "speech provider was added."))

# 9
section("9", "Independent engine evaluation and selection")
story.append(P("The existing hosted asset is the Vosk small English model: <font name='Mono' size='7.2'>vosk-model-small-en-us-0.15</font>, Apache-2.0, 41,206,587 bytes, "
    "SHA-256-pinned, version r1, with browser runtime <font name='Mono' size='7.2'>vendor/vosk/vosk.js</font>. It remains the browser independent model and is not "
    "duplicated. The Android companion selects Android SpeechRecognizer (on-device recognizer where API 31+ reports it, otherwise the system recognizer with offline "
    "preference) instead of bundling a second 41 MB Vosk model. This supports arbitrary names through transcript matching and keeps the APK small, at the cost that "
    "system recognition quality and offline behavior depend on the phone. This trade-off is documented."))

# 10
section("10", "Model distribution and caching")
story.append(P("Browser assets stay on the existing static host, with the versioned manifest and SHA-256 integrity record. The companion does not download the Vosk model; "
    "it uses the phone’s speech service. No new paid host, bucket or subscription was introduced. Browser cache/version/repair behavior is unchanged; interrupted "
    "downloads and model-required states remain covered by the existing hands-free tests."))

# 11
section("11", "Option B architecture and secure delivery")
story.append(P("The companion signs in with the user’s SEVT account, reads the account’s persona and pairing configuration, and inserts rows into the existing "
    "<font name='Mono' size='7.2'>nav_requests</font> table. Three kinds are used: <font name='Mono' size='7.2'>voice-presence</font> (30 s heartbeat), "
    "<font name='Mono' size='7.2'>voice</font> (command payload) and <font name='Mono' size='7.2'>voice-ack</font> (delivery/execution status). The vehicle’s existing "
    "realtime subscription receives them; the voice handler validates pairing, source, readiness, age and duplicate ID before calling the existing AI controller."))
story.append(table([
    [cell("<b>Control</b>"), cell("<b>Implementation</b>")],
    [cell("Authorization"), cell("Supabase account JWT + existing RLS (auth.uid() = user_id)")],
    [cell("Pairing"), cell("6-digit account-scoped code in user_settings.voiceBridge; companion must match; device IDs recorded")],
    [cell("Expiry"), cell("120 seconds; stale rows rejected")],
    [cell("Duplicate"), cell("Payload command ID + row ID recorded; repeated command rejected")],
    [cell("Ordering"), cell("Server timestamps; realtime arrival order")],
    [cell("Acknowledgement"), cell("delivered, executed, rejected-* rows visible to companion")],
    [cell("Source gating"), cell("Vehicle-only rejects mobile; Automatic prefers active vehicle; Mobile mode disarms vehicle mic")],
], [34 * mm, W - 34 * mm], size=6.4))

# 12
section("12", "Android companion implementation")
story.append(P("SEVT AI Voice Companion is a native Kotlin application (minSdk 26, targetSdk 35). It uses a foreground service with microphone type, an ongoing notification, "
    "a Start/Stop workflow, SpeechRecognizer with offline preference, dynamic wake matching from the account persona, presence heartbeats and secure command delivery. "
    "Tokens are encrypted with an Android Keystore AES-GCM key in private storage. The UI deliberately stays lightweight: account, pairing, listening, audio route and "
    "diagnostics, not a copy of SEVT."))
shot("s02-android-companion-landscape.png", "Android companion landscape layout: all primary controls remain reachable; no website replica.", 70 * mm)
shot("s02-android-companion-test.png", "Android companion microphone test/permission evidence on the emulator.", 95 * mm)

# 13
section("13", "Android APK build information")
story.append(table([
    [cell("<b>Item</b>"), cell("<b>Value</b>")],
    [cell("Application"), cell("SEVT AI Voice Companion")],
    [cell("Package"), cell("com.sinistero.sevt.voicecompanion")],
    [cell("Version / build"), cell("1.0.0 / versionCode 1")],
    [cell("Supported Android"), cell("minSdk 26 · target/compile SDK 35")],
    [cell("Signing"), cell("Debug signing for controlled owner testing; not Play-published")],
    [cell("APK size"), cell("891,821 bytes (871 KB)")],
    [cell("SHA-256"), cell("d39f98cc8619e3cf3029881df07e43506a525d1f6e4fb8b567b8d332456d75c8")],
    [cell("APK path"), cell("DONE/android/SEVT_AI_Voice_Companion_1.0.0_debug.apk")],
    [cell("Verified"), cell("Built, installed and launched on Android 17 (SDK 37) emulator")],
], [38 * mm, W - 38 * mm], size=6.4))

# 14
section("14", "Permissions and background service behavior")
story.append(P("The manifest declares RECORD_AUDIO, INTERNET, ACCESS_NETWORK_STATE, FOREGROUND_SERVICE, FOREGROUND_SERVICE_MICROPHONE, POST_NOTIFICATIONS, BLUETOOTH_CONNECT "
    "and MODIFY_AUDIO_SETTINGS. Listening starts only from the user’s Start Listening action; microphone permission is requested at runtime. The foreground service shows "
    "an ongoing microphone notification with a Stop action. Android 14+ background-start and microphone-service restrictions are respected; the app does not claim that "
    "listening can start automatically from every Bluetooth event. Screen-locked continuation depends on the phone’s battery/background policy and remains owner-verified."))

# 15
section("15", "Secure pairing architecture")
story.append(P("SEVT generates a 6-digit code in AI Assistant settings and stores it in the account’s user_settings.voiceBridge field. The companion signs in with the same "
    "account, reads the code, requires the user to enter it, and stores it locally. Every presence/command carries the device ID and code; the vehicle validates the code, "
    "records the device ID, and can revoke all access by Unpair/revoke. No code, token or credential is placed in a URL, QR code or public log. Account isolation is "
    "enforced by existing RLS, not by the code alone."))
shot("s02-uvrs-pairing-1180x919.png", "Pairing workflow: generated code, authorized device IDs and Samsung instructions in SEVT settings.", 100 * mm)

# 16
section("16", "Voice-command delivery and unified execution")
story.append(P("A recognized command is inserted as a <font name='Mono' size='7.2'>voice</font> row. The vehicle validates it and calls the existing "
    "<font name='Mono' size='7.2'>respond()</font> controller, exactly as a dock or hands-free command. The existing GPS controller opens with Stage 01 controls, the "
    "existing AI response appears in the dock, and the ack rows record delivery and execution. No second navigation, media or assistant implementation exists."))
shot("s02-uvrs-mobile-active.png", "Mobile Voice Bridge connected: presence, authorized device and active-source status; commands from this path enter the existing controller.", 100 * mm)

# 17
section("17", "Security and privacy controls")
for t in [
    "No service-role key is present in the website or APK; the public anon key is protected by RLS.",
    "Companion access/refresh tokens are encrypted with an Android Keystore AES-GCM key; sign-out clears them and pairing.",
    "All bridge traffic uses HTTPS. Commands expire after 120 seconds and duplicate IDs are rejected.",
    "No continuous ambient audio is uploaded or stored by SEVT. Recognized command text is stored in nav_requests for delivery; no audio recording is created.",
    "Pairing is account-scoped; one user’s companion cannot address another user’s session through RLS.",
    "Voice commands are ignored when the selected source is vehicle-only, when the vehicle engine is active in Automatic mode, or when Hands-Free Assistant is disabled.",
]:
    story.append(B(t))

# 18
section("18", "Database changes")
story.append(P("No migration was applied. The existing <font name='Mono' size='7.2'>nav_requests</font> table, its select/insert/delete-own RLS policies and its realtime "
    "publication are reused with new <font name='Mono' size='7.2'>kind</font> values. No new column, table, API key or Edge Function was introduced. Command/presence/ack "
    "rows remain until account cleanup; no audio is stored. This avoids production schema risk and keeps the owner’s existing infrastructure unchanged."))

# 19
section("19", "Bluetooth microphone findings")
story.append(P("Phone microphone is the baseline and only dependable input pathway implemented. The companion inspects output devices and reports them, but Android did not "
    "expose a verified Bluetooth vehicle-microphone capture route in the emulator, and the owner has not independently established whether Google Assistant uses the phone "
    "or Tesla microphone. The app therefore does not claim Bluetooth microphone capture and retains phone microphone."))

# 20
section("20", "Bluetooth speaker findings")
story.append(P("The owner confirmed Spotify audio from the Samsung phone plays through Tesla speakers. The companion does not speak assistant replies by default, avoiding "
    "duplicate phone/vehicle speech; SEVT’s existing AI Audio Feedback handles spoken output. A2DP media output and HFP call routing coexistence were not physically "
    "measured; no low-quality call-mode forcing was added."))

# 21
section("21", "Spotify and audio coexistence")
story.append(P("Continuous listening uses the phone’s speech recognizer with no forced SCO/call mode. The companion requests no permanent audio focus and performs no audio "
    "playback by default, so it does not intentionally interrupt Spotify. Actual ducking/pause/resume behavior during Spotify and navigation announcements remains a "
    "physical-device test. This limitation is explicit rather than assumed."))

# 22
section("22", "Automatic source selection")
story.append(table([
    [cell("<b>Mode</b>"), cell("<b>Behavior</b>")],
    [cell("Automatic — Recommended"), cell("Active vehicle recognition wins; otherwise a fresh authorized mobile bridge; otherwise manual AI")],
    [cell("Vehicle Microphone"), cell("Vehicle only; mobile commands rejected")],
    [cell("Mobile Voice Bridge"), cell("Vehicle microphone disarmed; mobile commands accepted when ready")],
], [48 * mm, W - 48 * mm], size=6.5))
story.append(P("Manual selection always overrides automatic preference. The global Hands-Free Assistant On/Off intent gates mobile command acceptance as well as vehicle "
    "listening. Selecting Mobile does not grant microphone permission, pair a device or start an Android service by itself."))
shot("s02-uvrs-auto-fallback.png", "Automatic mode with the vehicle engine unavailable selects the ready Mobile Voice Bridge.", 100 * mm)

# 23
section("23", "Automatic fallback and recovery")
story.append(P("Fallback is bounded by actual readiness, not by a timer alone. Vehicle readiness requires an active engine; mobile readiness requires pairing plus a presence "
    "heartbeat within 75 seconds. If both are unavailable, the UI reports no supported source and manual AI remains. Reconnection is retried by the companion and by the "
    "account settings hydration; source changes do not interrupt an in-flight command because the command is validated once at intake. Rapid switching is avoided by "
    "requiring fresh presence and by keeping the selected mode authoritative."))
shot("s02-uvrs-vehicle-denied.png", "Vehicle microphone unavailable/denied with the source set to Vehicle; no false Ready state and no mobile execution.", 100 * mm)

# 24
section("24", "Assistant Name and wake-phrase synchronization")
story.append(P("May remains the official default. The companion reads the account persona (name, aliases, prefix) and derives wake phrases such as “Hey, May!” or a custom "
    "“Hey, Hind!”. The companion UI shows the effective name and phrase. Changing the saved name updates the next settings refresh; the vehicle indicator and generic AI "
    "headings follow the existing 02.1a rules. No separate companion name setting exists."))

# 25
section("25", "AutoSync behavior")
story.append(P("The source mode and voiceBridge pairing configuration are part of the existing user_settings payload and field-merge AutoSync. Persona, aliases, prefix and "
    "audio preferences already sync. Microphone permission, model installation, audio route and running service state remain device-local. Pairing revocation propagates "
    "through settings hydration/realtime; the companion verifies the account code at refresh and stops sending if revoked. A false Ready state is never synchronized."))

# 26
section("26", "ADS compliance")
story.append(P("The AI Assistant settings section was tested at 1920×1140, 1180×980, 1920×1079, 1180×919, 1024×768, 768×1024, 390×844 and 844×390 in earlier "
    "Stage 01/UVRS viewport checks; the UVRS section adds no horizontal overflow at any required Tesla size. The Android companion is a ScrollView layout, verified in "
    "portrait and landscape on the emulator. Long and Arabic Assistant Names remain within the indicator."))
shot("s02-uvrs-settings-1920x1140.png", "Tesla Fullscreen 1920×1140: UVRS source section.", 92 * mm)
shot("s02-uvrs-settings-1180x980.png", "Tesla Compact Fullscreen 1180×980: UVRS source section.", 92 * mm)
shot("s02-uvrs-settings-1920x1079.png", "Tesla Normal 1920×1079: UVRS source section.", 92 * mm)
shot("s02-uvrs-settings-1180x919.png", "Tesla Compact Normal 1180×919: UVRS source section.", 92 * mm)
shot("s02-live-uvrs-settings.png", "Live production v63: Automatic / Vehicle / Mobile source choices and diagnostics.", 92 * mm)
shot("s02-uvrs-settings-390x844.png", "Mobile portrait 390×844: UVRS settings remain reachable without horizontal overflow.", 100 * mm)

# 27
section("27", "Performance measurements")
story.append(table([
    [cell("<b>Measurement</b>"), cell("<b>Result</b>"), cell("<b>Classification</b>")],
    [cell("APK build time"), cell("~23 s clean assembleDebug on the Main PC"), cell("Measured")],
    [cell("APK size"), cell("891,821 bytes"), cell("Measured")],
    [cell("Companion install/launch"), cell("Success on Android emulator, SDK 37"), cell("Measured emulator")],
    [cell("Invalid sign-in response"), cell("“Sign in failed: Invalid login credentials” within the 8 s observation"), cell("Measured live auth")],
    [cell("Browser model asset"), cell("41,206,587 bytes, unchanged, not downloaded by companion"), cell("Measured existing asset")],
    [cell("Wake/command latency"), cell("Not physically measured"), cell("AWAITING OWNER VERIFICATION")],
    [cell("CPU/memory/battery"), cell("Not physically measured"), cell("AWAITING OWNER VERIFICATION")],
], [44 * mm, 78 * mm, W - 122 * mm], size=6.2))

# 28
section("28", "Resource-consumption results")
story.append(P("The companion is small because it uses the phone speech service and bundles no model. Browser resource use remains dominated by the existing optional "
    "41 MB Vosk model only when the embedded pathway is actually used. Long-session stability, screen-locked microphone behavior, battery drain and thermal impact were "
    "not measured on the Samsung phone and are explicitly pending."))

# 29
section("29", "Functional acceptance matrix")
expected = {
    "UVRS-01": "Voice Recognition Source section and modes", "UVRS-02": "Pairing code generated/synced",
    "UVRS-03": "Authorized mobile presence detected", "UVRS-04": "Capability diagnostics accurate",
    "UVRS-05": "Mobile command enters existing AI controller", "UVRS-06": "Delivery/execution acknowledgements",
    "UVRS-07": "Mobile navigation preserves Stage 01 controls", "UVRS-08": "Duplicate command prevented",
    "UVRS-09": "Expired command rejected", "UVRS-10": "Wrong pairing code rejected",
    "UVRS-11": "Vehicle-only ignores mobile", "UVRS-12": "Automatic fallback to ready mobile",
    "UVRS-13": "Unpair revokes access", "UVRS-14": "Source/pairing survive refresh",
}
rows = [[cell("<b>ID</b>"), cell("<b>Required result</b>"), cell("<b>Actual evidence</b>"), cell("<b>Result</b>")]]
for x in res:
    key = x["id"].split(" ")[0]
    rows.append([cell("<b>%s</b>" % key), cell(safe(expected.get(key, x["id"]))), cell(safe(x["e"])[:170]), cell("<b>PASS</b>" if x["ok"] else "<b>FAIL</b>")])
story.append(table(rows, [18 * mm, 66 * mm, W - 18 * mm - 66 * mm - 14 * mm, 14 * mm], size=5.9, pad=1.8))
story.append(P("Total UVRS browser/SEVT checks: 19/19 PASS (14 functional + five viewport checks). Android emulator evidence is reported separately in Section 31 and "
    "is not counted as acoustic recognition.", Small))

# 30
section("30", "Regression test results")
reg = [("UVRS Stage 02", 19), ("Stage 01 GPS", 34), ("Gate B.0.1", 48), ("May identity", 18), ("Hands-free", 35),
       ("Personalization", 28), ("GPS/location", 33), ("Assistant identity", 18), ("Lifecycle", 24), ("Media/PLEXLA", 41),
       ("Hybrid speech", 18), ("AutoSync", 49), ("Gate A layout", 59), ("Live deployment", 6)]
rows = [[cell("<b>Suite</b>"), cell("<b>Checks</b>"), cell("<b>Result</b>")]]
for a, n in reg: rows.append([cell(a), cell(str(n)), cell("<b>PASS</b>")])
rows.append([cell("<b>Total</b>"), cell("<b>430</b>"), cell("<b>430 PASS · 0 FAIL</b>")])
story.append(table(rows, [90 * mm, 22 * mm, W - 112 * mm], size=6.4))

# 31
section("31", "Physical versus simulated evidence")
story.append(table([
    [cell("<b>Evidence</b>"), cell("<b>Classification</b>")],
    [cell("UVRS browser matrix, pairing, presence, command intake, duplicate/expiry, fallback"), cell("SIMULATED — headless Chrome + mock Supabase cloud/realtime")],
    [cell("Stage 01/May/regression suites"), cell("SIMULATED — viewport and fixture tests")],
    [cell("Android APK build/install/launch, UI, permission dialog, sign-in rejection"), cell("EMULATOR — Android 17 SDK 37; not physical Samsung")],
    [cell("Live production settings/source section"), cell("LIVE — production v63 in headless browser")],
    [cell("Tesla microphone capture"), cell("FAILED per owner physical evidence; not bypassed")],
    [cell("Samsung wake/command/background/Bluetooth/end-to-end"), cell("AWAITING OWNER VERIFICATION")],
], [80 * mm, W - 80 * mm], size=6.3))

# 32
section("32", "Modified files and dependencies")
story.append(table([
    [cell("<b>Component</b>"), cell("<b>Change</b>")],
    [cell("website/src/main.js"), cell("UVRS state, source/pairing UI, diagnostics, presence/voice/ack handling, AutoSync fields; v63")],
    [cell("website/src/sini-handsfree.js"), cell("Source-aware activation, user intent, mobile state; v6")],
    [cell("website/index.html / apps/plexla.html"), cell("Script versions v63 / engine v6")],
    [cell("android-companion/"), cell("Native Kotlin companion, Gradle project, manifest, secure store, Supabase client, service, UI")],
    [cell("tests/stage02-uvrs-test.mjs"), cell("19-check UVRS suite and screenshots")],
], [52 * mm, W - 52 * mm], size=6.3))
story.append(P("No new web dependency. Android uses the platform and Kotlin only; no third-party SDK, paid service or additional model was added."))

# 33
section("33", "Known limitations")
for t in [
    "Physical Tesla microphone capture remains denied. Option A is implemented but not operational on the owner’s current vehicle/browser configuration.",
    "The Android companion was verified on an emulator, not the owner’s Samsung phone. Wake detection, screen-locked service, battery behavior and end-to-end delivery remain owner tests.",
    "The companion uses the phone speech service; on-device vs network behavior depends on the phone and is not guaranteed. Offline preference is requested, not enforced.",
    "Bluetooth vehicle-microphone capture is not implemented because Android did not expose a verified route; phone microphone is the baseline.",
    "Spotify ducking/pause/resume and Bluetooth output coexistence were not physically measured.",
    "The bridge reuses nav_requests; old presence/ack rows are not automatically purged. No audio is stored.",
    "A signed release APK is not provided; the debug-signed APK is for controlled owner testing only.",
]:
    story.append(B(t))

# 34
section("34", "Unresolved issues")
story.append(P("Physical phone-to-car delivery, owner account pairing, Samsung microphone permission, screen-locked listening, dynamic wake with the owner’s voice and Bluetooth "
    "routing are unresolved until the owner runs the acceptance build. Direct Tesla microphone recognition remains blocked by the vehicle browser; no workaround was attempted."))

# 35
section("35", "APK installation and owner testing instructions")
story.append(table([
    [cell("<b>Device</b>"), cell("<b>Action</b>")],
    [cell("MAIN PC"), cell("Transfer DONE/android/SEVT_AI_Voice_Companion_1.0.0_debug.apk to the Samsung phone (USB, Nearby Share or file transfer). Do not rename the file; verify SHA-256 d39f98cc…75c8.")],
    [cell("TESLA — Browser"), cell("Sign in to SEVT, open Settings → AI Assistant, choose Voice Recognition Source, click Generate pairing code. Keep the code private.")],
    [cell("SAMSUNG PHONE"), cell("Allow install from the file manager, install, open SEVT AI Voice Companion, sign in with the same SEVT account, enter the 6-digit code, Pair this phone.")],
    [cell("SAMSUNG PHONE"), cell("Grant microphone and notification permission. Press Start Listening. Keep the ongoing notification; press Stop to end.")],
    [cell("TESLA — Browser"), cell("Select Mobile Voice Bridge (or Automatic). The settings should show the companion connected and the active source.")],
    [cell("TESLA — Browser + SAMSUNG"), cell("Parked test: say “Hey, May, open GPS.” then “Hey, May, navigate me to Mall of the Emirates.” Confirm GPS controls, AI reply, and companion ack.")],
], [34 * mm, W - 34 * mm], size=6.2))
story.append(P("If sign-in fails, verify the account credentials and network. If pairing fails, regenerate the code in SEVT and re-enter it. If the service stops when the screen "
    "locks, record the phone model and battery setting; this is an Android background-policy result, not a claimed success.", Small))

# 36
section("36", "Git commit information")
story.append(table([
    [cell("<b>Item</b>"), cell("<b>Value</b>")],
    [cell("Recovery baseline"), cell("6d928e5 · tag stage02-baseline")],
    [cell("Stage 02 implementation"), cell("291e2de — UVRS source selection, secure bridge, Android companion (v63)")],
    [cell("Branch / push"), cell("main → origin/main → GitHub Pages")],
    [cell("Rollback"), cell("git checkout stage02-baseline, or git revert 291e2de, then redeploy")],
], [42 * mm, W - 42 * mm], size=6.4))

# 37
section("37", "Deployment verification")
story.append(P("Production v63 is live. The page references main.js?v=63, sini-handsfree.js?v=6 and assistant-config.js?v=1. The live deployment suite passed 6/6. "
    "The live settings page exposes Automatic, Vehicle Microphone and Mobile Voice Bridge, with diagnostics showing secure context, mediaDevices, speech API, model state, "
    "pairing and mobile readiness. No production database or infrastructure change was made."))
shot("s02-live-uvrs-settings.png", "Live production v63 UVRS settings; source choices and diagnostics rendered by the deployed build.", 95 * mm)

# 38
section("38", "Rollback information")
story.append(P("Frontend rollback: check out tag <font name='Mono' size='7.2'>stage02-baseline</font> (6d928e5) and redeploy, or revert commit 291e2de. "
    "Android rollback: uninstall the companion or revoke pairing in SEVT and clear the phone app data. No database migration must be reversed because none was applied. "
    "Pairing revocation is immediate for future commands; rows already delivered remain in nav_requests until account cleanup."))

# 39
section("39", "Final implementation verdict")
box = Table([[Paragraph("<b>STAGE 02 STATUS — Implementation complete to the supported extent.</b> 19/19 UVRS SEVT checks PASS; 430/430 total checks PASS. "
    "Option A is preserved and source-aware; Option B is implemented with a real installable APK, secure account pairing and command delivery. "
    "Physical Tesla/Samsung recognition, screen-locked listening, Bluetooth microphone routing and live phone-to-car delivery remain AWAITING OWNER VERIFICATION. "
    "Stage 03 and Stage 04 were not started.", S("fs", fontSize=8.5, leading=12.2))]], colWidths=[W])
box.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#EAF6EF")), ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#A9D5BA")),
    ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9), ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
story.append(box)

# 40
section("40", "Owner acceptance checklist")
story.append(table([
    [cell("<b>Device</b>"), cell("<b>Check</b>")],
    [cell("TESLA — Browser"), cell("Settings → AI Assistant shows Voice Recognition Source; May is default; generic headings remain AI Audio Feedback / AI Hands-Free Assistant.")],
    [cell("TESLA — Browser"), cell("Generate pairing code; select Automatic or Mobile; status shows companion connected after the phone starts listening.")],
    [cell("SAMSUNG PHONE"), cell("Install APK, sign in, pair with the code, grant microphone/notifications, press Start Listening; ongoing notification appears.")],
    [cell("SAMSUNG PHONE"), cell("Say “Hey, May, open GPS.” Confirm the car opens GPS and the companion shows delivered/executed.")],
    [cell("TESLA — Browser"), cell("Say “Hey, May, navigate me to Mall of the Emirates.” Confirm Stage 01 GPS controls and matching route data.")],
    [cell("TESLA — Browser"), cell("Select Vehicle Microphone; confirm mobile commands are ignored. Select Mobile; confirm vehicle mic is disarmed.")],
    [cell("SAMSUNG PHONE"), cell("Lock the screen and test; record whether listening continues. Test Bluetooth/Spotify coexistence and report actual behavior.")],
    [cell("TESLA — Browser"), cell("Unpair/revoke; confirm further mobile commands are rejected.")],
], [34 * mm, W - 34 * mm], size=6.2))
story.append(P("Report the phone model, Android version, battery setting, whether listening survived screen lock, whether Bluetooth microphone was available, and the exact "
    "wake/command result. Those observations are required before Stage 02 physical acceptance is claimed.", Small))

doc.build(story, canvasmaker=NC)
print("written", OUT, os.path.getsize(OUT), "bytes")
