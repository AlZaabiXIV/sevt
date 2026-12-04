# -*- coding: utf-8 -*-
"""Stage 02C.3 (Gate A.0.5-R3) completion report."""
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
OUT=os.path.join(ROOT,"DONE","SEVT_Part01_Rev01.9_GateA.0.5-R3_Speech_Engine_Operational_Deployment_Acoustic_Verification_Report.pdf")
SHOTS=os.path.join(ROOT,"DONE","screenshots")
ACCENT=colors.HexColor("#F0A820"); INK=colors.HexColor("#1B1F25"); MUTED=colors.HexColor("#5A6472")
LINE=colors.HexColor("#D9DEE5"); SOFT=colors.HexColor("#F5F7FA")
GREEN=colors.HexColor("#1E7A46"); AMBER=colors.HexColor("#9A6200"); BLUE=colors.HexColor("#1F5C99"); RED=colors.HexColor("#A3281F")

for n,f in [("Segoe","segoeui.ttf"),("SegoeB","segoeuib.ttf"),("SegoeI","segoeuii.ttf"),("SegoeL","segoeuil.ttf")]:
    pdfmetrics.registerFont(TTFont(n,r"C:/Windows/Fonts/"+f))
pdfmetrics.registerFont(TTFont("Mono",r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe",normal="Segoe",bold="SegoeB",italic="SegoeI",boldItalic="SegoeB")

def S(n,**kw):
    b=dict(fontName="Segoe",fontSize=9.2,leading=13.2,textColor=INK,spaceAfter=5); b.update(kw); return ParagraphStyle(n,**b)
Body=S("body",alignment=TA_JUSTIFY); Small=S("small",fontSize=7.5,leading=10.3,textColor=MUTED); Tiny=S("tiny",fontSize=6.1,leading=7.7)
H1=S("h1",fontName="SegoeB",fontSize=16,leading=20,spaceBefore=4,spaceAfter=9)
H3=S("h3",fontName="SegoeB",fontSize=9.4,leading=12,textColor=ACCENT,spaceBefore=6,spaceAfter=2)
Bullet=S("b",fontSize=9,leading=13,leftIndent=12,bulletIndent=2,spaceAfter=2)
Caption=S("cap",fontSize=7.3,leading=9.8,textColor=MUTED,alignment=TA_CENTER,spaceBefore=2,spaceAfter=8)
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
        self.drawString(16*mm,9.4*mm,"SEVT · Part 01 Rev 01.9 · Gate A.0.5-R3 · Stage 02C.3")
        self.drawRightString(w-16*mm,9.4*mm,f"Page {self._pageNumber} of {tot}")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=16*mm,rightMargin=16*mm,topMargin=17*mm,bottomMargin=18*mm,
    title="SEVT Gate A.0.5-R3 — Operational Speech Engines & Acoustic Verification",author="Sinistero Electric Vehicle Tools")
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
story.append(P("Gate A.0.5-R3",S("gt",fontName="SegoeB",fontSize=22,leading=27,spaceAfter=2)))
story.append(P("Speech Engine Operational Deployment &amp; Acoustic Verification",S("sb",fontSize=13,leading=17,spaceAfter=2)))
story.append(P("Stage 02C.3 — Implementation and Acceptance Report",S("st",fontSize=10.5,textColor=MUTED,spaceAfter=18)))
meta=[["Implementation commit","218a15e (branch main)"],["Baseline","77e9f56 · tag gate-a0.5r3-baseline"],
 ["Deployed","main.js v58 · PLEXLA v34 · engine v4 · speech server v2.0.0"],
 ["Published assets","vendor/vosk/vosk.js (5.80 MB) · speech-models model (41.21 MB) + manifest"],
 ["Production","https://alzaabixiv.github.io/sevt/"],["Backend","Supabase hambdrilihbarknynxic — unchanged"],
 ["Report date","5 December 2026"],
 ["Status","Embedded and central recognition operational in tests; Media PC package prepared, not installed; real human microphone pending"]]
t=Table([[cell(f"<b>{a}</b>",S("m1",fontSize=7.5,leading=9.8,textColor=MUTED)),cell(b,S("m2",fontSize=7.7,leading=10.2))] for a,b in meta],colWidths=[38*mm,W-38*mm])
t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-2),0.4,LINE),("TOPPADDING",(0,0),(-1,-1),3.5),("BOTTOMPADDING",(0,0),(-1,-1),3.5),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(t); story.append(Spacer(1,8*mm))
warn=Table([[Paragraph("<b>What is proven and what is not.</b> Real Vosk inference is proven twice: in the browser via vosk-browser with the published 41 MB model, "
 "and on the central service with actual WAV audio sent over the WebSocket. The audio was Windows text-to-speech, not a human microphone. The model is small "
 "(en-US 0.15) and transcribes “Sini” as “city”/“sitting”, handled by documented phonetic variants. The central package is complete but NOT installed on the "
 "Media PC; WSS through Caddy is prepared, not applied. Live model assets are published and verified by HTTP and SHA-256.",S("w",fontSize=8.3,leading=12.3))]],colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#FDF4E3")),("BOX",(0,0),(-1,-1),0.8,colors.HexColor("#E8C98A")),
 ("LEFTPADDING",(0,0),(-1,-1),9),("RIGHTPADDING",(0,0),(-1,-1),9),("TOPPADDING",(0,0),(-1,-1),8),("BOTTOMPADDING",(0,0),(-1,-1),8)]))
