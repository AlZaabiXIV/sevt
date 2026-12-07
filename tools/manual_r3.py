# -*- coding: utf-8 -*-
"""Render the R3 installation manual (markdown) to a PDF."""
import os, re
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas

ROOT = r"F:/My_Projects/SEVT"
SRC = os.path.join(ROOT, "connector-package/PLEXLA_Media_Server_Connector_v2_R3/Documentation/INSTALL_R3.md")
OUT = os.path.join(ROOT, "connector-package/PLEXLA_Media_Server_Connector_v2_R3/Documentation/PLEXLA_Media_Server_Connector_v2_R3_Installation_Manual.pdf")
ACCENT = colors.HexColor("#F0A820"); INK = colors.HexColor("#1B1F25"); MUTED = colors.HexColor("#5A6472")

for n, f in [("Segoe", "segoeui.ttf"), ("SegoeB", "segoeuib.ttf"), ("Consolas", "consola.ttf")]:
    pdfmetrics.registerFont(TTFont(n, r"C:/Windows/Fonts/" + f))

Body = ParagraphStyle("b", fontName="Segoe", fontSize=9, leading=12.6, textColor=INK, spaceAfter=4)
H1 = ParagraphStyle("h1", fontName="SegoeB", fontSize=15, leading=19, textColor=INK, spaceBefore=8, spaceAfter=6)
H2 = ParagraphStyle("h2", fontName="SegoeB", fontSize=11.5, leading=15, textColor=colors.HexColor("#8a5c00"), spaceBefore=10, spaceAfter=4)
Code = ParagraphStyle("c", fontName="Consolas", fontSize=7.6, leading=9.6, textColor=INK, backColor=colors.HexColor("#F4F6F8"), borderPadding=4, spaceBefore=2, spaceAfter=5)


def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def inline(t):
    t = esc(t)
    t = re.sub(r"`([^`]+)`", r'<font name="Consolas" size="8">\1</font>', t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", t)
    return t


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
        self.setStrokeColor(colors.HexColor("#D9DEE5")); self.setLineWidth(0.5); self.line(16*mm, 12*mm, w-16*mm, 12*mm)
        self.setFont("Segoe", 7); self.setFillColor(MUTED)
        self.drawString(16*mm, 8*mm, "PLEXLA Media Server Connector v2 R3 — Installation Manual")
        self.drawRightString(w-16*mm, 8*mm, "Page %d of %d" % (self._pageNumber, tot))


story = []
lines = open(SRC, encoding="utf-8").read().split("\n")
i = 0
in_code = False
code_buf = []
while i < len(lines):
    ln = lines[i]
    if ln.strip().startswith("```"):
        if in_code:
            story.append(Paragraph(esc("\n".join(code_buf)).replace("\n", "<br/>"), Code))
            code_buf = []; in_code = False
        else:
            in_code = True
        i += 1; continue
    if in_code:
        code_buf.append(ln); i += 1; continue
    if ln.startswith("# "):
        story.append(Paragraph(inline(ln[2:]), H1))
    elif ln.startswith("## "):
        story.append(Paragraph(inline(ln[3:]), H2))
    elif ln.strip() == "---":
        story.append(Spacer(1, 3*mm))
    elif ln.strip().startswith("|"):
        rows = []
        while i < len(lines) and lines[i].strip().startswith("|"):
            cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
            if not all(re.match(r"^:?-+:?$", c) for c in cells):
                rows.append([Paragraph(inline(c), Body) for c in cells])
            i += 1
        if rows:
            t = Table(rows, colWidths=[178*mm/len(rows[0])]*len(rows[0]))
            t.setStyle(TableStyle([("GRID", (0,0), (-1,-1), 0.4, colors.HexColor("#D9DEE5")),
                                   ("BACKGROUND", (0,0), (-1,0), colors.HexColor("#F3F5F8")),
                                   ("VALIGN", (0,0), (-1,-1), "TOP"),
                                   ("LEFTPADDING", (0,0), (-1,-1), 4), ("RIGHTPADDING", (0,0), (-1,-1), 4)]))
            story.append(t); story.append(Spacer(1, 3*mm))
        continue
    elif ln.strip().startswith("- "):
        story.append(Paragraph("• " + inline(ln.strip()[2:]), Body))
    elif ln.strip():
        story.append(Paragraph(inline(ln.strip()), Body))
    i += 1

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=16*mm, rightMargin=16*mm, topMargin=16*mm, bottomMargin=18*mm)
doc.addPageTemplates([PageTemplate(id="p", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height)])])
doc.build(story, canvasmaker=NC)
print("written", OUT)
