"""Development-only template authoring. The published portal uses JS and embedded DOCX files."""
from pathlib import Path
from copy import deepcopy
import base64
import sys
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.table import Table
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ues_header import build_header_table_docx, strip_floating_drawings

R = Path(__file__).resolve().parents[1]
source = R / 'Plantillas/3. DOCUMENTO PARA PRESENTAR LA MEMORIA DE SERVICIO SOCIAL.docx'
d = Document(source)
originals = list(d.element.body)

# Isolate institutional styles so narrative formatting cannot alter original forms.
source_styles = list(d.styles.element.findall(qn('w:style')))
style_ids = {el.get(qn('w:styleId')): 'AnexoOriginal_' + el.get(qn('w:styleId')) for el in source_styles}
for el in source_styles:
    clone = deepcopy(el)
    clone.set(qn('w:styleId'), style_ids[el.get(qn('w:styleId'))])
    clone.attrib.pop(qn('w:default'), None)
    for node in clone.iter():
        if node.tag in [qn('w:basedOn'), qn('w:next'), qn('w:link')]:
            val = node.get(qn('w:val'))
            if val in style_ids:
                node.set(qn('w:val'), style_ids[val])
    name = clone.find(qn('w:name'))
    if name is not None:
        name.set(qn('w:val'), 'Anexo original ' + name.get(qn('w:val')))
    d.styles.element.append(clone)

for el in list(d.element.body):
    if el.tag != qn('w:sectPr'):
        d.element.body.remove(el)

for name in ['Normal', 'Title', 'Heading 1', 'Heading 2']:
    s = d.styles[name]
    s.font.name = 'Cambria'
    s.font.size = Pt(12)
    s.font.color.rgb = RGBColor(0, 0, 0)
    pf = s.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(6)
    pf.line_spacing = 1.5
    pf.first_line_indent = Pt(0)
    pf.keep_with_next = name != 'Normal'
    s.font.bold = name != 'Normal'
    for el in list(s.element.iter()):
        if el.tag == qn('w:rFonts'):
            for a in list(el.attrib):
                if 'theme' in a.lower():
                    del el.attrib[a]
        if el.tag == qn('w:pBdr'):
            el.getparent().remove(el)
    d.styles[name].paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT

s = d.sections[0]
s.top_margin = s.bottom_margin = s.right_margin = Cm(2)
s.left_margin = Cm(3)

# Encabezado institucional limpio con logo UES del usuario (sin anclajes flotantes)
build_header_table_docx(
    d,
    dept_line='{departamentoEncabezado}',
    career_line='{carreraEncabezado}',
    unit_line='UNIDAD DE PROYECCIÓN SOCIAL',
)


def p(text='', size=12, bold=False, center=False, space=6, line=1.15):
    q = d.add_paragraph(text)
    q.paragraph_format.space_after = Pt(space)
    q.paragraph_format.line_spacing = line
    q.paragraph_format.first_line_indent = Pt(0)
    q.alignment = WD_ALIGN_PARAGRAPH.CENTER if center else WD_ALIGN_PARAGRAPH.LEFT
    for r in q.runs:
        r.font.name = 'Cambria'
        r.font.size = Pt(size)
        r.bold = bold
    return q


def head(text, new=True, mark=None):
    q = d.add_heading(text, 1)
    q.paragraph_format.page_break_before = new
    if mark:
        a = OxmlElement('w:bookmarkStart')
        a.set(qn('w:id'), str(mark))
        a.set(qn('w:name'), 'memoria_' + str(mark))
        b = OxmlElement('w:bookmarkEnd')
        b.set(qn('w:id'), str(mark))
        q._p.insert(0, a)
        q._p.append(b)
    return q


def paras(key):
    d.add_paragraph('{#' + key + '}')
    d.add_paragraph('{text}')
    d.add_paragraph('{/' + key + '}')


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


def style_table_borders(tbl, color='BFBFBF', sz='4'):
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


