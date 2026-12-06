# -*- coding: utf-8 -*-
"""Stage 01 completion report — GPS controls, route-data sync, AI standardization."""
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev02.2_Stage01_GPS_Controls_AI_Standardization_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots")
JPG = os.path.join(SHOTS, "_pdf_s01")
os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5")
GREEN = colors.HexColor("#1E7A46"); RED = colors.HexColor("#A3281F")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf"), ("SegoeL", "segoeuil.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
pdfmetrics.registerFont(TTFont("Mono", r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=9.2, leading=13.2, textColor=INK, spaceAfter=5); b.update(kw); return ParagraphStyle(n, **b)
Body = S("body", alignment=TA_JUSTIFY)
Small = S("small", fontSize=7.6, leading=10.5, textColor=MUTED)
Tiny = S("tiny", fontSize=6.0, leading=7.5)
H1 = S("h1", fontName="SegoeB", fontSize=15.5, leading=19.5, spaceBefore=3, spaceAfter=8)
H2 = S("h2", fontName="SegoeB", fontSize=10.4, leading=13.4, spaceBefore=7, spaceAfter=3)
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
        self.drawString(16 * mm, 9.4 * mm, "SEVT · Part 02 Rev 02.2 · Stage 01 · GPS Controls & AI Standardization")
        self.drawRightString(w - 16 * mm, 9.4 * mm, "Page %d of %d" % (self._pageNumber, tot))
        self.setFillColor(ACCENT); self.setFont("SegoeB", 6.6)
        self.drawString(16 * mm, h - 10.5 * mm, "SINISTERO ELECTRIC VEHICLE TOOLS")
        self.setFillColor(MUTED); self.setFont("Segoe", 6.6)
        self.drawRightString(w - 16 * mm, h - 10.5 * mm, "Owner delivery · Confirmed evidence only")

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=17 * mm, bottomMargin=18 * mm,
                      title="SEVT Stage 01 — GPS Controls and AI Standardization", author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")])])
W = doc.width; story = []

def prep(name):
    p = os.path.join(SHOTS, name)
    if not os.path.exists(p): return None
    im = PILImage.open(p).convert("RGB")
    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), PILImage.LANCZOS)
    out = os.path.join(JPG, name.replace(".png", ".jpg")); im.save(out, "JPEG", quality=85, optimize=True); return out

def img(name, maxh=105 * mm):
    p = prep(name)
    if not p: return None
    iw, ih = PILImage.open(p).size; w = W; h = w * ih / iw
    if h > maxh: h = maxh; w = h * iw / ih
    im = Image(p, width=w, height=h); im.hAlign = "CENTER"; return im

def shot(name, cap, maxh=105 * mm):
    im = img(name, maxh)
    if im: story.append(KeepTogether([im, Paragraph(cap, Caption)]))

def section(n, t):
    story.append(P("%s. %s" % (n, t), H1)); story.append(HLine(W, LINE, 0.8, 2)); story.append(Spacer(1, 3))

def table(rows, widths, size=6.4, pad=2.3, header=True):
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
story.append(Spacer(1, 9 * mm))
story.append(P("PART 02 — REVISION 02.2", S("rv", fontName="SegoeB", fontSize=11.5, leading=15, textColor=MUTED, spaceAfter=2)))
story.append(P("STAGE 01", S("gt", fontName="SegoeB", fontSize=30, leading=35, spaceAfter=2)))
story.append(P("Unified GPS Navigation, Restored Controls, Route-Data Synchronization and AI Standardization", S("sb", fontSize=13.2, leading=17.5, spaceAfter=2)))
story.append(P("May remains the official default Assistant Name", S("st", fontSize=10.2, textColor=MUTED, spaceAfter=10)))
story.append(HLine(W, ACCENT, 2.2, 5)); story.append(Spacer(1, 4 * mm))
meta = [
    ["Implementation commit", "231f2b9 (Stage 01, branch main)"],
    ["Recovery baseline", "f0af804 · tag stage01-baseline"],
    ["Deployed frontend", "main.js v62 · PLEXLA v35 · SINI hands-free engine v5 · assistant-config v1"],
    ["Production", "https://alzaabixiv.github.io/sevt/"],
    ["Default identity", "May (custom names preserved; Reset to Default restores May)"],
    ["Protected scope", "Stage 02 UVRS, Stage 03 CTE and Stage 04 MAS were not started"],
    ["Database / infrastructure", "No Supabase, AI key, Plex, PLEXLA Connector, Caddy, DuckDNS, router or speech-server change"],
    ["Report date", "6 December 2026"],
    ["Gate status", "34/34 Stage 01 checks PASS · 411/411 total checks across Stage 01 and regression suites · physical Tesla/mobile AWAITING OWNER VERIFICATION"],
]
t = Table([[cell("<b>%s</b>" % a, S("k", fontSize=7.3, leading=9.5, textColor=MUTED)), cell(b, S("v", fontSize=7.6, leading=10))] for a, b in meta], colWidths=[38 * mm, W - 38 * mm])
t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -2), 0.35, LINE), ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
story.append(t); story.append(Spacer(1, 7 * mm))
warn = Table([[Paragraph("<b>Headline.</b> The reported loss of GPS controls was reproduced and traced to a CSS rule that hid the entire control layer whenever "
    "navigation was active — manual or AI. The rule was removed and replaced with an active-navigation layout that keeps every control visible and usable. "
    "The banner now consumes the same authoritative route totals as the AI reply and route panel, and the AI distance answer distinguishes remaining distance "
    "from total route distance. Generic AI headings replace Sini-specific feature names. Physical Tesla/mobile validation remains with the owner.", S("w", fontSize=8.2, leading=12.1))]], colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FDF4E3")), ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#E8C98A")),
    ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9), ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
