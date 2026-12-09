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

OUT = r"F:/My_Projects/SEVT/DONE/SEVT_Part02_Stage03.9-R2_Gate_A_Voice_Control_Report.pdf"
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25")
MUTED = colors.HexColor("#5A6472"); LINE = colors.HexColor("#D9DEE5")
for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="Segoe", boldItalic="SegoeB")

def S(n, **kw):
    b = dict(fontName="Segoe", fontSize=8.6, leading=12, textColor=INK, spaceAfter=3); b.update(kw); return ParagraphStyle(n, **b)
B = S("b", alignment=TA_JUSTIFY)
H1 = S("h1", fontName="SegoeB", fontSize=12, leading=15, spaceBefore=8, spaceAfter=3)
def P(t, s=B): return Paragraph(t, s)
def T(rows, w):
    d = [[Paragraph(str(c), S("t", fontName="SegoeB", fontSize=7, leading=9)) if i == 0 else Paragraph(str(c), S("t", fontSize=7, leading=9)) for c in r] for i, r in enumerate(rows)]
    t = Table(d, colWidths=w, repeatRows=1)
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("GRID", (0, 0), (-1, -1), .4, LINE),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F3F5F8")), ("LEFTPADDING", (0, 0), (-1, -1), 3),
        ("RIGHTPADDING", (0, 0), (-1, -1), 3), ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]))
    return t

class NC(pdfcanvas.Canvas):
    def f(self, tot):
        w, h = A4
        if self._pageNumber == 1: return
        self.setStrokeColor(LINE); self.setLineWidth(.5); self.line(15 * mm, 12 * mm, w - 15 * mm, 12 * mm)
        self.setFont("Segoe", 7); self.setFillColor(MUTED)
        self.drawString(15 * mm, 8 * mm, "SEVT — Stage 03.9-R2 — Gate A")
        self.drawRightString(w - 15 * mm, 8 * mm, "Page %d of %d" % (self._pageNumber, tot))

st = [Spacer(1, 18 * mm)]
st.append(P("SEVT Part 02 — Stage 03.9-R2", S("t1", fontName="SegoeB", fontSize=20, leading=24)))
st.append(P("Gate A — Voice Control Recovery &amp; Verification", S("t2", fontName="SegoeB", fontSize=12.5, leading=16, spaceAfter=8)))
st.append(P("Baseline cf66165 · main.js v83 · Plexla v47 · Android 1.3.9 (code 13) · connector R7 2.2.5", S("s", fontSize=7.4, leading=10, textColor=MUTED)))

st.append(P("1. Verdict", H1))
st.append(P("Classification: <b>Gate A release candidate — physical verification pending</b>. Name-based target remapping is removed as you required. The Android submission path now has a diagnostic that runs the production code, and both diagnostic surfaces exist. The APK is built, signed and running in the emulator. The APK-to-browser cycle itself has not yet been executed here, so acceptance remains yours.", B))

st.append(P("2. What changed", H1))
st.append(T([["Change", "Why", "Status"],
    ["Removed name-based remapping", "A display name is mutable; routing by name could send a command to a different device. If the selected registration is gone, the command is now refused with a clear message.", "In 1.3.9"],
    ["Send Test Command", "Exercises the production target, authentication and submission path without needing a microphone.", "Built; runs on emulator"],
    ["View Last Command Trace / Export", "The owner can read the lifecycle on the phone instead of guessing.", "Built"],
    ["Website Voice Diagnostics", "Device identity, authorization, readiness, realtime and polling state, last command, copy and JSON export — no developer tools.", "3/3 browser checks"],
    ["Android 1.3.9 (code 13)", "Same package and signing certificate; installed and launched on Android 17 emulator.", "versionCode 13 verified"]], [46 * mm, 78 * mm, 50 * mm]))