# --- PORTADA ---
p('SECCIÓN: {seccion}', 11, center=True, space=16)
q = p('MEMORIA DE SERVICIO SOCIAL', 14, True, True, 12)
q.style = d.styles['Title']
q.alignment = WD_ALIGN_PARAGRAPH.CENTER
p('{nombreMemoria}', 13, True, True, 16)
for text in [
    'No. de proyecto: {numero}',
    'Ubicación: {institucion} — {direccionInstitucion}',
    'Fecha de inicio: {inicio}',
    'Fecha de finalización: {fin}',
]:
    p(text, 11, space=8)

p('PRESENTADO POR', 12, True, space=4)
t = d.add_table(rows=2, cols=2)
t.autofit = False
t.columns[0].width = Cm(11.5)
t.columns[1].width = Cm(5)
for row, texts in zip(t.rows, [['Nombre completo', 'Carnet'], ['{#autores}{nombre}', '{carnet}{/autores}']]):
    for c, text in zip(row.cells, texts):
        c.text = text
        for q in c.paragraphs:
            q.paragraph_format.space_after = Pt(3)
            q.paragraph_format.line_spacing = 1
            for r in q.runs:
                r.font.size = Pt(11)

p('Carrera de todos los integrantes: {carrera}', 11, space=14)
p('Docente tutor: {tutor}', 11, space=24)
p('____________________________________________\nFirma y sello del docente tutor', 11, center=True, space=14)
p('UNIDAD RESPONSABLE', 11, True, space=2)
p('Unidad de Proyección Social y Subunidades de Proyección Social', 11, space=12)
p('Fecha de entrega\nCiudad Universitaria de Oriente, {entrega}', 11, space=0)

# --- ÍNDICE Y SECCIONES ---
sections = [
    ('Introducción', 'introduccion'),
    ('Desarrollo', 'desarrollo'),
    ('Resultados', 'resultados'),
    ('Conclusiones', 'conclusiones'),
    ('Recomendaciones', 'recomendaciones'),
]
head('Índice')
toc_entries = [
    ('Introducción', 1),
    ('Desarrollo', 2),
    ('Resultados', 3),
    ('Conclusiones', 4),
    ('Recomendaciones', 5),
    ('Anexos', 6),
    ('   · Cuadro resumen de la memoria', 7),
    ('   · Carta N.º 3 · Constancia del docente tutor', 8),
    ('   · Carta N.º 4 · Constancia de finalización (Subunidad)', 9),
    ('   · Carta N.º 5 · Modelo de certificación', 10),
    ('   · Carta N.º 6 · Constancia de la institución', 11),
    ('   · Formulario N.º 2 · Control de asesorías', 12),
    ('   · Formulario N.º 3 · Informe del 50 %', 13),
    ('   · Formulario N.º 4 · Informe del 100 %', 14),
    ('   · Formulario N.º 5 · Ficha de supervisión y evaluación', 15),
    ('   · Formulario N.º 6 · Ficha de desempeño del estudiante', 16),
    ('   · Formulario N.º 7 · Control de asistencia', 17),
    ('   · Formulario N.º 8 · Formulario 3–5 para el MINED', 18),
    ('   · Copia del anteproyecto de servicio social', 19),
    ('   · Documentos de inscripción', 20),
    ('   · Evidencias de la ejecución del proyecto (4×4)', 21),
    ('   · Solicitudes de prórroga y respaldos adicionales', 22),
]
for label, mark_id in toc_entries:
    q = p('', space=4)
    link = OxmlElement('w:hyperlink')
    link.set(qn('w:anchor'), 'memoria_' + str(mark_id))
    r = OxmlElement('w:r')
    tx = OxmlElement('w:t')
    tx.text = label
    r.append(tx)
    link.append(r)
    q._p.append(link)

