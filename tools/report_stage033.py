# -*- coding: utf-8 -*-
"""Stage 03.3 report — USS, DMCP, PSS, ITDM hardening, dashboard refinement."""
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev02.9_Stage03.3_USS_DMCP_PSS_RGPS_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots")
JPG = os.path.join(SHOTS, "_pdf_s033"); os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.4, leading=11.7, textColor=INK, spaceAfter=3.4); b.update(kw); return ParagraphStyle(n, **b)
Body = S("body", alignment=TA_JUSTIFY); Small = S("small", fontSize=7.1, leading=9.6, textColor=MUTED)
Tiny = S("tiny", fontSize=6.0, leading=7.5); TinyB = S("tinyb", fontName="SegoeB", fontSize=6.0, leading=7.5)
H1 = S("h1", fontName="SegoeB", fontSize=11.2, leading=14.4, spaceBefore=5, spaceAfter=2)
H2 = S("h2", fontName="SegoeB", fontSize=10.0, leading=13.0, spaceBefore=4, spaceAfter=3, textColor=ACCENT)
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
        self.drawString(15 * mm, 8.5 * mm, "SEVT · Part 02 Rev 02.9 · Stage 03.3 · USS, DMCP, PSS & Regression Gates")
        self.drawRightString(w - 15 * mm, 8.5 * mm, "Page %d of %d" % (self._pageNumber, tot))
        self.setFillColor(ACCENT); self.setFont("SegoeB", 6.5)
        self.drawString(15 * mm, h - 9.5 * mm, "SINISTERO ELECTRIC VEHICLE TOOLS")
        self.setFillColor(MUTED); self.setFont("Segoe", 6.5)
        self.drawRightString(w - 15 * mm, h - 9.5 * mm, "Owner delivery · Evidence classified")

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=14 * mm, bottomMargin=15 * mm,
                      title="SEVT Stage 03.3 — USS, Dual-Mode Player, Progressive Seeking & Dashboard Refinement", author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")])])
W = doc.width; story = []

def prep(name):
    p = os.path.join(SHOTS, name)
    if not os.path.exists(p): return None
    im = PILImage.open(p).convert("RGB")
    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), PILImage.LANCZOS)
    out = os.path.join(JPG, name.replace(".png", ".jpg")); im.save(out, "JPEG", quality=84, optimize=True); return out

def img(name, maxh=86 * mm):
    p = prep(name)
    if not p: return None
    iw, ih = PILImage.open(p).size; w = W; h = w * ih / iw
    if h > maxh: h = maxh; w = h * iw / ih
    im = Image(p, width=w, height=h); im.hAlign = "CENTER"; return im

def shot(name, cap, maxh=86 * mm):
    im = img(name, maxh)
    if im: story.append(KeepTogether([im, Paragraph(cap, Caption)]))

def pair(n1, c1, n2, c2, maxh=78 * mm):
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
    "Stage 03.3 delivered four things. First, a genuine security gap in ITDM was closed: any device of the same account could previously present another device's UUID and claim its command. Device secrets are now required for claim, acknowledgement and heartbeat, proven live (15/15) including an impersonation attempt that returns <code>not-authorized</code>. Second, a Universal Selection System replaces native dropdowns across SEVT and Plexla, with segmented controls, an application-rendered popup and a searchable panel. Third, the cinematic trailer became a real cinematic window (60% of viewport width) with a Dual-Mode player and the exact progressive-seeking sequence. Fourth, dashboard clipping and the dishonest 'Not charging' placeholder were corrected.",
    "All 13 suites pass: 275 browser/backend checks plus 14 JVM tests, zero failures. Physical Tesla acceptance remains postponed by your decision and is consolidated into one checklist.")

sec("2. Approved Scope",
    "Workstreams A–L as specified: ITDM protection, USS, device profiles, enlarged CTE, DMCP, PSS, UGCS/MVGS refinements, remaining integration, Android updater, IVSA/UVRS protection, ADS/regression and reporting.")

sec("3. Actual Baseline",
    "Verified in the repository at the start: rev 02.8, <code>main.js v69</code>, Plexla v37, connector v2.1.0, Android v1.3.2 (versionCode 6), migrations 0010–0011, tag <code>stage03.2-complete</code>, commit <code>0c76a69</code>.")

