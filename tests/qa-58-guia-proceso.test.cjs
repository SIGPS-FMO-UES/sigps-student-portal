const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectRoot = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
const procesosHtml = fs.readFileSync(path.join(projectRoot, 'procesos.html'), 'utf8');
const procesosDataCode = fs.readFileSync(path.join(projectRoot, 'js', 'procesos-data.js'), 'utf8');
const procesosJs = fs.readFileSync(path.join(projectRoot, 'js', 'procesos.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(procesosDataCode, sandbox);

describe('QA-58: Guía del proceso (inscripción, ejecución, memoria)', () => {
  const { stages } = sandbox.window.SIGPSProcessData;

  it('define las tres etapas completas con pasos, documentos y fuente oficial', () => {
    for (const key of ['inscripcion', 'proyecto', 'memoria']) {
      const stage = stages[key];
      assert.ok(stage, `Falta la etapa ${key}`);
      assert.equal(stage.steps.length, 5, `Se esperaban 5 pasos en ${key}`);
      assert.ok(stage.documents.length >= 5, `Faltan documentos de referencia en ${key}`);
      assert.ok(stage.source.length > 0, `Falta fuente documental en ${key}`);
    }
  });

  it('permite navegar a inscripción, proyecto y memoria desde la landing y por hash', () => {
    assert.match(indexHtml, /procesos\.html\?crear=1#inscripcion/);
    assert.match(indexHtml, /procesos\.html#proyecto/);
    assert.match(indexHtml, /procesos\.html#memoria/);
    assert.match(procesosJs, /showStage/);
    assert.match(procesosJs, /hashchange/);
    assert.match(procesosHtml, /href="index\.html"/);

    for (const stageKey of ['inscripcion', 'proyecto', 'memoria']) {
      assert.ok(fs.existsSync(path.join(projectRoot, 'documentos', 'procesos', `${stageKey}.pdf`)), `Falta guía PDF ${stageKey}`);
      assert.ok(fs.existsSync(path.join(projectRoot, 'documentos', 'procesos', `${stageKey}.docx`)), `Falta modelo DOCX ${stageKey}`);
    }
  });
});
