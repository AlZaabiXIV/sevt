# -*- coding: utf-8 -*-
"""Stage 03.6 consolidated completion report."""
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev03.5_Stage03.6_Unified_Connectivity_Completion_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots", "stage036")
JPG = os.path.join(ROOT, "DONE", "screenshots", "_pdf_s036"); os.makedirs(JPG, exist_ok=True)
RES = {}
rp = os.path.join(ROOT, "DONE", "stage036-results.json")
if os.path.exists(rp):
    RES = json.load(open(rp, encoding="utf-8"))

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
        self.drawString(15*mm,8*mm,"SEVT — Part 02 Rev 03.5 — Stage 03.6")
        self.drawRightString(w-15*mm,8*mm,"Page %d of %d"%(self._pageNumber,tot))
def table(rows,widths):
    data=[[Paragraph(str(c),TinyB) if i==0 else Paragraph(str(c),Tiny) for c in r] for i,r in enumerate(rows)]
    t=Table(data,colWidths=widths,repeatRows=1)
    t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("GRID",(0,0),(-1,-1),.4,LINE),
        ("BACKGROUND",(0,0),(-1,0),colors.HexColor("#F3F5F8")),("LEFTPADDING",(0,0),(-1,-1),3),
        ("RIGHTPADDING",(0,0),(-1,-1),3),("TOPPADDING",(0,0),(-1,-1),2),("BOTTOMPADDING",(0,0),(-1,-1),2)]))
    return t
def shot(name,cap,maxw=176*mm):
    p=os.path.join(SHOTS,name)
    if not os.path.exists(p): return P("[missing figure: %s]"%name,Small)
    im=PILImage.open(p); w,h=im.size; sc=min(maxw/(w*mm),1.0)
    jp=os.path.join(JPG,name.replace(".png",".jpg")); im.convert("RGB").save(jp,"JPEG",quality=82)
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
story.append(Spacer(1,26*mm))
story.append(Paragraph("SINISTERO ELECTRIC VEHICLE TOOLS",S("k",fontName="SegoeB",fontSize=9,textColor=ACCENT,spaceAfter=4)))
story.append(Paragraph("SEVT Part 02 — Revision 03.5",S("t1",fontName="SegoeB",fontSize=21,leading=25,spaceAfter=2)))
story.append(Paragraph("Stage 03.6 — Unified Connectivity, System Completion &amp; Roadmap Continuation",S("t2",fontName="SegoeB",fontSize=12.6,leading=16,spaceAfter=8)))
story.append(HL(180*mm,ACCENT,1.4)); story.append(Spacer(1,6))
story.append(P("This report covers the corrective release requested by the owner after Stage 03.5: the Android microphone deadlock, the Unified Device Connection System, the Android Universal AI Integration Hub, the transactional AI connection test, the connector R6 Media Availability System, gateway destination security, non-secret Backup &amp; Restore, release artifacts and the complete regression suite.",Body))
story.append(Spacer(1,6))
story.append(table([["Item","Value"],
    ["Report","SEVT Part 02 Rev 03.5 — Stage 03.6"],
    ["Prepared","2026-12-08"],
    ["Baseline","stage03.5-complete (287848a)"],
    ["Website","ai-hub.js v3 · main.js v77 · Plexla v42"],
    ["Backend","ai-hub redeployed (catalog, test_draft, discover_draft, outbound policy)"],
    ["Android","v1.3.6 · versionCode 10 · signed with the unchanged certificate"],
    ["Connector","PLEXLA v2 R6 · 2.2.4"],
    ["Status","Stopped for owner review"]],[110*mm,70*mm]))
story.append(Spacer(1,8))
story.append(P("Honesty statement: physical Android, physical Tesla and Media PC acceptance were not available in this environment. Live AI inference was not executed because no owner provider credential was supplied. Every such requirement is marked as pending with its exact blocker; none is presented as verified.",Small))