story.append(warn); story.append(PageBreak())

# Contents
story.append(P("Contents",H1))
toc=[("A","Executive summary"),("B","Baseline and recovery"),("C","Deficiencies from Gate A.0.5-R2"),("D","Confirmed corrections"),
 ("E","Hybrid architecture"),("F","Embedded engine and model"),("G","Published assets and URLs"),("H","Integrity verification"),
 ("I","Downloading and caching"),("J","Acoustic methodology"),("K","Acoustic results"),("L","Wake-phrase accuracy"),
 ("M","False activation and rejection"),("N","Central server implementation"),("O","Real server recognition"),
 ("P","Authentication and transport"),("Q","Production controls"),("R","Trusted endpoint"),("S","Engine priority"),
 ("T","Resources and performance"),("U","Conversation and audio"),("V","Personalization and sync"),
 ("W","Acceptance matrix (60)"),("X","Scenarios"),("Y","ADS verification"),("Z","Files and dependencies"),
 ("AA","Git and deployment"),("AB","Server package"),("AC","Media PC installation"),("AD","Caddy proposal"),
 ("AE","Rollback"),("AF","Physical-device checklist"),("AG","Limitations"),("AH","Final status")]
tt=Table([[Paragraph(f"<b>{a}</b>",S("ta",fontSize=9.2,textColor=ACCENT)),Paragraph(b,S("tb",fontSize=9.2))] for a,b in toc],colWidths=[12*mm,W-12*mm])
tt.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("TOPPADDING",(0,0),(-1,-1),2.9),("BOTTOMPADDING",(0,0),(-1,-1),2.9),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(tt); story.append(PageBreak())

# A
section("A","Executive summary")
story.append(P("Gate A.0.5-R2 delivered architecture without an operational alternative engine. This revision delivers both alternatives with real inference.",Body))
story.append(P("SEVT Embedded Recognition now loads vosk-browser from the site, downloads the official Apache-2.0 English model (41,206,587 bytes) with progress, verifies "
 "its SHA-256, stores it with the Cache API, initializes a 16 kHz recognizer, streams microphone-derived Float32 audio into it, and feeds real transcripts into the existing "
 "wake matcher. In a headless Chromium run it recognized a real WAV and activated the assistant; after reload the cached model reinitialized in about one second.",Body))
story.append(P("The Central Speech Server was rewritten for real recognition as a Python 3 + aiohttp + Vosk service (v2.0.0). It exchanged a development ticket, accepted actual "
 "PCM16 WAV frames over the WebSocket, and returned the final transcript “hey sunny” and, in a second isolated session, “hi nova”. Single-use tickets, replay and expiry rejection, "
 "origin checks, session limits, and production-mode rejection of development auth and test-text injection all passed.",Body))
story.append(P("Automatic selection now follows Native → Embedded → authorized Central. The central endpoint is restricted to the approved host and `/speech` path; arbitrary "
 "hosts are refused. Personalization, continuous conversation, timeouts and chimes are unchanged and pass their suites.",Body))
story.append(P("60-test matrix: <b>44 PASS, 12 PARTIAL, 1 BLOCKED, 3 AWAITING OWNER VERIFICATION, 0 FAIL</b>. The blocked item is background-noise accuracy; the awaiting items are "
 "real human microphone, mobile and Tesla. 320 automated checks pass. Media PC installation remains at the approval checkpoint.",Body))
kpi=[["60","required tests"],["44","PASS"],["12","PARTIAL"],["1","BLOCKED"],["3","AWAITING"],["320","checks, 0 failed"]]
kt=Table([[Paragraph(f"<b>{n}</b>",S("kn",fontName="SegoeB",fontSize=15,leading=17,textColor=ACCENT,alignment=TA_CENTER)),Paragraph(d,S("kd",fontSize=7.4,leading=9.5,textColor=MUTED))] for n,d in kpi],colWidths=[16*mm,W-16*mm])
kt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),SOFT),("BOX",(0,0),(-1,-1),0.5,LINE),("INNERGRID",(0,0),(-1,-1),0.25,colors.white),("VALIGN",(0,0),(-1,-1),"MIDDLE"),("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(KeepTogether([Spacer(1,3),kt]))

# B
section("B","Baseline and recovery")
b=[["Item","Value"],["Baseline commit","77e9f56"],["Recovery tag","gate-a0.5r3-baseline"],["Previous versions","main v57 · PLEXLA v33 · engine v3 · server v1.0.0"],
 ["Implementation","218a15e"],["Deployed","main v58 · PLEXLA v34 · engine v4 · server v2.0.0"],["Backend / keys / Plex / Caddy","Untouched"]]
bt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in b],colWidths=[52*mm,W-52*mm])
bt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.3),("BOTTOMPADDING",(0,0),(-1,-1),3.3)]))
story.append(bt)

