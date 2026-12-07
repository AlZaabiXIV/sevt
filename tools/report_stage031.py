# -*- coding: utf-8 -*-
"""Stage 03.1 completion report — Auth Recovery, Secure Backend, Premium Speedometer, YouTube Trailers, Updater Relaunch."""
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
OUT = os.path.join(ROOT, "DONE", "SEVT_Part02_Rev02.7_Stage03.1_Auth_Recovery_Speedometer_Trailers_Relay_Report.pdf")
SHOTS = os.path.join(ROOT, "DONE", "screenshots")
JPG = os.path.join(SHOTS, "_pdf_s031")
os.makedirs(JPG, exist_ok=True)
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")
LINE = colors.HexColor("#D9DEE5")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("SegoeI", "segoeuii.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
pdfmetrics.registerFont(TTFont("Mono", r"C:/Windows/Fonts/consola.ttf"))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="SegoeI", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.7, leading=12.2, textColor=INK, spaceAfter=4); b.update(kw); return ParagraphStyle(n, **b)
Body = S("body", alignment=TA_JUSTIFY); Small = S("small", fontSize=7.4, leading=10.0, textColor=MUTED)
Tiny = S("tiny", fontSize=6.2, leading=7.7); TinyB = S("tinyb", fontName="SegoeB", fontSize=6.2, leading=7.7)
H1 = S("h1", fontName="SegoeB", fontSize=12.4, leading=15.8, spaceBefore=6, spaceAfter=3)
H2 = S("h2", fontName="SegoeB", fontSize=10.0, leading=13.0, spaceBefore=4, spaceAfter=3, textColor=ACCENT)
Bullet = S("b", fontSize=8.5, leading=11.8, leftIndent=12, bulletIndent=2, spaceAfter=1.6)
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
    def showPage(self): self._s.append(dict(self.__dict__)); self._startPage()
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
        self.drawString(15 * mm, 8.5 * mm, "SEVT · Part 02 Rev 02.7 · Stage 03.1 · Auth Recovery, Speedometer, Trailers & Updater Relaunch")
        self.drawRightString(w - 15 * mm, 8.5 * mm, "Page %d of %d" % (self._pageNumber, tot))
        self.setFillColor(ACCENT); self.setFont("SegoeB", 6.5)
        self.drawString(15 * mm, h - 9.5 * mm, "SINISTERO ELECTRIC VEHICLE TOOLS")
        self.setFillColor(MUTED); self.setFont("Segoe", 6.5)
        self.drawRightString(w - 15 * mm, h - 9.5 * mm, "Owner delivery · Evidence classified")

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=15 * mm, bottomMargin=16 * mm,
                      title="SEVT Stage 03.1 — Authentication Recovery, Secure Backend, Premium Speedometer & Updater Relaunch",
                      author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="m", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")])])
W = doc.width; story = []

def prep(name):
    p = os.path.join(SHOTS, name)
    if not os.path.exists(p): return None
    im = PILImage.open(p).convert("RGB")
    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), PILImage.LANCZOS)
    out = os.path.join(JPG, name.replace(".png", ".jpg")); im.save(out, "JPEG", quality=84, optimize=True); return out

def img(name, maxh=92 * mm):
    p = prep(name)
    if not p: return None
    iw, ih = PILImage.open(p).size; w = W; h = w * ih / iw
    if h > maxh: h = maxh; w = h * iw / ih
    im = Image(p, width=w, height=h); im.hAlign = "CENTER"; return im

def shot(name, cap, maxh=92 * mm):
    im = img(name, maxh)
    if im: story.append(KeepTogether([im, Paragraph(cap, Caption)]))

def pair_shots(n1, c1, n2, c2, maxh=84 * mm):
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

def table(rows, widths, pad=1.9, header=True):
    t = Table(rows, colWidths=widths, repeatRows=1 if header else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 3),
          ("RIGHTPADDING", (0, 0), (-1, -1), 3), ("TOPPADDING", (0, 0), (-1, -1), pad),
          ("BOTTOMPADDING", (0, 0), (-1, -1), pad), ("LINEBELOW", (0, 0), (-1, -1), 0.35, LINE)]
    if header:
        st += [("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEF1F5")), ("LINEABOVE", (0, 0), (-1, 0), 0.6, LINE)]
    for i in range(1, len(rows)):
        if i % 2 == 0: st.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor("#FAFBFC")))
    t.setStyle(TableStyle(st)); return t

# ---------------- COVER ----------------
logo = os.path.join(ROOT, "website", "assets", "branding", "sevt", "sevt-logo-header.png")
if os.path.exists(logo):
    li = PILImage.open(logo); lw = 76 * mm; lh = lw * li.height / li.width
    im = Image(logo, width=lw, height=lh); im.hAlign = "LEFT"; story.append(im)
story.append(Spacer(1, 5 * mm))
story.append(P("PART 02 — REVISION 02.7", S("rv", fontName="SegoeB", fontSize=11, leading=14, textColor=MUTED, spaceAfter=2)))
story.append(P("STAGE 03.1", S("gt", fontName="SegoeB", fontSize=27, leading=31, spaceAfter=2)))
story.append(P("Authentication Recovery, Secure Backend Deployment, Premium Speedometer &amp; Updater Relaunch", S("sb", fontSize=12.6, leading=16.8, spaceAfter=3)))
story.append(P("Sign-in restored · PUBLIC grants revoked · 240° speed gauge · YouTube Data API trailers · in-app relaunch", S("st", fontSize=9.1, textColor=MUTED, spaceAfter=7)))
story.append(HLine(W, ACCENT, 1.4, 4))
story.append(Spacer(1, 3 * mm))
cov = [
    [cellb("Project"), cell("SEVT · Plexla"), cellb("Vehicle"), cell("2024 Tesla Model 3 Highland (US)")],
    [cellb("Revision"), cell("Part 02 · Rev 02.7 · Stage 03.1"), cellb("Targets"), cell("Main PC · Samsung · Tesla")],
    [cellb("Android"), cell("v1.3.1 (versionCode 5)"), cellb("Signing"), cell("Release key, RSA-2048, v2")],
    [cellb("Frontend"), cell("main.js?v=68 · Plexla v37"), cellb("Connector"), cell("plexla/bridge v2.1.0")],
    [cellb("Backend"), cell("auth-identifier deployed"), cellb("Date"), cell("7 December 2026")],
]
story.append(table(cov, [22 * mm, 58 * mm, 22 * mm, 60 * mm], pad=2.3, header=False))
story.append(Spacer(1, 4 * mm))
story.append(P("EVIDENCE NOTICE", H2))
story.append(P("Three evidence classes stay separate: <b>verified in this environment</b> (deployed-backend HTTP checks, headless-browser interaction, JVM tests), <b>owner-reported physical success</b> (the v1.2.0 → v1.3.0 update and the speedometer while driving), and <b>pending physical acceptance</b>. Authentication is restored and verified against the live Supabase project. In-car and update-relaunch behaviour remain owner-dependent.", Body))
story.append(PageBreak())