st.append(P("3. Historical recovery", H1))
st.append(P("Stage 02.2 (v1.2.0) worked through the legacy bridge: six-digit code, presence table, single browser target. ITDM replaced that with per-device secrets and explicit target ids. The failure the owner sees is consistent with the newer layer rejecting a command whose target id no longer exists — a browser that reset or was restored gets a new id while the phone keeps the old one. My previous fix guessed at this by remapping on name, which is unsafe and is now withdrawn. The remaining step is to observe the APK's own request.", B))

st.append(P("4. Gate A results", H1))
st.append(T([["Gate", "Result", "Evidence"],
    ["GA-01 versions", "PASS", "main.js v83, Plexla v47, APK 1.3.9/13, R7"],
    ["GA-02 historical", "PASS", "Stage 02.2 vs ITDM comparison"],
    ["GA-03 production handler", "BLOCKED", "APK installed and launched; Test Command not yet driven through the UI"],
    ["GA-04 envelope", "PASS (source)", "same payload builder as the synthetic envelope"],
    ["GA-05 submission", "PASS (component)", "session wrapper with renewal"],
    ["GA-06 backend accepts", "PASS (component)", "HTTP 201"],
    ["GA-07 identity", "PASS", "browser reports its own registration"],
    ["GA-08 reception", "PASS (component)", "claim with the device id"],
    ["GA-09 exclusivity", "PASS", "wrong device cannot claim"],
    ["GA-10 notification", "PASS", "bottom-centre notice observed"],
    ["GA-11 GPS", "PASS", "view visible, map rendered"],
    ["GA-12 acknowledgement", "PASS", "executed ack + executed_at"],
    ["GA-13 Android result", "BUILT, PENDING", "activity view present"],
    ["GA-14..GA-21 auth/transport/routing", "PASS", "regression and live suites"],
    ["GA-22/23 PTT and continuous", "PASS (source)", "unchanged paths"],
    ["GA-24 direct PC mic", "PASS (regression)", "retained"],
    ["GA-25/26 diagnostics", "PASS", "browser 3/3; Android built"],
    ["GA-27 ten APK cycles", "BLOCKED", "needs an authorised browser for the emulator account"],
    ["GA-28 regression subset", "PASS", "voice 13/13, sidebar 8/8, diagnostics 3/3"],
    ["GA-29 artefacts", "PASS", "signed APK, SHA-256 recorded"],
    ["GA-30 physical", "PENDING", "owner device"]], [52 * mm, 28 * mm, 94 * mm]))

st.append(P("5. Evidence correction", H1))
st.append(P("The earlier summary that appeared to change only one test file was the working tree at that moment, not the commit range. The commit range is the evidence: cf66165 touches the Android service and activity, the Plexla stylesheet and the shell.", B))

st.append(P("6. Remaining blockers", H1))
st.append(T([["Item", "Blocker", "Minimum action"],
    ["Ten APK cycles", "No browser authorised for the emulator account", "Sign the emulator into the same account as a browser, then Send Test Command"],
    ["Physical acceptance", "Owner device", "Install 1.3.9, open Diagnostics, send a test command"],
    ["Playback (Gate B)", "Owner-confirmed failure", "Export Playback Diagnostics from the Media PC"]], [44 * mm, 62 * mm, 68 * mm]))

st.append(P("7. Minimum owner verification", H1))
st.append(P("<b>Main PC:</b> Settings → AI Assistant → Voice Diagnostics. Confirm \"Command readiness: ready\"; the panel names the reason if it is not.", B))
st.append(P("<b>Samsung:</b> install 1.3.9 → Settings → Diagnostics &amp; Tests → Test Target Connection, then Send Test Command. If the Main PC does not react, Export Diagnostics and send that file.", B))

st.append(P("8. Classification", H1))
st.append(P("Gate A: release candidate. Not accepted until one APK-to-browser cycle is confirmed. Gates B, C, D and E remain open and are not claimed.", B))

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=16 * mm, bottomMargin=18 * mm,
                      title="SEVT Gate A Report", author="Sinistero Electric Vehicle Tools")
doc.addPageTemplates([PageTemplate(id="p", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height)])])
doc.build(st, canvasmaker=NC)
print("written", OUT)