for i, (label, key) in enumerate(sections, 1):
    head(label, mark=i)
    paras(key)
    if key == 'desarrollo':
        p('Distribución de horas ejecutadas según anteproyecto:', 11, True, space=4)
        dev_tbl = d.add_table(rows=3, cols=3)
        dev_tbl.autofit = False
        style_table_borders(dev_tbl, color='999999', sz='4')
        dev_widths = [Cm(1.6), Cm(12.2), Cm(2.7)]
        dev_rows = [
            ['N.º', 'Actividad ejecutada (según anteproyecto)', 'Horas'],
            ['{#actividadesResumen}{numero}', '{actividad}', '{horas}{/actividadesResumen}'],
            ['', 'Total de horas ejecutadas', '{horas}'],
        ]
        for ri, rvals in enumerate(dev_rows):
            row = dev_tbl.rows[ri]
            for ci, txt in enumerate(rvals):
                cell = row.cells[ci]
                cell.width = dev_widths[ci]
                cell.text = txt
                for q in cell.paragraphs:
                    q.alignment = WD_ALIGN_PARAGRAPH.CENTER if ci in (0, 2) else WD_ALIGN_PARAGRAPH.LEFT
                    q.paragraph_format.space_after = Pt(2)
                    q.paragraph_format.line_spacing = 1.05
                    for run in q.runs:
                        run.font.name = 'Cambria'
                        run.font.size = Pt(10)
                        run.bold = ri in (0, 2)


def add_cuadro_resumen():
    build_header_table_docx(
        d,
        dept_line='{departamentoEncabezado}',
        career_line='{carreraEncabezado}',
        unit_line='UNIDAD DE PROYECCIÓN SOCIAL',
    )
    p('Cuadro resumen · Memoria de servicio social', 11, True, center=True, space=8)

    ficha = d.add_table(rows=8, cols=2)
    ficha.autofit = False
    style_table_borders(ficha, color='999999', sz='4')
    ficha_rows = [
        ('Estudiante(s): {autoresNombres}', 'Carné(s): {carnetsLista}'),
        ('Carrera: {carrera}', 'Código: {codigo} · Estudiantes: {cantidad}'),
        ('Nombre del Proyecto: {nombreMemoria}', 'Área de conocimiento: {area}'),
        ('Institución donde realizó el proyecto: {institucion} — {direccionInstitucion}', 'Responsable: {responsable}'),
        ('Contacto institucional / Tel.: {telefonoInstitucion}', 'Correo(s): {correosLista}'),
        ('Fecha de inicio: {inicio}', 'Fecha de finalización: {fin}'),
        ('Total de horas ejecutadas: {horas} horas', 'Fecha de entrega: {entrega}'),
        ('Docente tutor / asesor: {tutor}', 'Coordinador Subunidad: {coordinador}'),
    ]
    for ri, (left, right) in enumerate(ficha_rows):
        row = ficha.rows[ri]
        row.cells[0].width = Cm(9.5)
        row.cells[1].width = Cm(6.5)
        for ci, txt in enumerate([left, right]):
            cell = row.cells[ci]
            cell.text = txt
            for q in cell.paragraphs:
                q.paragraph_format.space_after = Pt(2)
                q.paragraph_format.line_spacing = 1.05
                for r in q.runs:
                    r.font.name = 'Cambria'
                    r.font.size = Pt(10)

    p('', space=6)

    tbl = deepcopy(originals[151])
    d.element.body.insert(len(d.element.body) - 1, tbl)
    t = Table(tbl, d._body)
    headers = [
        'Población beneficiada (nombre y número)',
        'Lugar donde se desarrolló',
        'Objetivos',
        'Logros',
        'Recursos humanos, materiales y financieros',
        'Procedencia de fondos',
    ]
    keys = [
        '{beneficiarios}',
        '{institucion}\n{direccionInstitucion}',
        '{objetivo}',
        '{resultadosResumen}',
        '{recursosResumen}',
        '{procedenciaFondos}',
    ]
    for ri, (row, texts) in enumerate(zip(t.rows, [headers, keys])):
        for c, text in zip(row.cells, texts):
            c.text = text
            for q in c.paragraphs:
                q.paragraph_format.space_after = Pt(3)
                q.paragraph_format.line_spacing = 1
                q.paragraph_format.keep_with_next = False
                for r in q.runs:
                    r.font.name = 'Cambria'
                    r.font.size = Pt(10)
                    r.bold = ri == 0
        for height in row._tr.findall('.//' + qn('w:trHeight')):
            height.getparent().remove(height)
        for cant in row._tr.findall('.//' + qn('w:cantSplit')):
            cant.getparent().remove(cant)
    t.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))

# --- PARAMETRIZACIÓN DE LOS 10 MODELOS ORIGINALES ---
# Mutamos una copia de `originals` manteniendo intactas todas las tablas, estilos e imágenes.
patched = deepcopy(originals)

