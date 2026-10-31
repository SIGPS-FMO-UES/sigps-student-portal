"""Extract blank individual .docx templates and build parameterized templates for the browser generator."""
from pathlib import Path
from copy import deepcopy
import base64
import io
import json
import re
import sys
import zipfile
from docx import Document

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ues_header import build_header_table_docx, strip_floating_drawings
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

R = Path(__file__).resolve().parents[1]
OUT = R / 'documentos/individuales'
OUT.mkdir(parents=True, exist_ok=True)

INSCRIPCION_SRC = R / 'Plantillas/1. DOCUMENTOS PARA LA INSCRIPCION DE PROYECTOS.docx'
MEMORIA_SRC = R / 'Plantillas/3. DOCUMENTO PARA PRESENTAR LA MEMORIA DE SERVICIO SOCIAL.docx'


def set_el_text(p_el, text):
    """Replace paragraph text cleanly while keeping paragraph properties and first run style."""
    runs = p_el.findall(qn('w:r'))
    first_rPr = deepcopy(runs[0].find(qn('w:rPr'))) if runs and runs[0].find(qn('w:rPr')) is not None else None
    for r in runs:
        p_el.remove(r)
    for idx, part in enumerate(text.split('\n')):
        r = OxmlElement('w:r')
        if first_rPr is not None:
            r.append(deepcopy(first_rPr))
        if idx > 0:
            r.append(OxmlElement('w:br'))
        t = OxmlElement('w:t')
        t.set(qn('xml:space'), 'preserve')
        t.text = part
        r.append(t)
        p_el.append(r)


def set_cell_text(tbl_el, row_idx, col_idx, text):
    tr = tbl_el.findall(qn('w:tr'))[row_idx]
    tc = tr.findall(qn('w:tc'))[col_idx]
    ps = tc.findall(qn('w:p'))
    if not ps:
        p_el = OxmlElement('w:p')
        tc.append(p_el)
    else:
        p_el = ps[0]
        for extra in ps[1:]:
            tc.remove(extra)
    set_el_text(p_el, text)


def prune_unused_media(docx_bytes):
    """Remove unused word/media/* entries and their dangling relationships."""
    import xml.etree.ElementTree as ET
    zin = zipfile.ZipFile(io.BytesIO(docx_bytes), 'r')
    doc_xml = zin.read('word/document.xml').decode('utf-8', 'ignore')
    rels_bytes = zin.read('word/_rels/document.xml.rels')
    used_rids = set(re.findall(r'r:(?:embed|link)="(rId\d+)"', doc_xml))

    ET.register_namespace('', 'http://schemas.openxmlformats.org/package/2006/relationships')
    rels_root = ET.fromstring(rels_bytes)
    used_media = set()
    for rel in list(rels_root):
        target = rel.get('Target', '')
        rid = rel.get('Id', '')
        if 'media/' in target:
            if rid in used_rids:
                used_media.add('word/' + target.lstrip('/'))
            else:
                rels_root.remove(rel)
    new_rels_bytes = ET.tostring(rels_root, encoding='utf-8', xml_declaration=True)

    out_buf = io.BytesIO()
    with zipfile.ZipFile(out_buf, 'w', zipfile.ZIP_DEFLATED) as zout:
        for info in zin.infolist():
            if info.filename.startswith('word/media/') and info.filename not in used_media:
                continue
            if info.filename == 'word/_rels/document.xml.rels':
                zout.writestr(info, new_rels_bytes)
            else:
                zout.writestr(info, zin.read(info.filename))
    return out_buf.getvalue()


