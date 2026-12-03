# -*- coding: utf-8 -*-
"""Generate the Stage 02A.2 completion report PDF."""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table,
                                TableStyle, Image, PageBreak, KeepTogether, Flowable)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from PIL import Image as PILImage
from collections import Counter

ROOT = r"F:/My_Projects/SEVT"
OUT = os.path.join(ROOT, "DONE",
    "SEVT_Part01_Rev01.9_GateA.0.3-R3.2_SINI_Audio_Lifecycle_Identity_Correction_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots")

ACCENT=colors.HexColor("#F0A820"); DARK=colors.HexColor("#12161C"); INK=colors.HexColor("#1B1F25")
MUTED=colors.HexColor("#5A6472"); LINE=colors.HexColor("#D9DEE5"); SOFT=colors.HexColor("#F5F7FA")
GREEN=colors.HexColor("#1E7A46"); AMBER=colors.HexColor("#9A6200"); BLUE=colors.HexColor("#1F5C99"); RED=colors.HexColor("#A3281F")

pdfmetrics.registerFont(TTFont("Segoe", r"C:/Windows/Fonts/segoeui.ttf"))
pdfmetrics.registerFont(TTFont("SegoeB", r"C:/Windows/Fonts/segoeuib.ttf"))
pdfmetrics.registerFont(TTFont("SegoeI", r"C:/Windows/Fonts/segoeuii.ttf"))
pdfmetrics.registerFont(TTFont("SegoeL", r"C:/Windows/Fonts/segoeuil.ttf"))
pdfmetrics.registerFont(TTFont("Mono", r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(name, **kw):
    base=dict(fontName="Segoe",fontSize=9.2,leading=13.4,textColor=INK,spaceAfter=5); base.update(kw); return ParagraphStyle(name,**base)
Body=S("body",alignment=TA_JUSTIFY); BodyL=S("bodyl",alignment=TA_LEFT)
Small=S("small",fontSize=7.6,leading=10.6,textColor=MUTED); Tiny=S("tiny",fontSize=6.4,leading=8.2)
H1=S("h1",fontName="SegoeB",fontSize=16,leading=20,textColor=INK,spaceBefore=4,spaceAfter=9)
H2=S("h2",fontName="SegoeB",fontSize=10.8,leading=14,textColor=DARK,spaceBefore=8,spaceAfter=3)
H3=S("h3",fontName="SegoeB",fontSize=9.4,leading=12,textColor=ACCENT,spaceBefore=6,spaceAfter=2)
Bullet=S("bullet",fontSize=9,leading=13,leftIndent=12,bulletIndent=2,spaceAfter=2)
Caption=S("cap",fontSize=7.4,leading=10,textColor=MUTED,alignment=TA_CENTER,spaceBefore=2,spaceAfter=8)

def P(t,st=Body): return Paragraph(t,st)
def B(t): return Paragraph(t,Bullet,bulletText="•")
def cell(t,st=Tiny): return Paragraph(t,st)

class HLine(Flowable):
    def __init__(self,w,color=LINE,thick=0.6,space=4):
        Flowable.__init__(self); self.w=w; self.color=color; self.thick=thick; self.space=space
    def wrap(self,aw,ah): return (self.w,self.thick+self.space)
    def draw(self):
        self.canv.setStrokeColor(self.color); self.canv.setLineWidth(self.thick); self.canv.line(0,self.space,self.w,self.space)

class NumberedCanvas(pdfcanvas.Canvas):
    def __init__(self,*a,**kw): pdfcanvas.Canvas.__init__(self,*a,**kw); self._saved=[]
    def showPage(self): self._saved.append(dict(self.__dict__)); self._startPage()
    def save(self):
        total=len(self._saved)
        for st in self._saved:
            self.__dict__.update(st); self.draw_footer(total); pdfcanvas.Canvas.showPage(self)
        pdfcanvas.Canvas.save(self)
    def draw_footer(self,total):
        w,h=A4
        if self._pageNumber==1: return
        self.setStrokeColor(LINE); self.setLineWidth(0.5); self.line(16*mm,13.5*mm,w-16*mm,13.5*mm)
        self.setFont("Segoe",7); self.setFillColor(MUTED)
        self.drawString(16*mm,9.4*mm,"SEVT · Part 01 Rev 01.9 · Gate A.0.3-R3.2 · Stage 02A.2")
        self.drawRightString(w-16*mm,9.4*mm,f"Page {self._pageNumber} of {total}")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=16*mm,rightMargin=16*mm,topMargin=17*mm,bottomMargin=18*mm,
    title="SEVT Gate A.0.3-R3.2 — SINI Audio Lifecycle & Identity Correction",
    author="Sinistero Electric Vehicle Tools",subject="Stage 02A.2 completion report")
doc.addPageTemplates([PageTemplate(id="main",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height,id="f")])])
W=doc.width
story=[]

def img(name,width=None,maxh=None):
    p=os.path.join(SHOTS,name)
    if not os.path.exists(p): return None
    iw,ih=PILImage.open(p).size
    w=width or W; h=w*ih/iw
    if maxh and h>maxh: h=maxh; w=h*iw/ih
    return Image(p,width=w,height=h)
def shot(name,caption,width=None,maxh=302):
    im=img(name,width,maxh)
    if im is None: return
    story.append(KeepTogether([im,Paragraph(caption,Caption)]))
def section(letter,title):
    story.append(P(f"{letter}. {title}",H1)); story.append(HLine(W,LINE,0.8,2)); story.append(Spacer(1,3))