# 1) Formulario N.º 3 (50%): 177..197
set_el_text(patched[181], 'DEPARTAMENTO DE {departamento}')
for bidx in [184]:
    set_cell_text(patched[bidx], 0, 1, '{autoresNombres}')
    set_cell_text(patched[bidx], 0, 3, '{carnetsLista}')
    set_cell_text(patched[bidx], 1, 1, '{carrera}')
    set_cell_text(patched[bidx], 1, 3, '{codigo}')
    set_cell_text(patched[bidx], 3, 0, '{nombreMemoria}')
    set_cell_text(patched[bidx], 3, 1, '{inicio}')
    set_cell_text(patched[bidx], 5, 0, '{institucion} — {direccionInstitucion}')
    set_cell_text(patched[bidx], 5, 1, '{telefonoInstitucion}')
    set_cell_text(patched[bidx], 7, 1, '{responsable}')
set_cell_text(patched[189], 0, 1, '{dificultades}')
set_cell_text(patched[189], 2, 1, '{cumplimiento}')
set_cell_text(patched[189], 4, 1, '{observaciones}')
set_cell_text(patched[189], 6, 1, '{entrega}')
set_el_text(
    patched[191],
    '__________________________________________                                            ________________________________________\n'
    '{tutor}                                                                {responsable}',
)
set_el_text(
    patched[195],
    '___________________________________________________________\n{coordinador}',
)

# 2) Formulario N.º 4 (100%): 198..216
set_el_text(patched[201], 'DEPARTAMENTO DE {departamento}')
set_cell_text(patched[204], 0, 1, '{autoresNombres}')
set_cell_text(patched[204], 0, 3, '{carnetsLista}')
set_cell_text(patched[204], 1, 1, '{carrera}')
set_cell_text(patched[204], 1, 3, '{codigo}')
set_cell_text(patched[204], 3, 0, '{nombreMemoria}')
set_cell_text(patched[204], 3, 1, '{inicio}')
set_cell_text(patched[204], 5, 0, '{institucion} — {direccionInstitucion}')
set_cell_text(patched[204], 5, 1, '{telefonoInstitucion}')
set_cell_text(patched[204], 7, 1, '{responsable}')
set_cell_text(patched[209], 0, 1, '{dificultades}')
set_cell_text(patched[209], 2, 1, '{cumplimiento}')
set_cell_text(patched[209], 4, 1, '{observaciones}')
set_cell_text(patched[209], 6, 1, '{entrega}')
set_el_text(
    patched[211],
    '___________________________________                                                   ___________________________________\n'
    '{tutor}                                                                {responsable}',
)
set_el_text(
    patched[214],
    '_____________________________________\n{coordinador}',
)

# 3) Formulario N.º 5 (Supervisión): 216..255
set_el_text(patched[222], 'DEPARTAMENTO DE {departamento}')
set_el_text(patched[227], '{tutor}')
set_el_text(patched[230], '{direccionInstitucion}')
set_el_text(patched[232], '{nombreMemoria}')
set_el_text(patched[234], '{institucion}')
# Tabla de alumnos en Form 5 (237): mantenemos todas las filas y hacemos bucle en fila 1 (eliminando filas vacías sobrantes)
f5_tbl = patched[237]
f5_trs = f5_tbl.findall(qn('w:tr'))
set_cell_text(f5_tbl, 1, 0, '{#autores}{nombre}')
set_cell_text(f5_tbl, 1, 1, '{carnet}')
set_cell_text(f5_tbl, 1, 2, '{/autores}')
for extra_tr in f5_trs[2:]:
    f5_tbl.remove(extra_tr)
set_el_text(patched[241], '{avanceSupervision}')
set_el_text(patched[249], '{observaciones}')
set_el_text(
    patched[253],
    '________________________________                                         __________________________________________________\n'
    '{tutor}                                                                {responsable}',
)

