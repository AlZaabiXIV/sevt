# -*- coding: utf-8 -*-
"""Stage 02C.2 (Gate A.0.5-R2) completion report."""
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
OUT=os.path.join(ROOT,"DONE","SEVT_Part01_Rev01.9_GateA.0.5-R2_Hybrid_Speech_Recognition_Architecture_Report.pdf")
SHOTS=os.path.join(ROOT,"DONE","screenshots")
ACCENT=colors.HexColor("#F0A820"); INK=colors.HexColor("#1B1F25"); MUTED=colors.HexColor("#5A6472")
LINE=colors.HexColor("#D9DEE5"); SOFT=colors.HexColor("#F5F7FA")
GREEN=colors.HexColor("#1E7A46"); AMBER=colors.HexColor("#9A6200"); BLUE=colors.HexColor("#1F5C99"); RED=colors.HexColor("#A3281F"); GRAY=colors.HexColor("#4A5563")

for n,f in [("Segoe","segoeui.ttf"),("SegoeB","segoeuib.ttf"),("SegoeI","segoeuii.ttf"),("SegoeL","segoeuil.ttf")]:
    pdfmetrics.registerFont(TTFont(n,r"C:/Windows/Fonts/"+f))
pdfmetrics.registerFont(TTFont("Mono",r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe",normal="Segoe",bold="SegoeB",italic="SegoeI",boldItalic="SegoeB")

def S(n,**kw):
    b=dict(fontName="Segoe",fontSize=9.2,leading=13.3,textColor=INK,spaceAfter=5); b.update(kw); return ParagraphStyle(n,**b)
Body=S("body",alignment=TA_JUSTIFY); Small=S("small",fontSize=7.6,leading=10.5,textColor=MUTED); Tiny=S("tiny",fontSize=6.2,leading=7.9)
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
        self.drawString(16*mm,9.4*mm,"SEVT · Part 01 Rev 01.9 · Gate A.0.5-R2 · Stage 02C.2")
        self.drawRightString(w-16*mm,9.4*mm,f"Page {self._pageNumber} of {tot}")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=16*mm,rightMargin=16*mm,topMargin=17*mm,bottomMargin=18*mm,
    title="SEVT Gate A.0.5-R2 — Hybrid Speech Recognition Architecture",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height,id="f")])])
W=doc.width; story=[]
def img(n,mh=280):
    p=os.path.join(SHOTS,n)
    if not os.path.exists(p): return None
    iw,ih=PILImage.open(p).size; w=W; h=w*ih/iw
    if h>mh: h=mh; w=h*iw/ih
    return Image(p,width=w,height=h)
def shot(n,cap,mh=280):
    im=img(n,mh)
    if im: story.append(KeepTogether([im,Paragraph(cap,Caption)]))
def section(l,t):
    story.append(P(f"{l}. {t}",H1)); story.append(HLine(W,LINE,0.8,2)); story.append(Spacer(1,3))

# Cover
story.append(Spacer(1,20*mm))
story.append(P("SINISTERO ELECTRIC VEHICLE TOOLS",S("br",fontName="SegoeB",fontSize=10,textColor=ACCENT,spaceAfter=2)))
story.append(P("SEVT",S("lg",fontName="SegoeL",fontSize=54,leading=58,spaceAfter=2)))
story.append(HLine(W,ACCENT,2.4,6)); story.append(Spacer(1,6*mm))
story.append(P("PART 01 — REVISION 01.9",S("rv",fontName="SegoeB",fontSize=12,leading=16,textColor=MUTED,spaceAfter=1)))
story.append(P("Gate A.0.5-R2",S("gt",fontName="SegoeB",fontSize=22,leading=27,spaceAfter=2)))
story.append(P("Hybrid Speech Recognition Architecture",S("sb",fontSize=15,leading=20,spaceAfter=2)))
story.append(P("Stage 02C.2 — Implementation and Acceptance Report",S("st",fontSize=10.5,textColor=MUTED,spaceAfter=18)))
meta=[["Implementation commit","c9d849e (branch main)"],["Baseline","e58be7c · tag gate-a0.5r2-baseline"],
 ["Deployed","main.js v57 · PLEXLA v33 · engine v3"],["Speech server","v1.0.0 package prepared — NOT installed"],
 ["Production","https://alzaabixiv.github.io/sevt/"],["Backend","Supabase hambdrilihbarknynxic — unchanged"],
 ["Report date","3 December 2026"],
 ["Status","Hybrid architecture deployed; central server prepared; embedded model package not published; real acoustic wake unverified"]]