def slice_doc(source_path, start, end, mutator=None, header_spec=None, template=False):
    doc = Document(source_path)
    body = doc.element.body
    children = list(body)
    if mutator:
        mutator(children)
    if header_spec:
        remove_indices, anchor_idx, unit_line = header_spec
        dept_txt = '{departamentoEncabezado}' if template else 'DEPARTAMENTO DE _________________________'
        career_txt = '{carreraEncabezado}' if template else 'CARRERA: _________________________'
        if unit_line == 'UNIDAD DE PROYECCIÓN SOCIAL':
            dept_txt = '{departamentoEncabezado}' if template else ''
            career_txt = '{carreraEncabezado}' if template else ''
        tbl = build_header_table_docx(doc, dept_line=dept_txt, career_line=career_txt, unit_line=unit_line)
        tbl_el = tbl._tbl
        tbl_el.getparent().remove(tbl_el)
        children[anchor_idx].addprevious(tbl_el)
        keep_ids = {id(tbl_el)}
        remove_set = set(remove_indices)
        for idx in range(start, end):
            if idx not in remove_set:
                keep_ids.add(id(children[idx]))
        for idx in remove_indices:
            strip_floating_drawings(children[idx])
    else:
        keep_ids = set(id(el) for el in children[start:end])

    for el in list(body):
        if el.tag == qn('w:sectPr'):
            continue
        if id(el) not in keep_ids:
            body.remove(el)
    kept = [el for el in body if el.tag != qn('w:sectPr')]
    if kept:
        for pbb in kept[0].findall('.//' + qn('w:pageBreakBefore')):
            pbb.getparent().remove(pbb)
        for br in kept[0].findall('.//' + qn('w:br')):
            if br.get(qn('w:type')) == 'page':
                br.getparent().remove(br)
    for el in list(body):
        strip_floating_drawings(el)
        for bm in list(el.iter()):
            if bm.tag in [qn('w:bookmarkStart'), qn('w:bookmarkEnd'), qn('w:lastRenderedPageBreak')]:
                bm.getparent().remove(bm)
    for n, node in enumerate(body.iter(qn('wp:docPr')), 1):
        node.set('id', str(n))
    for el in list(doc.settings.element.findall(qn('w:updateFields'))):
        doc.settings.element.remove(el)
    u = OxmlElement('w:updateFields')
    u.set(qn('w:val'), 'false')
    doc.settings.element.append(u)
    doc.core_properties.author = ''
    doc.core_properties.last_modified_by = ''
    buf = io.BytesIO()
    doc.save(buf)
    return prune_unused_media(buf.getvalue())


def extract_slice(source_path, start, end, out_name, header_spec=None):
    data = slice_doc(source_path, start, end, header_spec=header_spec, template=False)
    (OUT / out_name).write_bytes(data)


def style_table_borders(tbl, color='888888', sz='4'):
    tblPr = tbl._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:right w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideH w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideV w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'</w:tblBorders>'
    )
    tblLook = tblPr.find(qn('w:tblLook'))
    if tblLook is not None:
        tblLook.addprevious(borders)
    else:
        tblPr.append(borders)


