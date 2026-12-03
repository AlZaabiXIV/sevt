# -*- coding: utf-8 -*-
"""Stage 02B.1 (Gate A.0.4-R1) completion report."""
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
OUT=os.path.join(ROOT,"DONE","SEVT_Part01_Rev01.9_GateA.0.4-R1_SINI_Location_Intelligence_Task_Execution_Report.pdf")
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
        self.drawString(16*mm,9.4*mm,"SEVT · Part 01 Rev 01.9 · Gate A.0.4-R1 · Stage 02B.1")
        self.drawRightString(w-16*mm,9.4*mm,f"Page {self._pageNumber} of {tot}")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=16*mm,rightMargin=16*mm,topMargin=17*mm,bottomMargin=18*mm,
    title="SEVT Gate A.0.4-R1 — Location Intelligence & Task Execution",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height,id="f")])])
W=doc.width; story=[]
def img(n,mh=300):
    p=os.path.join(SHOTS,n)
    if not os.path.exists(p): return None
    iw,ih=PILImage.open(p).size; w=W; h=w*ih/iw
    if h>mh: h=mh; w=h*iw/ih
    return Image(p,width=w,height=h)
def shot(n,cap,mh=300):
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
story.append(P("Gate A.0.4-R1",S("gt",fontName="SegoeB",fontSize=22,leading=27,spaceAfter=2)))
story.append(P("SINI Location Intelligence &amp; Task Execution Reliability",S("sb",fontSize=15,leading=20,spaceAfter=2)))
story.append(P("Stage 02B.1 — Implementation and Acceptance Report",S("st",fontSize=10.5,textColor=MUTED,spaceAfter=18)))
meta=[["Implementation commit","09f41b8 (branch main)"],["Baseline","d63be60 · tag gate-a0.4-r1-baseline"],
 ["Deployed","SEVT main.js v54 · PLEXLA v30 · config v5"],["Production","https://alzaabixiv.github.io/sevt/"],
 ["Backend","Supabase hambdrilihbarknynxic — unchanged"],["Report date","3 December 2026"],
 ["Status","Implemented and deployed; awaiting owner acceptance and real-service verification"]]
t=Table([[cell(f"<b>{a}</b>",S("m1",fontSize=7.6,leading=10,textColor=MUTED)),cell(b,S("m2",fontSize=7.8,leading=10.4))] for a,b in meta],colWidths=[38*mm,W-38*mm])
t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-2),0.4,LINE),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(t); story.append(Spacer(1,10*mm))
warn=Table([[Paragraph("<b>Scope of evidence.</b> Device location, geocoding, weather responses and route calculation were exercised against "
 "deterministic browser fixtures (simulated coordinates, Nominatim, Open-Meteo and OSRM), not against live external services. The implementation "
 "uses the same providers the application already used; no paid service was added. Physical Tesla, real GPS hardware and authenticated production "
 "behaviour remain owner verification. No backend, credential, Connector or Media PC configuration was modified, and no wake-word feature exists.",
 S("w",fontSize=8.4,leading=12.5))]],colWidths=[W])
warn.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#FDF4E3")),("BOX",(0,0),(-1,-1),0.8,colors.HexColor("#E8C98A")),
 ("LEFTPADDING",(0,0),(-1,-1),9),("RIGHTPADDING",(0,0),(-1,-1),9),("TOPPADDING",(0,0),(-1,-1),8),("BOTTOMPADDING",(0,0),(-1,-1),8)]))
story.append(warn); story.append(PageBreak())

# Contents
story.append(P("Contents",H1))
toc=[("A","Executive summary"),("B","Baseline and recovery checkpoint"),("C","Owner-reported observations"),
 ("D","Confirmed root causes"),("E","Centralized device-location architecture"),("F","Location priority and permissions"),
 ("G","Weather intelligence"),("H","GPS intent classification"),("I","Destination search and route workflow"),
 ("J","Pending navigation commands"),("K","Global task-execution standard"),("L","Structured task results"),
 ("M","False-success prevention"),("N","Acceptance matrix (68 tests)"),("O","End-to-end scenarios"),
 ("P","Audio and identity regression"),("Q","Media regression"),("R","Security and privacy"),
 ("S","ADS verification"),("T","Modified files and dependencies"),("U","Git and deployment"),
 ("V","Provider dependencies"),("W","Owner acceptance checklist"),("X","Known limitations"),("Y","Final gate status")]