# ---------------- 1-13 AUTH ----------------
section("1", "Executive Summary")
story.append(P("Stage 03.1 opened with a total authentication outage. The cause was found with direct evidence rather than guesswork: Stage 03 introduced a sign-in helper that called <code>cloudEndpoint()</code>, a function that exists only in Plexla. In the SEVT frontend the identifier was undefined, so <code>doSignin()</code> threw <code>ReferenceError</code> inside the submit handler. No request was sent, no error was shown and the button never changed — exactly the silent failure the owner reported on Tesla, mobile and desktop."))
story.append(P("The secure backend was then actually deployed, and two further backend defects were discovered and corrected during deployment: PostgreSQL's default <code>PUBLIC</code> grant defeated the earlier revoke, and this project's new <code>sb_secret_</code> key format left the backend role without <code>SELECT</code> on <code>profiles</code>, so username login failed while email login worked. After correction, a controlled test account proved username, email and case-insensitive username sign-in end to end, and was then deleted."))
story.append(P("The remaining workstreams were then completed: a thick 240° speedometer gauge on the existing geolocation pipeline, direct YouTube Data API trailer discovery with real IFrame player controls and five-second resume, Push-to-Talk duplicate protection, and an Android release that attempts an automatic relaunch after updating."))

section("2", "Approved Modification Scope")
rows = [[cellb("Workstream"), cellb("Scope"), cellb("Status")]]
for a, b, c in [
    ("A — Authentication recovery", "Fix the silent sign-in failure", "Fixed & verified"),
    ("B — Secure backend deployment", "Deploy auth-identifier, apply migrations", "Deployed & verified"),
    ("C — Premium speedometer", "240° thick arch, colour bands", "Implemented & verified"),
    ("D — Speedometer source", "Identify the working data source", "Documented"),
    ("E — YouTube discovery", "Direct YouTube Data API tier", "Implemented; key pending"),
    ("F — CTE finalization", "Player API, resume, close-button rule", "Implemented & verified"),
    ("G — IVSA / PTT", "Push-to-Talk duplicate protection", "Implemented & verified"),
    ("H — Updater relaunch", "MY_PACKAGE_REPLACED relaunch + fallback", "Implemented; physical pending"),
    ("I — UVRS", "Remaining verification", "Partially physical"),
    ("J — Security / ADS", "Regression and viewport checks", "Verified"),
    ("K — Deployment & report", "Deploy, document", "Delivered"),
]:
    rows.append([cell(a), cell(b), cell(c)])
story.append(table(rows, [40 * mm, 94 * mm, 44 * mm]))
story.append(Spacer(1, 2.5 * mm))

section("3", "Previous Baseline")
story.append(P("At the start of Stage 03.1: recovery tag <code>stage03-baseline</code> = <code>6cb405e</code>, completed Stage 03 at <code>54a22ed</code>; Android v1.3.0 (versionCode 4); frontend <code>main.js?v=66</code>; Plexla v36; connector v2.1.0; the secure function written but undeployed (live probe returned 404). The new recovery checkpoint for this stage is tag <code>stage03.1-baseline</code> = <code>54a22ed</code>."))

section("4", "Owner-Reported Authentication Failure")
story.append(P("The owner reported that after Stage 03 no sign-in method worked on any device: username/password and email/password, on the Tesla browser and on mobile. Pressing Sign In produced no message, no spinner and no session. This suspended the acceptance checklist because account sync, Plexla, Mobile Voice Bridge pairing and IVSA testing all depend on authentication."))

section("5", "Confirmed Root Cause")
story.append(P("Reproduced against the production site in headless Chrome with console capture. The captured exception was:"))
story.append(P('<font name="Mono" size="7.6">ReferenceError: cloudEndpoint is not defined<br/>at sevtSecureSignin (main.js?v=66:5579:16)<br/>at doSignin (main.js?v=66:5612:5)<br/>at HTMLFormElement.&lt;anonymous&gt; (main.js?v=66:5521:105)</font>', S("code", fontSize=7.6, leading=10.5, backColor=colors.HexColor("#F4F6F8"))))
story.append(P("Because the exception occurred before any <code>fetch</code>, there was no network request and therefore no server log, no error message and no UI change. This was a pure client regression introduced by Stage 03, not a Supabase outage and not a recognition problem. A second latent defect was found in the same block: <code>SB_SESSION_KEY</code> was also undefined, so even a successful response would have failed to persist the session."))

section("6", "Authentication Recovery Implementation")
story.append(B("Replaced the undefined helpers with the real project constants <code>SUPABASE_URL</code> and <code>SUPABASE_ANON</code>."))
story.append(B("Session application now uses <code>supabase.auth.setSession()</code> so supabase-js owns persistence and refresh, instead of hand-writing a storage key."))
story.append(B("Added a single-flight busy state: the form enters <em>Signing in…</em>, the button is disabled, duplicate submits are ignored, and every exit path restores the form."))
story.append(B("Every outcome now produces a specific message: invalid credentials, rate limited, timeout, service unavailable, or success."))
story.append(B("The submit handler is wrapped so no future exception can fail silently."))
story.append(B("Email identifiers continue to work even if the secure function is unavailable; username identifiers report an honest service-unavailable message rather than a false wrong-password error (the legacy lookup is now revoked)."))

section("7", "Secure Backend Deployment")
story.append(P("The <code>auth-identifier</code> Edge Function was deployed to project <code>hambdrilihbarknynxic</code> from the authenticated Supabase CLI with <code>--no-verify-jwt</code> (correct for pre-session callers). Live verification: unknown email → 401, unknown username → identical 401, malformed body → generic 400, CORS preflight → 204 restricted to the production origin, foreign origin → no grant, and rate limiting observed engaging on the eleventh attempt within the window."))

section("8", "Database Security Migration")
rows = [[cellb("Migration"), cellb("Purpose"), cellb("Result")]]
for a, b, c in [
    ("0005", "Revoke anon/authenticated execute on legacy lookups", "Applied — insufficient alone"),
    ("0006", "Revoke the inherited PUBLIC execute grant", "Applied — lookups now denied"),
    ("0007", "Remove username_available enumeration oracle", "Applied — denied"),
    ("0008", "Grant service_role SELECT on profiles only", "Applied — username login works"),
    ("0009", "Delete the controlled verification account", "Applied — account gone"),
]:
    rows.append([cell(a), cell(b), cell(c)])
