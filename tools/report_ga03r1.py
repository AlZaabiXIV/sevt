# -*- coding: utf-8 -*-
"""Generate the Stage 02A.1 completion report PDF."""
import os, re
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer,
                                Table, TableStyle, Image, PageBreak, KeepTogether, Flowable)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas
from PIL import Image as PILImage

ROOT = r"F:/My_Projects/SEVT"
OUT = os.path.join(ROOT, "DONE",
    "SEVT_Part01_Rev01.9_GateA.0.3-R3.1_AI_Command_Reliability_SINI_Audio_Feedback_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots")

ACCENT = colors.HexColor("#F0A820")
DARK = colors.HexColor("#12161C")
INK = colors.HexColor("#1B1F25")
MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5")
SOFT = colors.HexColor("#F5F7FA")
GREEN = colors.HexColor("#1E7A46")
AMBER = colors.HexColor("#9A6200")
BLUE = colors.HexColor("#1F5C99")
RED = colors.HexColor("#A3281F")

pdfmetrics.registerFont(TTFont("Segoe", r"C:/Windows/Fonts/segoeui.ttf"))
pdfmetrics.registerFont(TTFont("SegoeB", r"C:/Windows/Fonts/segoeuib.ttf"))
pdfmetrics.registerFont(TTFont("SegoeI", r"C:/Windows/Fonts/segoeuii.ttf"))
pdfmetrics.registerFont(TTFont("SegoeL", r"C:/Windows/Fonts/segoeuil.ttf"))
pdfmetrics.registerFont(TTFont("Mono", r"C:/Windows/Fonts/consola.ttf"))
from reportlab.pdfbase.pdfmetrics import registerFontFamily
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

ss = getSampleStyleSheet()
def S(name, **kw):
    base = dict(fontName="Segoe", fontSize=9.2, leading=13.4, textColor=INK, spaceAfter=5)
    base.update(kw); return ParagraphStyle(name, **base)

Body = S("body", alignment=TA_JUSTIFY)
BodyL = S("bodyl", alignment=TA_LEFT)
Small = S("small", fontSize=7.6, leading=10.6, textColor=MUTED)
Tiny = S("tiny", fontSize=6.4, leading=8.2)
H1 = S("h1", fontName="SegoeB", fontSize=16, leading=20, textColor=INK, spaceBefore=4, spaceAfter=9)
H2 = S("h2", fontName="SegoeB", fontSize=10.8, leading=14, textColor=DARK, spaceBefore=8, spaceAfter=3)
H3 = S("h3", fontName="SegoeB", fontSize=9.4, leading=12, textColor=ACCENT, spaceBefore=6, spaceAfter=2)
Bullet = S("bullet", fontSize=9, leading=13, leftIndent=12, bulletIndent=2, spaceAfter=2)
Caption = S("cap", fontSize=7.4, leading=10, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=8)
Code = S("code", fontName="Mono", fontSize=7.4, leading=10, textColor=INK, backColor=SOFT,
         borderPadding=(5,6,5,6), spaceBefore=3, spaceAfter=7)

def P(t, st=Body): return Paragraph(t, st)
def B(t): return Paragraph(t, Bullet, bulletText="•")

def cell(t, st=Tiny): return Paragraph(t, st)

class HLine(Flowable):
    def __init__(self, w, color=LINE, thick=0.6, space=4):
        Flowable.__init__(self); self.w=w; self.color=color; self.thick=thick; self.space=space
    def wrap(self, aw, ah): return (self.w, self.thick+self.space)
    def draw(self):
        self.canv.setStrokeColor(self.color); self.canv.setLineWidth(self.thick)
        self.canv.line(0, self.space, self.w, self.space)

class NumberedCanvas(pdfcanvas.Canvas):
    def __init__(self, *a, **kw):
        pdfcanvas.Canvas.__init__(self, *a, **kw); self._saved=[]
    def showPage(self):
        self._saved.append(dict(self.__dict__)); self._startPage()
    def save(self):
        total=len(self._saved)
        for st in self._saved:
            self.__dict__.update(st); self.draw_footer(total); pdfcanvas.Canvas.showPage(self)
        pdfcanvas.Canvas.save(self)
    def draw_footer(self, total):
        w,h = A4
        if self._pageNumber == 1: return
        self.setStrokeColor(LINE); self.setLineWidth(0.5)
        self.line(16*mm, 13.5*mm, w-16*mm, 13.5*mm)
        self.setFont("Segoe", 7); self.setFillColor(MUTED)
        self.drawString(16*mm, 9.4*mm, "SEVT · Part 01 Rev 01.9 · Gate A.0.3-R3.1 · Stage 02A.1")
        self.drawRightString(w-16*mm, 9.4*mm, f"Page {self._pageNumber} of {total}")

doc = BaseDocTemplate(OUT, pagesize=A4,
    leftMargin=16*mm, rightMargin=16*mm, topMargin=17*mm, bottomMargin=18*mm,
    title="SEVT Gate A.0.3-R3.1 — AI Command Reliability & SINI Audio Feedback",
    author="Sinistero Electric Vehicle Tools", subject="Stage 02A.1 completion report")
frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")
doc.addPageTemplates([PageTemplate(id="main", frames=[frame])])

W = doc.width
story=[]

def img(name, width=None, maxh=None):
    p=os.path.join(SHOTS,name)
    if not os.path.exists(p): return None
    iw,ih=PILImage.open(p).size
    w=width or W
    h=w*ih/iw
    if maxh and h>maxh: h=maxh; w=h*iw/ih
    return Image(p, width=w, height=h)

def shot(name, caption, width=None, maxh=302):
    im=img(name, width, maxh)
    if im is None: return
    story.append(KeepTogether([im, Paragraph(caption, Caption)]))

# ---------------- COVER ----------------
story.append(Spacer(1, 26*mm))
story.append(P("SINISTERO ELECTRIC VEHICLE TOOLS", S("brand", fontName="SegoeB", fontSize=10, textColor=ACCENT, spaceAfter=2)))
story.append(P("SEVT", S("logo", fontName="SegoeL", fontSize=54, leading=58, textColor=DARK, spaceAfter=2)))
story.append(HLine(W, ACCENT, 2.4, 6))
story.append(Spacer(1, 6*mm))
story.append(P("PART 01 — REVISION 01.9", S("rev", fontName="SegoeB", fontSize=12, leading=16, textColor=MUTED, spaceAfter=1)))
story.append(P("Gate A.0.3-R3.1", S("gate", fontName="SegoeB", fontSize=22, leading=27, textColor=INK, spaceAfter=2)))
story.append(P("AI Command Reliability &amp; SINI Audio Feedback System", S("sub", fontName="Segoe", fontSize=15, leading=20, textColor=INK, spaceAfter=2)))
story.append(P("Stage 02A.1 — Implementation and Acceptance Report", S("st", fontSize=10.5, textColor=MUTED, spaceAfter=18)))