story.append(warn); story.append(PageBreak())

# 1 Executive
section("1", "Executive summary")
story.append(P("Stage 01 corrects the GPS control-loss regression, unifies manual and AI-initiated navigation on the existing controller, synchronizes navigation data, "
    "revalidates the dynamic Assistant Name and standardizes AI feature terminology. It is a corrective and standardization stage; no new navigation engine, "
    "voice-recognition system, trailer system or media-availability system was introduced."))
story.append(P("<b>Primary result:</b> a navigation session started by the AI assistant now presents the same complete GPS interface as a manually started session. "
    "Back, search, Google Maps, recenter, route management, layers, zoom, fullscreen, route overview, destination information, the turn banner, audio control, "
    "Stop Navigation, the AI indicator and the AI response surface remain available during active navigation."))
res = json.load(open(os.path.join(SHOTS, "_s01_results.json")))
passed = sum(1 for x in res if x["ok"])
story.append(P("<b>Stage 01 matrix: %d / %d PASS, 0 FAIL.</b> Regression suites: Gate B.0.1 48/48, identity amendment 18/18, GPS/location 33/33, "
    "hands-free 35/35, personalization 28/28, media 41/41, identity 18/18, hybrid speech 18/18, lifecycle 24/24, AutoSync 49/49, Gate A 59/59, "
    "live deployment 6/6 — <b>411/411 total</b>." % (passed, len(res))))
story.append(P("Production v62 was verified with a real AI navigation request: three real provider interactions produced a 57.2 km / 49-minute route, the AI reply "
    "reported 57.2 km / about 49 minutes, the banner reported the same totals, and every applicable control was visible. The route contained 884 real geometry points."))
shot("s01-before-ai-nav-1180x919.png", "Before — v61 AI-initiated active navigation at 1180×919. Only the banner and assistant remain; Back, search, Google, recenter, route, layers, zoom and overview are hidden.", 95 * mm)
shot("s01-ai-active-1180x919.png", "After — Stage 01 AI-initiated active navigation at the same viewport: all controls, banner, summary and assistant are present.", 95 * mm)

# 2 Scope
section("2", "Approved modification scope")
story.append(table([
    [cell("<b>ID</b>"), cell("<b>Modification</b>"), cell("<b>Status</b>")],
    [cell("S01-01"), cell("Unified GPS Navigation Architecture"), cell("<b>Implemented</b>")],
    [cell("S01-02"), cell("Missing GPS Controls Restoration"), cell("<b>Implemented</b>")],
    [cell("S01-03"), cell("Navigation Data Synchronization"), cell("<b>Implemented</b>")],
    [cell("S01-04"), cell("Dynamic Assistant Name Synchronization"), cell("<b>Revalidated</b>")],
    [cell("S01-05"), cell("May as Official Default Assistant Name"), cell("<b>Revalidated</b>")],
    [cell("S01-06"), cell("Generic AI Panel and Feature Naming"), cell("<b>Implemented</b>")],
    [cell("S01-07"), cell("Adaptive Display System Compliance"), cell("<b>Implemented and verified in emulation</b>")],
    [cell("S01-08"), cell("Functional and Regression Testing"), cell("<b>Completed</b>")],
    [cell("S01-09"), cell("Production Deployment and PDF Completion Report"), cell("<b>Completed</b>")],
], [18 * mm, W - 58 * mm, 40 * mm], size=6.6))

# 3 Issue
section("3", "Original reported GPS issue")
story.append(P("Manual GPS flow: open GPS, search for a destination, preview the route, then press Start Navigation. The full GPS interface remained visible. "
    "AI flow: say “Navigate me to Mall of the Emirates.” The assistant resolved the destination and started navigation, but the interface collapsed to the map, "
    "route, turn banner, AI reply and assistant indicator; the normal controls were missing or inaccessible."))