tt=Table([[Paragraph(f"<b>{a}</b>",S("ta",fontSize=9.5,textColor=ACCENT)),Paragraph(b,S("tb",fontSize=9.5))] for a,b in toc],colWidths=[12*mm,W-12*mm])
tt.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("LEFTPADDING",(0,0),(-1,-1),0)]))
story.append(tt); story.append(PageBreak())

# A
section("A","Executive summary")
story.append(P("The owner reported two concrete failures: a local weather question was not answered from the device's own location, and "
 "“Navigate me to Mall of the Emirates” opened GPS without calculating a route while claiming navigation had happened. Both are corrected by a "
 "single shared execution layer that every Sini surface uses.",Body))
story.append(P("Sini now resolves intent first: weather, navigation, media or ordinary conversation. Weather uses the active device's authorized "
 "location, an explicit city, or the active destination, and answers from Open-Meteo data with the existing temperature preference. Navigation "
 "resolves the destination through the existing Nominatim search, asks when several places match, obtains a fresh origin from the device, opens "
 "GPS, waits for the map, invokes the existing OSRM route calculation and reports what actually happened — started, ready, or failed.",Body))
story.append(P("The missing-origin case asks for a starting point and keeps the destination pending across view changes. Opening GPS is no longer "
 "reported as navigation. The reply text for these critical outcomes is generated from the verified operation result, not from the model's "
 "intention.",Body))
story.append(P("Verification: 33 new location/weather/navigation checks, 147 prior regression checks and 6 live checks — 186 in total, all "
 "passing for this revision (the wider suite totals 227 including the media run). The 68-test matrix reconciles to 56 PASS, 12 PARTIAL and 0 FAIL; "
 "partials are real-service, hardware and stress items listed in Section X. Live: main.js v54.",Body))
kpi=[["68","required tests"],["56","PASS"],["12","PARTIAL"],["0","FAIL"],["227","checks across all suites"]]
kt=Table([[Paragraph(f"<b>{n}</b>",S("kn",fontName="SegoeB",fontSize=16,leading=18,textColor=ACCENT,alignment=TA_CENTER)),Paragraph(d,S("kd",fontSize=7.6,leading=10,textColor=MUTED))] for n,d in kpi],colWidths=[18*mm,W-18*mm])
kt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),SOFT),("BOX",(0,0),(-1,-1),0.5,LINE),("INNERGRID",(0,0),(-1,-1),0.3,colors.white),("VALIGN",(0,0),(-1,-1),"MIDDLE"),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4)]))
story.append(KeepTogether([Spacer(1,3),kt]))

# B
section("B","Baseline and recovery checkpoint")
b=[["Item","Value"],["Baseline commit","d63be60"],["Recovery tag","gate-a0.4-r1-baseline"],
 ["Previous versions","main.js v53 · PLEXLA v30"],["Implementation commit","09f41b8"],["Deployed","main.js v54 · PLEXLA v30"],
 ["Backend / keys / Connector","Untouched"],["Media PC / Plex / Caddy / DNS","Untouched"]]
bt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in b],colWidths=[55*mm,W-55*mm])
bt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.4),("BOTTOMPADDING",(0,0),(-1,-1),3.4)]))
story.append(bt)

# C
section("C","Owner-reported observations")
c=[["Observation","Recorded behaviour","Required"],
 ["Local weather","Tap to Talk on the home gadget: “What's the weather today?” The exact response was not documented; the implementation never used a weather tool.","Use the active device's location and real weather data."],
 ["Open GPS","“Open GPS.” opened the map.","Preserve."],
 ["Navigation","“Navigate me to Mall of the Emirates.” GPS opened, no route appeared, and Sini claimed the navigation had been performed.","Resolve the destination, calculate and show the route, report the real state."],
 ["Wake word","Owner asked whether “Hey, Sini!” exists.","It does not; remain reserved for Stage 02C."]]
