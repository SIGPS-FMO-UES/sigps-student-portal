const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectRoot = path.resolve(__dirname, '..');
const htmlPages = ['index.html', 'procesos.html', 'cartas.html', 'checklist.html'];

function extractRefs(html, attrRegex) {
  return [...html.matchAll(attrRegex)].map((m) => m[1].split('?')[0]);
}

describe('QA-56: Formato autocontenido sin Internet', () => {
  it('las páginas HTML no dependen de CDNs ni recursos externos por HTTP/HTTPS', () => {
    for (const page of htmlPages) {
      const html = fs.readFileSync(path.join(projectRoot, page), 'utf8');
      const scripts = extractRefs(html, /<script[^>]+src="([^"]+)"/g);
      const styles = extractRefs(html, /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g);

      for (const ref of [...scripts, ...styles]) {
        assert.doesNotMatch(ref, /^https?:\/\//i, `${page} contiene referencia externa: ${ref}`);
        const fullPath = path.join(projectRoot, ref);
        assert.ok(fs.existsSync(fullPath), `${page} referencia recurso inexistente: ${ref}`);
      }
    }
  });

  it('el catálogo y la configuración operan en modo estático sin servidor remoto', () => {
    const catalogoCode = fs.readFileSync(path.join(projectRoot, 'js', 'catalogo-local.js'), 'utf8');
    const apiConfigCode = fs.readFileSync(path.join(projectRoot, 'js', 'api-config.js'), 'utf8');
    const sandbox = { window: {} };
    vm.runInNewContext(catalogoCode, sandbox);
    vm.runInNewContext(apiConfigCode, sandbox);

    const cfg = sandbox.window.SIGPSApiConfig;
    assert.equal(cfg.templateMode, 'static');
    assert.equal(cfg.baseURL, '');
    assert.ok(cfg.localCatalog, 'Falta localCatalog embebido para modo sin conexión');
  });

  it('procesos.html incluye campos editables y reglas de impresión en CSS', () => {
    const procesosHtml = fs.readFileSync(path.join(projectRoot, 'procesos.html'), 'utf8');
    const portalCss = fs.readFileSync(path.join(projectRoot, 'css', 'portal.css'), 'utf8');
    assert.match(procesosHtml, /<form\b/i);
    assert.match(procesosHtml, /js\/vendor\/pizzip\.js/);
    assert.match(procesosHtml, /js\/vendor\/docxtemplater\.js/);
    assert.match(portalCss, /@media\s+print/);
  });
});