def build_formulario_2(template=False):
    doc = Document()
    s = doc.sections[0]
    s.top_margin = s.bottom_margin = s.right_margin = Cm(2)
    s.left_margin = Cm(2.5)

    p = doc.add_paragraph('Formulario N.º 2. Control de Asesorías a Estudiantes en Servicio Social')
    p.paragraph_format.space_after = Pt(4)
    p.runs[0].bold = True
    p.runs[0].font.name = 'Cambria'
    p.runs[0].font.size = Pt(12)

    build_header_table_docx(
        doc,
        dept_line='{departamentoEncabezado}' if template else 'DEPARTAMENTO DE _________________________',
        career_line='{carreraEncabezado}' if template else 'CARRERA: _________________________',
        unit_line='SUB-UNIDAD DE PROYECCIÓN SOCIAL',
    )

    head_tbl = doc.add_table(rows=5, cols=2)
    head_tbl.autofit = False
    style_table_borders(head_tbl, color='888888')
    rows_txt = [
        ('Nombre Completo: {autoresNombres}' if template else 'Nombre Completo: ', 'Carné N.º: {carnetsLista}' if template else 'Carné N.º: '),
        ('Carrera: {carrera}' if template else 'Carrera: ', 'Código: {codigo}' if template else 'Código: '),
        ('Nombre del Plan de Trabajo: {nombreProyecto}' if template else 'Nombre del Plan de Trabajo: ', 'Fecha de Inicio: {inicio}' if template else 'Fecha de Inicio: '),
        ('Institución y dirección: {institucion} — {direccionInstitucion}' if template else 'Institución y dirección: ', 'Teléfonos: {telefonoInstitucion}' if template else 'Teléfonos: '),
        ('Responsable de la Institución: {responsable}' if template else 'Responsable de la Institución: ', 'Nombre del Docente Tutor: {tutor}' if template else 'Nombre del Docente Tutor: '),
    ]
    for ri, (left, right) in enumerate(rows_txt):
        r = head_tbl.rows[ri]
        r.cells[0].width = Cm(10.8)
        r.cells[1].width = Cm(6.0)
        for ci, txt in enumerate([left, right]):
            r.cells[ci].text = txt
            for q in r.cells[ci].paragraphs:
                q.paragraph_format.space_after = Pt(3)
                for run in q.runs:
                    run.font.name = 'Cambria'
                    run.font.size = Pt(10)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(6)

    log_tbl = doc.add_table(rows=11, cols=4)
    log_tbl.autofit = False
    style_table_borders(log_tbl, color='888888')
    widths = [Cm(2.7), Cm(3.3), Cm(7.2), Cm(3.6)]
    headers = ['FECHA', 'HORARIO', 'ACTIVIDADES REALIZADAS (Asesorías)', 'FIRMA DEL TUTOR']
    for ci, (h_txt, w) in enumerate(zip(headers, widths)):
        c = log_tbl.rows[0].cells[ci]
        c.width = w
        c.text = h_txt
        for q in c.paragraphs:
            q.alignment = WD_ALIGN_PARAGRAPH.CENTER
            q.paragraph_format.space_after = Pt(2)
            for run in q.runs:
                run.bold = True
                run.font.name = 'Cambria'
                run.font.size = Pt(9.5)
    for ri in range(1, 11):
        row = log_tbl.rows[ri]
        row._tr.get_or_add_trPr().append(parse_xml(f'<w:trHeight {nsdecls("w")} w:val="460" w:hRule="atLeast"/>'))
        for ci, w in enumerate(widths):
            row.cells[ci].width = w

    tutor_sig = '\n\n____________________________________\n{tutor}\nNombre y Firma del Docente Tutor' if template else '\n\n____________________________________\nNombre y Firma del Docente Tutor'
    sig = doc.add_paragraph(tutor_sig)
    sig.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sig.runs[0].font.name = 'Cambria'
    sig.runs[0].font.size = Pt(10)

    buf = io.BytesIO()
    doc.core_properties.author = ''
    doc.core_properties.last_modified_by = ''
    doc.save(buf)
    return buf.getvalue()


def build_evidencias_4x4():
    doc = Document()
    s = doc.sections[0]
    s.top_margin = s.bottom_margin = s.right_margin = s.left_margin = Cm(2)

    title = doc.add_paragraph('EVIDENCIAS DE LA EJECUCIÓN DEL PROYECTO')
    title.paragraph_format.space_after = Pt(4)
    title.runs[0].bold = True
    title.runs[0].font.name = 'Cambria'
    title.runs[0].font.size = Pt(12)

    hint = doc.add_paragraph('Inserta una fotografía en cada recuadro (16 por hoja en cuadrícula 4×4).')
    hint.paragraph_format.space_after = Pt(8)
    hint.runs[0].font.name = 'Cambria'
    hint.runs[0].font.size = Pt(10)

    grid = doc.add_table(rows=4, cols=4)
    grid.alignment = WD_TABLE_ALIGNMENT.CENTER
    grid.autofit = False
    style_table_borders(grid, color='CCCCCC')
    for r in range(4):
        row = grid.rows[r]
        trPr = row._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
        trPr.append(parse_xml(f'<w:trHeight {nsdecls("w")} w:val="2900" w:hRule="atLeast"/>'))
        for c in range(4):
            cell = row.cells[c]
            cell.width = Cm(4.2)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            cp = cell.paragraphs[0]
            cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
            cp.paragraph_format.space_before = Pt(0)
            cp.paragraph_format.space_after = Pt(0)
            run = cp.add_run(f'Foto {r * 4 + c + 1}')
            run.font.name = 'Cambria'
            run.font.size = Pt(9)
            run.font.color.rgb = RGBColor(150, 150, 150)

    doc.core_properties.author = ''
    doc.core_properties.last_modified_by = ''
    doc.save(OUT / 'evidencias_cuadricula_4x4.docx')


# --- Parameterized mutators for fillable individual forms ---

