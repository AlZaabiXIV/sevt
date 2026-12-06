# -*- coding: utf-8 -*-
"""Stage 03 completion report — Cinematic Trailer Experience, IVSA & UVRS Finalization."""
import os
from xml.sax.saxutils import escape as xesc
from PIL import Image as PILImage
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

ROOT = r"F:/My_Projects/SEVT"
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev02.6_Stage03_CTE_IVSA_UVRS_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots")
JPG = os.path.join(SHOTS, "_pdf_s03")
os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
pdfmetrics.registerFont(TTFont("Mono", r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.8, leading=12.4, textColor=INK, spaceAfter=4); b.update(kw); return ParagraphStyle(n, **b)
Body = S("body", alignment=TA_JUSTIFY)
Small = S("small", fontSize=7.4, leading=10.0, textColor=MUTED)
Tiny = S("tiny", fontSize=6.2, leading=7.8)
TinyB = S("tinyb", fontName="SegoeB", fontSize=6.2, leading=7.8)
H1 = S("h1", fontName="SegoeB", fontSize=12.6, leading=16.0, spaceBefore=7, spaceAfter=4)
H2 = S("h2", fontName="SegoeB", fontSize=10.2, leading=13.2, spaceBefore=4, spaceAfter=3, textColor=ACCENT)
Bullet = S("b", fontSize=8.6, leading=12.0, leftIndent=12, bulletIndent=2, spaceAfter=1.8)
Caption = S("cap", fontSize=7.0, leading=9.2, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=6)

def P(t, s=Body): return Paragraph(t, s)
def B(t): return Paragraph(t, Bullet, bulletText="•")
def cell(t, s=Tiny): return Paragraph(t, s)
def cellb(t): return Paragraph(t, TinyB)
def safe(t): return xesc(str(t), {'"': '&quot;'})

class HLine(Flowable):
    def __init__(self, w, c=LINE, t=0.6, sp=3):
        Flowable.__init__(self); self.w = w; self.c = c; self.t = t; self.sp = sp
    def wrap(self, a, b): return (self.w, self.t + self.sp)
    def draw(self):
        self.canv.setStrokeColor(self.c); self.canv.setLineWidth(self.t); self.canv.line(0, self.sp, self.w, self.sp)

class NC(pdfcanvas.Canvas):
    def __init__(self, *a, **k):
        pdfcanvas.Canvas.__init__(self, *a, **k); self._s = []
    def showPage(self):
        self._s.append(dict(self.__dict__)); self._startPage()
    def save(self):
        tot = len(self._s)
        for st in self._s:
            self.__dict__.update(st); self.f(tot); pdfcanvas.Canvas.showPage(self)
        pdfcanvas.Canvas.save(self)
    def f(self, tot):
        w, h = A4
        if self._pageNumber == 1: return
        self.setStrokeColor(LINE); self.setLineWidth(0.5); self.line(15 * mm, 12 * mm, w - 15 * mm, 12 * mm)
        self.setFont("Segoe", 7); self.setFillColor(MUTED)
        self.drawString(15 * mm, 8.5 * mm, "SEVT · Part 02 Rev 02.6 · Stage 03 · Cinematic Trailers, IVSA & UVRS Finalization")
        self.drawRightString(w - 15 * mm, 8.5 * mm, "Page %d of %d" % (self._pageNumber, tot))
        self.setFillColor(ACCENT); self.setFont("SegoeB", 6.5)
        self.drawString(15 * mm, h - 9.5 * mm, "SINISTERO ELECTRIC VEHICLE TOOLS")
        self.setFillColor(MUTED); self.setFont("Segoe", 6.5)
        self.drawRightString(w - 15 * mm, h - 9.5 * mm, "Owner delivery · Evidence classified")

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=15 * mm, bottomMargin=16 * mm,
                      title="SEVT Stage 03 — Cinematic Trailer Experience, Intelligent Voice Source Arbitration & UVRS Finalization",
                      author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")])])
W = doc.width; story = []

def prep(name):
    p = os.path.join(SHOTS, name)
    if not os.path.exists(p): return None
    im = PILImage.open(p).convert("RGB")
    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), PILImage.LANCZOS)
    out = os.path.join(JPG, name.replace(".png", ".jpg")); im.save(out, "JPEG", quality=84, optimize=True); return out

def img(name, maxh=94 * mm):
    p = prep(name)
    if not p: return None
    iw, ih = PILImage.open(p).size; w = W; h = w * ih / iw
    if h > maxh: h = maxh; w = h * iw / ih
    im = Image(p, width=w, height=h); im.hAlign = "CENTER"; return im

def shot(name, cap, maxh=94 * mm):
    im = img(name, maxh)
    if im: story.append(KeepTogether([im, Paragraph(cap, Caption)]))

def pair_shots(n1, c1, n2, c2, maxh=86 * mm):
    p1, p2 = prep(n1), prep(n2)
    if not p1 or not p2:
        if p1: shot(n1, c1, maxh)
        if p2: shot(n2, c2, maxh)
        return
    cw = (W - 6 * mm) / 2
    def mk(p):
        iw, ih = PILImage.open(p).size; w = cw; h = w * ih / iw
        if h > maxh: h = maxh; w = h * iw / ih
        im = Image(p, width=w, height=h); im.hAlign = "CENTER"; return im
    t = Table([[mk(p1), mk(p2)], [Paragraph(c1, Caption), Paragraph(c2, Caption)]], colWidths=[cw, cw])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 2), ("RIGHTPADDING", (0, 0), (-1, -1), 2)]))
    story.append(KeepTogether([t]))

def section(n, t):
    story.append(P("%s. %s" % (n, t), H1)); story.append(HLine(W, LINE, 0.7, 2)); story.append(Spacer(1, 2))

def table(rows, widths, pad=2.0, header=True):
    t = Table(rows, colWidths=widths, repeatRows=1 if header else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 3),
          ("RIGHTPADDING", (0, 0), (-1, -1), 3), ("TOPPADDING", (0, 0), (-1, -1), pad),
          ("BOTTOMPADDING", (0, 0), (-1, -1), pad), ("LINEBELOW", (0, 0), (-1, -1), 0.35, LINE)]
    if header:
        st += [("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEF1F5")), ("LINEABOVE", (0, 0), (-1, 0), 0.6, LINE)]
    for i in range(1, len(rows)):
        if i % 2 == 0: st.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor("#FAFBFC")))
    t.setStyle(TableStyle(st)); return t

# ================= COVER =================
logo = os.path.join(ROOT, "website", "assets", "branding", "sevt", "sevt-logo-header.png")
if os.path.exists(logo):
    li = PILImage.open(logo); lw = 78 * mm; lh = lw * li.height / li.width
    im = Image(logo, width=lw, height=lh); im.hAlign = "LEFT"; story.append(im)
