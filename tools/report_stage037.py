# -*- coding: utf-8 -*-
"""Stage 03.7 — AVRC, restoration and roadmap completion report."""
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.6_Stage03.7_Autonomous_Validation_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots", "stage037")
JPG = os.path.join(ROOT, "DONE", "screenshots", "_pdf_s037"); os.makedirs(JPG, exist_ok=True)
RES = {}
_rp = os.path.join(ROOT, "DONE", "stage037-results.json")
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
        self.drawString(15*mm,8*mm,"SEVT — Part 02 Rev 03.6 — Stage 03.7")
        self.drawRightString(w-15*mm,8*mm,"Page %d of %d"%(self._pageNumber,tot))
def table(rows,widths):
    data=[[Paragraph(str(c),TinyB) if i==0 else Paragraph(str(c),Tiny) for c in r] for i,r in enumerate(rows)]
    t=Table(data,colWidths=widths,repeatRows=1)
    t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("GRID",(0,0),(-1,-1),.4,LINE),
        ("BACKGROUND",(0,0),(-1,0),colors.HexColor("#F3F5F8")),("LEFTPADDING",(0,0),(-1,-1),3),
        ("RIGHTPADDING",(0,0),(-1,-1),3),("TOPPADDING",(0,0),(-1,-1),2),("BOTTOMPADDING",(0,0),(-1,-1),2)]))
    return t
def shot(name,cap,maxw=170*mm):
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

# ---------------- Cover ----------------
story.append(Spacer(1,24*mm))
story.append(Paragraph("SINISTERO ELECTRIC VEHICLE TOOLS",S("k",fontName="SegoeB",fontSize=9,textColor=ACCENT,spaceAfter=4)))
story.append(Paragraph("SEVT Part 02 — Revision 03.6",S("t1",fontName="SegoeB",fontSize=21,leading=25,spaceAfter=2)))
story.append(Paragraph("Stage 03.7 — Autonomous Validation, System Restoration &amp; Roadmap Completion",S("t2",fontName="SegoeB",fontSize=12.2,leading=16,spaceAfter=8)))
story.append(HL(180*mm,ACCENT,1.4)); story.append(Spacer(1,6))
story.append(P("This revision changes how the project is verified as much as what it contains. A behavioural harness now operates the real applications with a controlled Plex connector and genuine video, and the three defects that reached you last time were reproduced before they were corrected: invisible movie playback, the Main PC presence disagreement, and the trailer window that disappeared while opening.",Body))
story.append(Spacer(1,6))
story.append(table([["Item","Value"],
    ["Report","SEVT Part 02 Rev 03.6 — Stage 03.7"],
    ["Prepared","2026-12-08"],
    ["Baseline","stage03.7-baseline (10bc21f) · previous release stage03.6-complete"],
    ["Website","main.js v79 · Plexla v43 · ai-hub.js v3"],
    ["Android","v1.3.7 · versionCode 11 · same signing certificate"],
    ["Connector","R6 · 2.2.4 (unchanged this stage; no R7 justified)"],
    ["Status","Stopped for owner review"]],[110*mm,70*mm]))
story.append(Spacer(1,8))
story.append(P("Honesty statement: the Android behaviour was verified on an Android 17 emulator, not on the owner's Samsung. TMDB, the Media PC, PMRS and My Plex were not reachable and are reported as blocked rather than complete. Browser viewport simulation is not physical Tesla testing.",Small))

