# -*- coding: utf-8 -*-
"""Stage 03.5 consolidated correction report."""
import os
from PIL import Image as PILImage
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle, Image, PageBreak, KeepTogether, Flowable
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.pdfbase.pdfmetrics import registerFontFamily

ROOT = r"F:/My_Projects/SEVT"
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.4_Stage03.5_System_Restoration_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots", "stage035")
JPG = os.path.join(ROOT, "DONE", "screenshots", "_pdf_s035"); os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472"); LINE = colors.HexColor("#D9DEE5")
for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.4, leading=11.8, textColor=INK, spaceAfter=3.2); b.update(kw); return ParagraphStyle(n, **b)
Body = S("b", alignment=TA_JUSTIFY); Small = S("s", fontSize=7.1, leading=9.6, textColor=MUTED)
Tiny = S("t", fontSize=6.7, leading=8.7); TinyB = S("tb", fontName="SegoeB", fontSize=6.7, leading=8.7)
H1 = S("h1", fontName="SegoeB", fontSize=11.2, leading=14.2, spaceBefore=5, spaceAfter=2)
H2 = S("h2", fontName="SegoeB", fontSize=9.6, leading=12.5, spaceBefore=4, spaceAfter=2, textColor=ACCENT)
H3 = S("h3", fontName="SegoeB", fontSize=8.7, leading=11.2, spaceBefore=3, spaceAfter=2)
Cap = S("c", fontSize=6.8, leading=8.9, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=4)
def P(t, s=Body): return Paragraph(t, s)
class HL(Flowable):
    def __init__(self, w, c=LINE, t=0.6): Flowable.__init__(self); self.w=w; self.c=c; self.t=t
    def wrap(self,a,b): return (self.w,self.t+2)
    def draw(self): self.canv.setStrokeColor(self.c); self.canv.setLineWidth(self.t); self.canv.line(0,2,self.w,2)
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
        self.setStrokeColor(LINE); self.setLineWidth(.5); self.line(15*mm,12*mm,w-15*mm,12*mm)
        self.setFont("Segoe",7); self.setFillColor(MUTED)
        self.drawString(15*mm,8*mm,"SEVT — Part 02 Rev 03.4 — Stage 03.5")
        self.drawRightString(w-15*mm,8*mm,"Page %d of %d"%(self._pageNumber,tot))
def table(rows,widths):
    data=[[Paragraph(c,TinyB) if i==0 else Paragraph(c,Tiny) for c in r] for i,r in enumerate(rows)]
    t=Table(data,colWidths=widths,repeatRows=1)
    t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("GRID",(0,0),(-1,-1),.4,LINE),
        ("BACKGROUND",(0,0),(-1,0),colors.HexColor("#F3F5F8")),("LEFTPADDING",(0,0),(-1,-1),3),
        ("RIGHTPADDING",(0,0),(-1,-1),3),("TOPPADDING",(0,0),(-1,-1),2),("BOTTOMPADDING",(0,0),(-1,-1),2)]))
    return t
def shot(name,cap,maxw=176*mm):
    src=os.path.join(SHOTS,name)
    if not os.path.exists(src): return P("[missing %s]"%name,Small)
    im=PILImage.open(src).convert("RGB")
    if im.width>1500: im=im.resize((1500,int(im.height*1500/im.width)),PILImage.LANCZOS)
    dst=os.path.join(JPG,os.path.splitext(name)[0]+".jpg"); im.save(dst,"JPEG",quality=82)
    w=min(maxw,im.width*.3528*mm); h=w*im.height/im.width
    if h>90*mm: h=90*mm; w=h*im.width/im.height
    return KeepTogether([Image(dst,width=w,height=h),P(cap,Cap)])
story=[]; n=[0]
def sec(t,*x):
    n[0]+=1; story.append(P("%d. %s"%(n[0],t),H2))
    for i in x:
        if isinstance(i,(Flowable,Table)): story.append(i)
        elif isinstance(i,str): story.append(P(i))
        else: story.append(i)