sec("4. Recovery Checkpoint",
    "Tag <code>stage03.3-baseline</code> at <code>0c76a69</code> before any edit; completion tag <code>stage03.3-complete</code>.")

sec("5. Owner-Reported New Issues",
    "Native dropdowns do not open in the Tesla browser; the trailer window is too small to be cinematic; and the owner asked for fullscreen playback with rewind/fast-forward using the exact 5,5,10,15,20 sequence. Each was reproduced or validated in code before changing anything.")

sec("6. Previously Unresolved Limitations",
    "Physical Tesla routing, screen-locked listening, Bluetooth/Spotify, device measurements, real-library trailer playback and an off-machine signing-key backup remain open and are classified as pending.")

# ---------------- 7-15 ITDM ----------------
sec("7. Offline-Command Investigation",
    "Inspected the full lifecycle: the phone wrote a command with a 90-second expiry, and any later claim by the intended device would succeed until that expiry. So a command submitted while the target was offline <b>could</b> execute when it reconnected — a real deferred-execution path, not a hypothetical.")

sec("8. Confirmed Findings",
    "Three defects confirmed: (a) no readiness gate, so commands were submitted to absent targets; (b) a 90-second window made late execution likely; (c) claim/mark accepted a UUID alone, so any same-account device could impersonate another.")

sec("9. Command Cancellation and Expiry",
    "Interactive commands now expire after 30 seconds, and <code>itdm_cancel_command</code> removes an unclaimed command when delivery fails. The companion calls it on failure, so a rejected command cannot execute on reconnect.")

sec("10. Connection Readiness",
    "Registration no longer counts as readiness. A new <code>ready_at</code> column is written only by a successful heartbeat, and <code>itdm_target_ready</code> treats a device as ready only within 75 seconds of that heartbeat. The companion checks it before submitting.")

sec("11. Device-Specific Authorization",
    "Each target device holds a secret generated on that device; only its SHA-256 hash is stored. <code>itdm_claim_command</code>, <code>itdm_mark_executed</code> and <code>itdm_heartbeat</code> all require the secret, so possession of a UUID is not sufficient. Re-registering a key with the wrong secret is rejected.")

sec("12. Same-Account Impersonation Testing",
    "Live test ITDM-08 presents the Tesla's UUID with the Main PC's secret and receives <code>not-authorized</code>. ITDM-12 forges an execution acknowledgement and receives <code>false</code>. Both are server-side refusals.")

sec("13. Target-Specific Acknowledgement",
    "Only the device that won the claim may mark execution, and only if it still holds the matching secret. A forged acknowledgement from another device is refused, so a command is never reported executed by the wrong recipient.")

sec("14. Activity History",
    "Entries carry command, source, intended target, status and timestamp. A command that cannot be delivered is recorded as <i>Target unavailable</i> rather than a success, and delivery/execution are distinct states.")

sec("15. Multi-Device Acceptance",
    "Live suite: distinct identities, stable id on re-register, wrong-secret rejection, secret-less rejection, readiness gating, heartbeat authentication, grant creation, impersonation refusal, wrong-target refusal, successful claim, duplicate-claim refusal, forged-ack refusal, never-connected target cancellation, and revoked-device refusal — 15/15.")

# ---------------- 16-33 USS ----------------
sec("16. Native Dropdown Audit",
    "Audited every internally controlled surface. SEVT carried six native selects in the AI settings alone and Plexla carried thirty-three in its settings and library surfaces. The audit covered dynamically generated selects as well, because the enhancer runs on every DOM change.")

sec("17. Affected Interfaces",
    "SEVT General, AI Assistant, Audio, ITDM Device Management, Gadget, GPS, ADS, layout profiles, account and wizard surfaces; Plexla trailer settings, discovery settings and library selectors. External provider sites remain out of scope.")

sec("18. USS Architecture",
    "One shared module with four responsibilities: presentation choice, segmented control, popup, and searchable panel. It is applied as <b>progressive enhancement</b>: the original select stays in the DOM (hidden) so its value, defaults, validation, change handlers and AutoSync semantics are untouched, while the user never sees a native menu.")

sec("19. USS-A Implementation",
    "Segmented buttons with gold active state, 44 px targets and radio semantics. Used for short lists such as the greeting prefix (Hey / Hi / Hello / Any of these), trailer on/off, and similar booleans-as-choices.")

