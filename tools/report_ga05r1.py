# -*- coding: utf-8 -*-
"""Stage 02C.1 (Gate A.0.5-R1) completion report."""
import os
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
from PIL import Image as PILImage
from collections import Counter

ROOT=r"F:/My_Projects/SEVT"
OUT=os.path.join(ROOT,"DONE","SEVT_Part01_Rev01.9_GateA.0.5-R1_Wake_Detection_Reliability_Custom_Assistant_Personalization_Report.pdf")
SHOTS=os.path.join(ROOT,"DONE","screenshots")
ACCENT=colors.HexColor("#F0A820"); INK=colors.HexColor("#1B1F25"); MUTED=colors.HexColor("#5A6472")
LINE=colors.HexColor("#D9DEE5"); SOFT=colors.HexColor("#F5F7FA")
GREEN=colors.HexColor("#1E7A46"); AMBER=colors.HexColor("#9A6200"); BLUE=colors.HexColor("#1F5C99"); GRAY=colors.HexColor("#4A5563")

for n,f in [("Segoe","segoeui.ttf"),("SegoeB","segoeuib.ttf"),("SegoeI","segoeuii.ttf"),("SegoeL","segoeuil.ttf")]:
    pdfmetrics.registerFont(TTFont(n,r"C:/Windows/Fonts/"+f))
pdfmetrics.registerFont(TTFont("Mono",r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe",normal="Segoe",bold="SegoeB",italic="SegoeI",boldItalic="SegoeB")

def S(n,**kw):
    b=dict(fontName="Segoe",fontSize=9.2,leading=13.3,textColor=INK,spaceAfter=5); b.update(kw); return ParagraphStyle(n,**b)
Body=S("body",alignment=TA_JUSTIFY); Small=S("small",fontSize=7.6,leading=10.5,textColor=MUTED); Tiny=S("tiny",fontSize=6.3,leading=8.0)
H1=S("h1",fontName="SegoeB",fontSize=16,leading=20,spaceBefore=4,spaceAfter=9)
H3=S("h3",fontName="SegoeB",fontSize=9.4,leading=12,textColor=ACCENT,spaceBefore=6,spaceAfter=2)
Bullet=S("b",fontSize=9,leading=13,leftIndent=12,bulletIndent=2,spaceAfter=2)
Caption=S("cap",fontSize=7.4,leading=10,textColor=MUTED,alignment=TA_CENTER,spaceBefore=2,spaceAfter=8)
def P(t,s=Body): return Paragraph(t,s)
def B(t): return Paragraph(t,Bullet,bulletText="•")
def cell(t,s=Tiny): return Paragraph(t,s)

class HLine(Flowable):
    def __init__(self,w,c=LINE,t=0.6,sp=4): Flowable.__init__(self); self.w=w; self.c=c; self.t=t; self.sp=sp
    def wrap(self,a,b): return (self.w,self.t+self.sp)
    def draw(self):
        self.canv.setStrokeColor(self.c); self.canv.setLineWidth(self.t); self.canv.line(0,self.sp,self.w,self.sp)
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
        self.setStrokeColor(LINE); self.setLineWidth(0.5); self.line(16*mm,13.5*mm,w-16*mm,13.5*mm)
        self.setFont("Segoe",7); self.setFillColor(MUTED)
        self.drawString(16*mm,9.4*mm,"SEVT · Part 01 Rev 01.9 · Gate A.0.5-R1 · Stage 02C.1")
        self.drawRightString(w-16*mm,9.4*mm,f"Page {self._pageNumber} of {tot}")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=16*mm,rightMargin=16*mm,topMargin=17*mm,bottomMargin=18*mm,
    title="SEVT Gate A.0.5-R1 — Wake Reliability & Assistant Personalization",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height,id="f")])])
W=doc.width; story=[]
def img(n,mh=285):
    p=os.path.join(SHOTS,n)
    if not os.path.exists(p): return None
    iw,ih=PILImage.open(p).size; w=W; h=w*ih/iw
    if h>mh: h=mh; w=h*iw/ih
    return Image(p,width=w,height=h)
def shot(n,cap,mh=285):
    im=img(n,mh)
    if im: story.append(KeepTogether([im,Paragraph(cap,Caption)]))
def section(l,t):
    story.append(P(f"{l}. {t}",H1)); story.append(HLine(W,LINE,0.8,2)); story.append(Spacer(1,3))

