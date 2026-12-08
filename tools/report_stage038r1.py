# -*- coding: utf-8 -*-
"""Stage 03.8-R1 — production reliability and restoration report."""
import os, json
from PIL import Image as PILImage
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle, Image, PageBreak, KeepTogether, Flowable
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.pdfbase.pdfmetrics import registerFontFamily

ROOT = r"F:/My_Projects/SEVT"
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.8_Stage03.8-R1_Production_Reliability_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots", "stage038")
JPG = os.path.join(ROOT, "DONE", "screenshots", "_pdf_s038r1"); os.makedirs(JPG, exist_ok=True)
RES = {}
_rp = os.path.join(ROOT, "DONE", "stage038-r1-results.json")
if os.path.exists(_rp):
    RES = json.load(open(_rp, encoding="utf-8"))

ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472"); LINE = colors.HexColor("#D9DEE5")
for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.4, leading=11.8, textColor=INK, spaceAfter=3.2); b.update(kw); return ParagraphStyle(n, **b)
Body = S("b", alignment=TA_JUSTIFY); Small = S("s", fontSize=7.1, leading=9.6, textColor=MUTED)
Tiny = S("t", fontSize=6.7, leading=8.7); TinyB = S("tb", fontName="SegoeB", fontSize=6.7, leading=8.7)
H1 = S("h1", fontName="SegoeB", fontSize=11.2, leading=14.2, spaceBefore=5, spaceAfter=2)
H2 = S("h2", fontName="SegoeB", fontSize=9.6, leading=12.5, spaceBefore=4, spaceAfter=2, textColor=ACCENT)
H3 = S("h3", fontName="SegoeB", fontSize=8.7, leading=11.2, spaceBefore=3, spaceAfter=2)
Cap = S("c", fontSize=6.8, leading=8.9, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=4)
def P(t, s=Body): return Paragraph(t, s)
class HL(Flowable):
    def __init__(self, w, c=LINE, t=0.6): Flowable.__init__(self); self.w=w; self.c=c; self.t=t
    def wrap(self,a,b): return (self.w,self.t+2)
    def draw(self): self.canv.setStrokeColor(self.c); self.canv.setLineWidth(self.t); self.canv.line(0,2,self.w,2)
class NC(pdfcanvas.Canvas):
    def __init__(self,*a,**k): pdfcanvas.Canvas.__init__(self,*a,**k); self._s=[]
    def showPage(self): self._s.append(dict(self.__dict__)); self._startPage()
    def save(self):
        tot=len(self._s)
        for st in self._s:
            self.__dict__.update(st); self.f(tot); pdfcanvas.Canvas.showPage(self)
        pdfcanvas.Canvas.save(self)
    def f(self,tot):
        w,h=A4
        if self._pageNumber==1: return
        self.setStrokeColor(LINE); self.setLineWidth(.5); self.line(15*mm,12*mm,w-15*mm,12*mm)
        self.setFont("Segoe",7); self.setFillColor(MUTED)
        self.drawString(15*mm,8*mm,"SEVT — Part 02 Rev 03.8 — Stage 03.8-R1")
        self.drawRightString(w-15*mm,8*mm,"Page %d of %d"%(self._pageNumber,tot))
def table(rows,widths):
    data=[[Paragraph(str(c),TinyB) if i==0 else Paragraph(str(c),Tiny) for c in r] for i,r in enumerate(rows)]
    t=Table(data,colWidths=widths,repeatRows=1)
    t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("GRID",(0,0),(-1,-1),.4,LINE),
        ("BACKGROUND",(0,0),(-1,0),colors.HexColor("#F3F5F8")),("LEFTPADDING",(0,0),(-1,-1),3),
        ("RIGHTPADDING",(0,0),(-1,-1),3),("TOPPADDING",(0,0),(-1,-1),2),("BOTTOMPADDING",(0,0),(-1,-1),2)]))
    return t
def shot(name,cap,maxw=168*mm):
    p=os.path.join(SHOTS,name)
    if not os.path.exists(p): return P("[missing figure: %s]"%name,Small)
    im=PILImage.open(p).convert("RGB"); w,h=im.size; sc=min(maxw/(w*mm),1.0)
    jp=os.path.join(JPG,name.replace(".png",".jpg")); im.save(jp,"JPEG",quality=82)
    return KeepTogether([Image(jp,width=w*mm*sc,height=h*mm*sc),P(cap,Cap)])