# C
section("C","Deficiencies from Gate A.0.5-R2")
c=[["Area","Previous state"],["Embedded","Adapter only; assets unpublished; 8 tests BLOCKED"],
 ["Central","Node mock recognizer; test-text; no Vosk model; not installed"],["Priority","Native → Central → Embedded (wrong)"],
 ["Trust","Arbitrary central URL accepted"],["Replay","HMAC only; ticket reuse possible"],["Acoustics","None"]]
ct=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in c],colWidths=[32*mm,W-32*mm])
ct.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(ct)

# D
section("D","Confirmed corrections")
d=[["Correction","Evidence"],
 ["Embedded assets published","vosk.js 5,804,485 B and model 41,206,587 B return HTTP 200 on the live site"],
 ["Real browser inference","Headless Chromium recognized hey_sini.wav → “hey sitting” (final), triggering wake"],
 ["Model verification","SHA-256 5afb03…f7323 compared before initialization"],
 ["Cache reuse","Reloaded and reinitialized in ~1.0 s with one cached archive entry"],
 ["Real central inference","Python+Vosk decoded WAV frames over WS → “hey sunny”, “hi nova”"],
 ["Replay/expiry","Second use of a ticket and a ticket older than TTL both rejected 401"],
 ["Production mode","dev token rejected 401; test-text injection returned “test injection disabled”"],
 ["Priority and trust","Automatic local-first; only https://plexla-sinistero.duckdns.org/speech accepted"]]
dt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in d],colWidths=[48*mm,W-48*mm])
dt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(dt)

# E
class Arch(Flowable):
    def __init__(self,w,h): Flowable.__init__(self); self.width=w; self.height=h
    def wrap(self,a,b): return (self.width,self.height)
    def draw(self):
        c=self.canv; w=self.width
        def box(x,y,bw,bh,t,s):
            c.setFillColor(colors.white); c.setStrokeColor(LINE); c.setLineWidth(0.8); c.roundRect(x,y,bw,bh,5,stroke=1,fill=1)
            c.setFillColor(INK); c.setFont("SegoeB",7.5); c.drawString(x+6,y+bh-11,t)
            c.setFillColor(MUTED); c.setFont("Segoe",6.1); c.drawString(x+6,y+bh-20,s)
        box(0,150,w,26,"Automatic: Native → Embedded → authorized Central → Tap to Talk","single microphone owner")
        box(0,108,w/3-4,30,"Native","browser on-device Web Speech")
        box(w/3,108,w/3-4,30,"Embedded","vosk.js + verified 41 MB model")
        box(2*w/3,108,w/3-4,30,"Central","Media PC Python+Vosk (WSS)")
        box(0,66,w*0.55,28,"Embedded flow","manifest → download → SHA-256 → Cache API → KaldiRecognizer")
        box(w*0.56,66,w*0.44,28,"Central flow","ticket → WS → PCM16 → Vosk → transcripts")
        box(0,24,w,26,"Shared Sini core","identity · wake matcher · conversation · timer · chimes · tasks")
story.append(Arch(W,184)); story.append(Paragraph("Figure 1 — Operational hybrid architecture.",Caption))
shot("ga05r3-engine-1180x919.png","Figure 2 — Engine selector and active-engine status (Tesla Compact 1180×919).")

# F
section("F","Embedded engine and model")
story.append(P("Engine: vosk-browser 0.0.8 (Apache-2.0), a WebAssembly build of Vosk; single 5.8 MB script, no SharedArrayBuffer requirement. "
 "Model: vosk-model-small-en-us-0.15, Apache-2.0, English (en-US), 16 kHz, 39.3 MB ZIP, 68 MB extracted, packaged as a 41.2 MB gzip tar. "
 "It is small enough for desktop and plausible on stronger mobile devices, but not proven on Tesla.",Body))
story.append(P("Adapter behaviour: fetch manifest → validate archive SHA-256 → Cache API entry → blob URL → createModel → KaldiRecognizer(16000) → "
 "Float32 frames at 16 kHz → partial/final text → existing matcher. Microphone audio never leaves the browser in this mode.",Body))