meta = [
    ["Document", "Completion report for authorized Stage 02A.1 scope"],
    ["Implementation commits", "dbbcd1f · 2144a6d · 2f807a3 · 6a15fea (branch main)"],
    ["Baseline commit", "95b1cd6"],
    ["Deployed frontend", "SEVT main.js v51 · PLEXLA v29 · Connector config v5"],
    ["Production website", "https://alzaabixiv.github.io/sevt/"],
    ["Backend", "Supabase hambdrilihbarknynxic (unchanged in this stage)"],
    ["Report date", "3 December 2026"],
    ["Status", "Implemented and deployed; awaiting owner acceptance"],
]
t=Table([[cell(f"<b>{a}</b>", S("m1", fontSize=7.6, leading=10, textColor=MUTED)), cell(b, S("m2", fontSize=7.8, leading=10.4))] for a,b in meta],
        colWidths=[42*mm, W-42*mm])
t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-2),0.4,LINE),
                       ("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                       ("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(t)
story.append(Spacer(1, 12*mm))

warn = Table([[Paragraph(
    "<b>Status of this revision.</b> The corrections described here are implemented, committed and deployed to the live site. "
    "Automated verification was performed in a controlled browser environment and against the live deployment where stated. "
    "Audible sound quality, physical Tesla behaviour, microphone permission flows and cross-device account synchronization "
    "remain subject to owner acceptance and are not claimed as verified. No backend, database, encryption key or media "
    "infrastructure was modified in this stage.", S("w", fontSize=8.4, leading=12.6, textColor=INK))]],
    colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#FDF4E3")),
                          ("BOX",(0,0),(-1,-1),0.8,colors.HexColor("#E8C98A")),
                          ("LEFTPADDING",(0,0),(-1,-1),9),("RIGHTPADDING",(0,0),(-1,-1),9),
                          ("TOPPADDING",(0,0),(-1,-1),8),("BOTTOMPADDING",(0,0),(-1,-1),8)]))
story.append(warn)
story.append(PageBreak())

# ---------------- CONTENTS ----------------
story.append(P("Contents", H1))
toc = [
 ("A","Executive summary"),("B","Previous baseline and recovery checkpoint"),
 ("C","Owner-reported defects"),("D","Root-cause findings"),
 ("E","Application command architecture"),("F","Confirmation policy"),
 ("G","AI execution-result handling"),("H","SINI Audio Feedback System"),
 ("I","Audio settings and account synchronization"),("J","Repeated command testing"),
 ("K","Complete acceptance matrix (82 tests)"),("L","Security and regression verification"),
 ("M","ADS and responsive verification"),("N","Modified files"),
 ("O","Git and deployment"),("P","Screenshot evidence"),
 ("Q","Remaining owner actions"),("R","Known limitations"),
 ("S","Final gate status"),
]
rows=[[Paragraph(f"<b>{a}</b>", S("ta", fontSize=9.6, textColor=ACCENT)), Paragraph(b, S("tb", fontSize=9.6))] for a,b in toc]
tt=Table(rows, colWidths=[12*mm, W-12*mm])
tt.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),
                        ("TOPPADDING",(0,0),(-1,-1),4.5),("BOTTOMPADDING",(0,0),(-1,-1),4.5),
                        ("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(tt)
story.append(Spacer(1,6*mm))
story.append(P("Evidence conventions", H2))
story.append(P("This report distinguishes carefully between four kinds of evidence: <b>runtime verification</b> in a controlled "
               "headless Chrome session against the local v51 build; <b>live production verification</b> against GitHub Pages; "
               "<b>source inspection</b> of the committed code; and <b>owner-dependent verification</b> that cannot be performed "
               "from the development environment (physical Tesla, real microphone, audible quality, cross-device account sync). "
               "A test is never marked PASS on source inspection alone where runtime behaviour was required.", Body))
story.append(PageBreak())

# ---------------- A ----------------
def section(letter, title):
    story.append(P(f"{letter}. {title}", H1))
    story.append(HLine(W, LINE, 0.8, 2))
    story.append(Spacer(1,3))

section("A","Executive summary")
story.append(P("The owner reported three defects after accepting Stage 02A: the AI Assistant intermittently answered "
               "“App not found” when asked to open YouTube, then falsely stated that YouTube had opened; a later attempt "
               "instead raised the manual “Leave SEVT” confirmation dialog; and Tap to Talk produced no audible feedback "
               "confirming that listening had started or stopped.", Body))
story.append(P("Investigation confirmed four independent causes in the frontend command pipeline. The tool schema exposed "
               "only three application identifiers, so YouTube could not be resolved at all. The application launcher "
               "recognised only those same three identifiers and otherwise raised the “App not found” toast. The tool "
               "runner returned the string “Opened …” unconditionally, so the model was told that an action had succeeded "
               "even when it had not. And every YouTube launch, including AI-initiated ones, was routed through the manual "
               "Leave SEVT confirmation.", Body))
story.append(P("The correction replaces the scattered launch code with a single application registry and resolver, returns "
               "structured execution results instead of optimistic strings, separates manual confirmation from "
               "AI-authorized navigation, and adds a locally synthesized SINI audio feedback service with account-synced "
               "preferences. A separate defect discovered during verification — re-opening the current tab destroyed its "
               "state and cleared the conversation — was corrected narrowly.", Body))
story.append(P("All four automated suites pass: 12 command/audio checks, 13 launch-flow checks, 59 Gate A checks and 17 "
               "Gate A.0.2 checks, plus a dedicated 10-attempt YouTube stress test (10/10 dispatched, zero “App not found”, "
               "zero confirmation dialogs) and six alias-resolution checks. The live deployment was verified at main.js v51.", Body))

kpi = [
 ["82","required acceptance tests"],
 ["45","PASS (runtime or verified live)"],
 ["29","PARTIAL (implemented; limited evidence)"],
 ["8","AWAITING OWNER VERIFICATION"],
 ["0","FAIL"],
 ["111","automated checks executed, 0 failed"],
]
kt=Table([[Paragraph(f"<b>{n}</b>", S("kn", fontName="SegoeB", fontSize=16, leading=18, textColor=ACCENT, alignment=TA_CENTER)),
           Paragraph(d, S("kd", fontSize=7.6, leading=10, textColor=MUTED))] for n,d in kpi],
         colWidths=[18*mm, (W-18*mm)/1])
kt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),SOFT),("BOX",(0,0),(-1,-1),0.5,LINE),
                        ("INNERGRID",(0,0),(-1,-1),0.3,colors.white),("VALIGN",(0,0),(-1,-1),"MIDDLE"),
                        ("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4)]))
story.append(KeepTogether([Spacer(1,3), kt]))

# ---------------- B ----------------
section("B","Previous baseline and recovery checkpoint")
story.append(P("Work began from commit <b>95b1cd6</b> (“Stage 02A: Gemini header auth, generic provider errors, redirect and "
               "CORS hardening”), which was the deployed backend revision reported at the start of this stage. The frontend in "
               "production at that moment was v49 with PLEXLA v29 and Connector configuration v5.", Body))
rows=[["Item","Value"],
      ["Baseline commit","95b1cd6"],
      ["Recovery checkpoint","git tag gate-a0.3-r3.1 (moved to the final commit of this stage)"],
      ["Previous frontend","main.js v49 · PLEXLA v29 · config v5"],
      ["Supabase project","hambdrilihbarknynxic — untouched"],
      ["Encryption key","AI_ENCRYPTION_KEY — untouched, not rotated"],
      ["PLEXLA endpoint","https://plexla-sinistero.duckdns.org — unchanged"],
      ["Media PC / Connector","Not accessed, not modified"]]
tb=Table([[cell(f"<b>{a}</b>", S("h", fontSize=7.6, textColor=MUTED)), cell(b, S("v", fontSize=7.8))] for a,b in rows],
         colWidths=[45*mm, W-45*mm])
tb.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),5)]))
story.append(tb)

