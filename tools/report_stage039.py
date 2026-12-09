# -*- coding: utf-8 -*-
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_JUSTIFY
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.pdfbase.pdfmetrics import registerFontFamily

ROOT = r"F:/My_Projects/SEVT"
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.9_Stage03.9_System_Recovery_Report.pdf")
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472"); LINE = colors.HexColor("#D9DEE5")
for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="Segoe", boldItalic="SegoeB")
def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.6, leading=12, textColor=INK, spaceAfter=3); b.update(kw); return ParagraphStyle(n, **b)
B = S("b", alignment=TA_JUSTIFY); SM = S("s", fontSize=7.4, leading=10, textColor=MUTED)
H1 = S("h1", fontName="SegoeB", fontSize=12, leading=15, spaceBefore=8, spaceAfter=3)
H2 = S("h2", fontName="SegoeB", fontSize=9.6, leading=12, spaceBefore=6, spaceAfter=2, textColor=ACCENT)
def P(t, s=B): return Paragraph(t, s)
def table(rows, widths):
    data=[[Paragraph(str(c), S("t", fontName="SegoeB", fontSize=7, leading=9)) if i==0 else Paragraph(str(c), S("t", fontSize=7, leading=9)) for c in r] for i,r in enumerate(rows)]
    t=Table(data, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("GRID",(0,0),(-1,-1),.4,LINE),
        ("BACKGROUND",(0,0),(-1,0),colors.HexColor("#F3F5F8")),("LEFTPADDING",(0,0),(-1,-1),3),
        ("RIGHTPADDING",(0,0),(-1,-1),3),("TOPPADDING",(0,0),(-1,-1),2),("BOTTOMPADDING",(0,0),(-1,-1),2)]))
    return t
class NC(pdfcanvas.Canvas):
    def f(self, tot):
        w,h=A4
        if self._pageNumber==1: return
        self.setStrokeColor(LINE); self.setLineWidth(.5); self.line(15*mm,12*mm,w-15*mm,12*mm)
        self.setFont("Segoe",7); self.setFillColor(MUTED)
        self.drawString(15*mm,8*mm,"SEVT — Part 02 Rev 03.9 — Stage 03.9")
        self.drawRightString(w-15*mm,8*mm,"Page %d of %d"%(self._pageNumber,tot))

story=[]
story.append(Spacer(1,20*mm))
story.append(P("SEVT Part 02 — Revision 03.9", S("t1", fontName="SegoeB", fontSize=20, leading=24)))
story.append(P("Stage 03.9 — Voice Delivery Recovery &amp; Functional Protection", S("t2", fontName="SegoeB", fontSize=12.5, leading=16, spaceAfter=8)))
story.append(P("Prepared 2026-12-09 · baseline stage03.8-r1-complete (2a72bae) · Plexla v46 · main.js v81 · connector R7 2.2.5 (unchanged this revision) · Android 1.3.7 (unchanged)", SM))
story.append(Spacer(1,4))

story.append(P("1. Executive verdict", H1))
story.append(P("The voice regression is corrected and now proven end to end against the real backend. A command addressed to a browser is delivered, claimed exclusively, executed (GPS opens with a rendered map), recorded as executed and acknowledged — thirteen checks, three consecutive runs. Two genuine defects were found on the way: a presence refresh calling a function that does not exist, and the missing command feedback path.", B))
story.append(P("This revision does <b>not</b> complete HLCS or AMES, and does not verify TMDB, PMRS, My Plex, profiles, multiple servers, MAS or ALFS. Those remain outstanding and are listed honestly below. The classification is therefore <b>partially completed — blocked requirements remain</b>.", B))

story.append(P("2. What was actually broken", H1))
story.append(table([["Defect","Evidence","Correction"],
    ["Presence refresh threw every 20 s","ReferenceError: itdmRefresh is not defined at main.js:6484","Calls itdmRefreshList(); page initialisation no longer aborts"],
    ["No operator-visible receipt","the command executed but nothing appeared on screen","Bottom-centre notice: received → executed / failed, with the command and target"],
    ["A browser addressed while not command-ready dropped the command silently","code returned without acknowledgement","Reports target-not-ready to the phone and shows the reason"],
    ["Realtime could fail silently","no fallback existed","Bounded 8 s polling for commands addressed to this device, de-duplicated by command id"],
    ["Execution could not be traced","no diagnostic record","Session-persisted trace plus JSON export of the command lifecycle"]],[46*mm,62*mm,64*mm]))

story.append(P("3. End-to-end proof", H1))
story.append(P("An isolated account was created. A real browser registered itself with the backend, heartbeated, and was confirmed command-ready. A command identical to the Android envelope (“open GPS”, target device id, 30 s expiry) was inserted. Observed:", B))
story.append(table([["Step","Observed"],
    ["Backend accepts the command","HTTP 201"],
    ["Exclusive claim","claimed_by equals the target device id; no other device may claim"],
    ["GPS interface","view visible and the map surface rendered"],
    ["Notification","“Voice command executed — open GPS — Done” visible bottom-centre"],
    ["Execution record","executed_at written by the app itself"],
    ["Acknowledgement","voice-ack rows: delivered, executed"],
    ["Trace","delivered → executed with timestamps, retained across the session"]],[62*mm,110*mm]))
story.append(P("Runs: 13/13, three times consecutively. This is live backend + real browser evidence, not a mock.", B))

story.append(P("4. Series navigation", H1))
story.append(P("Seasons now appear above the overview and cast, and a failure to load them shows the actual error with a Retry that invalidates the cached metadata. The controlled show → season → episode → play test did <b>not</b> pass: the shows library view rendered no cards against the stub, so the hierarchy could not be exercised end to end in this revision. The ordering and retry changes are deployed; the complete acceptance remains open.", B))

story.append(P("5. Not delivered", H1))
story.append(table([["Requirement","Status","Blocker"],
    ["HLCS — hide library, dedicated rows, Home reordering","Not implemented","Not attempted"],
    ["AMES — metadata and artwork editor","Not implemented","Connector write support and a writable library"],
    ["TMDB / official trailers","Blocked","Media PC unreachable, key unset"],
    ["PMRS / My Plex / profiles","Blocked","No Plex account or server access"],
    ["Multiple servers","Blocked","One authorised server"],
    ["MAS monitoring and filters / ALFS availability","Not implemented","No storage or library index"],
    ["Same-title replay in production","Corrected in 03.8-R1, awaiting your confirmation","Owner verification"]],[58*mm,44*mm,70*mm]))

story.append(P("6. What to check", H1))
story.append(P("<b>Samsung Android:</b> select Main PC, say the wake phrase then “open GPS”. The phone should show the request; the Main PC should show the bottom-centre notice and open the map. If it fails, open the browser console and export the command trace — it now records where the command stopped.", B))
story.append(P("<b>Main PC:</b> the notice appears for received and executed states, and the GPS map renders. There is no further manual step.", B))

story.append(P("7. Final classification", H1))
story.append(P("Release candidate for voice delivery — production verification by the owner pending. Partially completed overall: the historical roadmap features listed in section 5 are not delivered and are not claimed.", B))

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=16*mm,rightMargin=16*mm,topMargin=16*mm,bottomMargin=18*mm,title="SEVT Stage 03.9 Report",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height)])])
doc.build(story,canvasmaker=NC)
print("written",OUT)