# Cover
story.append(Spacer(1,24*mm))
story.append(P("SINISTERO ELECTRIC VEHICLE TOOLS",S("brand",fontName="SegoeB",fontSize=10,textColor=ACCENT,spaceAfter=2)))
story.append(P("SEVT",S("logo",fontName="SegoeL",fontSize=54,leading=58,textColor=DARK,spaceAfter=2)))
story.append(HLine(W,ACCENT,2.4,6)); story.append(Spacer(1,6*mm))
story.append(P("PART 01 — REVISION 01.9",S("rev",fontName="SegoeB",fontSize=12,leading=16,textColor=MUTED,spaceAfter=1)))
story.append(P("Gate A.0.3-R3.2",S("gate",fontName="SegoeB",fontSize=22,leading=27,textColor=INK,spaceAfter=2)))
story.append(P("SINI Audio Lifecycle &amp; Identity Correction",S("sub",fontSize=15,leading=20,spaceAfter=2)))
story.append(P("Stage 02A.2 — Implementation and Acceptance Report",S("st",fontSize=10.5,textColor=MUTED,spaceAfter=18)))
meta=[["Document","Completion report for authorized Stage 02A.2 scope"],
      ["Implementation commit","735d256 (branch main)"],
      ["Baseline commit","ce78d6b · recovery tag gate-a0.3-r3.2-baseline"],
      ["Deployed frontend","SEVT main.js v52 · PLEXLA v29 · Connector config v5"],
      ["Production website","https://alzaabixiv.github.io/sevt/"],
      ["Backend","Supabase hambdrilihbarknynxic (unchanged in this stage)"],
      ["Report date","3 December 2026"],
      ["Status","Implemented and deployed; awaiting owner acceptance"]]
t=Table([[cell(f"<b>{a}</b>",S("m1",fontSize=7.6,leading=10,textColor=MUTED)),cell(b,S("m2",fontSize=7.8,leading=10.4))] for a,b in meta],colWidths=[42*mm,W-42*mm])
t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-2),0.4,LINE),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(t); story.append(Spacer(1,10*mm))
warn=Table([[Paragraph("<b>Status of this revision.</b> Both owner-reported audio defects and the assistant identity defect are corrected, "
    "committed and deployed. Verification used a simulated SpeechRecognition implementation and a synthetic Web Audio context so that "
    "callback ordering could be tested deterministically; audible sound quality and real microphone behaviour remain subject to owner "
    "acceptance. The assistant identity instruction was verified in the outbound request of all five provider paths, but model responses "
    "were produced by a deterministic mock, not a live provider. No backend, database, encryption key or media infrastructure was modified.",
    S("w",fontSize=8.4,leading=12.6))]],colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#FDF4E3")),("BOX",(0,0),(-1,-1),0.8,colors.HexColor("#E8C98A")),
    ("LEFTPADDING",(0,0),(-1,-1),9),("RIGHTPADDING",(0,0),(-1,-1),9),("TOPPADDING",(0,0),(-1,-1),8),("BOTTOMPADDING",(0,0),(-1,-1),8)]))
story.append(warn)
story.append(PageBreak())

# Contents
story.append(P("Contents",H1))
toc=[("A","Executive summary"),("B","Baseline"),("C","Owner-reported defects"),("D","Confirmed root causes"),
     ("E","Corrected audio lifecycle"),("F","Audio-event behaviour matrix"),("G","Recognition callback testing"),
     ("H","SINI identity architecture"),("I","Identity verification"),("J","Complete acceptance matrix (68 tests)"),
     ("K","Security and regression verification"),("L","ADS verification"),("M","Modified files"),
     ("N","Git and deployment"),("O","Screenshot evidence"),("P","Remaining owner actions"),
     ("Q","Known limitations"),("R","Final gate status")]
tt=Table([[Paragraph(f"<b>{a}</b>",S("ta",fontSize=9.6,textColor=ACCENT)),Paragraph(b,S("tb",fontSize=9.6))] for a,b in toc],colWidths=[12*mm,W-12*mm])
tt.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("TOPPADDING",(0,0),(-1,-1),4.5),("BOTTOMPADDING",(0,0),(-1,-1),4.5),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(tt); story.append(Spacer(1,6*mm))
story.append(P("Evidence conventions",H2))
story.append(P("Four kinds of evidence are distinguished: <b>simulated runtime</b> (a deterministic fake SpeechRecognition emitting chosen "
    "callback orders plus a synthetic AudioContext recording tone frequencies), <b>live deployment</b> checks against GitHub Pages, "
    "<b>source inspection</b>, and <b>owner-dependent verification</b> (real microphone, audible quality, physical devices, live model "
    "responses). A PASS never rests on source inspection alone where runtime behaviour was testable, and no audible claim is made from "
    "the synthetic audio context.",Body))
story.append(PageBreak())

# A
section("A","Executive summary")
story.append(P("The owner reported three real-world defects after Stage 02A.1. Pressing Tap to Talk a second time played the error tone "
    "instead of the deactivation tone. A successful “Open GPS” command likewise ended with the error tone. And the assistant introduced "
    "itself as SEVT rather than Sini.",Body))
story.append(P("All three were reproduced in the current code. The audio failures share one cause: the termination path played the "
    "descending chime, then called <font face='Mono'>abort()</font>, whose synchronous “aborted” callback was unconditionally mapped to "
    "the error tone. The previous implementation tracked only a global listening flag and a “had error” flag, so it could not tell an "
    "expected abort from a genuine fault. The identity failure was a single hard-coded system sentence (“You are SEVT…”) plus a greeting "
    "in the same voice.",Body))
story.append(P("The correction introduces a session-token lifecycle: each recognition attempt owns a token, every callback carries it, "
    "and the first terminal outcome wins. Normal terminations — user stop, cancellation, completion, task success, expected cleanup — "
    "produce exactly one descending chime; genuine faults produce the error tone; late callbacks from finished sessions are ignored. "
    "A centralized Sini identity instruction is now used by OpenAI, DeepSeek, Anthropic, Gemini and custom providers, and the greeting, "
    "assistant heading, gadget placeholders and chat input were corrected without touching SEVT or PLEXLA branding.",Body))
story.append(P("Verification: 24 lifecycle/callback checks and 18 identity-path checks, plus the existing 111 checks, all passing; the "
    "live site now serves main.js v52. The owner-reported failures (AU05, AU06) are reclassified as confirmed defects that are corrected "
    "but awaiting real-world acceptance.",Body))
