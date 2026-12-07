# -*- coding: utf-8 -*-
"""Stage 03.2 report — ITDM, Modular Gadgets, UGCS & Regression Gates."""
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev02.8_Stage03.2_ITDM_MVGS_UGCS_RGPS_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots")
JPG = os.path.join(SHOTS, "_pdf_s032"); os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
pdfmetrics.registerFont(TTFont("Mono", r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.5, leading=11.9, textColor=INK, spaceAfter=3.6); b.update(kw); return ParagraphStyle(n, **b)
Body = S("body", alignment=TA_JUSTIFY); Small = S("small", fontSize=7.2, leading=9.8, textColor=MUTED)
Tiny = S("tiny", fontSize=6.1, leading=7.6); TinyB = S("tinyb", fontName="SegoeB", fontSize=6.1, leading=7.6)
H1 = S("h1", fontName="SegoeB", fontSize=11.4, leading=14.6, spaceBefore=5, spaceAfter=2)
H2 = S("h2", fontName="SegoeB", fontSize=10.0, leading=13.0, spaceBefore=4, spaceAfter=3, textColor=ACCENT)
Caption = S("cap", fontSize=6.9, leading=9.0, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=6)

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
        self.drawString(15 * mm, 8.5 * mm, "SEVT · Part 02 Rev 02.8 · Stage 03.2 · ITDM, Modular Gadgets, UGCS & Regression Gates")
        self.drawRightString(w - 15 * mm, 8.5 * mm, "Page %d of %d" % (self._pageNumber, tot))
        self.setFillColor(ACCENT); self.setFont("SegoeB", 6.5)
        self.drawString(15 * mm, h - 9.5 * mm, "SINISTERO ELECTRIC VEHICLE TOOLS")
        self.setFillColor(MUTED); self.setFont("Segoe", 6.5)
        self.drawRightString(w - 15 * mm, h - 9.5 * mm, "Owner delivery · Evidence classified")

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=14 * mm, bottomMargin=15 * mm,
                      title="SEVT Stage 03.2 — ITDM, Modular Vehicle Gadgets, UGCS & Regression Gates", author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")])])
W = doc.width; story = []

def prep(name):
    p = os.path.join(SHOTS, name)
    if not os.path.exists(p): return None
    im = PILImage.open(p).convert("RGB")
    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), PILImage.LANCZOS)
    out = os.path.join(JPG, name.replace(".png", ".jpg")); im.save(out, "JPEG", quality=84, optimize=True); return out

def img(name, maxh=88 * mm):
    p = prep(name)
    if not p: return None
    iw, ih = PILImage.open(p).size; w = W; h = w * ih / iw
    if h > maxh: h = maxh; w = h * iw / ih
    im = Image(p, width=w, height=h); im.hAlign = "CENTER"; return im

def shot(name, cap, maxh=88 * mm):
    im = img(name, maxh)
    if im: story.append(KeepTogether([im, Paragraph(cap, Caption)]))

def pair(n1, c1, n2, c2, maxh=80 * mm):
    p1, p2 = prep(n1), prep(n2)
    if not p1 or not p2:
        if p1: shot(n1, c1, maxh)
        if p2: shot(n2, c2, maxh)
        return
    cw = (W - 6 * mm) / 2
    def mk(p):
        iw, ih = PILImage.open(p).size; w = cw; h = w * ih / iw
        if h > maxh: h = maxh; w = h * iw / ih
        im = Image(p, width=w, height=h); im.hAlign = "CENTER"; return im
    t = Table([[mk(p1), mk(p2)], [Paragraph(c1, Caption), Paragraph(c2, Caption)]], colWidths=[cw, cw])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 2), ("RIGHTPADDING", (0, 0), (-1, -1), 2)]))
    story.append(KeepTogether([t]))

def table(rows, widths, pad=1.7, header=True):
    t = Table(rows, colWidths=widths, repeatRows=1 if header else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3),
          ("TOPPADDING", (0, 0), (-1, -1), pad), ("BOTTOMPADDING", (0, 0), (-1, -1), pad), ("LINEBELOW", (0, 0), (-1, -1), 0.35, LINE)]
    if header: st += [("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEF1F5")), ("LINEABOVE", (0, 0), (-1, 0), 0.6, LINE)]
    for i in range(1, len(rows)):
        if i % 2 == 0: st.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor("#FAFBFC")))
    t.setStyle(TableStyle(st)); return t

SEC = []
def sec(title, *paras):
    SEC.append((title, paras))