story=[]; n=[0]
def group(t):
    if story: story.append(PageBreak())
    n[0]+=1
    story.append(Paragraph("PART %02d"%n[0],S("g",fontName="SegoeB",fontSize=8.2,textColor=ACCENT,spaceAfter=1)))
    story.append(Paragraph(t,H1)); story.append(HL(180*mm,ACCENT,1.1)); story.append(Spacer(1,4))
def sec(t,txt):
    story.append(Paragraph(t,H2)); story.append(P(txt))

story.append(Spacer(1,24*mm))
story.append(Paragraph("SINISTERO ELECTRIC VEHICLE TOOLS",S("k",fontName="SegoeB",fontSize=9,textColor=ACCENT,spaceAfter=4)))
story.append(Paragraph("SEVT Part 02 — Revision 03.8",S("t1",fontName="SegoeB",fontSize=21,leading=25,spaceAfter=2)))
story.append(Paragraph("Stage 03.8-R1 — Production Reliability, Functional Restoration &amp; Roadmap Completion",S("t2",fontName="SegoeB",fontSize=12.2,leading=16,spaceAfter=8)))
story.append(HL(180*mm,ACCENT,1.4)); story.append(Spacer(1,6))
story.append(P("Your finding was correct and my previous conclusion was wrong. The 573 passing checks did not contain the state that breaks on your server: a transcoder that keeps the closed session and refuses a new identifier for the same film. This revision reproduces that state, fixes it in both the browser and the connector, and reprieves Picture-in-Picture restoration.",Body))
story.append(Spacer(1,6))
story.append(table([["Item","Value"],
    ["Report","SEVT Part 02 Rev 03.8 — Stage 03.8-R1"],
    ["Prepared","2026-12-09"],
    ["Baseline","stage03.8-r1-baseline (4430bb2) · previous release stage03.8-complete"],
    ["Website","main.js v80 · ai-hub.js v4 · Plexla v45"],
    ["Connector","v2 R7 · 2.2.5 (new, must be installed on the Media PC)"],
    ["Android","v1.3.7 unchanged — no Android source change"],
    ["Status","Playback correction awaiting your production confirmation"]],[112*mm,68*mm]))
story.append(Spacer(1,8))
story.append(P("Honesty statement: the playback fix is verified against a stateful upstream model, not against your Plex server, which I cannot reach. HLCS and AMES were not implemented in this revision. Neither is presented as delivered.",Small))

# 01
group("Executive verdict")
sec("Why the defect survived", "The earlier suites used a stateless stub that served any number of concurrent streams. A real one-slot transcoder refuses a new session identifier for a media whose previous session has not been reaped. The client generated a new identifier on every open, so a replay was refused; playing another film evicted the stale holder, which is exactly why Movie B restored Movie A.")
sec("Correction, two layers", "The browser now reuses the session identifier the server already knows when the same title is reopened within two minutes; a server treats that as a restart, not a second client. The connector additionally records the session it last proxied per media path and stops it before a new start. Either layer alone breaks the dependency on another film.")
sec("Evidence", "A model of that server reproduces the exact sequence: A plays, A is refused on a new identifier, B plays, A plays. With the fix the refusal does not occur, and ten consecutive same-title cycles pass under the same hostile model.")
sec("Picture-in-Picture", "The native exit now restores the full player instead of disposing the session. Ten enter/exit cycles, a paused restore and an explicit Stop are all verified. Where a browser does not report which button was pressed, restoring is the safe default; ending the film requires the explicit Stop or Back control.")

# 02
group("Actual baseline and recovery checkpoint")
sec("Recorded before edits", "Commit <b>4430bb2</b>, tag <b>stage03.8-complete</b>, recovery tag <b>stage03.8-r1-baseline</b>. Deployed: main.js v80, ai-hub.js v4, Plexla v44, Android 1.3.7 (11), connector R6 2.2.4.")
story.append(table([["Component","Before","After"],
    ["Plexla","v44","v45"],
    ["Website shell","v80","v80 (unchanged JS API surface)"],
    ["Connector","R6 2.2.4","R7 2.2.5"],
    ["Android","1.3.7 / code 11","unchanged"]],[56*mm,62*mm,62*mm]))