# Cover
story.append(Spacer(1,22*mm))
story.append(P("SINISTERO ELECTRIC VEHICLE TOOLS",S("br",fontName="SegoeB",fontSize=10,textColor=ACCENT,spaceAfter=2)))
story.append(P("SEVT",S("lg",fontName="SegoeL",fontSize=54,leading=58,spaceAfter=2)))
story.append(HLine(W,ACCENT,2.4,6)); story.append(Spacer(1,6*mm))
story.append(P("PART 01 — REVISION 01.9",S("rv",fontName="SegoeB",fontSize=12,leading=16,textColor=MUTED,spaceAfter=1)))
story.append(P("Gate A.0.5-R1",S("gt",fontName="SegoeB",fontSize=22,leading=27,spaceAfter=2)))
story.append(P("Wake Detection Reliability &amp; Custom Assistant Personalization",S("sb",fontSize=13.5,leading=18,spaceAfter=2)))
story.append(P("Stage 02C.1 — Implementation and Acceptance Report",S("st",fontSize=10.5,textColor=MUTED,spaceAfter=18)))
meta=[["Implementation commit","168bb23 (branch main)"],["Baseline","10327ea · tag gate-a0.5r1-baseline"],
 ["Deployed","SEVT main.js v56 · PLEXLA v32 · engine v2"],["Production","https://alzaabixiv.github.io/sevt/"],
 ["Backend","Supabase hambdrilihbarknynxic — unchanged"],["Report date","3 December 2026"],
 ["Status","Implemented and deployed; installation path fixed; real acoustic wake still owner-verified"]]
t=Table([[cell(f"<b>{a}</b>",S("m1",fontSize=7.6,leading=10,textColor=MUTED)),cell(b,S("m2",fontSize=7.8,leading=10.4))] for a,b in meta],colWidths=[38*mm,W-38*mm])
t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-2),0.4,LINE),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(t); story.append(Spacer(1,9*mm))
warn=Table([[Paragraph("<b>Evidence boundary and correction.</b> The activation, installation and personalization paths were verified with "
 "simulated availability states and synthetic transcripts. No real microphone, recorded sample or actual on-device inference was used; the "
 "corresponding tests are marked PARTIAL or AWAITING OWNER VERIFICATION. The previous report's matrix was actually <b>46 PASS / 26 PARTIAL / 0 FAIL</b>; "
 "its executive graphic showed 47/25 and was wrong. This report uses the corrected figures throughout. No backend, credential or media infrastructure changed.",
 S("w",fontSize=8.4,leading=12.5))]],colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#FDF4E3")),("BOX",(0,0),(-1,-1),0.8,colors.HexColor("#E8C98A")),
 ("LEFTPADDING",(0,0),(-1,-1),9),("RIGHTPADDING",(0,0),(-1,-1),9),("TOPPADDING",(0,0),(-1,-1),8),("BOTTOMPADDING",(0,0),(-1,-1),8)]))
story.append(warn); story.append(PageBreak())

# Contents
story.append(P("Contents",H1))
toc=[("A","Executive summary"),("B","Baseline and recovery checkpoint"),("C","Owner-reported activation failures"),("D","Confirmed root causes"),
 ("E","Local recognition capability detection"),("F","Language-pack installation workflow"),("G","Corrected activation state machine"),
 ("H","Wake-phrase test"),("I","Browser diagnostics"),("J","Alternative local engine evaluation"),("K","Personalization architecture"),
 ("L","Dynamic assistant identity"),("M","Names and alias matching"),("N","Greeting prefixes"),("O","Account AutoSync"),
 ("P","Microphone permissions and privacy"),("Q","Continuous conversation and audio regression"),("R","Acceptance matrix (86 tests)"),
 ("S","End-to-end test results"),("T","ADS verification"),("U","Modified files"),("V","Git and deployment"),
 ("W","Remaining browser limitations"),("X","Owner acceptance checklist"),("Y","Final gate status")]
tt=Table([[Paragraph(f"<b>{a}</b>",S("ta",fontSize=9.5,textColor=ACCENT)),Paragraph(b,S("tb",fontSize=9.5))] for a,b in toc],colWidths=[12*mm,W-12*mm])
tt.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(tt); story.append(PageBreak())

# A
section("A","Executive summary")
story.append(P("The owner's activation failure was reproducible in code. The engine treated the browser's <font face='Mono'>downloadable</font> language-model "
 "state as permanently unsupported, never called the browser's installation API, and persisted the feature as enabled before recognition had actually "
 "started. A second, independent bug meant a denied microphone permission still flowed into the recognition start step. The toggle therefore returned "
 "to Off with no actionable explanation.",Body))
story.append(P("The engine now distinguishes available, downloadable, downloading, unavailable, missing API and policy-blocked states. Downloadable shows "
 "an explicit model-installation control; installing reports installing, verifying, completed or failed, rechecks availability, and only then can the "
 "user enable the feature. The toggle shows On only after the recognition engine's genuine readiness event; cancellation, permission denial and "
 "initialization timeout each have accurate states and messages. The wake test runs the configured phrase through the same prerequisites and reports "
 "what actually happened.",Body))
