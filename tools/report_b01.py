# -*- coding: utf-8 -*-
"""Gate B.0.1 (INE immersive map foundation) completion report."""
import os, json
from xml.sax.saxutils import escape as xesc
from PIL import Image as PILImage, ImageDraw, ImageFont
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev02.1_GateB.0.1_INE_Immersive_Map_Foundation_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots")
JPG = os.path.join(SHOTS, "_pdf")
os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5"); SOFT = colors.HexColor("#F5F7FA")
GREEN = colors.HexColor("#1E7A46"); AMBER = colors.HexColor("#9A6200"); BLUE = colors.HexColor("#1F5C99"); RED = colors.HexColor("#A3281F")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf"), ("SegoeL", "segoeuil.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
pdfmetrics.registerFont(TTFont("Mono", r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=9.2, leading=13.2, textColor=INK, spaceAfter=5); b.update(kw); return ParagraphStyle(n, **b)
Body = S("body", alignment=TA_JUSTIFY)
Small = S("small", fontSize=7.6, leading=10.5, textColor=MUTED)
Tiny = S("tiny", fontSize=6.0, leading=7.6)
H1 = S("h1", fontName="SegoeB", fontSize=15.5, leading=19.5, spaceBefore=3, spaceAfter=8)
H2 = S("h2", fontName="SegoeB", fontSize=10.4, leading=13.4, spaceBefore=7, spaceAfter=3)
H3 = S("h3", fontName="SegoeB", fontSize=9.4, leading=12, textColor=ACCENT, spaceBefore=5, spaceAfter=2)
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
        self.drawString(16 * mm, 9.4 * mm, "SEVT · Part 02 Rev 02.1 · Gate B.0.1 · Immersive Navigation Experience")
        self.drawRightString(w - 16 * mm, 9.4 * mm, "Page %d of %d" % (self._pageNumber, tot))
        self.setFillColor(ACCENT); self.setFont("SegoeB", 6.6)
        self.drawString(16 * mm, h - 10.5 * mm, "SINISTERO ELECTRIC VEHICLE TOOLS")
        self.setFillColor(MUTED); self.setFont("Segoe", 6.6)
        self.drawRightString(w - 16 * mm, h - 10.5 * mm, "Owner delivery · Confirmed evidence only")

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=17 * mm, bottomMargin=18 * mm,
                      title="SEVT Gate B.0.1 — INE Immersive Map Foundation", author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")])])
W = doc.width; story = []

def prep(name):
    p = os.path.join(SHOTS, name)
    if not os.path.exists(p): return None
    im = PILImage.open(p).convert("RGB")
    if im.width > 1400:
        im = im.resize((1400, round(im.height * 1400 / im.width)), PILImage.LANCZOS)
    out = os.path.join(JPG, name.replace(".png", ".jpg"))
    im.save(out, "JPEG", quality=85, optimize=True)
    return out

def img(name, maxh=110 * mm):
    p = prep(name)
    if not p: return None
    iw, ih = PILImage.open(p).size
    w = W; h = w * ih / iw
    if h > maxh: h = maxh; w = h * iw / ih
    im = Image(p, width=w, height=h); im.hAlign = "CENTER"
    return im

def shot(name, cap, maxh=110 * mm):
    im = img(name, maxh)
    if im: story.append(KeepTogether([im, Paragraph(cap, Caption)]))

def section(l, t):
    story.append(P("%s. %s" % (l, t), H1)); story.append(HLine(W, LINE, 0.8, 2)); story.append(Spacer(1, 3))

def table(rows, widths, header=True, size=6.4, pad=2.4, zebra=True):
    t = Table(rows, colWidths=widths, repeatRows=1 if header else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 3),
          ("RIGHTPADDING", (0, 0), (-1, -1), 3), ("TOPPADDING", (0, 0), (-1, -1), pad),
          ("BOTTOMPADDING", (0, 0), (-1, -1), pad), ("LINEBELOW", (0, 0), (-1, -1), 0.35, LINE)]
    if header:
        st += [("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEF1F5")), ("LINEABOVE", (0, 0), (-1, 0), 0.6, LINE)]
    if zebra:
        for i in range(1, len(rows)):
            if i % 2 == 0: st.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor("#FAFBFC")))
    t.setStyle(TableStyle(st)); return t

def kv_table(rows):
    t = Table([[cell("<b>%s</b>" % safe(a), S("k", fontSize=7.3, leading=9.5, textColor=MUTED)), cell(b, S("v", fontSize=7.6, leading=10))] for a, b in rows],
              colWidths=[38 * mm, W - 38 * mm])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -2), 0.35, LINE),
                           ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    return t

# ---------------- architecture diagram ----------------
def diagram():
    Wd, Hd = 1600, 900
    bg = (11, 14, 18); box = (22, 28, 36); line = (60, 70, 82); txt = (238, 242, 246); mut = (150, 160, 172); acc = (240, 168, 32); blue = (46, 168, 255)
    im = PILImage.new("RGB", (Wd, Hd), bg); d = ImageDraw.Draw(im)
    def fnt(sz, bold=False):
        return ImageFont.truetype(r"C:/Windows/Fonts/" + ("segoeuib.ttf" if bold else "segoeui.ttf"), sz)
    def rbox(x, y, w, h, title, sub, col=line):
        d.rounded_rectangle([x, y, x + w, y + h], 18, fill=box, outline=col, width=2)
        d.text((x + 18, y + 14), title, font=fnt(26, True), fill=txt)
        yy = y + 50
        for ln in sub:
            d.text((x + 18, yy), ln, font=fnt(20), fill=mut); yy += 27
    def arrow(x1, y1, x2, y2, col=acc):
        d.line([x1, y1, x2, y2], fill=col, width=3)
        import math
        a = math.atan2(y2 - y1, x2 - x1); L = 14
        d.polygon([(x2, y2), (x2 - L * math.cos(a - 0.45), y2 - L * math.sin(a - 0.45)), (x2 - L * math.cos(a + 0.45), y2 - L * math.sin(a + 0.45))], fill=col)
    d.text((40, 30), "SEVT INE — Gate B.0.1 runtime architecture", font=fnt(34, True), fill=txt)
    d.text((40, 74), "The map is the application. Controls, panels and the assistant float above one persistent Leaflet instance.", font=fnt(20), fill=mut)
    rbox(40, 150, 360, 170, "Tesla browser", ["1180×919 / 1180×980", "1920×1079 / 1920×1140", "primary target: Compact"], acc)
    rbox(40, 370, 360, 140, "Main PC browser", ["Desktop and tablet profiles", "1920×1080 · 1024×768", "768×1024"], line)
    rbox(40, 560, 360, 140, "Mobile phone", ["390×844 portrait", "844×390 landscape", "bottom-sheet panels"], line)
    rbox(500, 150, 610, 330, "SEVT frontend (main.js v61)", ["ine-gps  → full-viewport container", "ine-map  → #mapCanvas (Leaflet 1.9.4)", "ine-overlays → search · stacks · panels", "Sliding panel: results / destination / route / layers", "Recenter · follow state · route overview", "Global assistant dock (May)"], acc)
    rbox(500, 540, 610, 180, "State separation", ["Map state: center · zoom · layer · dest · route · follow", "Request generations reject stale search/route replies", "Panel open/close never resizes or recreates the map"], line)
    rbox(1210, 150, 330, 150, "OpenStreetMap", ["standard raster tiles"], blue)
    rbox(1210, 330, 330, 150, "Esri World Imagery", ["satellite raster tiles"], blue)
    rbox(1210, 510, 330, 150, "Nominatim", ["destination search (limit 6)"], blue)
    rbox(1210, 690, 330, 130, "OSRM + geolocation", ["route geometry · device fix"], blue)
    arrow(400, 235, 500, 235); arrow(400, 440, 500, 440); arrow(400, 630, 500, 630)
    arrow(1110, 210, 1210, 210); arrow(1110, 300, 1210, 380); arrow(1110, 390, 1210, 560); arrow(1110, 430, 1210, 720)
    d.text((40, 830), "No new paid provider. No vehicle telemetry. No S3XY Commander integration. No camera modes in this gate.", font=fnt(19), fill=mut)
    p = os.path.join(SHOTS, "_b01_architecture.png"); im.save(p); return p

ARCH = diagram()

# ---------------- cover ----------------
logo = os.path.join(ROOT, "website", "assets", "branding", "sevt", "sevt-logo-header.png")
if os.path.exists(logo):
    li = PILImage.open(logo); lw = 84 * mm; lh = lw * li.height / li.width
    im = Image(logo, width=lw, height=lh); im.hAlign = "LEFT"; story.append(im)