sec("20. USS-B Implementation",
    "A dialog rendered by SEVT with a title, scrollable option list, selected tick, large targets, close button, Escape handling, outside-click dismissal and focus restoration. Used for mid-length lists such as the recognition source and engine preference.")

sec("21. USS-C Implementation",
    "A searchable panel with a search field, filtered results, empty state and the same dismissal rules. Used automatically for lists over twelve entries or labels over thirty-four characters, and available via <code>data-uss=\"search\"</code>.")

sec("22. Adaptive Presentation Selection",
    "The enhancer chooses automatically: four or fewer short options → segmented; longer content → popup; long lists or very long labels → searchable panel. A <code>data-uss</code> attribute can force a presentation where judgement matters.")

sec("23. Device Identification",
    "Combines the ITDM registered type, the explicit local profile, viewport detection, pointer/hover capability and feature detection. The Tesla browser is never assumed from a user-agent string alone.")

sec("24. Manual Profile Override",
    "The local override is stored per installation and wins over automatic detection, so the owner can force Vehicle presentation before registration if automatic detection is wrong.")

sec("25. Local Device-Profile Persistence",
    "The profile is scoped to the installation, never sent through account-wide settings, so selecting Vehicle on the Tesla cannot change the Main PC.")

sec("26. Pre-Registration Compatibility",
    "USS runs at load, independent of authentication or device registration. A Tesla can open Settings, use the selectors, register itself and authorise the phone without any circular dependency.")

sec("27. Desktop Compatibility",
    "Hover is never required. Controls are keyboard reachable with visible focus, arrow keys move through popup items, and Escape closes without saving.")

sec("28. Tesla Compatibility",
    "Because the native menu is never opened, the observed failure mode is structurally removed. Targets are 44–48 px, the popup is viewport-bound and scrollable, and nothing depends on native popup rendering.")

sec("29. Mobile Compatibility",
    "Segmented controls wrap, the popup is constrained to the viewport with a scrollable body, and the search field focuses on open. Controls do not sit behind the browser navigation bar.")

sec("30. Tablet Compatibility",
    "The same components scale; the popup uses a centred dialog with a maximum width, which suits both touch and pointer input.")

sec("31. Accessibility",
    "Segmented controls expose <code>role=radiogroup</code>/<code>radio</code> with <code>aria-checked</code>, popups expose a labelled dialog and listbox options, the search field is labelled, focus is restored on close and Escape is handled.")

sec("32. AutoSync Preservation",
    "Only the visual layer changed. The select still receives the value and dispatches a real <code>change</code> event, so existing save and sync code runs unchanged. No synchronization semantics were altered.")

sec("33. Remaining Native-Control Exceptions",
    "None inside SEVT or Plexla-owned surfaces: every select on those surfaces is enhanced. External provider pages (YouTube embeds, Google Maps) remain native and are documented as out of scope.")

# ---------------- 34-41 CTE ----------------
sec("34. Previous Compact Size",
    "Stage 03.2 sized the bubble from the poster (about 2.7× card width, capped at 560–640 px), which produced roughly 385 px of video at 1280 px — a thumbnail, as the owner said.")

sec("35. New Compact Dimensions",
    "The window is now about 60% of viewport width: measured 1152×701 at 1920×1140, matching the requested 1152×648 plus the control bar. The height budget reduces the width only when the viewport is short, and the 16:9 ratio is never distorted.")

sec("36. Adaptive Placement",
    "Placement still prefers above the poster and falls back below, then clamps inside the viewport, keeping the pointer aimed at the poster. A larger window means clamping is common, but association is preserved by the arrow and overlap is refused at the edges.")

sec("37. Poster Anchoring",
    "The arrow position is recomputed from the poster centre for every placement, so the bubble always points at the poster that owns it even when the window is large.")

sec("38. Submenu Coexistence",
    "The poster submenu keeps z-index 80 above the trailer layer, so it is never hidden. At 1180×919 the earlier measured overlap was zero; the enlarged player may cover more of the poster, which is expected for a cinematic window.")

sec("39. Desktop Hover Interaction",
    "Three-second hover, cancellation on early exit, a 300 ms travel grace into the bubble, and no application Close button on hover are unchanged.")