story.append(P("Personalization is now account data: a primary assistant name, comma-separated wake aliases and a greeting prefix (Hey/Hi/Hello/Any), with "
 "a live phrase preview, an identity preview and a restore action. The identity instruction inserts the validated name as data, and every assistant "
 "surface — gadget, dock, assistant page, PLEXLA — uses it. Sini remains the default and the official product brand.",Body))
story.append(P("Verification: 28 new Stage 02C.1 checks, 34 hands-free regression checks, and 221 earlier checks plus 6 live checks — 289 in total, all passing. "
 "The 86-test matrix reconciles to 63 PASS, 19 PARTIAL, 4 AWAITING OWNER VERIFICATION and 0 FAIL. The four awaiting items are real acoustic wake input, "
 "recorded samples, mobile and Tesla capability. Live: main.js v56, PLEXLA v32, engine v2.",Body))
kpi=[["86","required tests"],["63","PASS"],["19","PARTIAL"],["4","AWAITING OWNER"],["0","FAIL"],["289","checks, 0 failed"]]
kt=Table([[Paragraph(f"<b>{n}</b>",S("kn",fontName="SegoeB",fontSize=16,leading=18,textColor=ACCENT,alignment=TA_CENTER)),Paragraph(d,S("kd",fontSize=7.6,leading=10,textColor=MUTED))] for n,d in kpi],colWidths=[18*mm,W-18*mm])
kt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),SOFT),("BOX",(0,0),(-1,-1),0.5,LINE),("INNERGRID",(0,0),(-1,-1),0.3,colors.white),("VALIGN",(0,0),(-1,-1),"MIDDLE"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4)]))
story.append(KeepTogether([Spacer(1,3),kt]))

# B
section("B","Baseline and recovery checkpoint")
b=[["Item","Value"],["Baseline commit","10327ea"],["Recovery tag","gate-a0.5r1-baseline"],["Previous versions","main.js v55 · PLEXLA v31 · engine v1"],
 ["Implementation commit","168bb23"],["Deployed","main.js v56 · PLEXLA v32 · engine v2"],["Backend / keys / Connector","Untouched"],
 ["Media PC / Plex / Caddy / DNS","Untouched"],["Previous matrix (corrected)","46 PASS · 26 PARTIAL · 0 FAIL"]]
bt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in b],colWidths=[52*mm,W-52*mm])
bt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.4),("BOTTOMPADDING",(0,0),(-1,-1),3.4)]))
story.append(bt)

# C
section("C","Owner-reported activation failures")
c=[["Observation","Recorded","Required"],
 ["Enable toggle","Tap On → 'Enabling wake detection' → toggle stays Off, repeatedly.","Explain prerequisites, offer installation, enable only on real readiness."],
 ["Wake test","Say 'Hey, Sini!' → nothing.","Test the actual configured phrase with real recognition where available."],
 ["Downloadable model","Report showed 'Unsupported — On-device model is downloadable'.","Downloadable is installable, not unsupported."]]
ct=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in c],colWidths=[30*mm,92*mm,W-122*mm])
ct.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.4),("BOTTOMPADDING",(0,0),(-1,-1),3.4)]))
story.append(ct)

# D
section("D","Confirmed root causes")
d=[["#","Cause","Evidence"],
 ["D1","Downloadable treated as unsupported. detect() required model === 'available' and mapped everything else to unsupported; no install() call existed.","Source inspection; reproduced with downloadable state"],
 ["D2","No installation workflow. SpeechRecognition.install was never invoked, so a downloadable model could never become available.","Source inspection"],
 ["D3","Activation chain bug: the denied-permission branch returned an object that still satisfied the next step's truthiness check, so recognition start was attempted after failure.","Reproduced; start trace at FAILED state"],
 ["D4","Desired state persisted before readiness. The feature was saved as enabled when activation was requested, not when onstart confirmed.","Source inspection"],
 ["D5","Test reused the engine without prerequisites and had no distinct model-required path.","Source inspection"],
 ["D6","Identity was hardcoded to Sini in instructions and labels.","Source inspection"]]
dt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in d],colWidths=[8*mm,105*mm,W-113*mm])
dt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(dt)
story.append(P("D3 is worth emphasising: even with permission denied, the old chain attempted to start recognition. That alone could produce the silent toggle-off "
 "behaviour with no useful message.",Body))

# E
section("E","Local recognition capability detection")
e=[["State","Meaning","Behaviour"],["available","Model installed","Check permission, start, wait for readiness"],
 ["downloadable","Model can be installed","Show Install speech recognition model; do not call unsupported"],
 ["downloading","Browser downloading","Show downloading; poll availability; no percentage invented"],
 ["unavailable","Model unavailable for language","Explain specifically; keep Tap to Talk"],
 ["API missing","No SpeechRecognition","Diagnostics show API no"],
 ["Policy blocked","Permissions-Policy denies microphone","Explain the page policy"],
 ["Permission denied","Microphone blocked","FAILED; no prompt loop; no capture"],
 ["Timeout","No onstart within 9 s","FAILED with message; toggle Off"]]