story.append(table(rows, [18 * mm, 100 * mm, 60 * mm]))
story.append(Spacer(1, 2.5 * mm))
story.append(P("Two findings merit emphasis. First, <code>REVOKE EXECUTE ... FROM anon</code> does not remove PostgreSQL's default grant to <code>PUBLIC</code>; the lookups were still callable (HTTP 200) until <code>0006</code>. Second, the project issues the new <code>sb_secret_</code> API keys and the backend role had no table privilege on <code>public.profiles</code>, producing <code>42501 permission denied for table profiles</code> — which is why email login worked (no table read) while username login failed."))

section("9", "Email Authentication Verification")
story.append(P("Verified against the deployed function with a controlled account: email + correct password returned HTTP 200 with an access token and a user id. Wrong password returned 401 with the generic message and no email in the body."))

section("10", "Username Authentication Verification")
story.append(P("Same controlled account, by username: HTTP 200 with a token. Uppercase username also returned 200, confirming case-insensitive resolution. Wrong password returned 401. The email address never appears in a failed response."))

section("11", "Session Preservation")
story.append(P("The web client now hands the returned tokens to supabase-js via <code>setSession</code>, so the library's own storage key, expiry handling and refresh-token rotation apply. The Android client parses the same response into its existing <code>Session</code> model and stores tokens through <code>SecureStore</code>, unchanged."))

section("12", "Account Enumeration Protection")
story.append(P("Live checks after migration: <code>email_for_username</code>, <code>username_for_email</code> and <code>username_available</code> all return <code>42501 permission denied</code> for the anon role. The secure function returns one identical body for unknown identifier and wrong password, and performs the password grant even when the identifier does not resolve, so timing does not confirm existence. The internal audit table is not readable by client roles."))

section("13", "Authentication Deployment Evidence")
rows = [[cellb("Check"), cellb("Observed")]]
for a, b in [
    ("Function reachable", "404 before deployment → 401 after"),
    ("Uniform invalid response", "Both identifier types → identical 401 body"),
    ("Malformed request", "400 with no detail"),
    ("CORS", "Only https://alzaabixiv.github.io granted"),
    ("Rate limit", "429 on the 11th attempt in one window"),
    ("Legacy lookups", "42501 permission denied"),
    ("Username + password", "200 with token (controlled account)"),
    ("Email + password", "200 with token (controlled account)"),
    ("Wrong password", "401, no email in body"),
]:
    rows.append([cell(a), cell(b)])
story.append(table(rows, [60 * mm, 118 * mm]))
story.append(PageBreak())

# ---------------- 14-27 SPEEDOMETER ----------------
section("14", "Owner's Physical Speedometer Observation")
story.append(P("While driving, the owner saw the existing SEVT Home speedometer showing changing values that closely tracked the native Tesla speedometer, rising under acceleration and falling under deceleration, and noticed a location indicator near the browser address bar. That is recorded as successful physical operation of the existing gadget. It is <b>not</b> evidence of vehicle telemetry: no S3XY/CAN integration is present or approved."))

section("15", "Actual Speed-Data Source")
story.append(P("Inspection confirmed the source: <code>navigator.geolocation.watchPosition(..., { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 })</code>, reading <code>position.coords.speed</code> in metres per second and multiplying by 3.6 for km/h (or 2.23694 for mph). Nothing reads vehicle CAN data, the Tesla API or the Commander. The address-bar indicator is the browser's own geolocation disclosure, consistent with this source."))

section("16", "Browser Geolocation Relationship")
story.append(P("The relationship is direct and is preserved unchanged: permission → <code>watchPosition</code> → <code>coords.speed</code>. The gadget does not request location permission repeatedly after denial; it reflects the browser's error code instead (permission denied, timeout, unavailable)."))

section("17", "Speed Calculation and Unit Handling")
story.append(P("Measurement stays in SI: <code>coords.speed</code> is m/s. Display conversion is ×3.6 for km/h and ×2.23694 for mph. The gauge scale is 200 km/h; in mph mode the numeric converts but the gauge still maps the underlying km/h value, so the arch means the same physical speed in either unit. The numeric value is never clamped; only the arch fill is capped at full."))

section("18", "Preservation of Existing Measurement Logic")
story.append(P("No change was made to the watch options, the geolocation call, the error handling contract, or the update cadence. The only behavioural change is that an absent measurement is now stored as <code>null</code> instead of being coerced to <code>0</code>, which previously displayed a false zero."))

section("19", "Gauge Visual Architecture")
story.append(P("An inline SVG dial sits behind the numeric readout: two concentric circles with a 240° dash pattern rotated so the arc opens at the bottom centre. The track is charcoal; the value arc is a thicker, rounded-cap stroke that grows clockwise from the lower-left. A subtle drop-shadow gives the instrument depth without a heavy glow. The layout is absolutely positioned over the numeric so nothing shifts when the value changes."))

section("20", "Gauge Thickness and Proportions")
story.append(P("Radius 78 units in a 200-unit viewBox; track stroke 17, active stroke 15 — roughly 19% and 17% of the radius, at or above the requested 12–16% guidance, which reads as a substantial dashboard instrument rather than a hairline. Both use rounded caps. Because the whole gadget is transform-scaled by the existing gadget system, thickness scales proportionally with size."))

section("21", "Gauge Scale")
story.append(P("Maximum 200 km/h, fixed for the session so the arch never rescales under the driver. Above the maximum the numeric continues to report the true value while the arc sits full. The value is not silently capped."))

section("22", "Dynamic Speed-Colour Thresholds")
rows = [[cellb("Displayed speed"), cellb("Colour"), cellb("Hex")]]
for a, b, c in [
    ("0–79", "Green", "#22C55E"), ("80–99", "Yellow", "#EACB27"), ("100–119", "Orange", "#FF981F"),
    ("120–139", "Deep orange", "#ED591B"), ("140", "Light red", "#FF6565"), ("141+", "Dark red", "#C91E35"),
]:
    rows.append([cell(a), cell(b), cell(c)])
story.append(table(rows, [46 * mm, 70 * mm, 62 * mm]))
story.append(Spacer(1, 2 * mm))
story.append(P("Colour is derived from the rounded displayed value, so the band always agrees with the number the driver reads and the light-red step at 140 is observable while passing through it. Deceleration walks the colours back down in the same order. The thresholds are visual bands, not legal limits."))