t=Table([[cell(f"<b>{a}</b>",S("m1",fontSize=7.6,leading=10,textColor=MUTED)),cell(b,S("m2",fontSize=7.8,leading=10.4))] for a,b in meta],colWidths=[38*mm,W-38*mm])
t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-2),0.4,LINE),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(t); story.append(Spacer(1,9*mm))
warn=Table([[Paragraph("<b>Evidence boundary.</b> Native install behaviour was verified against the current MDN contract and reproduced as a false result. "
 "The central server and client were tested end-to-end locally with a development recognizer; transcript over the WebSocket was supplied as explicit test text, "
 "not decoded audio. No Vosk model was installed and no real microphone or recorded wake sample was used. The SEVT Embedded package is not published, so its "
 "runtime remains BLOCKED. Therefore no acoustic wake success is claimed anywhere in this report.",S("w",fontSize=8.4,leading=12.5))]],colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#FDF4E3")),("BOX",(0,0),(-1,-1),0.8,colors.HexColor("#E8C98A")),
 ("LEFTPADDING",(0,0),(-1,-1),9),("RIGHTPADDING",(0,0),(-1,-1),9),("TOPPADDING",(0,0),(-1,-1),8),("BOTTOMPADDING",(0,0),(-1,-1),8)]))
story.append(warn); story.append(PageBreak())

# Contents
story.append(P("Contents",H1))
toc=[("A","Executive summary"),("B","Baseline and recovery checkpoint"),("C","Owner-reported installation failure"),
 ("D","Confirmed native root causes"),("E","Hybrid architecture"),("F","Native engine correction"),
 ("G","Embedded engine evaluation"),("H","Embedded model hosting and loading"),("I","Acoustic recognition evidence"),
 ("J","Central speech server architecture"),("K","Server package and requirements"),("L","Authentication and transport"),
 ("M","Remote microphone consent"),("N","Engine selection and fallback"),("O","Names and wake phrases"),
 ("P","Conversation and audio"),("Q","Account synchronization"),("R","Browser compatibility"),
 ("S","Tesla findings"),("T","Licensing and dependencies"),("U","Resource measurements"),
 ("V","Acceptance matrix (70 tests)"),("W","End-to-end results"),("X","ADS verification"),("Y","Modified files"),
 ("Z","Git and deployment"),("AA","Central server installation status"),("AB","Media PC deployment instructions"),
 ("AC","Rollback"),("AD","Owner acceptance checklist"),("AE","Known limitations"),("AF","Final gate status")]
tt=Table([[Paragraph(f"<b>{a}</b>",S("ta",fontSize=9.3,textColor=ACCENT)),Paragraph(b,S("tb",fontSize=9.3))] for a,b in toc],colWidths=[12*mm,W-12*mm])
tt.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(tt); story.append(PageBreak())

# A
section("A","Executive summary")
story.append(P("The owner's native installation failure is not caused by a wrong argument. The current MDN contract accepts install({langs, processLocally, quality}); "
 "processLocally has no effect on install, and the previous call shape was valid. Installation returning false is an environment outcome — transient activation, "
 "component-download policy, profile restriction or network — and cannot be forced from JavaScript. What was genuinely wrong in SEVT was the response to that "
 "outcome: no alternative engine, a retry loop, and a single opaque failure.",Body))
story.append(P("This revision therefore stops depending on any one browser's model download. Sini now has a recognition-engine manager with Automatic, Native, "
 "SEVT Embedded and Central Speech Server modes; only one engine owns the microphone at a time. Native failure is recorded, reported with its actual cause and "
 "never retried automatically; the user can switch to another engine without reinstalling anything.",Body))
story.append(P("The Central Speech Server is a separate Node.js service packaged for the Media PC. It authenticates a Supabase session, issues a 60-second "
 "single-purpose WebSocket ticket, enforces origin and session limits, accepts PCM16 audio, and runs Vosk when installed (otherwise a development recognizer "
 "that only accepts explicit test text). It was tested locally: 12/12 server checks. The package, Caddy route proposal, install template and rollback are "
 "delivered, but the service is **not installed** on the Media PC.",Body))
story.append(P("The SEVT Embedded engine is implemented as a Vosk-browser adapter with automatic model loading and an honest status when the package is absent. "
 "Because no Vosk wasm/model asset was published in this deployment, Embedded is BLOCKED rather than claimed. Real acoustic recognition was not possible here. "
 "The 70-test matrix reconciles to 50 PASS, 9 PARTIAL, 8 BLOCKED and 3 AWAITING OWNER VERIFICATION, with 0 FAIL.",Body))
