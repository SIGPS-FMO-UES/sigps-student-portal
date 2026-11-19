const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectRoot = path.resolve(__dirname, '..');
const checklistHtml = fs.readFileSync(path.join(projectRoot, 'checklist.html'), 'utf8');
const portalCss = fs.readFileSync(path.join(projectRoot, 'css', 'portal.css'), 'utf8');
const portalJs = fs.readFileSync(path.join(projectRoot, 'js', 'portal.js'), 'utf8');

describe('QA-62: Impresión y descarga del checklist en modo desconectado', () => {
  it('incluye botón de impresión y reglas @media print en portal.css', () => {
    assert.match(checklistHtml, /data-checklist-print/);
    assert.match(portalCss, /@media print/);
    assert.match(portalJs, /window\.print\(\)/);
  });

  it('genera un archivo HTML autocontenido con el estado actual marcado', () => {
    const listeners = {};
    let printed = false;
    let downloadedName = '';
    let generatedHtml = '';
    const cb = {
      checked: true,
      dataset: { checklistId: 'requisitos' },
      addEventListener: () => {},
      closest: () => ({ querySelector: () => ({ textContent: 'Consulté los requisitos indicados para mi etapa.' }) })
    };
    const group = {
      querySelector: () => ({ textContent: 'Antes de iniciar' }),
      querySelectorAll: () => [cb]
    };
    const printListeners = {};
    const dlListeners = {};
    const document = {
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      querySelectorAll: (sel) => (sel.includes('checkbox') ? [cb] : sel === '.checklist-group' ? [group] : []),
      querySelector: (sel) => {
        if (sel === '[data-checklist-print]') return { addEventListener: (e, f) => { (printListeners[e] ||= []).push(f); } };
        if (sel === '[data-checklist-download]') return { addEventListener: (e, f) => { (dlListeners[e] ||= []).push(f); } };
        if (sel === '#checklist-count') return { textContent: '0' };
        return null;
      },
      createElement: () => ({
        click: () => {},
        remove: () => {},
        set download(v) { downloadedName = v; }
      }),
      body: { append: () => {} }
    };
    class FakeBlob {
      constructor(parts) { generatedHtml = parts.join(''); }
    }
    const windowObj = { print: () => { printed = true; }, setTimeout: () => {} };
    vm.runInNewContext(portalJs, {
      document,
      sessionStorage: { getItem: () => 'true', setItem: () => {}, removeItem: () => {} },
      window: windowObj,
      URL: { createObjectURL: () => 'blob:local', revokeObjectURL: () => {} },
      Blob: FakeBlob
    });
    (listeners.DOMContentLoaded || []).forEach((fn) => fn());
    (printListeners.click || []).forEach((fn) => fn());
    (dlListeners.click || []).forEach((fn) => fn());

    assert.equal(printed, true);
    assert.equal(downloadedName, 'checklist-servicio-social.html');
    assert.match(generatedHtml, /Checklist informativo de servicio social/);
    assert.match(generatedHtml, /input type="checkbox" checked/);
    assert.doesNotMatch(generatedHtml, /https?:\/\//i);
  });
});