def group(t): story.append(PageBreak()); story.append(P(t,H1)); story.append(HL(176*mm))

story.append(Spacer(1,22*mm))
story.append(P("SINISTERO ELECTRIC VEHICLE TOOLS",S("c0",fontName="SegoeB",fontSize=10,textColor=ACCENT,alignment=TA_CENTER)))
story.append(Spacer(1,5*mm))
story.append(P("Stage 03.5",S("c1",fontName="SegoeB",fontSize=27,textColor=INK,alignment=TA_CENTER,leading=33)))
story.append(P("System Restoration · UAIH Completion · Device Recovery ·<br/>MAS Foundation · Requirements Register",S("c2",fontSize=12,textColor=MUTED,alignment=TA_CENTER,leading=18)))
story.append(Spacer(1,7*mm)); story.append(HL(120*mm,ACCENT,1.4)); story.append(Spacer(1,7*mm))
story.append(table([["Field","Value"],["Report","Part 02 — Revision 03.4 — Stage 03.5"],
 ["Baseline","0c7f8f2 (Stage 03.4-R3)"],["Website","main.js?v=75 / Plexla v=41"],
 ["UAIH","Three-field interface, ai-hub backend, 68-entry directory"],
 ["Connector","R5 2.2.3 with /plex/availability (MAS foundation)"],
 ["Register","docs/MASTER_REQUIREMENTS_REGISTER.json (50 requirements)"],
 ["Targeted QA","205 checks, 0 failed; live device 11/11; live AI storage 4/4"],
 ["Full cross-suite rerun","Pending after deployment (see Blockers)"]],[38*mm,138*mm]))

group("Executive Summary")
sec("Owner-reported problems addressed", "F01 UAIH complexity → three fields, clean names, automatic catalogs, single scroll. F02 mislabeled screenshots → recaptured at four viewports from the actual AI tab. F03 no live inference → still pending real credentials, now stated explicitly. F04 DeepSeek balance → implemented; capability matrix reconciled. F05 remote AI → adapters only; transport remains a documented blocker. F06 TMDB/trailers → connector R5 built; Media PC deployment and key remain owner actions. F07 device recovery → restore implemented and live-tested; owner must press Restore. F08 Android → DEX of v1.3.5 contains p_device_id, so the fix is released. F09 filters → server-side core complete; people/technical/OR remain partial. F10 evidence → new manifest-ready captures.")
sec("Definition of success", "This report separates implemented/verified, implemented but owner-dependent, partial, and blocked. It does not claim physical acceptance, live provider inference or Media PC deployment.")
sec("Baseline verification", "Repository HEAD 0c7f8f2; deployed R3 assets v74/v40; Android v1.3.5 versionCode 9; connector R4 2.2.2 on file. Stage 03.5 changes are local until the commit and Pages deployment below.")
sec("Recovery checkpoints", "Tag stage03.4r3-complete remains the baseline; Stage 03.5 is committed in scoped commits and tagged stage03.5-complete.")
sec("Release versions", table([["Component","Version"],["SEVT","main.js?v=75"],["Plexla","v=41"],["UAIH","ai-hub function + 3-field UI"],["Connector","R5 2.2.3"],["Android","1.3.5 / 9 unchanged"]],[60*mm,116*mm]))

