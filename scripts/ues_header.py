"""Shared borderless institutional UES FMO header builder without floating anchors."""
from io import BytesIO
from pathlib import Path
from lxml import etree as ET
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

ROOT = Path(__file__).resolve().parents[1]
UES_LOGO_PATH = ROOT / 'assets/logo-ues-minerva.png'


def _borderless_tblPr(tbl_el):
    tblPr = tbl_el.find(qn('w:tblPr'))
    if tblPr is None:
        tblPr = OxmlElement('w:tblPr')
        tbl_el.insert(0, tblPr)
    for tag in [qn('w:tblStyle'), qn('w:tblBorders'), qn('w:tblW'), qn('w:jc'), qn('w:tblLayout'), qn('w:tblCellMar')]:
        for old in tblPr.findall(tag):
            tblPr.remove(old)
    tblPr.append(parse_xml(f'<w:tblW {nsdecls("w")} w:w="9360" w:type="dxa"/>'))
    tblPr.append(parse_xml(f'<w:jc {nsdecls("w")} w:val="center"/>'))
    tblPr.append(parse_xml(f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>'))
    tblPr.append(parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '</w:tblBorders>'
    ))
    tblPr.append(parse_xml(
        f'<w:tblCellMar {nsdecls("w")}>'
        '<w:top w:w="40" w:type="dxa"/>'
        '<w:left w:w="60" w:type="dxa"/>'
        '<w:bottom w:w="40" w:type="dxa"/>'
        '<w:right w:w="60" w:type="dxa"/>'
        '</w:tblCellMar>'
    ))


def build_header_table_docx(
    doc,
    dept_line='{departamentoEncabezado}',
    career_line='{carreraEncabezado}',
    unit_line='SUB-UNIDAD DE PROYECCIÓN SOCIAL',
    font_name='Cambria',
):
    """Create a 3-column borderless table with inline UES Minerva logo on the left and centered header lines."""
    tbl = doc.add_table(rows=1, cols=3)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    _borderless_tblPr(tbl._tbl)

    widths = [Cm(2.0), Cm(12.5), Cm(2.0)]
    row = tbl.rows[0]
    row._tr.get_or_add_trPr().append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))

    # Cell 0: UES Minerva logo (inline, never overlaps text)
    c0 = row.cells[0]
    c0.width = widths[0]
    c0.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    p0 = c0.paragraphs[0]
    p0.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p0.paragraph_format.space_before = Pt(0)
    p0.paragraph_format.space_after = Pt(0)
    p0.paragraph_format.line_spacing = 1.0
    p0.paragraph_format.first_line_indent = Pt(0)
    p0.add_run().add_picture(BytesIO(UES_LOGO_PATH.read_bytes()), width=Cm(1.55))

    # Cell 1: Centered text lines
    c1 = row.cells[1]
    c1.width = widths[1]
    c1.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    lines = [
        ('UNIVERSIDAD DE EL SALVADOR', 11, True),
        ('FACULTAD MULTIDISCIPLINARIA ORIENTAL', 10.5, True),
    ]
    if dept_line:
        lines.append((dept_line, 10, True))
    if career_line:
        lines.append((career_line, 9.5, False))
    if unit_line:
        lines.append((unit_line, 10, True))

    p1 = c1.paragraphs[0]
    for idx, (txt, size, bold) in enumerate(lines):
        par = p1 if idx == 0 else c1.add_paragraph()
        par.alignment = WD_ALIGN_PARAGRAPH.CENTER
        par.paragraph_format.space_before = Pt(0)
        par.paragraph_format.space_after = Pt(1.5)
        par.paragraph_format.line_spacing = 1.08
        par.paragraph_format.first_line_indent = Pt(0)
        run = par.add_run(txt)
        run.font.name = font_name
        run.font.size = Pt(size)
        run.font.color.rgb = RGBColor(0, 0, 0)
        run.bold = bold

    # Cell 2: Symmetric spacer column for optical centering
    c2 = row.cells[2]
    c2.width = widths[2]
    c2.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    p2 = c2.paragraphs[0]
    p2.paragraph_format.space_before = Pt(0)
    p2.paragraph_format.space_after = Pt(0)
    p2.paragraph_format.first_line_indent = Pt(0)

    return tbl


def strip_floating_drawings(container_el):
    """Remove any <wp:anchor> floating drawings inside an element."""
    for anc in list(container_el.iter(qn('wp:anchor'))):
        drawing = anc.getparent()
        if drawing is not None and drawing.tag == qn('w:drawing'):
            run = drawing.getparent()
            drawing.getparent().remove(drawing)
            if run is not None and run.tag == qn('w:r') and len(run) == 0:
                run.getparent().remove(run)


def make_header_table_lxml(
    doc_bytes_template_factory,
    r_id_to_use,
    dept_line='{departamentoEncabezado}',
    career_line='{carreraEncabezado}',
    unit_line='SUB-UNIDAD DE PROYECCIÓN SOCIAL',
):
    """Generate a clean lxml <w:tbl> element referencing a specific relationship ID for the UES Minerva logo."""
    from docx import Document
    d = Document()
    tbl = build_header_table_docx(d, dept_line=dept_line, career_line=career_line, unit_line=unit_line)
    tbl_xml = tbl._tbl
    for blip in tbl_xml.iter(qn('a:blip')):
        blip.set(qn('r:embed'), r_id_to_use)
    return ET.fromstring(ET.tostring(tbl_xml))