# ---------------- 1 ----------------
group("Executive summary")
sec("What was actually wrong", "The Android companion displayed a signed-in account, an authorized Tesla target and a ready recognition model, yet pressing the microphone sent the owner to Devices and reported \u201cPair your device first\u201d. The cause was concrete: <b>prerequisitesOk()</b> in MainActivity required the legacy six-digit Mobile Voice Bridge code before permitting recognition. That code is a separate, older security layer; the modern ITDM target authorization never sets it, so a fully authorized modern setup could not start the microphone.")
sec("What was done", "A Unified Device Connection System (UDCS) now derives the real state from the authoritative stores: the signed-in session, the selected ITDM target, its authorization grant, revocation and last-seen time, with the legacy code treated as an additional grant instead of a precondition. Recognition now needs an account. Delivery still needs an authorized target. The header, target card and setup wizard report authorized, offline, revoked and authorization-required states instead of \u201cUnpaired\u201d.")
sec("AI, in both places", "The website AI Integration Hub keeps the approved three-field interface, but testing is now transactional: a candidate provider, model and key are tested through a new <b>test_draft</b> action that performs a genuine inference request without writing or activating anything. The configuration is saved only after the model answers. The same gateway, the same encrypted credential store and the same provider catalog now drive the Android AI Integration Hub in Settings.")
sec("Connector and availability", "Connector R6 (2.2.4) replaces the synchronous per-part existence check with bounded asynchronous probes, groups availability by media version and part, separates permission denial and storage timeouts from missing files, refuses to call it playback success, and stops returning filesystem paths. The package was extracted in isolation and exercised over real HTTP against stub Plex and auth upstreams.")
sec("Scope honesty", "The roadmap items that the directive asked to advance — My Plex profile linking, authorized multi-server management, and the full MAS storage-source and filter completion — did not receive functional implementation in this revision. Backup &amp; Restore did, as a versioned non-secret export with preview and validated apply. The remaining roadmap items are recorded with their blockers rather than described as done.")

# ---------------- 2 ----------------
group("Actual baseline")
sec("Repository and deployment", "Work started from <b>stage03.5-complete</b> (287848a). The deployed site serves <b>main.js?v=75</b>, <b>Plexla v=41</b> and <b>ai-hub.js?v=2</b> before this revision. The Stage 03.6 working tree changes those to v77 / v42 / v3, adds the connector R6 source and package, adds the Android UDCS and hub screens, and rewrites the AI gateway.")
sec("Environment limits", "The environment has the build toolchain, Chrome for headless evidence, Node.js, the Supabase CLI with an authenticated linked project, and the Android SDK with the release keystore. It does not have the owner's physical Samsung device, the Tesla, the Media PC, or an AI provider credential.")
story.append(table([["Component","Before","After"],
    ["Website main.js","v75","v77"],
    ["AI Hub module","v2 (save-then-test)","v3 (draft-test, catalog)"],
    ["Plexla","v41","v42 (accurate availability reasons)"],
    ["ai-hub function","list/save/delete/activate/discover/test/balance","+ catalog, test_draft, discover_draft, outbound policy"],
    ["Connector","R5 · 2.2.3","R6 · 2.2.4"],
    ["Android","v1.3.5 · code 9","v1.3.6 · code 10"]],[56*mm,60*mm,64*mm]))

# ---------------- 3 ----------------
group("Recovered historical requirements")
sec("Recovered and addressed in this revision", "The directive restated requirements that were previously deferred or partially delivered. Those touched here were recovered from the requirement register and the earlier reports: the microphone precondition (UDCS), exclusive command routing with a genuine acknowledgement, the Android AI hub with the same protected configuration, the three-field interface without regression, automatic model catalogues, one credential per provider, supported balance, transactional testing, custom endpoint protection, connector availability correctness, and safe preference backup.")
sec("Still historical, still open", "My Plex account linking, Plex Home profile isolation, multi-server management with stable server identity, availability filters inside library filtering, storage-source auto-detection, the private AI transport connector, and the TMDB trailer activation on the Media PC remain open. They are not re-described as new work; they are carried forward with the register updated.")

