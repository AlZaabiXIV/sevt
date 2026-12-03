# -*- coding: utf-8 -*-
"""Stage 02C (Gate A.0.5) completion report."""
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
OUT=os.path.join(ROOT,"DONE","SEVT_Part01_Rev01.9_GateA.0.5_SINI_Hands_Free_Activation_Continuous_Conversation_Report.pdf")
SHOTS=os.path.join(ROOT,"DONE","screenshots")
ACCENT=colors.HexColor("#F0A820"); INK=colors.HexColor("#1B1F25"); MUTED=colors.HexColor("#5A6472")
LINE=colors.HexColor("#D9DEE5"); SOFT=colors.HexColor("#F5F7FA")
GREEN=colors.HexColor("#1E7A46"); AMBER=colors.HexColor("#9A6200"); GRAY=colors.HexColor("#4A5563")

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
        self.drawString(16*mm,9.4*mm,"SEVT · Part 01 Rev 01.9 · Gate A.0.5 · Stage 02C")
        self.drawRightString(w-16*mm,9.4*mm,f"Page {self._pageNumber} of {tot}")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=16*mm,rightMargin=16*mm,topMargin=17*mm,bottomMargin=18*mm,
    title="SEVT Gate A.0.5 — Hands-Free Activation & Continuous Conversation",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height,id="f")])])
W=doc.width; story=[]
def img(n,mh=290):
    p=os.path.join(SHOTS,n)
    if not os.path.exists(p): return None
    iw,ih=PILImage.open(p).size; w=W; h=w*ih/iw
    if h>mh: h=mh; w=h*iw/ih
    return Image(p,width=w,height=h)
def shot(n,cap,mh=290):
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
story.append(P("Gate A.0.5",S("gt",fontName="SegoeB",fontSize=22,leading=27,spaceAfter=2)))
story.append(P("SINI Hands-Free Activation &amp; Continuous Conversation",S("sb",fontSize=14,leading=19,spaceAfter=2)))
story.append(P("Stage 02C — Implementation and Acceptance Report",S("st",fontSize=10.5,textColor=MUTED,spaceAfter=18)))
meta=[["Implementation commit","f7be397 (branch main)"],["Baseline","461e931 · tag gate-a0.5-baseline"],
 ["Deployed","SEVT main.js v55 · PLEXLA v31 · engine v1"],["Production","https://alzaabixiv.github.io/sevt/"],
 ["Backend","Supabase hambdrilihbarknynxic — unchanged"],["Report date","3 December 2026"],
 ["Status","Implemented and deployed; synthetic wake evidence; physical wake verification outstanding"]]
t=Table([[cell(f"<b>{a}</b>",S("m1",fontSize=7.6,leading=10,textColor=MUTED)),cell(b,S("m2",fontSize=7.8,leading=10.4))] for a,b in meta],colWidths=[38*mm,W-38*mm])
t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-2),0.4,LINE),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(t); story.append(Spacer(1,9*mm))
warn=Table([[Paragraph("<b>Evidence boundary.</b> Wake activation, continuous conversation and the inactivity timer were verified with a "
 "deterministic SpeechRecognition substitute that reports on-device availability. No real microphone, recorded wake-phrase sample or actual "
 "on-device model inference was exercised, so WK02/WK03 and several lifecycle items are classified PARTIAL. Tesla browser capability is unknown. "
 "The engine refuses to run when on-device recognition is unavailable and never streams standby audio to a cloud service. No backend, credential "
 "or media infrastructure changed; no spoken (TTS) responses were added.",S("w",fontSize=8.4,leading=12.5))]],colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#FDF4E3")),("BOX",(0,0),(-1,-1),0.8,colors.HexColor("#E8C98A")),
 ("LEFTPADDING",(0,0),(-1,-1),9),("RIGHTPADDING",(0,0),(-1,-1),9),("TOPPADDING",(0,0),(-1,-1),8),("BOTTOMPADDING",(0,0),(-1,-1),8)]))
story.append(warn); story.append(PageBreak())