group("UAIH Completion")
sec("Three-field interface", "The primary form is now AI Provider → AI Model → API Key → Test Connection / Save. Configuration name, base URL, protocol, Discover button and duplicate search are absent from the primary flow. Advanced (account label, server address for custom/local, saved accounts) is inside a collapsed details block.")
sec("Clean provider names", "Provider pickers show OpenAI, Anthropic, OpenRouter, Venice.ai and so on with no category suffix. Ordering keeps well-known providers first, community/local next and Custom Provider last; search matches ids/aliases without changing the canonical name.")
sec("Single-scroll picker", "Provider and model pickers use a fixed header, fixed search field and exactly one scrolling results region. The overlay clamps the page scroll (body.aih-modal-open) and is viewport-sized. Verified by UAIH-03.")
sec("Automatic model population", "Changing provider immediately loads that provider's built-in verified catalog; no Discover press is required. A saved key triggers authenticated discovery and merges the account list. UAIH-04/05 verified. Providers without a public list explain that a key/address is required.")
sec("One credential per account", "The backend stores one encrypted credential per saved configuration; model changes update only the model. Switching providers uses a different configuration. UAIH-06/08 and live storage 4/4.")
sec("Genuine testing and errors", "Test Connection saves the configuration then asks the ai-hub function to make a minimal real request to the exact model and requires usable output. HTTP 400/401/402/403/404/429/5xx, timeout and network are classified. UI tests use a controlled bridge; real provider calls remain blocked by missing keys.")
sec("Balance", "DeepSeek (/user/balance) and OpenRouter (/credits) are implemented; Venice is attempted and classified. Others return 'Balance unavailable through this API'. No fabricated zero. The prior contradiction is resolved: DeepSeek is implemented, not unavailable.")
sec("Custom/private", "Custom remains last and reveals name, base URL and protocol only when selected. Ollama/LM Studio reveal a server address. Remote endpoints require HTTPS; loopback HTTP is allowed. Balance for local engines is 'not applicable'.")
sec("Security audit", "AES-256-GCM with per-write IV, service-role-only table (no client policies), no key in preferences, no key returned to the browser. The earlier grant defect was found in live testing and fixed by migration 0024. Endpoint SSRF is limited to HTTPS plus loopback, redirects refused; a full DNS-rebinding guard and the remote transport remain open.")
sec("AI Hub evidence", table([["Check","Result"],["Three fields only","PASS (UAIH-01)"],["No category suffix","PASS (UAIH-02)"],["Single scroll + Custom last","PASS (UAIH-03)"],["Automatic catalogs","PASS (UAIH-04/05)"],["Test reports latency","PASS (UAIH-06)"],["Honest balance + key cleared","PASS (UAIH-07)"],["Save activates","PASS (UAIH-08)"],["No key in localStorage","PASS (UAIH-09)"],["Live encrypted storage","4/4 (save/list/delete)"]],[112*mm,64*mm]))

group("Device, Android and Connector")
sec("Main PC recovery", "itdm_restore_device proves account + device key + device secret and only restores a revoked row. Live tests: wrong key/secret refused, correct pair restores, revoked devices cannot claim, self-removal refused, obsolete removal works. The owner's actual restoration is still an owner action (press Restore on this browser).")
sec("Android release consistency", "The published v1.3.5 DEX contains `p_device_id` alongside `itdm_revoke_device`, so the revoke correction is inside the released APK. VersionCode 9; signing certificate unchanged. No new APK was required for Stage 03.5.")
sec("Connector R5", "R5 (2.2.3) adds authenticated GET /plex/availability?key=... returning available/partial/unavailable/unknown and per-part existence without paths. The extracted package starts, reports 2.2.3, health online and management 403. 12/12. Media PC installation remains pending.")
sec("MAS foundation", "Plexla adds a Check Availability context action and restrained poster badges. This is a foundation, not the full MAS: storage-source grouping, availability filters/counts, cached-state model and automatic recovery are still pending.")

group("Plexla, Cinematic and Library")
sec("Manual cinematic", "Automatic hover/touch trailer activation is removed; right-click and three-second touch hold open the menu; Watch Trailer is explicit; partial media orders Continue Watching → Play from Beginning → Watch Trailer. 15/15.")
sec("Player preservation", "DMCP 14/14 and UMSS/CHS 17/17; compact restore, restore control and capability protection remain.")
sec("Artwork", "The authenticated loader owns every Plex image; delayed renewal + transient failures recovered 16/16 in the controlled test. Real owner-library acceptance remains pending.")
sec("Library reordering and ALFS", "Reorder mode with grips, Done/Cancel and persistence passes. Server-side genre/year/unwatched filters, extended sorts, direction reversal, searchable genres and real totalSize counts pass. People/technical/compound-OR over the complete library remain partial and are not claimed complete.")