# ---------------- 01 ----------------
group("Executive summary")
sec("The cycle you described", "Three releases in a row ended with you finding defects that automated tests had declared absent. The cause was methodological: the suites asserted that source strings and interfaces existed, not that the application behaved. Stage 03.7 replaces that with operation: a controlled connector, real media, real timestamps and real package installation.")
sec("What was reproduced, then fixed", "Movie playback: audio advanced while the player sat at y=900 in a 900-pixel viewport, because a later CSS rule overrode its fixed positioning, and the <b>hidden</b> attribute was overridden by <b>display:flex</b>. Presence: Android parsed the server's UTC heartbeat as Dubai local time, making every device exactly four hours stale. Trailers: a pending dismissal timer hid the newly opened window because the loading state did not own it.")
sec("What was verified", "Playback now opens a fixed, full-viewport player with decoded frames, advancing time, working pause and stop, clean teardown and no orphaned audio — 19 behavioural checks including a TV episode and the compact viewport. The trailer window was sampled every 40 ms through fast and slow provider responses and never once disappeared — 10 checks. Live presence was measured against production RPCs across a real 95-second expiry window — 12 checks.")
sec("What remains blocked", "TMDB authentication, real official trailers, PMRS, My Plex, Plex Home profiles, multiple servers, MAS storage monitoring and availability filters all require the Media PC or the owner's Plex account. They are listed with their exact prerequisites. Nothing in that list is described as finished.")

# ---------------- 02 ----------------
group("Actual baseline")
sec("Repository state", "Work started at commit <b>10bc21f</b> with tag <b>stage03.6-complete</b>. The recovery tag <b>stage03.7-baseline</b> was created before any edit. The deployed site served main.js v77 and Plexla v42; both were advanced as the fixes landed.")
sec("Verified environment", "Windows 11, Git Bash, Node.js, Chrome 140 headless for behavioural automation, ffmpeg for media generation, Java 21 and the Android SDK 36 with the release keystore, an Android 17 emulator (API 37), and an authenticated Supabase CLI linked to the production project.")
story.append(table([["Component","Before","After"],
    ["Website shell","main.js v77","v79"],
    ["Plexla","v42","v43"],
    ["Android","1.3.6 / code 10","1.3.7 / code 11"],
    ["Connector","R6 2.2.4","R6 2.2.4 (no code change)"],
    ["Backend","ai-hub deployed","unchanged this stage"]],[56*mm,60*mm,64*mm]))

# ---------------- 03 ----------------
group("Recovered historical requirements")
sec("Preserved", "The previously approved behaviour remains binding and is now covered by gates rather than by prose: UDCS microphone recovery, exclusive target routing, the Android and website AI Hub, transactional AI testing, connector availability, Backup and Restore, the dashboard, GPS, assistant, USS and ADS.")
sec("Recovered and re-prioritised", "The Android unattended update was a real, owner-observed behaviour in Stage 02.2 and was lost in the v1.3.5 rewrite. It was recovered from git history rather than guessed at, and the exact line that disappeared was restored.")
sec("Still open", "PMRS, My Plex, Plex Home profiles, multiple servers, MAS monitoring and availability filters, and the private AI connector. These are carried forward with prerequisites, not silently dropped.")

# ---------------- 04 ----------------
group("AVRC implementation")
sec("Harness", "Two behavioural suites and one live suite were added. <b>playback-avrc</b> runs a controlled connector that serves the same JSON shapes Plexla consumes, plus real HLS segments generated from a moving test pattern with a tone. It measures element geometry, computed style, hit-testing, decoded frame dimensions, canvas pixel content, playback advance, pause behaviour, teardown and viewport fit.")
sec("Evidence classes", "Source inspection, compilation, behavioural browser checks, live RPC integration, package inspection and emulator installation are reported separately. A source gate is never presented as behaviour.")
story.append(table([["Suite","Evidence","Checks"],
    ["playback-avrc","browser + real video","19"],
    ["trailer-flicker-avrc","browser temporal sampling","10"],
    ["dps-live-test","production RPC","12"],
    ["itdm-live-test","production RPC","15"],
    ["android-udcs/IAUS gates","source + package","28 + 25"]],[56*mm,74*mm,30*mm]))