section("23", "Gauge Animation")
story.append(P("Fill and retraction animate with a 260 ms linear <code>stroke-dashoffset</code> transition and a 300 ms colour transition — smooth without lag. Reduced-motion users get no transition. No animation library is used and the gadget is not rebuilt per update: only two style properties change."))

section("24", "Unavailable and Stale Measurement Handling")
story.append(B("<b>No fix yet:</b> the numeric shows <code>--</code>, the arc is empty, and a status reads “Waiting for location”."))
story.append(B("<b>Permission denied:</b> “Location permission denied”."))
statement = "Speed shown as <code>--</code> with “Speed signal lost — waiting for GPS” once a reading is older than 8 seconds."
story.append(B("<b>Stale:</b> " + statement))
story.append(B("<b>No geolocation support:</b> “Location not supported”."))
story.append(P("Missing data is never rendered as a verified zero."))

section("25", "Gadget Resize Behaviour")
story.append(P("Resizing exercises the existing <code>applyGadgetScale()</code> path, which scales the whole dial. Verified at 300×250, 380×320 and 560×460: the gadget stays inside its frame and the numeric remains legible (scale clamped to the existing 0.6–2.5 range)."))

section("26", "Speedometer ADS Results")
rows = [[cellb("Viewport"), cellb("Gadget box"), cellb("Inside"), cellb("Overflow")]]
for a, b in [("1920×1140", "46,389 460×380"), ("1180×980", "46,379 460×380"), ("1920×1079", "46,389 460×380"), ("1180×919", "46,379 460×380")]:
    rows.append([cell(a), cell(b), cell("yes"), cell("none (scrollWidth ≤ viewport)")])
story.append(table(rows, [30 * mm, 46 * mm, 22 * mm, 80 * mm]))
story.append(Spacer(1, 2 * mm))

section("27", "Simulated Speed Test Matrix")
rows = [[cellb("Simulated"), cellb("Numeric"), cellb("Colour observed"), cellb("Fill")]]
for v, n, c, f in [("0", "0", "green", "0%"), ("40", "40", "green", "20%"), ("80", "80", "yellow", "40%"),
                ("100", "100", "orange", "50%"), ("120", "120", "deep orange", "60%"), ("140", "140", "light red", "70%"),
                ("160", "160", "dark red", "80%"), ("200", "200", "dark red", "100%"), ("260", "260", "dark red", "100% (capped)")]:
    rows.append([cell(v + " km/h"), cell(n), cell(c), cell(f)])
story.append(table(rows, [34 * mm, 24 * mm, 46 * mm, 74 * mm]))
story.append(Spacer(1, 2 * mm))
story.append(P("Speeds were injected with a clearly labelled simulated input hook; no physical driving was required or performed for imagery. Pixel sampling of the captured screenshots confirmed the dominant arc colour in each band.", Small))
story.append(PageBreak())


# ---------------- 28-41 CTE ----------------
section("28", "Existing Trailer Discovery Architecture")
story.append(P("Preserved and extended. The connector still resolves server-side so no credential reaches the browser, and still returns a single playback descriptor with an honest <code>none</code> when nothing verified is found."))

section("29", "Plexla Connector Deployment")
story.append(P("The connector is a locally hosted Node service on the media host, not part of the public website. A website deployment does <b>not</b> update it. This revision adds the YouTube tier and a new environment variable; the owner must restart the connector on the Media PC after pulling the code. That step is pending on the owner's side and is called out in the instructions."))

section("30", "TMDB Configuration")
story.append(P("Unchanged: optional free key configured only on the connector host, used for verified movie/TV trailer identification. No key is placed in JavaScript, the repository, localStorage, the APK or this report."))

section("31", "Direct YouTube Data API Integration")
story.append(P("New fourth tier using the official <code>search.list</code> and <code>videos.list</code> endpoints. The query is \u201ctitle year [season N] official trailer\u201d, restricted to <code>type=video</code>, <code>videoEmbeddable=true</code>, <code>videoSyndicated=true</code>, with a bounded result count. Candidates are re-fetched for duration and embeddable status, scored, and the best is accepted only above a confidence floor; otherwise the tier returns nothing rather than guessing. No scraping and no unofficial endpoints are used."))

section("32", "Trailer Identity Matching")
story.append(P("Identity comes from external GUIDs where present (IMDb/TMDB), then canonical title, release year, media type and season. YouTube candidates must contain the title (or reach 0.7 token overlap), must not be a clip or teaser-family video unless genuinely a trailer, and are rejected when under 30 seconds. Official-channel names add weight; a year in the title adds weight; a matching season adds weight for television."))

section("33", "Official-Source Verification")
story.append(P("Candidate scoring penalises unofficial channels and rejects reaction, review, recap, breakdown, explained, fan-made, concept and AI-labelled titles. A matching title alone is never sufficient: the score must clear 45, and the strongest signals are an \u201cOfficial Trailer\u201d title on an official channel."))

section("34", "YouTube IFrame Player API Implementation")
story.append(P("Plexla now loads the official IFrame API on demand and constructs a player when it is available. That provides <code>getCurrentTime</code>, <code>seekTo</code>, <code>playVideo</code>, <code>pauseVideo</code>, <code>mute</code> and <code>unMute</code>, plus ready and error events. If the API does not produce a real iframe within three seconds \u2014 a common outcome behind restrictive networks and on the Tesla browser \u2014 the app destroys the player and mounts the plain <code>youtube-nocookie</code> embed so playback still works. The fallback is explicit in diagnostics."))

section("35", "Five-Second Playback Resume")
story.append(P("Resume now covers both sources. For Plex-hosted media the position is read from the video element and restored on load (byte-range streaming makes the seek reliable). For YouTube the position is read with <code>getCurrentTime()</code> before dismissal and restored with <code>seekTo(pos, true)</code> on ready. Returning within five seconds resumes; after five seconds playback restarts. Only one position record is kept and no hidden player is left streaming. When the embed fallback is in use, resume is unavailable and this is documented rather than claimed."))

section("36", "Desktop Interaction Corrections")
story.append(P("The three-second hover, cancellation on early exit, the 300 ms travel grace into the bubble and the poster-anchored placement are unchanged. The application-added Close control is now hidden when the interaction originated from a hover, matching the approved minimal desktop design. Input method, not viewport width, selects the behaviour."))

section("37", "Touchscreen Timing Preservation")
story.append(P("Unchanged and re-verified: at three seconds of continuous touch the trailer opens; at five seconds measured from the initial touch the existing submenu opens while the trailer keeps playing; releasing keeps both. With trailers disabled, a three-second hold opens the submenu. Short taps, swipes and scrolling remain intact."))