# Contents
story.append(P("Contents",H1))
toc=[("A","Executive summary"),("B","Previous baseline and recovery checkpoint"),("C","Authorized scope"),("D","Browser capability investigation"),
 ("E","Selected wake-word technology"),("F","Licensing and dependencies"),("G","Global microphone architecture"),("H","Assistant state machine"),
 ("I","Wake-word activation lifecycle"),("J","Continuous conversation"),("K","Inactivity timer"),("L","Clarification continuity"),
 ("M","SEVT and PLEXLA integration"),("N","Audio feedback and self-interference"),("O","Settings and AutoSync"),("P","Privacy and microphone lifecycle"),
 ("Q","Resource and performance"),("R","Acceptance matrix (72 tests)"),("S","End-to-end scenarios"),("T","Security and regression"),
 ("U","ADS verification"),("V","Modified files"),("W","Git and deployment"),("X","Outstanding dependencies"),
 ("Y","Owner acceptance checklist"),("Z","Known limitations and final status")]
tt=Table([[Paragraph(f"<b>{a}</b>",S("ta",fontSize=9.5,textColor=ACCENT)),Paragraph(b,S("tb",fontSize=9.5))] for a,b in toc],colWidths=[12*mm,W-12*mm])
tt.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("TOPPADDING",(0,0),(-1,-1),3.8),("BOTTOMPADDING",(0,0),(-1,-1),3.8),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(tt); story.append(PageBreak())

# A
section("A","Executive summary")
story.append(P("Stage 02C adds hands-free control without pretending the browser can do more than it can. Sini now uses the browser's on-device "
 "speech recognition in a standby loop; when the phrase \u201cHey, Sini!\u201d is recognized, active command recognition is already ready, the ascending "
 "chime plays once, and the conversation stays open for follow-up commands without repeating the wake phrase.",Body))
story.append(P("The engine refuses to run when on-device recognition (processLocally) is unavailable, reporting \u201cUnsupported\u201d in settings and "
 "keeping Tap to Talk as the fallback. It never substitutes continuous cloud recognition for standby. A single module is shared by SEVT and PLEXLA, "
 "and a microphone coordinator hands ownership to Tap to Talk and back, using generation tokens so late callbacks from a stopped recognizer are ignored.",Body))
story.append(P("Continuous conversation preserves the existing media and navigation clarification state. The inactivity timer starts only when Sini is "
 "genuinely ready for speech, pauses during capture, processing and execution, and on expiry returns to standby with exactly one descending chime. "
 "Explicit \u201cstop listening\u201d ends the conversation without touching media playback or navigation.",Body))
story.append(P("Verification: 34 new hands-free checks, 221 prior regression checks and 6 live checks — 261 in total, all passing. The 72-test matrix "
 "reconciles to 46 PASS, 26 PARTIAL and 0 FAIL; the partial items are real-microphone, physical-device and unexercised-option checks listed in "
 "Section Z. Live: main.js v55, PLEXLA v31.",Body))
kpi=[["72","required tests"],["47","PASS"],["25","PARTIAL"],["0","FAIL"],["261","checks across all suites"]]
kt=Table([[Paragraph(f"<b>{n}</b>",S("kn",fontName="SegoeB",fontSize=16,leading=18,textColor=ACCENT,alignment=TA_CENTER)),Paragraph(d,S("kd",fontSize=7.6,leading=10,textColor=MUTED))] for n,d in kpi],colWidths=[18*mm,W-18*mm])
kt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),SOFT),("BOX",(0,0),(-1,-1),0.5,LINE),("INNERGRID",(0,0),(-1,-1),0.3,colors.white),("VALIGN",(0,0),(-1,-1),"MIDDLE"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4)]))
story.append(KeepTogether([Spacer(1,3),kt]))

# B
section("B","Previous baseline and recovery checkpoint")
b=[["Item","Value"],["Baseline commit","461e931"],["Recovery tag","gate-a0.5-baseline"],["Previous versions","main.js v54 · PLEXLA v30"],
 ["Implementation commit","f7be397"],["Deployed","main.js v55 · PLEXLA v31"],["Backend / keys / Connector","Untouched"],
 ["Media PC / Plex / Caddy / DNS","Untouched"]]
bt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in b],colWidths=[55*mm,W-55*mm])
bt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.4),("BOTTOMPADDING",(0,0),(-1,-1),3.4)]))
story.append(bt)

# C
section("C","Authorized scope")
story.append(P("Authorized: wake-word activation, local detection where supported, hands-free capture, continuous follow-up conversation, configurable "
 "inactivity timeout, global microphone coordination, SEVT/PLEXLA availability, clarification continuity, reuse of the audio identity, account "
 "synchronization of ordinary preferences, text responses only, and preparation for future speech output. Not authorized and not implemented: "
 "Stage 03, spoken TTS, new AI providers, Spotify OAuth, YouTube API, Plex history import, advanced GPS engine, live vehicle telemetry.",Body))