story.append(Spacer(1, 9 * mm))
story.append(P("PART 02 — REVISION 02.1", S("rv", fontName="SegoeB", fontSize=11.5, leading=15, textColor=MUTED, spaceAfter=2)))
story.append(P("Gate B.0.1", S("gt", fontName="SegoeB", fontSize=26, leading=31, spaceAfter=2)))
story.append(P("Immersive Map Foundation, Floating Controls &amp; Intelligent Overlay System", S("sb", fontSize=13.5, leading=18, spaceAfter=2)))
story.append(P("Immersive Navigation Experience (INE) — Implementation and Acceptance Report", S("st", fontSize=10.2, textColor=MUTED, spaceAfter=2)))
story.append(P("Amendment 02.1a — Official AI Assistant Name: May", S("am", fontName="SegoeB", fontSize=9.2, textColor=ACCENT, spaceAfter=10)))
story.append(HLine(W, ACCENT, 2.2, 5)); story.append(Spacer(1, 4 * mm))
story.append(kv_table([
    ["Implementation commits", "762c242 (Gate B.0.1) · abd1c54 (recenter fix, v60) · 69c5eaf (May amendment, v61)"],
    ["Recovery baseline", "efefd4c · tag gate-b0.1-baseline"],
    ["Deployed frontend", "main.js v61 · PLEXLA v35 · SINI hands-free engine v5 · assistant-config v1"],
    ["Production", "https://alzaabixiv.github.io/sevt/"],
    ["Speech server", "v2.0.0 package prepared; NOT installed on the Media PC — untouched"],
    ["Database / infrastructure", "Supabase hambdrilihbarknynxic · Plex · PLEXLA Connector · Caddy · DuckDNS — unchanged"],
    ["Report date", "5 December 2026"],
    ["Gate status", "66 / 66 automated checks PASS (48 Gate B.0.1 + 18 identity amendment) · physical Tesla and mobile checks AWAITING OWNER VERIFICATION"],
]))
story.append(Spacer(1, 7 * mm))
warn = Table([[Paragraph("<b>What this report proves — and what it does not.</b> Gate B.0.1 was implemented and deployed as main.js v60; the authorized May amendment then shipped as v61. "
    "The automated matrix passed 48/48 for the map gate and 18/18 for the May identity amendment in headless Chrome at all required viewports. A separate live check against the production site returned three real "
    "Nominatim results for “Mall of the Emirates”, loaded 25/25 map tiles, and recentered exactly on the emulated device fix (25.4052, 55.5136). "
    "The automated route and geolocation responses are deterministic fixtures; viewport emulation is not physical Tesla testing. No advanced camera mode, "
    "active navigation engine, traffic service, or vehicle telemetry was added in this gate.", S("w", fontSize=8.2, leading=12.1))]], colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FDF4E3")), ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#E8C98A")),
    ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9), ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
story.append(warn); story.append(PageBreak())

# ---------------- contents ----------------
story.append(P("Contents", H1))
toc = [("A", "Executive summary"), ("B", "Previous baseline and recovery checkpoint"), ("C", "Owner-authorized design requirements"),
       ("D", "Existing GPS architecture audit"), ("E", "Previous versus updated layout"), ("F", "Full-viewport map architecture"),
       ("G", "Floating controls"), ("H", "Destination search"), ("I", "Sliding overlay-panel architecture"), ("J", "Panel lifecycle and state"),
       ("K", "Current location and recentering"), ("L", "Supported following behaviour"), ("M", "Route calculation and route overview"),
       ("N", "Map-layer functionality"), ("O", "Google Maps handoff"), ("P", "Global assistant integration"), ("Q", "ADS and responsive layouts"),
       ("R", "Accessibility verification"), ("S", "Map lifecycle and performance"), ("T", "Acceptance matrix — 48 tests"), ("U", "End-to-end scenarios"),
       ("V", "Modified files and dependencies"), ("W", "Git commits and production deployment"), ("X", "Security and regression"),
       ("Y", "Future camera-renderer recommendation"), ("Z", "Known limitations and final gate status"), ("AA", "Owner acceptance checklist"),
       ("AB", "Updated INE roadmap"), ("AC", "Official default Assistant Name: May"), ("AD", "Centralized default configuration"),
       ("AE", "Legacy preference migration"), ("AF", "Existing custom name preservation"), ("AG", "Reset to Default"),
       ("AH", "Persistence and AutoSync results"), ("AI", "Wake-word regression"), ("AJ", "Before-and-after evidence"),
       ("AK", "Known limitations and unresolved migration issues")]
tt = Table([[Paragraph("<b>%s</b>" % a, S("ta", fontSize=9, textColor=ACCENT)), Paragraph(b, S("tb", fontSize=9))] for a, b in toc], colWidths=[12 * mm, W - 12 * mm])
tt.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.3, LINE),
                        ("TOPPADDING", (0, 0), (-1, -1), 2.7), ("BOTTOMPADDING", (0, 0), (-1, -1), 2.7), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
story.append(tt); story.append(PageBreak())

# ---------------- A ----------------
section("A", "Executive summary")
story.append(P("Gate B.0.1 converts SEVT GPS from a conventional page containing a map into a dedicated immersive navigation application. "
    "The map now fills the entire available browser viewport, all navigation controls float above it, and the standard SEVT header and tab strip are "
    "removed while GPS is open, replaced by a compact floating Back/Home control. No permanent toolbar or sidebar consumes map width."))
story.append(P("The interface uses one persistent Leaflet 1.9.4 map instance. Search results, destination details, route information and map-layer "
    "selection are presented in a sliding overlay panel that never resizes the map. A functional recenter control obtains the device’s own location, "
    "restores camera following, and coordinates correctly with manual exploration and route overview. Existing OpenStreetMap and Esri imagery, "
    "Nominatim search, OSRM routing, Google Maps handoff and the global assistant (now May by default) are preserved."))
res = json.load(open(os.path.join(SHOTS, "_b01_results.json")))
passed = sum(1 for x in res if x["ok"])
story.append(P("<b>Gate result: %d / %d automated checks PASS, 0 FAIL.</b>" % (passed, len(res)), S("lead", fontSize=10.4, leading=14.5, spaceBefore=2, spaceAfter=5)))
story.append(table([
    [cell("<b>Group</b>"), cell("<b>Scope</b>"), cell("<b>Checks</b>"), cell("<b>Result</b>")],
    [cell("A · IM01–IM06"), cell("Full-viewport map, no chrome, no scrolling"), cell("6"), cell("<b>PASS</b>")],
    [cell("B · FC01–FC06"), cell("Floating controls, zoom, layers, reduced mode, attribution"), cell("6"), cell("<b>PASS</b>")],
    [cell("C · OP01–OP06"), cell("Results / destination / route overlays and dismissal"), cell("6"), cell("<b>PASS</b>")],
    [cell("D · CL01–CL06"), cell("Device location, recenter, following, overview, failure"), cell("6"), cell("<b>PASS</b>")],
    [cell("E · RT01–RT06"), cell("Real search, ambiguity, routing, collapse, cancel, Google"), cell("6"), cell("<b>PASS</b>")],
    [cell("F · AI01–AI06"), cell("Assistant access, Open GPS, navigate, identity, docking"), cell("6"), cell("<b>PASS</b>")],
    [cell("G · AD01–AD06"), cell("Four Tesla profiles, desktop, tablet, mobile, keyboard"), cell("6"), cell("<b>PASS</b>")],
    [cell("H · RG01–RG06"), cell("Map identity, watchers, credentials, PLEXLA, versions, errors"), cell("6"), cell("<b>PASS</b>")],
], [30 * mm, W - 78 * mm, 20 * mm, 28 * mm], size=6.6))
story.append(Spacer(1, 2 * mm))
story.append(P("<b>Independent live verification (production).</b> The deployed v61 page filled 1180×919 exactly, removed the header, loaded 25/25 visible tiles, "
    "returned three real Nominatim results for “Mall of the Emirates” in 514 ms, displayed the results panel above the map, and recentered on the emulated "
    "device fix at zoom 15 with the marker at 25.4052, 55.5136. The existing live deployment suite passed 6/6; the published speech model remains "
    "41,206,587 bytes with HTTP 200."))
story.append(P("<b>Identity amendment 02.1a.</b> The official default Assistant Name is now <b>May</b>, replacing Sini. A single shared configuration "
    "(`src/assistant-config.js?v=1`) is consumed by SEVT, the hands-free engine and PLEXLA. New, missing and invalid names resolve to May; Reset to Default "
    "restores May immediately in the bottom-right indicator and all assistant surfaces; custom names survive reloads, sign-out/in and cross-device hydration; "
    "wake phrases follow the effective name. The amendment matrix passed 18/18, including the two legacy-safety checks. Production v61 was verified with the "
    "default “May”, a saved “Hind”, persistence after refresh and a reset back to “May”."))
story.append(P("<b>Regression.</b> 381 checks passed in total: 48 Gate B.0.1 + 18 identity amendment + 315 existing checks across GPS/location (33), lifecycle (24), "
    "YouTube/alias resolution (4), hands-free (35), personalization (28), media/PLEXLA (41), hybrid speech (18), identity (18), AutoSync (49), Gate A layout (59) "
    "and live deployment (6). No new dependency, paid provider, database change, credential rotation or production-infrastructure change was introduced."))

shot("b01-before-gps-1180x919.png", "Before — Gate B.0.1 baseline at Tesla Compact 1180×919: a permanent GPS toolbar and card header consumed a separate row above the map.", 96 * mm)

# ---------------- B ----------------
section("B", "Previous baseline and recovery checkpoint")
story.append(P("The implementation began from a clean working tree at commit <b>efefd4c</b> (Stage 02C.3 completion report generator), following the "
    "operational embedded recognition work at 218a15e. An immutable annotated checkpoint was created before any edit:"))