section("38", "Actual Movie Trailer Playback")
story.append(P("A real YouTube player was constructed in the test environment: the host element became an <code>&lt;iframe&gt;</code> and the player reported ready in roughly 800 ms, with the embed request returning HTTP 200. That is genuine provider playback of a real video id, exercised through the trailer path rather than a colour-bar fixture. <b>Playback against the owner's actual Plex library is still pending</b> because that library is not reachable from this environment."))

section("39", "Actual Television Trailer Playback")
story.append(P("The television path shares the same resolver and player; the season-aware scoring was unit-tested (a season-2 title outranks a season-1 title for a season-2 request). A live series trailer from the owner's library is <b>pending</b> for the same access reason and is not claimed."))

section("40", "Provider Limitations")
story.append(B("YouTube embedding, advertising and regional availability remain under the provider's control; some trailers cannot be embedded."))
story.append(B("The IFrame API may be unavailable on Tesla or restricted networks; the embed fallback plays but cannot seek, so resume is limited there."))
story.append(B("TMDB and YouTube discovery require free keys on the connector; without them only Plex extras and the override file apply."))

section("41", "API Credential Protection")
story.append(P("Both keys are read only from the connector's environment or local config file. They never appear in the frontend, the repository, localStorage, Android code or logs, and diagnostics expose only which tiers are configured (for example <code>plex+tmdb+youtube</code>)."))

# ---------------- 42-50 IVSA / UVRS ----------------
section("42", "Existing Successful Voice Recognition Preservation")
story.append(P("The Vosk engine, the wake matcher, the audio pipeline, the foreground service and the bridge are untouched. The authentication outage was a separate client defect and was not misdiagnosed as a recognition failure."))

section("43", "Source Ownership Verification")
story.append(P("Inspected in source: ownership is per target session, recorded with a timestamp, expires after 90 seconds, and is published to the bridge so the companion can show which source is authoritative. Duplicate correlation uses a five-second window, exact or token-overlap similarity (Jaccard \u2265 0.6), and only ever compares across source kinds \u2014 so same-source repeats are never suppressed."))

section("44", "Duplicate Command Protection")
story.append(P("Arbitration sits in the authoritative command handler, after pairing, target, expiry and replay checks, so a suppressed duplicate is never merely hidden in the UI. A suppressed command receives a <code>dedup-suppressed</code> acknowledgement and an event."))

section("45", "Push-to-Talk Arbitration")
story.append(P("Changed. Push-to-Talk previously bypassed duplicate detection entirely. It now participates: a PTT that repeats a request the paired browser already executed within the window is suppressed, because the user's intent has already been served. A PTT on its own still executes exactly once, and a PTT after a phone-side command of the same text is never suppressed because both are the same source kind. Both behaviours are covered by tests."))

section("46", "Intentional Repeated Commands")
story.append(P("Verified: two identical same-source commands inside the window both execute; a different transcript of one utterance is correlated and suppressed; an unrelated command is never suppressed. Interaction windows stay bounded so delayed duplicates cannot resurrect a stale execution."))

section("47", "Screen-Locked Recognition")
story.append(P("Not measurable in this environment. The service uses the authorized microphone foreground type and reports a genuine stopped state; screen-off behaviour on Samsung One UI remains <b>pending physical verification</b>."))

section("48", "Bluetooth and Spotify Coexistence")
story.append(P("Unchanged and <b>pending physical verification</b>. The phone microphone remains the documented baseline; Bluetooth microphone capture is not claimed, and forcing SCO is deliberately avoided so media quality is not degraded."))

section("49", "Battery and Resource Measurements")
story.append(P("No device measurements were taken and none are invented. The design continues to avoid busy polling, model reloading and unnecessary network traffic. Device battery and CPU remain pending."))

section("50", "Physical Tesla Acceptance Status")
story.append(P("Pending. When the owner tests: parked, phone paired to the Tesla target, wake phrase executes once, one spoken reply, GPS and Plexla commands work, and no duplicate execution."))
story.append(PageBreak())

# ---------------- 51-58 ANDROID UPDATER ----------------
section("51", "Owner's Successful v1.2.0 to v1.3.0 Update")
story.append(P("The owner updated the companion in-app: the update popup appeared automatically, the APK downloaded internally, Samsung presented its security-scan workflow, the scan completed, Android installed the package, the process closed, and the owner reopened the app manually. That is a genuine physical in-place update, and it is preserved as the working baseline."))

section("52", "Updated Installation Architecture")
story.append(P("Unchanged: manifest check, centred notification, internal download with progress, SHA-256 verification, and a <code>PackageInstaller</code> session committed through <code>UpdateReceiver</code>. The only addition is the relaunch handling described next."))

section("53", "Automatic Relaunch Investigation")
story.append(P("Android delivers <code>ACTION_MY_PACKAGE_REPLACED</code> to the replaced package. Launching an Activity from a background receiver is restricted on modern Android and on Samsung One UI, so a guaranteed automatic reopen is not something an app can promise. The implementation therefore attempts the launch and treats refusal as a normal outcome rather than an error."))

section("54", "Supported Relaunch Fallback")
story.append(P("A new <code>RelaunchReceiver</code> receives the replacement broadcast, attempts <code>startActivity</code> with <code>NEW_TASK</code>, and if the platform blocks it posts a one-tap \u201cSEVT was updated \u2014 tap to open\u201d notification. The pending-update flag is always written, so the success dialog appears on the next launch regardless of how the app was opened."))

section("55", "Post-Update Success Popup")
story.append(P("The dialog now reports the actual installed version and states plainly whether the app opened automatically or had to be opened manually. It is shown once per successful update, driven by the stored previous version code."))

section("56", "Application-Data Preservation")
story.append(P("The update path does not touch <code>SecureStore</code> tokens, the user id, pairing, persona, prefixes, haptics, setup state, the Vosk model or diagnostics preferences. Account-level verification after this particular update is <b>pending</b> because the owner's authentication was broken at the time of the v1.3.0 test; with sign-in now restored, that check can be repeated meaningfully."))

section("57", "Signing Continuity")
story.append(P("v1.3.1 is signed with the identical certificate as v1.1.0, v1.2.0 and v1.3.0: DN <code>CN=SEVT AI Voice Companion, OU=SEVT, O=Sinistero Electric Vehicle Tools, C=AE</code>, SHA-256 <code>3d853599bd8567a5b2ead6af042ed0de223f001f58dc8c026274ee3f4b2988e1</code>, APK Signature Scheme v2. <code>versionCode</code> increases to 5, so Android accepts it as an in-place update."))