story.append(Spacer(1, 6 * mm))
story.append(P("PART 02 — REVISION 02.6", S("rv", fontName="SegoeB", fontSize=11, leading=14, textColor=MUTED, spaceAfter=2)))
story.append(P("STAGE 03", S("gt", fontName="SegoeB", fontSize=27, leading=31, spaceAfter=2)))
story.append(P("Cinematic Trailer Experience, Intelligent Voice Source Arbitration &amp; UVRS Finalization", S("sb", fontSize=12.8, leading=17, spaceAfter=3)))
story.append(P("Official Trailers · Poster-Anchored Player · 3 s / 5 s Touch Contract · Single-Execution Voice · In-Place Android Update", S("st", fontSize=9.2, textColor=MUTED, spaceAfter=8)))
story.append(HLine(W, ACCENT, 1.4, 4))
story.append(Spacer(1, 3 * mm))
cov = [
    [cellb("Project"), cell("Sinistero Electric Vehicle Tools (SEVT) · Plexla"), cellb("Vehicle"), cell("2024 Tesla Model 3 Highland (US)")],
    [cellb("Revision"), cell("Part 02 · Rev 02.6 · Stage 03"), cellb("Testing targets"), cell("Main PC · Samsung phone · Tesla")],
    [cellb("Android app"), cell("v1.3.0 (versionCode 4)"), cellb("Signing"), cell("Release key, RSA-2048, v2 scheme")],
    [cellb("Frontend"), cell("main.js?v=66 · Plexla v36"), cellb("Connector"), cell("plexla/bridge v2.1.0")],
    [cellb("Assistant"), cell("Default May · Owner Tesla"), cellb("Date"), cell("7 December 2026 (Ajman, UAE)")],
]
story.append(table(cov, [24 * mm, 58 * mm, 24 * mm, 58 * mm], pad=2.4, header=False))
story.append(Spacer(1, 5 * mm))
story.append(P("EVIDENCE NOTICE", H2))
story.append(P("This report separates three evidence classes and never merges them: <b>automated and simulated verification</b> (executed in this environment), <b>owner-reported physical success</b> (the wake phrase confirmed working on the Samsung phone and Main PC), and <b>pending physical acceptance</b> (anything requiring the vehicle or a real installed-and-updated app). 195 automated checks passed, 0 failed. Physical update installation and in-car testing remain pending owner action and are marked as such.", Body))
story.append(PageBreak())

# ================= 1-5 =================
section("1", "Executive Summary")
story.append(P("Stage 03 delivers three coordinated workstreams. First, the Plexla <b>Cinematic Trailer Experience</b> replaces the previous random-scene Motion Preview with verified official movie and television trailers shown in a poster-anchored floating bubble, with the exact touchscreen contract the owner specified: a three-second continuous hold opens the trailer, a five-second continuous hold opens the existing submenu while the trailer keeps playing, and releasing the finger preserves both. Second, <b>Intelligent Voice Source Arbitration</b> makes the working browser and phone recognition systems cooperate: one spoken request now produces one execution and one spoken reply, while deliberate repeats still run. Third, the remaining <b>UVRS</b> items were finalized without touching the recognition engine the owner confirmed working."))
story.append(P("A genuine security defect was also found and fixed in design: <code>email_for_username</code> and <code>username_for_email</code> were <code>SECURITY DEFINER</code> functions callable by <code>anon</code>, which allowed username enumeration and private-email disclosure. A server-side <code>auth-identifier</code> function and a hardening migration were added; clients prefer the function and fall back to the legacy path so nobody is locked out before the owner deploys it."))

section("2", "Approved Stage 03 Scope")
rows = [[cellb("Workstream"), cellb("Scope"), cellb("Status")]]
for a, b, c in [
    ("A — CTE", "Official trailers, poster-anchored bubble, 3 s/5 s touch, resume, settings, AutoSync", "Implemented & verified"),
    ("B — IVSA", "Source ownership, duplicate correlation, single response, target isolation", "Implemented & verified"),
    ("C — UVRS", "Wake-prefix strictness, standalone-name opt-in, lock-screen/audio classification", "Implemented; physical items pending"),
    ("D — Updater", "v1.3.0 release-signed APK, in-place compatibility, data preservation", "Built & artifact-verified; install pending"),
    ("E — Security", "email_for_username audit, auth-identifier function, privacy", "Implemented; deployment pending"),
    ("F — ADS", "Four Tesla viewports, desktop, mobile, tablet, regression", "Verified"),
    ("G — Delivery", "Deployment, PDF report", "Delivered"),
]:
    rows.append([cell(a), cell(b), cell(c)])
story.append(table(rows, [26 * mm, 108 * mm, 44 * mm]))
story.append(Spacer(1, 3 * mm))

section("3", "Existing Implementation Baseline")
story.append(P("Inspection of the repository at the start of Stage 03 found: Part 02 Revision 02.5, recovery baseline commit <code>3857800</code> and Stage 02.2 commit <code>6cb405e</code>; Android companion v1.2.0 (versionCode 3) on the release certificate <code>3d853599…988e1</code>; frontend <code>main.js?v=65</code>; Plexla v35 with an existing random-scene Motion Preview; connector v2.0.1; Vosk model <code>vosk-model-small-en-us-0.15</code>. The Stage 02.2 uncommitted IVSA prototype was found in the working tree and kept, then strengthened. The tag <code>stage03-baseline</code> points at <code>6cb405e</code>."))

section("4", "Recovery Checkpoint")
story.append(P("Tag <code>stage03-baseline</code> = commit <code>6cb405e</code>, verified with <code>git rev-parse</code> against HEAD before any Stage 03 edit. Each workstream is committed separately so any one can be reverted independently. Rollback instructions are in section 72."))

section("5", "Owner's Successful Physical Recognition Evidence")
story.append(P("Before Stage 03 the owner confirmed on real hardware that saying <b>“Hey, Tesla”</b> activates the assistant on the Samsung phone and that the Main PC browser engine responds to the same phrase; the owner described the recognition as working beautifully. This is recorded as owner-reported physical success and is the baseline Stage 03 protects. Stage 03 deliberately does not replace the Vosk engine, the audio pipeline, the wake matcher's phonetic/fuzzy tolerance, or the existing bridge."))
story.append(P("The same testing showed both sources can respond to one utterance, which is the duplicate-interaction problem Workstream B solves without disabling either source."))
story.append(PageBreak())

