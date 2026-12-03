# -*- coding: utf-8 -*-
"""Generate the Stage 02B (Gate A.0.4) completion report PDF."""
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
OUT=os.path.join(ROOT,"DONE","SEVT_Part01_Rev01.9_GateA.0.4_Global_SINI_Intelligent_Media_Control_Report.pdf")
SHOTS=os.path.join(ROOT,"DONE","screenshots")

ACCENT=colors.HexColor("#F0A820"); DARK=colors.HexColor("#12161C"); INK=colors.HexColor("#1B1F25")
MUTED=colors.HexColor("#5A6472"); LINE=colors.HexColor("#D9DEE5"); SOFT=colors.HexColor("#F5F7FA")
GREEN=colors.HexColor("#1E7A46"); AMBER=colors.HexColor("#9A6200"); BLUE=colors.HexColor("#1F5C99"); GRAY=colors.HexColor("#4A5563")

for name,file in [("Segoe","segoeui.ttf"),("SegoeB","segoeuib.ttf"),("SegoeI","segoeuii.ttf"),("SegoeL","segoeuil.ttf")]:
    pdfmetrics.registerFont(TTFont(name,r"C:/Windows/Fonts/"+file))
pdfmetrics.registerFont(TTFont("Mono",r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe",normal="Segoe",bold="SegoeB",italic="SegoeI",boldItalic="SegoeB")

def S(n,**kw):
    b=dict(fontName="Segoe",fontSize=9.2,leading=13.4,textColor=INK,spaceAfter=5); b.update(kw); return ParagraphStyle(n,**b)
Body=S("body",alignment=TA_JUSTIFY); Small=S("small",fontSize=7.6,leading=10.6,textColor=MUTED)
Tiny=S("tiny",fontSize=6.3,leading=8.0)
H1=S("h1",fontName="SegoeB",fontSize=16,leading=20,spaceBefore=4,spaceAfter=9)
H2=S("h2",fontName="SegoeB",fontSize=10.8,leading=14,spaceBefore=8,spaceAfter=3)
H3=S("h3",fontName="SegoeB",fontSize=9.4,leading=12,textColor=ACCENT,spaceBefore=6,spaceAfter=2)
Bullet=S("bullet",fontSize=9,leading=13,leftIndent=12,bulletIndent=2,spaceAfter=2)
Caption=S("cap",fontSize=7.4,leading=10,textColor=MUTED,alignment=TA_CENTER,spaceBefore=2,spaceAfter=8)
def P(t,s=Body): return Paragraph(t,s)
def B(t): return Paragraph(t,Bullet,bulletText="•")
def cell(t,s=Tiny): return Paragraph(t,s)

class HLine(Flowable):
    def __init__(self,w,c=LINE,t=0.6,sp=4): Flowable.__init__(self); self.w=w; self.c=c; self.t=t; self.sp=sp
    def wrap(self,a,b): return (self.w,self.t+self.sp)
    def draw(self):
        self.canv.setStrokeColor(self.c); self.canv.setLineWidth(self.t); self.canv.line(0,self.sp,self.w,self.sp)

class NumberedCanvas(pdfcanvas.Canvas):
    def __init__(self,*a,**k): pdfcanvas.Canvas.__init__(self,*a,**k); self._saved=[]
    def showPage(self): self._saved.append(dict(self.__dict__)); self._startPage()
    def save(self):
        tot=len(self._saved)
        for st in self._saved:
            self.__dict__.update(st); self.footer(tot); pdfcanvas.Canvas.showPage(self)
        pdfcanvas.Canvas.save(self)
    def footer(self,tot):
        w,h=A4
        if self._pageNumber==1: return
        self.setStrokeColor(LINE); self.setLineWidth(0.5); self.line(16*mm,13.5*mm,w-16*mm,13.5*mm)
        self.setFont("Segoe",7); self.setFillColor(MUTED)
        self.drawString(16*mm,9.4*mm,"SEVT · Part 01 Rev 01.9 · Gate A.0.4 · Stage 02B")
        self.drawRightString(w-16*mm,9.4*mm,f"Page {self._pageNumber} of {tot}")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=16*mm,rightMargin=16*mm,topMargin=17*mm,bottomMargin=18*mm,
    title="SEVT Gate A.0.4 — Global Sini & Intelligent Media Control",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height,id="f")])])
W=doc.width; story=[]

def img(n,w=None,mh=None):
    p=os.path.join(SHOTS,n)
    if not os.path.exists(p): return None
    iw,ih=PILImage.open(p).size
    ww=w or W; hh=ww*ih/iw
    if mh and hh>mh: hh=mh; ww=hh*iw/ih
    return Image(p,width=ww,height=hh)
def shot(n,cap,mh=300):
    im=img(n,None,mh)
    if im: story.append(KeepTogether([im,Paragraph(cap,Caption)]))
def section(l,t):
    story.append(P(f"{l}. {t}",H1)); story.append(HLine(W,LINE,0.8,2)); story.append(Spacer(1,3))