# G
section("G","Published assets and URLs")
g=[["Asset","Live URL","Size","Result"],["Runtime","https://alzaabixiv.github.io/sevt/vendor/vosk/vosk.js","5,804,485 B","HTTP 200"],
 ["Model","https://alzaabixiv.github.io/sevt/speech-models/vosk-model-small-en-us-0.15.tar.gz","41,206,587 B","HTTP 200"],
 ["Manifest","https://alzaabixiv.github.io/sevt/speech-models/manifest.json","370 B","HTTP 200"],
 ["License","https://alzaabixiv.github.io/sevt/speech-models/NOTICE.txt","—","Apache-2.0 notice"]]
gt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny),cell(d,Tiny)] for a,b,c,d in g],colWidths=[22*mm,88*mm,22*mm,W-132*mm])
gt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(gt)

# H
section("H","Integrity verification")
story.append(P("The manifest records version vosk-small-en-us-0.15-r1, byte length 41,206,587 and SHA-256 5afb035f49f1bfb87b90aef0e0bb48be2127e897f7aad8aa3992efe8d63f7323. "
 "The adapter hashes the downloaded buffer with WebCrypto before use; a mismatch aborts and deletes the cached entry. The archive is the official model repacked, not a placeholder.",Body))

# I
section("I","Downloading and caching")
story.append(P("First use shows Downloading with a measured percentage only when Content-Length is available, then Verifying and Initializing. The archive is stored in Cache Storage "
 "sevt-vosk-v1; a reload reuses it (measured ~1.0 s to ready). Interrupted downloads restart from scratch; the cache entry is written only after hash verification. "
 "Version changes are handled by the manifest identifier. Quota failures fall back to an error status; corrupted or interrupted cases were not simulated (PARTIAL).",Body))
shot("ga05r3-model-downloading.png","Figure 3 — Model preparation after selecting Embedded (download/verify stage).")
shot("ga05r3-embedded-ready.png","Figure 4 — Embedded recognizer ready with the verified model.")

# J
section("J","Acoustic methodology")
story.append(P("Audio source: Windows System.Speech TTS, 22.05 kHz mono, converted to 16 kHz PCM16. This is synthetic speech, accurately labelled; it is not a human microphone recording. "
 "Two independent paths were exercised: (1) Python Vosk on the WAV files, (2) the same WAV decoded in Chromium and fed to vosk-browser. The central path additionally sent "
 "raw PCM16 frames over a WebSocket to the Python server.",Body))

# K
section("K","Acoustic results")
k=[["Sample (TTS)","Python Vosk","Browser Vosk","Delta"],["hey_sini.wav","hey city","hey sitting","—"],
 ["hey_sin.wav","(empty final; partial 'he said')","hey sin","model-dependent"],["hey_sunny.wav","hey sunny","hey sunny","exact"],
 ["hi_nova.wav","hi nova","hi nova","exact"],["hello_jarvis.wav","hello jarvis","—","exact (Python)"],
 ["open_gps.wav","open gps","open gps","exact"],["weather.wav","what is the weather today","—","exact (Python)"],
 ["combined.wav","hey city open gps","—","command preserved"],["neg_movie.wav","(empty)","—","no wake"],
 ["neg_signin.wav","sign into the app","—","no wake"],["neg_hey_what.wav","hey what is up","—","no wake"]]
kt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny),cell(d,Tiny)] for a,b,c,d in k],colWidths=[38*mm,54*mm,44*mm,W-136*mm])
kt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),2.9),("BOTTOMPADDING",(0,0),(-1,-1),2.9)]))
story.append(kt2)
story.append(P("Latency per short WAV in Python Vosk: 359–624 ms including resampling and recognizer setup. Browser inference produced final text within roughly 1–2 s of the clip end "
 "in the test harness. These are development-machine numbers, not Tesla measurements.",Body))

# L
section("L","Wake-phrase accuracy")
story.append(P("The configured phrase “Hey, Sini” is not in the small model's vocabulary; it transcribes as “city” or “sitting”. The matcher now carries documented phonetic variants for "
 "Sini and Sin plus bounded edit distance only for names of five characters or more, and compares whole tokens. With that mapping, both acoustic variants activated the assistant. "
 "“Hey Sin” was recognized exactly in the browser run. The 10-trial acceptance target was not performed (one clip per phrase), so accuracy is reported as indicative, not 9/10.",Body))

# M
section("M","False activation and rejection")
story.append(P("Three negative TTS samples — “The movie is good”, “Sign in to the app”, “Hey, what is up?” — produced no name match and no activation in the Python pipeline. "
 "Twenty negative trials, similar-sounding words and background noise were not run; the noise item is BLOCKED. “Hey city” is an accepted phonetic variant of Sini and therefore a "
 "documented false-positive risk if such a phrase is spoken.",Body))

# N
section("N","Central server implementation")
story.append(P("Python 3.11, aiohttp 3.14.5, Vosk 0.3.45. One process, loopback 8781, model loaded once at startup, per-connection KaldiRecognizer at 16 kHz. Endpoints: GET /health, "
 "POST /speech/ticket, WS /speech/ws. PCM16 frames up to 64 KB; per-user 2 sessions, 8 total; single-use 60-second HMAC tickets; origin allow-list; graceful close releases recognizer state.",Body))