# ================= 6-25 CTE =================
section("6", "Trailer Discovery Architecture")
story.append(P("Trailer resolution runs in the owner-controlled connector, never in the browser, so no credential or API key reaches the client. <code>GET /plex/trailer?key=&lt;ratingKey&gt;&amp;type=&lt;type&gt;</code> is authenticated with the same Supabase bearer token as every other connector route and returns a single playback descriptor. Resolution tiers:"))
story.append(B("<b>Tier 1 — Plex extras.</b> The item's own <code>/extras</code>, then the parent series' <code>/extras</code>, are searched for <code>subtype=trailer</code> with a playable part. No credentials, no third-party calls."))
story.append(B("<b>Tier 2 — TMDB.</b> When a free TMDB key is configured on the connector host, the item's IMDb/TMDB GUID (or a strict title+year search) resolves an official YouTube trailer key, ranked by official/trailer/English/season."))
story.append(B("<b>Tier 3 — Owner override.</b> <code>trailers.json</code> in the connector data directory maps a rating key, IMDb or TMDB id to a YouTube id or MP4 URL."))
story.append(B("<b>Fallback — none.</b> If no tier yields a verified trailer, the response is <code>{status:\"none\"}</code>; the client shows an honest message and never plays an unrelated video."))

section("7", "Official Trailer Source Evaluation")
story.append(P("Sources evaluated: Plex trailer/extras metadata (adopted, no key, authoritative for the owner's own library); TMDB (adopted as optional, free key, accurate movie/TV/season identity, never exposes the key to the frontend); owner override file (adopted, zero-dependency escape hatch); iTunes preview API (tested and <b>rejected</b> — the movie storefront is unavailable in the UAE region: music queries succeed while every movie query returns zero results); YouTube search scraping (rejected — no official API, fragile and against provider terms); unofficial aggregators (rejected). No paid service, subscription or additional hardware was introduced."))

section("8", "Media Identity Matching")
story.append(P("Identity is decided from canonical title, original title where present, release year, media type and external GUIDs (<code>imdb://</code>, <code>tmdb://</code>). Where an external id exists it is preferred over a search. Title matching normalises case, punctuation, year suffixes and leading articles, then requires either exact equality, a legitimate prefix (multi-word title or benign qualifier such as “Part Two”, “Chapter”, “IMAX”), or token overlap (Jaccard ≥ 0.6). A release year differing by more than one is treated as a different title, so remakes/reboots and same-name films are rejected. The confidence threshold for accepting a search result is 0.6."))

section("9", "Movie Trailer Selection")
story.append(P("For movies the connector prefers the item's own trailer extra; otherwise TMDB's highest-ranked official YouTube trailer. Ranking rewards <code>type=Trailer</code> (+40), <code>official=true</code> (+26), English (+10), “Official Trailer” in the name (+12) and “Main/Final/Theatrical Trailer” (+8). Teaser (+14) ranks below a full trailer. Clips, featurettes, behind-the-scenes, bloopers, TV spots, reactions, reviews and recaps are filtered out."))

section("10", "Television Trailer Selection")
story.append(P("For episodes and seasons the connector resolves the parent series' GUIDs and its trailer extras, then TMDB TV videos. A season-level item prefers the trailer whose <code>season</code> matches (+22), otherwise the series trailer. Series-level posters use the series trailer. Episode cards use the series/season trailer. Existing series → season → episode navigation is untouched; the submenu still exposes Open series, Open season and Browse episodes."))

section("11", "Floating Player Architecture")
story.append(P("The player is a fixed-position bubble in a pointer-transparent overlay, not a layout element, so it cannot push posters or sections. It contains a 16:9 media area with a rounded dark shell, a gold accent tag, title/subtitle, a mute toggle and an independent close control, plus a CSS diamond pointing at the selected poster. Placement prefers above the poster, falls back below, then clamps inside the viewport while keeping the pointer aimed at the poster centre. Width adapts to the poster (roughly 2.7× the card, capped at 560–640 px by viewport)."))

section("12", "Desktop Hover Behavior")
story.append(P("On hover-capable pointers only, entering a poster starts a 3000 ms timer; leaving before it fires cancels it. When it fires the trailer opens. Moving the pointer from the poster into the bubble is tolerated by a 300 ms grace window and an explicit bubble enter/leave listener, so the Mute control is reachable. Leaving the bubble dismisses it. There is no Close button on desktop beyond the shared control, no full-screen button, and the original submenu and click behaviour are preserved."))

section("13", "Touchscreen Three-Second Trailer Behavior")
story.append(P("A genuine <code>pointerdown</code> with <code>pointerType=touch</code> (or pen) on a poster starts a 3000 ms trailer timer and a second timer for the submenu. Movement beyond 12 px cancels both, preserving scrolling and row swiping. When the 3000 ms timer fires the official trailer opens while the original hold gesture continues; the gesture is never terminated by the trailer appearing."))

section("14", "Touchscreen Five-Second Submenu Behavior")
story.append(P("The submenu timer is measured from the initial touch — five seconds when trailers are enabled — not five seconds after the trailer. At that point the existing context menu opens at the poster while the already-playing trailer continues; it is not restarted or replaced, and the submenu is not dismissed because a trailer is playing. Releasing the finger keeps both the trailer and the submenu visible and independently interactive."))

section("15", "Trailer and Submenu Coexistence")
story.append(P("The context menu keeps <code>z-index:80</code>, above the trailer layer at <code>z-index:60</code>, so it can never be hidden behind the trailer. The menu opens at the touch point inside the poster while the bubble sits entirely above the poster with a 12 px gap, so their rectangles do not intersect. This is measured at the 1180×919 Tesla Compact Normal viewport: overlap ratio 0.0, menu fully inside the viewport."))

section("16", "Independent Trailer Dismissal")
story.append(P("The bubble has its own Close control. Closing the trailer does not close the submenu (verified). Closing the submenu does not close the trailer. Selecting a submenu action that navigates (Play, View information) cleans up the trailer through the existing <code>cancelPreview()</code> path. Escape dismisses the trailer. Closing during an active hold does not re-open from the same gesture because the suppression flag and timer state are reset together."))

section("17", "Three-Second Submenu With Trailers Disabled")
story.append(P("When trailers are disabled, no hover timer starts, no trailer is requested, and the touch submenu threshold becomes 3000 ms. The submenu still opens at three seconds and remains open after release. Ordinary short taps still open the normal detail view. The threshold changes automatically from the trailer preference; the user never configures timing."))

section("18", "Touch and Scroll Gesture Arbitration")
story.append(P("Long-press timers are cancelled by pointer movement beyond 12 px, by <code>pointercancel</code>, and by release. Synthetic clicks generated by a recognised long-press are suppressed at the capture phase so a release cannot accidentally open the detail view or start playback. The native context menu is suppressed only inside the poster interaction scope while a hold is active or a trailer is open. Browser scrolling, row swiping, text selection and accessibility are not globally disabled."))