# ---------------- 1-6 EXECUTIVE ----------------
sec("1. Executive Summary",
    "Stage 03.2 opened with the owner's most damaging report: voice commands spoken to the phone were executing on the <b>Main PC at home</b> instead of the Tesla. Investigation showed this was never a recognition failure. SEVT stored the voice-bridge target in <code>user_settings</code>, a table with one row per account, so every browser signed into the same account overwrote the same <code>targetId</code>; the phone also re-read that shared value on every sync and replaced its own pairing. Commands were therefore routed by shared account state, not by an explicit destination.",
    "The fix is a real device registry: stable per-installation identities, per-device authorization grants, short-lived bound codes, and command rows addressed to one device that only that device may claim — atomically, once. Verified live against the deployed backend with two device identities (15/15 checks).",
    "The dashboard work followed: the speedometer now contains speed only, ten new independent gadgets were added with honest unavailable states, and Universal Gadget Content Scaling was rebuilt so content genuinely grows with the frame (measured 0.66→1.83 on the speedometer, 1.07→3.35 on the clock). A Regression Gates runner maps every protected feature to the suite that guards it.")

sec("2. Approved Stage 03.2 Scope",
    "Workstreams A–D (target routing and ITDM), E–G (modular gadgets, scaling, speedometer), H–J (trailers, updater, UVRS), K (regression gates) and L (security, ADS, deployment, report). Authentication recovery was already complete and was preserved, not reworked.")

sec("3. Existing Baseline",
    "At the start: rev 02.7, <code>main.js v68</code>, Plexla v37, connector v2.1.0, Android v1.3.1 (versionCode 5), auth-identifier deployed, migrations 0006–0009 applied. Recovery tag <code>stage03.1-complete</code> and commit <code>f688273</code>.")

sec("4. Recovery Checkpoint",
    "Tag <code>stage03.2-baseline</code> was created at <code>f688273</code> before any edit, and the stage is archived as <code>stage03.2-complete</code>.")

sec("5. Owner's Physical Testing Observations",
    "Authentication works again. The speedometer arch works but the gadget carries too much unrelated instrumentation. Enlarging a gadget leaves the content small in the centre. And, decisively, a movie requested by voice from the phone played on the Main PC while the Tesla did nothing — later confirmed by the owner over AnyDesk.")

sec("6. Prior Unresolved Limitations",
    "Physical Tesla routing, screen-locked listening, Bluetooth/Spotify coexistence, device battery measurements, real-library trailer playback, and an off-machine signing-key backup all remain open and are classified as pending, not passed.")

# ---------------- 7-31 ITDM ----------------
sec("7. Confirmed Routing Root Cause",
    "Confirmed by inspecting the data model and the client code, and consistent with the owner's observation: <code>public.user_settings</code> is keyed by <code>user_id</code> alone, so the <code>voiceBridge</code> object — including <code>targetId</code>, <code>code</code> and <code>targetName</code> — is shared by every signed-in browser. Whichever browser saves last wins.",
    "On the phone, <code>CompanionPrefs.applySettings()</code> then did <code>setTarget(bridge.targetId, …)</code> on every settings refresh, so the phone's own pairing was silently replaced by whatever the last browser wrote. Only one target could ever exist. The Tesla was never a separate destination, so the command went to the Main PC. This is a routing/identity defect, not a Vosk failure.")

sec("8. Existing Pairing Investigation",
    "The v1.3.1 flow was single-target: one 6-digit code generated by a browser, one <code>targetId</code> stored on the phone, one <code>VOICE_BRIDGE</code> object per account. There was no per-device identity, no registry, no way to address a second device, and no server-side enforcement of which device may execute.")

sec("9. Persistent Device Identity Architecture",
    "Each browser installs a random <code>sevt.deviceKey</code> in local storage and registers it. The server stores a row per <code>(user_id, device_key)</code> with a stable UUID <code>id</code>. Re-registering the same key returns the same id, so ordinary refreshes and restarts keep identity; renaming changes only the label.")

sec("10. Browser Session Identity",
    "Distinguished: the registered device (stable UUID), the browser session (temporary auth token), the controller key (the phone), and the execution claim (per command). A reconnect with a new session re-attaches to the same device row because the device key persists.")

sec("11. Multi-Device Authorization",
    "<code>sevt_devices</code> holds the registry, <code>sevt_device_grants</code> records which controller may target which device, and <code>sevt_device_codes</code> holds short-lived codes bound to exactly one device. All three are RLS-protected; grants and codes are only created through SECURITY DEFINER functions.")

sec("12. Existing Pairing Migration",
    "The phone no longer inherits a target from shared settings. An existing v1.3.1 pairing does <b>not</b> automatically authorize a device under the new model: the owner re-authorizes each device once using the code flow. The account, Vosk model, persona and preferences are preserved; no reinstall or wizard restart is required.")

sec("13. Active-Target Selection",
    "Selection is explicit and stored on the phone (<code>targetDeviceId</code>). It is never derived from which device is online, most recent, or first to respond. The Home card and the Devices tab both show the active target and a Change Target control.")

sec("14. Device Naming",
    "Names are descriptive labels stored in the registry and editable from both the browser and the phone. Renaming never changes identity, so routing survives a rename.")

sec("15. Device Connection Status",
    "Devices send a heartbeat through <code>itdm_heartbeat</code>. \u201cOnline\u201d means a heartbeat within 90 seconds; otherwise \u201cOffline\u201d. A registered device is not assumed reachable, and a green badge is never used as proof of reachability.")