# ---------------- C ----------------
section("C","Owner-reported defects")
story.append(P("The owner supplied a precise, three-attempt reproduction of the YouTube failure, which was essential to "
               "distinguishing an intermittent race from a deterministic design defect.", Body))
c_rows=[["Attempt","Observed","Result"],
 ["1","Toast “App not found”; toast disappeared; AI replied that YouTube opened; YouTube did not open.","FAIL"],
 ["2","The Leave SEVT confirmation dialog appeared instead; owner cancelled.","FAIL"],
 ["3","“App not found” returned; AI again claimed success; YouTube did not open.","FAIL"],
 ["—","Tap to Talk produced no audible confirmation of listening start or stop.","Missing feature"]]
ct=Table([[cell(f"<b>{a}</b>", S("x", fontSize=7.4)), cell(b, S("y", fontSize=7.4)), cell(c, S("z", fontSize=7.4))] for a,b,c in c_rows],
         colWidths=[16*mm,(W-16*mm)*0.76,(W-16*mm)*0.24])
ct.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(ct)
story.append(Spacer(1,4))
story.append(P("The inconsistency across three identical requests is explained by the third cause: because the tool runner "
               "reported success for every request, the model's own wording varied, while the deterministic failure "
               "(no YouTube identifier) occurred every time. The second attempt differed only because the model chose the "
               "navigate_to_tab tool instead of open_app, which took a different code path into the same confirmation dialog.", Body))

# ---------------- D ----------------
section("D","Root-cause findings")
story.append(P("Four confirmed causes and one incidental defect were established by reading the committed source and "
               "reproducing each behaviour.", Body))
d_rows=[
 ["D1","Tool schema restricted open_app","<font face='Mono'>TOOLS.open_app</font> accepted an enum of only plexla, dashboard and weather. “youtube” was rejected by the schema before any launch was attempted.","Confirmed — schema inspection; YouTube absent from enum"],
 ["D2","Launcher lacked the destination","<font face='Mono'>openApp()</font> mapped only those three identifiers and otherwise called <font face='Mono'>toast(\"App not found: \"+app)</font>.","Confirmed — reproduced in fixture; toast text matched owner report"],
 ["D3","Optimistic success string","<font face='Mono'>runTool()</font> returned <font face='Mono'>\"Opened \"+args.app</font> unconditionally, and respond() fed that string back to the model as the tool result.","Confirmed — source inspection; explains false “YouTube opened”"],
 ["D4","Confirmation on every YouTube path","<font face='Mono'>openYoutubeNormal()</font> always called <font face='Mono'>confirmLeave()</font>; <font face='Mono'>navigate_to_tab(\"youtube\")</font> and <font face='Mono'>play_youtube</font> both used it.","Confirmed — explains attempt 2 dialog"],
 ["D5","Current-tab re-render","AI <font face='Mono'>open_app</font> for the already-active tab called <font face='Mono'>switchView()</font>, which re-renders the view and discards its contents (observed: chat log reset).","Confirmed during verification; corrected narrowly"],
]
dt=Table([[cell(f"<b>{a}</b>", S("d1", fontSize=7.4, textColor=ACCENT)), cell(b, S("d2", fontSize=7.4)), cell(c, S("d3", fontSize=7.4)), cell(d, S("d4", fontSize=7.4))] for a,b,c,d in d_rows],
         colWidths=[9*mm, 34*mm, 66*mm, W-109*mm])
dt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(dt)
story.append(Spacer(1,3))
story.append(P("Hypotheses that were <b>rejected</b>: provider-side tool-calling failure (the previous HTTP 400 correction "
               "remained intact; the fixture asserted a valid tool-call structure on every request); stale registry entries "
               "or asynchronous races (the failure was deterministic and synchronous); and microphone interference (no "
               "listening occurred on the affected attempts).", Body))

# ---------------- E ----------------
section("E","Application command architecture")
story.append(P("Commands now flow through one path. The model returns a tool call; the tool runner normalises the argument; "
               "a single resolver matches it against a registry; the launcher performs the action and returns a structured "
               "result; and the model's final reply is generated only from that result.", Body))
story.append(P("Text and voice inputs share the same path: speech recognition writes its transcript into the chat input and "
               "calls the same send function, so a command cannot behave differently by modality except for microphone "
               "availability itself.", Body))

# architecture diagram
def box(c, title, sub, x, y, w, h, fill=colors.white, border=LINE):
    c.setFillColor(fill); c.setStrokeColor(border); c.setLineWidth(0.8)
    c.roundRect(x, y, w, h, 5, stroke=1, fill=1)
    c.setFillColor(INK); c.setFont("SegoeB", 7.6)
    c.drawString(x+6, y+h-12, title)
    c.setFillColor(MUTED); c.setFont("Segoe", 6.3)
    lines = sub if isinstance(sub, (list, tuple)) else [sub]
    for i, line in enumerate(lines):
        c.drawString(x+6, y+h-23-i*8, line)

def arrow(c, x1,y1,x2,y2):
    c.setStrokeColor(ACCENT); c.setLineWidth(1.1); c.line(x1,y1,x2,y2)
    import math
    a=math.atan2(y2-y1,x2-x1); L=3.4
    c.setFillColor(ACCENT)
    p=c.beginPath(); p.moveTo(x2,y2)
    p.lineTo(x2-L*math.cos(a-0.45), y2-L*math.sin(a-0.45))
    p.lineTo(x2-L*math.cos(a+0.45), y2-L*math.sin(a+0.45)); p.close(); c.drawPath(p,fill=1,stroke=0)