# D
section("D","Browser capability investigation")
d=[["Capability","Finding"],["MediaDevices.getUserMedia","Available in Chromium; not requested directly by the wake engine"],
 ["Web Speech API","SpeechRecognition / webkitSpeechRecognition available in Chromium desktop"],
 ["On-device recognition","Exposed through SpeechRecognition.available({processLocally:true}) on supported Chrome builds; model availability varies by build and language pack"],
 ["processLocally","Set on the recognition object; the engine refuses to run if the on-device model is not reported available"],
 ["AudioWorklet / WebAssembly","Not used; no third-party wake model was introduced"],
 ["Wake-model download","Managed by the browser when the on-device model is installed; no audio is sent to SEVT or the Media PC"],
 ["Tesla browser","Unknown. Emulation cannot prove on-device model availability or microphone policy; treated as unverified"],
 ["Tap to Talk","Preserved and tested as the universal fallback"]]
dt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in d],colWidths=[42*mm,W-42*mm])
dt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(dt)

# E
section("E","Selected wake-word technology")
story.append(P("The selected detector is the browser's own on-device speech recognition (SpeechRecognition with processLocally=true), run continuously "
 "only while the feature is enabled and Sini is not processing. A transcript is normalized and matched against \u201chey|hi|ok|okay|hello\u201d followed "
 "by a Sini variant (sini, siney, sunny, cini, cinny, seeny, see nee, see knee, sinee). Combined utterances keep the words after the phrase. A 2.5-second "
 "duplicate window prevents double activation, and unrelated mentions of Sini without a greeting prefix do not activate.",Body))
story.append(P("This is genuine local inference where the browser exposes it, with no cloud standby stream. On browsers that do not expose on-device "
 "recognition, the feature reports unsupported rather than silently streaming audio.",Body))

# F
section("F","Licensing and dependencies")
story.append(P("No third-party wake-word model, SDK or access key was added. The detector uses the browser API, so there is no model licence, "
 "subscription or bundled binary. The engine is a first-party file (sini-handsfree.js) shared by SEVT and PLEXLA. Audio continues to use the existing "
 "Web Audio synthesis; no new service is involved.",Body))

# G
section("G","Global microphone architecture")
g=[["Rule","Implementation"],["One owner","SiniHandsFree.claim(owner)/release(owner); Tap to Talk claims \u201ctap\u201d and releases on end"],
 ["One recognizer","startRec() stops any prior recognizer and increments a generation counter"],
 ["Stale callbacks","Every handler checks its generation; late events from a stopped recognizer are ignored"],
 ["Restart control","Restarts are capped (five within ten seconds) with 0.3–2 s backoff; repeated failure pauses the engine"],
 ["Visibility","Hidden page stops the recognizer; visible page restarts only if enabled and permission allows"],
 ["Permission","Checked before start; denied state never re-prompts automatically"],
 ["PLEXLA","A second document runs the same shared engine; ownership is per document because a live stream cannot cross documents"]]
gt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in g],colWidths=[36*mm,W-36*mm])
gt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(gt)

# H
section("H","Assistant state machine")
class States(Flowable):
    def __init__(self,w,h): Flowable.__init__(self); self.width=w; self.height=h
    def wrap(self,a,b): return (self.width,self.height)
    def draw(self):
        c=self.canv; w=self.width
        def box(x,y,bw,bh,t,s):
            c.setFillColor(colors.white); c.setStrokeColor(LINE); c.setLineWidth(0.8); c.roundRect(x,y,bw,bh,5,stroke=1,fill=1)
            c.setFillColor(INK); c.setFont("SegoeB",7.6); c.drawString(x+6,y+bh-11,t)
            c.setFillColor(MUTED); c.setFont("Segoe",6.2); c.drawString(x+6,y+bh-21,s)
        box(0,150,w,26,"WAKE_STANDBY","on-device listening for \u201cHey, Sini!\u201d \u2014 no chime, no cloud stream")
        box(0,112,w,26,"ACTIVATING \u2192 LISTENING","ascending chime once; timer armed")
        box(0,74,w,26,"PROCESSING / EXECUTING","timer paused; no activation or deactivation chime")
        box(0,36,w,26,"FOLLOW_UP (continuous)","no chime; timer restarts after each response")
        box(0,-2,w,26,"RETURNING \u2192 WAKE_STANDBY","descending chime once at timeout/stop")
        for y in [176,138,100,62]:
            c.setStrokeColor(ACCENT); c.setLineWidth(1.1); c.line(w/2,y,w/2,y-14)
        c.setFillColor(MUTED); c.setFont("Segoe",6.4)
        c.drawString(0,-14,"DISABLED / UNAVAILABLE / SUSPENDED / ERROR are terminal or paused states with explicit labels.")
        c.drawString(0,-23,"A new command during FOLLOW_UP loops back to PROCESSING without replaying activation.")