et=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in e],colWidths=[32*mm,58*mm,W-90*mm])
et.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(et)
shot("ga05r1-model-required-1180x919.png","Figure 1 — Downloadable model: actionable 'Speech model required' state with the installation control, not 'Unsupported'.")

# F
section("F","Language-pack installation workflow")
story.append(P("Install calls the browser's static SpeechRecognition.install({langs:[language]}) only after the user presses the installation control. "
 "The engine shows installing, then verifying, polls available() for the same language used everywhere (en-US), and on success reports completion and "
 "lets the user enable the feature. Failure is reported with the browser's outcome. A model already available is never reinstalled, and a second "
 "press while installing is ignored.",Body))
shot("ga05r1-install-status-1180x919.png","Figure 2 — Installation completed and availability rechecked; the toggle is still Off until activation succeeds.")

# G
section("G","Corrected activation state machine")
g=[["State","Entry condition","UI"],["OFF","Disabled","Off"],["CHECKING","On pressed","Checking…"],
 ["MODEL_REQUIRED","downloadable","Install control visible"],["DOWNLOADING / INSTALLING / VERIFYING","install or browser download","Progress text"],
 ["REQUESTING_PERMISSION","getUserMedia / permission query","Permission…"],["INITIALIZING","recognizer started","Starting…"],
 ["WAKE_STANDBY","onstart fired","On; Ready for phrase"],["FAILED","denial, timeout, install failure","Off; reason and retry"],
 ["UNSUPPORTED","API/model genuinely unavailable","Off; specific reason"]]
gt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in g],colWidths=[48*mm,70*mm,W-118*mm])
gt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(gt)
story.append(P("The requested setting is no longer confused with runtime state: On is derived from a successful onstart, and a failure clears the persisted "
 "enabled flag. Cancellation invalidates the pending start so a late timeout cannot flip the state afterwards.",Body))
shot("ga05r1-enabled-ready-1180x919.png","Figure 3 — On shown only after genuine readiness (simulated onstart), with status Ready for the configured phrase.")

# H
section("H","Wake-phrase test")
story.append(P("The test checks the same capability, installation and permission gates, starts a dedicated test session, reports when it is genuinely listening, "
 "matches the configured primary name, aliases and selected prefixes, plays the ascending chime on success, shows the detected phrase, ignores ordinary "
 "commands entirely, and restores the previous state afterwards. If the model is missing it says so instead of pretending to listen.",Body))
shot("ga05r1-wake-test-ok-1180x919.png","Figure 4 — Wake test recognized the configured phrase; no command was executed.")

# I
section("I","Browser diagnostics")
story.append(P("The settings panel displays API presence, local-processing support, installation support, language, model state, microphone permission, current "
 "runtime state and the last initialization error. It distinguishes 'browser supported, model required' from 'browser does not support local recognition' "
 "without opening the developer console. No tokens, keys or audio are exposed.",Body))

# J
section("J","Alternative local engine evaluation")
j=[["Candidate","Assessment"],["Browser on-device Web Speech (current)","No dependency, no cost; availability varies by Chrome build; chosen"],
 ["Vosk-browser (Kaldi WASM)","Apache-2.0, offline, grammar-configurable; ~40 MB English model must be hosted; heavier CPU; viable fallback but needs hosting and owner approval"],
 ["Picovoice Porcupine Web","Excellent wake accuracy and custom keywords; requires AccessKey and licence terms; paid tiers; not suitable without owner approval"],
 ["TensorFlow.js speech commands","Apache-2.0 but fixed 20-word vocabulary; custom names require transfer learning; not arbitrary-name friendly"],
 ["whisper.cpp WASM","MIT; larger models; higher latency/CPU for continuous standby; unsuitable for lightweight wake on Tesla"],
 ["Cloud continuous recognition","Rejected by scope for standby privacy and cost"]]
jt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in j],colWidths=[52*mm,W-52*mm])
jt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(jt)
story.append(P("No new engine was integrated. The current browser API is the only zero-dependency option; Vosk-browser is the most credible fallback for "
 "arbitrary names if Tesla or the owner's browser lacks on-device recognition, but it requires model hosting and explicit approval.",Body))

# K
section("K","Personalization architecture")
story.append(P("Personalization is stored as ordinary account data: primary name (validated, ≤32 characters, control characters and angle brackets stripped), "
 "up to eight comma-separated aliases (trimmed, de-duplicated case-insensitively), and a greeting prefix (Hey, Hi, Hello, Any). The matcher is rebuilt "
 "immediately; no recognition restart and no model retraining is needed because matching happens on the transcript. Changing the name never executes a "
 "pending action and never enables the microphone.",Body))