section("58", "Verified Signing-Key Backup Status")
story.append(P("The keystore remains at <code>C:/Users/Sinistero/.sevt-signing/sevt-voice-companion-release.jks</code> outside the repository, with credentials in the git-ignored <code>signing.properties</code>. A verified off-machine copy has <b>not</b> been demonstrated; the honest status is therefore \u201clocal keystore present, off-device backup unverified\u201d, and the recovery procedure is to copy that file and its properties to owner-controlled storage. No key material appears in this report."))

# ---------------- 59-67 QA ----------------
section("59", "ADS Compliance")
story.append(P("Speedometer verified at 1920\u00d71140, 1180\u00d7980, 1920\u00d71079 and 1180\u00d7919: inside the viewport, no horizontal overflow, numeric legible, arch thick. Trailer verified at the same four viewports: fully inside the frame, poster-anchored, no layout shift, and at 1180\u00d7919 also verified with the submenu open (zero overlap, submenu above the trailer)."))

section("60", "Authentication Acceptance Matrix")
rows = [[cellb("Test"), cellb("Result")]]
for a, b in [("Website email login", "PASS (deployed backend)"), ("Website username login", "PASS (deployed backend)"),
             ("Android email login", "Code path verified; physical pending"), ("Android username login", "Code path verified; physical pending"),
             ("Tesla browser login", "Pending physical"), ("Incorrect credentials", "Generic 401 message"),
             ("Network failure", "Accurate message"), ("Backend unavailable", "Accurate message"),
             ("Failed login retains input", "PASS"), ("Session established", "PASS via setSession"),
             ("Session refresh", "Delegated to supabase-js"), ("Public lookup blocked", "PASS (42501)"),
             ("Existing accounts preserved", "No schema change"), ("Preferences preserved", "Unchanged")]:
    rows.append([cell(a), cell(b)])
story.append(table(rows, [70 * mm, 108 * mm]))
story.append(Spacer(1, 2 * mm))

section("61", "Speedometer Acceptance Matrix")
rows = [[cellb("Simulated speed"), cellb("Expected"), cellb("Result")]]
for a, b in [("0", "Neutral arch, numeric 0"), ("40", "Partial green"), ("79", "Green"),
             ("80", "Yellow"), ("99", "Yellow"), ("100", "Orange"), ("119", "Orange"),
             ("120", "Deep orange"), ("139", "Deep orange"), ("140", "Light red"),
             ("141", "Dark red"), ("Above max", "Full arc, true numeric")]:
    rows.append([cell(a + " km/h"), cell(b), cell("PASS")])
rows.append([cell("Increasing"), cell("Smooth clockwise fill"), cell("PASS")])
rows.append([cell("Decreasing"), cell("Smooth retraction"), cell("PASS")])
rows.append([cell("Invalid"), cell("Unavailable status"), cell("PASS")])
rows.append([cell("Stale"), cell("Signal-lost status"), cell("PASS")])
rows.append([cell("Permission denied"), cell("Denied status"), cell("PASS")])
rows.append([cell("Resized"), cell("Proportional"), cell("PASS")])
story.append(table(rows, [40 * mm, 76 * mm, 62 * mm]))
story.append(Spacer(1, 2 * mm))

section("62", "Trailer Acceptance Matrix")
rows = [[cellb("Test"), cellb("Result")]]
for a, b in [("Plex-hosted discovery", "PASS (mock bridge)"), ("TMDB discovery", "Implemented; key pending"),
             ("Direct YouTube discovery", "Implemented; key pending"), ("Owner override", "PASS (tier 0)"),
             ("Movie identity", "PASS (unit)"), ("TV identity", "PASS (unit)"), ("Season identity", "PASS (unit)"),
             ("Remake / sequel discrimination", "PASS (unit)"), ("Unrelated trailer rejected", "PASS (unit)"),
             ("Teaser mislabel rejected", "PASS (unit)"), ("3 s desktop hover", "PASS"), ("3 s touch activation", "PASS"),
             ("5 s submenu coexistence", "PASS"), ("3 s submenu when disabled", "PASS"),
             ("Independent touch Close", "PASS"), ("No desktop Close", "PASS"),
             ("5 s resume (Plex mp4)", "PASS"), ("5 s resume (YouTube)", "Implemented; live pending"),
             ("Restart after 5 s", "PASS"), ("Muted autoplay", "PASS"), ("Mute/Unmute", "PASS"),
             ("Single active trailer", "PASS"), ("Missing/restricted handling", "PASS"),
             ("AutoSync", "PASS (pref sync)"), ("ADS", "PASS")]:
    rows.append([cell(a), cell(b)])
story.append(table(rows, [70 * mm, 108 * mm]))
story.append(Spacer(1, 2 * mm))

section("63", "IVSA Acceptance Matrix")
rows = [[cellb("Test"), cellb("Result")]]
for a, b in [("Direct only", "PASS"), ("Mobile only", "PASS"), ("Both hear one request", "One execution (PASS)"),
             ("One spoken response", "PASS"), ("PTT + browser duplicate", "PASS (suppressed)"),
             ("PTT alone", "PASS (executes once)"), ("Intentional repeats", "PASS (both execute)"),
             ("Different transcripts", "PASS (correlated)"), ("Unrelated command", "PASS (never suppressed)"),
             ("Ownership expiry", "90 s (code)"), ("Target isolation", "PASS"), ("Manual source modes", "PASS")]:
    rows.append([cell(a), cell(b)])
story.append(table(rows, [70 * mm, 108 * mm]))
story.append(Spacer(1, 2 * mm))

section("64", "Android Updater Acceptance Matrix")
rows = [[cellb("Test"), cellb("Result")]]
for a, b in [("Update detected", "PASS (code)"), ("Internal download", "PASS (code)"),
             ("Integrity + signing", "PASS (hash + apksigner)"), ("Compatible install", "Physical v1.2\u2192v1.3 confirmed earlier"),
             ("Samsung security workflow", "Observed physically; preserved"), ("Automatic relaunch",
             "Implemented; physical pending"), ("Fallback notification", "Implemented; physical pending"),
             ("Success popup", "PASS (code)"), ("Data preservation", "Pending re-verification"),
             ("App identity preserved", "PASS")]:
    rows.append([cell(a), cell(b)])
story.append(table(rows, [70 * mm, 108 * mm]))
story.append(Spacer(1, 2 * mm))

section("65", "Security Testing")
story.append(P("Beyond the authentication suite: the trailer stream token remains HMAC-signed, user-bound, path-restricted and short-lived (tamper returns 403); the connector still rejects unauthenticated and cross-account requests; target isolation, pairing expiry and replay rejection are unchanged and re-tested; diagnostics still redact tokens, emails and pairing codes."))