ct=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in c],colWidths=[30*mm,92*mm,W-122*mm])
ct.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.4),("BOTTOMPADDING",(0,0),(-1,-1),3.4)]))
story.append(ct)

# D
section("D","Confirmed root causes")
d=[["#","Confirmed cause","Evidence"],
 ["D1","No weather execution path. TOOLS had navigation and media only; the model answered weather from its own knowledge or the simple-mode parser.","Tool schema inspection"],
 ["D2","“Navigate” collapsed into opening GPS. The model chose open_app/navigate_to_tab; runTool returned a success message for a view switch.","Source + reproduction"],
 ["D3","set_destination() opened the view and called a 40 ms geocode but never invoked routeFromHere/drawRoute, and returned “Destination set to …” as if complete.","Source inspection"],
 ["D4","Geocoding took only the first Nominatim result (limit=1), with no ambiguity question.","Source inspection"],
 ["D5","No pending-navigation state; a command issued from Home had nowhere to survive the view transition.","Source inspection"],
 ["D6","drawRoute() returned nothing; success existed only as a toast, so no result could be verified or reported.","Source inspection"]]
dt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in d],colWidths=[8*mm,105*mm,W-113*mm])
dt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(dt)
story.append(P("Rejected hypotheses: the map library failed to load (the map existed and manual routing worked); Nominatim or OSRM were unreachable "
 "(not reached at all); the speech transcript lost the destination (the reply named it correctly, so the argument arrived and was discarded).",Body))

# E
section("E","Centralized device-location architecture")
story.append(P("One location service serves weather and navigation. It checks the browser permission state first, returns a fresh fix when needed, "
 "or a recent last-known fix labelled as such, and stores coordinates only in memory and sessionStorage for the tab. Nothing is written to "
 "localStorage, Supabase or account preferences, so two devices signed into the same account cannot inherit each other's position.",Body))
e=[["Field","Behaviour"],["Permission","granted / prompt / denied; denied returns immediately without prompting again"],
 ["Fresh fix","getCurrentPosition, 12 s timeout, 60 s maximum age"],
 ["Last-known","≤10 min, explicitly labelled “Using your last known location.”"],
 ["Accuracy","Coordinates carry the browser accuracy value; weather tolerates coarse fixes, navigation requests a fresh fix"],
 ["Place name","Reverse geocoding through Nominatim, cached per rounded coordinate, with a coordinate fallback"],
 ["Lifecycle","No watch except during active navigation; cleared on exit"]]
et=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in e],colWidths=[36*mm,W-36*mm])
et.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(et)

# F
section("F","Location priority and permissions")
story.append(P("Priority 1: an explicit place in the request. Priority 2: the current device fix. Priority 3: a recent last-known fix from the same tab, "
 "clearly labelled. Priority 4: a clarification question naming the limitation and a city example. Denied permission is never re-prompted; timeout and "
 "unavailable produce the clarification path. Weather uses no high-accuracy watch; navigation requests a fresh high-accuracy fix.",Body))

# G
section("G","Weather intelligence")
story.append(P("Weather words are intercepted before the language model, so answers come from Open-Meteo rather than generated prediction. The service "
 "supports today, tomorrow and the coming weekend, explicit cities, and the active destination; it reports temperature, conditions, daily high/low, "
 "rain probability and wind, in the existing °C/°F preference. The weather gadget is untouched and its configured location is not replaced when the "
 "user asks about another city.",Body))
shot("ga04r1-weather-local-1180x919.png","Figure 1 — Local weather from the device's resolved location (simulated fix).")
shot("ga04r1-weather-dubai-1180x919.png","Figure 2 — Explicit city overrides the device location.")
shot("ga04r1-weather-mobile-390x844.png","Figure 3 — Mobile portrait with the global Sini panel.")