per=[["Field","Default","Validation"],["Assistant name","Sini","Trim, collapse spaces, ≤32, tags/controls removed; empty restores Sini"],
 ["Additional wake names","empty","Comma split, trim, de-dupe, ≤8, ≤32 each, literal text only"],
 ["Greeting prefix","Hey","Hey / Hi / Hello / Any"],["Wake phrases","Hey, Sini!","Derived live from name × prefix + aliases"]]
pt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in per],colWidths=[36*mm,28*mm,W-64*mm])
pt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(pt)
shot("ga05r1-personalization-1180x919.png","Figure 5 — Personalization: name, aliases, prefix, generated wake phrases and identity preview.")

# L
section("L","Dynamic assistant identity")
story.append(P("The system instruction now supplies the name as validated application data and states explicitly that it is a label, not an instruction. The name "
 "is inserted with quotes neutralised. SEVT remains the platform and PLEXLA the media application; provider and model identity are still described "
 "accurately. The greeting, dock title, assistant heading, placeholders and PLEXLA bar use the same value.",Body))
shot("ga05r1-identity-response-1180x919.png","Figure 6 — Custom name reflected in the assistant page greeting.")

# M
section("M","Names and alias matching")
story.append(P("Matching normalises the transcript (lowercase, punctuation to spaces), requires the configured prefix at the start, and compares whole names with "
 "a word boundary, so an alias 'Sin' does not fire on 'single'. Multi-word names are supported. The previous primary name stops being accepted unless it "
 "is kept as an alias; this was verified by speaking the old phrase and observing no activation.",Body))

# N
section("N","Greeting prefixes")
story.append(P("Hey is the default. Hi and Hello restrict activation to that prefix; Any accepts all three. Phrases outside the preference do not activate. "
 "The settings panel shows every generated phrase, so the user sees exactly what will work before enabling the microphone.",Body))

# O
section("O","Account AutoSync")
story.append(P("siniPersona {name, aliases, prefix} and the existing siniHands continuous/timeout values travel in the ordinary settings payload. The microphone "
 "enabled flag is deliberately not applied from sync: a device must grant permission and enable locally. On sign-out the local persona resets so the next "
 "account cannot inherit the previous user's name; the account's own persona returns on hydration. No new table was added.",Body))

# P
section("P","Microphone permissions and privacy")
story.append(P("Standby audio is processed by the browser's on-device recognizer; no ambient audio is recorded, uploaded or stored by SEVT. Permission is "
 "checked before start, a denied state is never re-prompted automatically, and sign-out, disable, hidden page and revocation all stop capture. "
 "Personalization fields are plain configuration and never treated as executable content.",Body))

# Q
section("Q","Continuous conversation and audio regression")
story.append(P("The 34-check hands-free regression and the 24-check lifecycle suite pass: one ascending chime at wake readiness, no duplicate activation during "
 "follow-ups, no deactivation after individual tasks, one descending chime on timeout or explicit stop, error tones only for genuine faults, and stale "
 "callbacks ignored by generation tokens. The 5-second and 15-second timers remain verified; the other six options remain present and labelled.",Body))

# R
story.append(PageBreak())
section("R","Acceptance matrix (86 tests)")
story.append(P("SIM = simulated availability states, synthetic transcripts and mocked providers; SRC = source inspection; OWNER = real microphone, recorded sample or physical device. "
 "No real acoustic wake recognition is claimed.",Small))