# ---------------- 4 ----------------
group("Confirmed root causes")
sec("Android microphone deadlock", "Confirmed by reading the shipping source. <b>prerequisitesOk()</b> returned false when <b>CompanionPrefs.pairCode(this)</b> was blank and told the owner to pair. <b>updateHeader()</b> derived \u201cUnpaired\u201d from the same value. <b>buildPairCard()</b> only rendered a paired state when that code existed. The setup wizard blocked step 2 on the same condition. <b>VoiceService.refreshConfig()</b> stopped the service whenever the server bridge code differed from the local code \u2014 including the legitimate case where the local code is empty and a target is authorized through ITDM.")
sec("AI testing", "Confirmed in ai-hub.js: <b>test()</b> called <b>save</b> first, then <b>test</b> with the new id, then optionally activated. A failed test therefore left a saved record and could replace the working provider. This is exactly the behaviour the owner's directive forbids.")
sec("Connector availability", "Confirmed in R5 server.js: <b>availabilityHandler</b> called <b>fs.existsSync</b> per part on the request thread, flattened every part of every version into one list, classified a permission error as missing, and returned absolute paths.")
sec("Gateway", "Confirmed: custom base URLs were only checked for an http(s) prefix and a localhost exception. Redirects were already refused, but DNS resolution and private address ranges were not evaluated before connecting.")

# ---------------- 5 ----------------
group("Android pairing deadlock investigation")
sec("Evidence chain", "The owner's screenshots showed four true statements at once: the account was signed in, the Tesla target was authorized and selected, the model was installed, and the microphone still refused. Those facts are only contradictory if the microphone depends on a different authorization. The source shows exactly that: recognition gated on <b>pairCode</b>, while the selected target is stored as <b>targetDeviceId</b> with its grant held in the ITDM device record.")
sec("Why the old gate existed", "The legacy bridge predates target authorization. Its six-digit code proved that a browser session had been explicitly connected to the phone. When ITDM arrived, target selection and per-device grants became the real authorization, but the microphone prerequisite was never migrated. The result was a deadlock that no amount of re-pairing could resolve, because pairing was no longer offered for modern targets.")
sec("Correction", "The gate was removed from <b>prerequisitesOk()</b>. Recognition now requires a signed-in account, the installed recognition model and the microphone permission. If no target is selected, the app informs the owner that listening is local and switches to Devices, without refusing to listen. Delivery remains bound to an authorized target.")

# ---------------- 6 ----------------
group("UDCS architecture")
sec("Separation of concerns", "UDCS keeps three questions separate. First: may recognition start? Answer: a valid account session. Second: may a command be delivered? Answer: a selected target that is authorized and not revoked; online is re-evaluated at send time. Third: what should the owner be told? Answer: a single status label derived from the same data.")
story.append(table([["Layer","Authoritative source","Failure behaviour"],
    ["Account","Supabase session tokens with automatic renewal","Recognition blocked, sign-in requested"],
    ["Target selection","CompanionPrefs.targetDeviceId / name / type","Local listening only, no delivery"],
    ["Target grant","ITDM device record: granted, revoked, last_seen_at","Delivery blocked for that target only"],
    ["Legacy bridge","CompanionPrefs.pairCode","Additional grant; never a precondition"],
    ["Execution","VoiceService with targetId and commandId","Exclusive routing, no redirect"]],[30*mm,80*mm,70*mm]))
sec("No second authorization system", "UDCS is a read model. It does not create a parallel permission store, does not issue grants and does not infer authorization from the presence of a target name. It reads the same records the ITDM endpoints write, so revoking a controller on the target is still effective immediately on the next send.")

# ---------------- 7 ----------------
group("Legacy authorization migration")
sec("Continuity", "Devices that already hold a legacy code keep it and keep working: the code remains a valid grant, and a blank server code no longer tears the service down when a target is authorized. Devices that only hold an ITDM grant now work for the first time. No migration step is required from the owner, and no existing pairing record is deleted by this revision.")
sec("Clearing", "The previous \u201cUnpair\u201d action cleared both the legacy code and the selected target, which is why it felt like it removed device access. It remains available for the legacy code. A separate <b>Clear Target Selection</b> action now clears only the selected target and keeps the account session and local recognition, then states that listening continues locally.")
sec("Revocation", "When the target's grant is revoked, UDCS reports \u201cTarget revoked\u201d and refuses delivery, while the account stays signed in and recognition still runs. The owner is told to re-authorize the controller from the target's own Device Management, which is the only place that can legitimately grant it.")