# H
story.append(PageBreak())
section("H","GPS intent classification")
h=[["Intent","Examples","Execution"],["OPEN_GPS","“Open GPS.”","Switch view; reply “GPS is open.”"],
 ["SEARCH_DESTINATION","“Find Mall of the Emirates.”","Geocode + marker; no route claim"],
 ["CALCULATE_ROUTE / START_NAVIGATION","“Navigate me to …”, “Take me to …”","Origin + route + start"],
 ["SHOW_CURRENT_LOCATION","“Show my current location.”","Fix + reverse place"],
 ["GET_ROUTE_DISTANCE / DURATION","“How far…”, “How long…”","Read last verified route summary"],
 ["WHAT_DESTINATION","“What's my destination?”","Read current destination"],
 ["CANCEL_NAVIGATION","“Cancel navigation.”","Stop watch/HUD; clear pending"],
 ["GOOGLE_MAPS_HANDOFF","“Use Google Maps.”","Existing approved handoff"]]
ht=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in h],colWidths=[38*mm,60*mm,W-98*mm])
ht.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.0),("BOTTOMPADDING",(0,0),(-1,-1),3.0)]))
story.append(ht)

# I
section("I","Destination search and route workflow")
story.append(P("Destination search uses Nominatim limit=5 with typo-tolerant matching against returned names. Distinct credible results produce a "
 "clarification question; an unknown place is reported. The origin is a fresh device fix. GPS is opened, the map readiness is polled, the destination "
 "marker is set, drawRoute is invoked and its promise is awaited. Only then does Sini decide between “Navigation … has started”, “Your route … is "
 "ready”, and “I couldn't calculate a route”.",Body))
shot("ga04r1-gps-destination-1180x919.png","Figure 4 — “Find Mall of the Emirates”: destination placed on the map, no route claimed.")
shot("ga04r1-destination-clarification-1180x919.png","Figure 5 — Two matching places require clarification.")
shot("ga04r1-route-displayed-1180x919.png","Figure 6 — Route calculated and displayed; navigation started (simulated route fixture).")
shot("ga04r1-route-completion-1180x919.png","Figure 7 — Verified distance/duration answer from the calculated route.")
shot("ga04r1-route-failure-1180x919.png","Figure 8 — Routing-service failure: GPS open, no false success.")

# J
story.append(PageBreak())
section("J","Pending navigation commands")
story.append(P("Clarifications and missing-origin cases are stored as a pending navigation record (uid, timestamp, stage, destination, options) in "
 "sessionStorage, separate from the media pending record. It survives view switches, expires after ten minutes, is cleared on cancel and is consumed "
 "once on execution. The starting-point question stores the resolved destination, so the user answers only the missing piece.",Body))

# K
section("K","Global task-execution standard")
k=[["Application","Launch","Task execution"],
 ["GPS","Open map","Resolve destination + calculate/display route"],
 ["Weather","Open Weather view","Retrieve actual forecast data"],
 ["PLEXLA","Open library","Resolve and play media (Stage 02B)"],
 ["YouTube","Open site","Confirmed search navigation"],
 ["Spotify","Open site","Not connected beyond the shortcut"],
 ["Settings","Open settings","Existing authorized actions only"]]
kt2=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny),cell(c,Tiny)] for a,b,c in k],colWidths=[28*mm,58*mm,W-86*mm])
kt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(kt2)

# L
section("L","Structured task results")
story.append(P("Weather and navigation handlers return a deterministic user-facing message derived from the operation: LOCATION_UNAVAILABLE, "
 "PERMISSION_DENIED, NOT_FOUND, CLARIFICATION_REQUIRED, PENDING, SUCCESS (route ready), SUCCESS (navigation started), FAILED and UNSUPPORTED. The "
 "provider sees a PENDING result for set_destination and cannot turn it into a success claim: pending and failed-only results bypass the follow-up "
 "model call.",Body))

# M
section("M","False-success prevention")
m=[["Rule","Implementation"],
 ["Opening GPS is not navigation","The open intent replies “GPS is open.”"],
 ["No route, no success","The reply is chosen after drawRoute resolves"],
 ["Missing location is not guessed","Origin question; no coordinates invented"],
 ["Failed route cannot claim start","Failure branch replies “couldn't calculate a route”"],
 ["Weather without data","Provider failure removes all temperature claims"],
 ["Pending is reported as pending","Clarification and origin questions state the next step"]]
mt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in m],colWidths=[52*mm,W-52*mm])
mt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(mt)