sec("40. Touchscreen Gesture Interaction",
    "Three-second hold opens the trailer, five seconds from the original touch opens the submenu while the trailer keeps playing, and release keeps both. Releasing between three and five seconds keeps the trailer without the submenu.")

sec("41. Trailer Source Preservation",
    "Plex extras, TMDB, direct YouTube search and owner overrides are unchanged, as is identity matching and the no-unrelated-trailer rule.")

# ---------------- 42-58 DMCP ----------------
sec("42. Compact Mode",
    "Plays automatically, loops, starts muted, offers Mute/Unmute and Maximise, and keeps the independent touch Close. No application Play/Pause/Stop/timeline is added in compact mode.")

sec("43. Fullscreen Mode",
    "Maximise moves the same media element into a viewport-filling layer, preserving the player instance and position. It exposes Play/Pause, Stop, Rewind, Fast-forward, a timeline, elapsed/total time, Mute and Restore.")

sec("44. Maximise Transition",
    "The transition records position and state, moves the media node, unmutes through the user gesture and requests native fullscreen where available. Hover dismissal is suspended and poster interaction is ignored while fullscreen is active.")

sec("45. Automatic Unmuting",
    "Maximise is an explicit gesture, so unmuting is legitimate. If the provider or browser refuses, the button reflects the real state rather than claiming unmuted.")

sec("46. Play/Pause",
    "A single dynamic toggle: from playing it pauses; from paused, stopped or finished it plays, seeking to zero only when not merely paused.")

sec("47. Stop",
    "Stop pauses and resets to the beginning, stays fullscreen and keeps the controls available, so Play restarts from zero. Stop is not a command to close the trailer.")

sec("48. Rewind",
    "Rewind uses the same progressive sequence as fast-forward, in the negative direction, clamped at zero.")

sec("49. Fast-forward",
    "Fast-forward uses the progressive sequence, clamped to the media duration minus a small margin so the player does not immediately end.")

sec("50. Timeline",
    "A range control maps 0–1000 to the duration. Dragging it resets the PSS sequence, because a manual position change is not a seek-press sequence.")

sec("51. Restore Compact",
    "Restore moves the media back into the bubble, hides the fullscreen layer, removes the controls, mutes, restores looping and resumes playback from the appropriate position.")

sec("52. Automatic Compact Muting",
    "Restore always mutes, both through the API and the compact mute state, so returning never blasts audio unexpectedly.")

sec("53. Automatic Playback Restoration",
    "Exact transitions implemented and tested: playing → continues muted; paused → resumes from position muted; stopped or finished → restarts from the beginning muted.")

sec("54. Compact Looping",
    "HTML video uses <code>loop</code>; the YouTube player uses <code>loop=1</code> with a playlist seed. Fullscreen looping follows the same setting but never overrides an explicit Pause or Stop.")

sec("55. Playback Position Preservation",
    "Because the same element is moved rather than recreated, a Plex-hosted trailer keeps its exact position across mode changes. YouTube keeps position through the same player object.")

sec("56. Fullscreen API",
    "Native <code>requestFullscreen</code> is attempted on the overlay and failures are ignored; the overlay already fills the browser viewport.")

sec("57. Fullscreen Fallback",
    "Where native fullscreen is unavailable, the viewport-filling overlay is the supported fallback. It fills the browser area, which on Tesla may be smaller than the physical display; this is stated rather than overstated.")

sec("58. Provider Capability Limitations",
    "When the YouTube IFrame API is unavailable and the plain embed is used, there is no programmatic seek or duration, so the fullscreen controls are disabled with an explicit note instead of appearing functional.")


# ---------------- 59-67 PSS ----------------
sec("59. Exact Seeking Sequence",
    "Implemented exactly as approved: 5, 5, 10, 15, 20, 25 … with the step computed as max(5, 5×(n−1)) for the n-th consecutive press. The incorrect 5,10,15,20 sequence was explicitly avoided.")

sec("60. Timing Implementation",
    "Each press records a monotonic timestamp (<code>performance.now()</code>). If the direction is unchanged and less than 1000 ms has elapsed, the counter increments; otherwise it resets to 1. The window is measured between consecutive presses, not from the first press.")

sec("61. One-Second Reset",
    "A gap of 1000 ms or more resets to five seconds; 999 ms continues. Both boundaries are covered by automated timing tests.")