story.append(table([
    [cell("<b>Item</b>"), cell("<b>Value</b>")],
    [cell("Pre-implementation commit"), cell("efefd4c (branch main)")],
    [cell("Recovery tag"), cell("gate-b0.1-baseline → efefd4c")],
    [cell("Frontend before"), cell("main.js v58 · index.html references v58")],
    [cell("Frontend after"), cell("main.js v61 · index.html references v61")],
    [cell("Unchanged versions"), cell("PLEXLA v35 · SINI hands-free engine v5 · assistant-config v1 · speech server package v2.0.0 (not installed)")],
    [cell("Database / infrastructure"), cell("No schema, Edge Function, key, Plex database, Caddy, DuckDNS or router change")],
], [46 * mm, W - 46 * mm], size=6.8))
story.append(Spacer(1, 2 * mm))
story.append(P("<b>Rollback.</b> To restore the exact pre-gate frontend, check out the tag and redeploy the previous assets: "
    "<font name='Mono' size='7.4'>git checkout gate-b0.1-baseline</font>, then push that tree through the established GitHub Pages workflow. "
    "To revert only the two gate commits on the current branch: "
    "<font name='Mono' size='7.4'>git revert abd1c54 762c242 &amp;&amp; git push origin main</font>. Neither operation touches Supabase, Plex, PLEXLA or the speech-server package."))

# ---------------- C ----------------
section("C", "Owner-authorized design requirements")
for t in [
    "The map itself is the GPS interface; search, controls, route information and the assistant float above it.",
    "No permanent toolbar, card header or sidebar may reduce the map’s actual container dimensions.",
    "Tesla Compact Browser 1180×919 is a first-class design target, not a degraded desktop layout.",
    "Search must open a sliding results overlay; selecting a result must show destination details; Route from Here must draw a real route.",
    "Panels must collapse and reopen without cancelling the route, resetting the search or destroying the map.",
    "Recenter must return the camera to the device’s actual current position and restore following after manual exploration.",
    "Route overview must fit the actual route; missing location must be reported accurately, never fabricated.",
    "Existing zoom, map layers, search, routing, Google Maps handoff, assistant commands and personalization must keep working.",
    "Unsupported future features (camera modes, active navigation engine, traffic) must not appear as if they work.",
    "Only Gate B.0.1 is authorized; subsequent INE gates remain protected.",
]:
    story.append(B(t))

# ---------------- D ----------------
section("D", "Existing GPS architecture audit")
story.append(P("Before this gate, <font name='Mono' size='7.4'>renderNavigate()</font> rebuilt a two-part page on every entry: a <font name='Mono' size='7.4'>.nav-top</font> block "
    "(title, search input, Search, Route from here, Satellite and Google Maps buttons) followed by <font name='Mono' size='7.4'>.map-wrap &gt; #mapCanvas</font>. "
    "<font name='Mono' size='7.4'>initNavMap()</font> destroyed any existing map and created a new Leaflet instance with the default zoom control. Every call to "
    "<font name='Mono' size='7.4'>switchView(\"navigate\")</font> re-rendered the view, so the map and route were recreated even when returning from another tab."))
story.append(table([
    [cell("<b>Previous element / function</b>"), cell("<b>Behaviour</b>"), cell("<b>Disposition in Gate B.0.1</b>")],
    [cell("#mapCanvas / Leaflet"), cell("OSM standard + Esri satellite tiles"), cell("Kept; one persistent instance, zoom control removed (replaced by floating stack)")],
    [cell("#mapQuery + #mapGo"), cell("Nominatim limit=1, auto-selected first result"), cell("Kept ids; new limit=6 results overlay, no arbitrary selection")],
    [cell("#mapRoute"), cell("Route from Here toolbar button"), cell("Moved into destination overlay and route-details actions")],
    [cell("#mapSat"), cell("Toggle Standard / Satellite"), cell("Replaced by floating layers overlay (Standard / Satellite only)")],
    [cell("#mapGoogle"), cell("Google Maps handoff"), cell("Retained as a floating top-right control and in result panels")],
    [cell("#mapStart / #navHud"), cell("Existing start-navigation and turn-by-turn HUD"), cell("Preserved unchanged inside the overlay layer")],
    [cell("geocode / setDest / drawRoute"), cell("Search, marker, OSRM route, summary"), cell("Extended with generations, panels, padding and accurate status")],
    [cell("siniNavStart / siniRouteTo"), cell("Assistant navigation execution"), cell("Preserved; now opens the destination/route overlays")],
    [cell("siniGetLocation"), cell("Device permission, fresh/cached fix"), cell("Reused for recenter and route origin")],
], [34 * mm, 66 * mm, W - 100 * mm], size=6.3))
story.append(Spacer(1, 1.5 * mm))
story.append(P("The audit confirmed that the existing renderer is Leaflet 1.9.4 with raster tiles. It is north-up only and exposes no native pitch, bearing "
    "or 3D camera. No renderer migration was attempted in this gate; the recommendation for Gate B.0.2 is documented in Section Y."))

# ---------------- E ----------------
section("E", "Previous versus updated layout")
story.append(table([
    [cell("<b>Aspect</b>"), cell("<b>Before (v58)</b>"), cell("<b>After (v61)</b>")],
    [cell("Map height at 1180×919"), cell("782 px between permanent chrome rows"), cell("919 px — the complete viewport")],
    [cell("Map width"), cell("1136 px inside stage padding"), cell("1180 px — full viewport")],
    [cell("Header / tabs in GPS"), cell("Visible, consuming vertical space"), cell("Hidden; floating Back/Home preserves exit")],
    [cell("Search"), cell("Permanent toolbar row"), cell("Floating 46 px control over the map")],
    [cell("Route information"), cell("Toast + Start button only"), cell("Sliding route panel + compact summary")],
    [cell("Recentering"), cell("Not available"), cell("Floating recenter with follow/free-explore state")],
    [cell("Map on tab return"), cell("Destroyed and recreated"), cell("One instance; size invalidated only")],
], [34 * mm, 62 * mm, W - 96 * mm], size=6.5))
shot("b01-05-gps-no-route-1180x919.png", "After — Tesla Compact 1180×919 with no route: 100% of the viewport is map; search, Back, layers, zoom, recenter and the assistant float above it.", 100 * mm)
shot("b01-06-map-behind-search-1180x919.png", "The map remains visible behind and around the floating destination search; no separate toolbar row exists.", 100 * mm)

# ---------------- F ----------------
section("F", "Full-viewport map architecture")
story.append(P("GPS enters an immersive document state (<font name='Mono' size='7.3'>body.ine-immersive</font>) that hides the SEVT header and tab strip, "
    "sets the stage to a zero-padding full-height container, and renders <font name='Mono' size='7.3'>.ine-gps</font> at 100% width and height. The map is an "
    "absolutely positioned <font name='Mono' size='7.3'>.ine-map</font> with <font name='Mono' size='7.3'>inset:0</font>; the overlay layer is a sibling with "
    "<font name='Mono' size='7.3'>pointer-events:none</font> and interactive children. The map itself is given "
    "<font name='Mono' size='7.3'>z-index:0; isolation:isolate</font> so Leaflet’s internal panes (z-index 400–700) cannot paint above the interface — a defect "
    "found and corrected during this gate by pixel-hash and hit-testing of the captured screenshots."))
story.append(Preformatted("""<div class="ine-gps">
  <div class="ine-map" id="mapCanvas"></div>        <!-- z-index:0, Leaflet -->
  <div class="ine-overlays">                         <!-- z-index:5 -->
    <div class="ine-top-left"> Back + search </div>
    <div class="ine-right"> recenter · route · layers · zoom · overview · reduce </div>
    <aside class="ine-panel"> results | destination | route | layers </aside>
    <div class="ine-summary"> compact route summary </div>
    <div class="ine-status"> location / route status </div>
    assistant dock (global, fixed) · #navHud · #mapStart
  </div>
</div>""", S("code", fontName="Mono", fontSize=6.6, leading=8.2, textColor=INK)))
story.append(P("The map container is measured at 1180×919 in the primary profile. Opening, closing or switching panels performs no map resize: the overlay is "
    "painted above the same persistent instance. <font name='Mono' size='7.3'>switchView(\"navigate\")</font> now guards re-rendering; when the view already "
    "exists it calls <font name='Mono' size='7.3'>invalidateSize()</font> only, so route, destination and camera state survive tab changes."))
shot("_b01_architecture.png", "Gate B.0.1 runtime architecture: one persistent Leaflet map, a floating overlay layer, and the existing external providers.", 100 * mm)

# ---------------- G ----------------
section("G", "Floating controls")
story.append(table([
    [cell("<b>Region</b>"), cell("<b>Control</b>"), cell("<b>Implemented size / behaviour</b>")],
    [cell("Top-left"), cell("Back/Home, search field, Search, clear"), cell("46 px button; 46 px search, up to 480 px wide; Enter submits; clear appears with text")],
    [cell("Top-right"), cell("Google Maps handoff"), cell("46 px floating button; preserves origin/destination URL logic")],
    [cell("Right stack"), cell("Recenter, route info, layers, zoom ±, overview, reduce"), cell("44–46 px targets, 8 px gaps, 10–12 px radii; overview hidden without a route")],
    [cell("Bottom-left"), cell("Compact route summary"), cell("Destination, distance, duration, ETA estimate; opens the route panel")],
    [cell("Bottom-right"), cell("Global assistant (May)"), cell("Existing fixed dock, repositioned above attribution while in GPS")],
    [cell("Top / centre"), cell("Existing navigation HUD and Start button"), cell("Preserved; controls hide while active navigation HUD is shown")],
], [26 * mm, 58 * mm, W - 84 * mm], size=6.3))
story.append(P("Controls are grouped by relevance rather than showing every option at once. Route overview is hidden when no route exists; the route-information "
    "button appears only when a destination, route or result set exists; reduced mode hides search, layers, zoom, overview and the Google button while keeping "
    "Back, recenter, route summary and assistant access. Reduced mode is an interface setting, not active-navigation minimal mode (Gate B.0.4)."))