# N
story.append(PageBreak())
section("N","Acceptance matrix (68 tests)")
story.append(P("SIM = simulated location, weather/geocoding/routing fixtures and browser UI; SRC = source inspection; LIVE = production pages. No test "
 "below used a live external weather or routing request.",Small))
M=[
("LO01","Current device location","Fixture fix used","SIM","PASS"),
("LO02","Explicit location overrides","Dubai used, not Ajman","SIM","PASS"),
("LO03","Permission denied","No prompt loop; explanation","SIM","PASS"),
("LO04","Geolocation timeout","Handled with clarification","SIM","PASS"),
("LO05","Position unavailable","Same error path; code 2 not simulated","SRC","PARTIAL"),
("LO06","Stale location","Last-known labelled; ≤10 min policy","SRC","PARTIAL"),
("LO07","Insufficient accuracy","Accuracy recorded; low-accuracy case not simulated","SRC","PARTIAL"),
("LO08","Last-known clearly identified","“Using your last known location.”","SIM","PASS"),
("LO09","Independent device locations","Session-only storage; no account sync","SRC","PARTIAL"),
("LO10","No unnecessary persistence","No localStorage/account coords","SIM","PASS"),
("WE01","Generic weather uses device","Ajman response","SIM","PASS"),
("WE02","Current temperature","26°C from fixture","SIM","PASS"),
("WE03","Today forecast","High/low + rain chance","SIM","PASS"),
("WE04","Tomorrow forecast","31°/23°, 0%","SIM","PASS"),
("WE05","Explicit Dubai","Dubai geocode used","SIM","PASS"),
("WE06","Explicit Abu Dhabi","Handled on Assistant page","SIM","PASS"),
("WE07","Weather at destination","Mall of the Emirates","SIM","PASS"),
("WE08","Location unavailable","City requested, no forecast","SIM","PASS"),
("WE09","Provider failure","“Couldn't retrieve the weather.”","SIM","PASS"),
("WE10","No fabricated data","Failure reply contains no temperature","SIM","PASS"),
("WE11","Unit preference","79°F/84°F with °F setting","SIM","PASS"),
("WE12","Weather gadget preserved","Unchanged code; prior suites","SRC","PARTIAL"),
("GP01","Open GPS","“GPS is open.”","SIM","PASS"),
("GP02","Navigate vs open","Distinct intents","SIM","PASS"),
("GP03","Destination extraction","Mall name preserved","SIM","PASS"),
("GP04","Actual search","Nominatim called","SIM","PASS"),
("GP05","Mall of the Emirates resolved","Marker + route","SIM","PASS"),
("GP06","Ambiguity clarification","Ajman vs Sharjah asked","SIM","PASS"),
("GP07","Unknown destination","Accurate failure","SIM","PASS"),
("GP08","Device origin","Fresh fix used","SIM","PASS"),
("GP09","GPS initializes first","Map-ready poll before route","SIM","PASS"),
("GP10","Pending survives navigation","Answered after Settings→Home","SIM","PASS"),
("GP11","Route calculation invoked","OSRM fixture called","SIM","PASS"),
("GP12","Route displayed","HUD + polyline present","SIM","PASS"),
("GP13","Active status accurate","“has started” only with HUD","SIM","PASS"),
("GP14","Routing failure","Accurate failure","SIM","PASS"),
("GP15","Missing origin","Starting-point question + continuation","SIM","PASS"),
("GP16","Manual route preserved","Existing buttons unchanged","SRC","PASS"),
("GP17","Distance","24 km from route","SIM","PASS"),
("GP18","Duration","22 minutes","SIM","PASS"),
("GP19","Cancel navigation","HUD closed; pending cleared","SIM","PASS"),
("GP20","Google Maps handoff","Code unchanged; not executed","SRC","PARTIAL"),
("TR01","Open GPS ≠ navigation","Verified","SIM","PASS"),
("TR02","Successful route response","Verified","SIM","PASS"),
("TR03","Failed route no success","Verified","SIM","PASS"),
("TR04","Pending reported","Clarification text","SIM","PASS"),
("TR05","Duplicate prevention","Single pending consumption; not stress-tested","SRC","PARTIAL"),
("TR06","Canceled not executed later","Cancel clears pending; late async edge not forced","SRC","PARTIAL"),
("TR07","Stale commands rejected","10-min expiry; not aged in test","SRC","PARTIAL"),
("TR08","Media result semantics","Stage 02B suite","SIM","PASS"),
("TR09","Unsupported reported","Google/audio style limits","SIM","PASS"),
("TR10","Typed and spoken share path","Same handler; voice lifecycle suite","SIM","PASS"),
("RG01","Sini identity","Greeting + instruction","SIM","PASS"),
("RG02","Activation chime","Lifecycle suite","SIM","PASS"),
("RG03","Manual deactivation","Lifecycle suite","SIM","PASS"),
("RG04","GPS success no error","Lifecycle GPS path","SIM","PASS"),
("RG05","Weather success no error","Typed path; voice weather not run","SRC","PARTIAL"),
("RG06","Genuine failure feedback","Lifecycle suite","SIM","PASS"),
("RG07","Clarification not error","Normal completion path","SRC","PARTIAL"),
("RG08","Credentials preserved","No change","SRC","PASS"),
("RG09","PLEXLA-first routing","Media suite 41/41","SIM","PASS"),
("RG10","Movie/song clarification","Media suite","SIM","PASS"),
("RG11","Trailer confirmation","Media suite","SIM","PASS"),
("RG12","Global interfaces","Dock + Assistant tested; gadget/PLEXLA weather not","SIM","PARTIAL"),
("RG13","No HTTP 400 regression","Command suites","SIM","PASS"),
("RG14","AutoSync preserved","No change","SRC","PASS"),
("RG15","ADS profiles preserved","Gate A 59 checks","SIM","PASS"),
("RG16","Infrastructure preserved","No change","SRC","PASS"),
]
COL={"PASS":GREEN,"PARTIAL":AMBER}
rows=[[Paragraph("<b>ID</b>",Tiny),Paragraph("<b>Test</b>",Tiny),Paragraph("<b>Actual / evidence</b>",Tiny),Paragraph("<b>Env</b>",Tiny),Paragraph("<b>Result</b>",Tiny)]]
for mid,req,act,env,st in M:
    rows.append([Paragraph(f"<b>{mid}</b>",Tiny),Paragraph(req,Tiny),Paragraph(act,Tiny),Paragraph(env,Tiny),
                 Paragraph(f"<b>{st}</b>",S("s",fontSize=6.1,leading=7.8,textColor=COL[st]))])