# Cover
story.append(Spacer(1,22*mm))
story.append(P("SINISTERO ELECTRIC VEHICLE TOOLS",S("b",fontName="SegoeB",fontSize=10,textColor=ACCENT,spaceAfter=2)))
story.append(P("SEVT",S("l",fontName="SegoeL",fontSize=54,leading=58,spaceAfter=2)))
story.append(HLine(W,ACCENT,2.4,6)); story.append(Spacer(1,6*mm))
story.append(P("PART 01 — REVISION 01.9",S("r",fontName="SegoeB",fontSize=12,leading=16,textColor=MUTED,spaceAfter=1)))
story.append(P("Gate A.0.4",S("g",fontName="SegoeB",fontSize=22,leading=27,spaceAfter=2)))
story.append(P("Global Sini &amp; Intelligent Media Control",S("s",fontSize=15,leading=20,spaceAfter=2)))
story.append(P("Stage 02B — Implementation and Acceptance Report",S("t",fontSize=10.5,textColor=MUTED,spaceAfter=18)))
meta=[["Implementation commit","e71107f (branch main)"],["Baseline","7199be2 · tag gate-a0.4-baseline"],
 ["Deployed","SEVT main.js v53 · PLEXLA v30 · config v5"],["Production","https://alzaabixiv.github.io/sevt/"],
 ["Backend","Supabase hambdrilihbarknynxic — unchanged"],["Report date","3 December 2026"],
 ["Status","Implemented and deployed; awaiting owner acceptance and authenticated playback testing"]]
t=Table([[cell(f"<b>{a}</b>",S("m1",fontSize=7.6,leading=10,textColor=MUTED)),cell(b,S("m2",fontSize=7.8,leading=10.4))] for a,b in meta],colWidths=[38*mm,W-38*mm])
t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-2),0.4,LINE),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(t); story.append(Spacer(1,10*mm))
warn=Table([[Paragraph("<b>Scope of evidence.</b> Media resolution, clarification and playback handoff were verified end-to-end against a "
 "deterministic Plex-compatible fixture and a stubbed HLS player, not against the owner's authenticated production library. The real connector "
 "rejects unauthenticated requests (HTTP 401) and CORS was verified for the SEVT origin, but no live library search or real video playback "
 "was performed by the development environment. Spotify catalog playback is not connected; YouTube integration is search-navigation only. "
 "No backend, database, credential or Media PC configuration was modified.",S("w",fontSize=8.4,leading=12.6))]],colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#FDF4E3")),("BOX",(0,0),(-1,-1),0.8,colors.HexColor("#E8C98A")),
 ("LEFTPADDING",(0,0),(-1,-1),9),("RIGHTPADDING",(0,0),(-1,-1),9),("TOPPADDING",(0,0),(-1,-1),8),("BOTTOMPADDING",(0,0),(-1,-1),8)]))
story.append(warn)
story.append(PageBreak())

# Contents
story.append(P("Contents",H1))
toc=[("A","Executive summary"),("B","Baseline and recovery checkpoint"),("C","Owner-reported defects"),
 ("D","Confirmed root causes"),("E","Global Sini architecture"),("F","Conversation and pending-request lifecycle"),
 ("G","Media-intent architecture"),("H","Media-service priority and routing"),("I","Clarification and confirmation"),
 ("J","PLEXLA search and playback integration"),("K","Spotify capabilities and limits"),("L","YouTube integration"),
 ("M","Playback controls"),("N","Audio and identity regression"),("O","Acceptance matrix (74 tests)"),
 ("P","End-to-end scenario results"),("Q","Security and isolation"),("R","ADS verification"),
 ("S","Modified files and dependencies"),("T","Git and deployment"),("U","Backend/Connector dependencies"),
 ("V","Owner acceptance checklist"),("W","Known limitations"),("X","Final gate status")]
tt=Table([[Paragraph(f"<b>{a}</b>",S("ta",fontSize=9.6,textColor=ACCENT)),Paragraph(b,S("tb",fontSize=9.6))] for a,b in toc],colWidths=[12*mm,W-12*mm])
tt.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("TOPPADDING",(0,0),(-1,-1),4.2),("BOTTOMPADDING",(0,0),(-1,-1),4.2),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(tt); story.append(PageBreak())

# A
section("A","Executive summary")
story.append(P("Stage 02B turns Sini from a page-level assistant into one assistant available across SEVT and inside PLEXLA, and gives it a "
 "real media path: it resolves intent, searches the authorized PLEXLA library, clarifies movie-versus-song, release year and edition, and hands "
 "a stable media identifier to PLEXLA, which opens the player and reports whether playback actually started.",Body))
story.append(P("The owner's three reported defects are addressed directly. “Play Interstellar” no longer treats “play” as YouTube: movies and "
 "television resolve through PLEXLA first. An explicit “in PLEXLA” request is honored. Generic “play Ghost” asks whether the movie or the song "
 "is meant before anything launches, and if several films share the title it asks which year, using the years returned by the library.",Body))
story.append(P("Media data comes from the existing authenticated connector using the signed-in account's Supabase access token. The connector's "
 "CORS policy was verified for the SEVT origin and unauthenticated calls return HTTP 401. The implementation never invents library entries; if "
 "search fails or returns nothing, Sini says so and does not open YouTube.",Body))