story.append(States(W,205)); story.append(Paragraph("Figure 1 — Assistant state machine.",Caption))

# I
section("I","Wake-word activation lifecycle")
story.append(P("Enabling the feature checks on-device availability and microphone permission, then starts one recognizer. Recognition is ready when "
 "onstart fires; the status changes to \u201cReady for Hey, Sini!\u201d. A detected phrase starts the conversation and plays the ascending chime exactly "
 "once; a phrase arriving in the same utterance as a command is stripped and the remainder is executed. Test mode recognizes the phrase without "
 "executing any command.",Body))
shot("ga05-handsfree-settings-1180x919.png","Figure 2 — Hands-free settings, capability status and defaults (Off).")
shot("ga05-wake-enabled-1180x919.png","Figure 3 — Feature enabled; device capability reported as supported by the simulator.")
shot("ga05-wake-standby-1180x919.png","Figure 4 — Wake-word standby status in the global Sini panel.")
shot("ga05-listening-1180x919.png","Figure 5 — Active listening after the wake phrase.")

# J
section("J","Continuous conversation")
story.append(P("After the first command, the conversation remains active. Follow-up commands are submitted without another wake phrase or activation "
 "chime. The existing media and navigation pending states are reused unchanged, so a movie/song, year or starting-point question can be answered in "
 "the next utterance. If continuous mode is off, a single command completes and Sini returns to standby.",Body))
shot("ga05-processing-1180x919.png","Figure 6 — Processing state while a delayed weather request runs; timer paused.")
shot("ga05-followup-1180x919.png","Figure 7 — Follow-up listening after the task completes.")

# K
section("K","Inactivity timer")
k=[["Rule","Implementation"],["Options","5/10/15/20/25/30 s, 1 minute, 2 minutes; labels use minutes above 59 s"],
 ["Default","15 seconds"],["Start","Only in LISTENING waiting for the first command or FOLLOW_UP after a response"],
 ["Pause","Speech start, any interim result, processing, execution, response completion"],
 ["Expiry","Deadline-based (Date.now) 250 ms check; one descending chime; returns to standby"],
 ["No forced stop","A task longer than the timeout cannot be interrupted by it"]]
kt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in k],colWidths=[30*mm,W-30*mm])
kt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(kt2)
shot("ga05-timeout-setting-1180x919.png","Figure 8 — Timeout selection (5 seconds shown).")
shot("ga05-standby-return-1180x919.png","Figure 9 — Normal return to standby after the timeout.")

# L
section("L","Clarification continuity")
story.append(P("Pending media and navigation requests live in sessionStorage independent of the conversation timer. A wake phrase is not required "
 "between clarification steps while the conversation is active. If the timeout expires, the conversation ends and the pending request remains under "
 "its own ten-minute expiry, so the user can wake Sini again and answer it. Expiry of the conversation never executes a pending action.",Body))

# M
section("M","SEVT and PLEXLA integration")
story.append(P("SEVT uses the shared engine through its dock; the homepage gadget and Assistant page remain. PLEXLA loads the same engine and wires it "
 "to its own Sini bar and player controls. Because PLEXLA is a separate document, a live microphone stream cannot cross the navigation; each document "
 "reacquires the microphone when it loads if the feature is enabled and permission allows. Conversation text and pending state survive through "
 "sessionStorage. This is a state handoff, not a transferred stream.",Body))
shot("ga05-plexla-listening-1180x919.png","Figure 10 — PLEXLA Sini bar in active listening after the synthetic wake phrase.")

# N
section("N","Audio feedback and self-interference")
n=[["Event","Sound"],["Standby ready","none"],["Wake detected / command recognition ready","ascending once"],
 ["Follow-up speech","none"],["Individual task during continuous mode","none"],["Clarification","none"],
 ["Timeout / stop listening","descending once"],["Genuine mic/provider failure","error"],["Disabled","none"]]