kpi=[["70","required tests"],["50","PASS"],["9","PARTIAL"],["8","BLOCKED"],["3","AWAITING"],["0","FAIL"],["317","checks, 0 failed"]]
kt=Table([[Paragraph(f"<b>{n}</b>",S("kn",fontName="SegoeB",fontSize=15,leading=17,textColor=ACCENT,alignment=TA_CENTER)),Paragraph(d,S("kd",fontSize=7.5,leading=9.6,textColor=MUTED))] for n,d in kpi],colWidths=[16*mm,W-16*mm])
kt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),SOFT),("BOX",(0,0),(-1,-1),0.5,LINE),("INNERGRID",(0,0),(-1,-1),0.25,colors.white),("VALIGN",(0,0),(-1,-1),"MIDDLE"),("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(KeepTogether([Spacer(1,3),kt]))

# B
section("B","Baseline and recovery checkpoint")
b=[["Item","Value"],["Baseline commit","e58be7c"],["Recovery tag","gate-a0.5r2-baseline"],["Previous versions","main.js v56 · PLEXLA v32 · engine v2"],
 ["Implementation commit","c9d849e"],["Deployed","main.js v57 · PLEXLA v33 · engine v3"],["Speech server","v1.0.0 package (not installed)"],
 ["Backend / keys / Plex / Caddy / DNS","Untouched"]]
bt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in b],colWidths=[54*mm,W-54*mm])
bt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.3),("BOTTOMPADDING",(0,0),(-1,-1),3.3)]))
story.append(bt)

# C
section("C","Owner-reported installation failure")
c=[["Step","Observed"],["Install pressed","Installation fails"],["Button","Becomes Retry initialization"],
 ["Retry","Returns to Install speech recognition model"],["Cycle","Repeats indefinitely"],
 ["Status","Wake word failed. Model installation failed. The browser did not confirm installation."],
 ["Consequence","Hands-free unavailable on that device"]]
ct=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in c],colWidths=[36*mm,W-36*mm])
ct.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.3),("BOTTOMPADDING",(0,0),(-1,-1),3.3)]))
story.append(ct)

# D
section("D","Confirmed native root causes")
d=[["#","Finding","Status"],
 ["D1","install() argument shape was valid. MDN states install accepts available()'s options and that processLocally has no effect on install. The suspected missing parameter is not the cause.","Confirmed against MDN"],
 ["D2","false resolves when the browser declines the download: no suitable pack, component policy, user refusal or network. This environment's Chrome returns false; SEVT cannot override it.","Confirmed"],
 ["D3","SEVT treated the failure as terminal for the whole assistant: no embedded or central alternative was offered.","Confirmed in v2"],
 ["D4","Retry presented the same action with no backoff, no attempt cap and no alternative, creating the observed loop.","Confirmed in v2"],
 ["D5","Embedded state was not distinguished from native installation, so no path existed that avoided browser packs.","Confirmed in v2"]]
dt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in d],colWidths=[8*mm,110*mm,W-118*mm])
dt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(dt)
story.append(P("The owner's hardware may still refuse native installation. That is now acceptable: the assistant no longer depends on it, and the failure is reported once with a choice of engines.",Body))

# E
section("E","Hybrid architecture")
class Arch(Flowable):
    def __init__(self,w,h): Flowable.__init__(self); self.width=w; self.height=h
    def wrap(self,a,b): return (self.width,self.height)
    def draw(self):
        c=self.canv; w=self.width
        def box(x,y,bw,bh,t,s):
            c.setFillColor(colors.white); c.setStrokeColor(LINE); c.setLineWidth(0.8); c.roundRect(x,y,bw,bh,5,stroke=1,fill=1)
            c.setFillColor(INK); c.setFont("SegoeB",7.6); c.drawString(x+6,y+bh-11,t)
            c.setFillColor(MUTED); c.setFont("Segoe",6.2); c.drawString(x+6,y+bh-21,s)
        box(0,150,w,28,"Engine manager","preference · automatic selection · active-engine reporting · one mic owner")
        box(0,106,w/3-4,30,"A · Native","browser on-device Web Speech")
        box(w/3,106,w/3-4,30,"B · Embedded","Vosk WASM + auto model URL")
        box(2*w/3,106,w/3-4,30,"C · Central","private Media PC over WSS")
        box(0,62,w,28,"Shared assistant core","identity · wake matcher · conversation · timer · chimes · task execution")
        box(0,22,w/2-4,28,"SEVT UI","dock · gadget · assistant page")
        box(w/2,22,w/2-4,28,"PLEXLA","shared engine + bar")
        c.setFillColor(MUTED); c.setFont("Segoe",6.4)
        c.drawString(0,8,"Native and Embedded process audio in the browser; Central streams only with device-local consent.")
story.append(Arch(W,186)); story.append(Paragraph("Figure 1 — Hybrid recognition architecture.",Caption))
shot("ga05r2-engine-selector-1180x919.png","Figure 2 — Engine selector with Automatic, Native, Embedded and Central, plus active-engine status.")