mt2=Table(rows,colWidths=[13*mm,50*mm,W-108*mm,13*mm,18*mm],repeatRows=1)
mt2.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.28,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),
 ("TOPPADDING",(0,0),(-1,-1),2.2),("BOTTOMPADDING",(0,0),(-1,-1),2.2),("LEFTPADDING",(0,0),(-1,-1),3),("RIGHTPADDING",(0,0),(-1,-1),3),
 ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#FAFBFC")])]))
story.append(mt2); story.append(Spacer(1,4))
cnt=Counter(x[4] for x in M); assert len(M)==68,len(M)
sr=[["Classification","Count"],["PASS",str(cnt["PASS"])],["PARTIAL",str(cnt["PARTIAL"])],["FAIL",str(cnt["FAIL"])],["Total",str(sum(cnt.values()))]]
st=Table([[cell(f"<b>{a}</b>",Tiny),cell(f"<b>{b}</b>",Tiny)] for a,b in sr],colWidths=[64*mm,18*mm])
st.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("GRID",(0,0),(-1,-1),0.35,LINE),("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3)]))
story.append(KeepTogether([Paragraph("N.1 — Reconciliation",H3),st,Paragraph("All 68 tests reconciled; no FAIL. PASS means runtime fixture evidence unless marked SRC.",Small)]))

# O
story.append(PageBreak())
section("O","End-to-end scenarios")
o=[["Scenario","Result"],
 ["1 · Local weather","PASS — device fix, real-shape Open-Meteo fixture, Ajman answer"],
 ["2 · Explicit Dubai","PASS — Dubai overrides device; gadget untouched"],
 ["3 · Navigate from Home","PASS — destination, origin, route, display, “has started”"],
 ["4 · Destination ambiguity","PASS — clarification survived navigation and resumed"],
 ["5 · Permission denied","PASS — explanation + starting-location request, no fabrication"],
 ["6 · Routing failure","PASS — failure reported, no start claim"],
 ["7 · Media regression","PASS — 41/41 media checks"],
 ["8 · Global Sini","PASS — dock and Assistant page use one handler"]]
ot=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in o],colWidths=[52*mm,W-52*mm])
ot.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(ot)