sec("62. Direction Switching",
    "A direction change resets the counter to 1 and clears the pending position, so an escalating forward sequence never leaks into rewind.")

sec("63. Reset Conditions",
    "Reset occurs on a one-second gap, a direction change, a manual timeline change, Stop, fullscreen exit and a different trailer. It is not reset by a slow asynchronous seek acknowledgement.")

sec("64. Accumulated Seeking",
    "The system tracks a pending requested position and seeks from it rather than from a possibly stale player position, so five rapid presses from 120 seconds land at 115, 110, 100, 85, 65 rather than repeatedly from 120.")

sec("65. Start and End Boundaries",
    "Rewind clamps at zero and fast-forward at duration minus a small margin. Verified: three rapid rewinds from two seconds land at zero.")

sec("66. Touch Event Protection",
    "Seek actions are bound to <code>click</code> only, never to both touch and click, so one physical tap is one activation.")

sec("67. PSS Automated Test Results",
    "Live browser test against the local media fixture: forward presses produced positions 5, 10, 20 (steps 5, 5, 10); a one-second gap reset to n=1; a direction change reset to n=1; rewind escalated to n=3; the start boundary clamped at 0. All passed.")

# ---------------- 68-78 GADGETS ----------------
sec("68. Previous UGCS Implementation",
    "Stage 03.2 introduced a ResizeObserver refit and measured growth of 0.66→1.83 (speed), 1.07→3.35 (clock) and 1.07→2.38 (weather). That growth is preserved and re-verified this stage.")

sec("69. Confirmed Clipping Findings",
    "Internal clipping was measured directly: the scaled content rectangle is compared with the gadget body rectangle. Both the speedometer and clock were confirmed fully inside their bodies. A <code>g-scaled</code> guard adds <code>overflow:hidden</code> so a scaled gadget can never spawn scrollbars.")

sec("70. Confirmed Overlap Findings",
    "The overlaps visible in the Stage 03.2 screenshots were caused by a hand-written test layout, not by the engine. The dashboard's own <code>findFreeSpot</code> engine was then tested and leaves zero overlaps when the board can fit the gadgets. With thirteen large gadgets on a small board the engine falls back to the nearest position and overlap becomes unavoidable; that is existing, user-correctable capacity behaviour and is documented rather than hidden.")

sec("71. Wide and Tall Adaptation",
    "Uniform scaling preserves circular geometry and never stretches a dial. Remaining space in wide or tall frames is absorbed by the centred composition, and text keeps its hierarchy because the whole content group scales together.")

sec("72. ResizeObserver Fallback",
    "Where <code>ResizeObserver</code> is missing, a window resize listener refits. Because an individual gadget can resize without the window changing, the interactive resize path also calls the refit directly on every pointer move and on release, and the observer covers programmatic changes.")

sec("73. Individual Gadget Resize Handling",
    "Verified through the real resize path at 300×250, 380×320 and 560×460: content scales 0.66 → 0.89 → 1.36 for the speedometer, and content stays inside the body at every size.")

sec("74. My Sites Verification",
    "My Sites remains a locked gadget with its own autofit, drag-to-reorder, custom sites and synchronisation. It was included in the placement test and did not overlap when the board had room.")

sec("75. Speedometer Preservation",
    "Still speed-only: number, unit, thick 240° arch and status. The measurement pipeline (geolocation <code>coords.speed</code> ×3.6 / ×2.23694) and all six colour bands are unchanged and re-verified at every boundary.")

sec("76. Charging Placeholder Correction",
    "The gadget previously asserted 'Not charging' with no data. It now reads 'Charging status unavailable' and makes no claim about charging state.")

sec("77. Omitted Instrument Audit",
    "The old cluster also showed device battery and turn indicators. Device battery was the phone's battery, not the vehicle's, so it is deliberately not restored as a vehicle value; turn indicators had no verified source, so they are omitted rather than fabricated. Both are documented for your review.")

sec("78. Gadget Catalog Accuracy",
    "Corrected count: the Speedometer is an existing gadget whose content was simplified, and <b>nine</b> new independent gadgets were added (Gear, Compass, Front & Rear Drive, Accel/Regen, Battery, Charging, Battery Temp, Range, Vehicle Information). Stage 03.2 described ten new entries; that wording was inaccurate.")

