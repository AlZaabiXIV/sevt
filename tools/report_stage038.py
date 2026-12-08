# -*- coding: utf-8 -*-
"""Stage 03.8 — intelligent control, media UX and restoration report."""
import os, json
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.7_Stage03.8_Intelligent_Control_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots", "stage038")
JPG = os.path.join(ROOT, "DONE", "screenshots", "_pdf_s038"); os.makedirs(JPG, exist_ok=True)
RES = {}
_rp = os.path.join(ROOT, "DONE", "stage038-results.json")
if os.path.exists(_rp):
    RES = json.load(open(_rp, encoding="utf-8"))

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
        self.drawString(15*mm,8*mm,"SEVT — Part 02 Rev 03.7 — Stage 03.8")
        self.drawRightString(w-15*mm,8*mm,"Page %d of %d"%(self._pageNumber,tot))
def table(rows,widths):
    data=[[Paragraph(str(c),TinyB) if i==0 else Paragraph(str(c),Tiny) for c in r] for i,r in enumerate(rows)]
    t=Table(data,colWidths=widths,repeatRows=1)
    t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("GRID",(0,0),(-1,-1),.4,LINE),
        ("BACKGROUND",(0,0),(-1,0),colors.HexColor("#F3F5F8")),("LEFTPADDING",(0,0),(-1,-1),3),
        ("RIGHTPADDING",(0,0),(-1,-1),3),("TOPPADDING",(0,0),(-1,-1),2),("BOTTOMPADDING",(0,0),(-1,-1),2)]))
    return t
def shot(name,cap,maxw=168*mm):
    p=os.path.join(SHOTS,name)
    if not os.path.exists(p): return P("[missing figure: %s]"%name,Small)
    im=PILImage.open(p).convert("RGB"); w,h=im.size; sc=min(maxw/(w*mm),1.0)
    jp=os.path.join(JPG,name.replace(".png",".jpg")); im.save(jp,"JPEG",quality=82)
    return KeepTogether([Image(jp,width=w*mm*sc,height=h*mm*sc),P(cap,Cap)])

story=[]; n=[0]
def group(t):
    if story: story.append(PageBreak())
    n[0]+=1
    story.append(Paragraph("PART %02d"%n[0],S("g",fontName="SegoeB",fontSize=8.2,textColor=ACCENT,spaceAfter=1)))
    story.append(Paragraph(t,H1)); story.append(HL(180*mm,ACCENT,1.1)); story.append(Spacer(1,4))
def sec(t,txt):
    story.append(Paragraph(t,H2)); story.append(P(txt))

# Cover
story.append(Spacer(1,24*mm))
story.append(Paragraph("SINISTERO ELECTRIC VEHICLE TOOLS",S("k",fontName="SegoeB",fontSize=9,textColor=ACCENT,spaceAfter=4)))
story.append(Paragraph("SEVT Part 02 — Revision 03.7",S("t1",fontName="SegoeB",fontSize=21,leading=25,spaceAfter=2)))
story.append(Paragraph("Stage 03.8 — Intelligent Application Control, Media Management &amp; Roadmap Completion",S("t2",fontName="SegoeB",fontSize=12.2,leading=16,spaceAfter=8)))
story.append(HL(180*mm,ACCENT,1.4)); story.append(Spacer(1,6))
story.append(P("This revision fixes the two failures you reported after Stage 03.7 — the same movie refusing to replay until another title was opened, and the assistant answering with a plot summary instead of playing the film — and then extends the parts of Plexla you touch every day: Continue Watching, playback history, Picture-in-Picture and the car keyboard.",Body))
story.append(Spacer(1,6))
story.append(table([["Item","Value"],
    ["Report","SEVT Part 02 Rev 03.7 — Stage 03.8"],
    ["Prepared","2026-12-09"],
    ["Baseline","stage03.8-baseline (025d82e) · previous release stage03.7-complete"],
    ["Website","main.js v80 · ai-hub.js v4 · Plexla v44"],
    ["Android","v1.3.7 unchanged — no Android source change this stage, so no new APK was invented"],
    ["Connector","R6 2.2.4 unchanged — no connector code change, so no R7"],
    ["Status","Stopped for owner review"]],[112*mm,68*mm]))