story.append(P("Verification: 41 new end-to-end media checks, plus 147 regression checks and 6 live deployment checks, all passing. The live site "
 "serves main.js v53 and PLEXLA v30. The 74-test matrix reconciles to 59 PASS, 14 PARTIAL, 1 NOT APPLICABLE and 0 FAIL; the partials are "
 "authenticated-production and physical-device items, listed honestly in Section W.",Body))
kpi=[["74","required acceptance tests"],["59","PASS"],["14","PARTIAL"],["1","NOT APPLICABLE"],["0","FAIL"],["194","automated checks, 0 failed"]]
kt=Table([[Paragraph(f"<b>{n}</b>",S("kn",fontName="SegoeB",fontSize=16,leading=18,textColor=ACCENT,alignment=TA_CENTER)),Paragraph(d,S("kd",fontSize=7.6,leading=10,textColor=MUTED))] for n,d in kpi],colWidths=[18*mm,W-18*mm])
kt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),SOFT),("BOX",(0,0),(-1,-1),0.5,LINE),("INNERGRID",(0,0),(-1,-1),0.3,colors.white),("VALIGN",(0,0),(-1,-1),"MIDDLE"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4)]))
story.append(KeepTogether([Spacer(1,3),kt]))

# B
section("B","Baseline and recovery checkpoint")
b_rows=[["Item","Value"],["Baseline commit","7199be2"],["Recovery tag","gate-a0.4-baseline"],
 ["Previous versions","main.js v52 · PLEXLA v29 · config v5"],["Implementation commit","e71107f"],
 ["Deployed versions","main.js v53 · PLEXLA v30 · config v5"],["Supabase / encryption key","Untouched"],
 ["Media PC / Connector / Caddy / DuckDNS","Untouched"],["Original Plex backup","Untouched"]]
bt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in b_rows],colWidths=[58*mm,W-58*mm])
bt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.5),("BOTTOMPADDING",(0,0),(-1,-1),3.5)]))
story.append(bt)

# C
section("C","Owner-reported defects")
c_rows=[["Defect","Observed","Required"],
 ["Explicit PLEXLA playback","Sini could not play Interstellar in PLEXLA; opening Home was not playback.","Resolve the movie, open the player, start playback, report the real outcome."],
 ["Generic playback routing","“Play Interstellar” could open YouTube.","Movies/TV route to PLEXLA; YouTube never becomes the automatic fallback."],
 ["Missing media-type clarity","Movies, episodes, songs, trailers and clips were not distinguished.","Identify type; clarify before ambiguous playback."],
 ["Speech variations","Sini/Sunny, Plexla/Plexa/Flixla, phonetic titles.","Contextual and fuzzy resolution without silently picking an unrelated item."]]
ct=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in c_rows],colWidths=[36*mm,74*mm,W-110*mm])
ct.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.5),("BOTTOMPADDING",(0,0),(-1,-1),3.5)]))
story.append(ct)

# D
section("D","Confirmed root causes")
d_rows=[["#","Finding","Evidence"],
 ["D1","No media path existed. The tool schema had navigation commands only; “play” fell through to YouTube-style behaviour or a generic reply.","Source inspection of TOOLS and runTool"],
 ["D2","No library search from SEVT. PLEXLA owns the connector and session; SEVT had no media search or identifier handoff.","Architecture inspection"],
 ["D3","No conversational state. Each request was independent; there was nowhere to keep a pending movie/song/year question across turns or views.","Source inspection of respond()"],
 ["D4","Playback was inferred, not verified. Navigation to PLEXLA Home could be mistaken for success.","Stage 02A.1 result semantics"],
 ["D5","No typo tolerance in title resolution.","No fuzzy comparison existed"]]
dt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in d_rows],colWidths=[9*mm,100*mm,W-109*mm])
dt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.5),("BOTTOMPADDING",(0,0),(-1,-1),3.5)]))
story.append(dt)
story.append(P("<b>Rejected hypothesis:</b> the connector could not be used from SEVT. CORS preflight for https://alzaabixiv.github.io returns 204 with "
 "the origin allowed and Authorization permitted, and an unauthenticated request returns 401 — so the browser origin is supported and the account "
 "token is the only missing piece in development.",Body))

# E
section("E","Global Sini architecture")
story.append(P("One assistant, two surfaces. Inside SEVT, a compact floating Sini control is present on every view; the existing homepage gadget and "
 "Assistant page remain. Inside PLEXLA, a compact Sini bar provides chat and playback control. Both use the same identity, the same account-scoped "
 "conversation store, the same pending-request store and the same audio lifecycle. No second credential system exists.",Body))