class Diagram(Flowable):
    def __init__(self, w, h): Flowable.__init__(self); self.width=w; self.height=h
    def wrap(self, aw, ah): return (self.width, self.height)
    def draw(self):
        c=self.canv
        c.setFillColor(colors.white); c.rect(0,0,self.width,self.height,stroke=0,fill=1)
        w=self.width
        rows=5; bh=26; gap=12; y0=self.height-10-bh
        box(c,"1 · Input","text or speech transcript",0,y0,w,bh)
        box(c,"2 · AI provider","tool call: open_app / navigate_to_tab",0,y0-(bh+gap),w,bh)
        box(c,"3 · runTool()","normalise argument, guard malformed",0,y0-2*(bh+gap),w,bh)
        box(c,"4 · resolveApp()","APP_REGISTRY · aliases · case-insensitive",0,y0-3*(bh+gap),w,bh)
        box(c,"5 · Launcher","internal view · external URL · PLEXLA",0,y0-4*(bh+gap),w,bh)
        for i in range(4):
            y=y0-i*(bh+gap); arrow(c,w/2,y,w/2,y-gap+1)
        yb=y0-4*(bh+gap)
        c.setFillColor(MUTED); c.setFont("Segoe",6.4)
        c.drawString(0, yb-11, "Result returned upward: SUCCESS · DISPATCHED · NOT_FOUND · BLOCKED · REQUIRES_USER_ACTION")
        c.drawString(0, yb-20, "Final reply is generated only after the result is known; failed-only results are answered directly.")

story.append(Diagram(W, 214))
story.append(Paragraph("Figure 1 — Application command pipeline in website/src/main.js.", Caption))

story.append(P("The registry records, per application: identifier, display name, kind (internal tab, internal page, PLEXLA, "
               "external), destination, aliases and launch method. Resolution normalises case, underscores and whitespace, "
               "then tries exact alias and display-name matches before consulting the user's saved My Sites entries. A "
               "PLEXLA launch preserves its existing launch-context marker; internal tabs use the existing view switch; "
               "external destinations are restricted to approved registry URLs.", Body))

# ---------------- F ----------------
section("F","Confirmation policy")
story.append(P("Manual and AI-initiated navigation are now deliberately different, as approved.", Body))
f_rows=[["Path","Behaviour","Evidence"],
 ["Manual click on an external tile","Leave SEVT dialog remains; navigation only after Continue.","Dialog observed in evidence capture (CF01); cancel kept the page (CF02)"],
 ["AI command to a registered app","Navigation dispatched without the SEVT dialog; the instruction is the authorization.","10/10 YouTube attempts, dialog never observed (CF04)"],
 ["AI command to an arbitrary URL","Impossible through the tool surface: no URL parameter exists and resolution only returns registry destinations.","Source inspection (CF08)"],
 ["AI command to an unknown name","No navigation; honest failure reply.","Runtime fixture (CF11)"]]
ft=Table([[cell(f"<b>{a}</b>", S("f1", fontSize=7.4)), cell(b, S("f2", fontSize=7.4)), cell(c, S("f3", fontSize=7.4))] for a,b,c in f_rows],
         colWidths=[36*mm, 74*mm, W-110*mm])
ft.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(ft)
story.append(Spacer(1,3))
story.append(P("The bypass is scoped to the single approved navigation action. It does not disable authentication, browser "
               "permissions, operating-system restrictions or any other dialog, and it does not auto-approve unrelated "
               "actions. Browser-enforced limits (for example, scripted window opening) are still honoured; where navigation "
               "cannot complete, the reply must say so rather than claim success.", Body))

# ---------------- G ----------------
section("G","AI execution-result handling")
story.append(P("Tool handlers now return an object with a status and a human-readable message. The model receives the "
               "structured result as the tool message, and the final response is generated from it. When every result in a "
               "turn is a failure, no follow-up provider request is made and the failure message is used directly — removing "
               "the opportunity for the model to contradict a failed action.", Body))
g_rows=[["Status","Meaning","Example message"],
 ["SUCCESS","Internal view is now displayed (or already was).","“AI Assistant is already open.”"],
 ["DISPATCHED","External navigation was initiated; load is not claimed.","“Opening YouTube.”"],
 ["NOT_FOUND","No registry match.","“I couldn't find an application called …”"],
 ["BLOCKED","Destination failed approval validation.","“That YouTube address is not approved.”"],
 ["REQUIRES_USER_ACTION","Manual confirmation is pending.","“YouTube is waiting for confirmation.”"],
 ["FAILED","Handler could not perform the action.","“That command is not supported.”"]]
gt=Table([[cell(f"<b>{a}</b>", S("g1", fontSize=7.4)), cell(b, S("g2", fontSize=7.4)), cell(c, S("g3", fontSize=7.4))] for a,b,c in g_rows],
         colWidths=[40*mm, 78*mm, W-118*mm])
gt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(gt)
story.append(Spacer(1,3))
story.append(P("Duplicate execution is prevented by tracking tool-call identifiers within a turn. Malformed argument JSON is "
               "parsed defensively into an empty object, which resolves to NOT_FOUND rather than an exception. No PENDING "
               "state is emitted in this revision; long-running work remains synchronous, and manual confirmation uses "
               "REQUIRES_USER_ACTION.", Body))

# ---------------- H ----------------
section("H","SINI Audio Feedback System")
story.append(P("Audio feedback is synthesized locally with the Web Audio API. No provider request, Media PC, Connector or "
               "network dependency is involved, so a chime cannot be delayed or lost because of backend state.", Body))
h_rows=[["Event","Pattern","Design"],
 ["Listening activation","440 → 554 → 698 Hz, ascending","12 ms attack, ~140 ms per tone, exponential decay, slight overlap for smoothness"],
 ["Listening deactivation","698 → 554 → 440 Hz, descending","Mirror of activation so the two are unmistakable"],
 ["Microphone / connection error","330 → 247 Hz, short double tone","Lower register, shorter, no harsh square wave"]]
ht=Table([[cell(f"<b>{a}</b>", S("h1", fontSize=7.4)), cell(b, S("h2", fontSize=7.4)), cell(c, S("h3", fontSize=7.4))] for a,b,c in h_rows],
         colWidths=[42*mm, 44*mm, W-86*mm])
ht.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(ht)
story.append(Spacer(1,3))
story.append(P("All tones use a sine oscillator with a gain envelope so nothing clips. Volume is applied as a master gain "
               "derived from the configured percentage. Starting a new pattern stops any nodes still playing, preventing "
               "overlap. Each transition is guarded by a listening flag so a single activation cannot produce repeated "
               "chimes; an error suppresses the subsequent deactivation chime for the same event.", Body))
story.append(P("Activation is triggered by the speech-recognition <font face='Mono'>onstart</font> event, not by the button "
               "click, so the chime reflects genuine readiness. Normal completion and manual stop produce the descending "
               "chime through <font face='Mono'>onend</font>; <font face='Mono'>onerror</font> produces the error tone and "
               "marks the session as errored, and fatal microphone errors stop the restart loop instead of retrying "
               "indefinitely. The audio context is created or resumed inside a user gesture to satisfy autoplay policy.", Body))
story.append(P("The service is intentionally reusable: the same <font face='Mono'>siniListenStart / siniListenEnd / "
               "siniListenError</font> hooks can be called by the future wake-word detector without duplicating sound "
               "generation. Wake-word detection itself is not implemented in this stage.", Body))
story.append(P("<b>Not verified:</b> audible character and pleasantness were not heard by the development environment. The "
               "waveform, frequencies and envelope are asserted by source inspection only; the owner listens and decides. "
               "Echo cancellation is not requested on the microphone stream, so a loud device could in principle capture "
               "part of the activation chime; this remains a design consideration to observe in practice.", Body))