story.append(Spacer(1,8))
story.append(P("Honesty statement: TMDB, the Media PC, PMRS, My Plex, Plex Home profiles and multiple servers were not reachable and are reported as blocked. HLCS and AMES were not implemented in this revision; that is stated plainly rather than papered over with a decorative interface. Physical Samsung and Tesla verification was not performed.",Small))

# 01
group("Executive summary")
sec("The replay failure", "Reproduced with the controlled harness. The player retried a refused stream in a loop with no bound, no new session and no message: the owner saw a spinner forever. It now makes at most three attempts, each with a fresh session id, releases the previous Plex transcode session when the player closes, and after the third attempt shows a real message with Retry and Close. Ten consecutive open/close cycles — alternating Escape, Back and Stop — all play and close cleanly.")
sec("The assistant failure", "The Plexla assistant had a narrow pattern match: <b>play &lt;title&gt;</b> with nothing after it. Any natural wording fell through to the language model, which answered with a synopsis because it cannot click. A deterministic media fast path now runs before the model: it strips filler, scores titles from the real library search, resolves one title, plays it and says so; ambiguity and unknown titles are reported honestly.")
sec("Media experience", "Continue Watching now carries the same central Play control as any poster and resumes directly. Watch Trailer works from Continue Watching — the contextual menu is asynchronous and the row could be re-rendered before the trailer request, so the trailer now resolves identity from the item rather than the stale element. Playback history follows your thresholds exactly: more than ten seconds for Continue Watching, more than twenty for Recently Played, with the exact boundaries asserted.")
sec("Picture-in-Picture", "Entering PiP no longer leaves the full-screen player sitting on top. The player steps aside, a compact restore chip appears, the library is usable, and one logical session keeps playing; returning restores the same position.")
sec("Keyboard", "On a vehicle or coarse-pointer device, a searchable selector opens in browsing mode: the list is usable, no editable field is focused and the car keyboard stays closed. Search is an explicit button; Done releases focus. Desktop behaviour is unchanged.")

# 02
group("Actual baseline and recovery checkpoint")
sec("Recorded before any edit", "Commit <b>025d82e</b>, tag <b>stage03.7-complete</b>, recovery tag <b>stage03.8-baseline</b>. Deployed at that moment: main.js v79, Plexla v43, ai-hub.js v3, Android 1.3.7 (code 11), connector R6 2.2.4, migrations through 0026.")
story.append(table([["Component","Before","After"],
    ["Website shell","main.js v79","v80"],
    ["AI Hub module","v3","v4"],
    ["Plexla","v43","v44"],
    ["Android","1.3.7 / code 11","unchanged"],
    ["Connector","R6 2.2.4","unchanged"]],[56*mm,62*mm,62*mm]))

# 03
group("Requirements, regression matrix and evidence classes")
sec("Register", "docs/MASTER_REQUIREMENTS_REGISTER.json is updated with this stage's entries. Each row carries status, evidence and blocker. Requirements that could not be advanced name the prerequisite.")
sec("Evidence classes used here", "Source inspection; compilation; controlled browser behaviour with a stub connector and real HLS video; live backend RPC; package inspection. Nothing in this report upgrades controlled evidence into live-provider or physical evidence.")

# 04
group("AVRC methodology")
sec("What changed in the harness", "The replay suite induces a refused transcode to reproduce the owner's stall. The UACS suite types into the real assistant input and measures the real player. The media-UX suite measures history rows, resume position and PiP state. The AKMS suite drives the actual AI Provider picker on a vehicle profile.")
sec("Why this matters", "Each of these could have been 'verified' by reading code. Instead each defect was made to happen, then made to stop happening.")