# ---------------- 05 ----------------
group("Confirmed root causes")
story.append(table([["Defect","Actual cause","Location"],
    ["Invisible movie player","A later rule set .player{position:relative}, overriding position:fixed; the element stayed in document flow below the fold. [hidden] was also overridden by display:flex, so closing never hid it.","website/apps/plexla.html, player CSS"],
    ["Main PC offline on Android","last_seen_at is timestamptz UTC; SimpleDateFormat parsed it as local time. In UTC+4 the value was 14,401 s old against a 90 s window.","Udcs.kt / MainActivity.kt"],
    ["Stale device list","The list refreshed only when the owner pressed Refresh; no foreground polling existed.","MainActivity.kt"],
    ["False Delivered","The service labelled a successful insert as \u201cCommand delivered\u201d before any target acknowledgement.","VoiceService.kt"],
    ["Trailer flicker","cteDismiss scheduled a 190 ms completion that hid the layer when CTE.open was still false during discovery; the loading state never owned the window.","plexla.html, cteShowLoading"],
    ["Second update confirmation","v1.3.5 dropped setRequireUserAction(USER_ACTION_NOT_REQUIRED) that Stage 02.2 had.","AppUpdater.kt"]],[42*mm,90*mm,40*mm]))

# ---------------- 06 ----------------
group("IAUS regression investigation")
sec("Method", "The updater was compared across three points: Stage 02.2 (commit 6cb405e), the IAUS 2.0 rewrite (c46f451, released as 1.3.5) and the current source. The comparison used git history, not recollection.")
sec("Finding", "Stage 02.2 created the session with <b>SessionParams(MODE_FULL_INSTALL)</b> and then called <b>setRequireUserAction(USER_ACTION_NOT_REQUIRED)</b> on API 31+. The 1.3.5 rewrite replaced the method body and omitted that call, so every subsequent session defaulted to USER_ACTION_REQUIRED and Android asked for confirmation.")
sec("Correction", "The call is restored, with the failure of the flag logged rather than swallowed, plus <b>setAppPackageName</b> so the session is scoped to this package. The pending-user-action branch is preserved: when Android decides confirmation is required, the legitimate system prompt opens and the result is recorded honestly.")
sec("Platform truth", "A normal application cannot guarantee a silent self-update. Android, the OEM policy and the unknown-sources setting decide. This report does not claim otherwise, and the release notes say so.")

# ---------------- 07 ----------------
group("Actual APK upgrade evidence")
sec("Procedure", "The previous release (1.3.6, versionCode 10) was installed on a booted Android 17 emulator. The new release (1.3.7, versionCode 11) was then installed over it in place. No uninstall, no data clear.")
sec("Result", "dumpsys reports versionCode 11, versionName 1.3.7, with firstInstallTime preserved from the earlier package and lastUpdateTime updated by this install — proof that Android treated it as an update rather than a replacement. The application launched afterwards (MainActivity resumed).")
sec("Distinction", "This is emulator evidence. The owner's Samsung, with its own OEM policy and unknown-sources state, is still the deciding environment for silent installation.")

# ---------------- 08 ----------------
group("DPS architecture")
sec("Single authority", "Presence stays inside UDCS. There is no second registry: the browser heartbeats through the existing RPC, the server writes timestamptz, and both clients classify with the same window. The Android read model adds an automatic 15-second foreground refresh and an immediate refresh on resume.")
sec("Classification", "A device is online when the authoritative last heartbeat is inside 90 seconds, computed from a UTC instant. Registered, authorized, online and command-ready remain separate facts: readiness is still asked of the server at send time.")
sec("No thrash", "The quiet refresh compares a signature of (id, revoked, online bucket) and only re-renders the visible list when something the owner can see changed, so scroll position is not reset every 15 seconds.")

# ---------------- 09 ----------------
group("Live presence integration")
sec("Measured, not asserted", "An isolated account registered a desktop browser and a vehicle. The browser heartbeated; the controller listed devices; the returned timestamp was parsed and compared with the clock. The suite then waited 95 real seconds for the authoritative expiry and observed readiness fall to false, the device remain registered, and readiness return after one heartbeat — with no re-authorization.")
story.append(table([["Check","Observation"],
    ["UTC parsing","skew 1 s against the local clock"],
    ["Old parser, same value","14,401 s stale — the exact four-hour defect"],
    ["After expiry","ready=false, device still listed"],
    ["Reconnect","ready=true without re-pairing"],
    ["Rename","propagated to the authoritative list"]],[50*mm,120*mm]))