# ---------------- 8 ----------------
group("Device lifecycle")
sec("States now displayed", "The header shows the signed-in account and the unified target state. The Active Command Target card shows the target name, type and one of: Online \u00b7 Ready, Offline \u00b7 will not execute, Authorization required, or Revoked. The authorization card offers Change Target, Clear Target Selection and Reauthorize from Target, and explains what each does. The setup wizard advances when a target is selected or a legacy code is present.")
sec("No silent substitution", "An offline target never falls back to Main PC or to another browser. The card states that commands stay queued for the selected target. This is the direct correction of the earlier incident where a car-targeted command executed on the home PC.")

# ---------------- 9 ----------------
group("JWT recovery")
sec("Retained behaviour", "SessionManager keeps proactive renewal with a safety margin, single-flight refresh for concurrent callers, and one reactive refresh plus retry on an authentication failure only. The AI hub calls on Android go through the same wrapper, so a long Settings session cannot leave the hub using an expired token.")
sec("Not changed", "No new token storage was introduced. The access and refresh tokens stay in the existing secure preferences, and no provider credential is written to Android preferences by the hub.")

# ---------------- 10 ----------------
group("Voice recognition")
sec("Local versus remote", "Vosk recognition remains local and independent of the remote target. A target that is offline no longer disables the microphone; it only makes delivery impossible until the target returns. This preserves the owner's requirement that speech recognition works without internet and without a live target.")
sec("Credentials isolation", "Changing the AI provider on Android does not touch microphone permission, wake configuration, pairing state or the selected device. The hub only reads and writes the AI configuration through the gateway.")

# ---------------- 11 ----------------
group("Exclusive command delivery")
sec("Binding", "Every voice command is still sent with the device id, the target id and a unique command id. The server-side routing and the target's claim step are unchanged, so a command addressed to the Tesla is claimable only by that Tesla. Other signed-in browsers ignore it.")
sec("Acknowledgement", "The activity view continues to read real acknowledgements rather than treating a database insert as success. This revision does not weaken or replace that behaviour; it only removes the prerequisite that prevented the command from being created at all.")

# ---------------- 12 ----------------
group("Android Universal AI Integration Hub")
sec("Placement and interface", "Settings now contains an AI Integration Hub card that opens a dedicated screen. The primary fields are exactly AI Provider, AI Model and API Key. Test Connection validates the selected model; Save &amp; Activate stores and activates it. A status line and, when the provider supports it, a balance line appear underneath. Server address appears only for Custom Provider, Ollama and LM Studio.")
sec("Shared configuration", "The Android hub calls the same protected <b>ai-hub</b> function as the website, with the account's access token. It lists the same configurations, activates the same active record and reuses the same encrypted credential. There is no second provider architecture and no local credential copy.")
story.append(table([["Behaviour","Android implementation"],
    ["Provider list","Fetched from the shared catalog action; a small built-in list is used only if the catalog cannot be reached"],
    ["Model list","Populated automatically from the provider entry; discovery replaces it with the account's real models"],
    ["Test","test_draft: no write, no activation"],
    ["Save","Only after a successful test; then activate"],
    ["Balance","Returned with the successful draft test and shown when supported"],
    ["Secrets","Never stored in Android preferences; only sent over the protected function call"]],[40*mm,140*mm]))

# ---------------- 13 ----------------
group("Website Universal AI Integration Hub")
sec("Preserved design", "The approved three-field layout is unchanged: provider, model, API key, with Test Connection and Save. The advanced panel keeps the account label and saved accounts. No technical field was promoted back into the primary view.")
sec("Transactional correction", "The test path no longer saves first. It sends the candidate provider, protocol, base URL, model and key to <b>test_draft</b>. If the provider answers, the status reports the latency; if it does not, the status reports the provider's classified error together with the sentence that the saved configuration was not changed. Save performs the write only after that success and then activates.")
sec("Balance", "A successful draft test now returns the supported balance in the same response, so the owner sees credits for a configuration that was not yet saved. Unsupported providers report that balance is unavailable through the API instead of inventing a number.")

# ---------------- 14 ----------------
group("Provider model discovery")
sec("Automatic population", "Selecting a provider immediately fills its documented model list. Entering a credential, or leaving the key field, triggers authenticated discovery, which replaces the documented list with the models the account can actually use. There is no required Discover button and no mandatory manual model ID.")
sec("Manual override", "A manual model entry remains available inside the model picker as a secondary path, for models that discovery does not return. It is not the primary interaction.")
sec("One credential, several models", "Model choice and credential are separate. Switching model inside the same provider configuration reuses the stored key; the key field may stay empty and the backend keeps the existing ciphertext. Switching provider never forwards the previous provider's key, because the credential is looked up per saved configuration, not per form.")