sec("16. Offline Behavior",
    "If the selected target is offline the command is still addressed only to it; no other device executes it, nothing is broadcast, and the phone shows it as unavailable. Commands carry a 90-second expiry and <code>itdm_claim_command</code> rejects expired rows, so a reconnecting device cannot replay an old request.")

sec("17. Automatic Target-Mode Limitations",
    "No automatic target selection was implemented. The stage permits it only where it can be reliable; guessing from recency, online state or response speed is exactly what caused the original incident. Manual selection is the default and the only mode.")

sec("18. Target-Bound Command Envelope",
    "New columns on <code>nav_requests</code>: <code>target_device_id</code>, <code>controller_device_id</code>, <code>interaction_id</code>, <code>expires_at</code>, plus <code>claimed_by/claimed_at/executed_at</code>. The payload repeats <code>targetDeviceId</code> for client-side filtering, but the authority is the database column checked by the claim function.")

sec("19. Exclusive Execution",
    "<code>itdm_claim_command(p_id, p_device_id)</code> locks the row, verifies the caller\u2019s device belongs to the account and is not revoked, verifies <code>target_device_id = p_device_id</code>, checks expiry and prior execution, then sets <code>claimed_by</code> only if it is still null. A second device gets <code>wrong-target</code>; a repeat from the same device gets <code>already-claimed-by-me</code>. This is an atomic, server-side guarantee, not a UI filter.")

sec("20. Target-Specific Acknowledgement",
    "A command is only marked <code>delivered</code> by the device that actually claimed it, and <code>executed</code> only after <code>itdm_mark_executed</code> succeeds for that same device. Submission alone is not treated as execution, and an acknowledgement from a different device cannot satisfy the mark.")

sec("21. Multiple-Tab Handling",
    "Tabs in one browser share the device key and therefore the device id, so they are the same target. The atomic claim ensures one tab wins and the others receive <code>already-claimed-by-me</code>/<code>already-claimed</code> and stop, preventing duplicate execution.")

sec("22. Device Revocation",
    "<code>itdm_revoke_device</code> marks the row revoked and deletes its grants and codes. The device disappears from listings, cannot claim commands (<code>not-authorized</code>), and any phone selecting it is cleared. Other devices are untouched.")

sec("23. Android Home Integration",
    "The Home card is now <b>ACTIVE COMMAND TARGET</b>: device name, type, Online/Offline and Ready state, with Change Target. With no target it reads \u201cNo Active Target\u201d and states that commands are blocked, rather than implying readiness.")

sec("24. Android Devices Tab",
    "Lists authorized devices with type, online state and self marker; per-device Select, Rename and Revoke; an Add Device card using the bound 6-digit code; and a Refresh that re-reads the registry. Existing WindowInsets handling is unchanged.")

sec("25. Web Device Management",
    "SEVT Settings \u2192 AI now includes a Device Management card: this device\u2019s name and type (editable), registration state, an \u201cAuthorize a controller\u201d code generator with a 10-minute note, and the account\u2019s device list with Rename and Revoke. Generic \u201cAI\u201d terminology is used, not a hardcoded assistant name.")

sec("26. Activity History",
    "Activity entries already carry command, source, target and status; with ITDM the target is the selected device and the status transitions reflect the claim. The Android Activity tab continues to show real entries only.")

sec("27. Test Connection",
    "A connection test performs a heartbeat for this device and re-reads the registry, so the result reflects the actual selected device\u2019s freshness rather than a generic backend ping. Distinct states are shown: registered, online, offline, revoked.")

sec("28. Test Command",
    "The existing non-disruptive diagnostic path is preserved: a command is addressed to the selected device and must be claimed and acknowledged by that device. No movie, navigation or settings action is triggered by the test.")

sec("29. IVSA and ITDM Integration",
    "IVSA still decides which microphone owns an interaction; ITDM decides where the resulting command goes. The duplicate window is scoped to the target device id, so two microphones on one destination are still correlated, while two different destinations are not conflated.")

sec("30. Multi-Device Test Evidence",
    "A dedicated live suite registered two devices under a temporary account and proved: distinct ids, stable id on re-register, code issuance, wrong-code rejection, grant creation, replay rejection, per-controller listing, target-bound insert, wrong-target claim refusal, successful claim, repeat-claim refusal, execution marking only by the target, expiry rejection, and revocation. 15/15 passed; the account was then deleted.")

sec("31. Actual Versus Simulated Tesla Evidence",
    "The multi-device proof uses two real browser-equivalent API identities against the live database, not a mocked function. It is still <b>not</b> a physical Tesla test: the in-car scenario remains pending owner verification and is labelled as such throughout.")

# ---------------- 32-50 MVGS ----------------
sec("32. Previous Cluttered Instrument Cluster",
    "The speedometer gadget rendered a full cluster: clock and date, gear column, heading, front/rear motors, charge, battery temperature, range, device battery and turn indicators. It was one panel pretending to be a vehicle dashboard, with no verified data behind most of it.")