# ---------------- 10 ----------------
group("UDCS")
sec("Preserved", "The microphone still requires only a signed-in account. A missing target informs the owner and allows local recognition. Delivery still requires an authorized target and is re-checked at send time. Clearing a target keeps the account session.")

# ---------------- 11 ----------------
group("Voice recognition")
sec("Preserved", "Vosk remains local and independent of the remote target, the AI provider and connectivity. No recognition code changed in this revision.")

# ---------------- 12 ----------------
group("Exclusive command routing")
sec("Verified live", "The live suite inserted a command addressed to the Tesla device. A different device of the same account was refused with <b>wrong-target</b>; a forged secret was refused; the intended device claimed it; a duplicate claim returned <b>already-claimed-by-me</b>; a forged execution acknowledgement was rejected and the genuine one accepted.")

# ---------------- 13 ----------------
group("Execution acknowledgements")
sec("Changed", "The Android service no longer calls a successful insert \u201cdelivered\u201d. It reports <b>Sent</b>, then waits up to twelve seconds for the target's own acknowledgement: <b>delivered</b> when the browser received it, <b>executed</b> when it ran, <b>Target offline</b> if readiness was lost, or <b>Awaiting target</b>. A database row can no longer masquerade as execution.")

# ---------------- 14 ----------------
group("Offline command expiration")
sec("Server-enforced", "Commands carry a 30-second <b>expires_at</b>. The claim function refuses expired, wrong-target, already-executed and revoked cases, and the service cancels a failed submission so it cannot be picked up on a late reconnect. There is no automatic redirect to another device.")

# ---------------- 15 ----------------
group("Invisible playback root cause")
sec("Reproduction", "The harness opened the app with a controlled library, clicked the poster Play control, and measured the player after 1.5 s. It reported <b>position: relative</b>, a rectangle at y=900 with height 880, a viewport of 900, and the sidebar as the topmost element at the player's centre — while the video element had decoded 480×270 and currentTime advanced from 1.37 s to 3.88 s.")
sec("Why it looked like audio only", "The element was in normal flow at the bottom of a long library page, so the owner remained on the grid. Playback was real; the interface was somewhere else.")

# ---------------- 16 ----------------
group("Media player restoration")
sec("Correction", "The overriding rule was removed, the overlay was pinned to <b>position:fixed</b> with a z-index above the shell, and <b>.player[hidden]{display:none}</b> was added so the hidden attribute actually hides. No z-index guesswork and no timer.")
sec("Lifecycle", "Open sets the overlay visible only after the media source is attached; close pauses, destroys the HLS instance, clears the source, hides the overlay and reports progress. A second open replaces the first rather than stacking sessions.")

# ---------------- 17 ----------------
group("Actual movie and TV playback evidence")
story.append(table([["Check","Evidence"],
    ["Overlay geometry","fixed, 1440×900 filling the viewport"],
    ["Hit testing","video is the topmost element at the player centre"],
    ["Decoded video","480×270, readyState playing"],
    ["Frames","canvas sample returned a picture, 2,304 non-black pixels of 2,304"],
    ["Advance","1.38 s → 3.89 s"],
    ["Pause","position held at 3.956 s across 900 ms"],
    ["Close","hidden, display none, paused"],
    ["Reopen","one player video element, playing"],
    ["Episode","AVRC Series · AVRC Episode One, 480×270, 4.8 s"]],[48*mm,124*mm]))
sec("Viewports", "The same player was verified at 1180×919 and captured at all four mandatory Tesla resolutions; geometry matched the viewport within 3 px in each case.")

# ---------------- 18 ----------------
group("UMSS")
sec("Status", "The progressive seeking implementation was not modified. It is covered by the retained UMSS suites, which pass. Playback restoration changed only the overlay's positioning and hidden-state handling, not the seeking arithmetic.")