def mutate_carta1(els):
    set_el_text(els[80], 'DEPARTAMENTO DE {departamento}')
    set_el_text(els[83], 'Ciudad Universitaria, {entrega}.')
    set_el_text(els[85], '{tutor}')
    set_el_text(els[86], 'Departamento de {departamento}{seccionSufijo}')
    tbl = els[92]
    set_cell_text(tbl, 1, 0, '{#autores}{nombre}')
    set_cell_text(tbl, 1, 1, '{carnet}')
    set_cell_text(tbl, 1, 2, '{carrera}{/autores}')
    trs = tbl.findall(qn('w:tr'))
    if len(trs) > 2:
        tbl.remove(trs[2])
    set_el_text(els[94], 'Quien/es realizará/an su Servicio Social en {institucion} en el proyecto denominado:')
    set_el_text(els[95], '{nombreProyecto}')
    set_el_text(els[100], '{coordinador}')
    set_el_text(els[102], 'Departamento de {departamento}{seccionSufijo}')


def mutate_carta2(els):
    set_el_text(els[112], 'DEPARTAMENTO DE {departamento}')
    set_el_text(
        els[116],
        'El/La infrascrito(a): Coordinador(a) de la Unidad de Proyección Social de la Facultad Multidisciplinaria Oriental, hace constar que el (la) Bachiller {autoresNombres}',
    )
    set_el_text(els[117], 'Carnet No. {carnetsLista}     Matriculado(a) en la carrera {carrera}')
    tbl = els[121]
    set_cell_text(tbl, 1, 0, '{nombreProyecto}')
    set_cell_text(tbl, 1, 1, '{institucion}')
    set_cell_text(tbl, 1, 2, 'Del {inicio} al {fin}')
    set_cell_text(tbl, 1, 3, '{costoProyecto}')
    set_cell_text(tbl, 1, 4, '{financiamiento}')
    set_cell_text(tbl, 1, 5, '{horas} horas')
    set_el_text(els[125], 'Ciudad Universitaria, {entrega}.')


def mutate_f3(els):
    set_el_text(els[181], 'DEPARTAMENTO DE {departamento}')
    set_cell_text(els[184], 0, 1, '{autoresNombres}')
    set_cell_text(els[184], 0, 3, '{carnetsLista}')
    set_cell_text(els[184], 1, 1, '{carrera}')
    set_cell_text(els[184], 1, 3, '{codigo}')
    set_cell_text(els[184], 3, 0, '{nombreProyecto}')
    set_cell_text(els[184], 3, 1, '{inicio}')
    set_cell_text(els[184], 5, 0, '{institucion} — {direccionInstitucion}')
    set_cell_text(els[184], 5, 1, '{telefonoInstitucion}')
    set_cell_text(els[184], 7, 1, '{responsable}')
    set_cell_text(els[189], 0, 1, '{dificultades}')
    set_cell_text(els[189], 2, 1, '{cumplimiento}')
    set_cell_text(els[189], 4, 1, '{observaciones}')
    set_cell_text(els[189], 6, 1, '{entrega}')
    set_el_text(els[191], '__________________________________________                                            ________________________________________\n{tutor}                                                                {responsable}')
    set_el_text(els[195], '___________________________________________________________\n{coordinador}')


def mutate_f4(els):
    set_el_text(els[201], 'DEPARTAMENTO DE {departamento}')
    set_cell_text(els[204], 0, 1, '{autoresNombres}')
    set_cell_text(els[204], 0, 3, '{carnetsLista}')
    set_cell_text(els[204], 1, 1, '{carrera}')
    set_cell_text(els[204], 1, 3, '{codigo}')
    set_cell_text(els[204], 3, 0, '{nombreProyecto}')
    set_cell_text(els[204], 3, 1, '{inicio}')
    set_cell_text(els[204], 5, 0, '{institucion} — {direccionInstitucion}')
    set_cell_text(els[204], 5, 1, '{telefonoInstitucion}')
    set_cell_text(els[204], 7, 1, '{responsable}')
    set_cell_text(els[209], 0, 1, '{dificultades}')
    set_cell_text(els[209], 2, 1, '{cumplimiento}')
    set_cell_text(els[209], 4, 1, '{observaciones}')
    set_cell_text(els[209], 6, 1, '{entrega}')
    set_el_text(els[211], '___________________________________                                                   ___________________________________\n{tutor}                                                                {responsable}')
    set_el_text(els[214], '_____________________________________\n{coordinador}')


