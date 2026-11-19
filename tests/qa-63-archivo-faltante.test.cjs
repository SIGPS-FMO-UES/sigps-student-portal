const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectRoot = path.resolve(__dirname, '..');
const modalJs = fs.readFileSync(path.join(projectRoot, 'js', 'ejemplos-modal.js'), 'utf8');

function makeElement(id) {
  const el = {
    id,
    hidden: false,
    open: false,
    href: '',
    textContent: '',
    innerHTML: '',
    className: '',
    listeners: {},
    setAttribute: () => {},
    removeAttribute: () => { el.open = false; },
    addEventListener: (ev, fn) => { (el.listeners[ev] ||= []).push(fn); },
    showModal: () => { el.open = true; },
    close: () => { el.open = false; },
    querySelector: (sel) => {
      const key = sel.replace(/^#/, '');
      return el._children[key] || (el._children[key] = makeElement(key));
    },
    _children: {}
  };
  return el;
}

describe('QA-63: Catálogo F1–F8 con archivo faltante o desactualizado', () => {
  it('informa indisponibilidad y oculta descarga cuando el formato falta o no tiene archivo vigente', () => {
    const dlg = makeElement('ejemplo-modal');
    const byId = { 'ejemplo-modal': dlg };
    const document = {
      getElementById: (id) => byId[id] || null,
      createElement: () => dlg,
      body: { appendChild: () => {} },
      addEventListener: () => {}
    };
    const root = {
      SIGPSEjemplosVista: {
        f9_faltante: { code: 'Formulario N.º 8', title: 'Formulario 3–5 MINED', downloadHref: '', unavailable: true, blocks: [] }
      }
    };
    vm.runInNewContext(modalJs, { document, window: root });
    const api = root.SIGPSEjemplosModal;
    assert.equal(typeof api.openPreview, 'function');

    const openedMissing = api.openPreview('f_inexistente');
    assert.equal(openedMissing, true, 'Debe abrir aviso controlado si falta el formato');
    assert.equal(dlg.querySelector('#ejemplo-modal-download').hidden, true);
    assert.match(dlg.querySelector('#ejemplo-modal-sheet').innerHTML, /no disponible|indisponible/i);

    const openedUnavailable = api.openPreview('f9_faltante');
    assert.equal(openedUnavailable, true);
    assert.equal(dlg.querySelector('#ejemplo-modal-download').hidden, true);
    assert.match(dlg.querySelector('#ejemplo-modal-sheet').innerHTML, /no disponible|indisponible|desactualizado/i);
  });
});