# 05
group("Reproduced defects and confirmed root causes")
story.append(table([["Defect","Actual cause","Correction"],
    ["Same title will not replay","Fatal HLS network errors called startLoad() forever; no new session, no message, no bound. A stale Plex transcode session could therefore block a replay indefinitely.","Bounded retries (3) each on a new session id, transcode release on close, explicit error with Retry"],
    ["Assistant summarises instead of playing","play <title> required an exact tail; anything else fell through to the chat model, which has no action capability.","Deterministic media fast path with title scoring, ambiguity and failure reporting"],
    ["Trailer missing from Continue Watching","cteActivate returned early when the card element was no longer in the DOM after the asynchronous menu.","Resolve identity from the item and fall back to a live anchor"],
    ["No central Play on Continue Watching","Deck tiles never rendered the play affordance.","Central Play added to deck tiles with hover and touch behaviour"],
    ["PiP leaves the full player on screen","No PiP handling existed; the native event was ignored.","PiP presentation mode, restore chip, one session preserved"],
    ["Keyboard covers the selector","Searchable selectors focused their input on open.","AKMS browsing mode with explicit Search and Done"]],[38*mm,70*mm,64*mm]))

# 06
group("Same-title playback restoration")
sec("Stream lifecycle", "openPlayer creates one logical session with a unique id. beginPlayback starts the stream; a retry is a new attempt with a new id, never a reuse. closePlayer pauses, destroys the HLS instance, clears the source, hides the error, releases the Plex transcode session and clears the reference. Escape, Back and Stop all route to that one close path, and Escape still yields to native fullscreen exit first.")
sec("Bounded recovery", "Two retries after the first failure, then a visible panel: “Playback could not start — the media server refused or dropped this stream. Retry starts a new playback session.” Retry is a user action, not a loop.")
story.append(table([["Check","Observation"],
    ["Ten cycles (Escape/Back/Stop)","10/10 played and closed cleanly"],
    ["Escape then immediate replay","fixed overlay, decoded 480×270, advancing"],
    ["Rapid triple Play click","one player element, one playing session"],
    ["Two refused transcodes","recovered on the third attempt, no error shown"],
    ["Permanent refusal","error panel visible, Retry present, no spin"],
    ["Orphaned audio","none after closure"]],[62*mm,110*mm]))

# 07
group("Universal AI Control")
sec("Fast path, not a chatbot", "The assistant recognises play intent, normalises the request, searches the authorised library, scores each candidate by exact title, prefix, containment and token coverage, and requires a minimum score. One clear winner plays. Several equally strong matches produce a short clarification with years. No match produces an honest search failure. Information questions never start playback.")
sec("Context", "The last played or resolved item is remembered, so “play it again” and “play it from the beginning” work without repeating the title.")
story.append(table([["Spoken request","Result"],
    ["play World War Z","movie plays, acknowledgement names it"],
    ["watch the movie world war z for me","filler stripped, same movie plays"],
    ["play it again","replays the last title"],
    ["what is World War Z about?","no playback, information answer"],
    ["play a movie that does not exist","reports that it is not in the authorised libraries"],
    ["pause / resume / stop","act on the real session"]],[62*mm,110*mm]))

# 08
group("Adaptive keyboard management")
sec("Browsing first", "With a vehicle device type or a coarse pointer, the AI Provider picker opens without focusing its search field. A Search button sits above the list; the list itself is immediately scrollable and selectable. Search reveals and focuses the field; Done blurs it, keeps the query and returns focus to the list. Closing releases focus.")
sec("Desktop unchanged", "In standard mode the field is focused on open exactly as before, so typing on the Main PC is not degraded. The mode is a device-local setting under Settings → Display → Keyboard management.")
story.append(table([["Check","Observation"],
    ["Picker opens","input hidden, nothing focused, 68 items browsable"],
    ["Search pressed","input visible and focused, Done visible"],
    ["Typing","list filters to DeepSeek matches"],
    ["Done","input hidden, focus released, query kept"],
    ["Close","overlay removed, no stale input focus"],
    ["Standard mode","input focused on open"]],[62*mm,110*mm]))