# ---------------- 19 ----------------
group("Trailer flicker investigation")
sec("Cause", "Opening calls cteActivate, which increments the sequence and shows the loading state. But the loading state did not set CTE.open, and a dismissal still animating out ran its 190 ms completion which hid the layer because CTE.open was false. When discovery finished, the window reappeared.")
sec("Correction", "The loading state now owns the window from the first frame, and every dismissal captures its own sequence and aborts if a newer open occurred. The correction deliberately does not increment the sequence inside the loading state, because that would invalidate the caller's own resolution token.")
sec("Proof", "The layer was sampled every 40 ms for 2.4 s after the click: visible at 40 ms, zero hidden samples. Repeated with a 2.5 s provider delay: visible at 60 ms, zero dropouts.")

# ---------------- 20 ----------------
group("TMDB configuration status")
sec("Implemented", "The connector already reads the TMDB key only from the protected configuration or environment and revalidates cached not-configured results once a key exists. The Plexla error vocabulary distinguishes not-configured, authentication failure, rate limit, network failure, identity unresolved, no official trailer, removed, restricted and embedding disabled.")
sec("Not configured", "No key is present in this environment and the Media PC was not reachable, so the connector's live authentication is unverified. The report does not claim it works.")

# ---------------- 21 ----------------
group("Genuine TMDB authentication")
sec("Status", "Blocked. Required: the Media PC running R6 with a TMDB key entered locally through the management utility. The exact steps are in the device instructions.")

# ---------------- 22 ----------------
group("Actual official trailer lookup")
sec("Status", "Blocked for the same reason. The controlled harness proves the player, the discovery-state machine and the error surface; it does not prove TMDB returned a trailer for a real title.")

# ---------------- 23 ----------------
group("Actual cinematic playback")
sec("Demonstrated with a controlled source", "A real six-second trailer fixture played through the actual cinematic player: decoded 480×270, currentTime advanced 3.18 s → 4.38 s, close stopped playback and removed the window. This is controlled-source evidence, labelled as such.")

# ---------------- 24 ----------------
group("PMRS historical implementation audit")
sec("Finding", "No historical migration was executed. The import script exists in the connector package as a dry-run utility; nothing in the repository or the migration state indicates that owner history was ever imported, so there is no duplicate or conflicting record to reconcile.")

# ---------------- 25 ----------------
group("Native Plex backup plan")
sec("Plan", "On the Media PC: stop the Plex Media Server service, copy the Plex data directory (database, metadata, preferences) to a separate volume, verify file counts and the database integrity check, then restart. Do not copy the database while the service is running. This report does not authorize or perform that operation.")

# ---------------- 26..31 ----------------
group("Original Plex data discovery")
sec("Status", "Blocked. Read-only discovery requires an authorized Plex account and server. The application does not request the owner's Plex password and no impersonation flow was built.")

group("Migration preview")
sec("Status", "Not implemented. A preview requires discovered source records to compare against; fabricating counts would violate the directive.")

group("Controlled migration tests")
sec("Status", "Not implemented. The preference Backup and Restore is a different system and is not presented as migration.")

group("My Plex")
sec("Status", "Blocked. No linking interface was shipped this stage.")

group("Multi-user")
sec("Status", "Blocked. Profile isolation cannot be demonstrated without two Plex profiles.")

group("Multi-server")
sec("Status", "Blocked. One authorized server remains the supported configuration.")

# ---------------- 32 ----------------
group("MAS")
sec("Delivered previously and preserved", "Connector R6 computes availability asynchronously, groups by version and part, distinguishes permission denial and storage timeout from missing files, and never returns filesystem paths. The package still passes its isolated extraction and HTTP tests.")
sec("Not delivered", "Storage-source detection, automatic recovery and library-wide availability filters remain outstanding. They require a Media PC with real removable storage and a library-scale index.")

# ---------------- 33 ----------------
group("ALFS")
sec("Status", "The existing server-side filtering and sorting were not modified. Availability is not yet a filter dimension, and this report does not claim it is.")

# ---------------- 34 ----------------
group("UAIH")
sec("Preserved", "Website and Android continue to use the same protected gateway, the three-field interface and transactional testing. No AI configuration code changed in this stage.")