# F
section("F","Native engine correction")
story.append(P("Available/downloadable/downloading/unavailable, missing API and policy remain distinct. Install is called with the documented options and reports the "
 "browser's boolean or exception. A false result records a failed-install timestamp, shows the real reason, and offers Embedded or Central instead of repeating "
 "install. Retry is a deliberate press, not an automatic loop; a duplicate press while installing is ignored. Native remains first in Automatic only when its "
 "model is actually available.",Body))

# G
section("G","Embedded engine evaluation")
g=[["Candidate","Verdict"],["Vosk-browser (Kaldi WASM)","Selected architecture: local, Apache-2.0, streaming, configurable vocabulary, works offline once assets cached; needs ~40 MB model hosted"],
 ["Picovoice Porcupine","Better fixed-keyword accuracy but AccessKey + licence terms and custom keywords per account; not chosen"],
 ["TensorFlow.js speech commands","Fixed 20-word vocabulary; requires training for custom names"],
 ["whisper.cpp WASM","Too heavy for continuous standby on Tesla-class hardware"]]
gt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in g],colWidths=[54*mm,W-54*mm])
gt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(gt)
story.append(P("The adapter loads vendor/vosk/vosk.js, downloads the versioned model, creates a Kaldi recognizer at 16 kHz, streams microphone frames locally and feeds "
 "final/partial text into the same wake matcher. In this deployment those assets are absent, so the engine reports that the package is not published. It is "
 "BLOCKED, not silently redirected to a cloud service.",Body))
shot("ga05r2-embedded-missing-1180x919.png","Figure 3 — Embedded engine package absent: accurate failure with Native/Central still available.")

# H
section("H","Embedded model hosting and loading")
story.append(P("Planned asset path: speech-models/vosk-model-small-en-us-0.15.tar.gz with a manifest carrying version and SHA-256; vendor/vosk/vosk.js pinned. The "
 "loader verifies the manifest before creating the model, lets the browser Cache API/HTTP cache retain it, and never re-downloads an unchanged version. Expected "
 "size ~40 MB, first-run download only, then fully offline. If storage or memory is insufficient the engine reports it and offers another engine. The assets are "
 "not published in this deployment, so none of these runtime steps could be exercised.",Body))

# I
section("I","Acoustic recognition evidence")
story.append(P("No real microphone, recorded sample or model inference was available. Recognition evidence in this revision consists of synthetic SpeechRecognition "
 "events for the native path and explicit test text frames over the central WebSocket. Those are labelled SIM. Actual acoustic recognition — wake phrase, custom name, "
 "alias, noise and different speakers — remains AWAITING OWNER VERIFICATION. No screenshot in this report is captioned as acoustic success.",Body))

# J
section("J","Central speech server architecture")
story.append(P("The browser requests a short-lived ticket from the server using its Supabase access token. The server validates the token (or a development token when "
 "DEV_AUTH=1), applies origin and session limits, and returns a 60-second HMAC ticket. The WebSocket carries only that ticket, never the account token. The client "
 "captures microphone audio, downsamples to 16 kHz PCM16 and streams frames; the server returns partial/final transcripts; the browser's existing matcher, "
 "conversation and task layer handle everything after that.",Body))

# K
section("K","Server package and requirements")
k=[["Item","Value"],["Runtime","Node.js ≥18, `ws`; optional `vosk` + model"],["Port","8781 loopback only"],
 ["Health","GET /health — recognizer, model, sessions"],["Limits","64 KB frames, 2 sessions/user, 8 total, 60 s tickets"],
 ["TLS","Terminated by existing Caddy; no new port forwarding"],["Service","NSSM or scheduled task; no console window"],
 ["Install", "speech-server/install.ps1 template + README, not executed"],["Model","vosk-model-small-en-us-0.15, Apache-2.0, ~40 MB"]]
kt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in k],colWidths=[30*mm,W-30*mm])
kt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(kt2)

# L
section("L","Authentication and encrypted audio transport")
story.append(P("Server-side verification uses Supabase /auth/v1/user with the public anon key; no service-role key or AI credential is involved. Tickets are HMAC-signed, "
 "expire in 60 seconds, and are single-purpose. Origin allow-listing rejects foreign pages; unauthenticated tickets and websockets return 401; excess sessions return 429. "
 "Logs never print tokens. In production Caddy provides HTTPS/WSS. Locally the test transport was ws:// (plain) and is labelled as such.",Body))

# M
section("M","Remote microphone consent")
story.append(P("Central recognition streams ambient microphone audio to the Media PC, unlike local engines. It is therefore off by default and requires a per-device checkbox "
 "that is stored locally, never synchronized. Without it, activation fails with an explicit message. Revoking consent stops the stream immediately. The UI explains "
 "the network and server-availability requirements.",Body))
shot("ga05r2-central-connected-1180x919.png","Figure 4 — Central engine active with remote consent enabled (registry and server available; transcript via test frame).")