# 4) Carta N.º 3 (Constancia del Docente Tutor): 255..279
set_el_text(patched[259], 'DEPARTAMENTO DE {departamento}')
set_el_text(patched[263], '{lugar}, {entrega}')
set_el_text(patched[265], '{coordinador}')
set_el_text(
    patched[270],
    'Por este medio hago constar que el/la Br. {autoresNombres}, carné N.º {carnetsLista}, inscrito(a) en la carrera: '
    '{carrera}, ha realizado sus {horas} Horas de Servicio Social en la institución {institucion}, en el proyecto: '
    '“{nombreMemoria}”, desde el {inicio} hasta el {fin}, cumpliendo con los requisitos establecidos.',
)
set_el_text(patched[277], '____________________________________\n{tutor}')

# 5) Carta N.º 4 (Constancia de Finalización - Subunidad): 288..312
set_el_text(patched[292], 'DEPARTAMENTO DE {departamento}')
set_el_text(
    patched[303],
    'Que el/la Bachiller: {autoresNombres}, con carné N.º {carnetsLista}, estudiante de la Carrera de {carrera}, '
    'ha cumplido satisfactoriamente sus {horasTexto} ({horas}) HORAS de Servicio Social, legalmente establecido en manual '
    'e instructivo respectivo, por lo que es procedente extender la respectiva Certificación de Finalización del Servicio Social, '
    'realizado en el proyecto “{nombreMemoria}”, habiendo iniciado el día {inicio}, y finalizado el {fin}.',
)
set_el_text(patched[307], 'Ciudad Universitaria, {entrega}.')
set_el_text(patched[310], 'Firma: _______________________________\n{coordinador}')

# 6) Carta N.º 5 (Modelo de Certificación): 316..337
set_el_text(
    patched[329],
    'Que el/la Bachiller: {autoresNombres}, con carné N.º {carnetsLista}, estudiante de la Carrera de {carrera}, '
    'ha cumplido satisfactoriamente {horasTexto} ({horas}) HORAS de Servicio Social, legalmente establecido en el artículo 34 '
    'del Reglamento General de Proyección Social de la Universidad de El Salvador, como requisito previo para optar a su '
    'respectivo grado académico, desarrollando el Proyecto: “{nombreMemoria}”, habiendo iniciado el día {inicio}, '
    'y finalizado el {fin}.',
)
set_el_text(
    patched[331],
    'Y para los consiguientes trámites de graduación, se extiende la presente en Ciudad Universitaria, {entrega}.',
)

# 7) Carta N.º 6 (Constancia de la Institución): 341..368
set_el_text(patched[344], '{lugar}, {entrega}.')
set_el_text(patched[347], '{departamento}{seccionLinea}')
set_el_text(
    patched[353],
    'El suscrito: {responsable} de {institucion} HACE CONSTAR que el/la Br. {autoresNombres} (carné {carnetsLista}), '
    'ha realizado satisfactoriamente su Servicio Social en el proyecto: “{nombreMemoria}”, habiendo iniciado en la fecha '
    'comprendida del {inicio} hasta el {fin} por un total de {horasTexto} ({horas}) horas.',
)
set_el_text(patched[355], 'Se extiende la presente en {lugar}, {entrega}.')
set_el_text(patched[361], '_________________________________________\n{responsable}')

# 8) Formulario N.º 6 (Ficha de Desempeño): 368..384
set_el_text(patched[370], 'Nombre del alumno: {autoresNombres}\t\tCarné: {carnetsLista}')
set_el_text(patched[371], 'Nombre de proyecto: {nombreMemoria}')
set_el_text(
    patched[378],
    '_________________________________________                                      ___________________________________\n'
    '{responsable}                                                                  {tutor}',
)
set_el_text(patched[383], 'Lugar y fecha: {lugar}, {entrega}')

# 9) Formulario N.º 7 (Control de Asistencia): se mantiene completamente en blanco para llenado diario a mano.