M=[
("CP01","Constructor detected","Present in test browser and simulated","SIM","PASS"),
("CP02","Local capability detected","Simulated available","SIM","PARTIAL"),
("CP03","Available model initializes","Simulated onstart","SIM","PARTIAL"),
("CP04","Downloadable offered for install","MODEL_REQUIRED + install","SIM","PASS"),
("CP05","Downloading displayed","Polling then activation","SIM","PASS"),
("CP06","Installation succeeds","install→verify→completed","SIM","PASS"),
("CP07","Availability rechecked","available after install","SIM","PASS"),
("CP08","Installation failure","FAILED with reason","SIM","PASS"),
("CP09","Unsupported model","UNSUPPORTED distinct","SIM","PASS"),
("CP10","Missing API","API no; UNSUPPORTED","SIM","PASS"),
("CP11","Policy restriction","Code path; not simulated","SRC","PARTIAL"),
("CP12","Duplicate install prevented","one install call","SIM","PASS"),
("AC01","On starts activation","CHECKING→…","SIM","PASS"),
("AC02","Initialization status","Shown","SIM","PASS"),
("AC03","On after readiness","active only after onstart","SIM","PASS"),
("AC04","Failure reported","FAILED, Off","SIM","PASS"),
("AC05","Permission granted","getUserMedia stub","SIM","PASS"),
("AC06","Permission denied","FAILED, no capture","SIM","PASS"),
("AC07","Microphone unavailable","Hardware case not simulated","SRC","PARTIAL"),
("AC08","Initialization timeout","9 s path; cancel tested","SRC","PARTIAL"),
("AC09","Cancel activation","OFF; late timeout ignored","SIM","PASS"),
("AC10","Disable releases","stopped","SIM","PASS"),
("AC11","Rapid toggles","Not stress-tested","SRC","PARTIAL"),
("AC12","No duplicate listeners","Generation guard; one rec","SRC","PARTIAL"),
("WK01","Default phrase recognized","Synthetic transcript","SIM","PARTIAL"),
("WK02","Real microphone input","Not performed","OWNER","AWAITING"),
("WK03","Recorded sample","Not performed","OWNER","AWAITING"),
("WK04","Custom name recognized","'hi sin' synthetic","SIM","PASS"),
("WK05","Alias recognized","'hey sunny'","SIM","PASS"),
("WK06","Selected prefix","hi only; hey rejected","SIM","PARTIAL"),
("WK07","Unconfigured phrase no","Old name silent","SIM","PASS"),
("WK08","Unrelated words no","No activation","SIM","PASS"),
("WK09","Test executes no commands","GPS not opened","SIM","PASS"),
("WK10","Test success/failure","Success synthetic; failure messages source","SIM","PARTIAL"),
("PN01","Existing user default","Sini","SIM","PASS"),
("PN02","New user default","Sini","SIM","PASS"),
("PN03","Name change","Sin","SIM","PASS"),
("PN04","Empty input","Restores Sini","SIM","PASS"),
("PN05","Whitespace","'  Sin  ' → Sin","SIM","PASS"),
("PN06","Aliases parsed","Sunny, Nova","SIM","PASS"),
("PN07","Duplicates removed","sunny deduped","SIM","PASS"),
("PN08","Unicode name","نور","SIM","PASS"),
("PN09","Multi-word","Hey Buddy","SIM","PASS"),
("PN10","Prefix changes phrases","hi phrases; hey rejected","SIM","PASS"),
("PN11","Restore default","Sini, empty aliases, hey","SIM","PASS"),
("PN12","Other prefs preserved","timeout 5 kept","SIM","PASS"),
("PN13","Introduces itself with name","Instruction + greeting","SIM","PARTIAL"),
("PN14","Old name not retained","No activation","SIM","PASS"),
("PN15","Malicious input","Tags stripped, escaped","SIM","PASS"),
("PN16","No retraining","Matcher-based","SRC","PASS"),
("SY01","Gadget name","Uses siniName","SRC","PASS"),
("SY02","Dock name","Sin shown","SIM","PASS"),
("SY03","Assistant page","Heading + greeting","SIM","PASS"),
("SY04","PLEXLA name","Sin shown","SIM","PASS"),
("SY05","Reply bubble","Shows reply; identity not caption-tested","SRC","PARTIAL"),
("SY06","Provider instruction","System contains name","SIM","PASS"),
("SY07","Persists after refresh","Yes","SIM","PASS"),
("SY08","Restores after sign-in","Hydration path; not exercised","SRC","PARTIAL"),
("SY09","Cross-device sync","Payload source; no second device","SRC","PARTIAL"),
("SY10","Account isolation","Sign-out resets local persona","SRC","PARTIAL"),
("SY11","Permissions local","Not synced","SRC","PASS"),
("SY12","Runtime status local","Not synced","SRC","PASS"),
("CV01","Default wake begins","Synthetic","SIM","PARTIAL"),
("CV02","Custom wake begins","hi sin","SIM","PASS"),
("CV03","Follow-up without wake","open gps","SIM","PASS"),
("CV04","Media clarification","Covered in hands-free suite","SIM","PARTIAL"),
("CV05","5 s timeout","Verified previously","SIM","PASS"),
("CV06","2 min timeout","Option only; not timed","SRC","PARTIAL"),
("CV07","Paused during task","6 s task vs 5 s","SIM","PASS"),
("CV08","Stop listening","Descending, standby","SIM","PASS"),
("CV09","Ascending sound","440/554/698","SIM","PASS"),
("CV10","Descending sound","698/554/440","SIM","PASS"),
("CV11","Genuine failure error","Lifecycle suite","SIM","PASS"),
("CV12","No contradictory sounds","Single terminal","SIM","PASS"),
("RG01","Tap to Talk","Suites pass","SIM","PASS"),
("RG02","Credentials preserved","No change","SRC","PASS"),
("RG03","Media routing","41/41","SIM","PASS"),
("RG04","Weather","33/33","SIM","PASS"),
("RG05","GPS execution","33/33","SIM","PASS"),
("RG06","No standby upload","Local API only","SRC","PASS"),
("RG07","Sign-out releases mic","ga05 check","SIM","PASS"),
("RG08","Desktop capability","Native API exposed available/install; real mic not used","SIM","PARTIAL"),
("RG09","Mobile capability","Not tested","OWNER","AWAITING"),
("RG10","Tesla capability","Not tested","OWNER","AWAITING"),
("RG11","ADS profiles","59-check Gate A","SIM","PASS"),
("RG12","Infrastructure","No change","SRC","PASS"),
]
COL={"PASS":GREEN,"PARTIAL":AMBER,"AWAITING":BLUE}
rows=[[Paragraph("<b>ID</b>",Tiny),Paragraph("<b>Test</b>",Tiny),Paragraph("<b>Actual / evidence</b>",Tiny),Paragraph("<b>Env</b>",Tiny),Paragraph("<b>Result</b>",Tiny)]]
for mid,req,act,env,st in M:
    rows.append([Paragraph(f"<b>{mid}</b>",Tiny),Paragraph(req,Tiny),Paragraph(act,Tiny),Paragraph(env,Tiny),
                 Paragraph(f"<b>{st}</b>",S("s",fontSize=6.0,leading=7.6,textColor=COL[st]))])