# ---------------- 15 ----------------
group("Genuine provider testing")
sec("What the test does", "<b>test_draft</b> performs a real inference request to the selected model with a short benign prompt and requires usable output text. A provider that authenticates but returns nothing is a failure. Testing never executes a device command.")
sec("What could not be verified", "No owner AI provider credential was supplied to this environment. Live inference, live model discovery for a specific paid account and live balances are therefore unverified and are reported as blocked, not as passing. The request path, response classification and error mapping were exercised with controlled provider responses.")

# ---------------- 16 ----------------
group("Balance capability matrix")
story.append(table([["Provider","Capability","Status"],
    ["OpenRouter","Credits endpoint: total credits minus usage","Implemented, live unverified"],
    ["DeepSeek","User balance endpoint","Implemented, live unverified"],
    ["Venice.ai","Billing balance endpoint","Implemented, live unverified"],
    ["Others","No documented balance API","Reported as unavailable"],
    ["Ollama / LM Studio","Local inference","Not applicable"],
    ["Unreachable balance","Transport or auth error","Does not invalidate a successful inference test"]],[38*mm,76*mm,66*mm]))

# ---------------- 17 ----------------
group("Gateway security")
sec("Destination policy", "Custom endpoints must be HTTPS, must not carry credentials in the URL, and are resolved before use. Loopback, private ranges, carrier-grade NAT, link-local and the cloud metadata address, multicast, documentation and benchmark ranges are rejected for both IPv4 and IPv6, including IPv4-mapped IPv6 forms. Redirects were already refused with <b>redirect: \"error\"</b>, which closes the redirect-chain class.")
sec("Verified logic", "The address classifier was executed against 17 representative addresses covering private, loopback, metadata, carrier-grade NAT, multicast, benchmark, documentation, IPv6 unique-local, IPv6 link-local, IPv4-mapped loopback and public addresses. All 17 matched the intended classification.")
sec("Residual risk, stated", "The Deno runtime used by the deployed function cannot pin the address it validated to the address the subsequent fetch connects to. A DNS answer that changes between validation and connection is therefore not fully eliminated. The report does not claim otherwise. Because of that, arbitrary endpoints are restricted to public destinations and private-network use is refused rather than allowed.")

# ---------------- 18 ----------------
group("Private AI transport")
sec("Decision", "Ollama and LM Studio behind a LAN address can no longer be used through the public gateway. That is deliberate: a gateway that reaches private addresses is an unrestricted private-network proxy, which the directive forbids. The supported path is an authenticated HTTPS hostname reachable from the internet, such as the Cloudflare Tunnel the owner already approved for the media host.")
sec("Remaining requirement", "A dedicated authenticated private-inference connector was not built. Until it exists, private inference requires a tunnel-hosted HTTPS endpoint with authentication. This is recorded as a real blocker with the security rationale, not as a silent omission.")

# ---------------- 19 ----------------
group("TMDB configuration")
sec("Status", "The connector reads the TMDB key only from the protected configuration or environment, never returns it, and revalidates cached \u201cnot configured\u201d results once a key exists. R6 retains that behaviour and was not changed in this area.")
sec("Owner action", "The Media PC still needs a verified connector installation and a TMDB key entry through the management utility (option 9) or the protected configuration. No trailer key was available to this environment, so a genuine lookup against the owner's library was not performed here.")

# ---------------- 20 ----------------
group("Actual trailer lookup")
sec("What is proven", "The resolver classifies unconfigured sources, authentication failures, rate limits, network failures and genuine no-result answers separately, and negative caches are invalidated when a provider becomes configured. That logic is covered by the retained trailer suites.")
sec("What is not proven", "A real official trailer for a specific title from the owner's library was not retrieved, because no TMDB credential and no Media PC connector were reachable. The requirement stays open.")

# ---------------- 21 ----------------
group("Cinematic playback")
sec("Preserved", "Manual activation remains authoritative: hover reveals poster controls only, right-click and long-press open the contextual menu, and Watch Trailer explicitly opens the player. The compact and fullscreen players, the restore behaviour and the universal seeking sequence are unchanged by this revision.")
sec("Unchanged risk", "Playback of a real trailer was not demonstrated in this environment. Fixtures are fixtures and are labelled as such.")