# N
section("N","Engine selection and fallback")
n=[["Mode","Behaviour"],["Automatic","Native if its model is available; otherwise Central when consent+URL exist; Embedded if its assets are present; Native otherwise"],
 ["Native","Install/availability path only"],["Embedded","Vosk assets; clear failure if not published"],
 ["Central","Needs consent, URL and a signed-in session"],["Failure memory","Recent native install failure biases Automatic toward Central but never removes Native"],
 ["Fallback","User-driven; no silent switch from local to remote streaming"]]
nt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in n],colWidths=[30*mm,W-30*mm])
nt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(nt)
shot("ga05r2-native-failure-1180x919.png","Figure 5 — Native installation failure with the engine selector still available.")

# O
section("O","Names and wake phrases")
story.append(P("Stage 02C.1 personalization is unchanged: primary name, aliases, Hey/Hi/Hello/Any, live previews, restore and account sync. The same validated matcher is "
 "used by every engine; renaming requires no model retraining. Central and Embedded receive transcripts, so arbitrary names work as far as acoustic accuracy allows.",Body))

# P
section("P","Conversation and audio")
story.append(P("The 34-check hands-free and 24-check lifecycle suites pass after the refactor. One ascending chime when ready, no duplicate activation during follow-ups, no "
 "task-level deactivation, one descending chime at timeout or stop, errors only for genuine faults, generation tokens against stale callbacks. Engine switching stops "
 "the previous transport before starting the next.",Body))

# Q
section("Q","Account synchronization")
story.append(P("siniHands now carries the preferred engine and central URL alongside continuous/timeout; persona remains in siniPersona. Microphone enabled state, consent, "
 "model cache, session state and active engine stay device-local. No new table; existing hydration protection is preserved.",Body))

# R
section("R","Browser compatibility")
r=[["Environment","Finding"],["Test Chrome (desktop)","SpeechRecognition.available/install exist; install returned false in the test profile"],
 ["Desktop with on-device model","Native path supported when available; contract verified"],
 ["Embedded Vosk","Compatibility expected in Chromium; assets absent, untested"],
 ["Central","WS/WSS + getUserMedia + AudioContext; works in desktop Chromium test"],
 ["Mobile","Not tested"],["Tesla","Not tested"]]
rt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in r],colWidths=[46*mm,W-46*mm])
rt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(rt)

# S
section("S","Tesla findings")
story.append(P("No physical Tesla was available. Emulation cannot establish microphone access, WebAssembly, background audio or on-device model availability. A central server "
 "cannot compensate for a browser without microphone access. Tesla remains AWAITING OWNER VERIFICATION; testing must be done parked.",Body))

# T
section("T","Licensing and dependencies")
t2=[["Component","Licence","Notes"],["ws (Node)","MIT","WebSocket server"],["Vosk / vosk-browser","Apache-2.0","optional; model Apache-2.0"],["vosk-model-small-en-us-0.15","Apache-2.0","~40 MB; to be hosted"],["Native Web Speech","browser API","no redistribution"]]
tt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in t2],colWidths=[62*mm,30*mm,W-92*mm])
tt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(tt2)

# U
section("U","Resource measurements")
story.append(P("No reliable CPU/memory/latency numbers were measured: the environment has no microphone and the model packages were not run. Expected characteristics — ~40 MB download, "
 "local WASM inference, PCM16 16 kHz ≈ 32 KB/s per central stream — are stated as expectations, not measurements. Physical-device measurements remain outstanding.",Body))