class Arch(Flowable):
    def __init__(self,w,h): Flowable.__init__(self); self.width=w; self.height=h
    def wrap(self,a,b): return (self.width,self.height)
    def draw(self):
        c=self.canv; w=self.width
        def box(x,y,bw,bh,t,s,fill=colors.white):
            c.setFillColor(fill); c.setStrokeColor(LINE); c.setLineWidth(0.8); c.roundRect(x,y,bw,bh,5,stroke=1,fill=1)
            c.setFillColor(INK); c.setFont("SegoeB",7.8); c.drawString(x+6,y+bh-11,t)
            c.setFillColor(MUTED); c.setFont("Segoe",6.2); c.drawString(x+6,y+bh-21,s)
        c.setFillColor(colors.white); c.rect(0,0,w,self.height,stroke=0,fill=1)
        box(0,176,w,30,"SEVT (single-page app)","dock on Home, GPS, EV Car, Weather, Settings, Media · assistant page · gadget")
        box(0,132,w*0.48,30,"Sini service","intent · pending · conversation")
        box(w*0.52,132,w*0.48,30,"Media resolver","PLEXLA search · clarification · handoff")
        box(0,86,w*0.48,30,"Audio lifecycle","session tokens · one terminal sound")
        box(w*0.52,86,w*0.44,30,"PLEXLA (v30)","bar · player · controls · verification")
        box(w*0.52,40,w*0.44,30,"Connector (unchanged)","Bearer SEVT token · /plex/hubs/search")
        c.setFillColor(MUTED); c.setFont("Segoe",6.4)
        c.drawString(0,24,"Handoff: one-time sessionStorage command (uid, nonce, age ≤120 s, ratingKey, mediaIndex, restart).")
        c.drawString(0,14,"No token in the command. PLEXLA validates the account, opens the player and reports 'playing' or a failure.")
        c.drawString(0,4,"Controls: BroadcastChannel scoped by account + 20 s heartbeat; no cross-account or cross-device control.")
        c.setStrokeColor(ACCENT); c.setLineWidth(1.1); c.line(w*0.24,132,w*0.24,116); c.line(w*0.74,86,w*0.74,70)

story.append(Spacer(1,4)); story.append(Arch(W,212)); story.append(Paragraph("Figure 1 — Global Sini, media handoff and control paths.",Caption))

# F
section("F","Conversation and pending-request lifecycle")
f_rows=[["Stage","Behaviour"],
 ["Conversation","Last 14 user/assistant turns kept in sessionStorage, keyed to the authenticated account; last 6 sent to the model."],
 ["Pending request","Stage, title, candidates, options, action, uid and timestamp; 10-minute expiry; cleared on sign-out."],
 ["Answer","Movie/song, year, edition or confirmation matched from ordinary language; the original search is not repeated."],
 ["New command","An unrelated command replaces the pending request; cancel/negative clears it with an explicit reply."],
 ["Execution","Pending is cleared before dispatch, so a repeated confirmation cannot execute twice."],
 ["Handoff","One-time command consumed by PLEXLA; stale uid or age >120 s is ignored."]]
ft=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in f_rows],colWidths=[40*mm,W-40*mm])
ft.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(ft)

# G
section("G","Media-intent architecture")
story.append(P("A deterministic parser extracts action, title, service, media type, artist, year, season/episode and restart preference, including "
 "service aliases (Plexla/Plexa/Flixla) and ordinary phrasing. Resolution then searches the authorized library and scores titles by normalized "
 "exact match, prefix, substring and bounded edit distance (for example “intersteller” → Interstellar). Results are grounded in returned metadata; "
 "nothing is invented.",Body))
g_rows=[["Input","Resolved intent"],
 ["play Interstellar","movie intent · title Interstellar · default service PLEXLA"],
 ["play Interstellar in PLEXLA","explicit PLEXLA · no clarification if unique"],
 ["play Ghost","title Ghost · type unknown · ambiguity check"],
 ["play Ghost by Justin Bieber","song intent · artist Justin Bieber"],
 ["play the Ghost trailer","trailer · film resolution first · YouTube confirmation"],
 ["play Severance season 1 episode 1","series + season + episode"],
 ["resume Interstellar / from the beginning","restart flag"],
 ["pause / continue / skip forward 30 / next episode / subtitles","player control intent"]]
gt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in g_rows],colWidths=[72*mm,W-72*mm])
gt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(gt)

# H
section("H","Media-service priority and routing")
h_rows=[["Request","Route"],
 ["Movie / TV, no service","PLEXLA search first; play if unambiguous"],
 ["Explicit PLEXLA","PLEXLA; no substitution"],
 ["Song / artist","Spotify if genuinely connected; otherwise honest boundary and optional PLEXLA track"],
 ["Trailer / music video","YouTube search only after confirmation"],
 ["Explicit YouTube","YouTube policy honored"],
 ["Movie + song share title","Ask; priority does not erase ambiguity"],
 ["No library match","Report; offer alternatives; never auto-open YouTube"]]
ht=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in h_rows],colWidths=[62*mm,W-62*mm])
ht.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(ht)

# I
section("I","Clarification and confirmation")
story.append(P("Sini asks only the next necessary question. A movie/song ambiguity is followed by a year question when the library holds several "
 "films with that name; editions are offered only when the item actually exposes multiple versions. The selected candidate and the original "
 "request survive each answer, so the search is not restarted. Confirmations accept yes/yeah/yep/confirm/go ahead/play it/okay and "
 "cancellations accept no/cancel/never mind/stop; a bare “yes” with no pending request does nothing.",Body))
shot("ga04-clarify-movie-song-1180x919.png","Figure 2 — Movie-or-song clarification; nothing has launched.")
shot("ga04-clarify-year-1180x919.png","Figure 3 — Release-year selection using library years.")
shot("ga04-trailer-confirm-1180x919.png","Figure 4 — Trailer confirmation before any external navigation.")
shot("ga04-cancelled-1180x919.png","Figure 5 — Cancellation clears the pending request.")