def mutate_f5(els):
    set_el_text(els[222], 'DEPARTAMENTO DE {departamento}')
    set_el_text(els[227], '{tutor}')
    set_el_text(els[230], '{direccionInstitucion}')
    set_el_text(els[232], '{nombreProyecto}')
    set_el_text(els[234], '{institucion}')
    tbl = els[237]
    trs = tbl.findall(qn('w:tr'))
    set_cell_text(tbl, 1, 0, '{#autores}{nombre}')
    set_cell_text(tbl, 1, 1, '{carnet}')
    set_cell_text(tbl, 1, 2, '{/autores}')
    for extra_tr in trs[2:]:
        tbl.remove(extra_tr)
    set_el_text(els[241], '{avanceSupervision}')
    set_el_text(els[249], '{observaciones}')
    set_el_text(els[253], '________________________________                                         __________________________________________________\n{tutor}                                                                {responsable}')


def mutate_carta3(els):
    set_el_text(els[259], 'DEPARTAMENTO DE {departamento}')
    set_el_text(els[263], '{lugar}, {entrega}')
    set_el_text(els[265], '{coordinador}')
    set_el_text(
        els[270],
        'Por este medio hago constar que el/la Br. {autoresNombres}, carné N.º {carnetsLista}, inscrito(a) en la carrera: '
        '{carrera}, ha realizado sus {horas} Horas de Servicio Social en la institución {institucion}, en el proyecto: '
        '“{nombreProyecto}”, desde el {inicio} hasta el {fin}, cumpliendo con los requisitos establecidos.',
    )
    set_el_text(els[277], '____________________________________\n{tutor}')


def mutate_carta4(els):
    set_el_text(els[292], 'DEPARTAMENTO DE {departamento}')
    set_el_text(
        els[303],
        'Que el/la Bachiller: {autoresNombres}, con carné N.º {carnetsLista}, estudiante de la Carrera de {carrera}, '
        'ha cumplido satisfactoriamente sus {horasTexto} ({horas}) HORAS de Servicio Social, legalmente establecido en manual '
        'e instructivo respectivo, por lo que es procedente extender la respectiva Certificación de Finalización del Servicio Social, '
        'realizado en el proyecto “{nombreProyecto}”, habiendo iniciado el día {inicio}, y finalizado el {fin}.',
    )
    set_el_text(els[307], 'Ciudad Universitaria, {entrega}.')
    set_el_text(els[310], 'Firma: _______________________________\n{coordinador}')


def mutate_carta5(els):
    set_el_text(
        els[329],
        'Que el/la Bachiller: {autoresNombres}, con carné N.º {carnetsLista}, estudiante de la Carrera de {carrera}, '
        'ha cumplido satisfactoriamente {horasTexto} ({horas}) HORAS de Servicio Social, legalmente establecido en el artículo 34 '
        'del Reglamento General de Proyección Social de la Universidad de El Salvador, como requisito previo para optar a su '
        'respectivo grado académico, desarrollando el Proyecto: “{nombreProyecto}”, habiendo iniciado el día {inicio}, '
        'y finalizado el {fin}.',
    )
    set_el_text(
        els[331],
        'Y para los consiguientes trámites de graduación, se extiende la presente en Ciudad Universitaria, {entrega}.',
    )


def mutate_carta6(els):
    set_el_text(els[344], '{lugar}, {entrega}.')
    set_el_text(els[347], '{departamento}{seccionLinea}')
    set_el_text(
        els[353],
        'El suscrito: {responsable} de {institucion} HACE CONSTAR que el/la Br. {autoresNombres} (carné {carnetsLista}), '
        'ha realizado satisfactoriamente su Servicio Social en el proyecto: “{nombreProyecto}”, habiendo iniciado en la fecha '
        'comprendida del {inicio} hasta el {fin} por un total de {horasTexto} ({horas}) horas.',
    )
    set_el_text(els[355], 'Se extiende la presente en {lugar}, {entrega}.')
    set_el_text(els[361], '_________________________________________\n{responsable}')