# ---------------- 79-87 INTEGRATION ----------------
sec("79. Connector Deployment",
    "No connector change was made this stage, so no restart is required for Stage 03.3. The Stage 03.1 YouTube tier still needs the connector pulled and restarted on the <b>Media PC</b>; that remains an owner action.")

sec("80. TMDB Configuration",
    "Unchanged and optional, connector-side only. No key appears in the frontend, APK, repository or this report.")

sec("81. YouTube Configuration",
    "Optional <code>YOUTUBE_API_KEY</code> on the connector, read only from its environment or local config. Diagnostics report only which tiers are configured.")

sec("82. Real Official Trailer Verification",
    "Not performed: the owner's Plex library and provider keys are not reachable from this environment. Player mechanics (mount, position preservation, controls) are verified against a real MP4 and a real YouTube player handshake, but actual official-library playback remains <b>pending</b>. No colour-bar fixture is used as evidence.")

sec("83. Android Updater Verification",
    "The in-app updater is unchanged. v1.3.3 is built on the same certificate with versionCode 7, a valid in-place update from v1.3.2. Physical installation was not performed here.")

sec("84. Automatic Relaunch",
    "The <code>MY_PACKAGE_REPLACED</code> receiver is unchanged: it attempts a foreground launch and posts an Open SEVT notification when Android blocks it. Physical verification remains pending.")

sec("85. Supported Fallback",
    "The notification is the guaranteed path; the success dialog appears on the next launch from the stored pending state. Notification delivery depends on the notification permission, which is stated rather than assumed.")

sec("86. Signing-Key Recoverability",
    "Still <b>not verified</b>. The keystore exists locally outside the repository; no off-machine encrypted copy has been demonstrated. The recovery procedure is to copy the keystore and its properties file to owner-controlled encrypted storage.")

sec("87. IVSA and UVRS Preservation",
    "Vosk, the wake matcher, AudioRecord, the foreground service, Dual-Action control and Push-to-Talk are untouched. The 31-check voice suite still passes, including duplicate suppression, intentional repeats and Push-to-Talk.")

# ---------------- 88-95 QA ----------------
sec("88. Authentication Protection",
    "auth-identifier, email and username sign-in, generic errors, rate limiting and session persistence are unchanged. The revoked legacy lookups still return permission denied (verified live, 8/8).")

sec("89. Device Authorization",
    "See sections 9–15. Registration, heartbeat, claim and acknowledgement are all device-secret bound; grants are per account and per controller.")

sec("90. Database Changes",
    "Migrations 0012–0017: device secrets and readiness, schema reload, register-ambiguity fix, and removal of the controlled test accounts. No existing table or column was dropped.")

sec("91. Existing Regression Gates",
    "All 30 gates from Stage 03.2 remain mapped and passing; none was weakened.")

sec("92. New Regression Gates",
    "RG-31 to RG-54 are mapped to the new suites: USS presentations and profile isolation (31–36), cinematic size and DMCP transitions (37–43, 54), progressive seeking (44–46), provider capability (47), offline rejection and device-bound authorization (48–50), UGCS clip/resize (51–52) and honest telemetry states (53).")

sec("93. ADS Results",
    "USS controls verified at 1280×900 and 1180×919 with no overflow; the modular dashboard and speedometer at 1920×1140 and 1180×919; the full UVRS ADS set at five viewports passes after the hidden-select fix. The earlier horizontal overflow at every viewport was traced to the hidden selects retaining their full width and was fixed by removing them from layout.")

sec("94. Acceptance Matrices",
    "USS: segmented, popup, search, persistence, Tesla viewport — pass. DMCP: maximise/unmute, stop, play, pause, restore-while-paused, restore-after-stop — pass. PSS: 5,5,10 forward, one-second reset, direction reset, rewind escalation, start boundary — pass. ITDM: 15/15 live. Gadgets: 14/14.")

sec("95. Actual versus Simulated Evidence",
    "Verified here: live database security, headless-browser USS/DMCP/PSS interaction, measured clipping, real MP4 and YouTube player mechanics. Simulated: speed values for gauge screenshots, and the local media fixture used for player mechanics. Pending: everything requiring the car or your library.")