# J
story.append(PageBreak())
section("J","PLEXLA search and playback integration")
story.append(P("Search uses the existing connector endpoint <font face='Mono'>/plex/hubs/search</font> with the account's Supabase Bearer token. "
 "Resolution reads only returned metadata: ratingKey, type, title, year, grandparentTitle, season/episode indexes, viewOffset and Media versions.",Body))
story.append(P("Playback uses a single command written to sessionStorage and consumed once by PLEXLA after its launch-context and account checks. "
 "PLEXLA fetches the stable metadata identifier, selects the requested media index, opens the player with restart/resume offset, and reports "
 "success only after the video element emits <font face='Mono'>playing</font>. If the browser blocks autoplay, the player stays open and the "
 "result becomes REQUIRES_USER_ACTION after nine seconds rather than a false success.",Body))
shot("ga04-player-and-sini-plexla-1180x919.png","Figure 6 — Player opened for the resolved movie, with the Sini bar inside PLEXLA (fixture playback).")

# K
section("K","Spotify capabilities and limits")
story.append(P("The existing Spotify integration is a shortcut tile to open.spotify.com. SEVT holds no Spotify application credentials, no OAuth "
 "flow and no Web Playback SDK, so catalog search, track resolution and playback initiation are not supported. Sini therefore states that Spotify "
 "playback is not connected, and may offer the same track from the PLEXLA library after confirmation. It never claims a song started.",Body))

# L
section("L","YouTube integration")
story.append(P("No YouTube Data API key exists. Sini resolves the film, asks for confirmation, and then opens a YouTube search for “&lt;title&gt; &lt;year&gt; "
 "official trailer” (or “music video”). It reports a search, not a verified video, and never fabricates an ID or link. Manual YouTube clicks keep "
 "the Leave SEVT dialog; the conversational confirmation substitutes for it only for the approved search URL.",Body))

# M
section("M","Playback controls")
story.append(P("Inside PLEXLA, pause, resume, stop, seek ±seconds, next episode, subtitle selection and audio-track selection are applied to the "
 "active player. Where the stream exposes no subtitle or audio tracks, the reply says so (verified: “No English subtitle track is available”). "
 "From SEVT, controls are sent over a same-origin channel only when a fresh, same-account player heartbeat exists; otherwise Sini says no active "
 "player. No command targets another account or device.",Body))

# N
section("N","Audio and identity regression")
story.append(P("The Stage 02A.2 lifecycle is unchanged: activation on genuine readiness, one descending terminal sound for normal completion, error "
 "tone only for genuine faults, stale-session callbacks ignored. Clarification replies end the voice interaction normally, and pending state "
 "persists so the next interaction can answer. No HTTP 400 tool-structure regression occurred; the identity remains Sini.",Body))
shot("ga04-audio-settings-1180x919.png","Figure 9 — Existing SINI audio feedback settings preserved.")

# O
story.append(PageBreak())
section("O","Acceptance matrix (74 tests)")
story.append(P("SIM = deterministic fixture connector/player and simulated UI; MOCK = deterministic provider; LIVE = production pages; SRC = source; "
 "OWNER = authenticated library, real media or physical device required.",Small))