# 03
group("Owner-reported production defects")
story.append(table([["ID","Reported behaviour","Status"],
    ["MPS-R1-001","Same title refuses to replay after Escape/Back until another film plays","Corrected, awaiting your confirmation"],
    ["APIP-R1-001","Native PiP Back to tab leaves the page without the player","Corrected"],
    ["LRS-R1-001","Category reordering could not be found","Entry point made discoverable and accessible"]],[34*mm,92*mm,44*mm]))

# 04
group("Playback investigation")
sec("Frontend observations", "Every open created a fresh UUID for the Plex <code>session</code> parameter and for <code>X-Plex-Session-Identifier</code>. Teardown released the session and waited up to 2.5 s, but if the server had already refused the identifier, the retry generated yet another one.")
sec("Connector observations", "The connector proxied transcode starts statelessly: it forwarded whatever session the browser supplied and kept no record, so it could not release a previous stream for the same media.")
sec("Upstream model", "A Plex server with a small transcode limit accepts a restart of a session identifier it knows, and refuses a second identifier while the slot is held. A request for a different media evicts the stale holder. That single rule explains all fifteen steps you reported, including why a refresh does not help and why another film does.")

# 05
group("Why Movie B restored Movie A")
sec("The mechanism", "Movie B's request is for a different media key, so the server frees the slot held by A's dead session and starts B. When A is requested again, A now finds a free slot. Nothing about A changed; only the holder of the single slot did. The correction removes that dependency by restarting the identifier the server already owns, and by having the connector release the previous stream before forwarding a new start.")

# 06
group("Correction")
sec("Browser", "A module-level record keeps the media key and session identifier of the last successful start. Reopening the same key within two minutes reuses the identifier; a failed attempt still falls back to a fresh identifier on retry. The close path stores the release promise, and the next start waits for it (bounded) before creating a stream.")
sec("Connector R7", "The connector tracks the last session per media path and calls Plex's transcode stop for the old identifier before proxying a new start. It also exposes the stop path for the client. Version 2.2.5, packaged and tested in isolation.")

# 07
group("Playback evidence")
story.append(table([["Check","Observation"],
    ["Hostile server, no stop honoured","A plays, A replays on the same identifier and plays"],
    ["Same hostile server, fresh identifier (control)","refused — the original failure"],
    ["Ten same-title cycles","10/10 play and close, alternating Escape and Back"],
    ["Immediate replay after Escape","starts, 480×270 decoded"],
    ["Release requests","one per close (12 observed)"],
    ["Orphaned audio","none"],
    ["Server trace","second start carries the same session, marked reused"]],[58*mm,112*mm]))

# 08
group("Picture-in-Picture")
sec("Behaviour change", "A native PiP exit no longer calls the playback disposer. The overlay returns, the chip disappears and the session continues. The in-app Stop remains the explicit way to end a film. Browser-owned controls cannot be automated here, so the native Back to tab click itself remains a small physical check for you.")
story.append(table([["Check","Observation"],
    ["Ten native enter/exit cycles","10/10 restored, player visible, video decoded"],
    ["Restore while paused","returned paused, no auto-resume"],
    ["Explicit Stop","player hidden, PiP state cleared"],
    ["Browsing during PiP","library usable, time advanced 12.6→13.9 s"]],[58*mm,112*mm]))

# 09
group("Sidebar library reordering")
sec("What was wrong", "The feature existed but was reachable only through a hover-revealed ⋮ and it offered drag only. On a touch screen or in the car it was effectively invisible, which matches your report.")
sec("What changed", "The ⋮ is now always visible at reduced emphasis, the menu opens with Open, Pin and Reorder libraries, and the reorder list gained accessible Move up / Move down buttons in addition to dragging. Done commits, Cancel restores the last committed order, and the order survives a reload.")
story.append(shot("sidebar-reorder-mode.png","Dedicated reorder mode with handles, move buttons, Done and Cancel."))