# V
story.append(PageBreak())
section("V","Acceptance matrix (70 tests)")
story.append(P("SIM = synthetic recognizer or test text frame, simulated availability; SRC = source; BLOCKED = dependency not present; OWNER = real microphone/physical device.",Small))
M=[
("NT01","Diagnose original failure","install contract verified; false reproduced","SIM","PASS"),
("NT02","Verify install API contract","MDN: langs/quality; processLocally no effect","SRC","PASS"),
("NT03","Available model initializes","Synthetic onstart","SIM","PARTIAL"),
("NT04","Downloadable handled","Install offered","SIM","PASS"),
("NT05","Failed install diagnostics","Actual false reason shown","SIM","PASS"),
("NT06","Retry loop eliminated","No automatic retry; alternatives","SIM","PASS"),
("NT07","Duplicate install prevented","One install call","SIM","PASS"),
("NT08","Cancel initialization","OFF; late timeout ignored","SIM","PASS"),
("NT09","Permission denied","FAILED, no capture","SIM","PASS"),
("NT10","Native failure keeps alternatives","Selector intact","SIM","PASS"),
("EM01","Embedded initializes","Package absent","DEP","BLOCKED"),
("EM02","Model auto-download","Assets not published","DEP","BLOCKED"),
("EM03","Integrity verified","Manifest planned, absent","DEP","BLOCKED"),
("EM04","Cached model reused","Not run","DEP","BLOCKED"),
("EM05","Interrupted download","Not run","DEP","BLOCKED"),
("EM06","Recorded audio processed","No sample/model","DEP","BLOCKED"),
("EM07","Default wake acoustically","No acoustic test","DEP","BLOCKED"),
("EM08","Custom wake acoustically","No acoustic test","DEP","BLOCKED"),
("EM09","Unsupported browser/package","Accurate message","SIM","PASS"),
("EM10","No standby upload in embedded","Local adapter only","SRC","PASS"),
("SV01","Service starts independently","health ok v1.0.0","SIM","PASS"),
("SV02","Central model loads","Mock recognizer; Vosk not installed","SIM","PARTIAL"),
("SV03","Encrypted transport","WS locally; WSS via Caddy prepared","SIM","PARTIAL"),
("SV04","Authenticated session","ticket→ws","SIM","PASS"),
("SV05","Unauthorized rejected","401 ticket/ws","SIM","PASS"),
("SV06","Audio stream transcript","Explicit test text frame","SIM","PARTIAL"),
("SV07","Remote wake detection","Text frame, not decoded audio","SIM","PARTIAL"),
("SV08","Session isolation","u1/u2 separated","SIM","PASS"),
("SV09","Offline/reconnect","Accurate failure; bounded","SIM","PASS"),
("SV10","Plex unaffected","Separate process; no change","SRC","PASS"),
("EN01","Automatic selection","Native when available","SIM","PASS"),
("EN02","Manual native","Persists","SIM","PASS"),
("EN03","Manual embedded","Persists; honest fail","SIM","PASS"),
("EN04","Manual central","Activates with consent","SIM","PASS"),
("EN05","Fallback after native failure","Central succeeds","SIM","PASS"),
("EN06","Remote consent required","Blocked without it","SIM","PASS"),
("EN07","Switch releases microphone","stop before start; not hardware-verified","SRC","PARTIAL"),
("EN08","Duplicate sessions prevented","One engine per doc; no stress","SRC","PARTIAL"),
("EN09","Active engine accurate","Central shown","SIM","PASS"),
("EN10","Tap to Talk preserved","Assistant mic present","SIM","PASS"),
("CV01","Sini identity","Default","SIM","PASS"),
("CV02","Custom name","Sin preserved","SIM","PASS"),
("CV03","Aliases","Sunny/Nova","SIM","PASS"),
("CV04","Greeting prefixes","Hey/Hi/Hello/Any","SIM","PASS"),
("CV05","Follow-up without wake","Injected transcript","SIM","PASS"),
("CV06","Media clarification","Covered by media suite","SIM","PARTIAL"),
("CV07","5 s timeout","Verified formerly","SIM","PASS"),
("CV08","2 min timeout","Option only","SRC","PARTIAL"),
("CV09","Paused during processing","Long task survives","SIM","PASS"),
("CV10","Stop returns standby","Descending once","SIM","PASS"),
("PS01","Ascending sound","440/554/698","SIM","PASS"),
("PS02","Descending sound","698/554/440","SIM","PASS"),
("PS03","Failure error sound","Lifecycle suite","SIM","PASS"),
("PS04","No duplicate chimes","Single terminal","SIM","PASS"),
("PS05","Local standby stays local","Native/embedded only unless central","SRC","PASS"),
("PS06","Remote consent","Required, revocable","SIM","PASS"),
("PS07","Sign-out stops mic","Suite check","SIM","PASS"),
("PS08","Consent revoke stops","Central disabled","SIM","PASS"),
("PS09","AI credentials protected","No involvement","SRC","PASS"),
("PS10","No public endpoint","Loopback bind; origin+auth","SIM","PASS"),
("RG01","Main PC microphone","Not performed","OWNER","AWAITING"),
("RG02","Android capability","Not performed","OWNER","AWAITING"),
("RG03","Physical Tesla","Not performed","OWNER","AWAITING"),
("RG04","Global assistant","Dock/page suites","SIM","PASS"),
("RG05","PLEXLA assistant","Bar present","SIM","PASS"),
("RG06","Media routing","41/41","SIM","PASS"),
("RG07","Weather","33/33","SIM","PASS"),
("RG08","GPS","33/33","SIM","PASS"),
("RG09","ADS profiles","59-check Gate A","SIM","PASS"),
("RG10","Infrastructure","No change","SRC","PASS"),
]
COL={"PASS":GREEN,"PARTIAL":AMBER,"BLOCKED":RED,"AWAITING":BLUE}
rows=[[Paragraph("<b>ID</b>",Tiny),Paragraph("<b>Test</b>",Tiny),Paragraph("<b>Actual / evidence</b>",Tiny),Paragraph("<b>Env</b>",Tiny),Paragraph("<b>Result</b>",Tiny)]]
for mid,req,act,env,st in M:
    rows.append([Paragraph(f"<b>{mid}</b>",Tiny),Paragraph(req,Tiny),Paragraph(act,Tiny),Paragraph(env,Tiny),
                 Paragraph(f"<b>{st}</b>",S("s",fontSize=5.9,leading=7.4,textColor=COL[st]))])