# P
section("P","Audio and identity regression")
story.append(P("The 24-check lifecycle suite passes: activation on genuine readiness, one descending terminal sound, error only for genuine faults, "
 "late callbacks ignored. Weather/navigation replies use normal completion, so a successful route or forecast produces the descending chime and "
 "clarifications are not errors. Identity remains Sini.",Body))
shot("ga04r1-audio-settings-1180x919.png","Figure 9 — Existing SINI audio feedback settings preserved.")

# Q
section("Q","Media regression")
story.append(P("The Stage 02B suite passes 41/41 after this revision: PLEXLA-first movie routing, movie/song, year and edition clarification, "
 "trailer confirmation, handoff and controls. Weather/navigation interception runs before media parsing and does not match play requests.",Body))

# R
story.append(PageBreak())
section("R","Security and privacy")
r=[["Aspect","Result"],["Coordinates persisted","Session memory only; never localStorage/Supabase/account"],
 ["Cross-device location","Not shared; each browser resolves its own"],
 ["Permission","Checked first; denied never re-prompted"],
 ["AI provider","Receives no precise coordinates; weather text is generated locally from provider data"],
 ["External calls","Existing Nominatim / Open-Meteo / OSRM only"],
 ["Navigation handoff","No external URL is generated by AI; Google Maps uses coordinates only on explicit request"],
 ["Infrastructure","Unchanged"]]
rt=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in r],colWidths=[46*mm,W-46*mm])
rt.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(rt)

# S
section("S","ADS verification")
story.append(P("Weather and navigation replies were exercised at the Tesla Compact reference (1180×919) and mobile portrait (390×844). The dock, map "
 "and HUD do not introduce horizontal overflow; the GPS controls remain reachable. Physical Tesla verification is not claimed.",Small))
srows=[["Viewport","Result"],["1180×919","PASS — dock, map, HUD, reply"],["390×844","PASS — full-width panel"],
 ["1920×1080 / 1920×1079 / 1920×1140","PASS — prior Gate A 59-check suite"],["768×1024 / 1024×768 / 844×390","PASS — prior suite"]]
st=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in srows],colWidths=[55*mm,W-55*mm])
st.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(st)

# T
section("T","Modified files and dependencies")
trows=[["File","Change"],["website/src/main.js","Location service; weather intent + provider; navigation intents; pending nav; route result; reply gating"],
 ["website/index.html","main.js v54"],["tests/ga04r1-location-test.mjs","New: 33 checks"],["tests/ga04r1-evidence.mjs","New: screenshots"],
 ["tests/live-deployment-test.mjs","v54"],["Deleted","None"],
 ["Dependencies","Existing Nominatim, Open-Meteo and OSRM; no new service or cost"]]
tt3=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in trows],colWidths=[58*mm,W-58*mm])
tt3.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(tt3)

# U
section("U","Git and deployment")
u=[["Item","Value"],["Baseline","d63be60"],["Recovery tag","gate-a0.4-r1-baseline"],["Implementation","09f41b8"],
 ["Release tag","gate-a0.4-r1"],["Deployed","main.js v54 · PLEXLA v30"],["Live check","v54 served; production endpoint; identity Sinistero"]]