# ---------------- H ----------------
section("H", "Destination search")
story.append(P("The floating field preserves the existing <font name='Mono' size='7.3'>#mapQuery</font> identifier and submits through "
    "<font name='Mono' size='7.3'>ineSearch()</font>. The request uses Nominatim with <font name='Mono' size='7.3'>limit=6</font>, English results and a "
    "six-second client timeout. A sequence counter rejects stale responses. Results open automatically in the overlay; no result is selected automatically, "
    "so ambiguous names are never silently turned into a destination. Empty submissions and duplicate requests are suppressed."))
story.append(P("States covered: loading (“Searching…”), successful one/many results, no results, provider failure, and cancellation by a newer request. "
    "Each result row shows a short name and the provider display name. Selecting a row sets the marker, clears any previous route and opens destination details. "
    "The assistant’s separate geocoding path (<font name='Mono' size='7.3'>siniGeocodeList</font>) remains in use for voice commands and ambiguity clarification."))
shot("b01-07-search-results.png", "Search results overlay for “Mall of the Emirates” — the map stays full-size underneath; results are never auto-selected.", 105 * mm)

# ---------------- I ----------------
section("I", "Sliding overlay-panel architecture")
story.append(P("One reusable panel renders four content modes: RESULTS, DESTINATION, ROUTE and LAYERS. Opening a mode replaces the previous content rather than "
    "stacking competing panels. Desktop and Tesla use a left-side panel (340 px wide) from 76 px to 70 px above the bottom; mobile uses a bottom sheet capped at "
    "46% of viewport height. The panel uses a 200 ms transform/opacity slide; mobile slides from below. Reduced-motion preferences disable animation."))
story.append(table([
    [cell("<b>Mode</b>"), cell("<b>Content</b>"), cell("<b>Actions</b>")],
    [cell("RESULTS"), cell("Provider results with short and full names"), cell("Select result · Close")],
    [cell("DESTINATION"), cell("Name, provider address, coordinates"), cell("Route from here · Show on map · Google Maps · Close")],
    [cell("ROUTE"), cell("Destination, distance, duration, ETA estimate, next steps"), cell("Route overview · Google Maps · Start Navigation · Cancel route · Collapse")],
    [cell("LAYERS"), cell("Standard / Satellite with selected state"), cell("Switch layer · Close")],
], [28 * mm, 74 * mm, W - 102 * mm], size=6.4))
story.append(P("Panels overlay the map; they never shrink its container. Route results are drawn before the panel opens, with camera padding aware of the panel "
    "(left padding on desktop/Tesla, bottom padding on mobile). The compact summary appears only when the panel is closed and a route exists."))
shot("b01-08-destination-details.png", "Destination details: verified name, provider address and coordinates, with Route from here, Show on map and Google Maps.", 105 * mm)

# ---------------- J ----------------
section("J", "Panel lifecycle and state management")
story.append(P("Panel state is explicit: CLOSED, RESULTS, DESTINATION, ROUTE, LAYERS. Opening restarts a short entry animation; closing adds a non-interactive "
    "closing class and hides the panel after 170 ms. A panel sequence number prevents a delayed close from hiding a panel that was reopened in the meantime. "
    "Closing never clears the route, destination, search results, camera following or assistant execution. A map tap dismisses the panel only when the tap is a "
    "true click (not a drag), and a destination is set on map tap only when no panel is open. Escape closes the panel on desktop."))
story.append(P("Map state and interface state are separate. Route responses carry a generation number; older replies cannot overwrite a newer destination. "
    "The map instance (<font name='Mono' size='7.3'>navMap</font>) is the single source of truth and was verified to keep the same Leaflet id across search, "
    "destination, route, collapse, reopen, layer change, recenter and route overview."))
shot("b01-09-route-expanded.png", "Calculated route with the expanded route panel: real distance, duration, estimated arrival, steps and contextual actions.", 105 * mm)
shot("b01-10-route-collapsed.png", "The same route after collapsing the panel. The route remains drawn and the compact bottom-left summary exposes it again.", 105 * mm)
shot("b01-11-route-reopened.png", "Reopened route panel restores the existing route information; the map was not recreated.", 105 * mm)

# ---------------- K ----------------
section("K", "Current location and recentering")
story.append(P("Current location belongs to the device using SEVT. Recenter calls the existing <font name='Mono' size='7.3'>siniGetLocation()</font> with a fresh, "
    "high-accuracy request, then places a blue device marker with an accuracy circle, sets zoom to at least 15 and enters FOLLOW_CURRENT_LOCATION. A single "
    "geolocation watcher supplies later fixes. The watcher does not pan while Leaflet is still animating a zoom, and a 520 ms post-animation check guarantees "
    "an exact final centre. This corrected a measured live drift of roughly 650 m that occurred when a watch update interrupted the zoom animation."))
story.append(P("Failure modes are reported accurately: permission denied, timeout, unavailable, stale or insufficient accuracy. A last-known fix is labelled as "
    "such. The interface never claims a successful recenter without a valid device position and never substitutes another device’s location or the destination."))
shot("b01-12-current-location.png", "Device location marker after recenter; the camera is centred on the emulated fix and following is active.", 100 * mm)
shot("b01-13-recenter-control.png", "Recenter control (cropped): crosshair icon, accented while FOLLOW_CURRENT_LOCATION is active.", 34 * mm)

# ---------------- L ----------------
section("L", "Supported following behaviour")
story.append(table([
    [cell("<b>State</b>"), cell("<b>Entered when</b>"), cell("<b>Behaviour</b>")],
    [cell("FOLLOW_CURRENT_LOCATION"), cell("Successful recenter"), cell("Marker updates; camera follows supported fixes; recenter is accented")],
    [cell("FREE_EXPLORE"), cell("User drags the map"), cell("Automatic panning suspends; marker may still update; recenter restores following")],
    [cell("ROUTE_OVERVIEW"), cell("Route calculated or overview pressed"), cell("Camera fits the whole route; recenter later restores current position")],
    [cell("LOCATION_UNAVAILABLE"), cell("Permission/timeout/unavailable"), cell("No fabricated centre; status explains the limitation; camera stays put")],
], [34 * mm, 56 * mm, W - 90 * mm], size=6.4))
story.append(P("Panel opening or closing does not reset the camera. Route calculation deliberately moves to ROUTE_OVERVIEW, so the complete route is visible; "
    "pressing recenter returns to the device fix. Active-navigation camera modes (overhead, drone, heading-up) remain reserved for Gate B.0.2."))
shot("b01-14-route-overview.png", "Route overview: the complete calculated route is fitted with padding; the follow state is ROUTE_OVERVIEW until recenter is pressed.", 105 * mm)

# ---------------- M ----------------
section("M", "Route calculation and route overview")
story.append(P("Route from Here validates the destination, obtains a fresh device origin, invokes the existing OSRM driving route request and displays a real "
    "distance, duration, estimated arrival clock, and the first six manoeuvres returned by the provider. The polyline is drawn in the SEVT gold accent. "
    "Failures distinguish “no route found” from “routing service unavailable” and never claim success. The panel offers route overview, Google Maps, Start "
    "Navigation (existing behaviour) and Cancel route. Cancel route removes the polyline and summary but keeps the destination marker."))
story.append(P("The compact summary shows destination, distance, duration and an ETA computed from the route duration. It is labelled as an estimate, not "
    "traffic-adjusted; no traffic data is available in this gate. Closing the panel does not cancel the route, and reopening restores it."))

# ---------------- N ----------------
section("N", "Map-layer functionality")
story.append(P("Only providers that actually exist are exposed: OpenStreetMap standard raster tiles and Esri World Imagery satellite tiles. The floating layers "
    "panel marks the active layer, persists the choice in <font name='Mono' size='7.3'>sevt.mapLayer</font>, and swaps tile layers without resetting centre, zoom, "
    "destination, route, markers or following state. Provider attribution remains rendered by Leaflet. No new paid provider, API key or invented Hybrid style "
    "was introduced."))
shot("b01-15-layers-menu.png", "Floating layers panel with Standard and Satellite, selected-state indication and provider attribution retained on the map.", 105 * mm)

# ---------------- O ----------------
section("O", "Google Maps handoff")
story.append(P("The existing handoff is preserved but relocated. <font name='Mono' size='7.3'>ineGoogleUrl()</font> builds a directions URL when both origin and "
    "destination exist, otherwise a search URL for the destination. The floating top-right control and the destination/route panels invoke the same function. "
    "The existing fullscreen-confirmation path remains. SEVT does not claim control of Tesla’s native navigation system; the handoff opens Google Maps in the "
    "browser as before."))

# ---------------- P ----------------
section("P", "Global assistant integration")
story.append(P("The assistant dock (May by default) remains fixed and accessible in GPS. Tap to Talk, the embedded recognition engine, continuous conversation, personalized names and "
    "aliases, audio feedback and the existing reply surface are untouched. Existing commands were reconnected to the new controls without simulating DOM clicks: "
    "Open GPS, Navigate me to a place, Show my current location, How far, How long, What is my destination, Cancel navigation and Use Google Maps."))
story.append(P("“Navigate me to Mall of the Emirates” still performs a real destination search, opens the immersive GPS, calculates the route, starts navigation "
    "and shows the HUD; the assistant reports the verified distance and duration. A search-only command now also opens the destination panel. The controlled "
    "navigation interface (<font name='Mono' size='7.3'>window.__ine</font>) exposes open, search, select, route, clear, recenter, fit, layer, zoom, panel and "
    "state operations so future assistant tools can call supported operations directly."))