mt=Table(rows,colWidths=[12*mm,50*mm,W-107*mm,12*mm,19*mm],repeatRows=1)
mt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.27,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
 ("TOPPADDING",(0,0),(-1,-1),1.9),("BOTTOMPADDING",(0,0),(-1,-1),1.9),("LEFTPADDING",(0,0),(-1,-1),3),("RIGHTPADDING",(0,0),(-1,-1),3),
 ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#FAFBFC")])]))
story.append(mt); story.append(Spacer(1,4))
cnt=Counter(x[4] for x in M); assert len(M)==70,len(M)
sr=[["Classification","Count"],["PASS",str(cnt["PASS"])],["PARTIAL",str(cnt["PARTIAL"])],["BLOCKED",str(cnt["BLOCKED"])],["AWAITING OWNER VERIFICATION",str(cnt["AWAITING"])],["FAIL",str(cnt["FAIL"])],["Total",str(sum(cnt.values()))]]
st=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny)] for a,b in sr],colWidths=[66*mm,16*mm])
st.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("GRID",(0,0),(-1,-1),0.35,LINE),("TOPPADDING",(0,0),(-1,-1),2.5),("BOTTOMPADDING",(0,0),(-1,-1),2.5)]))
story.append(KeepTogether([Paragraph("V.1 — Reconciliation",H3),st,Paragraph("All 70 tests reconciled; 0 FAIL. BLOCKED means the embedded model package was not published; AWAITING means no real microphone or physical device.",Small)]))

# W
story.append(PageBreak())
section("W","End-to-end results")
w=[["Scenario","Result"],["1 · Native failure","PASS — diagnosis + alternatives + no loop"],
 ["2 · Embedded without install","BLOCKED — package not published"],
 ["3 · Cached model","BLOCKED"],
 ["4 · Central server","PARTIAL — auth+WS+task flow; transcript test text"],
 ["5 · Custom name","PASS — identity/matcher; no reinstall"],
 ["6 · Continuous conversation","PASS — injected transcript"],
 ["7 · Media PC unavailable","PASS — accurate failure, bounded"],
 ["8 · Unauthorized connection","PASS — 401/403"],
 ["9 · PLEXLA","PASS — bar; playback suite"],
 ["10 · Tesla","AWAITING — no hardware"]]
st2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in w],colWidths=[48*mm,W-48*mm])
st2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(st2)

# X
section("X","ADS verification")
story.append(P("The engine selector, consent and status were rendered at 1180×919 and 390×844 without horizontal overflow. Existing profiles remain covered by the 59-check Gate A "
 "suite. Physical Tesla layout is not verified.",Small))
shot("ga05r2-engine-mobile-390x844.png","Figure 6 — Engine settings at mobile portrait 390×844.")
shot("ga05r1-wake-standby-1180x919.png","Figure 7 — Configured wake phrase standby (synthetic recognizer), preserved personalization.")

# Y
section("Y","Modified files")
y=[["File","Change"],["website/src/sini-handsfree.js","Engine manager v3: selection, native failure handling, central client, embedded adapter, consent"],
 ["website/src/main.js","Engine UI, consent, active engine, token callback, v57"],["website/index.html","Engine v3, main v57"],
 ["website/apps/plexla.html","Engine v3, token callback, v33"],
 ["speech-server/*","New v1.0.0 package: server, health, config, README, rollback, install template"],
 ["tests/ga05r2-hybrid-test.mjs","New: 16 checks"],["tests/speech-server-test.mjs","New: 12 checks"],["Deleted","None"]]
yt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in y],colWidths=[58*mm,W-58*mm])
yt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(yt)

# Z
section("Z","Git and deployment")
z=[["Item","Value"],["Baseline","e58be7c"],["Recovery tag","gate-a0.5r2-baseline"],["Implementation","c9d849e"],
 ["Release tag","gate-a0.5-r2"],["Deployed","main.js v57 · PLEXLA v33 · engine v3"],
 ["Live check","v57 served; engine v3 contains central client; endpoint unchanged"],["Speech server","v1.0.0 in repository; not installed"]]
zt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in z],colWidths=[40*mm,W-40*mm])
zt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(zt)

# AA
section("AA","Central server installation status")
story.append(P("NOT INSTALLED. The package was developed and tested locally (12/12 checks) with `DEV_AUTH=1` and the mock recognizer. It has not been copied to, configured on, "
 "started on, or routed through Caddy on the Media PC. Vosk and its model are not installed. No production endpoint exists yet.",Body))