kpi=[["68","required acceptance tests"],["49","PASS"],["18","PARTIAL"],["1","AWAITING OWNER"],["0","FAIL"],["153","automated checks, 0 failed"]]
kt=Table([[Paragraph(f"<b>{n}</b>",S("kn",fontName="SegoeB",fontSize=16,leading=18,textColor=ACCENT,alignment=TA_CENTER)),
           Paragraph(d,S("kd",fontSize=7.6,leading=10,textColor=MUTED))] for n,d in kpi],colWidths=[18*mm,W-18*mm])
kt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),SOFT),("BOX",(0,0),(-1,-1),0.5,LINE),("INNERGRID",(0,0),(-1,-1),0.3,colors.white),
    ("VALIGN",(0,0),(-1,-1),"MIDDLE"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4)]))
story.append(KeepTogether([Spacer(1,3),kt]))

# B
section("B","Baseline")
rows=[["Item","Value"],["Baseline commit","ce78d6b"],["Recovery checkpoint","git tag gate-a0.3-r3.2-baseline (ce78d6b)"],
      ["Previous deployed frontend","main.js v51 · PLEXLA v29 · config v5"],
      ["Supabase project","hambdrilihbarknynxic — untouched"],["Encryption key","AI_ENCRYPTION_KEY — untouched"],
      ["PLEXLA endpoint","https://plexla-sinistero.duckdns.org — unchanged"],
      ["Media PC / Connector / Caddy / DNS","Not accessed, not modified"]]
tb=Table([[cell(f"<b>{a}</b>",S("h",fontSize=7.6,textColor=MUTED)),cell(b,S("v",fontSize=7.8))] for a,b in rows],colWidths=[52*mm,W-52*mm])
tb.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),5)]))
story.append(tb)
story.append(P("The previous Gate A.0.3-R3.1 report classified AU05 and AU06 as PARTIAL because audible behaviour had not been observed. "
    "The owner's production observations now override that classification: both are recorded as confirmed failures in the prior revision, "
    "corrected here, and awaiting owner re-test.",Body))

# C
section("C","Owner-reported defects")
c_rows=[["Defect","Reproduction","Observed before correction"],
 ["AU-F01 Manual deactivation","Tap to Talk, wait for the ascending chime, tap again to stop.","Error tone played. Descending chime either absent or immediately contradicted."],
 ["AU-F02 Successful completion","Tap to Talk, say “Open GPS”, GPS opens.","Error tone played even though GPS opened and the reply was correct."],
 ["ID-F01 Identity","Ask the assistant its name.","It answered as SEVT, the platform, rather than Sini."]]
ct=Table([[cell(f"<b>{a}</b>",S("c1",fontSize=7.4)),cell(b,S("c2",fontSize=7.4)),cell(c,S("c3",fontSize=7.4))] for a,b,c in c_rows],colWidths=[36*mm,76*mm,W-112*mm])
ct.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(ct)
story.append(Spacer(1,3))
story.append(P("The two audio reports are consistent with a single defect, not two: both terminations ended with <font face='Mono'>abort()</font>. "
    "The owner's description of a correct spoken reply alongside a wrong tone is exactly what an optimistic reply path plus an unconditional "
    "error mapping produces.",Body))

# D
section("D","Confirmed root causes")
story.append(P("Confirmed by reading the exact committed code and reproducing each sequence with a controllable recognizer.",Body))
d_rows=[
 ["D1","Termination then abort","<font face='Mono'>stopTalk()</font> called <font face='Mono'>siniListenEnd()</font> (descending) and then <font face='Mono'>talkRec.abort()</font>. Chrome reports the abort through <font face='Mono'>onerror(&quot;aborted&quot;)</font>, which called <font face='Mono'>siniListenError()</font>; the old guard only knew a global “listening” flag and a “hadError” flag, so it played the error tone after the deactivation.","Confirmed — reproduced as tones [698,554,440] then [330,247]"],
 ["D2","Success path shares D1","After a command with an action, <font face='Mono'>handleTalkTranscript</font> called <font face='Mono'>stopTalk()</font>, so GPS success hit the same abort→error sequence. <font face='Mono'>respond()</font> also gave the voice layer no completion status, so success and provider failure were indistinguishable.","Confirmed — reproduced for “open gps”"],
 ["D3","Every onerror mapped to a tone","<font face='Mono'>onerror</font> played the error tone for any code, including expected <font face='Mono'>aborted</font> during cleanup and <font face='Mono'>no-speech</font> during silence.","Confirmed — source inspection"],
 ["D4","No session identity","Callbacks from a stopped recognizer could still reach the shared flags; nothing recorded which attempt a callback belonged to.","Confirmed — source inspection"],
 ["D5","Identity hard-coded","<font face='Mono'>var sys = \"You are SEVT, the in-car voice assistant…\"</font> and the greeting <font face='Mono'>\"Hi, I'm SEVT.\"</font> were the only identity sources.","Confirmed — source inspection"],
]
dt=Table([[cell(f"<b>{a}</b>",S("d1",fontSize=7.4,textColor=ACCENT)),cell(b,S("d2",fontSize=7.4)),cell(c,S("d3",fontSize=7.4)),cell(d,S("d4",fontSize=7.4))] for a,b,c,d in d_rows],colWidths=[9*mm,32*mm,68*mm,W-109*mm])
dt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.35,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),4)]))
story.append(dt)
story.append(Spacer(1,3))
story.append(P("<b>Rejected hypotheses.</b> Navigation did not destroy the recognizer: switching to GPS hides the home gadget but leaves the "
    "recognition object alive, so the abort came from SEVT's own stop call. The error was not a late callback after a valid transcript: it "
    "arrived synchronously from the intentional abort. There were not multiple listeners on the button: a duplicate start/stop would have "
    "produced activation before every stop, which was not observed. Audio output itself was not failing: the tones were produced in order.",Body))