# ---------------- 22 ----------------
group("Connector release R6")
sec("What changed", "The availability handler now computes asynchronously with at most four concurrent probes and a four-second per-part timeout. Results are grouped per media version and per part. A title with one complete version and one broken version reports available with reason available-alternative-version. A multipart version with a missing part is incomplete, not available. Permission denial is reported as permission-denied. A storage that does not answer is storage-timeout, not a deleted file. Responses contain a coarse source label and part states, never absolute paths. A thirty-second cache with request coalescing prevents repeated checks from multiplying storage reads.")
sec("What it still does not claim", "A readable file is file availability. It is not a promise that Plex can stream or transcode it. The response says so through its reason vocabulary, and the report does not upgrade that to playback success.")

# ---------------- 23 ----------------
group("Media Availability System")
story.append(table([["State","Meaning","Owner-facing message"],
    ["available","At least one version fully readable","Available (or \u201cN of M versions complete\u201d)"],
    ["partial","Some parts readable, no complete version","Partially available: no version is complete"],
    ["unavailable","Every known part confirmed missing","Unavailable: files are not present on visible storage"],
    ["unknown","Metadata, permission, timeout or unreadable source","Unknown with the specific cause"]],[26*mm,62*mm,92*mm]))
sec("Evidence", "Sixteen behaviour checks executed the real MAS block extracted from the shipped server.js with a stubbed filesystem, covering alternative versions, incomplete multipart media, permission denial, timeouts, missing metadata and version grouping. Eighteen further checks extracted the actual release ZIP, started the packaged connector and exercised the endpoint over HTTP.")

# ---------------- 24 ----------------
group("Advanced library filtering and sorting")
sec("Status", "The server-side library filtering introduced in Stage 03.4-R3 remains in place and is unchanged by this revision. The new availability states are not yet wired into the filter set, so \u201cAvailability\u201d filters cannot be selected inside ALFS. That specific completion is open, and the report does not present the existing filters as complete availability-aware filtering.")

# ---------------- 25 ----------------
group("My Plex")
sec("Status", "Not implemented in this revision. Account linking, server discovery and profile selection remain a designed foundation only. The reason is prioritisation: the directive's critical path was the microphone deadlock, the transactional AI test and the connector availability correctness, and those consumed this revision's implementation capacity. The requirement stays critical and open.")

# ---------------- 26 ----------------
group("Multi-user architecture")
sec("Status", "No functional multi-user work landed. Identity layers remain distinct in the design — SEVT account, Plex account, Plex Home profile, server, library, browser and controller — but the UI and the per-profile state isolation were not built. This is reported as an open critical roadmap item, not as completed architecture.")

# ---------------- 27 ----------------
group("Multi-server implementation")
sec("Status", "Not implemented. The connector and the client still target one authorized server. Stable server identity, per-server library state and cache isolation are designed but not built. The application is not permanently hardcoded in a way that blocks the work, but the work is not done.")

# ---------------- 28 ----------------
group("Backup & Restore")
sec("Delivered", "Settings → Backup &amp; Restore exports a versioned JSON document (<b>sevt.backup/1</b>) containing only non-secret preferences: theme, time and unit formats, avatar size and shape, assistant bubble preference, map layer, voice mode and source, adaptive display, emblem, dashboard gadgets and layouts, library and My Sites ordering, My Sites themselves, AI gadget mode and Plexla launch behaviour. AI contribution is limited to provider, model and base URL.")
sec("Refusals", "The export never contains passwords, session tokens, API keys, device secrets, controller secrets or Plex history. Restore requires a preview that lists every section, marks new, identical and replacing entries, and applies only the sections the owner leaves checked. Unknown keys are ignored even if present in the file. An unsupported schema is refused with a clear message and produces no preview.")
sec("Evidence", "Nine checks in a real browser covered the versioned export, secret exclusion, metadata trimming, whitelist enforcement, preview rendering, confirmed apply and rejection of an unsupported schema.")

