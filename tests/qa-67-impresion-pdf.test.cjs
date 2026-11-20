const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const portalCss = fs.readFileSync(path.join(projectRoot, 'css', 'portal.css'), 'utf8');
const checklistHtml = fs.readFileSync(path.join(projectRoot, 'checklist.html'), 'utf8');
const portalJs = fs.readFileSync(path.join(projectRoot, 'js', 'portal.js'), 'utf8');
const procesosHtml = fs.readFileSync(path.join(projectRoot, 'procesos.html'), 'utf8');

describe('QA-67: Impresión y PDF de formato F1 y checklist', () => {
  it('checklist.html y portal.css configuran impresión limpia sin botones en papel', () => {
    assert.match(checklistHtml, /data-checklist-print/);
    assert.match(portalCss, /@media print[\s\S]*#checklist \.checklist-actions[\s\S]*display:\s*none/);
    assert.match(portalCss, /@media print[\s\S]*break-inside:\s*avoid/);
    assert.match(portalJs, /@media print\{body\{margin:0 auto\}section\{break-inside:avoid\}\}/);
  });

  it('el flujo de F1 ofrece generación Word (.docx) y vista imprimible en procesos.html', () => {
    assert.match(procesosHtml, /id="registration-generate"/);
    assert.match(procesosHtml, /id="print-document"/);
  });
});