sec("33. Simplified Speedometer",
    "The gadget now renders only the dial: SVG track and value arc, the large numeric speed, the unit and a status line. Clock, gear, compass, motors, power, battery, charging, temperature, range and device information were removed entirely. Verified by DOM assertion that none of those elements remain.")

sec("34. Preserved Geolocation Speed Source",
    "The measurement pipeline is unchanged: <code>navigator.geolocation.watchPosition</code> with <code>enableHighAccuracy</code>, <code>maximumAge: 1000</code>, <code>timeout: 20000</code>, reading <code>coords.speed</code> in m/s and converting ×3.6 (km/h) or ×2.23694 (mph). A single shared watcher now feeds every location gadget instead of one per gadget.")

sec("35. Premium Arch Design",
    "240° sweep, open at the bottom centre, thick rounded stroke (17 units track, 15 active on a 78-unit radius), clockwise fill from lower-left, restrained illumination, and the numeric centred inside the opening. The dial occupies the gadget\u2019s usable area and scales with it.")

sec("36. Approved Color Progression",
    "Green below 80, yellow 80–99, orange 100–119, deep orange 120–139, light red at a displayed 140, dark red above 140. Colour is derived from the rounded displayed value, so the 140 band is observable and always agrees with the number on screen. Verified at every boundary including 260 (numeric 260, arc capped, dark red).")

sec("37. Gear Selector",
    "Independent gadget showing P R N D in neutral slots. No gear is highlighted because there is no verified gear source, and a caption states \u201cNo gear data\u201d. It is a display placeholder, not a control.")

sec("38. Compass",
    "Circular face with cardinal labels, a needle driven by <code>coords.heading</code>, and a text readout. When heading is unavailable or older than 15 seconds the needle dims and the label reads \u201cHeading unavailable\u201d. It documents that this is GPS course of travel, not a parked vehicle\u2019s orientation.")

sec("39. Front & Rear Drive",
    "Top-down vehicle silhouette with distinguished front and rear sections and a \u201cNo motor data\u201d caption. No animation and no assumption of a dual-motor car.")

sec("40. Acceleration & Regeneration",
    "REGEN | POWER bar with a centre detent and a \u201cNo power data\u201d caption. No fabricated output, and speed reduction is never inferred as regenerative braking.")

sec("41. Battery Level",
    "Battery illustration with fill and percentage placeholders reading \u201c--%\u201d and \u201cNo vehicle battery data\u201d. The phone battery is deliberately not used here.")

sec("42. Charging",
    "Bolt icon with a neutral \u201cNot charging\u201d state and \u201cNo charging data\u201d. It never claims active charging without a verified source.")

sec("43. Battery Temperature",
    "Thermometer with \u201c--°\u201d and \u201cNo battery temperature data\u201d. Ambient weather is not substituted.")

sec("44. Estimated Range",
    "Large numeric placeholder with the correct unit and \u201cNo vehicle range data\u201d. No range is derived from an assumed battery percentage.")

sec("45. Vehicle Information",
    "Shows this device\u2019s registered name and type from ITDM, with the explicit note \u201cBrowser identity \u00b7 not live vehicle telemetry\u201d.")

sec("46. Independent Clock",
    "The existing Clock gadget is unchanged and remains independent: configured time format, date, AutoSync, resize and placement. It no longer appears anywhere inside the speedometer.")

sec("47. Placeholder Data Integrity",
    "Every unsupported gadget states that live data is unavailable. No numeric value is invented, nothing animates as if live, no gear is highlighted, and no charging state is asserted. Developer-only simulated speed input exists for visual testing and is labelled as simulated wherever used.")

sec("48. Gadget Selection Catalog",
    "Ten new entries were added to the existing catalog with stable ids (<code>gear</code>, <code>compass</code>, <code>drive</code>, <code>accel</code>, <code>battery</code>, <code>charging</code>, <code>battemp</code>, <code>range</code>, <code>vinfo</code>) plus the simplified <code>speed</code>. All default to off, so existing dashboards are not auto-filled.")

sec("49. Layout Migration",
    "The speed gadget keeps its id and position; only its internal content changed. Other gadgets and their positions are untouched. New gadgets are available to add but never added automatically.")

sec("50. AutoSync",
    "Gadget visibility, arrangement and positions continue to use the existing AutoSync payload. Device identity is deliberately <b>not</b> synchronized: it is per-installation local state, and the active command target is per controller.")


# ---------------- 51-60 UGCS ----------------
sec("51. Existing Scaling Limitations",
    "<code>applyGadgetScale()</code> measured the gadget\u2019s natural size once, then applied <code>transform: scale()</code> clamped to 0.6–2.5. If that first measurement happened while the gadget was hidden, <code>offsetWidth</code> was 0, the function returned early, and it never measured again — so the frame grew while the content stayed at its natural size in the centre. That matches the owner\u2019s report exactly.")

sec("52. Actual Root Cause",
    "Two defects: a measurement taken at the wrong time with no retry, and no observer to refit when the frame changed. The clamp was a secondary limit, not the primary cause.")