# ---------------- 29 ----------------
group("AutoSync")
sec("Status", "No AutoSync behaviour was changed in this revision. Theme, clock, avatar, assistant name, My Sites, ordering, trailer preferences and active AI configuration continue to synchronise through the existing paths. The earlier \u201cSync failed\u201d screenshots were a test-environment condition and were not reproduced here, so they are not claimed as fixed or as broken.")

# ---------------- 30 ----------------
group("Existing feature preservation")
sec("Not regressed", "GPS speedometer thresholds and gadget rendering, dashboard drag, resize, snapping and persistence, GPS navigation and Google Maps handoff, the movable assistant and its adaptive window, navigation order, Plexla artwork start-up, manual trailers, the compact and fullscreen players, universal seeking, library reordering, multi-selection, playlists, watchlist and the connector's TMDB and stream paths are untouched by the code changed here. The full regression suite is the evidence, not this sentence.")

# ---------------- 31 ----------------
group("Complete regression results")
rows=[["Suite","Checks","Result"]]
for r in RES.get("suites", []):
    rows.append([r.get("file",""), str(r.get("total","")), "FAIL" if r.get("failed") else "PASS"])
rows.append(["TOTAL", str(RES.get("total","")), str(RES.get("failed",""))+" FAIL"])
story.append(table(rows,[92*mm,24*mm,30*mm]))
sec("How to read this", RES.get("classification","Suite totals are produced by the project's RGPS runner, which executes every historical gate plus the Stage 03.6 additions. A gate is only marked pass when its own summary reports zero failures."))
sec("Not covered", "The live ITDM suite creates and removes a temporary account and is excluded from the default run by design. Physical device suites cannot execute without the devices. Neither is counted as passing.")

# ---------------- 32 ----------------
group("Production deployment")
sec("Backend", "The <b>ai-hub</b> function was deployed to the linked production project. Unauthenticated requests are rejected with 401 before any action, which confirms the function is live and the authentication gate is first. Authenticated actions could not be exercised without an owner credential.")
sec("Website", "The static site deploys from the repository's website directory on push. The asset versions were bumped so an existing Tesla browser cache cannot serve the previous AI hub module or the previous Plexla page. Production smoke verification is reported separately from this build step.")

# ---------------- 33 ----------------
group("Android release")
story.append(table([["Property","Value"],
    ["Version","1.3.6"],
    ["versionCode","10"],
    ["Package","com.sinistero.sevt.voicecompanion"],
    ["APK SHA-256",RES.get("apkSha256","(rebuilt)")],
    ["APK size",RES.get("apkSize","")],
    ["Signing certificate SHA-256","3d853599bd8567a5b2ead6af042ed0de223f001f58dc8c026274ee3f4b2988e1"],
    ["Compilation","compileReleaseKotlin and assembleRelease succeeded"],
    ["Upgrade","In place over 1.3.5; identical signing key; no uninstall"]],[52*mm,128*mm]))
sec("Why a new APK", "The UDCS wiring and the Android AI hub are Kotlin source changes. Reporting them without a signed package would repeat the previous mistake of describing source-only work as installed functionality.")

# ---------------- 34 ----------------
group("Connector package verification")
story.append(table([["Property","Value"],
    ["Package","PLEXLA_Media_Server_Connector_v2_R6.zip"],
    ["Connector version","2.2.4"],
    ["Files","32 (31 manifest entries + the manifest)"],
    ["ZIP SHA-256","a4568f08f80326f0363104c28cdfebce4a0c8cb81eb3ded0fd24180b4a1c5f13"],
    ["Extraction test","Isolated temporary directory, real Expand-Archive"],
    ["Runtime test","Packaged server.js started and listened; version and health read"],
    ["Endpoint test","Real HTTP availability calls against stub Plex and stub auth"]],[52*mm,128*mm]))
sec("Not verified", "Installation on the owner's Media PC, the real Plex library, real storage drives and a real trailer lookup remain owner actions.")