# AB
story.append(PageBreak())
section("AB","Proposed Media PC deployment instructions")
story.append(P("MEDIA PC — PowerShell (Administrator), only after owner approval",H3))
for x in ["Copy speech-server to C:\\SEVT\\speech-server; run npm install --omit=dev and npm install vosk.",
 "Download vosk-model-small-en-us-0.15 (Apache-2.0) and extract to models\\vosk-model-small-en-us-0.15.",
 "Generate a 32-byte hex TICKET_SECRET locally; keep it out of files and the repository.",
 "Set PORT=8781, HOST=127.0.0.1, ALLOWED_ORIGINS=https://alzaabixiv.github.io, SUPABASE_ANON (public), VOSK_MODEL.",
 "Register the service (NSSM or scheduled task) and start it.",
 "Verify: Invoke-RestMethod http://127.0.0.1:8781/health → ok=true, recognizer=vosk.",
 "Add the Caddy /speech route (proposal in README), validate config, reload Caddy; do not touch PLEXLA routes.",
 "From the MAIN PC browser, set the server URL, tick consent, enable Central, and run the wake test."]:
    story.append(B(x))
story.append(P("MAIN PC — Browser: choose Central, enter https://<host>/speech, consent, enable. MAIN PC — Coding AI: update versions and evidence only after the owner confirms.",Body))

# AC
section("AC","Rollback")
story.append(P("Stop/remove the SEVTSpeech service, remove the Caddy speech route and reload Caddy, delete speech-server and the model folder, then set the browser engine to Native or "
 "Automatic and untick consent. No Supabase, Plex, Connector, media or database rollback is required. Full commands are in speech-server/ROLLBACK.md.",Body))

# AD
story.append(PageBreak())
section("AD","Owner acceptance checklist")
story.append(P("MAIN PC — Browser",H3))
for x in ["Open Settings → AI. Confirm the engine selector and status. If Native still fails, switch to Embedded or Central instead of retrying.",
 "If using Central: deploy the Media PC package from Section AB, then enter its URL and tick consent on this device.",
 "Run the wake test with a real microphone for the configured phrase; report the exact status if it fails.",
 "Confirm the assistant name/wake previews still match your personalization."]:
    story.append(B(x))
story.append(P("MEDIA PC — PowerShell",H3))
for x in ["Deploy only after approval; verify /health and that Plex/PLEXLA are unaffected."]:
    story.append(B(x))
story.append(P("TESLA — parked",H3))
for x in ["Check whether the browser exposes microphone access at all, then try Embedded or Central; report actual results."]:
    story.append(B(x))

# AE
section("AE","Known limitations")
for x in ["<b>Embedded recognition is BLOCKED</b>: Vosk wasm/model assets are not published in this deployment.",
 "<b>Central recognition is not installed in production</b>; local tests used a development recognizer and test text frames.",
 "<b>No acoustic recognition</b>: no microphone, recorded sample or model inference.",
 "<b>Vosk server path unverified</b>; the package supports it but no model was loaded here.",
 "<b>WSS through Caddy is proposed, not applied.</b>",
 "<b>Mobile and Tesla capability unverified.</b>",
 "<b>No resource measurements.</b>"]:
    story.append(B(x))

# AF
section("AF","Final gate status")
box=Table([[Paragraph("<b>HYBRID ARCHITECTURE DEPLOYED — CENTRAL SERVER PREPARED — AWAITING OWNER DEPLOYMENT AND ACOUSTIC VERIFICATION</b><br/><br/>"
 "Stage 02C.2 is live at main.js v57 / PLEXLA v33 / engine v3. The native retry loop is gone and three engines share one assistant. The central server "
 "package passes 12 local checks but is not installed; embedded Vosk is blocked on unpublished assets; real speech, mobile and Tesla remain owner verification. "
 "The 70-test matrix reconciles to 50 PASS, 9 PARTIAL, 8 BLOCKED, 3 AWAITING and 0 FAIL. No backend, credential, Plex or Caddy configuration changed.",
 S("z",fontSize=9,leading=13.3))]],colWidths=[W])
box.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#EEF6F1")),("BOX",(0,0),(-1,-1),1,colors.HexColor("#9CC9AE")),
 ("LEFTPADDING",(0,0),(-1,-1),10),("RIGHTPADDING",(0,0),(-1,-1),10),("TOPPADDING",(0,0),(-1,-1),10),("BOTTOMPADDING",(0,0),(-1,-1),10)]))
story.append(box); story.append(Spacer(1,4))
story.append(P("Stage 02C.2 ends here. Media PC installation, embedded asset publication and Stage 03 require explicit owner approval.",Body))

doc.build(story,canvasmaker=NC)
print("WROTE",OUT,os.path.getsize(OUT))