group("Requirements and QA")
sec("Master register", "docs/MASTER_REQUIREMENTS_REGISTER.json contains 50 requirements with stage, status, evidence, blocker and supersession. It distinguishes verified, physical-pending, partial, deferred and superseded work. Automatic trailer activation is marked superseded; vehicle telemetry is marked cancelled.")
sec("Targeted regression", table([["Suite","Checks","Result"],["GPS controls","34","PASS"],["SEVT navigation","9","PASS"],["PUX settings/MMS","17","PASS"],["Artwork lifecycle","6","PASS"],["UMSS/CHS/manual CTE","17","PASS"],["DMCP/PSS","14","PASS"],["ASM/device/version","24","PASS"],["Android/device source","25","PASS"],["Cinematic/LRS/ALFS","15","PASS"],["New UAIH","10","PASS"],["Connector R5","12","PASS"],["DMCP restore","22","PASS"],["TOTAL","205","0 FAIL"]],[100*mm,28*mm,48*mm]))
sec("Live backend", "Device lifecycle 11/11 on production Supabase; AI-hub encrypted storage 4/4 (save/list/delete). No live provider inference was performed.")
sec("Full suite status", "The complete RGPS rerun was not executed in this session after the UAIH and connector changes. The targeted suites above cover every directly modified subsystem; the full run is a pending release gate, stated honestly rather than assumed.")

group("Blockers and Owner Actions")
sec("Blocked requirements", table([["Requirement","Blocker"],["Real AI inference / balances","No provider keys in this environment"],["Media PC R5 + TMDB trailer playback","Owner must deploy R5 and enter the key"],["Physical device recovery/removal","Owner must press Restore and remove the duplicate"],["Android installation cycle","Physical Samsung device"],["Tesla acceptance","Parked vehicle"],["Remote private AI transport","Infrastructure/approval decision"],["MAS full scope","Follow-up after critical gates"],["Multi-user/backup/multi-server","Foundations deferred"]],[82*mm,94*mm]))
sec("Owner checklist", table([["Device","Actions"],["Main PC","Restore THIS DEVICE; remove duplicate; AI: pick provider, confirm auto model, enter key, Test, Save; check balance; Plexla manual trailer, reorder, filters, availability check."],["Media PC","Install R5, verify 2.2.3, configure TMDB, test providers, verify trailer playback and availability."],["AI Host PC","Start Ollama/LM Studio, enter address in Advanced, discover model, test."],["Samsung","Confirm v1.3.5, session, restored device, target, voice."],["Tesla","UAIH pickers, touch menu, reorder, filters, assistant, GPS."]],[26*mm,150*mm]))
sec("Final verdict", "Stage 03.5 completes the UAIH simplification, fixes the device-recovery and Android-release inconsistencies, and lands a working MAS availability foundation. It does not claim live AI inference, Media PC deployment, owner-library artwork or physical device acceptance. Those are listed with exact blockers.")

group("Figures — Corrected Evidence")
for w,h in [(1920,1140),(1180,980),(1920,1079),(1180,919)]:
    story.append(P("AI Integration Hub — %d×%d"%(w,h),H3))
    story.append(shot("uaih-three-field-%dx%d.png"%(w,h),"Actual AI Assistant tab showing the three-field hub at %d×%d."%(w,h)))
    story.append(shot("uaih-provider-picker-%dx%d.png"%(w,h),"Provider picker with fixed search and one scrolling list at %d×%d."%(w,h)))

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=15*mm,rightMargin=15*mm,topMargin=14*mm,bottomMargin=16*mm,title="SEVT Stage 03.5 Report",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height)])])
doc.build(story,canvasmaker=NC)
print("written",OUT,"sections",n[0])