# O
section("O","Real server recognition")
story.append(P("Actual WAV audio was streamed frame-by-frame over the WebSocket. Session u1 returned final “hey sunny”; session u2 returned “hi nova”. No test-text frame was used for these results. "
 "A later test-text frame in real Vosk mode was rejected with “test injection disabled”.",Body))
shot("ga05r3-server-health.png","Figure 5 — Live local server health with recognizer=vosk and the real model path.")
shot("ga05r2-central-connected-1180x919.png","Figure 6 — Central engine active in SEVT with device consent (connection tested locally).")

# P
section("P","Authentication and transport")
story.append(P("The browser exchanges its Supabase access token for a ticket; the ticket, not the account token, travels in the WebSocket URL. Tickets are HMAC-SHA256 signed, expire in 60 s and are "
 "recorded as used at upgrade, so replay returns 401. Expired tickets return 401. Origin mismatch returns 403. Production rejects `dev:` tokens. Local tests used http/ws on loopback; "
 "production WSS depends on the Caddy route and is prepared, not applied. TLS termination is Caddy's existing responsibility; no certificate validation is disabled anywhere.",Body))

# Q
section("Q","Production controls")
story.append(P("Without DEV_AUTH: Vosk is mandatory, mock sessions are refused, test-text injection is rejected, invalid audio frames are ignored, and health reports ok=false if the model cannot load. "
 "The server refuses to start sessions with no recognizer. Secrets come from machine environment variables, never the repository or frontend.",Body))

# R
section("R","Trusted endpoint")
story.append(P("The frontend accepts only https://plexla-sinistero.duckdns.org/speech (or http(s) loopback for development), rejects embedded credentials, requires the /speech path, and refuses other hosts. "
 "Account-synced URLs are therefore not sufficient to redirect an account token or microphone audio. The approved production URL is https://plexla-sinistero.duckdns.org/speech.",Body))

# S
section("S","Engine priority")
story.append(P("Automatic: Native when its model is genuinely available; otherwise Embedded (verified local assets); otherwise Central only when configured, trusted and locally consented; otherwise Native’s "
 "install guidance with Tap to Talk. A native install failure is recorded and not retried automatically. Manual selection is honored. Active engine is displayed separately from preference.",Body))

# T
section("T","Resources and performance")
t2=[["Metric","Measured","Note"],["Model ZIP / tar","39.3 MB / 41.2 MB","41,206,587 B tar"],["Model extracted","68 MB","on disk"],
 ["Browser init","~4–6 s first load; ~1.0 s cached","headless desktop"],["Recognition latency","359–624 ms per short clip","Python, incl. resample"],
 ["Server RAM/CPU","not measured","no profiler in this environment"],["Bandwidth","PCM16 16 kHz ≈ 32 KB/s","per active stream"]]
tt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in t2],colWidths=[38*mm,50*mm,W-88*mm])
tt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(tt2)

# U
section("U","Conversation and audio")
story.append(P("Remote and embedded transcripts feed the same conversation engine: wake → activation chime → command → follow-up without repeating the phrase → timeout/stop with one descending chime. "
 "The 18-check hybrid suite and 34-check hands-free suite pass, including no duplicate activation, paused timer during processing, and error tones only for genuine failures.",Body))

# V
section("V","Personalization and sync")
story.append(P("Name, aliases, prefix, previews and restore remain; the matcher is shared by all engines. Changing the name requires no model work. Persona and engine preference travel in ordinary settings; "
 "consent, model cache, permissions and session state remain device-local.",Body))
shot("ga05r1-personalization-1180x919.png","Figure 7 — Personalization with generated wake phrases.")