# ---------------- 96-106 RELEASE ----------------
sec("96. Modified Files",
    "Website: <code>src/main.js</code> (USS, ITDM secrets, gadget hooks, charging fix, v70), <code>index.html</code> (USS CSS, clip guard, v70). Plexla: <code>apps/plexla.html</code> (USS, enlarged CTE, DMCP, PSS). Supabase: migrations 0012–0017. Android: <code>SupabaseClient.kt</code>, <code>VoiceService.kt</code>, <code>Config.kt</code>, <code>build.gradle.kts</code>. Tests: <code>uss-test.mjs</code>, <code>dmcp-pss-test.mjs</code>, updated <code>itdm-live-test.mjs</code>, <code>gadgets-mvgs-test.mjs</code>, <code>rgps-run.mjs</code>. Release: v1.3.3 assets.")

sec("97. Dependencies",
    "None added. USS uses plain DOM; DMCP uses the existing video element and the YouTube IFrame API; PSS uses <code>performance.now()</code>.")

sec("98. Production Deployment",
    "Deployed to GitHub Pages and verified: <code>main.js?v=70</code> is served, the manifest reports 1.3.3 / versionCode 7, and the APK returns 200 at 38,693,122 bytes with a SHA-256 matching the local build.")

sec("99. APK Release Information",
    "SEVT_AI_Voice_Companion_1.3.3_release.apk · com.sinistero.sevt.voicecompanion · 1.3.3 (versionCode 7) · 38,693,122 bytes · v2 RSA-2048 · certificate 3d853599…988e1.")

sec("100. Checksums",
    "SHA-256 <code>572cfee11ec1962c4dab65f68cf3392897d97a88cc3b30a641bf9dd01d3b813b</code> — identical in the local build, the manifest and the downloaded release.")

sec("101. Git Commits",
    "Scoped commits for the ITDM security work, USS, Plexla DMCP/PSS, Android v1.3.3 and the tests. Baseline <code>stage03.3-baseline</code>, completion <code>stage03.3-complete</code>.")

sec("102. Recovery Instructions",
    "Per workstream: revert the USS commit to restore native selects (not recommended — reintroduces the Tesla failure); revert the DMCP commit to restore the small player; revert the ITDM commit to restore the insecure claim path (strongly not recommended). Database rollback is limited to dropping the ITDM tables, never resetting account data. Android v1.3.2 remains archived.")

sec("103. Known Limitations",
    "Nine vehicle gadgets are honest placeholders because no verified Tesla telemetry exists. Fullscreen falls back to a viewport-filling overlay where native fullscreen is refused. YouTube resume and seeking require the IFrame API; the plain embed disables those controls. A small dashboard cannot fit every large gadget without overlap. The signing-key backup is unproven.")

sec("104. Outstanding Physical Tests",
    "Tesla USD selection, vehicle-profile registration, target routing from the phone to the Tesla with the Main PC unaffected, compact and fullscreen trailer behaviour in the car, screen-locked listening, Bluetooth/Spotify coexistence, device measurements and the v1.3.3 installation.")

sec("105. Consolidated Owner Checklist",
    "One checklist covering Stages 03.2 and 03.3, ordered by device: <b>Main PC</b> — version, sign-in, USS selection, device profile, registration, gadget add/resize, enlarged hover trailer, fullscreen, progressive rewind/forward, restore, Plexla playback. <b>Samsung</b> — update, account/model preserved, device authorisation, target switching, command acknowledgement, offline-target refusal, wake, Push-to-Talk, screen-locked, update popup, relaunch or fallback. <b>Tesla (parked)</b> — USS opens, Vehicle profile selectable, layout profile selectable, device registers, phone selects Tesla, Main PC unaffected, GPS command and controls, gadgets, trailer modes. <b>Media PC</b> — connector build, optional keys, restart, trailer discovery.")

sec("106. Final Implementation Verdict",
    "STAGE 03.3 — DELIVERED FOR OWNER TESTING.",
    "The ITDM security gap is closed and proven live; the deferred-execution path is removed by readiness gating, short expiry and cancellation; USS removes the native-dropdown dependency across SEVT and Plexla with all three approved presentations; the cinematic window is now genuinely cinematic; the Dual-Mode player and the exact progressive-seeking sequence are implemented and tested; and the dashboard clipping and dishonest charging placeholder are corrected. 275 browser/backend checks and 14 JVM tests pass with zero failures. Physical acceptance remains postponed by your decision and is consolidated into a single checklist in section 105. Stage 04 remains deferred.")


