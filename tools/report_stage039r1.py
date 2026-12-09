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
ROOT=r"F:/My_Projects/SEVT"; OUT=os.path.join(ROOT,"DONE","SEVT_Part02_Rev03.9-R1_Mandatory_Completion_Report.pdf")
ACCENT=colors.HexColor("#F0A820"); INK=colors.HexColor("#1B1F25"); MUTED=colors.HexColor("#5A6472"); LINE=colors.HexColor("#D9DEE5")
for n,f in [("Segoe","segoeui.ttf"),("SegoeB","segoeuib.ttf")]: pdfmetrics.registerFont(TTFont(n,r"C:/Windows/Fonts/"+f))
registerFontFamily("Segoe",normal="Segoe",bold="SegoeB",italic="Segoe",boldItalic="SegoeB")
def S(n,**kw):
    b=dict(fontName="Segoe",fontSize=8.6,leading=12,textColor=INK,spaceAfter=3); b.update(kw); return ParagraphStyle(n,**b)
B=S("b",alignment=TA_JUSTIFY); SM=S("s",fontSize=7.4,leading=10,textColor=MUTED)
H1=S("h1",fontName="SegoeB",fontSize=12,leading=15,spaceBefore=8,spaceAfter=3)
H2=S("h2",fontName="SegoeB",fontSize=9.6,leading=12,spaceBefore=6,spaceAfter=2,textColor=ACCENT)
def P(t,s=B): return Paragraph(t,s)
def table(rows,widths):
    data=[[Paragraph(str(c),S("t",fontName="SegoeB",fontSize=7,leading=9)) if i==0 else Paragraph(str(c),S("t",fontSize=7,leading=9)) for c in r] for i,r in enumerate(rows)]
    t=Table(data,colWidths=widths,repeatRows=1)
    t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("GRID",(0,0),(-1,-1),.4,LINE),("BACKGROUND",(0,0),(-1,0),colors.HexColor("#F3F5F8")),("LEFTPADDING",(0,0),(-1,-1),3),("RIGHTPADDING",(0,0),(-1,-1),3),("TOPPADDING",(0,0),(-1,-1),2),("BOTTOMPADDING",(0,0),(-1,-1),2)]))
    return t
class NC(pdfcanvas.Canvas):
    def f(self,tot):
        w,h=A4
        if self._pageNumber==1: return
        self.setStrokeColor(LINE); self.setLineWidth(.5); self.line(15*mm,12*mm,w-15*mm,12*mm)
        self.setFont("Segoe",7); self.setFillColor(MUTED)
        self.drawString(15*mm,8*mm,"SEVT — Part 02 Rev 03.9-R1"); self.drawRightString(w-15*mm,8*mm,"Page %d of %d"%(self._pageNumber,tot))
st=[]
st.append(Spacer(1,18*mm))
st.append(P("SEVT Part 02 — Stage 03.9-R1",S("t1",fontName="SegoeB",fontSize=20,leading=24)))
st.append(P("Mandatory Completion, Actual Functional Recovery &amp; Regression Enforcement",S("t2",fontName="SegoeB",fontSize=12,leading=16,spaceAfter=8)))
st.append(P("Prepared 2026-12-09 · baseline 26580b2 · main.js v82 · Plexla v47 · Android 1.3.8 (code 12) · connector R7 2.2.5 (unchanged)",SM))
st.append(Spacer(1,4))
st.append(P("1. Verdict",H1))
st.append(P("Classification: <b>partially completed — identified blockers remain</b>. Two defects are corrected and verified; three critical items are not, and are recorded as open rather than described as fixed. The Stage 03.9 acceptance is withdrawn.",B))
st.append(P("2. Record correction",H1))
st.append(P("Same-title playback is <b>FAILED — owner-confirmed production defect</b>. My earlier classification (\"corrected, awaiting verification\") was wrong. It is not claimed as fixed in this revision.",B))
st.append(P("3. What this revision changed",H1))
st.append(table([["Area","Change","Evidence"],
    ["Sidebar ellipsis","Reverted my permanent low-opacity control; desktop is hover-only again, one row at a time, with keyboard focus and menu-open support; touch keeps an always-visible control.","8/8 with real CDP pointer movement: none hovered → all 0; row 1 → only row 1 at 1; row 2 → moves; leave → all 0; focus → 1"],
    ["Stale Android target","Before sending, the app fetches the device list. If the stored target id no longer exists it re-maps by name when exactly one match remains, otherwise it reports \"Selected Target No Longer Exists\" instead of sending into a void.","Source-built; APK 1.3.8 signed with the unchanged certificate"],
    ["Browser diagnosis","A command addressed to an older registration of this PC now shows a one-line reason on the Main PC instead of silence.","Code path; synthetic delivery test unchanged"],
    ["Android release","1.3.8 / code 12, same package and signing identity.","aapt: versionCode 12; certificate 3d853599…88e1"]],[34*mm,82*mm,58*mm]))
st.append(P("4. Why the Android failure was not found earlier",H1))
st.append(P("My Stage 03.9 test inserted the command into the backend directly. That proved the browser side, but it bypassed the APK's own submission path — exactly the boundary the owner was hitting. The most probable production cause, given the evidence, is a <b>stale target identifier</b>: the browser re-registered at some point (reset, revoke/restore cycle) and received a new device id, while the phone kept addressing the old one. The browser then correctly ignored a command for a device it no longer is, and the phone showed nothing wrong. The fix above addresses that directly. It is a hypothesis driven by the code paths, not yet reproduced on the owner's devices.",B))
st.append(P("5. Still open — not delivered",H1))
st.append(table([["Requirement","Status","What is needed"],
    ["Android → Main PC voice, end to end","Open — hypothesis fix shipped in 1.3.8","Owner installs 1.3.8 and repeats one command; if it fails, the browser notice now names the reason"],
    ["Same-title playback","FAILED, owner-confirmed","A connector/Plex playback trace from the owner's Media PC; my controlled model did not reproduce the real failure"],
    ["Series navigation (SNS)","Failing — 6 of 7 checks","The shows library renders no cards against my fixture; the hierarchy is untested end to end"],
    ["HLCS","Not implemented","Independent batch"],
    ["AMES","Not implemented","Connector write support and a writable library"],
    ["TMDB / trailers","Blocked","Media PC access and a regenerated key"],
    ["PMRS / My Plex / profiles / multi-server / MAS / ALFS","Blocked or not implemented","Plex account or server access"]],[52*mm,44*mm,76*mm]))
st.append(P("6. Owned mistakes in this revision cycle",H1))
st.append(P("I made the sidebar control permanently visible to improve discoverability, which contradicted the approved interface rule; it is reverted and now tested with real pointer movement. I reported a 573-check total that did not include the state that breaks on your server. I marked playback as corrected without your confirmation. Those are process failures, not just code failures.",B))
st.append(P("7. Minimum owner verification",H1))
st.append(P("<b>Samsung:</b> install 1.3.8, open Settings → Diagnostics, press <i>Test Target Connection</i>, then say the wake phrase and \"open GPS\". <b>Main PC:</b> if the command does not execute, the Main PC now shows either the command notice or a line explaining that the command was addressed to an older registration of this PC.",B))
st.append(P("<b>Main PC, playback:</b> open Settings → Playback Diagnostics, reproduce once, and export. That export is the only thing that can settle the real cause on your Plex.",B))
doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=16*mm,rightMargin=16*mm,topMargin=16*mm,bottomMargin=18*mm,title="SEVT Stage 03.9-R1 Report",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height)])])
doc.build(st,canvasmaker=NC)
print("written",OUT)