MATRIX=[
("GL01","Sini available on Home","Dock visible","SIM","PASS"),
("GL02","Sini available within GPS","Dock visible after view switch","SIM","PASS"),
("GL03","Sini available within PLEXLA","Compact bar present","SIM","PASS"),
("GL04","Sini available within Settings","Dock visible","SIM","PASS"),
("GL05","Sini available within other internal pages","Dock persists on EV Car/Media","SIM","PASS"),
("GL06","Conversation retained across navigation","Favorite-colour fact recalled after view switch","SIM","PASS"),
("GL07","Pending clarification retained","Year question survived navigation","SIM","PASS"),
("GL08","Command handoff survives PLEXLA init","Player opened with key 201","SIM","PASS"),
("GL09","Duplicate execution prevented","Pending cleared before dispatch; single navigation","SRC","PARTIAL"),
("GL10","Pending isolated by account","uid mismatch rejected","SIM","PASS"),
("MR01","Generic Interstellar prioritizes PLEXLA","Resolved to movie, no YouTube","SIM","PASS"),
("MR02","Explicit PLEXLA honored","Player opened for key 100","SIM","PASS"),
("MR03","Movie vs song ambiguity","Asked before any launch","SIM","PASS"),
("MR04","Multiple years distinguished","1992/2026 from library data","SIM","PASS"),
("MR05","Multiple editions distinguished","Theatrical/Extended from Media[]","SIM","PASS"),
("MR06","Explicit artist resolves music intent","Spotify boundary; PLEXLA track offered","SIM","PASS"),
("MR07","Trailer distinguished from movie","Film resolution + YouTube confirmation","SIM","PASS"),
("MR08","Music video distinguished","Same confirmation path","SIM","PASS"),
("MR09","Phonetic title matching","“intersteller” → Interstellar","SIM","PASS"),
("MR10","No YouTube fallback after no match","Reported, no navigation","SIM","PASS"),
("CC01","Movie-or-song clarification","Question shown","SIM","PASS"),
("CC02","Release-year clarification","Question after navigation","SIM","PASS"),
("CC03","Edition clarification","Extended selected, key 500","SIM","PASS"),
("CC04","Multiple successive steps","type → year → play","SIM","PASS"),
("CC05","Yes/confirm understood","Affirmative matcher implemented","SRC","PARTIAL"),
("CC06","Trailer confirmation required","Question before YouTube","SIM","PASS"),
("CC07","Music-video confirmation","Same path; not separately executed","SIM","PARTIAL"),
("CC08","Cancel prevents playback","No navigation","SIM","PASS"),
("CC09","Expired/duplicate confirmation","10-min expiry + cleared pending; not runtime-tested","SRC","PARTIAL"),
("CC10","No redundant SEVT dialog after approval","AI paths bypass; trailer not executed","SRC","PARTIAL"),
("PL01","Authorized movie search","Connector with Bearer token (fixture)","SIM","PASS"),
("PL02","Stable identifier","key 500/201 propagated","SIM","PASS"),
("PL03","Player launch from Home","player opened, key verified","SIM","PASS"),
("PL04","Actual playback initiation","“playing” event reported","SIM","PASS"),
("PL05","TV series/episode","S1E1 → key 402","SIM","PASS"),
("PL06","Resume playback state","offset=120 s","SIM","PASS"),
("PL07","Start from beginning","offset=0","SIM","PASS"),
("PL08","Autoplay-blocked recovery","Code path; not simulated","SRC","PARTIAL"),
("PL09","Accurate playback failure","invalid id → failed result","SIM","PASS"),
("PL10","PLEXLA artwork/media preserved","Only additive changes; prior tests pass","SRC","PARTIAL"),
("MS01","Spotify capabilities documented","Open-only shortcut","SRC","PASS"),
("MS02","Music routed to supported destination","PLEXLA offer; Spotify not connected","SIM","PARTIAL"),
("MS03","Spotify catalog resolution","No OAuth/catalog integration","—","N/A"),
("MS04","No false Spotify claim","Explicit limitation message","SIM","PASS"),
("MS05","YouTube trailer resolution","Search query, not verified video","SIM","PARTIAL"),
("MS06","YouTube selection confirmation","Confirmed before navigation","SIM","PARTIAL"),
("MS07","Explicit service honored","plexla/spotify/youtube respected","SIM","PASS"),
("MS08","Unavailable service handled","Clear limitation","SIM","PASS"),
("PC01","Pause player","Paused in PLEXLA","SIM","PASS"),
("PC02","Resume player","Resumed","SIM","PASS"),
("PC03","Stop playback","Stopped; heartbeat cleared","SIM","PASS"),
("PC04","Seek forward","+30 s","SIM","PASS"),
("PC05","Seek backward","-10 s","SIM","PASS"),
("PC06","Next episode","403 played","SIM","PASS"),
("PC07","Subtitle selection","No tracks in fixture; unsupported reported","SIM","PARTIAL"),
("PC08","Audio track selection","No switchable tracks; unsupported reported","SIM","PARTIAL"),
("PC09","Unsupported control handled","Accurate message","SIM","PASS"),
("PC10","No unrelated player/device control","Other-account heartbeat ignored","SIM","PASS"),
("RG01","Sini identity preserved","Greeting and instruction","SIM","PASS"),
("RG02","Activation sound preserved","[440,554,698]","SIM","PASS"),
("RG03","Manual termination sound","[698,554,440], no error","SIM","PASS"),
("RG04","Successful GPS without error","Lifecycle suite","SIM","PASS"),
("RG05","Clarification not classified as error","Normal completion path; not voice-tested","SRC","PARTIAL"),
("RG06","Genuine failures produce error","Lifecycle suite","SIM","PASS"),
("RG07","Secure credentials preserved","No change to storage/proxy","SRC","PASS"),
("RG08","No unauthorized media access","Connector 401 without token","LIVE","PARTIAL"),
("RG09","No raw credential transfer","Command contains no token","SRC","PASS"),
("RG10","Manual Leave SEVT preserved","Dialog observed","SIM","PASS"),
("RG11","AI navigation bypass preserved","10/10 prior stress test","SIM","PASS"),
("RG12","No HTTP 400 regression","Tool structure checks","SIM","PASS"),
("RG13","AutoSync preferences preserved","siniAudio unchanged","SIM","PASS"),
("RG14","Independent ADS profiles preserved","Gate A 59 viewport checks","SIM","PASS"),
("RG15","Infrastructure preserved","No backend/Media PC change","SRC","PASS"),
("RG16","Deployed versions verified","v53 / PLEXLA v30 live","LIVE","PASS"),
]
COL={"PASS":GREEN,"PARTIAL":AMBER,"N/A":GRAY,"FAIL":colors.HexColor("#A3281F")}
rows=[[Paragraph("<b>ID</b>",Tiny),Paragraph("<b>Test</b>",Tiny),Paragraph("<b>Actual / evidence</b>",Tiny),Paragraph("<b>Env</b>",Tiny),Paragraph("<b>Result</b>",Tiny)]]
for mid,req,act,env,st in MATRIX:
    rows.append([Paragraph(f"<b>{mid}</b>",Tiny),Paragraph(req,Tiny),Paragraph(act,Tiny),Paragraph(env,Tiny),
                 Paragraph(f"<b>{st}</b>",S("s",fontSize=6.1,leading=7.8,textColor=COL[st]))])