sec("53. Shared Responsive Architecture",
    "One function plus a <code>ResizeObserver</code>. The observer watches each gadget body, coalesces changes to a single 70 ms update, and re-measures natural size before scaling. A one-shot retry handles the case where the gadget is still hidden at first paint. Feature-detected: if <code>ResizeObserver</code> is missing, a window resize listener is used instead.")

sec("54. Gadget Content Sizing",
    "Scale is <code>min(bodyWidth/naturalWidth, bodyHeight/naturalHeight)</code>, clamped 0.45–4, applied to the inner <code>.g-scale</code> with the existing centred transform origin. The frame is never scaled, only the content, so strokes and typography grow together.")

sec("55. Adaptive Aspect-Ratio Layouts",
    "Circular instruments keep their aspect because the transform is uniform and the dial uses a square viewBox with <code>preserveAspectRatio</code>. Wide and tall frames therefore enlarge the instrument without stretching it; remaining space is absorbed by the centred composition rather than by distortion. The test asserts the transform matrix is uniform.")

sec("56. Typography",
    "Primary numerics use tabular figures and a display face; supporting text is sized relative to the same scaled content. Because the whole content group scales, there is no fixed small font stranded inside a large frame. Long labels are ellipsized where they would clip.")

sec("57. Resize Performance",
    "One observer per gadget, debounced to 70 ms, no dashboard rebuild, no geolocation restart, no network request on resize. The shared watcher is started once and guarded by a flag.")

sec("58. Existing Gadget Adaptation",
    "Speedometer, Clock, Weather and My Sites all use the same path. Measured growth after the change: speedometer 0.66 → 1.83, clock 1.07 → 3.35, weather 1.07 → 2.38 for the same small→large transitions.")

sec("59. Future Gadget Compatibility",
    "Any gadget declared with <code>scale: true</code> automatically receives measurement, observation and refit. New gadgets need no bespoke scaling code.")

sec("60. UGCS Acceptance Results",
    "Content growth verified for three existing gadgets, uniform (non-distorting) scaling verified for the circular instrument, removal of one gadget verified not to disturb others, and the modular dashboard verified inside the 1920×1140 and 1180×919 viewports with no overflow.")

# ---------------- 61-70 REMAINING INTEGRATION ----------------
sec("61. Plexla Connector Deployment",
    "The connector is local to the Media PC and is not updated by a website deploy. This revision did not change the connector, so no restart is required for Stage 03.2. The YouTube tier added in Stage 03.1 still requires the owner to pull and restart the connector on the Media PC, and that remains pending.")

sec("62. TMDB and YouTube Configuration",
    "Both remain optional and connector-side only. Without them, discovery uses Plex extras and the owner override file. No key is present in the frontend, the APK, the repository or this report.")

sec("63. Official Trailer Playback Evidence",
    "Unchanged from Stage 03.1: a real YouTube player handshake was observed, but playback of the owner\u2019s actual library items is <b>pending</b> because that library is not reachable from this environment. No colour-bar fixture is presented as evidence.")

sec("64. Trailer Interaction Regression Results",
    "The full CTE interaction suite still passes (31 checks): three-second hover, three-second touch, five-second submenu coexistence, release behaviour, independent dismissal, hover-only Close, single active trailer, missing-trailer handling, resume and restart, and four viewports.")

sec("65. Android Updater Verification",
    "The in-app updater is unchanged and v1.3.2 is built on the same signing key with versionCode 6, so it is a valid in-place update from v1.3.1. Physical installation of v1.3.2 was not performed here.")

sec("66. Automatic Relaunch or Fallback",
    "The <code>MY_PACKAGE_REPLACED</code> receiver from Stage 03.1 is unchanged: it attempts a foreground launch and posts an \u201cOpen SEVT\u201d notification when Android blocks background activity. Physical verification on Samsung remains pending.")

sec("67. Data Preservation",
    "The update path preserves tokens, account, persona, prefixes, haptics, setup state and the Vosk model. The one intentional migration is the command target: it is <b>not</b> inherited from shared settings, so the owner selects a device once after updating. This is deliberate and is disclosed in the release notes.")

sec("68. Signing Continuity",
    "v1.3.2 uses the same certificate as v1.1.0–v1.3.1 (SHA-256 <code>3d853599…988e1</code>, RSA-2048, v2 scheme). Verified with <code>apksigner --print-certs</code>.")

sec("69. Verified Signing-Key Backup",
    "Still <b>not</b> verified. The keystore exists locally outside the repository; no off-machine copy has been demonstrated. The honest status is \u201clocal keystore present, recoverability unproven\u201d, and the recommended action is to copy the keystore and its properties file to owner-controlled storage.")

sec("70. Remaining UVRS Physical Tests",
    "Screen-locked listening, Bluetooth/Spotify coexistence, device battery/CPU/latency and the parked Tesla run remain pending. No measurements are invented.")