# ---------------- 66-79 ----------------
section("66", "Full Regression Testing")
rows = [[cellb("Suite"), cellb("Tests"), cellb("Passed"), cellb("Failed"), cellb("Environment")]]
for a, b in [("cte-trailer-match-test.js", 21), ("cte-bridge-integration-test.mjs", 10), ("stage01-gps-controls-test.mjs", 34),
             ("ga-b01-ine-test.mjs", 48), ("ga-b02-assistant-name-test.mjs", 18), ("stage02-uvrs-test.mjs", 29),
             ("speedometer-gauge-test.mjs", 27), ("cte-interaction-test.mjs", 31),
             ("auth-deployed-backend-test.mjs", 8), ("WakeWordMatcherTest (JVM)", 14)]:
    rows.append([cell(a), cell(str(b)), cell(str(b)), cell("0"), cell("Local / headless Chrome / live Supabase")])
rows.append([cellb("Total"), cellb("240"), cellb("240"), cellb("0"), cellb("\u2014")])
story.append(table(rows, [58 * mm, 16 * mm, 18 * mm, 16 * mm, 70 * mm]))
story.append(Spacer(1, 2 * mm))
story.append(P("Totals are exclusive: each check is counted once in its own suite. The authentication suite runs against the deployed Supabase project, not a mock.", Small))

section("67", "Physical Versus Simulated Evidence")
story.append(B("<b>Verified here:</b> the deployed authentication backend, real browser reproduction of the sign-in bug, 240 automated checks, pixel-sampled gauge colours, and a real YouTube player handshake."))
story.append(B("<b>Owner-reported physical:</b> the in-app v1.2.0 → v1.3.0 update (including the Samsung scan), and the speedometer reading while driving."))
story.append(B("<b>Pending physical:</b> Tesla sign-in, Tesla trailer playback, screen-locked listening, Bluetooth/Spotify, device battery, and the new automatic relaunch on v1.3.1."))

section("68", "Modified Files")
files = [[cellb("Path"), cellb("Change")]]
for a, b in [
    ("website/src/main.js", "Auth recovery, speedometer gauge, PTT dedup, v68"),
    ("website/index.html", "Gauge CSS, main.js v68"),
    ("website/apps/plexla.html", "YouTube IFrame API, resume, hover Close rule, v37 refs"),
    ("plexla/bridge/server.js", "YouTube tier, tier reorder, config reporting"),
    ("plexla/bridge/trailer-match.js", "ytScore / official-channel / duration helpers"),
    ("plexla/bridge/.env.example", "YOUTUBE_API_KEY guidance"),
    ("supabase/functions/auth-identifier/index.ts", "Deployed; verified"),
    ("supabase/migrations/0006-0009", "PUBLIC revoke, enumeration removal, backend grants, test-account cleanup"),
    ("android-companion/.../RelaunchReceiver.kt", "New: MY_PACKAGE_REPLACED relaunch + notification fallback"),
    ("android-companion/.../CompanionPrefs.kt", "Pending-relaunch and blocked flags"),
    ("android-companion/.../MainActivity.kt", "Post-update dialog with relaunch outcome"),
    ("android-companion/.../Config.kt, build.gradle.kts", "v1.3.1 / versionCode 5"),
    ("android-companion/.../SupabaseClient.kt", "Anon authorization header on identifier sign-in"),
    ("website/downloads/*", "v1.3.1 APK, manifest, download page"),
    ("tests/auth-deployed-backend-test.mjs, speedometer-gauge-test.mjs, stage031-evidence.mjs", "New suites"),
    ("CHANGELOG.md", "Stage 03.1 entry"),
]:
    files.append([cell(a), cell(b)])
story.append(table(files, [70 * mm, 108 * mm]))
story.append(Spacer(1, 2 * mm))

section("69", "New Dependencies")
story.append(P("No new runtime dependency. The YouTube integration uses the provider's public APIs over HTTPS and the official IFrame API script; the connector still uses Node built-ins only. No paid service was introduced."))

section("70", "Database Changes")
story.append(P("Migrations 0006–0009 only. 0006 revokes the inherited PUBLIC execute grant; 0007 removes the username-availability oracle; 0008 grants <code>service_role</code> SELECT on <code>profiles</code> plus audit-table access; 0009 deletes the controlled verification account. No existing table or column is altered or dropped."))

section("71", "Known Limitations")
story.append(B("Automatic relaunch after updating depends on Android's background-launch policy; the notification fallback is the guaranteed path."))
story.append(B("YouTube resume requires the IFrame API; the embed fallback cannot seek."))
story.append(B("TMDB and YouTube discovery need free keys on the connector host; the connector must also be restarted to pick up this revision."))
story.append(B("The connector's earlier migrations were applied manually, so its CLI migration history tracks only 0005–0009; a future full <code>db push</code> would attempt 0002–0004 again (they are idempotent)."))

section("72", "Deployment Blockers")
story.append(P("<b>None for authentication.</b> The function and all four migrations are deployed and verified. Two owner-side configuration items remain outside this environment: restarting the Plexla connector on the Media PC to enable the YouTube tier, and (optionally) adding free TMDB/YouTube keys to that connector."))

section("73", "Pending Owner Acceptance Tests")
story.append(P("Tesla browser sign-in; Android sign-in with a real account; Tesla trailer playback with the connector restarted; the v1.3.1 update and whether Android relaunches automatically or uses the notification; screen-locked listening; Bluetooth and Spotify coexistence; device battery and latency."))

section("74", "APK Version and Checksum")
rows = [[cellb("Property"), cellb("Value")]]
for a, b in [("File", "SEVT_AI_Voice_Companion_1.3.1_release.apk"), ("Package", "com.sinistero.sevt.voicecompanion"),
             ("Version", "1.3.1 (versionCode 5)"), ("Size", "38,693,126 bytes"),
             ("SHA-256", "c95ce56be32745b752f023ece787080fca4aac3307683c87b264ef83982fcb38"),
             ("Signing", "v2 \u00b7 RSA-2048 \u00b7 3d853599\u2026988e1"),
             ("Download", "https://alzaabixiv.github.io/sevt/downloads/SEVT_AI_Voice_Companion_1.3.1_release.apk")]:
    rows.append([cell(a), cell(b)])
story.append(table(rows, [30 * mm, 148 * mm]))
story.append(Spacer(1, 2 * mm))