shot("b01-17-assistant-in-gps.png", "Global assistant open inside immersive GPS after a successful AI navigation request; the HUD and route remain visible.", 100 * mm)

# ---------------- Q ----------------
section("Q", "ADS and responsive layouts")
story.append(table([
    [cell("<b>Profile</b>"), cell("<b>Viewport</b>"), cell("<b>Verified result</b>")],
    [cell("Tesla Compact Browser"), cell("1180×919"), cell("View and map 1180×919; no scroll; HUD within viewport")],
    [cell("Tesla Compact Fullscreen"), cell("1180×980"), cell("View and map 1180×980; no scroll")],
    [cell("Tesla Full Normal Browser"), cell("1920×1079"), cell("View and map 1920×1079; no scroll")],
    [cell("Tesla Full Fullscreen"), cell("1920×1140"), cell("View and map 1920×1140; no scroll")],
    [cell("Desktop"), cell("1920×1080"), cell("Full-bleed map; side panel 340 px")],
    [cell("Tablet landscape"), cell("1024×768"), cell("Full-bleed map; side panel; attribution visible")],
    [cell("Tablet portrait"), cell("768×1024"), cell("Full-bleed map; side panel")],
    [cell("Mobile portrait"), cell("390×844"), cell("Bottom sheet ≤46%; controls within width; keyboard simulation stable")],
    [cell("Mobile landscape"), cell("844×390"), cell("Control stack becomes a horizontal row below search; no overlap")],
], [40 * mm, 30 * mm, W - 70 * mm], size=6.4))
story.append(P("<b>Measured map visibility.</b> At 1180×919 the map container is 1,084,420 px². With the expanded route panel open, the 340×773 px panel covers "
    "262,820 px² — 24.2% — leaving approximately 75.8% of the map visible. With panels closed the map occupies 100% of the container. Floating controls are small "
    "and translucent; the map remains visible beneath them."))
shot("b01-AD01-tesla-compact-1180x919.png", "Tesla Compact Browser — 1180×919 with active HUD and route.", 95 * mm)
shot("b01-AD02-tesla-compact-fs-1180x980.png", "Tesla Compact Fullscreen — 1180×980.", 95 * mm)
shot("b01-AD03-tesla-full-1920x1079.png", "Tesla Full Normal Browser — 1920×1079.", 100 * mm)
shot("b01-AD04-tesla-full-fs-1920x1140.png", "Tesla Full Fullscreen — 1920×1140.", 100 * mm)
shot("b01-18-mobile-portrait-390x844.png", "Mobile portrait 390×844: floating controls, compact summary and bottom-sheet architecture.", 110 * mm)
shot("b01-AD06-mobile-landscape-844x390.png", "Mobile landscape 844×390: the control stack becomes a horizontal row below the search field.", 70 * mm)
shot("b01-AD05-tablet-portrait-768x1024.png", "Tablet portrait 768×1024.", 105 * mm)
shot("b01-AD05-tablet-landscape-1024x768.png", "Tablet landscape 1024×768.", 100 * mm)
shot("b01-AD05-desktop-1920x1080.png", "Desktop 1920×1080: the route panel overlays the map without shrinking it.", 100 * mm)

# ---------------- R ----------------
section("R", "Accessibility verification")
for t in [
    "Every icon-only control has an aria-label and a title: Back/Home, recenter, route information, layers, zoom in/out, overview, reduce, Google Maps, clear search, close panel.",
    "The search field has an accessible label; Enter submits; the clear action appears only when text exists.",
    "Panel headings use a kicker and title; the panel is announced through aria-live; the status region uses role=status with aria-live=polite.",
    "Closing a panel returns focus to the route-information button or the search field when focus was inside the panel.",
    "Escape closes an open panel on desktop. Map keyboard panning remains available through Leaflet’s default keyboard handler; zoom has explicit buttons.",
    "Touch targets are 44–46 px; selected and active states use border/colour plus text or an icon change, not colour alone.",
    "Reduced-motion preferences disable the slide animations globally.",
]:
    story.append(B(t))

# ---------------- S ----------------
section("S", "Map lifecycle and performance")
story.append(table([
    [cell("<b>Measurement</b>"), cell("<b>Result</b>"), cell("<b>Method</b>")],
    [cell("Map initialization"), cell("9 ms (local)"), cell("Click GPS → poll until a Leaflet map id exists")],
    [cell("Real live search"), cell("514 ms end-to-end (Nominatim 495 ms)"), cell("Production site, real “Mall of the Emirates” query")],
    [cell("Visible tiles"), cell("25 / 25 loaded"), cell("Production 1180×919 after GPS open")],
    [cell("Map identity across UI changes"), cell("mapId 2 → 2"), cell("Search, destination, route, panels, layers, recenter, overview")],
    [cell("Map containers / device markers"), cell("1 / 1"), cell("After repeated recenter and panel operations")],
    [cell("Runtime exceptions"), cell("0"), cell("CDP Runtime.exceptionThrown across the 48-test run")],
    [cell("Local HTTP errors"), cell("0"), cell("Network.responseReceived for 4xx/5xx on 127.0.0.1")],
], [50 * mm, 52 * mm, W - 102 * mm], size=6.4))
story.append(P("The map is created once per GPS DOM lifetime. Panel transitions do not call the renderer’s resize path; only genuine viewport changes do. "
    "Leaving GPS stops the location watcher while keeping the map and route state. No duplicate map, watcher, event listener or marker was observed. "
    "Tile loading, search and routing remain the existing external calls; no new dependency or subscription was added."))
shot("b01-live-tesla-compact-real-search.png", "Production v61 at Tesla Compact size: real Nominatim search for “Mall of the Emirates” returned three results and the overlay is painted above the full-size map.", 100 * mm)
shot("b01-live-recenter.png", "Production v61 after recenter: marker and camera are on the emulated device fix (25.4052, 55.5136) at zoom 15.", 100 * mm)

# ---------------- T ----------------
def expected(prefix):
    return {
        "IM01": "GPS view fills the available viewport (1180×919)", "IM02": "Map fills viewport; header/tabs removed; floating Back present",
        "IM03": "Panel overlays map without resizing or moving it; panel is topmost", "IM04": "No permanent sidebar; GPS equals viewport",
        "IM05": "Floating Back/Home exits to Home", "IM06": "No horizontal or vertical viewport scrolling",
        "FC01": "Search/recenter/layers float above and are hit-testable", "FC02": "Top-left, top-right and right stack do not overlap",
        "FC03": "Zoom buttons change actual map zoom and restore", "FC04": "Layer menu switches OSM/Esri imagery",
        "FC05": "Reduced mode hides secondary controls and restores", "FC06": "Provider attribution remains visible",
        "OP01": "Search opens the results overlay", "OP02": "Selecting a result sets destination details",
        "OP03": "Route from Here opens the route panel with real metadata", "OP04": "Collapse arrow closes the panel",
        "OP05": "Unobstructed map click dismisses the panel only", "OP06": "Reopening restores route content; map unchanged",
        "CL01": "Device fix obtained and marker displayed", "CL02": "Camera centres on device coordinates",
        "CL03": "Manual drag enters FREE_EXPLORE", "CL04": "Recenter restores FOLLOW_CURRENT_LOCATION",
        "CL05": "Route overview fits the route and sets ROUTE_OVERVIEW", "CL06": "Blocked location reported accurately",
        "RT01": "Search returns actual multiple results", "RT02": "Ambiguous results are not auto-selected",
        "RT03": "Route from Here performs an actual routing request", "RT04": "Distance, duration and steps rendered",
        "RT05": "Closing panel preserves route and summary", "RT06": "Cancel route and Google URL remain functional",
        "AI01": "Assistant dock accessible in GPS", "AI02": "Open GPS command opens immersive map",
        "AI03": "Navigate command calculates route and shows HUD", "AI04": "Persona name and aliases preserved",
        "AI05": "Embedded recognition and Tap to Talk available", "AI06": "Assistant does not overlap HUD",
        "AD01": "Tesla 1180×919 full-bleed, HUD inside", "AD02": "Tesla 1180×980 full-bleed, HUD inside",
        "AD03": "Tesla 1920×1079 full-bleed, HUD inside", "AD04": "Tesla 1920×1140 full-bleed, HUD inside",
        "AD05": "Desktop and tablet portrait/landscape verified", "AD06": "Mobile portrait, keyboard and landscape verified",
        "RG01": "Map instance not recreated", "RG02": "No duplicate map containers or device markers",
        "RG03": "Configured AI key (test profile) and persona preserved", "RG04": "PLEXLA media view remains functional",
        "RG05": "v61 frontend and engine v5 references unchanged", "RG06": "No runtime/local HTTP errors; rollback verified",
    }[prefix]

section("T", "Acceptance matrix — 48 tests")
story.append(P("One row per mandatory test. All automated checks ran in headless Chrome with deterministic geolocation/search/routing fixtures unless stated. "
    "Classification values: PASS, FAIL, PARTIAL, BLOCKED, AWAITING OWNER VERIFICATION, NOT APPLICABLE. Physical-device checks are a separate owner checklist "
    "and are not counted as PASS here."))
env = {"AD01": "1180×919", "AD02": "1180×980", "AD03": "1920×1079", "AD04": "1920×1140",
       "AD05": "1920×1080 · 1024×768 · 768×1024", "AD06": "390×844 · 844×390"}