story.append(P("<b>Regression found during the work.</b> Changing <font face='Mono'>sendChat()</font> to accept an optional session argument caused "
    "the click listener to pass a PointerEvent as the message text; the identity test caught the request body containing “[object PointerEvent]”. "
    "The listener now calls a wrapper with no arguments. Without the test, typed chat would have broken in production.",Body))

# E
section("E","Corrected audio lifecycle")
story.append(P("Each recognition attempt begins a session and receives a numeric token. Start, processing and terminal transitions all "
    "take that token; any callback carrying a stale token is ignored before it can produce sound or mutate state. Within a session, the "
    "first terminal outcome is final.",Body))
story.append(P("Termination reasons are classified explicitly rather than inferred from the browser callback name:",Body))
e_rows=[["Class","Reasons","Sound"],
 ["Normal / intentional","USER_STOP · USER_CANCEL · NORMAL_COMPLETION · TASK_SUCCESS · NORMAL_TIMEOUT · VIEW_TRANSITION · RECOGNITION_RESTART · NO_SPEECH","Descending chime, once"],
 ["Genuine fault","MICROPHONE_FAILURE · PERMISSION_DENIED · NETWORK_FAILURE · PROVIDER_FAILURE · COMMAND_FAILURE · UNEXPECTED_INTERRUPTION · RECOGNITION_FAILURE","Error double tone"],
 ["Internal","silence while still listening","No chime; listening continues"]]
et=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in e_rows],colWidths=[28*mm,W-28*mm-45*mm,45*mm])
et.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(et)

class Lifecycle(Flowable):
    def __init__(self,w,h): Flowable.__init__(self); self.width=w; self.height=h
    def wrap(self,aw,ah): return (self.width,self.height)
    def draw(self):
        c=self.canv; w=self.width
        def box(x,y,bw,bh,title,sub,fill=colors.white,border=LINE):
            c.setFillColor(fill); c.setStrokeColor(border); c.setLineWidth(0.8); c.roundRect(x,y,bw,bh,5,stroke=1,fill=1)
            c.setFillColor(INK); c.setFont("SegoeB",8); c.drawString(x+7,y+bh-12,title)
            c.setFillColor(MUTED); c.setFont("Segoe",6.4); c.drawString(x+7,y+bh-22,sub)
        c.setFillColor(colors.white); c.rect(0,0,w,self.height,stroke=0,fill=1)
        y=self.height-34; bh=26
        box(0,y,w,bh,"1 · siniSessionBegin()","new token, done=false, activation not yet heard")
        box(0,y-38,w,bh,"2 · siniListenStart(token)","from onstart only: state LISTENING, ascending chime")
        box(0,y-76,w,bh,"3 · siniListenProcessing(token)","valid transcript: no sound, pending task result")
        box(0,y-114,w,bh,"4 · siniListenFinish(token, reason)","first terminal wins; normal → descending, fault → error")
        for i in range(3):
            c.setStrokeColor(ACCENT); c.setLineWidth(1.1); yy=y-i*38; c.line(w/2,yy-18,w/2,yy-21)
        c.setFillColor(MUTED); c.setFont("Segoe",6.6)
        c.drawString(0,4,"Late callbacks with another token are ignored. Abort after an intentional stop cannot add an error tone.")
        c.drawString(0,-4,"Recognizers: Tap to Talk, home gadget microphone, assistant page microphone — all use the same service.")

story.append(Spacer(1,4)); story.append(Lifecycle(W,176)); story.append(Paragraph("Figure 1 — Session lifecycle and terminal classification.",Caption))
story.append(P("Callbacks now behave as follows. <font face='Mono'>onstart</font> starts the session and plays the ascending chime. A final "
    "transcript moves the session to PROCESSING and is handed to the AI; recognition is stopped without any terminal sound. When the AI "
    "reports a result, the voice layer finishes the session with <font face='Mono'>TASK_SUCCESS</font> or "
    "<font face='Mono'>NORMAL_COMPLETION</font> for success, or with <font face='Mono'>PROVIDER_FAILURE</font> / "
    "<font face='Mono'>COMMAND_FAILURE</font> for genuine failure. An intentional stop finishes with <font face='Mono'>USER_STOP</font> "
    "before calling <font face='Mono'>abort()</font>, so the subsequent aborted callback is ignored. <font face='Mono'>no-speech</font> is "
    "treated as continued silence in the current single-utterance mode, and produces no chime; if the session actually ends, "
    "<font face='Mono'>onend</font> finishes it normally. A stop before recognition ever started produces no descending chime, because no "
    "ascending chime was heard.",Body))
story.append(P("The same service is used by the Tap to Talk button, the home gadget microphone and the assistant page microphone. This is the "
    "architecture Stage 02C will reuse: ending an utterance, completing a command, ending a conversation and failing are already distinct "
    "reasons, even though the current UI only exercises the single-utterance flow.",Body))

# F
story.append(PageBreak())
section("F","Audio-event behaviour matrix")
f_rows=[["Event","Observed behaviour after correction"],
 ["Microphone ready (onstart)","Ascending chime once"],
 ["Second tap to stop","Descending chime once; abort callback ignored; no error tone"],
 ["Successful GPS / internal launch","Descending chime once after the action result; no error tone"],
 ["Successful ordinary conversation","Descending chime once"],
 ["Approved external navigation","Execution dispatched; page unload may prevent hearing the chime (not claimed)"],
 ["User cancels / says stop","Descending chime once"],
 ["Normal inactivity timeout","Silence while continuous listening; descending only when the interaction ends"],
 ["Expected cleanup after success","No additional sound"],
 ["Microphone disconnect / unavailable","Error tone, accurate status"],
 ["Permission denied","Error tone, accurate status"],
 ["Unexpected recognition interruption","Error tone"],
 ["Network / provider failure","Error tone"],
 ["Command execution failure","Error tone during an active voice interaction"],
 ["Audio feedback disabled","No chime"]]
ft=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in f_rows],colWidths=[62*mm,W-62*mm])
ft.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(ft)