# 10) Formulario N.º 8 (MINED): 401..420
set_el_text(patched[402], 'AÑO DE CALIFICACIÓN: {anioCalificacion}')
set_cell_text(patched[406], 0, 1, '{area}')
set_cell_text(patched[406], 2, 0, '{nombreMemoria}')
set_cell_text(patched[406], 5, 0, '{region}')
set_cell_text(patched[406], 5, 1, '{departamentoLocalidad}')
set_cell_text(patched[406], 5, 2, '{municipio}')
set_cell_text(patched[408], 1, 0, '{objetivo}')
set_cell_text(patched[410], 1, 0, '{resultadosResumen}')
set_cell_text(patched[412], 2, 0, '{inicio}')
set_cell_text(patched[412], 2, 1, '{fin}')
set_cell_text(patched[414], 0, 1, '{beneficiarios}')
set_cell_text(patched[416], 3, 0, '{docentesM}')
set_cell_text(patched[416], 3, 1, '{docentesF}')
set_cell_text(patched[416], 3, 2, '{adminM}')
set_cell_text(patched[416], 3, 3, '{adminF}')
set_cell_text(patched[416], 3, 4, '{otrosM}')
set_cell_text(patched[416], 3, 5, '{otrosF}')
set_cell_text(patched[418], 3, 0, '{gobNac}')
set_cell_text(patched[418], 3, 1, '{gobInt}')
set_cell_text(patched[418], 3, 2, '{empNac}')
set_cell_text(patched[418], 3, 3, '{empInt}')
set_cell_text(patched[418], 3, 4, '{propInst}')
set_cell_text(patched[418], 3, 5, '{propEst}')

# Each instruction page is followed by the corresponding original pre-filled form.
form_ranges = [
    (177, 197),
    (198, 216),
    (216, 255),
    (255, 279),
    (288, 312),
    (316, 337),
    (341, 368),
    (368, 384),
    (386, 397),
    (401, 420),
]
expected = [
    'Formulario N.º 3',
    'Formulario N.º 4',
    'Formulario N.º 5',
    'Carta N.º 3',
    'Carta N.º 4',
    'Carta N.º 5',
    'Carta N° 6',
    'Formulario N.º 6',
    'Formulario Nº 7',
    'Formulario Nº 8',
]