section("75", "Git Commit Information")
story.append(P("Baseline tag <code>stage03.1-baseline</code> = <code>54a22ed</code>. Work is delivered as scoped commits: authentication recovery, security deployment, Android sign-in header, tests, speedometer, trailer/IVSA, Android relaunch, release assets and documentation. The deployment push is recorded in section 76."))

section("76", "Production Deployment Verification")
rows = [[cellb("Resource"), cellb("Verified result")]]
for a, b in [
    ("https://alzaabixiv.github.io/sevt/", "200 · serves <code>main.js?v=68</code>"),
    ("downloads/android-release.json", "200 · versionName 1.3.1 · versionCode 5 · bytes 38,693,126"),
    ("downloads/SEVT_AI_Voice_Companion_1.3.1_release.apk", "200 · 38,693,126 bytes"),
    ("Downloaded APK SHA-256", "c95ce56be32745b752f023ece787080fca4aac3307683c87b264ef83982fcb38 — matches manifest and local build"),
    ("Live sign-in probe (production)", "No exception · CORS 204 then auth-identifier 401 · message “Invalid username or password. Please try again.” · button restored"),
]:
    rows.append([cell(a), cell(b)])
story.append(table(rows, [62 * mm, 116 * mm]))
story.append(Spacer(1, 2 * mm))
story.append(P("Because the published APK hash equals the locally built, signed artifact, the distributed binary is confirmed to be the reviewed build. The live sign-in probe is the same reproduction that originally proved the outage, now showing correct behaviour."))

section("77", "Device-Specific Owner Instructions")
story.append(B("<b>Main PC — browser:</b> sign in at https://alzaabixiv.github.io/sevt/ with your email or username. It should now succeed or show a specific error instead of doing nothing."))
story.append(B("<b>Media PC — connector:</b> pull this revision and restart the connector so the YouTube tier exists. Optionally add <code>YOUTUBE_API_KEY</code> / <code>TMDB_API_KEY</code> to its environment."))
story.append(B("<b>Samsung — companion:</b> open the app, sign in (email or username), confirm pairing is intact, and update to v1.3.1 from the in-app popup. Note whether the app reopens by itself or you get the \u201cSEVT was updated\u201d notification."))
story.append(B("<b>Tesla — parked:</b> open SEVT, sign in, confirm the speedometer dial appears when the gadget is enabled, and try one trailer hover/hold."))

section("78", "Rollback Procedures")
story.append(B("<b>Whole stage:</b> <code>git reset --hard stage03.1-baseline</code>."))
story.append(B("<b>Auth client only:</b> revert <code>website/src/main.js</code> to v66 (this restores the broken sign-in; not recommended)."))
story.append(B("<b>Backend:</b> re-granting the legacy functions re-opens enumeration and is not recommended; the secure function can be redeployed from <code>supabase/functions/auth-identifier</code>."))
story.append(B("<b>Android:</b> v1.3.0 remains at <code>DONE/android/SEVT_AI_Voice_Companion_1.3.0_release.apk</code>, but downgrades require uninstalling."))
story.append(B("<b>Speedometer:</b> revert the gauge commit; the geolocation pipeline was never changed, so measurement is unaffected by any rollback."))

section("79", "Final Implementation Verdict")
story.append(P("<b>STAGE 03.1 — AUTHENTICATION RESTORED AND SECURE; FEATURE WORK DELIVERED FOR OWNER TESTING.</b>", H2))
story.append(P("The sign-in outage is fixed at its true root cause, and the secure backend is no longer merely prepared \u2014 it is deployed and verified against the live project, with two additional backend defects found and corrected in the process. 240 automated checks pass with zero failures. The speedometer keeps its proven measurement pipeline and gains the approved gauge. Trailer discovery now includes direct YouTube search with real player controls, and Push-to-Talk no longer risks a duplicate execution. v1.3.1 is built on the same signing key for a genuine in-place update with relaunch handling. Tesla sign-in, in-car playback, screen-locked listening and the new relaunch behaviour remain pending physical owner verification and are not claimed as passed. Stage 04 remains deferred."))
story.append(PageBreak())

# ---------------- APPENDIX: SCREENSHOTS ----------------
story.append(P("VISUAL IMPLEMENTATION EVIDENCE", H1)); story.append(HLine(W, LINE, 0.7, 2)); story.append(Spacer(1, 2 * mm))
shot("s031-auth-signin-1180x919.png", "SEVT sign-in at 1180\u00d7919 \u2014 the form that now returns a real result instead of failing silently.")
pair_shots("s031-speed-40kmh.png", "Simulated 40 km/h \u2014 green, partial arc",
           "s031-speed-80kmh.png", "Simulated 80 km/h \u2014 yellow begins")
pair_shots("s031-speed-100kmh.png", "Simulated 100 km/h \u2014 orange",
           "s031-speed-120kmh.png", "Simulated 120 km/h \u2014 deep orange")
pair_shots("s031-speed-140kmh.png", "Simulated 140 km/h \u2014 light-red band",
           "s031-speed-160kmh.png", "Simulated 160 km/h \u2014 dark red")
pair_shots("s031-speed-0kmh.png", "Simulated 0 km/h \u2014 neutral track",
           "s031-speed-unavailable.png", "No measurement \u2014 honest unavailable state")
pair_shots("s031-speed-size-small.png", "Small gadget \u2014 readable at scale 0.6",
           "s031-speed-size-large.png", "Large gadget \u2014 proportional thickness")
pair_shots("s031-speed-ads-1920x1140.png", "Speedometer on SEVT Home at 1920\u00d71140",
           "s031-speed-ads-1180x919.png", "Speedometer on SEVT Home at 1180\u00d7919")
story.append(Spacer(1, 2 * mm))
pair_shots("s031-cte-trailer-1920x1140.png", "Trailer at 1920\u00d71140",
           "s031-cte-trailer-1180x980.png", "Trailer at 1180\u00d7980")
pair_shots("s031-cte-trailer-1920x1079.png", "Trailer at 1920\u00d71079",
           "s031-cte-trailer-1180x919.png", "Trailer at 1180\u00d7919")
shot("s031-cte-submenu-trailer-1180x919.png", "1180\u00d7919 \u2014 trailer and submenu coexist after a five-second hold.")
shot("s031-cte-settings-1180x919.png", "Cinematic Trailer Experience settings.")
story.append(Spacer(1, 2 * mm))
story.append(P("Viewport images are simulated browser viewports captured on the Main PC, not photographs of a physical Tesla screen. Gauge values are clearly labelled simulated inputs. No colour-bar fixture is presented as real trailer playback.", Small))

doc.build(story, canvasmaker=NC)
print("SUCCESS:", OUT)