def mutate_f8(els):
    set_el_text(els[402], 'AÑO DE CALIFICACIÓN: {anioCalificacion}')
    set_cell_text(els[406], 0, 1, '{area}')
    set_cell_text(els[406], 2, 0, '{nombreProyecto}')
    set_cell_text(els[406], 5, 0, '{region}')
    set_cell_text(els[406], 5, 1, '{departamentoLocalidad}')
    set_cell_text(els[406], 5, 2, '{municipio}')
    set_cell_text(els[408], 1, 0, '{objetivo}')
    set_cell_text(els[410], 1, 0, '{resultadosResumen}')
    set_cell_text(els[412], 2, 0, '{inicio}')
    set_cell_text(els[412], 2, 1, '{fin}')
    set_cell_text(els[414], 0, 1, '{beneficiarios}')
    set_cell_text(els[416], 3, 0, '{docentesM}')
    set_cell_text(els[416], 3, 1, '{docentesF}')
    set_cell_text(els[416], 3, 2, '{adminM}')
    set_cell_text(els[416], 3, 3, '{adminF}')
    set_cell_text(els[416], 3, 4, '{otrosM}')
    set_cell_text(els[416], 3, 5, '{otrosF}')
    set_cell_text(els[418], 3, 0, '{gobNac}')
    set_cell_text(els[418], 3, 1, '{gobInt}')
    set_cell_text(els[418], 3, 2, '{empNac}')
    set_cell_text(els[418], 3, 3, '{empInt}')
    set_cell_text(els[418], 3, 4, '{propInst}')
    set_cell_text(els[418], 3, 5, '{propEst}')