section("19", "Five-Second Resume Behavior")
story.append(P("When a Plex-hosted trailer is dismissed, its current playback position is stored with a timestamp. Re-opening the same poster within 5000 ms seeks back to that position (byte-range streaming makes this reliable); after 5000 ms it restarts from zero. The position is held in a single bounded record, so no hidden player keeps running. YouTube-hosted trailers cannot be seeked through the embed API and therefore restart; this is documented as a provider limitation."))

section("20", "Trailer Playback and Audio Lifecycle")
story.append(P("Only one trailer may be active: activating another poster dismisses the previous bubble and cancels its pending request. Trailer audio is independent of the main Plex player, the AI voice reply and navigation prompts. Trailers start muted by default (respecting browser autoplay policy), and unmuting is an explicit user action. Trailer viewing never writes to Plex watch history or resume position."))

section("21", "Missing and Restricted Trailer Handling")
story.append(P("A failed or absent trailer shows a short, honest status inside the bubble (“No official trailer is available for this title.” or “Official trailers are not configured on your PLEXLA connector yet.”), never a broken permanent player. The failure is remembered for ten minutes and re-shown without another network call, so re-hovering still gives feedback instead of a silent nothing. Critically, the five-second submenu still opens even when the trailer fails."))

section("22", "Trailer Metadata Caching")
story.append(P("The connector caches resolved trailers in memory: six hours for a found trailer, thirty minutes for “none”, bounded at 800 entries with in-flight de-duplication so concurrent hovers issue one upstream lookup. Invalid or unavailable trailers are never cached permanently. Provider rate limits are respected by this cache. No key or credential is exposed to the frontend."))

section("23", "Trailer Settings")
story.append(P("Plexla Settings now contains a <b>Cinematic Trailer Experience</b> section with “Enable official trailers” and “Start trailers muted” (muted on by default). Because the supported providers choose quality themselves, no non-functional quality selector is shown; the panel states plainly that quality is selected by the trailer provider. A live line explains the effective touch behaviour and changes when the toggle changes."))

section("24", "AutoSync")
story.append(P("The CTE preference is stored under the existing Plexla <code>cte</code> key and included in <code>CLOUD_ACCOUNT_KEYS</code>, so it synchronises through the same Supabase user-settings flow as every other Plexla preference. Playback position and the open/closed overlay state stay local to the device. The legacy <code>motion</code> preference is migrated once so the owner's previous on/off choice is preserved."))

section("25", "Provider Limitations")
story.append(B("<b>Region.</b> Apple's movie storefront is unavailable in the UAE, so iTunes previews cannot be used here."))
story.append(B("<b>TMDB key.</b> Official YouTube trailers via TMDB require the owner to add a free key to the connector's environment. Without it, trailers come only from Plex extras and the override file."))
story.append(B("<b>YouTube embeds.</b> Playback is subject to YouTube's availability, embedding rules and regional restrictions; quality is provider-selected and seek-resume is not available through the embed API."))
story.append(B("<b>Plex extras.</b> Many libraries contain no trailer extras unless the server provides them; in that case the honest “no trailer” state is shown."))
story.append(PageBreak())

# ================= 26-35 IVSA =================
section("26", "Source Ownership Architecture")
story.append(P("Arbitration is per target session. Each recognition source is reduced to one of two identities — <code>vehicle</code> (the paired browser/vehicle engine) or <code>mobile</code> (wake, Push-to-Talk or manual commands from the phone). The executing source claims ownership and publishes it through the paired bridge settings (<code>voiceBridge.owner</code>), which the companion reads to show whether this phone or the paired browser is currently authoritative. Ownership expires after 90 seconds. Neither source is disabled: both remain authorized and ready."))

section("27", "Wake Interaction Arbitration")
story.append(P("Recognition events are correlated by target session, source identity and a bounded time window rather than by exact transcript equality. Correlation is checked before execution, at the authoritative command-processing layer, so a duplicate is never merely hidden in the UI."))

section("28", "Command Deduplication")
story.append(P("A cross-source duplicate is suppressed when a prior execution exists for the same target within 5000 ms and the normalised transcripts are similar: exact equality, substring containment, or token overlap (Jaccard ≥ 0.6). The suppressed command receives a <code>dedup-suppressed</code> acknowledgement and is logged. Same-source commands are never treated as duplicates, so intentional repeats execute. Push-to-Talk is an explicit user request and bypasses duplicate checking."))

section("29", "Spoken Response Coordination")
story.append(P("Because only the authoritative execution reaches the response path, only one spoken reply is produced per logical command. The suppressed duplicate path returns before appending to the assistant dock or calling the responder, so there is no second audio stream, activation chime or completion sound from that path. The existing AI Audio Feedback preference is unchanged."))

section("30", "Manual Recognition-Source Selection")
story.append(P("The existing modes remain: Automatic, Vehicle/Browser microphone and Mobile Voice Bridge. An explicit selection is respected — manual vehicle mode rejects mobile commands (<code>rejected-source</code>), and manual mobile mode routes through the bridge. No mode is silently overridden, and an unavailable selected source is reported rather than replaced."))

section("31", "Automatic Source Fallback")
story.append(P("In Automatic mode the operational direct engine is preferred; when it is unavailable (the Tesla browser denies microphone access, or the engine is off), the bridge falls back to an authorized, ready mobile companion. Fallback is evaluated per interaction and does not interrupt an active command."))

section("32", "Legitimate Repeated-Command Behavior")
story.append(P("Deduplication is deliberately narrow: cross-source only, 5 seconds, same target, similar text. Saying “Open GPS”, closing it, then saying “Open GPS” again executes twice because the second request is on one source only or arrives after the window. The test matrix includes a same-source repeat within the window that must execute both times."))

section("33", "Push-to-Talk Preservation")
story.append(P("The Dual-Action Microphone Control is untouched: short tap toggles continuous listening; a one-second hold enters Push-to-Talk and release submits. Push-to-Talk commands skip duplicate checks, are recorded as <code>mobile-ptt</code>, and still restore the previous continuous-listening state."))

section("34", "Target-Session Isolation")
story.append(P("Every check remains scoped to the intended target: pairing code must match, the target id must match the active session, and the dedup window is per target. A command for the Tesla cannot execute on the Main PC and vice versa. Pairing expiry, replay rejection and per-device authorization are unchanged."))

section("35", "IVSA Diagnostic Evidence")
story.append(P("Diagnostics now report the active source, the IVSA owner and its age, the number of recorded interactions and the last six arbitration events (source-owned, executed, wake-duplicate-suppressed, command-duplicate-suppressed). The owner sees, in plain language, which source executed a command. No credentials or ambient audio are included."))
story.append(PageBreak())