mt=Table(rows,colWidths=[13*mm,50*mm,W-108*mm,13*mm,18*mm],repeatRows=1)
mt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.28,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
 ("TOPPADDING",(0,0),(-1,-1),2.2),("BOTTOMPADDING",(0,0),(-1,-1),2.2),("LEFTPADDING",(0,0),(-1,-1),3),("RIGHTPADDING",(0,0),(-1,-1),3),
 ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#FAFBFC")])]))
story.append(mt); story.append(Spacer(1,4))
cnt=Counter(x[4] for x in MATRIX); assert len(MATRIX)==74,len(MATRIX)
sr=[["Classification","Count"],["PASS",str(cnt["PASS"])],["PARTIAL",str(cnt["PARTIAL"])],["NOT APPLICABLE",str(cnt["N/A"])],["FAIL",str(cnt["FAIL"])],["Total",str(sum(cnt.values()))]]
st=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny)] for a,b in sr],colWidths=[64*mm,18*mm])
st.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("GRID",(0,0),(-1,-1),0.35,LINE),("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(KeepTogether([Paragraph("O.1 — Reconciliation",H3),st,Paragraph("All 74 tests are accounted for. PASS items rest on runtime fixture evidence unless marked SRC; no live authenticated playback is claimed.",Small)]))

# P
story.append(PageBreak())
section("P","End-to-end scenario results")
p_rows=[["Scenario","Result"],
 ["1 · Play Interstellar","PASS — PLEXLA priority; movie resolved; player opened; no YouTube (fixture)"],
 ["2 · Play Interstellar in PLEXLA","PASS — explicit service honored; key 100 played"],
 ["3 · Play Ghost (movie/song/year)","PASS — asked movie/song, then 1992/2026, then played 1992"],
 ["4 · Ghost by Justin Bieber","PASS — music intent; Spotify limitation stated; PLEXLA track offered"],
 ["5 · Ghost trailer","PARTIAL — year and confirmation asked; YouTube search not executed in test"],
 ["6 · Cancellation","PASS — pending cleared; nothing launched"],
 ["7 · Turn on English subtitles","PARTIAL — control applied; fixture exposes no subtitle tracks, limitation reported"],
 ["8 · Missing movie","PASS — reported; no YouTube"]]
pt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in p_rows],colWidths=[62*mm,W-62*mm])
pt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.4),("BOTTOMPADDING",(0,0),(-1,-1),3.4)]))
story.append(pt)

# Q
section("Q","Security and isolation")
q_rows=[["Aspect","Result"],["Account token in handoff","Absent; command holds uid, nonce, age, ratingKey only"],
 ["Command validation","Same account, ≤120 s, single consumption"],
 ["Control scope","Same-account heartbeat ≤20 s; BroadcastChannel ignores other uids"],
 ["Cross-device playback","Not performed; no remote-device targeting"],
 ["Untrusted metadata","Never executed as instructions"],
 ["Connector auth","Bearer token required; 401 without it"],
 ["Secrets/infra","No credential, key, backend or Media PC change"]]
qt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in q_rows],colWidths=[48*mm,W-48*mm])
qt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.4),("BOTTOMPADDING",(0,0),(-1,-1),3.4)]))
story.append(qt)

# R
story.append(PageBreak())
section("R","ADS verification")
story.append(P("The dock and panel were exercised at the reference viewports; the panel is width-bound and does not create horizontal overflow. "
 "The audio settings panel measurements from the prior stage remain unchanged.",Small))
r_rows=[["Viewport","Dock/panel","Overflow"],
 ["1180×919","visible; panel 340px","none"],["1180×980","visible","none"],["1920×1079","visible","none"],
 ["1920×1140","visible","none"],["1920×1080","visible","none"],["390×844","full-width panel","none"],
 ["844×390","visible","none"],["768×1024","visible","none"],["1024×768","visible","none"]]
rt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in r_rows],colWidths=[40*mm,W-40*mm-24*mm,24*mm])
rt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(rt)
shot("ga04-sini-dock-sevt-1180x919.png","Figure 7 — Global Sini on SEVT Home, Tesla Compact 1180×919.")
shot("ga04-mobile-clarification-390x844.png","Figure 8 — Mobile portrait clarification with the global Sini panel.")

# S
story.append(PageBreak())
section("S","Modified files and dependencies")
s_rows=[["File","Change"],
 ["website/src/main.js","Global dock; media intent; pending/clarification; connector search; handoff; controls; conversation store; typo matching"],
 ["website/index.html","Dock CSS; connector-config script; main.js v53"],
 ["website/apps/plexla.html","Command consumption; verified playback; heartbeat; controls; Sini bar; mediaIndex; v30"],
 ["tests/ga04-media-test.mjs","New: 41 end-to-end media checks"],
 ["tests/ga04-evidence.mjs","New: evidence capture"],
 ["tests/ai-command-audio-test.mjs · ga03r1-youtube-10x.mjs · ga03r2-lifecycle-test.mjs · ga03r1-evidence.mjs","Mocks made history-aware (test-only)"],
 ["tests/live-deployment-test.mjs","v53 / PLEXLA v30 expectations"],
 ["Deleted files","None"]]