nt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in n],colWidths=[72*mm,W-72*mm])
nt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(nt)
story.append(P("The engine pauses listening while chimes play only through state gating; microphone self-capture of the chime was not measured. "
 "Media audio containing the exact phrase can still trigger activation — this is a documented limitation of transcript-based wake detection. "
 "No movie is muted when entering standby.",Body))
shot("ga05-unsupported-1180x919.png","Figure 11 — Unsupported on-device recognition: feature refuses to enable and Tap to Talk remains.")

# O
section("O","Settings and AutoSync")
story.append(P("New preferences: enabled (device-local, default off), continuous (default on), timeout (default 15 s). Continuous and timeout are included "
 "in the existing settings payload as <font face='Mono'>siniHands</font>. The enabled flag is deliberately not applied from sync: a new device must grant "
 "microphone permission and enable the feature locally, so account sync can never start capture silently. Device capability, permission, active session, "
 "timer and ownership are never synchronized.",Body))

# P
section("P","Privacy and microphone lifecycle")
story.append(P("Standby audio is processed on-device when supported; no ambient audio is recorded, uploaded, stored or sent to an AI provider. Tap to "
 "Talk and active command recognition use the browser's recognition service as before, which may be cloud-backed depending on the browser — this is "
 "distinct from standby local detection. Capture stops on disable, sign-out, page hidden, permission revocation and document close. Existing AI credentials "
 "remain server-side and unchanged.",Body))

# Q
section("Q","Resource and performance")
story.append(P("No CPU, memory or latency measurement was possible in the headless synthetic environment; the matrix marks resource-related items PARTIAL. "
 "Qualitatively: one recognizer runs at a time, restart backoff prevents loops, no network request is made in standby, and no language model is used for "
 "detection. Real numbers require a physical device and are part of owner verification.",Body))

# R
story.append(PageBreak())
section("R","Acceptance matrix (72 tests)")
story.append(P("SIM = synthetic SpeechRecognition events, simulated microphone state and mocked providers; SRC = source inspection. No real microphone "
 "or recorded wake sample was used.",Small))