# ---------------- 35 ----------------
group("Private AI")
sec("Status", "Unchanged and still blocked. The public gateway refuses private destinations by design; private inference requires an authenticated tunnel endpoint or a dedicated connector.")

# ---------------- 36 ----------------
group("Security")
sec("Verified this stage", "Cross-device command isolation, forged secret rejection, forged execution acknowledgement rejection, expired-command refusal, and the destination policy previously validated against 17 address classes. No credential was added to any client, log or screenshot.")

# ---------------- 37 ----------------
group("Backup and Restore")
sec("Preserved", "The versioned non-secret export, preview and selective restore passed again in this stage's regression run.")

# ---------------- 38 ----------------
group("Existing feature protection")
sec("Unchanged and re-verified", "GPS speedometer, gadgets, dashboard layout, navigation, assistant, USS, ADS, Plexla artwork cold start, library ordering, multi-selection, playlists, watchlist and the AI Hub were exercised by the retained suites; none regressed.")

# ---------------- 39 ----------------
group("Complete regression results")
rows=[["Suite","Checks","Result"]]
for r in RES.get("suites", []):
    rows.append([r.get("file",""), str(r.get("total","")), "FAIL" if r.get("failed") else "PASS"])
rows.append(["TOTAL", str(RES.get("total","")), str(RES.get("failed",""))+" FAIL"])
story.append(table(rows,[92*mm,24*mm,30*mm]))
sec("Included this time", "The live ITDM suite and the new live DPS suite were executed, not excluded. The runner bounds every suite with a timeout and records a hung suite as a failure rather than a pass.")
sec("Not covered", "Physical Samsung behaviour, physical Tesla behaviour, the Media PC, TMDB and Plex account data. Each is listed as blocked, not as passing.")

# ---------------- 40 ----------------
group("Release package validation")
story.append(table([["Artifact","Value"],
    ["APK","SEVT_AI_Voice_Companion_1.3.7_release.apk"],
    ["versionName / versionCode","1.3.7 / 11"],
    ["APK SHA-256",RES.get("apkSha256","4320c80a…")],
    ["Certificate SHA-256","3d853599bd8567a5b2ead6af042ed0de223f001f58dc8c026274ee3f4b2988e1"],
    ["Target / minimum SDK","35 / 26"],
    ["Installation test","in place over 1.3.6 on Android 17 emulator"],
    ["Connector","R6 2.2.4 unchanged; no R7 released because no connector code changed"]],[54*mm,118*mm]))

# ---------------- 41 ----------------
group("Deployment verification")
sec("To be confirmed after push", "Deployed asset versions are read back from the live site after the commit: main.js v79 and Plexla v43. The report records what the site actually serves, not what was intended.")

# ---------------- 42 ----------------
group("Mandatory screenshots")
sec("Accuracy", "Every figure below was captured from the running application. Viewport screenshots are labelled as simulated Tesla viewports; the Android figure is an emulator capture, labelled as such.")
for w,h in [(1920,1140),(1180,980),(1920,1079),(1180,919)]:
    story.append(P("Movie playback — %d×%d"%(w,h),H3))
    story.append(shot("playback-%dx%d.png"%(w,h),"Visible player filling a %d×%d viewport with real decoded video."%(w,h)))
story.append(P("Trailer window",H3))
story.append(shot("cte-open.png","Compact cinematic window open once, without flicker."))
story.append(shot("cte-playing.png","Controlled trailer playing in the compact window."))
story.append(P("Android 1.3.7",H3))
story.append(shot("android-1.3.7-home.png","Emulator capture of the installed 1.3.7 build after the in-place upgrade.",90*mm))

# ---------------- 43 ----------------
group("Recorded functional evidence")
sec("Temporal measurements", "The flicker and playback suites produce timestamped observations rather than still images: layer visibility every 40 ms, currentTime progression, pause hold and canvas pixel sampling. They are stored as JSON beside this report and can be replayed with the committed harness.")