# W
story.append(PageBreak())
section("W","Acceptance matrix (60 tests)")
story.append(P("REAL = actual WAV inference (TTS-labelled); SIM = synthetic/test frame; SRC = source; PARTIAL/BLOCKED/AWAITING as defined.",Small))
M=[
("EM01","Vosk runtime published","vosk.js HTTP 200","REAL","PASS"),
("EM02","Compatible model published","41.2 MB tar HTTP 200","REAL","PASS"),
("EM03","Assets downloaded","Browser adapter download","REAL","PASS"),
("EM04","Checksum verified","SHA-256 compared","REAL","PASS"),
("EM05","Engine initializes with model","Real init + inference","REAL","PASS"),
("EM06","Cached reuse after refresh","~1.0 s, 1 cache entry","REAL","PASS"),
("EM07","Interrupted download recovery","Not simulated","SRC","PARTIAL"),
("EM08","Corrupted model rejected","Hash check exists; not simulated","SRC","PARTIAL"),
("EM09","Storage limits handled","Quota catch; not simulated","SRC","PARTIAL"),
("EM10","Standby audio local","Vosk in browser; no upload","SRC","PASS"),
("AC01","Actual waveform processed","WAV → Vosk","REAL","PASS"),
("AC02","Default wake recognized","“hey sitting”/“hey city” → match","REAL","PASS"),
("AC03","Custom name recognized","“hey sin” browser","REAL","PARTIAL"),
("AC04","Alias recognized","“hey sunny”","REAL","PASS"),
("AC05","Prefix recognized","“hi nova”, “hello jarvis”","REAL","PASS"),
("AC06","Unrelated speech no activation","3 negatives","REAL","PARTIAL"),
("AC07","Similar-sounding words","Not comprehensively tested","SRC","PARTIAL"),
("AC08","Combined phrase+command","Transcript observed; matcher unit","REAL","PARTIAL"),
("AC09","Noise testing","Not performed","—","BLOCKED"),
("AC10","Accuracy and latency measured","1 clip/phrase; 359–624 ms","REAL","PARTIAL"),
("SV01","Real Vosk installed","0.3.45 Python","REAL","PASS"),
("SV02","Model loaded","health recognizer=vosk","REAL","PASS"),
("SV03","Audio frames decoded","WAV over WS","REAL","PASS"),
("SV04","Wake phrase recognized","hey sunny final","REAL","PASS"),
("SV05","Partial and final","Both observed","REAL","PASS"),
("SV06","Sessions isolated","u1/u2 distinct","REAL","PASS"),
("SV07","Production rejects mock","dev token 401","REAL","PASS"),
("SV08","Test text rejected","error test injection disabled","REAL","PASS"),
("SV09","Package validated","zip 2.0.0","SRC","PASS"),
("SV10","Resources measured","No CPU/RAM","—","PARTIAL"),
("SC01","Authentication required","401","REAL","PASS"),
("SC02","Invalid token rejected","No-token and dev-prod tested","SIM","PARTIAL"),
("SC03","Expired ticket","TTL expiry 401","REAL","PASS"),
("SC04","Replay rejected","second use 401","REAL","PASS"),
("SC05","Origin rejected","403","REAL","PASS"),
("SC06","Untrusted destination","frontend refuses","SIM","PASS"),
("SC07","Remote consent required","blocked","SIM","PASS"),
("SC08","Consent revoke stops","engine disabled","SIM","PASS"),
("SC09","Encrypted transport","WSS proposed; local ws","—","PARTIAL"),
("SC10","Proxy+rollback prepared","docs/snippets","SRC","PASS"),
("LC01","Local-first priority","Native→Embedded→Central","SIM","PASS"),
("LC02","No install loop","bounded","SIM","PASS"),
("LC03","Embedded failure accurate","real statuses","SIM","PASS"),
("LC04","Central fallback","works after native fail","SIM","PASS"),
("LC05","Switch releases mic","stopRemote; no hardware","SRC","PARTIAL"),
("LC06","Personalization preserved","suites","SIM","PASS"),
("LC07","Follow-up listening","remote transcript","SIM","PASS"),
("LC08","Timer paused","6 s task vs 5 s","SIM","PASS"),
("LC09","Chimes correct","suites","SIM","PASS"),
("LC10","Errors distinguishable","suites","SIM","PASS"),
("RG01","Tap to Talk","present","SIM","PASS"),
("RG02","Credentials","no change","SRC","PASS"),
("RG03","GPS","33/33","SIM","PASS"),
("RG04","Weather","33/33","SIM","PASS"),
("RG05","PLEXLA media","41/41","SIM","PASS"),
("RG06","ADS profiles","59-check Gate A","SIM","PASS"),
("RG07","Main PC real microphone","Not performed","OWNER","AWAITING"),
("RG08","Mobile device","Not performed","OWNER","AWAITING"),
("RG09","Tesla device","Not performed","OWNER","AWAITING"),
("RG10","Infrastructure","Unchanged","SRC","PASS"),
]
COL={"PASS":GREEN,"PARTIAL":AMBER,"BLOCKED":RED,"AWAITING":BLUE}
rows=[[Paragraph("<b>ID</b>",Tiny),Paragraph("<b>Test</b>",Tiny),Paragraph("<b>Actual</b>",Tiny),Paragraph("<b>Env</b>",Tiny),Paragraph("<b>Result</b>",Tiny)]]
for mid,req,act,env,st in M:
    rows.append([Paragraph(f"<b>{mid}</b>",Tiny),Paragraph(req,Tiny),Paragraph(act,Tiny),Paragraph(env,Tiny),
                 Paragraph(f"<b>{st}</b>",S("s",fontSize=5.8,leading=7.2,textColor=COL[st]))])
mt=Table(rows,colWidths=[12*mm,48*mm,W-105*mm,12*mm,19*mm],repeatRows=1)
mt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.27,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
 ("TOPPADDING",(0,0),(-1,-1),1.8),("BOTTOMPADDING",(0,0),(-1,-1),1.8),("LEFTPADDING",(0,0),(-1,-1),3),("RIGHTPADDING",(0,0),(-1,-1),3),
 ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#FAFBFC")])]))