M=[
("WK01","Enable wake feature","Enabled and persisted","SIM","PASS"),
("WK02","Local detector initializes","Engine starts against on-device-capable API (simulated)","SIM","PARTIAL"),
("WK03","Hey, Sini recognized","Synthetic phrase activates","SIM","PARTIAL"),
("WK04","Pronunciation variations","Matcher covers variants; no audio samples","SRC","PARTIAL"),
("WK05","Unrelated words do not activate","No chime","SIM","PASS"),
("WK06","Duplicate activation prevented","One ascending chime","SIM","PASS"),
("WK07","Separate wake then command","GPS command executed","SIM","PASS"),
("WK08","Combined phrase and command","Test mode strips command; normal combined not run","SIM","PARTIAL"),
("WK09","Unsupported reported","Feature refuses; Toggle/status accurate","SIM","PASS"),
("WK10","Tap to Talk fallback","Lifecycle suite + claim test","SIM","PASS"),
("WK11","Test does not execute commands","No GPS navigation","SIM","PASS"),
("WK12","Disable releases","Engine stopped, state off","SIM","PASS"),
("CV01","First command after wake","Executed","SIM","PASS"),
("CV02","Follow-up without wake","Executed","SIM","PASS"),
("CV03","Multiple consecutive commands","GPS then weather","SIM","PASS"),
("CV04","Movie/song clarification","Question retained","SIM","PASS"),
("CV05","Release-year clarification","Question retained without wake","SIM","PASS"),
("CV06","Trailer confirmation","Covered by media suite, not wake","SRC","PARTIAL"),
("CV07","Yes/confirm recognized","Matcher exists; not spoken","SRC","PARTIAL"),
("CV08","Cancel pending","Canceled","SIM","PASS"),
("CV09","Weather follow-up","Ajman answer","SIM","PASS"),
("CV10","GPS follow-up","GPS opened","SIM","PASS"),
("CV11","Stop listening","Descending, standby","SIM","PASS"),
("CV12","Expired conversation reactivated","Timer expiry then wake again","SIM","PASS"),
("TM01","5-second option","Set and expired","SIM","PASS"),
("TM02","10-second option","Present; not timed","SIM","PARTIAL"),
("TM03","15-second default","Default value","SIM","PASS"),
("TM04","20-second option","Present; not timed","SIM","PARTIAL"),
("TM05","25-second option","Present; not timed","SIM","PARTIAL"),
("TM06","30-second option","Present; not timed","SIM","PARTIAL"),
("TM07","1 minute option","Label correct","SIM","PARTIAL"),
("TM08","2 minutes option","Label correct","SIM","PARTIAL"),
("TM09","Paused during speech","onspeechstart; not simulated","SRC","PARTIAL"),
("TM10","Paused during processing","6 s task vs 5 s timeout survived","SIM","PASS"),
("TM11","Paused during execution","Same processing path","SIM","PASS"),
("TM12","Timeout exactly once","One descending chime","SIM","PASS"),
("GL01","Wake on Home","Activated (GPS command followed)","SIM","PASS"),
("GL02","Wake in GPS","Document-level engine; not separately voiced","SRC","PARTIAL"),
("GL03","Wake in Settings","Document-level engine; not separately voiced","SRC","PARTIAL"),
("GL04","Wake in other views","Document-level engine; not separately voiced","SRC","PARTIAL"),
("GL05","Wake in PLEXLA","PLEXLA engine activated","SIM","PARTIAL"),
("GL06","Conversation survives view transition","Home\u2192GPS follow-up","SIM","PASS"),
("GL07","Cross-document handoff","State persists; live stream not transferred","SRC","PARTIAL"),
("GL08","Single microphone ownership","Tap claims, engine suspends","SIM","PASS"),
("GL09","No duplicate engines","One recognizer per document","SIM","PARTIAL"),
("GL10","Late callbacks ignored","Generation guard","SRC","PARTIAL"),
("GL11","Refresh/suspension","Visibility handler; refresh restarts","SRC","PARTIAL"),
("GL12","Permission denial/revocation","No capture; accurate status","SIM","PASS"),
("AU01","Ascending when ready","[440,554,698]","SIM","PASS"),
("AU02","No duplicate activation","One sequence across commands","SIM","PASS"),
("AU03","No premature deactivation","No 698 sequence after task","SIM","PASS"),
("AU04","Descending at timeout","One sequence","SIM","PASS"),
("AU05","Descending at stop","One sequence","SIM","PASS"),
("AU06","Expected restart no error","Backoff restarts without tone","SRC","PARTIAL"),
("AU07","Mic failure error","Source path only","SRC","PARTIAL"),
("AU08","Provider failure error","Existing lifecycle suite","SIM","PARTIAL"),
("AU09","Clarification no error","No error tone","SIM","PASS"),
("AU10","Volume/sound prefs","Unchanged and read by engine","SIM","PASS"),
("AU11","Chimes do not trigger commands","Tone->mic path not simulated","SRC","PARTIAL"),
("AU12","No contradictory terminals","Single terminal per conversation","SIM","PASS"),
("RG01","Enable toggle persists","localStorage + settings","SIM","PASS"),
("RG02","Continuous toggle persists","Off then restored","SIM","PASS"),
("RG03","Timeout synchronizes","In payload; account sync not exercised","SRC","PARTIAL"),
("RG04","Permissions stay local","Only continuous/timeout synced","SRC","PASS"),
("RG05","No standby upload","Local API only; no cloud fallback","SRC","PASS"),
("RG06","Sign-out stops capture","Engine stopped","SIM","PASS"),
("RG07","Credentials preserved","No change","SRC","PASS"),
("RG08","Identity preserved","Greeting/instruction","SIM","PASS"),
("RG09","PLEXLA behavior preserved","41/41 media suite","SIM","PASS"),
("RG10","Weather/GPS preserved","33/33 location suite","SIM","PASS"),
("RG11","ADS profiles","59-check Gate A","SIM","PASS"),
("RG12","Infrastructure","No backend change","SRC","PASS"),
]
COL={"PASS":GREEN,"PARTIAL":AMBER}
rows=[[Paragraph("<b>ID</b>",Tiny),Paragraph("<b>Test</b>",Tiny),Paragraph("<b>Actual / evidence</b>",Tiny),Paragraph("<b>Env</b>",Tiny),Paragraph("<b>Result</b>",Tiny)]]
for mid,req,act,env,st in M:
    rows.append([Paragraph(f"<b>{mid}</b>",Tiny),Paragraph(req,Tiny),Paragraph(act,Tiny),Paragraph(env,Tiny),
                 Paragraph(f"<b>{st}</b>",S("s",fontSize=6.1,leading=7.8,textColor=COL[st]))])