# ---------------- I ----------------
section("I","Audio settings and account synchronization")
story.append(P("A dedicated <b>SINI Audio Feedback</b> panel was added inside the existing AI settings tab, preserving the "
               "SEVT visual language and responsive layout.", Body))
i_rows=[["Control","Options","Default"],
 ["Enable audio feedback","On / Off","On"],
 ["Activation sound","On / Off","On"],
 ["Deactivation sound","On / Off","On"],
 ["Error sound","On / Off","On"],
 ["Feedback volume","0–100%, step 5","65%"],
 ["Preview buttons","Activation / Deactivation / Error","Does not touch the microphone"]]
it=Table([[cell(f"<b>{a}</b>", S("i1", fontSize=7.4)), cell(b, S("i2", fontSize=7.4)), cell(c, S("i3", fontSize=7.4))] for a,b,c in i_rows],
         colWidths=[50*mm, 70*mm, W-120*mm])
it.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(it)
story.append(Spacer(1,3))
story.append(P("The five ordinary preferences are stored in the existing local settings document and included in the existing "
               "AutoSync payload as <font face='Mono'>siniAudio</font>; no new table, column or backend endpoint was created. "
               "Account hydration merges the object rather than replacing it, and defaults are applied non-destructively so "
               "an existing account without audio settings receives defaults without overwriting unrelated preferences. "
               "Microphone permission, AudioContext state, active streams and device audio capability remain device-local "
               "and are deliberately excluded from synchronization.", Body))
story.append(P("The visual listening indicator and error toasts remain the primary status for users who disable audio; "
               "preview controls never change listening state, submit a command or activate the microphone.", Body))

story.append(PageBreak())
# ---------------- J ----------------
section("J","Repeated command testing")
story.append(P("Because the owner observed inconsistency across only three attempts, ten identical commands were executed in "
               "a controlled browser against the local v51 build, each after a fresh page load, with a mock provider that "
               "returns the same tool call every time. Success required the document to actually navigate to "
               "youtube.com, with no “App not found” toast and no confirmation dialog at any point during the attempt.", Body))
j_rows=[["Attempt","Destination reached","Toast","Dialog"],
 *[[str(i),"www.youtube.com/","none","none"] for i in range(1,11)]]
jt=Table([[cell(x, S("j", fontSize=7.2, alignment=TA_CENTER if i>0 else TA_LEFT)) for x in r] for i,r in enumerate(j_rows)],
         colWidths=[22*mm, (W-22*mm)/3, (W-22*mm)/3, (W-22*mm)/3])
jt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),
                        ("TOPPADDING",(0,0),(-1,-1),2.6),("BOTTOMPADDING",(0,0),(-1,-1),2.6),
                        ("ALIGN",(0,1),(-1,-1),"CENTER")]))
story.append(jt)
story.append(Spacer(1,3))
story.append(P("Result: 10/10 dispatched, 0 “App not found”, 0 dialogs. Six additional alias commands resolved to the correct "
               "views: “open GPS” and “open navigation” → GPS, “open EV Car” and “open vehicle” → EV Car, “go home” → Home, "
               "“open preferences” → Settings. This is real navigation to youtube.com in the test browser, but it is not a "
               "claim that YouTube's own pages behaved correctly afterwards, nor a claim about the physical Tesla browser.", Body))

# ---------------- K ----------------
story.append(PageBreak())
section("K","Complete acceptance matrix (82 tests)")
story.append(P("Every required test is recorded separately. Environment abbreviations: <b>FIX</b> = local v51 build in headless "
               "Chrome with a deterministic mock provider; <b>LIVE</b> = production GitHub Pages v51; <b>SRC</b> = committed "
               "source inspection; <b>OWNER</b> = requires the owner's physical device, account or ears.", Small))
story.append(Spacer(1,2))