# G
section("G","Recognition callback testing")
story.append(P("A synthetic SpeechRecognition implementation replaced the browser API before page load, allowing exact callback orders to be "
    "emitted. A synthetic AudioContext recorded the frequency of every oscillator start, so each chime could be identified as its three-tone "
    "sequence. This is deterministic runtime evidence of classification and ordering; it is not evidence that the sounds are audible or pleasant.",Small))
g_rows=[["Sequence emitted","Expected","Recorded tones"],
 ["start → (nothing)","activation","440,554,698"],
 ["start → stop → onerror(aborted) → onend","deactivation only","698,554,440"],
 ["start → result “open gps” → cleanup","deactivation only; GPS opens","698,554,440; view-navigate visible"],
 ["start → result “hello”","deactivation only","698,554,440"],
 ["start → onerror(network)","error","330,247"],
 ["start → onerror(not-allowed)","error","330,247"],
 ["start throws (no microphone)","error","330,247"],
 ["start → onerror(aborted) while active","error","330,247"],
 ["start → result → provider HTTP 500","error","330,247"],
 ["start → result “open nothing”","error","330,247"],
 ["start → result → old-session onerror(network)","nothing","[]"],
 ["two taps with no start","nothing","[]"],
 ["three start/stop cycles","3 activations, 3 deactivations","balanced"],
 ["start with audio disabled","nothing","[]"]]
gt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in g_rows],colWidths=[78*mm,52*mm,W-130*mm])
gt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(gt)
story.append(P("These sequences include the exact order that produced the owner's defect: a stop followed by an aborted callback now yields "
    "one descending chime and no error tone.",Body))

# H
section("H","SINI identity architecture")
story.append(P("A single identity instruction is defined once and used by every provider path. <font face='Mono'>respond()</font> no longer "
    "contains a provider-specific identity sentence; it composes the Sini instruction and appends the existing behavioural guidance. Because "
    "all providers receive the same <font face='Mono'>messages</font> array, the instruction reaches them unchanged: OpenAI, DeepSeek and "
    "custom providers as the first system message; Anthropic as its top-level <font face='Mono'>system</font> field; Gemini as "
    "<font face='Mono'>systemInstruction</font>. The identity is not defined by the deployed Edge Function, so no backend change was required.",Body))
story.append(P("The instruction states the assistant's user-facing name, distinguishes SEVT as the platform and PLEXLA as the media application, "
    "forbids claiming an action succeeded without supporting execution results, and requires accurate provider/model answers without conflating "
    "the model identity with the assistant name. Tool definitions, security constraints and existing behaviour are preserved.",Body))
story.append(P("User-facing surfaces were corrected selectively: the assistant page heading is now “Sini” with the subtitle “Your SEVT assistant”, "
    "the greeting reads “Hi, I'm Sini, your intelligent assistant within SEVT…”, chat placeholders read “Ask Sini…”, and the home gadget "
    "placeholder matches. SEVT logos, page titles, database names, endpoints, file paths and PLEXLA branding were not touched.",Body))

# I
section("I","Identity verification")
story.append(P("Each supported provider was configured in turn and asked “what's your name?”. The outbound request body was inspected. Reply "
    "content came from the deterministic mock, so the reply column demonstrates the UI path, not a live model's wording.",Small))
i_rows=[["Provider","Field carrying instruction","Identity present","Mocked reply shown"],
 ["OpenAI","messages[0].content (system)","Yes — Sini, SEVT, PLEXLA","My name is Sini…"],
 ["DeepSeek","messages[0].content (system)","Yes","My name is Sini…"],
 ["Anthropic","body.system","Yes","My name is Sini…"],
 ["Gemini","systemInstruction.parts[0].text","Yes","My name is Sini…"],
 ["Custom","messages[0].content (system)","Yes","My name is Sini…"]]
it=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny),cell(d,Tiny)] for a,b,c,d in i_rows],colWidths=[24*mm,62*mm,48*mm,W-134*mm])
it.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(it)
story.append(Spacer(1,3))
story.append(P("Portability checks also confirmed that the instruction contains the SEVT/PLEXLA distinction, the provider/model accuracy "
    "requirement and the no-false-success guard in every path. An Arabic identity question (“شو اسمك؟”) was delivered to the assistant "
    "with the same instruction, and the request carried the Arabic text unchanged. The actual Arabic wording produced by a real model remains "
    "an owner check.",Body))
story.append(P("<b>Not verified:</b> no live provider call was made, so the model's own answer is unproven. The mock proves that the identity "
    "instruction is present and correctly placed, that the UI renders the reply as Sini, and that the surfaces no longer say “I'm SEVT”.",Body))

# J
story.append(PageBreak())
section("J","Complete acceptance matrix (68 tests)")
story.append(P("Environment: <b>SIM</b> = deterministic fake recognizer + synthetic audio; <b>MOCK</b> = deterministic provider; <b>LIVE</b> = "
    "production GitHub Pages v52; <b>SRC</b> = committed source; <b>OWNER</b> = real device, microphone or model required.",Small))
story.append(Spacer(1,2))