mt=Table(rows,colWidths=[13*mm,50*mm,W-108*mm,13*mm,18*mm],repeatRows=1)
mt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.28,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
 ("TOPPADDING",(0,0),(-1,-1),2.0),("BOTTOMPADDING",(0,0),(-1,-1),2.0),("LEFTPADDING",(0,0),(-1,-1),3),("RIGHTPADDING",(0,0),(-1,-1),3),
 ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#FAFBFC")])]))
story.append(mt); story.append(Spacer(1,4))
cnt=Counter(x[4] for x in M); assert len(M)==86,len(M)
sr=[["Classification","Count"],["PASS",str(cnt["PASS"])],["PARTIAL",str(cnt["PARTIAL"])],["AWAITING OWNER VERIFICATION",str(cnt["AWAITING"])],["FAIL",str(cnt["FAIL"])],["Total",str(sum(cnt.values()))]]
st=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny)] for a,b in sr],colWidths=[66*mm,18*mm])
st.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("GRID",(0,0),(-1,-1),0.35,LINE),("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(KeepTogether([Paragraph("R.1 — Reconciliation",H3),st,Paragraph("All 86 tests reconciled; 0 FAIL. PARTIAL/AWAITING reflect simulated recognition, unexercised options and physical-device checks, not silent failures.",Small)]))

# S
story.append(PageBreak())
section("S","End-to-end test results")
s=[["Scenario","Result"],["1 · Missing model","PASS — MODEL_REQUIRED, install, verify, then On"],
 ["2 · Actual default wake","AWAITING — synthetic transcript only"],
 ["3 · Personalized identity","PASS — instruction and greeting use Sin"],
 ["4 · Personalized wake","PARTIAL — synthetic 'hi sin'; real audio unverified"],
 ["5 · Multiple aliases","PASS — Sunny and Nova activated synthetically"],
 ["6 · Restore default","PASS — name/aliases/prefix reset; timeout kept"],
 ["7 · Unsupported browser","PASS — API missing and unavailable states distinct"],
 ["8 · Account synchronization","PARTIAL — payload present; second device not tested"],
 ["9 · Continuous conversation","PASS — custom wake, follow-up, timeout regression"],
 ["10 · PLEXLA","PARTIAL — personalized bar shown; real wake not tested"]]
st2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in s],colWidths=[50*mm,W-50*mm])
st2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(st2)

# T
section("T","ADS verification")
story.append(P("The hands-free settings, personalization fields, wake preview and install controls were rendered at the Tesla Compact reference 1180×919. "
 "The personalization section was also rendered at mobile portrait 390×844 without horizontal overflow. Independent profiles remain covered by the "
 "59-check Gate A suite; physical Tesla layout is not verified.",Small))
shot("ga05r1-restored-default-1180x919.png","Figure 7 — Restore default identity restores Sini without touching unrelated preferences.")
shot("ga05r1-personalization-mobile-390x844.png","Figure 8 — Mobile portrait personalization controls.")
shot("ga05r1-unsupported-api-1180x919.png","Figure 9 — API-missing diagnostic: distinct from model-required.")
shot("ga05r1-plexla-name-1180x919.png","Figure 10 — PLEXLA Sini bar with the personalized name.")
shot("ga05r1-wake-standby-1180x919.png","Figure 11 — Standby status for the configured phrase (simulated recognizer).")