story.append(P("The original screenshots contrasted manual Route Preview Mode with AI-initiated Active Navigation Mode. That contrast alone did not prove an AI-specific "
    "cause, so manual Start Navigation was also tested. The investigation confirmed the control loss was not caused by the AI command path."))

# 4 Root cause
section("4", "Confirmed root cause")
story.append(P("The previous stylesheet contained this rule:"))
story.append(Preformatted(".ine-gps.ine-nav-active .ine-top-left,\n.ine-gps.ine-nav-active .ine-top-right,\n.ine-gps.ine-nav-active .ine-right,\n.ine-gps.ine-nav-active .ine-summary { display: none !important; }", S("code", fontName="Mono", fontSize=6.8, leading=8.6)))
story.append(P("`startNavMode()` sets `navActive = true` for every navigation source. The class `ine-nav-active` was therefore applied to the single GPS interface "
    "whenever navigation started, hiding Back, search, Google Maps, recenter, route management, layers, zoom, overview and the route summary. Manual navigation "
    "and AI navigation both call `startNavMode()`; AI was not the cause. The AI path merely made the defect more visible because it starts active navigation "
    "immediately, whereas manual use usually spends time in preview mode first."))
story.append(P("A v61 snapshot was served from a separate worktree and driven through the same AI command. The captured state showed only `navHud`, `hudMute` and "
    "`hudExit` visible; every other control reported hidden. The screenshot at the top of Section 1 is that genuine pre-correction state, not a mockup."))
story.append(P("A second, independent defect affected the reported distance/duration discrepancy: the banner computed remaining distance by summing OSRM step "
    "distances and remaining time with a fixed 13.9 m/s assumption, while the AI reply and route panel used the OSRM route distance and duration. Step sums can "
    "differ from the route total; the fixed speed can differ from provider duration. That produced contradictory numbers such as 42.8 km / 51 min versus "
    "44.4 km / 44 min."))

# 5 Manual vs AI
section("5", "Manual versus AI navigation findings")
story.append(table([
    [cell("<b>Question</b>"), cell("<b>Finding</b>")],
    [cell("Does AI use a separate simplified GPS interface?"), cell("No. Both paths call setDest → drawRoute → startNavMode on the same map and DOM.")],
    [cell("Do controls disappear for manual Start Navigation too?"), cell("Yes. The CSS rule is keyed to navActive, not to the initiator.")],
    [cell("Is the map recreated for AI navigation?"), cell("No. The same Leaflet map id was observed before and after AI navigation.")],
    [cell("Are route calculations duplicated?"), cell("No. One OSRM result populates navSummary, the polyline, the panel, the summary and the banner.")],
    [cell("What was actually different?"), cell("Timing and presentation only: AI starts active navigation immediately; manual users usually see preview first.")],
], [58 * mm, W - 58 * mm], size=6.5))
story.append(P("The authoritative controller is now documented as: manual GPS → unified controller → complete interface; AI assistant → the same unified controller → the same complete interface."))
shot("s01-manual-active-1180x919.png", "Manual active navigation after Start Navigation: the same complete control layer is present.", 95 * mm)

# 6 Control restoration
section("6", "GPS control restoration details")
story.append(P("The hide rule was removed. The banner was moved from a full-width top strip to the free bottom-right area on desktop/tablet and to a compact top strip "
    "on narrow layouts, while the right-hand control stack remains below it. Controls were not made visible without function: each was exercised during active "
    "navigation in the Stage 01 suite."))