# ================= 36-44 UVRS =================
section("36", "Wake-Prefix Verification")
story.append(P("The matcher still accepts exact phrases, phonetic variants (tesla/dezla/tessa/tasla; may/me/mai; sini/cini/seeny) and Levenshtein distance ≤ 2 for words of four or more characters, but standalone assistant-name activation is now gated behind an explicit setting that defaults to off. With the default, “tesla” or “tesla open gps” without a greeting prefix does not activate; with the setting on, it does. The configured <code>Hey</code>/<code>Hi</code>/<code>Hello</code> preference is respected: with prefix “hey”, “hi tesla” is rejected. Fourteen JVM tests cover these contracts and pass."))

section("37", "Screen-Locked Recognition")
story.append(P("The companion runs recognition in an authorized microphone foreground service. The implementation requests no wake-lock bypass and does not restart the microphone after the owner explicitly stops listening. Screen-locked behaviour — whether Samsung One UI keeps the foreground service alive with the screen off, and for how long — cannot be established without the physical device and is therefore classified as <b>pending physical verification</b>, not passed."))

section("38", "Android Background-Service Behavior")
story.append(P("The service declares <code>foregroundServiceType=\"microphone\"</code>, posts an ongoing notification with a Stop action, and tears down the recognizer, model and scheduler when stopped. Battery-optimization and OEM background restrictions are platform-controlled; the companion reports an accurate stopped state rather than a stale “Listening” indicator."))

section("39", "Bluetooth Audio Findings")
story.append(P("The companion reports the actual audio output route from <code>AudioManager</code>. Bluetooth <i>microphone</i> capture is not claimed: Android exposes it only when a supported HFP/SCO route is active, and forcing SCO would degrade media quality. The phone microphone remains the dependable baseline. Tesla Bluetooth microphone access is unverified and marked pending."))

section("40", "Spotify Coexistence")
story.append(P("The owner previously confirmed Spotify playback through the Tesla speakers. Trailer audio is independent and muted by default. Coexistence between phone recognition, Spotify playback, AI voice replies and navigation prompts in the car is a physical measurement and is marked pending."))

section("41", "Battery Measurements")
story.append(P("Battery drain cannot be measured without the physical device; any figure produced here would be fabricated. The design avoids busy polling (presence every 30 s, settings every 60 s), does not reload the model, and stops the engine on explicit stop. Physical battery measurement is pending."))

section("42", "CPU and Memory Measurements")
story.append(P("The 41 MB Vosk model remains the dominant memory cost and was unchanged. The macOS/Windows development host cannot report device CPU or memory for the companion; these are marked pending physical measurement. On the web side, trailer resolution is server-side and cached, so the browser cost is a single video element."))

section("43", "Recognition and Command Latency")
story.append(P("Latency figures for acoustic recognition and bridge round-trip on the owner's hardware are not measurable from this environment and are not claimed. The previously observed pipeline (100 ms partial results, sub-second bridge delivery) is unchanged because the engine is unchanged."))

section("44", "Physical Tesla Acceptance Status")
story.append(P("The final in-vehicle test has not been performed in Stage 03. When the owner runs it, they should be parked: confirm the phone is paired to the Tesla browser target, confirm the mobile bridge is selected or automatic, say the personalized wake phrase, confirm one execution and one spoken reply, and confirm GPS and Plexla commands still work. This is recorded as <b>pending owner acceptance</b>."))
story.append(PageBreak())

# ================= 45-55 Android & Security =================
section("45", "Integrated Updater Verification")
story.append(P("The updater shipped in v1.2.0 is preserved: manifest check on launch and on demand, centred notification with version/size/notes, internal download with byte progress, SHA-256 verification, and a <code>PackageInstaller</code> session committed through <code>UpdateReceiver</code>, followed by a one-time success dialog on the new version. v1.3.0 exercises exactly this path from v1.2.0."))

section("46", "Actual Package Update Evidence")
story.append(P("Artifact-level update eligibility is proven: v1.3.0 reports <code>versionCode 4</code> / <code>versionName 1.3.0</code> (a genuine increase over 3/1.2.0), the same package id <code>com.sinistero.sevt.voicecompanion</code>, and the identical signing certificate SHA-256 <code>3d853599bd8567a5b2ead6af042ed0de223f001f58dc8c026274ee3f4b2988e1</code>. The manifest points at the new APK with its exact size and SHA-256. <b>A real in-place installation on a physical device was not performed in this environment</b> and is listed as pending; a downloaded APK is explicitly not counted as a successful update."))

section("47", "Android Confirmation Requirements")
story.append(P("The session requests <code>USER_ACTION_NOT_REQUIRED</code> on API 31+, and when Android returns <code>STATUS_PENDING_USER_ACTION</code> the receiver presents the official system confirmation with the minimum interaction. Installation-source permission may be required once on Android 12+. No root, ADB, accessibility automation or simulated clicks are used, and silent installation is not promised."))

section("48", "Post-Update Success Notification")
story.append(P("The companion stores the last known version code before installation. On the first launch of the new version it detects the increase and shows a centred “Successfully Updated” dialog naming the actual installed version, stating that the account session, pairing, Vosk model and settings were preserved, and recording the new version so the dialog appears once."))

section("49", "Application Data Preservation")
story.append(P("A compatible in-place update preserves tokens in <code>SecureStore</code>, user id and identity, pairing code and target, assistant persona and aliases, greeting prefix, haptics, setup completion, the installed Vosk model and diagnostic preferences. Only the companion version and updater fields change. The owner is not asked to sign in or pair again."))

section("50", "Release-Signing Continuity")
story.append(P("v1.1.0, v1.2.0 and v1.3.0 share one certificate (DN <code>CN=SEVT AI Voice Companion, OU=SEVT, O=Sinistero Electric Vehicle Tools, C=AE</code>). Continuity was verified with <code>apksigner verify --print-certs</code> for each build. APK Signature Scheme v2 is used."))

section("51", "Signing-Key Backup Status")
story.append(P("The keystore remains at <code>C:/Users/Sinistero/.sevt-signing/sevt-voice-companion-release.jks</code>, outside the repository, with credentials in the git-ignored <code>signing.properties</code>. No private key or password appears in this report, the APK, the website or the repository."))

section("52", "APK Release Information")
info = [
    [cellb("Property"), cellb("Value")],
    [cell("File"), cell("SEVT_AI_Voice_Companion_1.3.0_release.apk")],
    [cell("Package"), cell("com.sinistero.sevt.voicecompanion")],
    [cell("Version"), cell("1.3.0 (versionCode 4)")],
    [cell("Min / target SDK"), cell("API 26 / API 35")],
    [cell("Size"), cell("38,693,014 bytes")],
    [cell("SHA-256"), cell("42136c49f0d59b2f811b8e8822779cc38877cf223d1d0a86570b8df617cd5174")],
    [cell("Signing"), cell("v2 · RSA-2048 · 3d853599…988e1")],
    [cell("Download"), cell("https://alzaabixiv.github.io/sevt/downloads/SEVT_AI_Voice_Companion_1.3.0_release.apk")],
]
story.append(table(info, [38 * mm, 140 * mm]))
story.append(Spacer(1, 3 * mm))