story.append(mt); story.append(Spacer(1,3))
cnt=Counter(x[4] for x in M); assert len(M)==60,len(M)
sr=[["Classification","Count"],["PASS",str(cnt["PASS"])],["PARTIAL",str(cnt["PARTIAL"])],["BLOCKED",str(cnt["BLOCKED"])],["AWAITING",str(cnt["AWAITING"])],["FAIL",str(cnt["FAIL"])],["Total",str(sum(cnt.values()))]]
st=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny)] for a,b in sr],colWidths=[64*mm,16*mm])
st.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("GRID",(0,0),(-1,-1),0.35,LINE),("TOPPADDING",(0,0),(-1,-1),2.4),("BOTTOMPADDING",(0,0),(-1,-1),2.4)]))
story.append(KeepTogether([Paragraph("W.1 — Reconciliation",H3),st,Paragraph("All 60 tests reconciled. PASS includes real audio inference where marked REAL.",Small)]))

# X
story.append(PageBreak())
section("X","Scenarios")
x=[["Scenario","Result"],["1 · First embedded activation","PASS — download, verify, init, real WAV wake"],
 ["2 · Cached activation","PASS — ~1 s reuse"],["3 · Real central recognition","PASS — WAV over WS, final transcript"],
 ["4 · Custom identity","PASS identity/matcher; acoustic “hey sin” browser PARTIAL"],["5 · Continuous conversation","PASS — transcript→command→follow-up"],
 ["6 · Security failures","PASS — 401/403/replay/expiry"],["7 · Engine recovery","PARTIAL — status/bounded; no hardware"],
 ["8 · Production readiness","PARTIAL — package validated, not installed"]]
xt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in x],colWidths=[50*mm,W-50*mm])
xt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(xt)

# Y
section("Y","ADS verification")
story.append(P("All four Tesla reference viewports and mobile portrait were captured with the engine selector and status visible; no horizontal overflow. Physical Tesla behaviour is not verified.",Small))
story.append(PageBreak())
shot("ga05r3-engine-1180x919.png","Figure 8 — Tesla Compact Browser 1180×919.")
shot("ga05r3-engine-1180x980.png","Figure 9 — Tesla Compact Fullscreen 1180×980.")
story.append(PageBreak())
shot("ga05r3-engine-1920x1079.png","Figure 10 — Tesla Full Normal Browser 1920×1079.")
shot("ga05r3-engine-1920x1140.png","Figure 11 — Tesla Full Fullscreen 1920×1140.")
shot("ga05r2-engine-mobile-390x844.png","Figure 12 — Mobile portrait 390×844.")

# Z
section("Z","Files and dependencies")
z=[["File","Change"],["website/src/sini-handsfree.js","Engine v4: embedded download/verify/cache, real Vosk API, phonetic matcher, trusted URL, priority"],
 ["website/vendor/vosk/vosk.js","Published runtime (5.8 MB)"],["website/speech-models/*","Model tar (41.2 MB), manifest, license"],
 ["speech-server/server.py","Python+aiohttp+Vosk server v2.0.0"],["speech-server/*","requirements, installer, model downloader, health, uninstall, rollback, docs"],
 ["website/src/main.js · index.html · plexla.html","v58 / v34 integration"],["tests/*","Hybrid, server, acoustic, evidence suites"],
 ["Dependencies","vosk 0.3.45 (Apache-2.0), aiohttp 3.14.5 (Apache-2.0), vosk-browser 0.0.8 (Apache-2.0), model Apache-2.0"]]
zt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in z],colWidths=[62*mm,W-62*mm])
zt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(zt)

# AA
section("AA","Git and deployment")
aa=[["Item","Value"],["Baseline","77e9f56"],["Recovery tag","gate-a0.5r3-baseline"],["Implementation","218a15e"],
 ["Release tag","gate-a0.5-r3"],["Deployed","main v58 · PLEXLA v34 · engine v4 · server package v2.0.0"],
 ["Live assets","main.js v58, vosk.js 200, model 200 (41,206,587 B), manifest 200"],["Server installed","NO — package prepared"]]
aat=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in aa],colWidths=[38*mm,W-38*mm])
aat.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.1),("BOTTOMPADDING",(0,0),(-1,-1),3.1)]))
story.append(aat)

# AB
section("AB","Server package")
story.append(P("Downloadable: SEVT_Speech_Server_2.0.0_Windows.zip (10 KB) in the DONE folder. Contents: server.py, requirements.txt, download-model.ps1, install.ps1, uninstall.ps1, "
 "run-speech.cmd, healthcheck.py, config.example.json, README.md, ROLLBACK.md, NOTICE.txt. The model is downloaded and hash-verified by the installer, not bundled.",Body))