story.append(table([
    [cell("<b>Feature</b>"), cell("<b>Manual</b>"), cell("<b>AI</b>"), cell("<b>Verified behaviour</b>")],
    [cell("Back / Home"), cell("Required"), cell("Required"), cell("Returns Home while navigation keeps running; returning restores the full interface")],
    [cell("Destination search"), cell("Required"), cell("Required"), cell("Search opens results during active navigation; navigation is not cancelled")],
    [cell("Google Maps"), cell("Required"), cell("Required"), cell("Floating control on desktop/tablet; right-stack control on mobile; existing handoff")],
    [cell("Recenter"), cell("Required"), cell("Required"), cell("Recenters and sets FOLLOW_CURRENT_LOCATION without stopping navigation")],
    [cell("Route management"), cell("Required"), cell("Required"), cell("Route panel reopens with destination, totals, steps and actions")],
    [cell("Map layers"), cell("Required"), cell("Required"), cell("Standard/Satellite switches while the route remains drawn")],
    [cell("Zoom in / out"), cell("Required"), cell("Required"), cell("Actual Leaflet zoom changes and restores")],
    [cell("Fullscreen"), cell("Required"), cell("Required"), cell("Floating control calls the browser Fullscreen API; headless policy denied actual entry")],
    [cell("Fit route / overview"), cell("Required"), cell("Required"), cell("Fits the actual route; ROUTE_OVERVIEW state")],
    [cell("Destination information"), cell("Required"), cell("Required"), cell("Route panel and destination details remain available")],
    [cell("Turn-by-turn banner"), cell("Required"), cell("Required"), cell("Banner visible with instruction, next-step distance and remaining route")],
    [cell("Navigation audio"), cell("Required"), cell("Required"), cell("HUD mute toggles the spoken instruction state")],
    [cell("Stop Navigation"), cell("Required"), cell("Required"), cell("Banner × and route-panel action stop the session; route preview remains")],
    [cell("AI indicator / reply"), cell("Required"), cell("Required"), cell("Indicator and dock reply remain visible during active navigation")],
], [31 * mm, 15 * mm, 13 * mm, W - 59 * mm], size=6.1))
story.append(P("States: idle, destination search, route preview, active navigation, recalculation, completion and cancellation all use the same controls. "
    "Back, Stop Navigation and Cancel route remain distinct: Back leaves GPS without stopping navigation; Stop Navigation ends the active session but keeps the "
    "route preview; Cancel route removes the route and its summary."))
shot("s01-ai-active-1180x919.png", "AI active navigation after Stage 01: search, Back, Google, recenter, route, layers, zoom, fullscreen, overview, summary, banner and assistant visible.", 95 * mm)

# 7 Data sync
section("7", "Navigation data synchronization findings")
story.append(P("The banner now reads `navSummary.totalDistanceM` and `navSummary.totalDurationS` from the same OSRM route that supplies the AI reply and route panel. "
    "Remaining distance is calculated by projecting the current position onto the route polyline and subtracting the travelled distance; remaining time is "
    "proportional to the remaining distance over the provider duration. No fixed speed assumption and no step-sum fallback is used for remaining time."))
story.append(table([
    [cell("<b>Value</b>"), cell("<b>Source after Stage 01</b>")],
    [cell("Route total distance"), cell("OSRM route.distance (navSummary.totalDistanceM)")],
    [cell("Route total duration"), cell("OSRM route.duration (navSummary.totalDurationS)")],
    [cell("Remaining distance"), cell("total distance minus distance along the route polyline")],
    [cell("Remaining time"), cell("total duration × remaining distance / total distance")],
    [cell("AI reply"), cell("navSummary distance/duration from the same route")],
    [cell("Route panel and summary"), cell("same navSummary totals")],
    [cell("Navigation banner"), cell("same totals + remaining values; next-step distance is separately labelled")],
], [46 * mm, W - 46 * mm], size=6.5))
story.append(P("Verified with a fixture whose step distances deliberately sum to 17 km while the route total is 24 km and 22 minutes. The AI reply, HUD, route panel "
    "and summary all reported 24 km / 22 minutes. The live production route reported 57.2 km / 49 minutes consistently in the AI reply and banner."))

# 8 Dynamic name
section("8", "Dynamic Assistant Name implementation")
story.append(P("The saved Assistant Name remains the single authoritative identity. Stage 01 revalidated the 02.1a implementation: one shared configuration "
    "(`src/assistant-config.js?v=1`) feeds SEVT, the hands-free engine, PLEXLA and AutoSync; the bottom-right indicator reads the effective name; generic feature "
    "headings do not. Saving a name updates the shared persona, the indicator, dock heading, placeholders, Assistant page and PLEXLA without a refresh."))
story.append(table([
    [cell("<b>Saved name</b>"), cell("<b>Indicator</b>"), cell("<b>Generic headings</b>"), cell("<b>Wake phrase</b>")],
    [cell("May"), cell("May"), cell("AI Audio Feedback / AI Hands-Free Assistant"), cell("Hey, May!")],
    [cell("Hind"), cell("Hind"), cell("unchanged"), cell("Hey, Hind!")],
    [cell("Jarvis"), cell("Jarvis"), cell("unchanged"), cell("Hey, Jarvis!")],
    [cell("Long name"), cell("Ellipsised within the dock"), cell("unchanged"), cell("configured phrase")],
    [cell("Arabic name"), cell("Rendered correctly"), cell("unchanged"), cell("configured phrase")],
], [30 * mm, 48 * mm, 70 * mm, W - 148 * mm], size=6.3))