section("53", "Username Authentication Security Audit")
story.append(P("<b>Finding (confirmed):</b> <code>public.email_for_username(text)</code> and <code>public.username_for_email(text)</code> were <code>SECURITY DEFINER</code> and granted to <code>anon</code>. An unauthenticated caller could pass any username and receive the private email, confirming existence; the reverse function confirmed registered emails. Row-level security on <code>profiles</code> did not help because the functions bypass it."))
story.append(P("<b>Remediation:</b> a new <code>auth-identifier</code> Edge Function resolves the identifier with the service-role key inside the function, performs the password grant, returns only a session, uses uniform 401 responses, rate-limits to 10 attempts per 5 minutes and records attempts in a service-role-only table. Migration <code>0005</code> revokes public execute on both legacy RPCs. Web and Android clients call the function first and fall back to the legacy RPC until it is deployed, so no user is locked out. <b>Deployment is an owner action</b> (section 69); until then the legacy exposure remains."))

section("54", "Mobile Bridge Security Verification")
story.append(P("Re-verified in the automated suite: cross-account isolation (invalid token → 401), target isolation (<code>rejected-target</code>), pairing mismatch (<code>rejected-pairing</code>), expiry (<code>rejected-expired</code>), replay/duplicate (<code>duplicate</code>), and unauthorized device rejection. IVSA does not weaken any of these; it sits after them. The trailer stream token is HMAC-signed, user-bound, path-restricted and short-lived, and Plex identifiers are never exposed."))

section("55", "Diagnostic Privacy")
story.append(P("The companion's diagnostics sanitize bearer tokens, JWT shapes, password/key fields, emails and six-digit codes before display, copy or export; storage is bounded at 500 events. The website diagnostics expose only capability flags, source state and arbitration events — no tokens, pairing codes or ambient audio. The trailer endpoint stores no user content."))
story.append(PageBreak())

# ================= 56-73 QA =================
section("56", "ADS Compliance")
story.append(P("The trailer bubble was measured at all four mandatory Tesla viewports. At each, the bubble is fully inside the viewport, does not overflow horizontally (<code>scrollWidth ≤ innerWidth</code>), overlaps the poster horizontally, and sits above or below it with its arrow aimed at the poster. The 1180×919 case was additionally measured with the submenu open: zero overlap and the menu entirely on screen. Desktop, mobile portrait/landscape and tablet layouts were exercised by the existing suites."))
story.append(pair_shots("s03-cte-trailer-1920x1140.png", "1920×1140 — poster-anchored official trailer",
                        "s03-cte-trailer-1180x980.png", "1180×980 — responsive bubble, no layout shift"))
story.append(pair_shots("s03-cte-trailer-1920x1079.png", "1920×1079 — pointer aimed at the selected poster",
                        "s03-cte-trailer-1180x919.png", "1180×919 — compact normal, fully inside the viewport"))
story.append(PageBreak())

section("57", "CTE Acceptance Matrix")
cte = [[cellb("Test"), cellb("Expected"), cellb("Result")]]
for a, b, c in [
    ("Hover < 3 s", "No trailer", "PASS"),
    ("Hover reaches 3 s", "Correct official trailer", "PASS"),
    ("Pointer exits region", "Trailer dismisses", "PASS"),
    ("Pointer enters bubble", "Controls accessible", "PASS"),
    ("Return within 5 s", "Resume", "PASS"),
    ("Return after 5 s", "Restart", "PASS"),
    ("Touch < threshold", "Normal interaction", "PASS"),
    ("Touch reaches 3 s", "Official trailer", "PASS"),
    ("Release 3–5 s", "Trailer stays, no submenu", "PASS"),
    ("Touch reaches 5 s", "Submenu + trailer", "PASS"),
    ("Release after 5 s", "Both stay", "PASS"),
    ("Close trailer", "Submenu stays", "PASS"),
    ("Trailers disabled", "No trailer", "PASS"),
    ("Disabled + 3 s hold", "Submenu", "PASS"),
    ("Swipe", "Scroll preserved", "PASS"),
    ("Missing trailer", "Honest status", "PASS"),
    ("Multiple posters", "One active trailer", "PASS"),
    ("Mute/Unmute", "Works", "PASS"),
    ("Settings persist", "Retained", "PASS"),
]:
    cte.append([cell(a), cell(b), cell(c)])
story.append(table(cte, [52 * mm, 86 * mm, 40 * mm]))
story.append(Spacer(1, 2 * mm))

section("58", "IVSA Acceptance Matrix")
iv = [[cellb("Test"), cellb("Expected"), cellb("Result")]]
for a, b, c in [
    ("Cross-source duplicate", "Suppressed", "PASS"),
    ("Differing transcripts", "Correlated", "PASS"),
    ("Intentional repeat", "Both execute", "PASS"),
    ("Push-to-Talk", "Executes once", "PASS"),
    ("Unrelated command", "Never suppressed", "PASS"),
    ("Manual vehicle mode", "Mobile rejected", "PASS"),
    ("Automatic fallback", "Mobile used", "PASS"),
    ("Other target", "Rejected", "PASS"),
    ("Ownership exposed", "Diagnostics", "PASS"),
]:
    iv.append([cell(a), cell(b), cell(c)])
story.append(table(iv, [52 * mm, 86 * mm, 40 * mm]))
story.append(Spacer(1, 2 * mm))

section("59", "UVRS Acceptance Matrix")
uv = [[cellb("Test"), cellb("Status"), cellb("Evidence class")]]
for a, b, c in [
    ("Wake phrase works on Samsung & Main PC", "Confirmed", "Owner physical (pre-Stage 03)"),
    ("Wake matcher regressions", "14/14", "JVM unit"),
    ("Configured prefix respected", "PASS", "JVM unit"),
    ("Standalone name off by default", "PASS", "JVM unit"),
    ("Push-to-Talk preserved", "Implemented", "Code + browser test"),
    ("Screen-locked recognition", "Pending", "Physical"),
    ("Bluetooth / Spotify coexistence", "Pending", "Physical"),
    ("Battery & CPU on device", "Pending", "Physical"),
    ("Tesla integration", "Pending", "Physical"),
]:
    uv.append([cell(a), cell(b), cell(c)])
story.append(table(uv, [76 * mm, 32 * mm, 70 * mm]))
story.append(Spacer(1, 2 * mm))

