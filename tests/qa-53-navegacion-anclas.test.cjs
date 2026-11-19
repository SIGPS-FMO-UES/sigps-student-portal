const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
const checklistHtml = fs.readFileSync(path.join(projectRoot, 'checklist.html'), 'utf8');

function extractIds(html) {
  return new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
}

describe('QA-53: Navegación por anclas', () => {
  it('todas las anclas internas de index.html apuntan a secciones existentes', () => {
    const ids = extractIds(indexHtml);
    const localAnchors = [...indexHtml.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    assert.ok(localAnchors.length > 0, 'Debe existir al menos un enlace con ancla');

    for (const targetId of localAnchors) {
      assert.ok(ids.has(targetId), `El ancla #${targetId} no tiene destino en index.html`);
    }
  });

  it('el menú principal y los accesos de landing cubren Formatos, Información, Guía y retorno a Inicio', () => {
    const ids = extractIds(indexHtml);
    for (const requiredId of ['inicio', 'informacion', 'guia', 'formatos', 'responsabilidades', 'cartas', 'ayuda']) {
      assert.ok(ids.has(requiredId), `Falta la sección #${requiredId} en index.html`);
    }

    assert.match(indexHtml, /<a href="#inicio" class="header-brand"/);
    assert.match(indexHtml, /<a href="#formatos" class="nav-link">Formatos<\/a>/);
    assert.match(indexHtml, /<a class="hero-link" href="#guia">/);
  });

  it('checklist.html es accesible desde la landing y ofrece enlaces de regreso', () => {
    assert.match(indexHtml, /href="checklist\.html"/);
    assert.match(checklistHtml, /<section[^>]*id="checklist"/);
    assert.match(checklistHtml, /href="index\.html#inicio"/);
    assert.match(checklistHtml, /href="index\.html#ayuda"/);
  });
});