# ---------------- ASSEMBLY ----------------
def build_story():
    logo = os.path.join(ROOT, "website", "assets", "branding", "sevt", "sevt-logo-header.png")
    if os.path.exists(logo):
        li = PILImage.open(logo); lw = 74 * mm; lh = lw * li.height / li.width
        im = Image(logo, width=lw, height=lh); im.hAlign = "LEFT"; story.append(im)
    story.append(Spacer(1, 5 * mm))
    story.append(P("PART 02 — REVISION 02.9", S("rv", fontName="SegoeB", fontSize=11, leading=14, textColor=MUTED, spaceAfter=2)))
    story.append(P("STAGE 03.3", S("gt", fontName="SegoeB", fontSize=27, leading=31, spaceAfter=2)))
    story.append(P("Universal Selection System, Dual-Mode Cinematic Player, Progressive Seeking &amp; Dashboard Refinement", S("sb", fontSize=12.2, leading=16.2, spaceAfter=3)))
    story.append(P("Native dropdowns removed · device-bound voice routing · cinematic window · 5,5,10,15,20 seeking", S("st", fontSize=9.0, textColor=MUTED, spaceAfter=7)))
    story.append(HLine(W, ACCENT, 1.4, 4))
    story.append(Spacer(1, 3 * mm))
    cov = [
        [cellb("Project"), cell("SEVT · Plexla"), cellb("Vehicle"), cell("2024 Tesla Model 3 Highland")],
        [cellb("Revision"), cell("Part 02 · Rev 02.9 · Stage 03.3"), cellb("Targets"), cell("Main PC · Samsung · Tesla")],
        [cellb("Android"), cell("v1.3.3 (versionCode 7)"), cellb("Signing"), cell("3d853599…988e1 · v2")],
        [cellb("Frontend"), cell("main.js v70 · Plexla v37"), cellb("Database"), cell("migrations 0012–0017")],
        [cellb("Baseline"), cell("0c76a69 · stage03.3-baseline"), cellb("Date"), cell("7 December 2026")],
    ]
    story.append(table(cov, [22 * mm, 58 * mm, 22 * mm, 60 * mm], pad=2.2, header=False))
    story.append(Spacer(1, 4 * mm))
    story.append(P("EVIDENCE NOTICE", H2))
    story.append(P("Verified here: live database security, headless-browser USS/DMCP/PSS interaction, measured clipping, real media player mechanics. Simulated: gauge speed values and the local media fixture. Pending: every test requiring the vehicle or your Plex library. Nothing pending is presented as passed.", Body))
    story.append(PageBreak())

    for title, paras in SEC:
        story.append(P(title, H1)); story.append(HLine(W, LINE, 0.7, 2)); story.append(Spacer(1, 1.2))
        for para in paras:
            story.append(P(para))

    story.append(PageBreak())
    story.append(P("VISUAL IMPLEMENTATION EVIDENCE", H1)); story.append(HLine(W, LINE, 0.7, 2)); story.append(Spacer(1, 2 * mm))
    pair("s033-uss-segmented-1280x900.png", "USS-A segmented control replacing a native select",
         "s033-uss-popup-1280x900.png", "USS-B application-rendered selection popup")
    pair("s033-uss-search-1280x900.png", "USS-C searchable panel filtering a long list",
         "s033-uss-tesla-1180x919.png", "USS at the 1180×919 Tesla compact viewport")
    pair("s033-compact-enlarged-1920x1140.png", "Enlarged compact trailer (1152×701) at 1920×1140",
         "s033-fullscreen-controls-1920x1140.png", "Fullscreen mode with full media controls")
    shot("s033-compact-restored-1920x1140.png", "Restored compact trailer — muted, looping, playing")
    pair("s032-gadgets-1920x1140.png", "Modular dashboard at 1920×1140 (speed-only dial plus independent gadgets)",
         "s032-gadgets-1180x919.png", "Same dashboard at 1180×919")
    story.append(Spacer(1, 2 * mm))
    story.append(P("Viewport images are simulated browser viewports on the Main PC, not photographs of a physical Tesla screen. Media shown is the local test fixture; it is not presented as evidence of official library playback.", Small))

build_story()
doc.build(story, canvasmaker=NC)
print("SUCCESS:", OUT, "| sections:", len(SEC))