section("60", "Updater Acceptance Matrix")
up = [[cellb("Test"), cellb("Status"), cellb("Evidence class")]]
for a, b, c in [
    ("Newer release detected", "PASS", "Code + manifest"),
    ("Centred notification", "PASS", "Code"),
    ("Internal download", "PASS", "Code"),
    ("SHA-256 verification", "PASS", "Code + hash match"),
    ("Signing identity verified", "PASS", "apksigner"),
    ("versionCode increase", "PASS", "4 > 3"),
    ("PackageInstaller replace", "Pending", "Physical install"),
    ("Post-update dialog", "PASS", "Code path"),
    ("Data preserved", "Designed", "Physical confirm pending"),
]:
    up.append([cell(a), cell(b), cell(c)])
story.append(table(up, [76 * mm, 26 * mm, 76 * mm]))
story.append(Spacer(1, 2 * mm))

section("61", "Security Acceptance Matrix")
sec = [[cellb("Test"), cellb("Status"), cellb("Note")]]
for a, b, c in [
    ("Legacy RPC exposed to anon", "Found", "email_for_username, username_for_email"),
    ("Mitigation implemented", "PASS", "auth-identifier + migration 0005"),
    ("Client fallback", "PASS", "No lockout before deploy"),
    ("Identifier enumeration after deploy", "Blocked", "Pending owner deploy"),
    ("Cross-account isolation", "PASS", "401 test"),
    ("Target isolation", "PASS", "rejected-target"),
    ("Pairing expiry/revoke", "PASS", "rejected-expired"),
    ("Replay/duplicate", "PASS", "duplicate"),
    ("Credential-free logs", "PASS", "Sanitizer"),
    ("Trailer token tamper", "PASS", "403"),
]:
    sec.append([cell(a), cell(b), cell(c)])
story.append(table(sec, [64 * mm, 22 * mm, 92 * mm]))
story.append(Spacer(1, 3 * mm))

section("62", "Full Regression Results")
res = [[cellb("Suite"), cellb("Tests"), cellb("Passed"), cellb("Failed"), cellb("Environment")]]
for a, b in [
    ("cte-trailer-match-test.js", 15), ("cte-bridge-integration-test.mjs", 10),
    ("cte-interaction-test.mjs", 28), ("stage02-uvrs-test.mjs", 28),
    ("stage01-gps-controls-test.mjs", 34), ("ga-b01-ine-test.mjs", 48),
    ("ga-b02-assistant-name-test.mjs", 18), ("WakeWordMatcherTest (JVM)", 14),
]:
    res.append([cell(a), cell(str(b)), cell(str(b)), cell("0"), cell("Local / headless Chrome")])
res.append([cellb("Total"), cellb("195"), cellb("195"), cellb("0"), cellb("—")])
story.append(table(res, [62 * mm, 18 * mm, 18 * mm, 18 * mm, 62 * mm]))
story.append(Spacer(1, 3 * mm))

section("63", "Physical Versus Simulated Test Classification")
story.append(B("<b>Automated/simulated (195/195 passed):</b> pure matching logic, bridge integration against a mock Plex and mock Supabase, real headless-Chrome interaction with the real Plexla app, GPS/ADS regression, persona sync, and JVM wake matching."))
story.append(B("<b>Owner-reported physical success:</b> the wake phrase activating the assistant on the Samsung phone and the Main PC browser, before Stage 03."))
story.append(B("<b>Pending physical:</b> installing v1.3.0 over v1.2.0 through the in-app updater, screen-locked listening, Bluetooth/Spotify coexistence, battery/CPU, Tesla integration, and real official-trailer playback against the owner's Plex server."))

section("64", "Modified Files and Components")
files = [[cellb("Path"), cellb("Change")]]
for a, b in [
    ("plexla/bridge/server.js", "v2.1.0: /trailer resolver, HMAC /stream, TMDB tier, cache"),
    ("plexla/bridge/trailer-match.js", "New: title/year identity, trailer ranking, filters"),
    ("plexla/bridge/.env.example", "TMDB_API_KEY and trailer cache/TTL settings"),
    ("website/apps/plexla.html", "CTE engine, bubble markup/CSS, settings, AutoSync key, tests hooks"),
    ("website/src/main.js", "IVSA ownership + fuzzy dedup, secure sign-in, v66, download card"),
    ("website/index.html", "main.js?v=66"),
    ("website/downloads/android-release.json", "v1.3.0 metadata"),
    ("website/downloads/android.html", "v1.3.0 download + checksum"),
    ("android-companion/…/CompanionPrefs.kt", "Owner state, standalone-name pref"),
    ("android-companion/…/VoiceService.kt", "Pass standalone flag to matcher"),
    ("android-companion/…/WakeWordMatcher.kt", "Gate standalone activation"),
    ("android-companion/…/VoiceDiagnostics.kt", "Standalone flag parameter"),
    ("android-companion/…/SupabaseClient.kt", "signInWithIdentifier with fallback"),
    ("android-companion/…/MainActivity.kt", "Secure sign-in, source card, standalone toggle"),
    ("android-companion/…/Config.kt, build.gradle.kts", "v1.3.0 / versionCode 4 / JUnit"),
    ("android-companion/…/src/test/…/WakeWordMatcherTest.kt", "New: 14 JVM tests"),
    ("supabase/functions/auth-identifier/index.ts", "New: secure identifier sign-in"),
    ("supabase/migrations/0005_auth_identifier_hardening.sql", "New: revoke + audit"),
    ("supabase/STAGE03_AUTH.md", "New: deployment order"),
    ("tests/cte-*.{js,mjs}, tests/stage03-evidence.mjs", "New test suites"),
    ("CHANGELOG.md", "Stage 03 entry"),
]:
    files.append([cell(a), cell(b)])
story.append(table(files, [70 * mm, 108 * mm]))
story.append(Spacer(1, 3 * mm))

section("65", "New Dependencies")
story.append(P("<b>junit:junit:4.13.2</b> (test only) for the JVM wake-matcher tests. No runtime dependency was added to the Android app; the trailer resolver uses Node's built-in modules only. TMDB is an optional free service configured server-side — not a paid subscription."))

section("66", "Database Changes")
story.append(P("Migration <code>0005_auth_identifier_hardening.sql</code>: revokes execute on <code>email_for_username</code>/<code>username_for_email</code>; adds <code>username_available(text)</code>; adds <code>auth_identifier_attempts</code> with RLS and no client grants; adds <code>prune_auth_identifier_attempts()</code>. No existing table or column is altered or dropped. The CTE preference is stored inside the existing <code>user_settings.data</code> JSON, so no schema change is needed for trailers."))

section("67", "Known Limitations")
story.append(B("TMDB trailers require a free key on the connector; without it, only Plex extras and the override map are used."))
story.append(B("YouTube embeds cannot seek, so resume applies to Plex-hosted trailers; YouTube trailers restart."))
story.append(B("Physical in-place update, lock-screen listening, Bluetooth/Spotify and Tesla integration remain unverified here."))
story.append(B("The secure identifier function must be deployed by the owner to close the legacy enumeration exposure."))

