const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
const procesosHtml = fs.readFileSync(path.join(projectRoot, 'procesos.html'), 'utf8');
const checklistHtml = fs.readFileSync(path.join(projectRoot, 'checklist.html'), 'utf8');

describe('QA-68: Documentación visual de interfaces estudiantiles V2', () => {
  it('existen las cinco vistas requeridas para captura en V2 (landing, formatos, guía, FAQ y checklist)', () => {
    assert.match(indexHtml, /id="inicio"/);
    assert.match(indexHtml, /id="formatos"/);
    assert.match(indexHtml, /Versión de referencia: 2026-03/);
    assert.match(indexHtml, /id="ayuda"/);
    assert.match(procesosHtml, /id="stage-content"/);
    assert.match(checklistHtml, /id="checklist"/);
  });
});