# 09
group("Continue Watching, history and PiP")
sec("One action contract", "Continue Watching tiles now expose the same central Play control. Clicking it resumes at the saved position with no Resume/Start Over prompt. Watch Trailer resolves from the item, so the asynchronous contextual menu cannot lose the tile.")
sec("History thresholds", "Genuine viewing is accumulated only while the media is playing, not paused and not seeking; a throttled tab or a seek jump does not count. Continue Watching requires strictly more than 10,000 ms; Recently Played requires strictly more than 20,000 ms. A short look creates no row at all. An existing 45-minute resume position is never reset by a five-second look, because the session is only written when it qualifies or when progress already existed.")
story.append(table([["Measured","Result"],
    ["9999 / 10000 / 10001 ms","no / no / yes (Continue Watching)"],
    ["19999 / 20000 / 20001 ms","no / no / yes (Recently Played)"],
    ["Five-second look","no history row, no Continue Watching card"],
    ["Twelve seconds","resume entry at 10.9 s, last-played stamp unchanged"],
    ["Central Play","resumed at 11.6 s, no dialog"],
    ["PiP","player stepped aside, chip shown, time advanced 12.6→13.9 s"],
    ["Return","same session, 14.7 s, chip removed"]],[62*mm,110*mm]))

# 10
group("Trailers and TMDB")
sec("Status: blocked, unchanged", "No TMDB credential and no Media PC were reachable. The secure provider interface, the error vocabulary and the cache-invalidation rules from the earlier stages remain in place, but no genuine TMDB authentication or official trailer playback is claimed. The tray, the player and the controlled-source playback were re-verified; those are not a substitute.")

# 11
group("PMRS, My Plex, profiles, servers")
sec("Status: blocked", "These require an authorised Plex account and server. No linking interface, migration preview or profile picker was shipped this stage, because shipping one that cannot read real data would be the decorative failure the directive forbids. The historical import script was audited in the previous stage and remains unexecuted.")
sec("What is ready", "The distinction between BRS (preferences), PMRS (Plex state) and a native server backup is documented, and the application already scopes media state by account and server id, which is the foundation a migration needs.")

# 12
group("MAS and ALFS")
sec("Status: not advanced", "Connector availability remains the R6 implementation. Storage-source monitoring, automatic recovery and availability filters were not built, because there is no Media PC storage to observe and no library index to filter against. Library-wide filtering and sorting from Stage 03.4-R3 are unchanged and still pass their suites.")

# 13
group("Security")
sec("Protected this stage", "The durable sign-in rate limiter from the previous stage is exercised in the regression run. Command routing isolation, forged acknowledgement rejection and the gateway destination policy are unchanged. No credential was added to any client, log or screenshot; the TMDB credential remains unset.")
sec("New surface reviewed", "The media fast path only calls the authorised connector search and only calls openPlayer with an item returned by that search. It cannot open an arbitrary URL or execute a model-provided action.")

# 14
group("Historical protection")
sec("Not regressed", "The complete historical suite ran, including live ITDM. Playback, trailers without flicker, presence, acknowledgements, the AI Hub, backup and restore, dashboard, GPS, assistant movement, USS and ADS retain their gates. The player rework was checked against the UMSS, cinematic and Plexla suites before the full run.")

# 15
group("Complete regression results")
rows=[["Suite","Checks","Result"]]
for r in RES.get("suites", []):
    rows.append([r.get("file",""), str(r.get("total","")), "FAIL" if r.get("failed") else "PASS"])
rows.append(["TOTAL", str(RES.get("total","")), str(RES.get("failed",""))+" FAIL"])
story.append(table(rows,[94*mm,22*mm,30*mm]))
sec("Behavioural additions", "The Stage 03.8 suites are included in the runner: replay (8 checks), UACS (10), media UX (12) and AKMS (8). Each writes its own JSON with per-check observations beside this report.")
sec("Not covered", "TMDB, the Media PC, physical Samsung, physical Tesla and Plex account data. Each is reported as blocked, never as passing.")

# 16
group("Release artifacts and deployment")
story.append(table([["Artifact","State"],
    ["Website","main.js v80 · ai-hub.js v4 · Plexla v44"],
    ["Android","unchanged at 1.3.7 (code 11); no source change, so no new package"],
    ["Connector","unchanged at R6 2.2.4; no code change, so no new package"],
    ["Migrations","0026 auth rate limiting (applied previously)"],
    ["Deployment","verified from the live site after push"]],[54*mm,118*mm]))