groups = [("A · Immersive map layout", "IM"), ("B · Floating controls", "FC"), ("C · Overlay panels", "OP"),
          ("D · Current location and camera", "CL"), ("E · Search and routing", "RT"), ("F · Assistant integration", "AI"),
          ("G · ADS and responsive layouts", "AD"), ("H · Performance, security and regression", "RG")]
byid = {x["id"].split(" ")[0]: x for x in res}
rows = [[cell("<b>ID</b>"), cell("<b>Required behaviour</b>"), cell("<b>Actual evidence</b>"), cell("<b>Env</b>"), cell("<b>Result</b>")]]
body_rows = []
for gname, pre in groups:
    body_rows.append([cell("<b>%s</b>" % gname, S("gh", fontSize=6.4, leading=8, textColor=ACCENT)), "", "", "", ""])
    for n in range(1, 7):
        i = "%s%02d" % (pre, n)
        x = byid.get(i)
        evid = (x["e"] if x else "missing")[:170]
        body_rows.append([cell("<b>%s</b>" % i), cell(safe(expected(i))), cell(safe(evid)), cell(env.get(i, "1180×919")), cell("<b>PASS</b>" if x and x["ok"] else "<b>FAIL</b>")])
rows += body_rows
t = Table(rows, colWidths=[11 * mm, 51 * mm, W - 51 * mm - 11 * mm - 21 * mm - 13 * mm, 21 * mm, 13 * mm], repeatRows=1)
st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 2.2), ("RIGHTPADDING", (0, 0), (-1, -1), 2.2),
      ("TOPPADDING", (0, 0), (-1, -1), 1.6), ("BOTTOMPADDING", (0, 0), (-1, -1), 1.6),
      ("LINEBELOW", (0, 0), (-1, -1), 0.3, LINE), ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEF1F5"))]
for ri, r in enumerate(rows):
    if ri and r[1] == "" and r[2] == "":
        st += [("BACKGROUND", (0, ri), (-1, ri), colors.HexColor("#FFF6E4")), ("SPAN", (0, ri), (-1, ri))]
t.setStyle(TableStyle(st)); story.append(t)
story.append(Spacer(1, 2 * mm))
story.append(P("Result distribution: <b>PASS 48</b> · FAIL 0 · PARTIAL 0 · BLOCKED 0 · NOT APPLICABLE 0. "
    "Physical Tesla and mobile checklist items are recorded separately as AWAITING OWNER VERIFICATION; they are not counted as automated passes.", Small))

# ---------------- U ----------------
section("U", "End-to-end scenarios")
sc = [("1", "Open GPS", "Full map, floating controls, no permanent toolbar, exit accessible", "IM01/02/05, AI02", "PASS"),
      ("2", "Search destination", "Real search, sliding results, map behind, deliberate selection", "OP01/02, RT01; live 3 results", "PASS"),
      ("3", "Route from Here", "Fresh origin, real route, distance/duration, route panel", "OP03, RT03/04 (fixture)", "PASS"),
      ("4", "Collapse and reopen", "Route, destination and camera preserved; map not recreated", "OP04/06, RG01", "PASS"),
      ("5", "Recenter", "Camera returns to device fix; marker visible; following resumes", "CL01/02/04; live exact", "PASS"),
      ("6", "Route overview", "Whole route fitted with overlay padding", "CL05", "PASS"),
      ("7", "Layer switching", "Style changes; route, markers and camera preserved; attribution intact", "FC04", "PASS"),
      ("8", "AI navigation", "Assistant resolves place, opens GPS, routes, reports verified result", "AI03", "PASS"),
      ("9", "Unavailable location", "Clear limitation; no fabrication; no false recenter", "CL06", "PASS"),
      ("10", "Tesla reference layouts", "All four viewports full-bleed; no overflow or critical collision", "AD01–AD04 (emulation); physical pending", "PASS (emulation)")]
rows = [[cell("<b>#</b>"), cell("<b>Scenario</b>"), cell("<b>Expected</b>"), cell("<b>Evidence</b>"), cell("<b>Status</b>")]]
for a, b, c, d, e in sc:
    rows.append([cell(a), cell(b), cell(c), cell(d), cell("<b>%s</b>" % e)])
story.append(table(rows, [8 * mm, 30 * mm, 66 * mm, 45 * mm, W - 149 * mm], size=6.3))
story.append(P("Scenario 10 is marked PASS for viewport emulation only. Physical Tesla verification remains an owner action; see Section AA.", Small))
shot("b01-20-location-unavailable.png", "Unavailable-location state: blocked permission is explained in the status strip; the camera does not fabricate a fix.", 100 * mm)
shot("b01-16-reduced-controls.png", "Reduced-control interface: search, layers, zoom and overview hidden; Back, recenter, route summary and assistant remain.", 100 * mm)

# ---------------- V ----------------
section("V", "Modified files and dependencies")
story.append(table([
    [cell("<b>File</b>"), cell("<b>Change</b>")],
    [cell("website/index.html"), cell("INE stylesheet; immersive stage/body state; responsive control placement; panel and summary; v61 script reference")],
    [cell("website/src/main.js"), cell("Immersive GPS markup and bindings; overlay panel controller; search/selection; recenter/follow; route panel and summary; layers; Google URL; assistant reconnection; diagnostics API")],
    [cell("tests/ga-b01-ine-test.mjs"), cell("New 48-check Gate B.0.1 acceptance suite with fixtures and screenshot capture")],
    [cell("tests/live-deployment-test.mjs"), cell("Expected frontend version updated from v58 to v61")],
], [50 * mm, W - 50 * mm], size=6.4))
story.append(P("No dependency was added or upgraded. Leaflet 1.9.4, OpenStreetMap raster tiles, Esri World Imagery, Nominatim and OSRM remain the existing "
    "providers. The 41 MB Vosk model, the speech-server package, Supabase, the Plex database, PLEXLA v35 and the hands-free engine v5 were not modified except for the identity amendment."))

# ---------------- W ----------------
section("W", "Git commits and production deployment")
story.append(table([
    [cell("<b>Item</b>"), cell("<b>Value</b>")],
    [cell("Baseline"), cell("efefd4c · tag gate-b0.1-baseline")],
    [cell("Gate commit"), cell("762c242 — immersive INE GPS implementation")],
    [cell("Correction commit"), cell("abd1c54 — recenter drift during zoom animation; v60")],
    [cell("Identity amendment commit"), cell("69c5eaf — official default name May; v61")],
    [cell("Pushed"), cell("origin/main → GitHub Pages")],
    [cell("Live frontend"), cell("main.js v61 (verified by HTTP and rendered page)")],
    [cell("Live checks"), cell("6/6 deployment suite; 25/25 tiles; 3 real results; exact recenter; May default, Hind save, reload, reset May")],
    [cell("Rollback"), cell("tag gate-b0.1-baseline or git revert 69c5eaf abd1c54 762c242")],
], [38 * mm, W - 38 * mm], size=6.6))

# ---------------- X ----------------
section("X", "Security and existing-functionality regression")
for t in [
    "Supabase project hambdrilihbarknynxic, the AI credential database, AI_ENCRYPTION_KEY, SEVT_ORIGIN and the AI Assistant Edge Function were not modified.",
    "No credential handling was changed. In the test profile a configured AI key remained in device storage across GPS operations, and the persona returned to May; no production key was read or rotated.",
    "PLEXLA v35, the Plex Media Server, the Plex database and its backup, the PLEXLA Connector, Caddy, DuckDNS and the router were not touched.",
    "The speech server v2.0.0 package was not installed or modified; the published model and manifest remain reachable.",
    "No new microphone activation, remote audio streaming, telemetry or vehicle-control capability was introduced.",
    "Existing 315 checks across GPS, weather, assistant, identity, hands-free, personalization, media, hybrid speech, AutoSync, Gate A layout and live deployment passed.",
    "Identity migration is local/sync-payload only: no database field, API, account record or Supabase schema was changed.",
]:
    story.append(B(t))
story.append(P("The new diagnostic interface <font name='Mono' size='7.3'>window.__ine</font> exposes navigation operations and read-only state only. It does not "
    "expose credentials, account tokens or private media data, and it performs no operation that the visible interface cannot perform."))

# ---------------- Y ----------------
section("Y", "Future camera-renderer recommendation")
story.append(P("Leaflet 1.9.4 is retained for this gate because it is proven, lightweight and sufficient for a north-up 2D map. It does not provide native pitch "
    "(tilt), bearing (rotation), 3D terrain or a perspective camera. Building Drone Mode, heading-up navigation or true overhead perspective on Leaflet would "
    "require CSS transforms or a custom renderer and would not be a genuine camera implementation. It is therefore not attempted here."))
story.append(P("<b>Recommendation for Gate B.0.2:</b> evaluate MapLibre GL JS as the navigation renderer. It provides WebGL pitch and bearing, smooth camera "
    "transitions, vector and raster sources, and open-source licensing without a mandatory token. The existing raster providers can be reused initially; the "
    "overlay architecture and controlled navigation API are renderer-agnostic and should survive the migration. Mapbox GL JS is technically equivalent but "
    "introduces token and billing dependencies, so it is not recommended without separate owner approval. A renderer migration must be a separately reviewed "
    "gate with its own rollback checkpoint."))