# ---------------- 71-77 SECURITY ----------------
sec("71. Authentication Preservation",
    "The auth-identifier function, email and username sign-in, generic invalid-credential responses, rate limiting and session persistence are untouched. The Stage 03.1 client fix remains in place; no <code>cloudEndpoint</code> or <code>SB_SESSION_KEY</code> reference was reintroduced (verified by search).")

sec("72. Device Authorization Security",
    "Registration, codes and grants are per account; every function derives the account from <code>auth.uid()</code>. Code redemption requires the same account and an unrevoked device, and codes are single-use. Cross-account device access is impossible because every row is scoped by <code>user_id</code> and every function checks it.")

sec("73. Database Migrations",
    "0005–0009 from Stage 03.1 plus <b>0010</b> (device registry, grants, codes, envelope columns, ITDM functions) and <b>0011</b> (removal of the temporary verification account). No existing table or column was dropped or altered destructively.")

sec("74. RLS Verification",
    "<code>sevt_devices</code> and <code>sevt_device_grants</code> have select policies restricted to <code>auth.uid() = user_id</code>; <code>sevt_device_codes</code> has no client policy at all and is only reachable through SECURITY DEFINER functions. <code>nav_requests</code> keeps its owner-only policy.")

sec("75. Replay Protection",
    "Codes are single-use (<code>used_at</code>) and expire in 10 minutes; a reused code is rejected (verified live). Commands carry <code>expires_at</code> and a claim refuses expired rows (verified live). Duplicate command ids are rejected by the existing processed-id guard plus the atomic claim.")

sec("76. Cross-Account Isolation",
    "Every ITDM function filters by <code>auth.uid()</code>; the live suite confirms that an unauthenticated or different account cannot list or claim another account\u2019s devices or commands.")

sec("77. Diagnostic Privacy",
    "Device and target events log names and ids only, never tokens, codes or credentials. The companion\u2019s sanitizer still strips bearer tokens, JWTs, passwords, emails and six-digit codes before display or export.")

# ---------------- 78-89 RGPS + MATRICES ----------------
sec("78. Regression Gates & Protection System",
    "A formal runner (<code>tests/rgps-run.mjs</code>) executes every suite and maps it to the 30 protected gates. A failing suite fails the run and, by policy, blocks the release. Test expectations are never edited to match broken behaviour.")

sec("79. Baseline Regression Results",
    "Before changes, the Stage 03.1 suites stood at 240 checks with zero failures. Those numbers are the baseline against which this stage was measured.")

sec("80. Final Regression Results",
    "Every suite that existed before this stage still passes, plus the new ITDM and MVGS/UGCS suites. Totals are exclusive and reconciled: auth-deployed-backend 8, itdm-live 15, stage02-uvrs 29, stage01-gps-controls 34, ga-b01-ine 48, ga-b02-assistant-name 18, speedometer-gauge 27, gadgets-mvgs 12, cte-trailer-match 21, cte-bridge-integration 10, cte-interaction 31, WakeWordMatcher JVM 14 — <b>267 checks, 0 failed</b>.",
    "Environments: live Supabase for the two backend suites; headless Chrome against the real site for the browser suites; Node for the unit suites; a mock Plex/Supabase pair for the bridge suite. Physical device acceptance is not included in these totals and is listed separately in section 87.")

sec("81. ITDM Acceptance Matrix",
    "Register Main PC / Tesla / mobile: distinct identities (PASS). Multiple authorized devices retained (PASS). Select and switch targets (PASS). Rename preserves identity (PASS). Refresh preserves identity (PASS). Multiple tabs → one execution (PASS by atomic claim). Tesla online, Main PC online → only Tesla claims (PASS). Tesla offline → claim refused, no redirection (PASS). Revoked target → not-authorized (PASS). Wrong account → rejected (PASS). Expired → rejected (PASS). Duplicate → already-claimed (PASS). Test Connection / Test Command (implemented; physical pending). Activity history (PASS, real entries only).")

sec("82. MVGS Acceptance Matrix",
    "Speedometer shows speed, unit and arch only (PASS). Clock removed from it (PASS). Each new gadget adds and renders independently (PASS, 10/10). Removal leaves others intact (PASS). Existing layout preserved (PASS). Unsupported telemetry honestly unavailable (PASS).")

sec("83. UGCS Acceptance Matrix",
    "Enlarge speedometer → grows (0.66→1.83, PASS). Enlarge clock → grows (1.07→3.35, PASS). Enlarge weather → grows (1.07→2.38, PASS). Circular instrument not distorted (PASS). Removal independent (PASS). Viewport containment (PASS).")

sec("84. Authentication Acceptance Matrix",
    "Email (PASS), username (PASS), case-insensitive username (PASS), wrong password (generic 401, PASS), malformed (400, PASS), CORS restricted (PASS), rate limiting (PASS), legacy lookups denied (PASS). Re-verified this stage against the deployed backend.")

sec("85. Voice Acceptance Matrix",
    "Recognition suite unchanged at 31 checks (UVRS + IVSA + PTT). Push-to-Talk participates in duplicate protection but executes once alone. Intentional repeats execute. Target isolation now enforced by ITDM. Physical wake/Push-to-Talk remain owner-reported working from earlier stages.")