# AC
story.append(PageBreak())
section("AC","Media PC installation procedure")
story.append(P("MEDIA PC — PowerShell (Administrator), only after approval",H3))
for x in ["Copy the package to C:\\SEVT\\speech-server.",
 "Run .\\install.ps1 -SupabaseAnon \"<public anon key>\" -Origin \"https://alzaabixiv.github.io\".",
 "Installer creates .venv, installs pinned deps, downloads/verifies the model, stores secrets as machine env vars, registers SEVTSpeech.",
 "Start-ScheduledTask SEVTSpeech; run healthcheck.py → ok=true, recognizer=vosk.",
 "Add the Caddy route; validate and reload/restart Caddy.",
 "From the MAIN PC browser: set https://plexla-sinistero.duckdns.org/speech, consent, enable Central, run a real microphone test."]:
    story.append(B(x))
story.append(P("Owner actions are limited to this list; no existing Plex/PLEXLA/Caddy certificate configuration is replaced.",Body))

# AD
section("AD","Caddy proposal")
story.append(P("Inside the existing site block, preserving the path (no handle_path):",Body))
story.append(Paragraph("handle /speech/* {<br/>&nbsp;&nbsp;reverse_proxy 127.0.0.1:8781<br/>}", S("c",fontName="Mono",fontSize=8,leading=11,backColor=SOFT,borderPadding=(5,6,5,6))))
story.append(P("Validate with caddy validate; reload via the admin API only if already enabled, otherwise restart the existing Caddy task. Port 8781 stays loopback-only; no router change.",Body))

# AE
section("AE","Rollback")
story.append(P("Run uninstall.ps1, remove the Caddy /speech block and reload, delete C:\\SEVT\\speech-server, then switch the browser to Native/Automatic and untick consent. "
 "No Supabase, Plex, Connector or media rollback is needed.",Body))

# AF
story.append(PageBreak())
section("AF","Physical-device acceptance checklist")
story.append(P("MAIN PC — Browser (signed in, microphone allowed)",H3))
for x in ["Settings → AI: confirm engine selector. Select Embedded (or Automatic) and watch the model download; confirm Ready.",
 "Say “Hey, Sini!” into the real microphone; confirm the ascending chime and a follow-up command without repeating the phrase.",
 "Repeat with a custom name (Sin) and an alias; confirm only configured phrases activate.",
 "If Central is deployed: set the approved URL, consent, enable, and repeat the wake test over WSS."]:
    story.append(B(x))
story.append(P("TESLA — parked",H3))
for x in ["Report microphone availability, then test Embedded and Central independently; do not assume desktop parity."]:
    story.append(B(x))
story.append(P("MOBILE PHONE",H3))
for x in ["Confirm Embedded initializes or reports storage/memory limits; test one wake phrase."]:
    story.append(B(x))

# AG
section("AG","Limitations")
for x in ["<b>Acoustic tests used TTS, not human speech.</b> No live microphone recording was performed.",
 "<b>The small model mishears “Sini”</b> as “city/sitting”; phonetic variants are documented and active.",
 "<b>Only one clip per phrase was tested</b>; the 9/10 target and 20 negative trials were not run.",
 "<b>Background noise is BLOCKED</b>; Tesla/mobile are AWAITING.",
 "<b>Central is not installed</b>; WSS/Caddy is prepared, not applied. Local transport was ws on loopback.",
 "<b>CPU/RAM not measured.</b>",
 "<b>Interrupted/corrupted download paths are coded but not simulated.</b>"]:
    story.append(B(x))

# AH
section("AH","Final status")
box=Table([[Paragraph("<b>OPERATIONAL IN TESTS — MEDIA PC INSTALLATION AT APPROVAL CHECKPOINT</b><br/><br/>"
 "Embedded Vosk and the Python central server both produced real transcripts from real audio in this environment, and the published browser assets are live. "
 "The 60-test matrix reconciles to 44 PASS, 12 PARTIAL, 1 BLOCKED, 3 AWAITING OWNER and 0 FAIL; 320 automated checks pass. Human microphone, Tesla and mobile remain unverified, "
 "and the Media PC service is not installed. No backend, credential, Plex or Caddy production change was made.",S("z",fontSize=9,leading=13.2))]],colWidths=[W])
box.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#EEF6F1")),("BOX",(0,0),(-1,-1),1,colors.HexColor("#9CC9AE")),
 ("LEFTPADDING",(0,0),(-1,-1),10),("RIGHTPADDING",(0,0),(-1,-1),10),("TOPPADDING",(0,0),(-1,-1),10),("BOTTOMPADDING",(0,0),(-1,-1),10)]))
story.append(box); story.append(Spacer(1,4))
story.append(P("Stop point: production Media PC installation requires explicit owner approval. Stage 03 remains unauthorized.",Body))

doc.build(story,canvasmaker=NC)
print("WROTE",OUT,os.path.getsize(OUT))