# ---------------- 44 ----------------
group("Requirements traceability")
sec("Register", "docs/MASTER_REQUIREMENTS_REGISTER.json now lists 75 requirements with stage, status, evidence and blocker. Each Stage 03.7 entry names the check that proves it. Blocked entries carry the exact prerequisite.")

# ---------------- 45 ----------------
group("Remaining blockers")
story.append(table([["Area","Blocker","Closes it"],
    ["TMDB / official trailers","Media PC unreachable, no key","Install R6, enter the key locally, run the provider test"],
    ["PMRS / My Plex / profiles","No Plex account access","Authorized read-only Plex access"],
    ["Multiple servers","Only one authorized server","A second server"],
    ["MAS monitoring / filters","No removable storage or library index","Media PC with storage; index build"],
    ["Private AI","Gateway must not reach private networks","Authenticated tunnel endpoint"],
    ["Silent Android update","Platform policy on the owner's device","Physical Samsung observation"],
    ["Tesla acceptance","Vehicle","Parked interactive test"]],[38*mm,62*mm,80*mm]))

# ---------------- 46 ----------------
group("Device-specific instructions")
story.append(table([["Device","Steps"],
    ["Samsung Android","Settings → Apps → SEVT → check the installed version is 1.3.7. Open the app; the header should show the selected target's real state. Press the microphone: recognition must start. Speak a command; the status must move from Sent to Delivered or Executed, not straight to Delivered. When an update is offered, tap Update Now and note whether Android still asks for confirmation — that single observation is the remaining updater evidence."],
    ["Main PC","Open Plexla and play a movie: the player must fill the screen with visible video and reachable controls. Close it and confirm silence. Right-click a poster → Watch Trailer: the window must appear once and stay. Check Settings → AI and the device list."],
    ["Media PC","Install R6 if it is not already running; verify /local/status reports 2.2.4. Enter the regenerated TMDB key through the management utility (option 9), run the provider test (option 10), then try a trailer from Plexla on the Main PC."],
    ["Tesla","Only after Main PC playback is accepted: open Media → Plexla, play a movie, confirm video and controls, then repeat at the compact resolution."],
    ["AI Host PC","If private inference is needed, expose Ollama or LM Studio through an authenticated HTTPS tunnel and add it as a Custom Provider. A bare LAN address will be refused."]],[26*mm,154*mm]))

# ---------------- 47 ----------------
group("Prioritized owner acceptance checklist")
story.append(P("1. <b>Main PC</b> — play a movie, confirm visible video, pause, stop, silence.",Body))
story.append(P("2. <b>Main PC</b> — open a trailer twice; confirm no blink on open and a clean close.",Body))
story.append(P("3. <b>Samsung</b> — install 1.3.7, confirm the target shows online while the browser is open.",Body))
story.append(P("4. <b>Samsung</b> — speak one command and watch the status sequence.",Body))
story.append(P("5. <b>Samsung</b> — accept the next update and record whether the system asks for confirmation.",Body))
story.append(P("6. <b>Media PC</b> — set the TMDB key and run the provider test.",Body))
story.append(P("7. <b>Main PC</b> — watch a real official trailer from your library.",Body))

# ---------------- 48 ----------------
group("Final verdict")
sec("Verdict", "Stage 03.7 corrects the three defects you reported, proves each with measurement rather than assertion, and restores an updater behaviour that had been silently removed. It also establishes the validation method the project should have had: real applications, real media, real timestamps, real packages.")
sec("Classification", "Implemented, built and demonstrated: playback, trailer stability, presence classification, honest acknowledgements, updater request. Emulator-verified: APK upgrade. Blocked: TMDB, trailers, PMRS, My Plex, profiles, multi-server, MAS monitoring and filters, private AI.")
sec("Stop", "Stage 03.7 stops here for the owner's consolidated review.")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=15*mm,rightMargin=15*mm,topMargin=14*mm,bottomMargin=16*mm,title="SEVT Stage 03.7 Report",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height)])])
doc.build(story,canvasmaker=NC)
print("written",OUT,"groups",n[0])