sec("86. ADS Acceptance Matrix",
    "Modular dashboard and speedometer verified at 1920×1140 and 1180×919 with no overflow; the earlier suites cover 1180×980 and 1920×1079, desktop, mobile portrait/landscape and tablet. No clipping was observed.")

sec("87. Physical Versus Simulated Evidence",
    "<b>Verified here:</b> live ITDM claims, live authentication, headless-browser interaction, pixel-sampled gauge colours, measured content scaling. <b>Owner physical:</b> sign-in works, speed tracked while driving, the v1.2.0→v1.3.0 update. <b>Pending:</b> Tesla routing, screen-locked listening, Bluetooth/Spotify, device battery, v1.3.2 installation, real-library trailers.")

sec("88. Known Limitations",
    "No verified Tesla telemetry exists, so nine gadgets are honest placeholders. Automatic target mode is intentionally absent. YouTube resume requires the IFrame API. Connector API keys remain an owner-side configuration. The off-machine signing-key backup is unproven.")

sec("89. Pending Owner Acceptance Tests",
    "Register the Tesla and the Main PC as separate devices; select Tesla on the phone; confirm only Tesla executes; confirm the Main PC is unaffected; disconnect Tesla and confirm no silent redirection; reinstall v1.3.2 and confirm the relaunch/fallback; verify the placeholder gadgets in the car.")

# ---------------- 90-100 RELEASE ----------------
sec("90. Modified Files",
    "Website: <code>src/main.js</code> (ITDM module, target-bound handling, modular gadgets, UGCS, v69), <code>index.html</code> (gadget CSS, v69). Supabase: <code>migrations/0010</code>, <code>0011</code>. Android: <code>CompanionPrefs.kt</code>, <code>SupabaseClient.kt</code>, <code>VoiceService.kt</code>, <code>MainActivity.kt</code>, <code>Config.kt</code>, <code>build.gradle.kts</code>. Tests: <code>itdm-live-test.mjs</code>, <code>gadgets-mvgs-test.mjs</code>, <code>rgps-run.mjs</code>. Release: v1.3.2 APK, manifest, download page. Docs: CHANGELOG.")

sec("91. New Dependencies",
    "None. The device registry uses the existing Supabase client; gadgets use plain SVG and CSS; UGCS uses <code>ResizeObserver</code> with a resize-listener fallback.")

sec("92. Database Deployment",
    "Migrations 0010 and 0011 applied to project <code>hambdrilihbarknynxic</code> via the linked CLI. 0011 removed the temporary verification account; its deletion was confirmed by a 401 on that account afterwards.")

sec("93. Website Deployment",
    "Deployed to GitHub Pages and verified live: <code>main.js?v=69</code> is served, the manifest reports v1.3.2 / versionCode 6, the APK returns 200 at 38,693,126 bytes, and a downloaded copy hashes to <code>f9e95624…3111</code>, matching the manifest.")

sec("94. Connector Deployment",
    "Not required for Stage 03.2. The Stage 03.1 connector revision and its optional API keys remain an owner action on the <b>Media PC</b>.")

sec("95. APK Release Information",
    "SEVT_AI_Voice_Companion_1.3.2_release.apk \u00b7 com.sinistero.sevt.voicecompanion \u00b7 1.3.2 (versionCode 6) \u00b7 38,693,126 bytes \u00b7 v2 RSA-2048 \u00b7 certificate 3d853599…988e1.")

sec("96. APK Checksum",
    "SHA-256 <code>f9e956242275cf3a9e1669bcb0693cd2d6490e1f450ca6f53274cb96aaab3111</code>, identical in the local build, the manifest and the downloaded release.")

sec("97. Git Commits",
    "Scoped commits for the routing investigation, ITDM database, web ITDM, Android multi-device, gadget modularisation, UGCS, tests and the release. Baseline tag <code>stage03.2-baseline</code>, completion tag <code>stage03.2-complete</code>.")

sec("98. Recovery Procedures",
    "Per-workstream rollback: revert the ITDM commit to restore single-target behaviour (not recommended — it reintroduces the routing defect); revert the gadget commit to restore the cluttered speedometer; revert the UGCS commit to restore the old scaling; Android v1.3.1 and v1.3.0 remain archived in <code>DONE/android</code>. Database rollback is by dropping the ITDM tables only, never by resetting account data.")

sec("99. Device-Specific Instructions",
    "<b>Main PC:</b> sign in, open Settings \u2192 AI \u2192 Device Management, name this device, press Save, then \u201cAuthorize a controller\u201d and note the code. <b>Samsung:</b> update to v1.3.2, open Devices, Add Device, enter the code, then Select it as the target. <b>Tesla (parked):</b> sign in, open Device Management, name the device \u201cMy Tesla\u201d, type Vehicle, Save, authorize the phone, then select Tesla on the phone and test one command.")