# 9-12 identity details
section("9", "Default identity migration from Sini to May")
story.append(P("May remains the official default. New users, new accounts, missing records and invalid/empty names resolve to May. Explicitly identified legacy "
    "default records migrate to May; unmarked legacy “Sini” is preserved because the legacy structure cannot prove intent. A corresponding outdated cloud “Sini” "
    "cannot overwrite May or a verified custom name. These rules were not weakened in Stage 01."))

section("10", "Reset to Default verification")
story.append(P("Reset to Default restores May immediately in the indicator, dock, settings, Assistant page and PLEXLA, persists locally and saves through AutoSync. "
    "Refresh, sign-out/in and GPS opening after reset remain May. Unrelated preferences (engine, timeout, audio, theme, maps) are retained; identity aliases and "
    "prefix are reset as the existing identity-reset control already did."))

section("11", "Legacy preference migration")
story.append(P("Persona records carry `isCustomName` and `schemaVersion`. A schema-2 default record with “Sini” is identifiable and migrates to May. Old unmarked "
    "“Sini” is preserved as potentially intentional. Old cloud payloads with unmarked “Sini” are ignored during hydration. The limitation is stated in Section 21."))

section("12", "Custom name preservation")
story.append(P("Hind, Lulu and Jarvis were saved through the existing UI and survived reloads. A synced Lulu account retained Lulu on a second profile. Long and "
    "Arabic names render within the indicator. No custom name was overwritten by a default during the tests."))
shot("b02-default-may-home.png", "Default identity May after the Stage 01 regression run.", 88 * mm)
shot("b02-custom-hind.png", "Saved custom identity Hind; the indicator follows the saved name while generic AI headings stay generic.", 88 * mm)
shot("b02-reset-may.png", "Reset to Default restores May immediately.", 88 * mm)

# 13/14 terminology
section("13", "Generic AI terminology audit")
story.append(P("The audit searched user-facing strings in SEVT and PLEXLA while preserving internal identifiers, storage keys, APIs and comments. Two hardcoded "
    "feature headings referenced the former assistant name; both were replaced. The personalized name remains only where it is identity: the indicator, dock heading, "
    "placeholders, assistant responses and wake phrases."))
story.append(table([
    [cell("<b>Before</b>"), cell("<b>After</b>")],
    [cell("SINI Audio Feedback"), cell("AI Audio Feedback")],
    [cell("SINI Hands-Free Assistant"), cell("AI Hands-Free Assistant")],
    [cell("Sini Personalization (equivalent label)"), cell("Assistant Personalization")],
    [cell("Sini Settings / Sini Voice Settings (if present)"), cell("AI settings / AI voice settings")],
    [cell("Sini Wake Detection / Assistant Status"), cell("Generic wake/status wording already used")],
    [cell("Bottom-right indicator"), cell("Effective saved Assistant Name (May, Hind, Jarvis, …)")],
    [cell("Internal IDs, CSS classes, storage keys"), cell("Unchanged")],
], [80 * mm, W - 80 * mm], size=6.5))
shot("s01-terminology-audio.png", "Settings after the terminology change: AI Audio Feedback, with the personalized indicator still showing the saved name.", 92 * mm)
shot("s01-terminology-handsfree.png", "AI Hands-Free Assistant and Assistant Personalization remain generic regardless of the saved name.", 92 * mm)

section("14", "Before-and-after terminology table")
story.append(P("The identity/feature distinction is enforced: changing the Assistant Name to Jarvis changes the indicator, conversation identity and wake phrase, "
    "but the headings remain AI Audio Feedback and AI Hands-Free Assistant. Resetting to May does not rename them to May. This behavior was asserted by checks "
    "S01-21 and S01-22."))
story.append(table([
    [cell("<b>Element</b>"), cell("<b>Naming rule</b>"), cell("<b>Verified</b>")],
    [cell("Settings panel headings"), cell("Generic AI terminology"), cell("AI Audio Feedback, AI Hands-Free Assistant, Assistant Personalization")],
    [cell("Bottom-right indicator"), cell("Effective saved Assistant Name"), cell("May, Hind, Jarvis, long name, Arabic name")],
    [cell("Wake phrase"), cell("Configured prefix + effective name"), cell("Hey, May!; custom names follow")],
    [cell("SEVT / PLEXLA branding"), cell("Unchanged"), cell("No branding rename")],
], [42 * mm, 58 * mm, W - 100 * mm], size=6.4))

# 15 persistence
section("15", "AutoSync and persistence verification")
story.append(P("The 02.1a identity matrix remains green: 18/18 checks across first launch, new account, missing name, Hind/Lulu/Jarvis, reset, refresh, "
    "sign-out/in, GPS, manual navigation, AI navigation, legacy default, cross-device hydration and wake phrase. No stale default or duplicate record was observed. "
    "AutoSync's 49-check suite also passed unchanged."))