HEADER_REPLACEMENTS = {
    'Formulario N.º 3': ({179, 180, 181, 182}, 179, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL'),
    'Formulario N.º 4': ({199, 200, 201, 202}, 199, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL'),
    'Formulario N.º 5': ({218, 219, 220, 221, 222, 223}, 220, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL'),
    'Carta N.º 3': ({256, 257, 258, 259, 260}, 256, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL'),
    'Carta N.º 4': ({289, 290, 291, 292, 293}, 289, 'SUB-UNIDAD DE PROYECCIÓN SOCIAL'),
    'Carta N.º 5': ({317, 318, 319, 320}, 317, 'UNIDAD DE PROYECCIÓN SOCIAL'),
}


def append_original(start, end, label, mark=None):
    assert ''.join(x.text or '' for x in originals[start].iter(qn('w:t'))).startswith(label), 'Source layout changed: ' + label
    hdr_cfg = HEADER_REPLACEMENTS.get(label)
    for offset, original in enumerate(patched[start:end]):
        abs_idx = start + offset
        if hdr_cfg:
            skip_set, insert_at, unit_line = hdr_cfg
            if abs_idx == insert_at:
                build_header_table_docx(
                    d,
                    dept_line='{departamentoEncabezado}',
                    career_line='{carreraEncabezado}',
                    unit_line=unit_line,
                )
            if abs_idx in skip_set:
                continue
        el = deepcopy(original)
        strip_floating_drawings(el)
        for node in list(el.iter()):
            if node.tag in [qn('w:bookmarkStart'), qn('w:bookmarkEnd'), qn('w:lastRenderedPageBreak')]:
                node.getparent().remove(node)
            elif node.tag in [qn('w:pStyle'), qn('w:rStyle'), qn('w:tblStyle')]:
                val = node.get(qn('w:val'))
                if val in style_ids:
                    node.set(qn('w:val'), style_ids[val])
        for paragraph in el.iter(qn('w:p')):
            pr = paragraph.find(qn('w:pPr'))
            if pr is None:
                pr = OxmlElement('w:pPr')
                paragraph.insert(0, pr)
            if pr.find(qn('w:pStyle')) is None:
                st = OxmlElement('w:pStyle')
                st.set(qn('w:val'), style_ids['Normal'])
                pr.insert(0, st)
        if offset == 0:
            pr = el.find(qn('w:pPr'))
            br = OxmlElement('w:pageBreakBefore')
            pr.append(br)
            if mark is not None:
                a = OxmlElement('w:bookmarkStart')
                a.set(qn('w:id'), str(mark))
                a.set(qn('w:name'), 'memoria_' + str(mark))
                b = OxmlElement('w:bookmarkEnd')
                b.set(qn('w:id'), str(mark))
                el.insert(0, a)
                el.append(b)
        d.element.body.insert(len(d.element.body) - 1, el)


def build_formulario_2():
    head('Formulario N.º 2. Control de Asesorías a Estudiantes en Servicio Social', mark=12)
    build_header_table_docx(
        d,
        dept_line='{departamentoEncabezado}',
        career_line='{carreraEncabezado}',
        unit_line='SUB-UNIDAD DE PROYECCIÓN SOCIAL',
    )

    f2_head = d.add_table(rows=5, cols=2)
    f2_head.autofit = False
    style_table_borders(f2_head, color='888888', sz='4')
    for ri, (c0, c1) in enumerate([
        ('Nombre Completo: {autoresNombres}', 'Carné N.º: {carnetsLista}'),
        ('Carrera: {carrera}', 'Código: {codigo}'),
        ('Plan de Trabajo: {nombreMemoria}', 'Fecha de Inicio: {inicio}'),
        ('Institución: {institucion} — {direccionInstitucion}', 'Teléfonos: {telefonoInstitucion}'),
        ('Responsable Institución: {responsable}', 'Docente Tutor: {tutor}'),
    ]):
        r = f2_head.rows[ri]
        r.cells[0].width = Cm(10.5)
        r.cells[1].width = Cm(5.5)
        for ci, txt in enumerate([c0, c1]):
            r.cells[ci].text = txt
            for q in r.cells[ci].paragraphs:
                q.paragraph_format.space_after = Pt(2)
                q.paragraph_format.line_spacing = 1.05
                for run in q.runs:
                    run.font.name = 'Cambria'
                    run.font.size = Pt(9.5)

    p('', space=6)

    f2_log = d.add_table(rows=9, cols=4)
    f2_log.autofit = False
    style_table_borders(f2_log, color='888888', sz='4')
    f2_widths = [Cm(2.6), Cm(3.2), Cm(6.7), Cm(3.5)]
    f2_headers = ['FECHA', 'HORARIO', 'ACTIVIDADES REALIZADAS (Asesorías)', 'FIRMA DEL TUTOR']
    for ci, (h_txt, w) in enumerate(zip(f2_headers, f2_widths)):
        c = f2_log.rows[0].cells[ci]
        c.width = w
        c.text = h_txt
        for q in c.paragraphs:
            q.alignment = WD_ALIGN_PARAGRAPH.CENTER
            q.paragraph_format.space_after = Pt(2)
            for run in q.runs:
                run.font.name = 'Cambria'
                run.font.size = Pt(9.5)
                run.bold = True
    for ri in range(1, 9):
        row = f2_log.rows[ri]
        trPr = row._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:trHeight {nsdecls("w")} w:val="460" w:hRule="atLeast"/>'))
        for ci, w in enumerate(f2_widths):
            row.cells[ci].width = w
            row.cells[ci].text = ''

    p('\n____________________________________\n{tutor}\nDOCENTE TUTOR', 10, center=True, space=4)


# --- ANEXOS (en el orden real oficial: Cuadro Resumen -> Cartas 3-6 -> Form 2 -> Form 3-8 -> Anteproyecto -> Inscripción -> Evidencias 4x4) ---
head('Anexos', mark=6)
q = d.add_heading('Cuadro Resumen de la Memoria', 2)
q.paragraph_format.page_break_before = False
a = OxmlElement('w:bookmarkStart')
a.set(qn('w:id'), '7')
a.set(qn('w:name'), 'memoria_7')
b = OxmlElement('w:bookmarkEnd')
b.set(qn('w:id'), '7')
q._p.insert(0, a)
q._p.append(b)
add_cuadro_resumen()

# Cartas 3, 4, 5, 6
for r_range, r_label, mark_id in [
    ((255, 279), 'Carta N.º 3', 8),
    ((288, 312), 'Carta N.º 4', 9),
    ((316, 337), 'Carta N.º 5', 10),
    ((341, 368), 'Carta N° 6', 11),
]:
    append_original(*r_range, r_label, mark=mark_id)

# Formulario N.º 2 · Control de Asesorías
build_formulario_2()

# Formularios 3, 4, 5, 6, 7 (en blanco), 8
for r_range, r_label, mark_id in [
    ((177, 197), 'Formulario N.º 3', 13),
    ((198, 216), 'Formulario N.º 4', 14),
    ((216, 255), 'Formulario N.º 5', 15),
    ((368, 384), 'Formulario N.º 6', 16),
    ((386, 397), 'Formulario Nº 7', 17),
    ((401, 420), 'Formulario Nº 8', 18),
]:
    append_original(*r_range, r_label, mark=mark_id)

# Copia del Anteproyecto
head('Copia del Anteproyecto de Servicio Social', mark=19)
p('Adjunta aquí el perfil o anteproyecto aprobado con sus firmas, sellos y cronogramas correspondientes.', 11, space=8)

# Documentos de Inscripción (desglose oficial completo)
head('Documentos de Inscripción', mark=20)
p('Incorpora en esta sección los documentos aprobados al inscribir el proyecto en el siguiente orden:', 11, space=6)
for doc_name in [
    '1. Carta N.º 1 · Carta de Asignación de Tutor',
    '2. Carta de Solicitud de la Institución',
    '3. Formulario N.º 1 · Hoja de Inscripción de Servicio Social',
    '4. Carta N.º 2 · Constancia de Aprobación del Plan de Trabajo',
    '5. Constancia del 60 % de Materias Aprobadas',
]:
    p(doc_name, 11, space=4)

# Cuadrícula 4x4 para Evidencias Fotográficas
head('Evidencias de la Ejecución del Proyecto (Cuadrícula 4×4)', mark=21)
p('Inserta una fotografía en cada recuadro (elimina las filas sobrantes si agregas menos de 16 fotos por página).', 10, space=6)

grid = d.add_table(rows=4, cols=4)
grid.alignment = WD_TABLE_ALIGNMENT.CENTER
grid.autofit = False
style_table_borders(grid, color='CCCCCC', sz='4')
for r in range(4):
    row = grid.rows[r]
    trPr = row._tr.get_or_add_trPr()
    trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
    trPr.append(parse_xml(f'<w:trHeight {nsdecls("w")} w:val="2800" w:hRule="atLeast"/>'))
    for c in range(4):
        cell = row.cells[c]
        cell.width = Cm(4.0)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        cp = cell.paragraphs[0]
        cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cp.paragraph_format.space_before = Pt(0)
        cp.paragraph_format.space_after = Pt(0)
        run = cp.add_run(f'Foto {r * 4 + c + 1}')
        run.font.name = 'Cambria'
        run.font.size = Pt(9)
        run.font.color.rgb = RGBColor(150, 150, 150)

head('Solicitudes de prórroga y respaldos adicionales', mark=22)
paras('anexos')
p('Si no solicitaste prórroga ni cuentas con respaldos adicionales, retira esta última hoja antes de entregar.', 10, space=4)

# Copied drawings must have unique Word drawing identifiers.
for n, node in enumerate(d.element.body.iter(qn('wp:docPr')), 1):
    node.set('id', str(n))

# No automatic external updates. Page numbers are internal Word fields.
for el in list(d.settings.element.findall(qn('w:updateFields'))):
    d.settings.element.remove(el)
u = OxmlElement('w:updateFields')
u.set(qn('w:val'), 'false')
d.settings.element.append(u)

q = d.sections[0].footer.paragraphs[0]
q.alignment = WD_ALIGN_PARAGRAPH.RIGHT
f = OxmlElement('w:fldSimple')
f.set(qn('w:instr'), 'PAGE')
q._p.append(f)

d.core_properties.author = ''
d.core_properties.last_modified_by = ''
d.core_properties.title = 'Memoria de servicio social'
d.core_properties.comments = ''

out = R / 'documentos/plantillas/memoria.docx'
d.save(out)
(R / 'js/memoria-plantilla.js').write_text(
    '// Institutional memory template embedded for static/offline generation.\n'
    'window.SIGPSMemoriaPlantilla="' + base64.b64encode(out.read_bytes()).decode() + '";\n'
)
print('Generated memoria.docx and memoria-plantilla.js successfully!')