# ---------------- Z ----------------
section("Z", "Known limitations and final gate status")
for t in [
    "The automated matrix uses deterministic geolocation, Nominatim and OSRM fixtures. Real external search and geolocation were verified separately in the live smoke check; routes were not driven on a public road.",
    "Viewport emulation at the four Tesla dimensions is not physical Tesla testing. Physical behaviour of the vehicle browser, touch input and GPS accuracy remains owner verification.",
    "The map is north-up. No compass, pitch, bearing, drone, overhead or heading-up camera exists in this gate; those are Gate B.0.2.",
    "Active navigation progression, automatic zoom, off-route recalculated guidance and minimal navigation mode remain Gate B.0.3–B.0.4. The existing Start Navigation and HUD were preserved, not extended.",
    "No traffic-aware duration is claimed; the ETA is a simple estimate from the current route duration.",
    "The mobile bottom sheet can cover the map attribution while it is open; attribution is visible whenever the sheet is closed. No attribution is removed.",
    "Physical Tesla and mobile acceptance is AWAITING OWNER VERIFICATION. The gate is not declared owner-approved by this report.",
]:
    story.append(B(t))
story.append(Spacer(1, 2 * mm))
gate = Table([[Paragraph("<b>FINAL GATE STATUS — Gate B.0.1 and identity amendment 02.1a complete.</b> Automated acceptance 48/48 + 18/18 = 66/66 PASS. "
    "Production frontend v61 is live with May as the default. No new provider, dependency or infrastructure change. Physical Tesla/mobile acceptance awaits the owner. "
    "Gate B.0.2 has not started.", S("gs", fontSize=8.6, leading=12.4))]], colWidths=[W])
gate.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#EAF6EF")), ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#A9D5BA")),
    ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9), ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
story.append(gate)

# ---------------- AA ----------------
section("AA", "Owner acceptance checklist")
story.append(P("Perform these checks while the vehicle is safely parked. Use the production site. Report any mismatch with the expected result; do not clear all browser storage unless separately instructed."))
story.append(table([
    [cell("<b>Device</b>"), cell("<b>Step</b>"), cell("<b>Expected</b>")],
    [cell("TESLA — Browser"), cell("Open SEVT, choose GPS"), cell("Map fills the screen; header/tabs gone; floating Back and search visible")],
    [cell("TESLA — Browser"), cell("Search “Mall of the Emirates”"), cell("Results panel slides over the map; multiple real results; nothing auto-selected")],
    [cell("TESLA — Browser"), cell("Select a result, press Route from here"), cell("Route drawn; distance and duration shown; route panel opens")],
    [cell("TESLA — Browser"), cell("Collapse the panel, then press the route button"), cell("Route stays; compact summary appears; panel reopens with the same route")],
    [cell("TESLA — Browser"), cell("Drag the map, then press recenter"), cell("Map returns to your location; blue marker visible; following active")],
    [cell("TESLA — Browser"), cell("Press route overview, then recenter"), cell("Whole route fits; recenter returns to your location")],
    [cell("TESLA — Browser"), cell("Open layers, switch Satellite and back"), cell("Imagery changes; route and markers remain; attribution visible")],
    [cell("TESLA — Browser"), cell("Press reduce, then expand"), cell("Secondary controls hide; recenter and route summary remain; restore works")],
    [cell("TESLA — Browser"), cell("Ask May “Open GPS”, then “Navigate me to Mall of the Emirates”"), cell("Immersive GPS opens; route is calculated; verified reply and HUD")],
    [cell("MAIN PC — Browser"), cell("Repeat the same flow at desktop width"), cell("Same behaviour; side panel overlays the map without shrinking it")],
    [cell("MOBILE PHONE"), cell("Open GPS in portrait, search, select, route"), cell("Bottom sheet, usable search, recenter visible after closing the sheet")],
    [cell("MOBILE PHONE"), cell("Rotate to landscape, focus search"), cell("Controls remain inside the viewport; no horizontal scroll; map stays full-bleed")],
], [30 * mm, 62 * mm, W - 92 * mm], size=6.2))

# ---------------- AB ----------------
section("AB", "Updated INE roadmap")
story.append(table([
    [cell("<b>Gate</b>"), cell("<b>Scope</b>"), cell("<b>Status</b>")],
    [cell("B.0.1"), cell("Immersive map foundation, floating controls, overlays, recenter, route overview, responsive layouts"), cell("<b>Implemented — this report</b>")],
    [cell("B.0.2"), cell("Advanced navigation camera: genuine pitch/bearing, overhead, drone, heading-up, smooth camera presets"), cell("Not started — protected")],
    [cell("B.0.3"), cell("Active navigation engine: live progression, manoeuvre detection, auto-zoom, off-route recalculation"), cell("Not started — protected")],
    [cell("B.0.4"), cell("Minimal navigation experience: automatic control reduction, compact manoeuvre banner, arrival state"), cell("Not started — protected")],
    [cell("B.0.5"), cell("Intelligent destinations and routes: favourites, Home/Work, recents, alternatives, preferences"), cell("Not started — protected")],
    [cell("B.0.6"), cell("Advanced maps and traffic intelligence: enhanced styles, day/night, UAE coverage, genuine live traffic"), cell("Not started — protected")],
    [cell("B.0.7"), cell("Global AI navigation control: voice camera, layers, recenter, overview, panels, preferences"), cell("Not started — protected")],
    [cell("B.0.8"), cell("Navigation personalization and AutoSync for ordinary interface preferences"), cell("Not started — protected")],
    [cell("B.0.9"), cell("Final optimization and physical Tesla/mobile acceptance"), cell("Not started — protected")],
], [16 * mm, 105 * mm, W - 121 * mm], size=6.3))
story.append(Spacer(1, 3 * mm))
story.append(P("Prepared for the project owner. This report records only evidence actually produced. Physical Tesla verification, owner acceptance and any work "
    "beyond Gate B.0.1 remain outstanding.", Small))


# ---------------- AC-AK: May identity amendment ----------------
name_res = json.load(open(os.path.join(SHOTS, "_b02_name_results.json")))
def nfind(prefix):
    for x in name_res:
        if x["id"].startswith(prefix): return x
    return None

section("AC", "Official default Assistant Name: May")
story.append(P("Effective with amendment 02.1a, the official default AI Assistant Name for SEVT is <b>May</b>. It replaces Sini as the system default. "
    "The effective name follows one rule set across the application:"))
story.append(table([
    [cell("<b>Situation</b>"), cell("<b>Effective name</b>")],
    [cell("Default / new account / missing record"), cell("<b>May</b>")],
    [cell("Saved custom name (Hind, Lulu, Jarvis, ...)"), cell("The saved name")],
    [cell("Reset to Default"), cell("<b>May</b>")],
    [cell("Empty, invalid or over-long name"), cell("Validation applied; May as fallback")],
    [cell("Existing valid custom name"), cell("Preserved")],
], [62 * mm, W - 62 * mm], size=6.8))
story.append(P("Internal technical identifiers were not renamed: <font name='Mono' size='7.2'>SiniHandsFree</font>, <font name='Mono' size='7.2'>siniName</font>, "
    "<font name='Mono' size='7.2'>sevt.siniPersona</font>, <font name='Mono' size='7.2'>sini-*</font> CSS classes, files and APIs remain. Only the user-facing default identity and its configuration changed."))

section("AD", "Centralized default configuration")
story.append(table([
    [cell("<b>Configuration</b>"), cell("<b>Value / role</b>")],
    [cell("File"), cell("website/src/assistant-config.js?v=1")],
    [cell("DEFAULT_NAME"), cell("May - the only default name constant")],
    [cell("LEGACY_DEFAULT_NAME"), cell("Sini - used only for migration checks")],
    [cell("SCHEMA_VERSION"), cell("2 - marks new persona records")],
    [cell("Helpers"), cell("defaultName(), resolveName(), sanitizeName(), isLegacyDefaultName()")],
    [cell("Consumers"), cell("SEVT main.js, SINI hands-free engine, PLEXLA, AutoSync persona payload")],
    [cell("Load order"), cell("Loaded before sini-handsfree.js and main.js in index.html; before the engine in PLEXLA")],
], [38 * mm, W - 38 * mm], size=6.6))
story.append(P("No component maintains an independent default name. The engine reads the shared configuration for its default, validation and legacy comparison; "
    "the SEVT UI and PLEXLA read the engine persona or the same configuration for fallbacks; AutoSync transports the effective persona, not a hardcoded name."))

section("AE", "Legacy preference migration strategy")
story.append(table([
    [cell("<b>Stored state</b>"), cell("<b>Decision</b>")],
    [cell("No persona record"), cell("May (default); isCustomName=false")],
    [cell("Record with empty/invalid name"), cell("May; non-name preferences retained")],
    [cell("Schema 2 record marked isCustomName=false with name Sini"), cell("Migrated to May - identifiable legacy default")],
    [cell("Schema 2 default record with May or another name"), cell("Kept as a default record")],
    [cell("Old record with a custom name other than Sini"), cell("Preserved; marked custom")],
    [cell("Old unmarked record with name Sini"), cell("Preserved; marked custom (potentially intentional)")],
    [cell("Old cloud payload with unmarked Sini"), cell("Ignored; cannot overwrite May or a custom name")],
], [78 * mm, W - 78 * mm], size=6.5))
story.append(P("The previous data structure stored only name, aliases and prefix. It could not prove whether Sini was the system default or a deliberate choice. "
    "The amendment therefore migrates explicit default records and preserves unmarked Sini, as instructed. This limitation is recorded in AK."))
story.append(P("Going forward, every write carries isCustomName and schemaVersion. An explicit save is custom; Reset writes isCustomName=false; AutoSync carries both "
    "fields so future migrations are deterministic."))