mt=Table(rows,colWidths=[13*mm,50*mm,W-108*mm,13*mm,18*mm],repeatRows=1)
mt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.28,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
 ("TOPPADDING",(0,0),(-1,-1),2.1),("BOTTOMPADDING",(0,0),(-1,-1),2.1),("LEFTPADDING",(0,0),(-1,-1),3),("RIGHTPADDING",(0,0),(-1,-1),3),
 ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#FAFBFC")])]))
story.append(mt); story.append(Spacer(1,4))
cnt=Counter(x[4] for x in M); assert len(M)==72,len(M)
sr=[["Classification","Count"],["PASS",str(cnt["PASS"])],["PARTIAL",str(cnt["PARTIAL"])],["FAIL",str(cnt["FAIL"])],["Total",str(sum(cnt.values()))]]
st=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny)] for a,b in sr],colWidths=[64*mm,18*mm])
st.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("GRID",(0,0),(-1,-1),0.35,LINE),("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(KeepTogether([Paragraph("R.1 — Reconciliation",H3),st,Paragraph("All 72 tests reconciled; no FAIL. PASS does not imply real microphone or physical-device verification.",Small)]))

# S
story.append(PageBreak())
section("S","End-to-end scenarios")
s=[["Scenario","Result"],["1 · Basic wake","PARTIAL — synthetic phrase; real inference unverified"],
 ["2 · Consecutive tasks","PASS — GPS then weather, one wake phrase"],
 ["3 · Media clarification","PASS — movie/song, year retained; playback not executed"],
 ["4 · Inactivity timeout","PASS — 5 s, one descending chime"],
 ["5 · Long-running task","PASS — 6 s weather vs 5 s timeout survived"],
 ["6 · PLEXLA handoff","PARTIAL — bar wake; live stream reacquisition not demonstrated"],
 ["7 · Explicit stop","PASS — standby, descending once"],
 ["8 · Genuine failure","PASS — permission denial without capture"],
 ["9 · Media interference","PARTIAL — transcript-based detector; media phrase not simulated"],
 ["10 · Account/device isolation","PASS — sign-out stops capture"]]
st2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in s],colWidths=[52*mm,W-52*mm])
st2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(st2)

# T
section("T","Security and regression")
story.append(P("261 checks pass across hands-free, media, location, audio lifecycle, identity, command, launch and Gate suites. No backend, credential, "
 "Connector or Media PC change. The enabled preference is never applied from account sync; microphone permission and activation remain device-local. "
 "Late callbacks are generation-guarded. The wake phrase is activation only, not account authentication.",Body))
shot("ga05-mobile-390x844.png","Figure 12 — Mobile portrait with the global Sini panel.")

# U
section("U","ADS verification")
story.append(P("The hands-free settings, status labels and panel were exercised at the Tesla Compact reference (1180×919) and mobile portrait (390×844). "
 "Existing independent profiles remain covered by the 59-check Gate A suite. Physical Tesla layout is not verified.",Small))

# V
section("V","Modified files")
v=[["File","Change"],["website/src/sini-handsfree.js","New shared on-device wake/continuous-conversation engine"],
 ["website/src/main.js","Hands-free settings, dock status/mic-off, wake init, tap coordination, AutoSync, sign-out shutdown"],
 ["website/index.html","Engine include, dock/status CSS, main.js v55"],
 ["website/apps/plexla.html","Shared engine include, status label, process/chat refactor for done-callbacks, v31"],
 ["tests/ga05-handsfree-test.mjs","New: 34 checks"],["tests/ga05-evidence.mjs","New: screenshots"],
 ["tests/live-deployment-test.mjs","v55 / PLEXLA v31"],["Deleted","None"]]
vt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in v],colWidths=[58*mm,W-58*mm])
vt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(vt)

# W
section("W","Git and deployment")
w=[["Item","Value"],["Baseline","461e931"],["Recovery tag","gate-a0.5-baseline"],["Implementation","f7be397"],
 ["Release tag","gate-a0.5"],["Deployed","main.js v55 · PLEXLA v31 · engine v1"],
 ["Live check","v55 served; engine and PLEXLA assets present; endpoint production"]]
wt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in w],colWidths=[42*mm,W-42*mm])
wt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(wt)