HDR_F1 = ([51, 52, 53, 54], 51, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL')
HDR_CARTA1 = ([78, 79, 80, 81], 78, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL')
HDR_CARTA2 = ([108, 109, 110, 111, 112, 113], 108, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL')
HDR_F3 = ([179, 180, 181, 182], 179, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL')
HDR_F4 = ([199, 200, 201, 202], 199, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL')
HDR_F5 = ([218, 219, 220, 221, 222, 223], 220, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL')
HDR_CARTA3 = ([256, 257, 258, 259, 260], 256, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL')
HDR_CARTA4 = ([289, 290, 291, 292, 293], 289, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL')
HDR_CARTA5 = ([317, 318, 319, 320], 317, 'UNIDAD DE PROYECCIÓN SOCIAL')

# --- 16 Blank Individual Templates ---
extract_slice(INSCRIPCION_SRC, 29, 49, 'carta_solicitud_institucion.docx')
extract_slice(INSCRIPCION_SRC, 49, 75, 'formulario_1_inscripcion.docx', HDR_F1)
extract_slice(INSCRIPCION_SRC, 76, 103, 'carta_1_asignacion_tutor.docx', HDR_CARTA1)
extract_slice(INSCRIPCION_SRC, 106, 131, 'carta_2_aprobacion_plan.docx', HDR_CARTA2)

extract_slice(MEMORIA_SRC, 177, 197, 'formulario_3_informe_50.docx', HDR_F3)
extract_slice(MEMORIA_SRC, 198, 216, 'formulario_4_informe_100.docx', HDR_F4)
extract_slice(MEMORIA_SRC, 216, 255, 'formulario_5_supervision.docx', HDR_F5)
extract_slice(MEMORIA_SRC, 255, 279, 'carta_3_docente_tutor.docx', HDR_CARTA3)
extract_slice(MEMORIA_SRC, 288, 312, 'carta_4_finalizacion_subunidad.docx', HDR_CARTA4)
extract_slice(MEMORIA_SRC, 316, 337, 'carta_5_certificacion.docx', HDR_CARTA5)
extract_slice(MEMORIA_SRC, 341, 368, 'carta_6_constancia_institucion.docx')
extract_slice(MEMORIA_SRC, 368, 384, 'formulario_6_desempeno.docx')
extract_slice(MEMORIA_SRC, 386, 397, 'formulario_7_asistencia.docx')
extract_slice(MEMORIA_SRC, 401, 420, 'formulario_8_mined.docx')

(OUT / 'formulario_2_asesorias.docx').write_bytes(build_formulario_2(template=False))
build_evidencias_4x4()

# --- Embedded Parameterized Individual Templates (only the fillable forms) ---
# Explicitly excluded (blank-only by design): f6, f7, evidencias.
fillable_bundle = {
    'carta1': base64.b64encode(slice_doc(INSCRIPCION_SRC, 76, 103, mutate_carta1, HDR_CARTA1, template=True)).decode(),
    'carta2': base64.b64encode(slice_doc(INSCRIPCION_SRC, 106, 131, mutate_carta2, HDR_CARTA2, template=True)).decode(),
    'f2': base64.b64encode(build_formulario_2(template=True)).decode(),
    'f3': base64.b64encode(slice_doc(MEMORIA_SRC, 177, 197, mutate_f3, HDR_F3, template=True)).decode(),
    'f4': base64.b64encode(slice_doc(MEMORIA_SRC, 198, 216, mutate_f4, HDR_F4, template=True)).decode(),
    'f5': base64.b64encode(slice_doc(MEMORIA_SRC, 216, 255, mutate_f5, HDR_F5, template=True)).decode(),
    'f8': base64.b64encode(slice_doc(MEMORIA_SRC, 401, 420, mutate_f8, template=True)).decode(),
    'carta3': base64.b64encode(slice_doc(MEMORIA_SRC, 255, 279, mutate_carta3, HDR_CARTA3, template=True)).decode(),
    'carta4': base64.b64encode(slice_doc(MEMORIA_SRC, 288, 312, mutate_carta4, HDR_CARTA4, template=True)).decode(),
    'carta5': base64.b64encode(slice_doc(MEMORIA_SRC, 316, 337, mutate_carta5, HDR_CARTA5, template=True)).decode(),
    'carta6': base64.b64encode(slice_doc(MEMORIA_SRC, 341, 368, mutate_carta6, template=True)).decode(),
}

bundle_js = R / 'js/individuales-plantillas.js'
bundle_js.write_text(
    '// Embedded parameterized individual templates for static/offline Word generation.\n'
    'window.SIGPSIndividualesPlantillas = ' + json.dumps(fillable_bundle, separators=(',', ':')) + ';\n'
)


def extract_preview_blocks(docx_path, max_blocks=40):
    doc = Document(docx_path)
    blocks = []
    for el in doc.element.body:
        tag = el.tag.split('}')[-1]
        if tag == 'p':
            txt = ''.join(t.text or '' for t in el.iter() if t.tag.endswith('}t')).strip()
            if not txt:
                continue
            pPr = el.find(qn('w:pPr'))
            jc_el = pPr.find(qn('w:jc')) if pPr is not None else None
            align = jc_el.get(qn('w:val')) if jc_el is not None else 'left'
            is_bold = any(r.find(qn('w:rPr')) is not None and r.find(qn('w:rPr')).find(qn('w:b')) is not None for r in el.findall(qn('w:r')))
            blocks.append({'t': 'p', 'text': txt, 'align': align, 'bold': is_bold})
        elif tag == 'tbl':
            rows = []
            for tr in el.findall(qn('w:tr'))[:24]:
                row_cells = []
                for tc in tr.findall(qn('w:tc')):
                    cell_txt = '\n'.join(
                        ''.join(t.text or '' for t in p.iter() if t.tag.endswith('}t')).strip()
                        for p in tc.findall(qn('w:p'))
                    ).strip()
                    tcPr = tc.find(qn('w:tcPr'))
                    gs = tcPr.find(qn('w:gridSpan')) if tcPr is not None else None
                    colspan = int(gs.get(qn('w:val'))) if gs is not None and gs.get(qn('w:val')) else 1
                    row_cells.append({'text': cell_txt, 'colspan': colspan})
                rows.append(row_cells)
            blocks.append({'t': 'tbl', 'rows': rows})
        if len(blocks) >= max_blocks:
            break
    return blocks


preview_sources = {
    'carta_institucion': ('Carta Institución', 'Carta de la Institución', OUT / 'carta_solicitud_institucion.docx', 'documentos/individuales/carta_solicitud_institucion.docx', 'procesos.html?crear=1&doc=carta_institucion#inscripcion'),
    'f1': ('Formulario N.º 1', 'Hoja de Inscripción', OUT / 'formulario_1_inscripcion.docx', 'documentos/individuales/formulario_1_inscripcion.docx', 'procesos.html?crear=1&doc=f1#inscripcion'),
    'carta1': ('Carta N.º 1', 'Asignación de Tutor', OUT / 'carta_1_asignacion_tutor.docx', 'documentos/individuales/carta_1_asignacion_tutor.docx', 'procesos.html?formato=carta1#formato'),
    'carta2': ('Carta N.º 2', 'Aprobación del Plan', OUT / 'carta_2_aprobacion_plan.docx', 'documentos/individuales/carta_2_aprobacion_plan.docx', 'procesos.html?formato=carta2#formato'),
    'proyecto': ('Anteproyecto', 'Proyecto y Cronograma', R / 'documentos/procesos/proyecto.docx', 'documentos/procesos/proyecto.docx', 'procesos.html#proyecto'),
    'memoria': ('Memoria', 'Memoria de Servicio Social', R / 'documentos/procesos/memoria.docx', 'documentos/procesos/memoria.docx', 'procesos.html#memoria'),
    'f2': ('Formulario N.º 2', 'Control de Asesorías', OUT / 'formulario_2_asesorias.docx', 'documentos/individuales/formulario_2_asesorias.docx', 'procesos.html?formato=f2#formato'),
    'f3': ('Formulario N.º 3', 'Informe del 50 %', OUT / 'formulario_3_informe_50.docx', 'documentos/individuales/formulario_3_informe_50.docx', 'procesos.html?formato=f3#formato'),
    'f4': ('Formulario N.º 4', 'Informe del 100 %', OUT / 'formulario_4_informe_100.docx', 'documentos/individuales/formulario_4_informe_100.docx', 'procesos.html?formato=f4#formato'),
    'f5': ('Formulario N.º 5', 'Supervisión y Evaluación', OUT / 'formulario_5_supervision.docx', 'documentos/individuales/formulario_5_supervision.docx', 'procesos.html?formato=f5#formato'),
    'f6': ('Formulario N.º 6', 'Desempeño del Estudiante', OUT / 'formulario_6_desempeno.docx', 'documentos/individuales/formulario_6_desempeno.docx', ''),
    'f7': ('Formulario N.º 7', 'Control de Asistencia', OUT / 'formulario_7_asistencia.docx', 'documentos/individuales/formulario_7_asistencia.docx', ''),
    'f8': ('Formulario N.º 8', 'Formulario 3–5 MINED', OUT / 'formulario_8_mined.docx', 'documentos/individuales/formulario_8_mined.docx', 'procesos.html?formato=f8#formato'),
    'carta3': ('Carta N.º 3', 'Constancia del Tutor', OUT / 'carta_3_docente_tutor.docx', 'documentos/individuales/carta_3_docente_tutor.docx', 'procesos.html?formato=carta3#formato'),
    'carta4': ('Carta N.º 4', 'Constancia Subunidad', OUT / 'carta_4_finalizacion_subunidad.docx', 'documentos/individuales/carta_4_finalizacion_subunidad.docx', 'procesos.html?formato=carta4#formato'),
    'carta5': ('Carta N.º 5', 'Modelo de Certificación', OUT / 'carta_5_certificacion.docx', 'documentos/individuales/carta_5_certificacion.docx', 'procesos.html?formato=carta5#formato'),
    'carta6': ('Carta N.º 6', 'Constancia de Institución', OUT / 'carta_6_constancia_institucion.docx', 'documentos/individuales/carta_6_constancia_institucion.docx', 'procesos.html?formato=carta6#formato'),
    'evidencias': ('Evidencias 4×4', 'Evidencias Fotográficas', OUT / 'evidencias_cuadricula_4x4.docx', 'documentos/individuales/evidencias_cuadricula_4x4.docx', ''),
}

preview_bundle = {}
for key, (code, title, src_path, dl_href, gen_href) in preview_sources.items():
    limit = 22 if key in ('proyecto', 'memoria') else 60
    preview_bundle[key] = {
        'code': code,
        'title': title,
        'downloadHref': dl_href,
        'generateHref': gen_href,
        'blocks': extract_preview_blocks(src_path, max_blocks=limit),
    }

preview_js = R / 'js/ejemplos-vista.js'
preview_js.write_text(
    '// Extracted read-only visual preview data for official Word templates.\n'
    'window.SIGPSEjemplosVista = ' + json.dumps(preview_bundle, ensure_ascii=False, separators=(',', ':')) + ';\n'
)

print('Generated', len(list(OUT.glob('*.docx'))), 'blank templates,', len(fillable_bundle), 'fillable templates, and', len(preview_bundle), 'previews.')