# ---------------- 35 ----------------
group("Evidence — screenshots")
sec("Accuracy", "Every figure below was captured from the actual running page at the exact Tesla viewport, after the AI hub had rendered. The provider and configuration responses were controlled in the page so the three-field layout, the picker and the connected state could be captured without an owner credential. They are interface evidence, not proof of live provider inference, and are labelled that way.")
sec("Android", "No Android screenshot is included. There is no device in this environment. Claiming otherwise would repeat an earlier reporting defect.")
for _w, _h in [(1920,1140),(1180,980),(1920,1079),(1180,919)]:
    story.append(P("AI Integration Hub — %d\u00d7%d" % (_w,_h), H3))
    story.append(shot("uaih-three-field-%dx%d.png" % (_w,_h), "Three-field hub at %d\u00d7%d. Controlled provider responses; interface evidence only." % (_w,_h)))
    story.append(shot("uaih-connected-%dx%d.png" % (_w,_h), "Test Connection result at %d\u00d7%d, with the honest unavailable-balance line." % (_w,_h)))

# ---------------- 36 ----------------
group("Outstanding blockers")
story.append(table([["Requirement","Blocker","What would close it"],
    ["Physical UDCS acceptance","No Samsung device here","Install 1.3.6, press the microphone, confirm local listening and target delivery"],
    ["Live provider inference","No owner API key","Enter a key in the hub, Test Connection, confirm the model answers"],
    ["Private AI connector","Not built; public gateway must not reach private networks","Build the authenticated connector or use a tunnel-hosted HTTPS endpoint"],
    ["TMDB trailer activation","No Media PC access or key","Install R6, set the key, validate providers, play a real trailer"],
    ["My Plex / profiles","Not implemented","Dedicated workstream"],
    ["Multi-server","Not implemented","Dedicated workstream"],
    ["Availability filters","Not wired into ALFS","Connect MAS states to the filter query"],
    ["Full DNS pinning","Runtime limitation","Connector-side egress or a pinned-address client"]],[42*mm,58*mm,80*mm]))

# ---------------- 37 ----------------
group("Owner acceptance checklist")
story.append(table([["Device","Actions"],
    ["Samsung","Install 1.3.6 in place. Confirm the header shows the target state, not \u201cUnpaired\u201d. Press the microphone with a target selected: recognition must start. Deselect the target: recognition must still start and state that delivery is local. Re-select the Tesla and speak a command; confirm it executes only there. Open Settings → AI Integration Hub, pick a provider, confirm the model list fills, enter a key, press Test Connection, then Save &amp; Activate."],
    ["Main PC","Open Settings → AI. Confirm three fields only. Press Test Connection with a wrong key: the previous configuration must remain active. Enter a correct key, test, save, and check the balance line. Open Settings → Backup &amp; Restore, download a backup, change a preference, preview the backup, apply it."],
    ["Media PC","Install R6 and confirm /local/status reports 2.2.4. Open Plexla, use Check Availability on a title with a second version and on one whose drive is disconnected. Confirm the message names the reason instead of claiming the file was deleted."],
    ["Tesla","At 1920×1140 and 1180×980, open Settings → AI and confirm the provider and model pickers open with one scrolling list. Open Media → Plexla and confirm initial artwork renders without a refresh."],
    ["AI Host PC","If private inference is wanted, expose Ollama or LM Studio through an authenticated HTTPS tunnel hostname, set it as Custom Provider, and test. A bare LAN address is expected to be refused."]],[24*mm,156*mm]))

# ---------------- 38 ----------------
group("Final verdict")
sec("Verdict", "Stage 03.6 removes the confirmed cause of the microphone deadlock rather than working around it, unifies the target state the owner sees with the authorization the system enforces, moves AI testing to a transactional model that cannot destroy a working configuration, extends the same protected AI configuration to Android, and turns connector availability into an asynchronous, version-aware, honestly classified system. Backup &amp; Restore moved from design to a working, tested, secret-free implementation.")
sec("What is not done", "My Plex profiles, multi-server management, availability-aware library filters and the private-inference connector remain open. Live provider inference and every physical acceptance step remain unverified because the required credentials and devices are not present in this environment. None of these is described as complete.")
sec("Stop", "Stage 03.6 stops here for the owner's consolidated review.")

doc=BaseDocTemplate(OUT,pagesize=A4,leftMargin=15*mm,rightMargin=15*mm,topMargin=14*mm,bottomMargin=16*mm,title="SEVT Stage 03.6 Report",author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p",frames=[Frame(doc.leftMargin,doc.bottomMargin,doc.width,doc.height)])])
doc.build(story,canvasmaker=NC)
print("written",OUT,"groups",n[0])