MATRIX=[
("AL01","Tap to Talk activation","Ascending chime when ready","[440,554,698] on onstart","SIM","PASS"),
("AL02","Second tap deactivation","Descending chime","[698,554,440]","SIM","PASS"),
("AL03","Second tap no error","No error tone","No 330 Hz after stop","SIM","PASS"),
("AL04","Successful GPS normal deactivation","Descending once","[698,554,440] after action result","SIM","PASS"),
("AL05","Successful GPS no error","No error tone","No 330 Hz","SIM","PASS"),
("AL06","Ordinary conversation terminates","Descending once","[698,554,440]","SIM","PASS"),
("AL07","Successful internal app launch","Normal termination","GPS view opened; descending","SIM","PASS"),
("AL08","Approved external navigation","Normal feedback where supported","Dispatch verified previously; unload may cut chime","SIM","PARTIAL"),
("AL09","Intentional cancellation","Descending once","[698,554,440]","SIM","PASS"),
("AL10","Normal inactivity termination","Descending when interaction ends","Silence continues listening; descending on actual end","SIM","PARTIAL"),
("AL11","Genuine recognition failure","Error tone","[330,247] for network","SIM","PASS"),
("AL12","Permission denial","Error tone","[330,247] not-allowed","SIM","PASS"),
("AL13","Microphone unavailable","Error tone","[330,247] when start throws","SIM","PASS"),
("AL14","Unexpected interruption","Error tone","[330,247] for aborted while active","SIM","PASS"),
("AL15","Genuine network failure","Error tone","[330,247]","SIM","PASS"),
("AL16","Genuine provider failure","Error tone","[330,247] on HTTP 500","SIM","PASS"),
("AL17","Genuine command failure","Error tone","[330,247] for unknown app","SIM","PASS"),
("AL18","Error distinct from deactivation","Different patterns","330/247 vs 698/554/440","SIM","PASS"),
("EV01","Stop then onend","No extra sound","One descending","SIM","PASS"),
("EV02","Stop then aborted","No error","Aborted ignored after terminal","SIM","PASS"),
("EV03","Stop then onerror+onend","No error","Both ignored","SIM","PASS"),
("EV04","Transcript then cleanup","No error","Cleanup added no error tone","SIM","PASS"),
("EV05","Success then view disposal","No extra sound","Only descending","SIM","PASS"),
("EV06","Late callback from completed session","Ignored","No tones","SIM","PASS"),
("EV07","Rapid activation/deactivation","No duplicate terminal","At most one terminal","SIM","PASS"),
("EV08","Repeated listening sessions","Balanced","3 activations / 3 deactivations","SIM","PASS"),
("EV09","No duplicate terminal chimes","One per session","3 deactivations for 3 sessions","SIM","PASS"),
("EV10","No conflicting success+error","No conflict","Success sequences contain no 330 Hz","SIM","PASS"),
("EV11","Genuine interruption not suppressed","Error","[330,247]","SIM","PASS"),
("EV12","No restart after user stop","No restart","started=1","SIM","PASS"),
("EV13","Old session cannot affect new","Ignored","No tones from stale token","SIM","PASS"),
("EV14","Audio feedback disabled","No chime","[]","SIM","PASS"),
("ID01","Name question returns Sini","Sini","Instruction present; reply mocked","MOCK","PARTIAL"),
("ID02","Identity question returns Sini","Sini, SEVT assistant","Instruction present; reply mocked","MOCK","PARTIAL"),
("ID03","Sini vs SEVT distinction","Explains platform","Instruction explicitly distinguishes","MOCK","PARTIAL"),
("ID04","Sini vs PLEXLA distinction","Explains media app","Instruction explicitly distinguishes","MOCK","PARTIAL"),
("ID05","Provider/model identification","Accurate","Instruction requires accuracy; reply mocked","MOCK","PARTIAL"),
("ID06","OpenAI path","Identity instruction","system message contains Sini","MOCK","PASS"),
("ID07","Gemini path","Identity instruction","systemInstruction contains Sini","MOCK","PASS"),
("ID08","DeepSeek path","Identity instruction","system message contains Sini","MOCK","PASS"),
("ID09","Anthropic path","Identity instruction","body.system contains Sini","MOCK","PASS"),
("ID10","Custom path","Identity instruction","system message contains Sini","MOCK","PASS"),
("ID11","Initial greeting","Sini greeting","“Hi, I'm Sini, your intelligent assistant within SEVT…”","SIM","PASS"),
("ID12","Chat mode preserves identity","Sini","Typed chat uses same respond path with mock","MOCK","PARTIAL"),
("ID13","Button mode preserves identity","Sini","Voice path exercised; identity answer not spoken","SIM","PARTIAL"),
("ID14","Homepage gadget identity","Sini","Placeholder “Ask Sini…”","SIM","PASS"),
("ID15","Big reply bubble identity","Sini when shown","Displays respond text; not exercised with identity","SRC","PARTIAL"),
("ID16","Arabic identity question","Sini in Arabic","Arabic text delivered; reply mocked","MOCK","PARTIAL"),
("ID17","No unsupported capability claims","Accurate limits","Guard in instruction; model unverified","MOCK","PARTIAL"),
("ID18","SEVT/PLEXLA branding preserved","Unchanged","Title SEVT; PLEXLA tile present","SIM","PASS"),
("RG01","Secure credential available","Still configured","Not touched; owner account","OWNER","AWAITING"),
("RG02","Provider/model preserved","Unchanged","Config path unchanged; no live call","SRC","PARTIAL"),
("RG03","Application registry preserved","Commands resolve","4 command checks + 6 aliases","SIM","PASS"),
("RG04","Open GPS","GPS opens","view-navigate visible","SIM","PASS"),
("RG05","Open YouTube","Dispatch","10/10 previous stress test","SIM","PASS"),
("RG06","Open PLEXLA","Launch","Route present; not re-exercised","SRC","PARTIAL"),
("RG07","Open Settings","Settings opens","AI command opened settings","SIM","PASS"),
("RG08","Unknown application","Honest failure","“couldn't find…”","SIM","PASS"),
("RG09","Manual Leave SEVT","Dialog remains","Code unchanged; prior capture","SRC","PASS"),
("RG10","AI navigation bypass","No dialog","0 dialogs in 10 attempts","SIM","PASS"),
("RG11","Function-call structure","Valid","Mock 400 guard; bad=0","SIM","PASS"),
("RG12","No HTTP 400 regression","No 400","Structure verified; live provider untested","SIM","PARTIAL"),
("RG13","Audio settings preserved","Same controls","12 checks","SIM","PASS"),
("RG14","Previews do not use mic","No listening","listening=false","SIM","PASS"),
("RG15","Audio preference sync preserved","siniAudio payload","Unchanged; no second device","SRC","PARTIAL"),
("RG16","Account isolation preserved","No leak","Auth untouched","SRC","PARTIAL"),
("RG17","ADS preserved","Independent layouts","59 viewport checks + 9 panel measurements","SIM","PARTIAL"),
("RG18","No backend/infrastructure change","Frontend only","Diff scope","SRC","PASS"),
]
COL={"PASS":GREEN,"PARTIAL":AMBER,"AWAITING":BLUE,"FAIL":RED}
rows=[[Paragraph("<b>ID</b>",Tiny),Paragraph("<b>Test / expected</b>",Tiny),Paragraph("<b>Actual / evidence</b>",Tiny),Paragraph("<b>Env</b>",Tiny),Paragraph("<b>Result</b>",Tiny)]]
for mid,req,exp,act,env,st in MATRIX:
    rows.append([Paragraph(f"<b>{mid}</b>",Tiny),Paragraph(f"{req}.<br/><font color='#5A6472'>{exp}</font>",Tiny),
                 Paragraph(act,Tiny),Paragraph(env,Tiny),Paragraph(f"<b>{st}</b>",S("s",fontSize=6.2,leading=8,textColor=COL[st]))])