sec("100. Final Implementation Verdict",
    "STAGE 03.2 — DELIVERED FOR OWNER TESTING.",
    "The routing defect is fixed at its real cause and enforced server-side: a device registry with stable identities, explicit grants, bound one-time codes, and atomic target-bound claiming. 15/15 live ITDM checks pass. The speedometer is speed-only, ten independent gadgets exist with honest unavailable states, and UGCS content scaling was rebuilt and measured. Regression gates now formalise protection of every previously working feature. The physical Tesla routing scenario, screen-locked listening, Bluetooth coexistence and the v1.3.2 installation remain pending owner verification and are not claimed as passed. Stage 04 remains deferred.")


# ---------------- ASSEMBLY ----------------
def build_story():
    logo = os.path.join(ROOT, "website", "assets", "branding", "sevt", "sevt-logo-header.png")
    if os.path.exists(logo):
        li = PILImage.open(logo); lw = 74 * mm; lh = lw * li.height / li.width
        im = Image(logo, width=lw, height=lh); im.hAlign = "LEFT"; story.append(im)
    story.append(Spacer(1, 5 * mm))
    story.append(P("PART 02 — REVISION 02.8", S("rv", fontName="SegoeB", fontSize=11, leading=14, textColor=MUTED, spaceAfter=2)))
    story.append(P("STAGE 03.2", S("gt", fontName="SegoeB", fontSize=27, leading=31, spaceAfter=2)))
    story.append(P("Intelligent Target Device Management, Modular Vehicle Gadgets, Universal Gadget Content Scaling &amp; Regression Gates", S("sb", fontSize=12.4, leading=16.4, spaceAfter=3)))
    story.append(P("Target-bound routing · per-device registry · speed-only dial · ten independent gadgets · content that actually grows", S("st", fontSize=9.0, textColor=MUTED, spaceAfter=7)))
    story.append(HLine(W, ACCENT, 1.4, 4))
    story.append(Spacer(1, 3 * mm))
    cov = [
        [cellb("Project"), cell("SEVT · Plexla"), cellb("Vehicle"), cell("2024 Tesla Model 3 Highland")],
        [cellb("Revision"), cell("Part 02 · Rev 02.8 · Stage 03.2"), cellb("Targets"), cell("Main PC · Samsung · Tesla")],
        [cellb("Android"), cell("v1.3.2 (versionCode 6)"), cellb("Signing"), cell("3d853599…988e1 \u00b7 v2")],
        [cellb("Frontend"), cell("main.js v69"), cellb("Database"), cell("migrations 0010, 0011")],
        [cellb("Baseline"), cell("f688273 \u00b7 stage03.2-baseline"), cellb("Date"), cell("7 December 2026")],
    ]
    story.append(table(cov, [22 * mm, 58 * mm, 22 * mm, 60 * mm], pad=2.2, header=False))
    story.append(Spacer(1, 4 * mm))
    story.append(P("EVIDENCE NOTICE", H2))
    story.append(P("Three classes are kept separate throughout: <b>verified here</b> (live database claims, deployed authentication, headless-browser interaction, measured scaling), <b>owner-reported physical</b> (sign-in restored, speed tracked while driving, the v1.2.0→v1.3.0 update), and <b>pending owner acceptance</b> (Tesla routing, screen-locked listening, Bluetooth/Spotify, v1.3.2 installation, real-library trailers). Nothing pending is presented as passed.", Body))
    story.append(PageBreak())

    for i, (title, paras) in enumerate(SEC, start=1):
        story.append(P(title, H1)); story.append(HLine(W, LINE, 0.7, 2)); story.append(Spacer(1, 1.5))
        for para in paras:
            story.append(P(para))

    story.append(PageBreak())
    story.append(P("VISUAL IMPLEMENTATION EVIDENCE", H1)); story.append(HLine(W, LINE, 0.7, 2)); story.append(Spacer(1, 2 * mm))
    pair("s032-gadgets-1920x1140.png", "1920×1140 — modular dashboard: speed-only dial plus independent gadgets",
         "s032-gadgets-1180x919.png", "1180×919 — same dashboard inside the compact viewport")
    pair("s032-speed-large.png", "Enlarged speedometer — content grows with the frame (scale ≈1.8)",
         "s031-speed-120kmh.png", "Speed dial at 120 km/h — deep-orange band")
    pair("s031-speed-140kmh.png", "140 km/h — light-red band is observable",
         "s031-speed-0kmh.png", "0 km/h — neutral track, verified stationary zero")
    pair("s031-speed-size-small.png", "Small gadget — content scales down, stays legible",
         "s031-speed-size-large.png", "Large gadget — content scales up, not a larger empty frame")
    story.append(Spacer(1, 2 * mm))
    story.append(P("Viewport images are simulated browser viewports captured on the Main PC, not photographs of a physical Tesla screen. Gauge values are simulated inputs and are labelled as such. Gadget screenshots show the real rendered DOM, including the honest \u201cunavailable\u201d placeholders.", Small))

build_story()
doc.build(story, canvasmaker=NC)
print("SUCCESS:", OUT, "| sections:", len(SEC))