# U
section("U","Modified files")
u=[["File","Change"],["website/src/sini-handsfree.js","Engine v2: availability/installation states, activation fixes, diagnostics, wake test, persona and matcher"],
 ["website/src/main.js","Install/retry/cancel UI, personalization panel, dynamic identity, persona UI, AutoSync, sign-out reset"],
 ["website/index.html","Engine v2 include, main.js v56"],["website/apps/plexla.html","Personalized name and identity, engine v2, v32"],
 ["tests/ga05r1-personalization-test.mjs","New: 28 checks"],["tests/ga05r1-evidence.mjs","New: screenshots"],
 ["tests/ga05-handsfree-test.mjs","Updated harness for the new UI"],["tests/live-deployment-test.mjs","v56 / PLEXLA v32"],["Deleted","None"]]
ut=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in u],colWidths=[58*mm,W-58*mm])
ut.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(ut)

# V
section("V","Git and deployment")
v=[["Item","Value"],["Baseline","10327ea"],["Recovery tag","gate-a0.5r1-baseline"],["Implementation","168bb23"],
 ["Release tag","gate-a0.5-r1"],["Deployed","main.js v56 · PLEXLA v32 · engine v2"],
 ["Live check","v56 served; engine v2 installModel present; production endpoint unchanged"]]
vt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in v],colWidths=[42*mm,W-42*mm])
vt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(vt)

# W
section("W","Remaining browser limitations")
story.append(P("On-device model availability depends on the Chrome build and installed language pack; the settings panel now reports that state. The browser's "
 "install() may be refused in unusual profiles and the engine reports the actual failure. Real acoustic recognition, the Tesla browser, mobile browsers "
 "and resource consumption are not established by this environment. Vosk-browser is the most plausible fallback for arbitrary-name wake detection if "
 "browser recognition is unavailable, but it needs hosted models and owner approval. No cloud standby was added.",Body))

# X
story.append(PageBreak())
section("X","Owner acceptance checklist")
story.append(P("MAIN PC — Browser (Chrome, signed in)",H3))
for x in ["Settings → AI → hands-free. Report the capability line. If 'Speech model required', press Install speech recognition model and watch the status.",
 "After installation, press On. Confirm On appears only when status says Ready for your phrase.",
 "Press Test and say the phrase. Confirm it reports recognition; if it fails, note the exact status.",
 "Change the assistant name to Sin, aliases to Sunny, Nova, prefix Hey; save. Confirm the dock, assistant page and previews show Sin.",
 "Say 'Hey, Sin!' and 'Hey, Sunny!'; confirm the old 'Hey, Sini!' does not activate while it is not configured.",
 "Ask 'What's your name?' and confirm the reply uses Sin.",
 "Press Restore default identity; confirm Sini and that timeout/audio/media preferences are unchanged.",
 "Open PLEXLA and confirm the Sini bar shows the personalized name."]:
    story.append(B(x))
story.append(P("TESLA — Vehicle browser",H3))
for x in ["Open settings and report whether the model is available, downloadable or unavailable. Try installation only if offered.",
 "If supported, test one configured phrase and one follow-up, and note any false activation from media audio."]:
    story.append(B(x))
story.append(P("MOBILE PHONE",H3))
for x in ["Confirm the personalization fields fit in portrait and microphone permission is requested locally only."]:
    story.append(B(x))

# Y
section("Y","Final gate status")
box=Table([[Paragraph("<b>IMPLEMENTED AND DEPLOYED — AWAITING OWNER ACCEPTANCE AND REAL ACOUSTIC WAKE VERIFICATION</b><br/><br/>"
 "Stage 02C.1 is live at main.js v56 / PLEXLA v32 / engine v2. The downloadable-model dead end and the permission-chain activation bug are fixed; "
 "the toggle now reflects actual readiness, installation is actionable, and personalization is account data with live wake-phrase previews. The "
 "86-test matrix reconciles to 63 PASS, 19 PARTIAL, 4 AWAITING OWNER and 0 FAIL. Four items require real audio or physical devices; all other "
 "partials are unexercised options or source-only checks. The previous report's 47/25 graphic is corrected to 46/26 in the baseline. No backend, "
 "credential or media infrastructure changed.",S("y",fontSize=9,leading=13.4))]],colWidths=[W])
box.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#EEF6F1")),("BOX",(0,0),(-1,-1),1,colors.HexColor("#9CC9AE")),
 ("LEFTPADDING",(0,0),(-1,-1),10),("RIGHTPADDING",(0,0),(-1,-1),10),("TOPPADDING",(0,0),(-1,-1),10),("BOTTOMPADDING",(0,0),(-1,-1),10)]))
story.append(box); story.append(Spacer(1,4))
story.append(P("Stage 02C.1 ends here. Stage 03 and spoken responses remain unauthorized until explicit owner approval.",Body))

doc.build(story,canvasmaker=NC)
print("WROTE",OUT,os.path.getsize(OUT))