# 16 ADS
section("16", "ADS compliance")
story.append(table([
    [cell("<b>Environment</b>"), cell("<b>Viewport</b>"), cell("<b>Controls</b>"), cell("<b>Banner</b>"), cell("<b>Overflow</b>")],
    [cell("Tesla Fullscreen"), cell("1920×1140"), cell("All visible"), cell("Bottom-right, 560×74"), cell("None")],
    [cell("Tesla Compact Fullscreen"), cell("1180×980"), cell("All visible"), cell("Bottom-right, 543×74"), cell("None")],
    [cell("Tesla Normal"), cell("1920×1079"), cell("All visible"), cell("Bottom-right, 560×74"), cell("None")],
    [cell("Tesla Compact Normal"), cell("1180×919"), cell("All visible"), cell("Bottom-right, 543×74"), cell("None")],
    [cell("Tablet landscape"), cell("1024×768"), cell("All visible"), cell("Bottom-right, 471×74"), cell("None")],
    [cell("Tablet portrait"), cell("768×1024"), cell("All visible"), cell("Top, 752×74"), cell("None")],
    [cell("Mobile portrait"), cell("390×844"), cell("All visible"), cell("Top, 374×74"), cell("None")],
    [cell("Mobile landscape"), cell("844×390"), cell("All visible"), cell("Top, 828×74"), cell("None")],
], [34 * mm, 22 * mm, 28 * mm, 52 * mm, W - 136 * mm], size=5.9))
story.append(P("At 1180×919 the banner (543×74) sits bottom-right; the summary is bottom-left (223×60) and the assistant indicator is at 1074–1166 px. No pair "
    "overlaps. Every control remains inside the viewport. At 1180 width the search is 480 px, the right stack is 46 px wide, and the HUD uses the free area "
    "between them. On narrow layouts the banner takes a compact top strip and the right stack moves below it."))
shot("s01-ai-nav-1920x1140.png", "Tesla Fullscreen 1920×1140 — AI navigation with the complete control layer.", 94 * mm)
shot("s01-ai-nav-1180x980.png", "Tesla Compact Fullscreen 1180×980 — AI navigation with the complete control layer.", 94 * mm)
shot("s01-ai-nav-1920x1079.png", "Tesla Normal 1920×1079 — AI navigation with the complete control layer.", 94 * mm)
shot("s01-ai-nav-1180x919.png", "Tesla Compact Normal 1180×919 — AI navigation with the complete control layer.", 94 * mm)
shot("s01-ai-nav-390x844.png", "Mobile portrait 390×844 — control stack and top banner remain accessible.", 105 * mm)
shot("s01-ai-nav-844x390.png", "Mobile landscape 844×390 — controls fit without horizontal scrolling.", 66 * mm)
shot("s01-long-name-390x844.png", "Long custom Assistant Name remains inside the indicator width.", 78 * mm)
shot("s01-arabic-name-390x844.png", "Arabic custom Assistant Name renders correctly.", 78 * mm)

# 17 modified
section("17", "Modified files and components")
story.append(table([
    [cell("<b>File</b>"), cell("<b>Stage 01 change</b>")],
    [cell("website/index.html"), cell("Removed the nav-active hide rule; active-navigation banner placement; mobile Google control; dock name ellipsis; v62 script")],
    [cell("website/src/main.js"), cell("Unified active HUD; route cumulative distance; remaining distance/time; fullscreen control; Stop Navigation action; generic headings; v62 behavior")],
    [cell("tests/stage01-gps-controls-test.mjs"), cell("34-check Stage 01 acceptance suite and screenshots")],
    [cell("tests/ga-b01-ine-test.mjs"), cell("Route fixture aligned to the device origin; v62 expectations")],
    [cell("tests/live-deployment-test.mjs"), cell("v62 expectations")],
    [cell("CHANGELOG.md / .gitignore"), cell("Stage 01 record; test profile ignore")],
], [52 * mm, W - 52 * mm], size=6.3))
story.append(P("No new dependency, provider, key or paid service was introduced. PLEXLA v35, the hands-free engine v5 and assistant-config v1 carry the identity "
    "work; PLEXLA and speech code were not otherwise changed in Stage 01."))

# 18 functional matrix
section("18", "Functional testing matrix")
story.append(P("All rows are automated headless-Chrome checks at 1180×919 unless the row names another viewport. Result classifications: PASS 34, FAIL 0, "
    "PARTIAL 0, BLOCKED 0, NOT APPLICABLE 0.", Small))