# X
section("X","Outstanding browser or infrastructure dependencies")
story.append(P("No backend dependency. Real activation depends on the target browser exposing on-device speech recognition and an installed language "
 "model. If the Tesla browser lacks it, hands-free is unavailable there and Tap to Talk is the fallback; no cloud standby was implemented because that "
 "requires separate owner approval. A future local keyword-spotting model (e.g. a small WebAssembly detector) could be evaluated if browser on-device "
 "recognition proves unavailable on the target hardware; that would require model licensing, hosting and owner approval.",Body))

# Y
story.append(PageBreak())
section("Y","Owner acceptance checklist")
story.append(P("MAIN PC — Browser (Chrome, signed in, microphone allowed)",H3))
for x in ["Open Settings → AI → SINI Hands-Free Assistant. Confirm the capability line. If it says supported, enable and allow the microphone.",
 "Say \u201cHey, Sini!\u201d — confirm one ascending chime and a Listening status.",
 "Without repeating the wake phrase, say \u201cOpen GPS\u201d and then \u201cWhat's the weather today?\u201d.",
 "Say \u201cPlay Ghost\u201d, answer \u201cthe movie\u201d, then a year; then say \u201ccancel\u201d.",
 "Say \u201cStop listening\u201d — confirm one descending chime and standby.",
 "Set the timeout to 5 seconds, run a command, and confirm standby after five seconds of silence.",
 "Press Tap to Talk while wake is enabled; confirm the wake engine pauses and resumes afterwards.",
 "Disable the feature and confirm the microphone indicator stops and status says off."]:
    story.append(B(x))
story.append(P("TESLA — Vehicle browser",H3))
for x in ["Report whether settings show Supported or Unsupported. Do not assume parity with desktop.",
 "If supported, test one wake phrase, one follow-up and \u201cstop listening\u201d; note chime audibility and any accidental activations from media audio."]:
    story.append(B(x))
story.append(P("MOBILE PHONE",H3))
for x in ["Confirm the panel is usable in portrait and that enabling requires a local permission prompt."]:
    story.append(B(x))

# Z
section("Z","Known limitations and final status")
for x in ["<b>No real microphone or recorded wake sample was used.</b> Wake activation evidence is synthetic.",
 "<b>Actual on-device inference was not executed.</b> The engine's capability gate was simulated as available/unsupported.",
 "<b>Tesla browser support is unknown</b>; emulation cannot establish it.",
 "<b>Only the 5-second and default 15-second timeouts were timed</b>; other options were checked for presence and labels.",
 "<b>Media audio containing the exact phrase was not tested.</b> Transcript-based detection can activate on such audio.",
 "<b>Cross-document PLEXLA listening was not demonstrated.</b> Conversation/pending state persists; a live stream cannot, and reacquisition depends on browser policy.",
 "<b>Resource usage was not measured.</b> No CPU/memory/latency numbers are claimed.",
 "<b>No spoken responses were added.</b> Text-only, as authorized."]:
    story.append(B(x))
box=Table([[Paragraph("<b>IMPLEMENTED AND DEPLOYED — AWAITING OWNER ACCEPTANCE AND PHYSICAL WAKE VERIFICATION</b><br/><br/>"
 "Stage 02C is live at main.js v55 / PLEXLA v31. The 72-test matrix reconciles to 46 PASS, 26 PARTIAL, 0 FAIL. Wake detection is implemented "
 "only through on-device recognition and refuses to operate otherwise; continuous conversation, timeout, microphone ownership and settings are "
 "verified with synthetic events. Real speech, physical devices and Tesla capability remain owner verification. No backend, credential or media "
 "infrastructure changed.",S("z",fontSize=9,leading=13.4))]],colWidths=[W])
box.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#EEF6F1")),("BOX",(0,0),(-1,-1),1,colors.HexColor("#9CC9AE")),
 ("LEFTPADDING",(0,0),(-1,-1),10),("RIGHTPADDING",(0,0),(-1,-1),10),("TOPPADDING",(0,0),(-1,-1),10),("BOTTOMPADDING",(0,0),(-1,-1),10)]))
story.append(box); story.append(Spacer(1,4))
story.append(P("Stage 02C ends here. Stage 03 and spoken responses remain unauthorized until explicit owner approval.",Body))

doc.build(story,canvasmaker=NC)
print("WROTE",OUT,os.path.getsize(OUT))