section("68", "Pending Physical Tests")
story.append(P("In-app update from v1.2.0 to v1.3.0 on the Samsung phone with data preservation and the success dialog; screen-locked continuous listening; Bluetooth and Spotify coexistence; measured battery/CPU/latency; and the parked Tesla integration test. These are explicitly not passed."))

section("69", "Owner Acceptance Instructions")
story.append(B("<b>Main PC:</b> deploy the website (already pushed) and, if desired, deploy the <code>auth-identifier</code> function and apply migration 0005 per <code>supabase/STAGE03_AUTH.md</code>."))
story.append(B("<b>Samsung phone:</b> open the download page and install v1.3.0 over v1.2.0 (same key, no uninstall). Confirm the “Successfully Updated” dialog and that you are still signed in and paired."))
story.append(B("<b>Samsung phone + Main PC:</b> say one command with both sources listening; confirm one execution and one spoken reply. Repeat the same command deliberately; confirm it runs again."))
story.append(B("<b>Plexla (Main PC / Tesla):</b> hover a poster 3 s for the trailer; on touch hold 3 s for the trailer and 5 s for the menu; release and confirm both stay. Turn trailers off and confirm a 3 s hold opens the menu."))
story.append(B("<b>Tesla (parked):</b> confirm the phone is paired to the Tesla browser, the wake phrase executes once, and GPS and Plexla commands still work."))

section("70", "Git Commit Information")
story.append(P("Baseline tag <code>stage03-baseline</code> = <code>6cb405e</code>. Stage 03 was delivered as six scoped commits on <code>main</code>:"))
rows = [[cellb("Commit"), cellb("Workstream")]]
for a, b in [
    ("e8c2f7e", "CTE — trailer resolver, HMAC stream, poster-anchored player, 3 s/5 s touch, settings, AutoSync"),
    ("c5c248f", "IVSA — source ownership, fuzzy dedup, single response, secure identifier sign-in, v66"),
    ("2a0d7f2", "Security — auth-identifier Edge Function, RPC revocation, audit table"),
    ("5852f35", "Android v1.3.0 — source card, standalone-name opt-in, secure sign-in, JVM tests"),
    ("443948b", "Tests & report — CTE suites, IVSA cases, evidence capture, PDF generator"),
    ("f2bdab5", "Release — v1.3.0 APK, manifest, download page, changelog"),
]:
    rows.append([cell(a), cell(b)])
story.append(table(rows, [22 * mm, 156 * mm]))
story.append(Spacer(1, 2 * mm))
story.append(P("Tag <code>stage03-complete</code> marks the delivered state. The push advanced <code>origin/main</code> from <code>6cb405e</code> to <code>f2bdab5</code>."))

section("71", "Production Deployment Verification")
story.append(P("Deployment was verified with live HTTP requests after the push, not assumed. All checks below were executed and returned the stated values:"))
rows2 = [[cellb("Resource"), cellb("Result")]]
for a, b in [
    ("https://alzaabixiv.github.io/sevt/", "200 · serves <code>main.js?v=66</code>"),
    ("downloads/android-release.json", "200 · versionName 1.3.0 · versionCode 4"),
    ("downloads/android.html", "200 · 2,448 bytes · v1.3.0 download card"),
    ("downloads/SEVT_AI_Voice_Companion_1.3.0_release.apk", "200 · 38,693,014 bytes"),
    ("Downloaded APK SHA-256", "42136c49f0d59b2f811b8e8822779cc38877cf223d1d0a86570b8df617cd5174 — matches the manifest and the local build"),
    ("apps/plexla.html", "200 · contains the CTE player markup"),
]:
    rows2.append([cell(a), cell(b)])
story.append(table(rows2, [74 * mm, 104 * mm]))
story.append(Spacer(1, 2 * mm))
story.append(P("Because the published APK hash equals the locally built and signed artifact, the distributed binary is confirmed to be the reviewed build."))

section("72", "Rollback Instructions")
story.append(B("<b>Whole stage:</b> <code>git reset --hard stage03-baseline</code> (or revert the scoped commits individually)."))
story.append(B("<b>CTE only:</b> revert <code>website/apps/plexla.html</code> and <code>plexla/bridge/*</code>; the previous Motion Preview and connector v2.0.1 are restored."))
story.append(B("<b>IVSA only:</b> revert <code>website/src/main.js</code> IVSA block and rebuild the companion."))
story.append(B("<b>Security:</b> re-grant the legacy RPCs only if also reverting the client change (re-opens the vector)."))
story.append(B("<b>Android:</b> the previous release APK remains at <code>DONE/android/SEVT_AI_Voice_Companion_1.2.0_release.apk</code>."))

section("73", "Final Implementation Verdict")
story.append(P("<b>STAGE 03 — ACCEPTED FOR OWNER TESTING.</b>", H2))
story.append(P("The Cinematic Trailer Experience is implemented to the approved interaction contract and verified across 53 trailer checks (15 matching, 10 bridge, 28 interaction). Intelligent Voice Source Arbitration is implemented and verified across the UVRS/IVSA suite. The security defect in identifier lookup was found and mitigated in design. The companion was rebuilt as v1.3.0 on the same signing key, ready for a genuine in-place update. 195 automated checks pass with zero failures. Physical update installation, in-car testing, lock-screen behaviour and audio coexistence remain pending owner verification and are not claimed as passed. Stage 04 remains deferred."))
story.append(PageBreak())

# ================= APPENDIX SCREENSHOTS =================
story.append(P("VISUAL IMPLEMENTATION EVIDENCE", H1)); story.append(HLine(W, LINE, 0.7, 2)); story.append(Spacer(1, 2 * mm))
shot("s03-cte-submenu-and-trailer-1180x919.png", "1180×919 — trailer and poster submenu both visible after a 5-second hold, submenu above the trailer, zero overlap.")
shot("s03-cte-settings-enabled-1180x919.png", "Plexla Settings — Cinematic Trailer Experience (enabled), honest touch behaviour text.")
pair_shots("s03-cte-missing-trailer-1180x919.png", "Missing trailer — honest status, no broken player",
           "s03-cte-disabled-submenu-1180x919.png", "Trailers disabled — 3-second hold opens the submenu only")
shot("s03-uvrs-ivsa-1920x1140.png", "SEVT Settings — UVRS source state with IVSA owner (single execution). Simulated 1920×1140 viewport, not physical Tesla evidence.")
story.append(Spacer(1, 3 * mm))
story.append(P("All viewport screenshots in this report are simulated browser viewports on the Main PC, not photographs of a physical Tesla screen. Physical Tesla evidence remains pending owner testing.", Small))

doc.build(story, canvasmaker=NC)
print("SUCCESS:", OUT)