section("AF", "Existing custom name preservation")
story.append(P("Hind, Lulu and Jarvis were saved through the existing Assistant Personalization UI and survived subsequent reloads. The engine returned each name with "
    "isCustomName=true, the bottom-right indicator changed immediately, and the wake phrases followed the name. A synced account seeded with Lulu retained Lulu on a "
    "second device. PLEXLA displayed the effective name in its assistant bar and input placeholder (verified as May by default)."))
story.append(table([
    [cell("<b>Name</b>"), cell("<b>Saved</b>"), cell("<b>Dock</b>"), cell("<b>Wake phrase</b>")],
    [cell("Hind"), cell("isCustomName=true"), cell("Hind"), cell("Hey, Hind!")],
    [cell("Lulu"), cell("isCustomName=true"), cell("Lulu"), cell("Hey, Lulu!")],
    [cell("Jarvis"), cell("isCustomName=true"), cell("Jarvis"), cell("Hey, Jarvis!")],
    [cell("May (reset)"), cell("isCustomName=false"), cell("May"), cell("Hey, May!")],
], [28 * mm, 42 * mm, 40 * mm, W - 110 * mm], size=6.5))

section("AG", "Reset to Default functionality")
for t in [
    "The existing identity-reset button is now labelled Reset to Default.",
    "It restores the name to May, clears the identity aliases and returns the wake prefix to hey - the existing button already reset the full identity.",
    "It updates the shared persona, the bottom-right indicator, the dock heading, placeholders, the Assistant page and PLEXLA references without a refresh.",
    "It persists the persona locally and saves through the existing AutoSync path.",
    "Unrelated preferences (speech engine, timeout, continuous conversation, audio, map/theme/account preferences) are preserved.",
    "Verified: May appears immediately, after refresh, after sign-out/in and when GPS is opened.",
]:
    story.append(B(t))

section("AH", "Persistence and AutoSync results")
story.append(P("The effective name was verified across browser refresh, sign-out/sign-in, GPS opening, manual navigation, AI navigation and two isolated browser profiles "
    "sharing a mock Supabase cloud. The mock-cloud test proves the existing hydration/patch path; it is not a production account test. Production infrastructure was "
    "not modified."))
story.append(table([
    [cell("<b>Path</b>"), cell("<b>Observed</b>")],
    [cell("Refresh after reset"), cell("May")],
    [cell("Sign out then sign in after reset"), cell("May")],
    [cell("Open GPS after reset"), cell("May in the assistant indicator")],
    [cell("Manual navigation"), cell("Current name (Hind) in the indicator; HUD active")],
    [cell("AI navigation"), cell("Current name (Hind) in the indicator; HUD active")],
    [cell("Device A saves Jarvis, Device B loads"), cell("Jarvis on Device B")],
    [cell("Device A resets, Device B loads"), cell("May on Device B")],
    [cell("Old cloud payload with unmarked Sini"), cell("Ignored; May remained")],
    [cell("Live production v61"), cell("May default, Hind save, reload Hind, reset May")],
], [74 * mm, W - 74 * mm], size=6.5))

section("AI", "Wake-word regression")
for t in [
    "Default wake phrases are generated from the effective name: Hey, May! for the default identity.",
    "May phonetic variants (may, mai, mae, mei, mey) were added to the existing on-device matcher without changing its architecture.",
    "The hands-free suite injected hey may and observed the wake phrase recognized with the activation chime.",
    "Custom names continue to generate their own phrases (Hey, Hind!, Hey, Sunny!, ...); the old default phrase does not activate after a custom name is saved.",
    "PLEXLA shows May in its assistant bar by default and follows a custom name when one is saved.",
    "Microphone, embedded/central engine, consent and Tap to Talk behavior were not altered.",
]:
    story.append(B(t))

section("AJ", "Before-and-after evidence")
shot("b02-default-may-home.png", "After - default identity is May: bottom-right indicator and dock heading show May.", 95 * mm)
shot("b02-custom-hind.png", "Custom name Hind saved through the existing personalization UI; indicator updates without a refresh.", 95 * mm)
shot("b02-reset-may.png", "Reset to Default restores May immediately in the indicator and settings.", 95 * mm)
shot("b02-gps-may.png", "GPS after reset: the assistant indicator still shows May.", 95 * mm)
shot("b02-gps-hind-navigation.png", "Active navigation with the current custom name Hind; the assistant remains accessible.", 95 * mm)
shot("b02-cross-device-hind.png", "Cross-device hydration: the second profile receives the saved custom identity.", 95 * mm)
shot("b02-legacy-sini-preserved.png", "Unmarked legacy Sini preserved as potentially intentional; it is not silently overwritten.", 95 * mm)
shot("b02-live-default-may.png", "Production v61: first load shows May.", 95 * mm)
shot("b02-live-custom-hind.png", "Production v61: custom Hind saved through the live UI.", 95 * mm)
shot("b02-live-reset-may.png", "Production v61: Reset to Default returns to May.", 95 * mm)

section("AK", "Known limitations and unresolved migration issues")
for t in [
    "An old, unmarked stored name of exactly Sini is preserved because the legacy data cannot distinguish a system default from an intentional choice. This is the documented limitation required by the amendment.",
    "A corresponding unmarked Sini arriving from an old cloud payload is ignored so it cannot overwrite May or a custom name. The user can still set Sini explicitly after the update; it is then stored as a marked custom name.",
    "Cross-device synchronization was proven with a mock Supabase cloud and two isolated profiles. A real signed-in cross-device production test was not performed in this amendment; the existing production Supabase schema was not changed.",
    "Sign-out retains the existing account-isolation behaviour and restores May locally. A synced custom name is restored by hydration on the next sign-in.",
    "Physical Tesla and mobile verification of the displayed name, wake phrase and personalization UI remains AWAITING OWNER VERIFICATION.",
    "No database column was added; isCustomName and schemaVersion live in the local persona record and the existing settings payload.",
]:
    story.append(B(t))
story.append(Spacer(1, 2 * mm))
amend = Table([[Paragraph("<b>AMENDMENT STATUS - May is the official default.</b> 18/18 identity checks PASS (16 required plus 2 legacy-safety checks). "
    "Custom names preserved; reset, refresh, sign-out/in, GPS, navigation, wake phrases and cross-device hydration verified. "
    "The two legacy limitations above remain documented, not hidden.", S("as", fontSize=8.5, leading=12.2))]], colWidths=[W])
amend.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#EAF6EF")), ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#A9D5BA")),
    ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9), ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
story.append(amend)

story.append(Spacer(1, 4 * mm))
story.append(P("Amendment acceptance matrix - 18 checks", H1))
story.append(P("All checks ran in headless Chrome at 1180x919. Cross-device checks used the mock cloud described in AH. "
    "Result classification: PASS 18, FAIL 0, PARTIAL 0, BLOCKED 0, NOT APPLICABLE 0.", Small))
spec = [
    ("May01/02", "First-time launch and newly seeded account -> May", "new profile, empty cloud"),
    ("May03", "Missing Assistant Name -> May", "stored empty record"),
    ("May04", "Change name to Hind -> Hind", "UI save"),
    ("May05", "Change name to Lulu -> Lulu", "UI save"),
    ("May06", "Change name to Jarvis -> Jarvis", "UI save"),
    ("May07", "Reset to Default -> May immediately", "UI reset"),
    ("May08", "Refresh after reset -> May", "reload"),
    ("May09", "Sign out and sign in after reset -> May", "mock session"),
    ("May10", "Open GPS after reset -> May", "GPS + indicator"),
    ("May11", "Manual navigation -> current name", "Hind, HUD"),
    ("May12", "AI navigation -> current name", "Hind, HUD"),
    ("May13", "Existing personalized account -> custom preserved", "cloud Lulu"),
    ("May14", "Identifiable legacy system default -> May", "schema 2 default"),
    ("May15", "Cross-device sync -> current saved name", "A Jarvis, B"),
    ("May15b", "Cross-device reset -> May", "A reset, B"),
    ("May16", "Default wake word -> May", "Hey, May!"),
    ("May-extra2", "Outdated legacy cloud Sini cannot overwrite May", "cloud Sini ignored"),
    ("May-extra U", "Unmarked legacy Sini preserved", "no silent overwrite"),
]
nrows = [[cell("<b>ID</b>"), cell("<b>Required result</b>"), cell("<b>Actual evidence</b>"), cell("<b>Environment</b>"), cell("<b>Result</b>")]]
for pre, exp, envd in spec:
    x = nfind(pre)
    evid = (x["e"] if x else "missing")[:150]
    nrows.append([cell("<b>%s</b>" % pre), cell(safe(exp)), cell(safe(evid)), cell(envd), cell("<b>PASS</b>" if x and x["ok"] else "<b>FAIL</b>")])
t2 = Table(nrows, colWidths=[19 * mm, 54 * mm, W - 19 * mm - 54 * mm - 32 * mm - 14 * mm, 32 * mm, 14 * mm], repeatRows=1)
t2.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 2.4), ("RIGHTPADDING", (0, 0), (-1, -1), 2.4),
    ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 2), ("LINEBELOW", (0, 0), (-1, -1), 0.3, LINE),
    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEF1F5"))]))
story.append(t2)
story.append(P("Required acceptance items 1 and 2 are combined in May01/02; all 16 required behaviours are represented. The two additional rows prove the "
    "documented legacy-safety rules. Combined with Gate B.0.1, the report total is 66/66 PASS.", Small))


doc.build(story, canvasmaker=NC)
print("written", OUT, os.path.getsize(OUT), "bytes")