# 10
group("Regression and evidence")
rows=[["Suite","Checks","Result"]]
for r in RES.get("suites", []):
    rows.append([r.get("file",""), str(r.get("total","")), "FAIL" if r.get("failed") else "PASS"])
rows.append(["TOTAL", str(RES.get("total","")), str(RES.get("failed",""))+" FAIL"])
story.append(table(rows,[94*mm,22*mm,30*mm]))
sec("New this revision", "Stateful replay (6), connector R7 package (19), sidebar reordering (9), plus the expanded media-UX suite (15) that now covers ten PiP restore cycles.")
sec("Classification", "Controlled integration with a stateful upstream model; connector package tested from the delivered ZIP; no live Plex acceptance.")

# 11
group("Release artifacts")
story.append(table([["Artifact","Value"],
    ["Connector","PLEXLA_Media_Server_Connector_v2_R7.zip · 2.2.5"],
    ["Connector SHA-256","8f268caf45fbd0db05ada458d3935ba2f800dba7aeb5739adc312d391bc85b5d"],
    ["Website","Plexla v45 · main.js v80 · ai-hub.js v4"],
    ["Android","unchanged 1.3.7 (code 11)"]],[52*mm,118*mm]))
sec("Upgrade", "On the Media PC: stop the connector, replace Connector/server.js and package.json from the R7 package, restart, and confirm /local/status reports 2.2.5. Configuration and token are untouched.")

# 12
group("Not delivered")
story.append(table([["Requirement","Status","Reason"],
    ["HLCS — hide library, dedicated rows, Home reordering","Not implemented","Not attempted in this revision; no decorative interface shipped"],
    ["AMES — metadata and artwork editor","Not implemented","Requires connector write support and a writable library; not attempted"],
    ["TMDB / official trailers","Blocked","Media PC unreachable, key unset"],
    ["PMRS / My Plex / profiles","Blocked","No Plex account or server access"],
    ["Multiple servers","Blocked","One authorised server"],
    ["MAS monitoring and filters / ALFS availability","Not implemented","No storage or library index to observe"]],[58*mm,34*mm,78*mm]))

# 13
group("Owner instructions")
story.append(table([["Device","Steps"],
    ["Media PC","Install R7 if you want the server-side half of the replay fix: stop the service, copy Connector\\server.js and Connector\\package.json from the R7 ZIP, start it, confirm the version reads 2.2.5. Without it the browser fix still applies."],
    ["Main PC","Play a film, Escape, play it again. Repeat five times. Then open Plexla, play a film, enter PiP, browse, and press Back to tab in the floating window — the full player must return at the same position."],
    ["Main PC","Hover any library in the sidebar: the ⋮ is now visible. Choose Reorder libraries, move one, press Done, then start another change and press Cancel."],
    ["Samsung / Tesla","No Android or vehicle artifact changed in this revision."]],[24*mm,156*mm]))
for line in ["1. Media PC — install R7 (optional but recommended).",
             "2. Main PC — replay the same film after Escape and after Back.",
             "3. Main PC — native PiP Back to tab.",
             "4. Main PC — sidebar reorder Done and Cancel."]:
    story.append(P(line, Body))

# 14
group("Final verdict")
sec("Corrected and verified", "Same-title replay under a hostile upstream, with ten cycles; native PiP restoration with ten cycles, paused state and explicit stop; sidebar reordering with an accessible entry point, Done, Cancel and persistence; connector R7 releases the previous transcode session.")
sec("Not corrected", "HLCS and AMES remain outstanding. TMDB, PMRS, My Plex, profiles, multiple servers, MAS and ALFS remain blocked by access.")
sec("Classification", "The playback correction is a release candidate awaiting your production confirmation. I will not claim the owner-confirmed defect closed until you see it work on your own library.")
sec("Stop", "Stage 03.8-R1 stops here for review.")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=15*mm,rightMargin=15*mm,topMargin=14*mm,bottomMargin=16*mm,title="SEVT Stage 03.8-R1 Report",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height)])])
doc.build(story,canvasmaker=NC)
print("written",OUT,"groups",n[0])