ut=Table([[cell(f"<b>{a}</b>",Tiny),cell(b,Tiny)] for a,b in u],colWidths=[42*mm,W-42*mm])
ut.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),SOFT),("LINEBELOW",(0,0),(-1,-1),0.3,LINE),("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),3.2),("BOTTOMPADDING",(0,0),(-1,-1),3.2)]))
story.append(ut)

# V
section("V","Provider dependencies")
story.append(P("No backend change is needed. Weather and routing rely on the public services the application already used; Nominatim asks for a "
 "descriptive User-Agent under heavy use, which is a usage-policy consideration rather than a new dependency. Spot/Brave style integrations were "
 "not added. Future traffic or turn-by-turn engines remain outside this revision.",Body))

# W
story.append(PageBreak())
section("W","Owner acceptance checklist")
story.append(P("MAIN PC — Browser (signed in, location allowed)",H3))
for x in ["Refresh to main.js v54. Open Sini and ask “What's the weather today?” — confirm the location, temperature and high/low are real.",
 "Ask “What's the weather in Dubai?” — confirm Dubai replaces your location and the weather gadget keeps its own setting.",
 "Ask “Navigate me to Mall of the Emirates.” — confirm the search result, the route line, distance/time, and that “has started” only appears when the HUD starts.",
 "Ask “Find Mall of the Emirates.” — confirm the marker appears without a route claim.",
 "Ask “How far is my destination?” and “Cancel navigation.”",
 "Deny location in the browser and ask for local weather — confirm Sini asks for a city and invents nothing.",
 "Ask “Play Interstellar in PLEXLA.” — confirm media behaviour is unchanged."]:
    story.append(B(x))
story.append(P("TESLA — Vehicle browser",H3))
for x in ["Repeat one weather and one navigation request in Compact and fullscreen; confirm the dock does not cover map controls.",
 "Confirm real GPS permission behaves correctly and the route matches the car's position."]:
    story.append(B(x))
story.append(P("MOBILE PHONE",H3))
for x in ["Confirm device-specific location is used (not the car's), and that the panel is usable in portrait."]:
    story.append(B(x))

# X
section("X","Known limitations")
for x in ["<b>All external weather, geocoding and routing evidence is simulated.</b> No live Open-Meteo, Nominatim or OSRM request was made in this environment.",
 "<b>Physical GPS and Tesla behaviour are unverified.</b>",
 "<b>Low-accuracy and stale-fix rejection policies are implemented but not simulated</b> beyond the last-known label.",
 "<b>Duplicate/stale command stress and late async completion after cancel were reasoned, not stress-tested.</b>",
 "<b>Weather by voice was not separately run</b>; typed and spoken share the handler and the audio suite covers the lifecycle.",
 "<b>Weather on the home gadget and inside PLEXLA was not re-tested for the new handler</b>; the gadget itself is unchanged.",
 "<b>Google Maps handoff was not executed</b> to avoid leaving the test browser.",
 "<b>No wake word exists.</b>"]:
    story.append(B(x))

# Y
story.append(PageBreak())
section("Y","Final gate status")
box=Table([[Paragraph("<b>IMPLEMENTED AND DEPLOYED — AWAITING OWNER ACCEPTANCE AND REAL-SERVICE VERIFICATION</b><br/><br/>"
 "Stage 02B.1 is live at main.js v54. Weather now uses the device's authorised location (or an explicit city), and navigation resolves the "
 "destination, obtains an origin, calculates and displays a route, and reports only what actually happened. The 68-test matrix is reconciled with "
 "0 FAIL. All external-service evidence is fixture-based; physical devices, live providers and stress cases remain owner verification. No backend, "
 "credential or media infrastructure changed, and no wake-word feature was added.",S("y",fontSize=9,leading=13.4))]],colWidths=[W])
box.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),colors.HexColor("#EEF6F1")),("BOX",(0,0),(-1,-1),1,colors.HexColor("#9CC9AE")),
 ("LEFTPADDING",(0,0),(-1,-1),10),("RIGHTPADDING",(0,0),(-1,-1),10),("TOPPADDING",(0,0),(-1,-1),10),("BOTTOMPADDING",(0,0),(-1,-1),10)]))
story.append(box); story.append(Spacer(1,4))
story.append(P("Stage 02B.1 ends here. Stage 02C (“Hey, Sini!”) and Stage 03 remain unauthorized until explicit owner approval.",Body))

doc.build(story,canvasmaker=NC)
print("WROTE",OUT,os.path.getsize(OUT))