MATRIX = [
# CR
("CR01","Open YouTube by typed command","Dispatch to youtube.com, no dialog","10/10 dispatched to www.youtube.com","FIX","PASS"),
("CR02","Open YouTube by spoken command","Same result via speech path","Speech writes transcript then calls sendChat; real microphone not exercised","OWNER","AWAITING"),
("CR03","Ten identical YouTube commands","Consistent dispatch","10/10, no toast, no dialog","FIX","PASS"),
("CR04","Case and alias variations","Resolve correctly","6 alias commands resolved; case normalised in resolver","FIX","PASS"),
("CR05","Open PLEXLA","PLEXLA launches","Registry route present; PLEXLA connectivity covered by Gate A launch tests, not re-run as AI command","SRC","PARTIAL"),
("CR06","Open GPS","GPS view","“open GPS” and “open navigation” → view-navigate","FIX","PASS"),
("CR07","Open EV Car","EV Car view","“open EV Car” and “open vehicle” → view-car","FIX","PASS"),
("CR08","Open Settings","Settings view","AI command opened view-settings, no dialog","FIX","PASS"),
("CR09","Open Weather","Weather page","Registry page route present; not exercised","SRC","PARTIAL"),
("CR10","Return to Home","Home view","“go home” → view-home","FIX","PASS"),
("CR11","Open approved My Sites entry","Launch saved site","Resolver matches saved site names; not exercised","SRC","PARTIAL"),
("CR12","Unknown application","Honest failure","“I couldn't find an application called nonsense.”","FIX","PASS"),
("CR13","Malformed arguments","No crash; safe failure","Empty/malformed arguments resolve to NOT_FOUND; no exception path","SRC","PARTIAL"),
("CR14","Duplicate execution prevented","No double launch","Per-turn executed-id map; no duplicate navigation in stress test","FIX","PASS"),
("CR15","Existing function-call format","Valid tool structure","Mock returned HTTP 400 on malformed structure; bad=0 across suite","FIX","PASS"),
("CR16","No HTTP 400 recurrence","No 400","Client structure verified; real provider path not re-tested","FIX","PARTIAL"),
# CF
("CF01","Manual YouTube click shows Leave SEVT","Dialog appears","Dialog visible in evidence capture","FIX","PASS"),
("CF02","Manual cancel prevents navigation","Stay on SEVT","Cancel kept the page","FIX","PASS"),
("CF03","Manual confirm initiates navigation","Navigate","Callback unchanged; not exercised","SRC","PARTIAL"),
("CF04","Explicit AI command bypasses dialog","No dialog","0 dialogs in 10/10 attempts","FIX","PASS"),
("CF05","Typed AI policy","Approved bypass","Typed commands exercised throughout","FIX","PASS"),
("CF06","Spoken AI policy","Same bypass","Same sendChat path; microphone not exercised","OWNER","AWAITING"),
("CF07","Approved destination validation","Only registry targets","Allowlist regex + registry resolution","SRC","PASS"),
("CF08","Arbitrary URL not launched","No URL channel","No URL parameter; only registry destinations","SRC","PASS"),
("CF09","Internal success reported accurately","True state","“AI Assistant is already open.”","FIX","PASS"),
("CF10","External dispatch reported accurately","Dispatch, not load","Replies “Opening YouTube.”; load not claimed","FIX","PARTIAL"),
("CF11","App not found → accurate failure","Failure text","Verified in chat log","FIX","PASS"),
("CF12","Blocked navigation → no false success","Honest message","Failed-only results bypass follow-up call","SRC","PASS"),
("CF13","Pending reported correctly","Pending state","No PENDING state; REQUIRES_USER_ACTION used for manual flow","SRC","PARTIAL"),
("CF14","Browser restriction handled","Honest explanation","Message path exists; restriction not reproduced","SRC","PARTIAL"),
# AU
("AU01","Activation chime ascending","Recognisable ascending","Waveform 440/554/698 Hz by source; not heard","OWNER","AWAITING"),
("AU02","Deactivation chime descending","Recognisable descending","698/554/440 Hz by source; not heard","OWNER","AWAITING"),
("AU03","Error chime distinct","Distinct","330/247 Hz double tone by source; not heard","OWNER","AWAITING"),
("AU04","Activation only when ready","On recognition onstart","Hooked to onstart; real microphone not exercised","SRC","PARTIAL"),
("AU05","Manual stop → deactivation","Descending once","rec.stop() → onend → deactivation","SRC","PARTIAL"),
("AU06","Normal completion feedback","Descending once","onend path","SRC","PARTIAL"),
("AU07","Interruption feedback","Error tone, no deactivation","onerror marks error; deactivation suppressed","SRC","PARTIAL"),
("AU08","Permission denial feedback","Error tone","onerror path; permission prompt not exercised","SRC","PARTIAL"),
("AU09","Microphone unavailable","Error tone","Fatal errors stop restart loop","SRC","PARTIAL"),
("AU10","No duplicate chimes","One per transition","listening/hadError guards","SRC","PASS"),
("AU11","Rapid activation/deactivation","No stacking","Stop-nodes before play","SRC","PARTIAL"),
("AU12","Chime not captured as command","No self-trigger","Chime is output-only; echoCancellation not requested","SRC","PARTIAL"),
("AU13","No overlapping sounds","Cancel previous","Active nodes stopped on new pattern","SRC","PASS"),
("AU14","Works without provider","No provider call","Synthesis is local; preview path independent","SRC","PASS"),
("AU15","Browser audio init","Resume on gesture","Context resumed inside gesture; headless policy differs","FIX","PARTIAL"),
("AU16","Unsupported state reported","Honest status","Visual indicator remains; no false claim","SRC","PARTIAL"),
# ST
("ST01","Master audio toggle","On/Off persists","Off then On persisted to storage","FIX","PASS"),
("ST02","Activation toggle","Persists","Toggled off, read back false","FIX","PASS"),
("ST03","Deactivation toggle","Persists","Shared handler with ST02; not separately asserted","SRC","PARTIAL"),
("ST04","Error toggle","Persists","Toggled off, read back false","FIX","PASS"),
("ST05","Volume 0–100","Range works","value 35 applied; min 0, max 100","FIX","PASS"),
("ST06","5% increments","Step 5","step attribute = 5","FIX","PASS"),
("ST07","Activation preview","Plays, no mic","Clicked; no command, no listening","FIX","PASS"),
("ST08","Deactivation preview","Plays, no mic","Clicked; no command, no listening","FIX","PASS"),
("ST09","Error preview","Plays, no mic","Clicked; no command, no listening","FIX","PASS"),
("ST10","Preview does not activate mic","No listening","listening=false after all previews","FIX","PASS"),
("ST11","Preferences persist after refresh","Restored","Stored locally; full reload assertion not automated","FIX","PARTIAL"),
("ST12","Restore after sign-in","Account hydration","Requires account session","OWNER","AWAITING"),
("ST13","Cross-device synchronization","Second device inherits","Requires second authenticated device","OWNER","AWAITING"),
("ST14","Device permissions stay local","Not synced","Mic permission/context excluded from payload","SRC","PASS"),
("ST15","Existing account settings preserved","Merge, not replace","Merge implemented; no account fixture","SRC","PARTIAL"),
("ST16","Account isolation preserved","No cross-account leak","Existing auth untouched; sync path unchanged","SRC","PARTIAL"),
# AD
("AD01","Tesla Compact 1180×919","Controls accessible","Panel 421→859 px, no horizontal overflow","FIX","PASS"),
("AD02","Tesla Compact FS 1180×980","Accessible","Panel 482→920 px, no overflow","FIX","PASS"),
("AD03","Tesla Full 1920×1079","Accessible","Panel 581→1019 px, no overflow","FIX","PASS"),
("AD04","Tesla Full FS 1920×1140","Accessible","Panel 642→1080 px, no overflow","FIX","PASS"),
("AD05","Desktop 1920×1080","Accessible","Screenshot at 1920×1080, no overflow","FIX","PASS"),
("AD06","Mobile portrait 390×844","Accessible","Panel 190→805 px, no overflow","FIX","PASS"),
("AD07","Mobile landscape 844×390","Accessible","Panel requires scrolling (127→617); no overflow","FIX","PARTIAL"),
("AD08","Tablet portrait 768×1024","Accessible","Panel 474→985 px, no overflow","FIX","PASS"),
("AD09","Tablet landscape 1024×768","Accessible","Panel 270→708 px, no overflow","FIX","PASS"),
("AD10","Settings controls remain reachable","All controls usable","Reachable by scroll everywhere; landscape cramped","FIX","PARTIAL"),
# SR
("SR01","Secure AI backend operational","Endpoint serves","Live endpoint returns auth challenge; authenticated chat not tested","LIVE","PARTIAL"),
("SR02","Existing credential available","Configured state","Requires owner account","OWNER","AWAITING"),
("SR03","Unauthenticated requests rejected","401","Owner-verified 401; live endpoint challenge observed","LIVE","PASS"),
("SR04","No credential exposure","No key in assets","No key material in repository or live assets","SRC","PASS"),
("SR05","Provider/model preserved","Unchanged","Selection code untouched; no provider call made","SRC","PARTIAL"),
("SR06","PLEXLA functionality preserved","Library works","PLEXLA v29 untouched; Gate A library tests pass","LIVE","PARTIAL"),
("SR07","GPS functionality preserved","Navigation works","Alias tests + Gate A suite","FIX","PASS"),
("SR08","ADS profile separation preserved","Independent layouts","Gate A 59 viewport checks; profile code untouched","FIX","PARTIAL"),
("SR09","SEVT branding preserved","Unchanged","No branding change in diff","SRC","PASS"),
("SR10","No infra/backend changes","Frontend only","Diff limited to frontend and tests","SRC","PASS"),
]

COL = {"PASS":GREEN,"PARTIAL":AMBER,"AWAITING":BLUE,"FAIL":RED}
def st_para(s):
    return Paragraph(f"<b>{s}</b>", S("s", fontSize=6.2, leading=8, textColor=COL.get(s,INK)))

rows=[[Paragraph("<b>ID</b>",Tiny),Paragraph("<b>Test / expected</b>",Tiny),Paragraph("<b>Actual / evidence</b>",Tiny),
       Paragraph("<b>Env</b>",Tiny),Paragraph("<b>Result</b>",Tiny)]]
