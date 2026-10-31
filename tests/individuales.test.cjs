const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const { FORMS, validate, generate, demo } = require('../js/individuales-documento.js');

const root = path.join(__dirname, '..');

function loadBundle() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/individuales-plantillas.js'), 'utf8'), context);
  return context.window.SIGPSIndividualesPlantillas;
}

const xmlText = xml => xml.replace(/<[^>]+>/g, '');

test('todos los formularios y cartas llenables generan Word válido sin etiquetas pendientes', () => {
  const bundle = loadBundle();
  const ids = ['carta1', 'carta2', 'f2', 'f3', 'f4', 'f5', 'f8', 'carta3', 'carta4', 'carta5', 'carta6'];
  assert.deepEqual(Object.keys(FORMS), ids);
  assert.deepEqual(Object.keys(bundle), ids);

  for (const id of ids) {
    const sample = demo(id);
    const tplBytes = Uint8Array.from(Buffer.from(bundle[id], 'base64'));
    const out = generate(id, tplBytes, sample.values, sample.students, { PizZip, Docxtemplater });
    const zip = new PizZip(out);
    const xml = zip.file('word/document.xml').asText();
    const text = xmlText(xml);

    assert.ok(!text.includes('{') && !text.includes('}'), `${id}: quedaron llaves sin reemplazar en el texto`);
    assert.match(text, new RegExp(sample.values.nombreProyecto.slice(0, 25).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('los formularios de llenado manual (F6, F7, Evidencias) permanecen únicamente en blanco', () => {
  const bundle = loadBundle();
  for (const excluded of ['f6', 'f7', 'evidencias']) {
    assert.equal(FORMS[excluded], undefined, `${excluded} no debe estar en formularios llenables`);
    assert.equal(bundle[excluded], undefined, `${excluded} no debe estar en el paquete de plantillas`);
  }

  const f7Bytes = fs.readFileSync(path.join(root, 'documentos/individuales/formulario_7_asistencia.docx'));
  const f7Xml = new PizZip(f7Bytes).file('word/document.xml').asText();
  const f7Text = xmlText(f7Xml);
  assert.match(f7Text, /Control de Asistencia/);
  assert.ok(!f7Text.includes('{'), 'Formulario 7 debe permanecer completamente en blanco sin etiquetas');
  const rows = f7Xml.match(/<w:tr[\s>]/g) || [];
  assert.equal(rows.length, 20, 'Formulario 7 conserva sus 20 filas intactas con las filas de asistencia en blanco');
});

test('Formulario 2 conserva su tabla de asesorías vacía para firmas y escapa XML en los datos', () => {
  const bundle = loadBundle();
  const sample = demo('f2');
  sample.values.nombreProyecto = 'Sistema <Web> & Control "2026"';
  const tplBytes = Uint8Array.from(Buffer.from(bundle.f2, 'base64'));
  const out = generate('f2', tplBytes, sample.values, sample.students, { PizZip, Docxtemplater });
  const text = xmlText(new PizZip(out).file('word/document.xml').asText());

  assert.match(text, /Sistema &lt;Web&gt; &amp; Control &quot;2026&quot;/);
  assert.match(text, /FECHA/);
  assert.match(text, /FIRMA DEL TUTOR/);
});

test('validación individual rechaza campos faltantes, carnets duplicados y fechas invertidas', () => {
  const badF3 = validate('f3', { departamento: 'Ing', carrera: 'Sistemas' }, [{ nombre: 'Ana', carnet: 'AB20001' }]);
  assert.ok(badF3.nombreProyecto);

  const dupTeam = validate('carta1', demo('carta1').values, [
    { nombre: 'Uno', carnet: 'SG21015' },
    { nombre: 'Dos', carnet: 'sg21015' }
  ]);
  assert.ok(dupTeam.student_1_carnet);

  const badDates = validate('carta2', { ...demo('carta2').values, inicio: '2026-08-01', fin: '2026-07-01' }, demo('carta2').students);
  assert.ok(badDates.fin);
});

test('los botones Ver ejemplo muestran vista previa en línea sin forzar descarga directa', () => {
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/ejemplos-vista.js'), 'utf8'), ctx);
  const vistas = ctx.window.SIGPSEjemplosVista;

  const matches = [...indexHtml.matchAll(/data-preview="([^"]+)"/g)].map(m => m[1]);
  assert.equal(matches.length, 18);
  for (const key of matches) {
    assert.ok(vistas[key], `Falta vista previa para ${key}`);
    assert.ok(vistas[key].blocks.length > 0, `${key} debe tener contenido para mostrar`);
  }
  assert.ok(!/download[^>]*>Ver ejemplo</.test(indexHtml), 'Ver ejemplo no debe tener atributo download');
  assert.equal(vistas.f7.generateHref, '', 'Formulario 7 solo se muestra, no se llena en línea');
});

test('encabezados institucionales sin logos flotantes, sin duplicar Departamento y dinámicos por carrera', () => {
  const bundle = loadBundle();
  for (const id of ['carta1', 'carta2', 'f2', 'f3', 'f4', 'f5', 'carta3', 'carta4', 'carta5']) {
    const sample = demo(id);
    sample.values.departamento = 'Departamento de Ciencias Naturales y Matemática';
    sample.values.carrera = 'Licenciatura en Física';
    const tplBytes = Uint8Array.from(Buffer.from(bundle[id], 'base64'));
    const out = generate(id, tplBytes, sample.values, sample.students, { PizZip, Docxtemplater });
    const xml = new PizZip(out).file('word/document.xml').asText();
    const text = xmlText(xml);

    assert.ok(!xml.includes('<wp:anchor'), `${id}: no debe tener logotipos flotantes que tapen el texto`);
    assert.ok(!text.includes('DEPARTAMENTO DE Departamento de'), `${id}: no debe duplicar DEPARTAMENTO DE`);
    assert.match(text, /DEPARTAMENTO DE CIENCIAS NATURALES Y MATEMÁTICA/);
    assert.match(text, /CARRERA: LICENCIATURA EN FÍSICA/);
  }
});