# 17
group("Screenshots")
sec("Accuracy", "Captured from the running application. The Continue Watching, PiP and AKMS figures come from the controlled harness; the viewport figures are simulated Tesla sizes, not physical vehicle captures.")
story.append(P("Continue Watching — central Play",H3)); story.append(shot("cw-central-play.png","Continue Watching tile with the premium central Play control after the PHMS change."))
story.append(P("Continue Watching — Watch Trailer",H3)); story.append(shot("cw-trailer.png","Cinematic window opened from the Continue Watching contextual menu."))
story.append(P("Picture-in-Picture",H3)); story.append(shot("pip-browsing.png","The full player stepped aside, restore chip visible, library usable while playback continues."))
story.append(P("Keyboard management (vehicle)",H3)); story.append(shot("akms-browse-1920x1140.png","Provider picker opened in browsing mode at 1920×1140; the search field is not focused."))
story.append(P("Replay recovery",H3)); story.append(shot("replay-recovered.png","Same title playing again after a refused transcode, recovered automatically."))
story.append(shot("replay-failure.png","Permanent failure shows an actionable panel with Retry instead of an endless spinner."))

# 18
group("Remaining blockers")
story.append(table([["Area","Blocker","Closes it"],
    ["TMDB / official trailers","Media PC unreachable, no key","Install R6, enter the key locally, run the provider test"],
    ["PMRS / My Plex / profiles","No Plex account access","Authorised read-only Plex access"],
    ["Multiple servers","One authorised server","A second server"],
    ["HLCS","Not implemented this revision","Dedicated workstream with a real multi-library server"],
    ["AMES","Not implemented this revision","Writable test library and server-side metadata support"],
    ["MAS monitoring and filters","No storage to observe, no library index","Media PC with removable storage"],
    ["Private AI","Gateway must not reach private networks","Authenticated tunnel endpoint"],
    ["Silent Android update","Platform policy on the owner's device","Physical Samsung observation"]],[38*mm,62*mm,80*mm]))

# 19
group("Device instructions and acceptance checklist")
story.append(table([["Device","Steps"],
    ["Main PC","Play a movie, press Escape, play it again — it must reopen immediately. Then right-click a Continue Watching card and choose Watch Trailer. Ask the assistant “play World War Z” in Plexla and confirm the film starts, not a summary. Open Settings → Display → Keyboard management to review the mode."],
    ["Samsung","Open the AI Provider picker in SEVT: the keyboard must stay closed until Search is pressed. Check the target still shows online while the Main PC browser is open."],
    ["Media PC","When convenient, install R6 and enter the regenerated TMDB key locally; that is the only remaining step for real trailers."],
    ["Tesla","While parked: open Plexla, play a movie, tap the video's three-dot menu, choose Picture in Picture, browse the library, then Return to player."]],[24*mm,156*mm]))
for line in [
  "1. Main PC — replay the same movie ten times, including after Escape.",
  "2. Main PC — ask the assistant to play a film by name.",
  "3. Main PC — Continue Watching: central Play resumes without a prompt.",
  "4. Main PC — Watch Trailer from Continue Watching opens once.",
  "5. Main PC — PiP: browse while the film continues, then restore.",
  "6. Samsung — provider picker on the car/Tesla browser: no keyboard until Search.",
]:
    story.append(P(line, Body))

# 20
group("Final verdict")
sec("Delivered and demonstrated", "Same-title replay with bounded recovery; deterministic voice control that plays media; Continue Watching central Play, direct resume and trailer action; exact playback-history thresholds with history protection; Picture-in-Picture that frees the interface; on-demand keyboard for vehicle browsers.")
sec("Not delivered", "HLCS (library hiding, dedicated rows, Home reordering) and AMES (metadata and artwork editor) were not implemented in this revision. TMDB, PMRS, My Plex, profiles, multiple servers, MAS monitoring and availability filters remain blocked by access, not by choice.")
sec("Classification", "Implemented, built and behaviourally demonstrated: replay, UACS, Continue Watching, PHMS, PiP, AKMS. Unchanged: Android and connector. Blocked: the list above.")
sec("Stop", "Stage 03.8 stops here for the owner's consolidated review.")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=15*mm,rightMargin=15*mm,topMargin=14*mm,bottomMargin=16*mm,title="SEVT Stage 03.8 Report",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height)])])
doc.build(story,canvasmaker=NC)
print("written",OUT,"groups",n[0])