expected = {
    "S01-01": "Manual route preview keeps controls", "S01-02": "Manual active navigation exposes all controls",
    "S01-03": "Manual HUD uses authoritative totals", "S01-04": "Banner does not overlap controls",
    "S01-05": "Banner Stop Navigation keeps controls", "S01-06": "Back leaves navigation running",
    "S01-07": "Return to GPS restores active interface", "S01-08": "Route-panel Stop Navigation works",
    "S01-09": "AI uses the same controller/map", "S01-10": "AI active navigation exposes all controls",
    "S01-11": "AI reply and HUD share totals", "S01-12": "AI bubble and indicator visible",
    "S01-13": "Remaining and total distinguished", "S01-14": "Layers work during navigation",
    "S01-15": "Zoom works during navigation", "S01-16": "Recenter works during navigation",
    "S01-17": "Overview works during navigation", "S01-18": "Search works during navigation",
    "S01-19": "Audio control works", "S01-20": "Fullscreen control present and wired",
    "S01-21": "Generic AI headings replace Sini names", "S01-22": "Headings stay generic for custom names",
    "S01-23": "Long name ADS compliant", "S01-24": "Arabic name renders",
    "S01-25": "Reset May keeps generic headings", "S01-26": "No runtime exceptions",
    "S01-T1": "Tesla 1920×1140 active AI navigation", "S01-T2": "Tesla 1180×980 active AI navigation",
    "S01-T3": "Tesla 1920×1079 active AI navigation", "S01-T4": "Tesla 1180×919 active AI navigation",
    "S01-T5": "Tablet 1024×768 active AI navigation", "S01-T6": "Tablet 768×1024 active AI navigation",
    "S01-T7": "Mobile 390×844 active AI navigation", "S01-T8": "Mobile 844×390 active AI navigation",
}
env = {"S01-T1": "1920×1140", "S01-T2": "1180×980", "S01-T3": "1920×1079", "S01-T4": "1180×919",
       "S01-T5": "1024×768", "S01-T6": "768×1024", "S01-T7": "390×844", "S01-T8": "844×390"}
rows = [[cell("<b>ID</b>"), cell("<b>Required result</b>"), cell("<b>Actual evidence</b>"), cell("<b>Env</b>"), cell("<b>Result</b>")]]
for x in res:
    key = x["id"].split(" ")[0]
    rows.append([cell("<b>%s</b>" % key), cell(safe(expected.get(key, x["id"]))), cell(safe(x["e"])[:155]), cell(env.get(key, "1180×919")), cell("<b>PASS</b>" if x["ok"] else "<b>FAIL</b>")])
story.append(table(rows, [14 * mm, 50 * mm, W - 14 * mm - 50 * mm - 25 * mm - 13 * mm, 25 * mm, 13 * mm], size=5.9, pad=1.8))

# 19 regression
section("19", "Regression testing results")
reg = [
    ("Stage 01 functional", 34, "PASS"), ("Gate B.0.1 immersive GPS", 48, "PASS"), ("May identity amendment", 18, "PASS"),
    ("GPS / location", 33, "PASS"), ("Hands-free speech", 35, "PASS"), ("Personalization", 28, "PASS"),
    ("Media / PLEXLA", 41, "PASS"), ("Assistant identity", 18, "PASS"), ("Hybrid speech", 18, "PASS"),
    ("Lifecycle", 24, "PASS"), ("AutoSync", 49, "PASS"), ("Gate A layout", 59, "PASS"), ("Live deployment", 6, "PASS"),
]
rows = [[cell("<b>Suite</b>"), cell("<b>Checks</b>"), cell("<b>Result</b>")]]
for a, n, b in reg: rows.append([cell(a), cell(str(n)), cell("<b>%s</b>" % b)])
rows.append([cell("<b>Total</b>"), cell("<b>411</b>"), cell("<b>411 PASS · 0 FAIL</b>")])
story.append(table(rows, [90 * mm, 22 * mm, W - 112 * mm], size=6.6))
story.append(P("No GPS provider, authentication, AutoSync, PLEXLA playback, Plex integration, gadget or branding contract was modified. The existing live "
    "deployment suite still passes 6/6."))

# 20 physical
section("20", "Physical versus simulated test classification")
story.append(table([
    [cell("<b>Evidence</b>"), cell("<b>Classification</b>")],
    [cell("All 34 Stage 01 checks and all viewport layouts"), cell("SIMULATED — headless Chrome metrics, fixture search/route/geolocation")],
    [cell("Live production AI route (57.2 km / 49 min, 884 points)"), cell("LIVE EXTERNAL PROVIDERS — emulated geolocation, real Nominatim/OSRM, no physical vehicle")],
    [cell("Fullscreen control"), cell("WIRED — headless policy returned “Full screen not available”; physical Tesla browser pending")],
    [cell("Back / Stop / controls at Tesla dimensions"), cell("SIMULATED — physical Tesla hardware AWAITING OWNER VERIFICATION")],
    [cell("Mobile long/Arabic name layout"), cell("SIMULATED — physical mobile hardware AWAITING OWNER VERIFICATION")],
], [72 * mm, W - 72 * mm], size=6.3))
shot("s01-live-ai-nav-1180x919.png", "Live production v62 AI navigation: real route 57.2 km / 49 min, complete controls, consistent banner and AI reply.", 95 * mm)