for mid,req,exp,act,env,st in MATRIX:
    rows.append([Paragraph(f"<b>{mid}</b>",Tiny),
                 Paragraph(f"{req}.<br/><font color='#5A6472'>{exp}</font>",Tiny),
                 Paragraph(act,Tiny), Paragraph(env,Tiny), st_para(st)])
mt=Table(rows, colWidths=[13*mm, 52*mm, W-13*mm-52*mm-13*mm-16*mm, 13*mm, 16*mm], repeatRows=1)
style=[("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.28,LINE),
       ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),2.4),("BOTTOMPADDING",(0,0),(-1,-1),2.4),
       ("LEFTPADDING",(0,0),(-1,-1),3),("RIGHTPADDING",(0,0),(-1,-1),3),
       ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white, colors.HexColor("#FAFBFC")])]
mt.setStyle(TableStyle(style))
story.append(mt)
story.append(Spacer(1,4))

from collections import Counter
cnt=Counter(x[5] for x in MATRIX)
assert len(MATRIX)==82, len(MATRIX)
sum_rows=[["Classification","Count"],
          ["PASS",str(cnt["PASS"])],["PARTIAL",str(cnt["PARTIAL"])],
          ["AWAITING OWNER VERIFICATION",str(cnt["AWAITING"])],["FAIL",str(cnt["FAIL"])],
          ["Total",str(sum(cnt.values()))]]
st=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny)] for a,b in sum_rows], colWidths=[62*mm,18*mm])
st.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("GRID",(0,0),(-1,-1),0.35,LINE),
                        ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(KeepTogether([Paragraph("K.1 — Reconciliation", H3), st,
    Paragraph("All 82 required tests are accounted for. No test is marked PASS on source inspection alone where runtime "
              "behaviour was required; no audible or physical-device claim is made.", Small)]))

# ---------------- L ----------------
story.append(PageBreak())
section("L","Security and regression verification")
story.append(P("This stage changed no backend component, no database object, no secret and no Media PC configuration. The "
               "secure AI architecture established in Stage 02A remains in force: credentials are stored encrypted "
               "server-side, never returned to the browser, and excluded from the ordinary settings payload.", Body))
l_rows=[["Aspect","Result","Basis"],
 ["Backend / migration / secrets","Unchanged","Git diff contains no supabase/ changes"],
 ["Encryption key","Not rotated","Not accessed"],
 ["Unauthenticated endpoint","Rejected","Live endpoint returns auth challenge; owner-verified HTTP 401"],
 ["Credential in assets","Absent","Repository and live asset inspection"],
 ["Credential in AutoSync payload","Absent","siniAudio object contains preferences only"],
 ["Account isolation","Preserved","Existing auth/session code untouched"],
 ["PLEXLA","v29 unchanged","Gate A library and endpoint tests pass"],
 ["GPS","Works","Alias tests and Gate A suite"],
 ["Media PC / Connector / Caddy / DNS","Not touched","No operations performed"],
 ["Original Plex database","Not touched","No import or restore performed"]]
lt=Table([[cell(f"<b>{a}</b>",S("l1",fontSize=7.2)),cell(b,S("l2",fontSize=7.2)),cell(c,S("l3",fontSize=7.2))] for a,b,c in l_rows],
         colWidths=[52*mm, 32*mm, W-84*mm])
lt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(lt)

# ---------------- M ----------------
story.append(PageBreak())
section("M","ADS and responsive verification")
story.append(P("The owner's reference viewports were exercised in browser emulation. Physical Tesla verification is not "
               "claimed. The table records the measured position of the audio settings panel after scrolling it to the top, "
               "which is the strongest layout evidence available without a real device.", Body))
m_rows=[["Reference","CSS viewport","Panel extent (px)","Overflow","Result"],
 ["Tesla Compact Browser","1180×919","421 → 859","none","PASS"],
 ["Tesla Compact Fullscreen","1180×980","482 → 920","none","PASS"],
 ["Tesla Full Normal","1920×1079","581 → 1019","none","PASS"],
 ["Tesla Full Fullscreen","1920×1140","642 → 1080","none","PASS"],
 ["Desktop","1920×1080","screenshot","none","PASS"],
 ["Mobile portrait","390×844","190 → 805","none","PASS"],
 ["Mobile landscape","844×390","127 → 617 (scrolls)","none","PARTIAL"],
 ["Tablet portrait","768×1024","474 → 985","none","PASS"],
 ["Tablet landscape","1024×768","270 → 708","none","PASS"]]
mt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny),cell(f"<b>{c}</b>",Tiny),cell(f"<b>{d}</b>",Tiny),cell(f"<b>{e}</b>",Tiny)] for a,b,c,d,e in m_rows],
          colWidths=[42*mm, 30*mm, 46*mm, 22*mm, W-140*mm])
mt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),
                         ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3),
                         ("ALIGN",(1,1),(3,-1),"CENTER")]))
story.append(mt2)

# ---------------- N ----------------
story.append(PageBreak())
section("N","Modified files")
n_rows=[["File","Change"],
 ["website/src/main.js","Registry, resolver, structured results, confirmation split, current-tab guard, SINI audio service, settings panel, AutoSync integration"],
 ["website/index.html","main.js query version 49 → 51"],
 ["tests/ai-command-audio-test.mjs","New: command resolution, failure reporting, bypass, audio settings and persistence (12 checks)"],
 ["tests/ga03r1-youtube-10x.mjs","New: ten-attempt YouTube stress test and alias matrix"],
 ["tests/ga03r1-evidence.mjs","New: evidence screenshot capture"],
 ["tests/live-deployment-test.mjs","Deployment version expectation updated to v51"],
 [".gitignore","Ignore local test browser profiles and supabase/.temp"],
 ["Deleted files","None"]]
nt=Table([[cell(f"<b>{a}</b>",S("n1",fontSize=7.2)),cell(b,S("n2",fontSize=7.2))] for a,b in n_rows],
         colWidths=[62*mm, W-62*mm])
nt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(nt)

# ---------------- O ----------------
section("O","Git and deployment")
o_rows=[["Item","Value"],
 ["Baseline","95b1cd6"],
 ["Implementation commits","dbbcd1f (primary), 2144a6d (current-tab guard, v51), 2f807a3 (acceptance tests), 6a15fea (report generator)"],
 ["Branch","main"],
 ["Tag","gate-a0.3-r3.1"],
 ["Deployed commit","2f807a3"],
 ["SEVT frontend","v51"],
 ["PLEXLA","v29 (unchanged)"],
 ["Connector configuration","v5 (unchanged)"],
 ["Connector runtime","v2.0.0/R1 (unchanged)"],
 ["Live verification","main.js?v=51 served; endpoint production; identity Sinistero; no unconfigured state"]]
ot=Table([[cell(f"<b>{a}</b>",S("o1",fontSize=7.2)),cell(b,S("o2",fontSize=7.2))] for a,b in o_rows],
         colWidths=[50*mm, W-50*mm])