mt=Table(rows,colWidths=[13*mm,52*mm,W-110*mm,13*mm,16*mm],repeatRows=1)
mt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.28,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),2.4),("BOTTOMPADDING",(0,0),(-1,-1),2.4),("LEFTPADDING",(0,0),(-1,-1),3),("RIGHTPADDING",(0,0),(-1,-1),3),
    ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#FAFBFC")])]))
story.append(mt); story.append(Spacer(1,4))
cnt=Counter(x[5] for x in MATRIX); assert len(MATRIX)==68
sum_rows=[["Classification","Count"],["PASS",str(cnt["PASS"])],["PARTIAL",str(cnt["PARTIAL"])],
          ["AWAITING OWNER VERIFICATION",str(cnt["AWAITING"])],["FAIL",str(cnt["FAIL"])],["Total",str(sum(cnt.values()))]]
st=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny)] for a,b in sum_rows],colWidths=[62*mm,18*mm])
st.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("GRID",(0,0),(-1,-1),0.35,LINE),("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(KeepTogether([Paragraph("J.1 — Reconciliation",H3),st,Paragraph("All 68 required tests are accounted for. AU05/AU06 from the prior revision are not re-used; their replacement tests AL02–AL05 are the runtime evidence for the corrected behaviour. Audible quality remains owner-verified only.",Small)]))

# K
story.append(PageBreak())
section("K","Security and regression verification")
k_rows=[["Aspect","Result","Basis"],["Backend / migration / secrets","Unchanged","No supabase/ change in this revision"],
 ["Encryption key","Not rotated","Not accessed"],["Credential handling","Unchanged","Frontend only; key never read"],
 ["Account isolation","Preserved","Auth/session code untouched"],["PLEXLA","v29 untouched","Version and asset unchanged"],
 ["Media PC / Connector / Caddy / DNS","Not touched","No operations"],["Original Plex database","Not touched","No import or restore"],
 ["Application registry","Preserved","Alias and command suites pass"],["Audio preferences","Preserved","Same storage key and AutoSync object"]]
kt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in k_rows],colWidths=[52*mm,32*mm,W-84*mm])
kt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(kt2)

# L
section("L","ADS verification")
story.append(P("The modified settings panel was measured after scrolling it to the top. No viewport produced horizontal overflow. Physical Tesla "
    "verification is not claimed.",Small))
l_rows=[["Reference","Viewport","Panel extent","Overflow","Result"],
 ["Tesla Compact Browser","1180×919","421 → 859","none","PASS"],["Tesla Compact Fullscreen","1180×980","482 → 920","none","PASS"],
 ["Tesla Full Normal","1920×1079","581 → 1019","none","PASS"],["Tesla Full Fullscreen","1920×1140","642 → 1080","none","PASS"],
 ["Desktop","1920×1080","582 → 1020","none","PASS"],["Mobile portrait","390×844","190 → 804","none","PASS"],
 ["Mobile landscape","844×390","127 → 617 (scrolls)","none","PARTIAL"],["Tablet portrait","768×1024","474 → 984","none","PASS"],
 ["Tablet landscape","1024×768","270 → 708","none","PASS"]]
lt=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny),cell(c,Tiny),cell(d,Tiny),cell(e,Tiny)] for a,b,c,d,e in l_rows],colWidths=[42*mm,28*mm,38*mm,20*mm,W-128*mm])
lt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3),("ALIGN",(1,1),(3,-1),"CENTER")]))
story.append(lt)

# M
story.append(PageBreak())
section("M","Modified files")
m_rows=[["File","Change"],
 ["website/src/main.js","Session-token audio lifecycle; termination classification; three recognizer integrations; Sini identity constant; greeting/heading/placeholders; respond status; chat send binding fix"],
 ["website/index.html","main.js query version 51 → 52"],
 ["tests/ga03r2-lifecycle-test.mjs","New: 24 lifecycle, callback-order and regression checks"],
 ["tests/ga03r2-identity-test.mjs","New: 18 identity and provider-path checks"],
 ["tests/ga03r2-evidence.mjs","New: evidence screenshot capture"],
 ["tests/live-deployment-test.mjs","Deployment version expectation updated to v52"],
 ["Deleted files","None"]]
mt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in m_rows],colWidths=[62*mm,W-62*mm])
mt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(mt2)

# N
section("N","Git and deployment")
n_rows=[["Item","Value"],["Baseline","ce78d6b"],["Recovery checkpoint","tag gate-a0.3-r3.2-baseline"],
 ["Implementation commit","735d256"],["Branch","main"],["Release tag","gate-a0.3-r3.2"],
 ["Deployed commit","735d256"],["SEVT frontend","v52"],["PLEXLA","v29 (unchanged)"],
 ["Connector configuration","v5 (unchanged)"],["Connector runtime","v2.0.0/R1 (unchanged)"],
 ["Live verification","main.js?v=52 served; production endpoint; identity Sinistero; no unconfigured state"]]
nt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in n_rows],colWidths=[52*mm,W-52*mm])
nt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
    ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(nt)