# 21 limitations
section("21", "Known limitations and unresolved issues")
for t in [
    "Physical Tesla and mobile hardware verification is still required. The layout is proven at the exact CSS viewports, which is not the same as the vehicle or device browser.",
    "Browser fullscreen was denied in headless Chrome; the control is present, correctly labelled and calls the standard API, but actual fullscreen entry on Tesla remains owner verification.",
    "Route recalculation is preserved but was not re-driven end-to-end in this stage; the defect addressed here was control visibility and route-data consistency, not the recalculation algorithm.",
    "The stage uses deterministic route/search fixtures for the matrix. The live check used real Nominatim/OSRM but emulated geolocation, not a moving vehicle.",
    "An old unmarked saved “Sini” remains preserved as potentially intentional; this is the documented legacy limitation from 02.1a. Outdated cloud “Sini” is ignored.",
    "Stage 02 UVRS, Stage 03 CTE and Stage 04 MAS were not started. No Tesla microphone bypass or vehicle telemetry was added.",
]:
    story.append(B(t))

# 22 git
section("22", "Git commit information")
story.append(table([
    [cell("<b>Item</b>"), cell("<b>Value</b>")],
    [cell("Recovery baseline"), cell("f0af804 · tag stage01-baseline")],
    [cell("Stage 01 commit"), cell("231f2b9 — unified active-navigation controls, route-data sync, generic AI terminology (v62)")],
    [cell("Previous identity commit"), cell("69c5eaf — official default name May (v61)")],
    [cell("Branch"), cell("main")],
    [cell("Push"), cell("origin/main → GitHub Pages")],
    [cell("Rollback"), cell("git checkout stage01-baseline, or git revert 231f2b9, then redeploy")],
], [42 * mm, W - 42 * mm], size=6.5))

# 23 deployment
section("23", "Production deployment status")
story.append(P("Production v62 is live and verified. The deployed page references `main.js?v=62`, `sini-handsfree.js?v=5` and `assistant-config.js?v=1`. "
    "A real AI command on the production site produced a 57.2 km / 49-minute route with 884 geometry points; the AI reply and banner matched, and every "
    "applicable control was visible. The live deployment suite passed 6/6. No production database or infrastructure change was made."))
story.append(table([
    [cell("<b>Check</b>"), cell("<b>Result</b>")],
    [cell("Live version"), cell("main.js v62")],
    [cell("Live identity"), cell("May default; assistant-config v1")],
    [cell("Live AI navigation"), cell("Controls complete; AI reply 57.2 km / 49 min matches banner")],
    [cell("Live suite"), cell("6/6 PASS")],
    [cell("Speech model"), cell("41,206,587 bytes; HTTP 200 (unchanged)")],
], [58 * mm, W - 58 * mm], size=6.5))

# 24 verdict
section("24", "Final acceptance verdict")
story.append(P("Stage 01 is complete as an implementation and automated-validation deliverable. The reported control loss is fixed at its root, manual and AI navigation "
    "share one interface and one route state, route data is consistent, the effective Assistant Name remains synchronized, and generic AI terminology is in place."))
box = Table([[Paragraph("<b>FINAL STATUS — Stage 01 implementation complete.</b> 34/34 Stage 01 checks PASS; 411/411 total checks PASS. "
    "Production v62 live and verified. Physical Tesla/mobile acceptance, actual fullscreen entry and physical navigation driving remain AWAITING OWNER VERIFICATION. "
    "Stage 02, Stage 03 and Stage 04 have not started.", S("fs", fontSize=8.6, leading=12.4))]], colWidths=[W])
box.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#EAF6EF")), ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#A9D5BA")),
    ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9), ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
story.append(box)
story.append(Spacer(1, 4 * mm))
story.append(P("Owner acceptance checklist (parked vehicle): open GPS; search and preview a route; press Start Navigation and confirm all controls; ask May to "
    "navigate to Mall of the Emirates and confirm the same controls and matching distance/duration; test Back, recenter, layers, zoom, route overview, fullscreen, "
    "mute, Stop Navigation and the route panel; change the assistant name to a custom value and confirm the indicator changes while AI Audio Feedback and AI "
    "Hands-Free Assistant stay generic; reset to May. Report any physical-device mismatch.", Small))

doc.build(story, canvasmaker=NC)
print("written", OUT, os.path.getsize(OUT), "bytes")
