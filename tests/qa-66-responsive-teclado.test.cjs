const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const pages = ['index.html', 'procesos.html', 'cartas.html', 'checklist.html'];

describe('QA-66: Diseño adaptable a 360 px y navegación por teclado', () => {
  it('todas las páginas definen viewport responsive, enlace para saltar contenido y controles nativos', () => {
    for (const page of pages) {
      const html = fs.readFileSync(path.join(projectRoot, page), 'utf8');
      assert.match(html, /name="viewport"\s+content="width=device-width,\s*initial-scale=1/, `Falta viewport en ${page}`);
      assert.match(html, /class="skip-link"/, `Falta skip-link en ${page}`);
      assert.doesNotMatch(html, /tabindex="[1-9]/, `${page} usa tabindex positivo que altera el orden natural`);
    }
  });

  it('los estilos incluyen reglas para 360 px y foco visible en teclado', () => {
    const portalCss = fs.readFileSync(path.join(projectRoot, 'css', 'portal.css'), 'utf8');
    const headerCss = fs.readFileSync(path.join(projectRoot, 'css', 'header.css'), 'utf8');
    assert.match(portalCss, /max-width:\s*360px/);
    assert.match(portalCss, /:focus-visible/);
    assert.match(headerCss, /:focus-visible|outline/);
  });

  it('el menú móvil de la landing declara atributos ARIA y botón nativo accesible por teclado', () => {
    const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
    assert.match(indexHtml, /<button class="mobile-menu-toggle" type="button" aria-label="Abrir menú" aria-expanded="false" aria-controls="main-navigation">/);
  });
});