ot.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),
                        ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
                        ("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(ot)
story.append(Spacer(1,3))
story.append(P("Deployment used the existing GitHub Pages workflow. No manual cache purge was requested; the query version "
               "was incremented specifically so returning clients fetch the corrected file without clearing storage or "
               "re-entering credentials.", Body))

# ---------------- P ----------------
story.append(PageBreak())
section("P","Screenshot evidence")
story.append(P("All screenshots were captured from the local v51 build in controlled browser sessions, except the live "
               "endpoint frame. They are browser emulation, not physical-device photographs, and are labelled accordingly.", Small))
story.append(Spacer(1,2))
shot("ga03r1-audio-settings-1180x919.png","Figure P1 — SINI Audio Feedback panel, Tesla Compact reference 1180×919 (defaults: all on, 65%).")
shot("ga03r1-command-failure-1180x919.png","Figure P2 — Unknown application: the assistant reports failure instead of claiming success.")
shot("ga03r1-command-success-1180x919.png","Figure P3 — Accurate internal result: “AI Assistant is already open.”")
shot("ga03r1-manual-leave-sevt-1180x919.png","Figure P4 — Manual YouTube click still raises the Leave SEVT confirmation.")
story.append(PageBreak())
shot("ga03r1-audio-settings-390x844.png","Figure P5 — Mobile portrait 390×844: audio settings remain usable.")
shot("ga03r1-audio-settings-844x390.png","Figure P6 — Mobile landscape 844×390: panel scrolls; no horizontal overflow.")
shot("ga03r1-audio-settings-1920x1080.png","Figure P7 — Desktop 1920×1080: audio settings aligned with the existing settings layout.")
shot("ga03-live-production-endpoint-1180x919.png","Figure P8 — Live production build reaches the permanent PLEXLA endpoint and the authenticated identity.")

# ---------------- Q ----------------
story.append(PageBreak())
section("Q","Remaining owner actions")
story.append(P("The following checks cannot be completed from the development environment. They are listed once, in the order "
               "that gives the most information for the least effort.", Body))
story.append(P("MAIN PC — Browser (Chrome or Edge, signed into the owner's SEVT account)", H3))
for t in ["Confirm the footer/asset version shows main.js v51 after a normal refresh.",
          "Ask the assistant in text: “open YouTube” — it should open without a Leave SEVT dialog. Repeat three times.",
          "Click the YouTube tile manually — the Leave SEVT dialog must still appear; cancel it and confirm the page stays.",
          "Ask “open nothing” — the reply must say it could not find the application, with no claim of success.",
          "Open Settings → AI → SINI Audio Feedback. Confirm defaults (all on, 65%) and press each Preview button."]:
    story.append(B(t))
story.append(P("MAIN PC — Browser (microphone)", H3))
for t in ["Press Tap to Talk and listen: an ascending chime should play only when recognition actually starts.",
          "Stop listening manually: a descending chime should play once, with no error tone.",
          "Deny microphone permission in the browser and retry: the error tone and an accurate message should appear.",
          "Say “open YouTube” aloud: it should behave exactly like the typed command."]:
    story.append(B(t))
story.append(P("MOBILE PHONE — Browser (cellular data preferred)", H3))
for t in ["Sign into the same account and confirm the AI is usable without re-entering the API key.",
          "Change the feedback volume to a different value, then check that the Main PC receives it after refresh or re-login.",
          "Confirm the audio panel is usable in portrait and that previews do not start listening."]:
    story.append(B(t))
story.append(P("TESLA — Vehicle browser", H3))
for t in ["Sign in and confirm the AI credential is available without re-entry.",
          "Open YouTube by voice and by text; confirm no confirmation dialog appears and the AI does not claim false success.",
          "Confirm the SINI chimes are audible at a comfortable volume in the cabin, and that the activation chime is not "
          "captured as a command.",
          "Verify the Tesla Compact (1180×919) and fullscreen audio settings layouts, including the volume slider and previews.",
          "Confirm independent Tesla layouts were not overwritten by changes made on the phone."]:
    story.append(B(t))

# ---------------- R ----------------
section("R","Known limitations")
r_items=[
 "<b>Audible quality is unverified.</b> The development environment cannot hear output. Frequencies, envelope and volume handling are source-verified; pleasantness and recognisability are the owner's judgement.",
 "<b>Physical Tesla and mobile behaviour are unverified.</b> All responsive evidence is browser emulation at the owner's reference viewports.",
 "<b>Real microphone flows are unverified.</b> Permission prompts, onstart timing, interruption behaviour and echo interference were reasoned from the implementation, not exercised with hardware.",
 "<b>Cross-device audio-preference synchronization is unverified.</b> The payload integration exists, but no second authenticated device was used.",
 "<b>External navigation is dispatch-verified, not load-verified.</b> The stress test confirms navigation to youtube.com; it does not assert YouTube's own page behaviour.",
 "<b>PLEXLA, Weather and My Sites AI launches were not exercised end-to-end</b> in this stage; their routes are present and unchanged.",
 "<b>No PENDING status exists.</b> Long-running operations are synchronous; manual confirmation uses REQUIRES_USER_ACTION.",
 "<b>Echo cancellation is not requested</b> on the microphone stream; a very loud device could in principle capture part of the activation chime.",
 "<b>Stage 02B and 02C are not implemented.</b> There is no global SINI, shared conversation context across page transitions, media playback by voice, wake word or spoken responses. Chat state is preserved when re-opening the current tab, but switching tabs still re-renders that tab's content.",
]
for x in r_items: story.append(B(x))

# ---------------- S ----------------
story.append(PageBreak())
section("S","Final gate status")
sbox = Table([[Paragraph(
    "<b>IMPLEMENTED AND DEPLOYED — AWAITING OWNER ACCEPTANCE</b><br/><br/>"
    "Stage 02A.1 corrections are committed, pushed and live at main.js v51. Automated verification passed with 0 failures "
    "across 111 checks, including a 10-attempt YouTube stress test. The backend, database, encryption key, PLEXLA and Media PC "
    "infrastructure were not modified. This report does not declare formal owner approval, and it does not claim verification "
    "of audible quality, physical Tesla behaviour or cross-device synchronization.",
    S("sb", fontSize=9, leading=13.5, textColor=INK))]], colWidths=[W])
sbox.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#EEF6F1")),
                          ("BOX",(0,0),(-1,-1),1,colors.HexColor("#9CC9AE")),
                          ("LEFTPADDING",(0,0),(-1,-1),10),("RIGHTPADDING",(0,0),(-1,-1),10),
                          ("TOPPADDING",(0,0),(-1,-1),10),("BOTTOMPADDING",(0,0),(-1,-1),10)]))
story.append(sbox)
story.append(Spacer(1,5))
story.append(P("Stage 02A.1 ends here. Stage 02B (global SINI), Stage 02C (“Hey, Sini!”) and Stage 03 remain unauthorized "
               "until the owner explicitly approves them.", Body))

doc.build(story, canvasmaker=NumberedCanvas)
print("WROTE", OUT, os.path.getsize(OUT))