st2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in s_rows],colWidths=[66*mm,W-66*mm])
st2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(st2)

# T
section("T","Git and deployment")
t_rows=[["Item","Value"],["Baseline","7199be2"],["Recovery tag","gate-a0.4-baseline"],["Implementation","e71107f"],
 ["Release tag","gate-a0.4"],["Deployed","main.js v53 · PLEXLA v30"],["Live check","v53 served; endpoint production; identity Sinistero"]]
tt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in t_rows],colWidths=[44*mm,W-44*mm])
tt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(tt2)

# U
section("U","Backend / Connector dependencies")
story.append(P("No change is required for Stage 02B beyond what already exists: the connector's search and metadata endpoints and its CORS policy for "
 "the SEVT origin. Authenticated production playback depends on the owner's Plex authorization and browser media support. Spotify catalog playback "
 "would require a separate Spotify application, OAuth and Web Playback SDK integration; that is not authorized in this stage and was not attempted. "
 "A YouTube Data integration would require an API key; none is configured, so trailer handling is search-level and says so.",Body))

# V
story.append(PageBreak())
section("V","Owner acceptance checklist")
story.append(P("MAIN PC — Browser (signed in)",H3))
for x in ["Refresh and confirm main.js v53; open Sini from the dock on Home, GPS and Settings.",
 "Ask “play Interstellar” and “play Interstellar in PLEXLA”. Confirm PLEXLA opens the movie player rather than Home.",
 "Ask “play Ghost”. Confirm the movie-or-song question; answer “the movie”, then a real year; confirm the correct film plays.",
 "Ask “play the Ghost trailer”. Confirm the confirmation question appears and no YouTube page opens before you answer.",
 "Open a movie in PLEXLA and say “pause the movie”, “skip forward 30 seconds”, “turn on English subtitles”.",
 "Ask for a title you do not own; confirm Sini says it is missing and does not open YouTube.",
 "Sign out and back in; confirm pending questions and conversation are cleared."]:
    story.append(B(x))
story.append(P("TESLA — Vehicle browser",H3))
for x in ["Confirm the Sini dock appears in Compact and fullscreen layouts without covering player controls.",
 "Run one movie request end-to-end and confirm the chime sequence and spoken/typed interaction.",
 "Confirm real playback starts with sound and that controls work on the car's player."]:
    story.append(B(x))
story.append(P("MOBILE PHONE",H3))
for x in ["Confirm the dock and clarification panel are usable in portrait.",
 "Answer a pending year question from the phone and confirm playback starts on that device only."]:
    story.append(B(x))

# W
section("W","Known limitations")
for x in ["<b>No authenticated production playback was performed by the development environment.</b> Library search, handoff and playback were verified against a fixture; the real library remains owner-tested.",
 "<b>Spotify catalog playback is not implemented.</b> Only the shortcut exists; Sini says so.",
 "<b>YouTube is search-level.</b> No video ID is resolved or claimed.",
 "<b>Autoplay-blocked recovery exists but was not simulated.</b>",
 "<b>Subtitle/audio-track selection depends on tracks exposed by the stream.</b> The fixture exposed none; the limitation message was verified.",
 "<b>Duplicate-confirmation protection rests on clearing pending before dispatch</b>, plus the one-time handoff; it was not stress-tested with rapid double clicks.",
 "<b>Cross-device command execution is not implemented</b> and is not claimed.",
 "<b>Physical Tesla and mobile layouts remain unverified.</b>"]:
    story.append(B(x))

# X
story.append(PageBreak())
section("X","Final gate status")
box=Table([[Paragraph("<b>IMPLEMENTED AND DEPLOYED — AWAITING OWNER ACCEPTANCE AND AUTHENTICATED PLAYBACK TESTING</b><br/><br/>"
 "Stage 02B is committed, pushed and live at main.js v53 / PLEXLA v30. The 74-test matrix is fully reconciled with 0 FAIL. "
 "Playback, clarification and control paths are proven against a deterministic Plex-compatible fixture and a stubbed player; real library "
 "playback, Spotify catalog playback and physical-device behaviour are not claimed. No backend, database, credential, Connector or Media PC "
 "configuration was modified.",S("x",fontSize=9,leading=13.5))]],colWidths=[W])
box.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#EEF6F1")),("BOX",(0,0),(-1,-1),1,colors.HexColor("#9CC9AE")),
 ("LEFTPADDING",(0,0),(-1,-1),10),("RIGHTPADDING",(0,0),(-1,-1),10),("TOPPADDING",(0,0),(-1,-1),10),("BOTTOMPADDING",(0,0),(-1,-1),10)]))
story.append(box); story.append(Spacer(1,4))
story.append(P("Stage 02B ends here. Stage 02C (“Hey, Sini!”) and Stage 03 remain unauthorized until explicit owner approval.",Body))

doc.build(story,canvasmaker=NumberedCanvas)
print("WROTE",OUT,os.path.getsize(OUT))