story.append(P("Deployment used the existing GitHub Pages flow with a version query increment so returning clients fetch the corrected "
    "file without clearing storage or re-entering credentials.",Body))

# O
story.append(PageBreak())
section("O","Screenshot evidence")
story.append(P("Captured from the local v52 build with a deterministic provider and simulated recognizer where an active state is shown. "
    "These are browser screenshots, not physical-device photographs; screenshots do not prove audible sound.",Small))
shot("ga03r2-sini-greeting-1180x919.png","Figure O1 — Welcome greeting identifies Sini within SEVT.")
shot("ga03r2-sini-name-1180x919.png","Figure O2 — Name question; reply rendered as Sini (deterministic mock).")
shot("ga03r2-sini-distinction-1180x919.png","Figure O3 — Sini distinguishes itself from SEVT.")
shot("ga03r2-listening-1180x919.png","Figure O4 — Active listening state after genuine recognition start.")
story.append(PageBreak())
shot("ga03r2-deactivated-1180x919.png","Figure O5 — Normal deactivation: bubble returns to Tap to talk with no error tone.")
shot("ga03r2-gps-voice-1180x919.png","Figure O6 — “Open GPS” executed from the voice path.")
shot("ga03r2-error-1180x919.png","Figure O7 — Genuine error state: accurate status and error tone.")
shot("ga03r2-audio-settings-1180x919.png","Figure O8 — Audio Feedback settings, Tesla Compact reference 1180×919.")
story.append(PageBreak())
shot("ga03r2-audio-settings-390x844.png","Figure O9 — Mobile portrait 390×844: audio settings remain usable.")
story.append(P("Not available as screenshots: audible chime character, real microphone permission prompt, and the physical Tesla. These remain "
    "owner checks.",Small))

# P
story.append(PageBreak())
section("P","Remaining owner actions")
story.append(P("MAIN PC — Browser",H3))
for x in ["Confirm the loaded asset is main.js v52 after a normal refresh.",
          "Open the assistant and ask “what's your name?”; ask “are you SEVT?” and “are you Plexla?”.",
          "Switch the home AI gadget to Button mode. Press Tap to Talk once, listen for the ascending chime, then press again: exactly one descending chime and no error tone.",
          "Press Tap to Talk and say “Open GPS”. After GPS opens, confirm one descending chime and no error tone.",
          "Deny microphone permission and retry: the error tone should play with an accurate message.",
          "Confirm SEVT branding and PLEXLA still look unchanged."]:
    story.append(B(x))
story.append(P("MAIN PC — Browser (live provider)",H3))
for x in ["With the configured account credential, ask the identity questions against the real provider and confirm Sini wording, including one Arabic question if the model supports it.",
          "Ask what model and provider are in use; confirm the answer is accurate and does not rename the assistant."]:
    story.append(B(x))
story.append(P("MOBILE PHONE",H3))
for x in ["Confirm the audio settings panel is usable in portrait and previews do not start listening.",
          "Confirm the greeting and identity behaviour on the mobile browser."]:
    story.append(B(x))
story.append(P("TESLA",H3))
for x in ["Press Tap to Talk, stop it, and confirm the descending chime with no error tone in the cabin.",
          "Say “Open GPS”; confirm the deactivation chime after success and no error tone.",
          "Confirm chimes are audible and are not captured as commands.",
          "Confirm the Tesla Compact audio settings layout and independent profile are intact."]:
    story.append(B(x))

# Q
section("Q","Known limitations")
for x in ["<b>Audible character is unverified.</b> The synthetic AudioContext proves tone order and classification, not perceived sound.",
          "<b>Real SpeechRecognition behaviour is unverified.</b> Chrome was replaced by a deterministic fake; real event timing across platforms may differ.",
          "<b>Live model responses are unverified.</b> Identity replies came from a mock; only the instruction and UI path are proven.",
          "<b>External navigation may unload the page</b> before a chime completes; no chime is claimed in that case.",
          "<b>no-speech is treated as continued silence</b> in the current single-utterance mode; the configurable inactivity timeout belongs to Stage 02C.",
          "<b>Big reply bubble identity was not exercised</b> with an identity response.",
          "<b>Cross-device audio-preference sync and account isolation were not re-tested</b> on a second authenticated device.",
          "<b>Physical Tesla and mobile behaviour are unverified.</b>",
          "<b>Stage 02B and 02C remain unimplemented.</b> There is no global assistant, wake word or spoken response."]:
    story.append(B(x))

# R
story.append(PageBreak())
section("R","Final gate status")
sbox=Table([[Paragraph("<b>IMPLEMENTED AND DEPLOYED — AWAITING OWNER ACCEPTANCE</b><br/><br/>"
    "Stage 02A.2 corrections are committed, pushed and live at main.js v52. Simulated runtime verification passed with 0 failures across "
    "42 new lifecycle/identity checks and 111 regression checks, plus 6 live deployment checks. The two owner-reported audio defects and the "
    "identity defect are corrected. No backend, database, encryption key, PLEXLA or Media PC infrastructure was modified. This report does not "
    "declare formal owner approval and does not claim audible or physical-device verification.",
    S("sb",fontSize=9,leading=13.5))]],colWidths=[W])
sbox.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#EEF6F1")),("BOX",(0,0),(-1,-1),1,colors.HexColor("#9CC9AE")),
    ("LEFTPADDING",(0,0),(-1,-1),10),("RIGHTPADDING",(0,0),(-1,-1),10),("TOPPADDING",(0,0),(-1,-1),10),("BOTTOMPADDING",(0,0),(-1,-1),10)]))
story.append(sbox); story.append(Spacer(1,5))
story.append(P("Stage 02A.2 ends here. Stage 02B (global SINI), Stage 02C (“Hey, Sini!”) and Stage 03 remain unauthorized until the owner "
    "explicitly approves them.",Body))

doc.build(story,canvasmaker=NumberedCanvas)
print("WROTE",OUT,os.path.getsize(OUT))
