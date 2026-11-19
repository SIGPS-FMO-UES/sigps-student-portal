const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectRoot = path.resolve(__dirname, '..');
const checklistHtml = fs.readFileSync(path.join(projectRoot, 'checklist.html'), 'utf8');
const portalJs = fs.readFileSync(path.join(projectRoot, 'js', 'portal.js'), 'utf8');

function runChecklistDom(initialStorage = {}) {
  const store = new Map(Object.entries(initialStorage));
  const listeners = {};
  const checkboxes = [...checklistHtml.matchAll(/data-checklist-id="([^"]+)"/g)].map((m) => {
    const cbListeners = {};
    const item = {
      checked: false,
      dataset: { checklistId: m[1] },
      addEventListener: (ev, fn) => { (cbListeners[ev] ||= []).push(fn); },
      trigger: (ev) => (cbListeners[ev] || []).forEach((fn) => fn()),
      closest: () => ({ querySelector: () => ({ textContent: m[1] }) })
    };
    return item;
  });
  const countEl = { textContent: '0' };
  const clearBtnListeners = {};
  const clearBtn = {
    addEventListener: (ev, fn) => { (clearBtnListeners[ev] ||= []).push(fn); },
    click: () => (clearBtnListeners.click || []).forEach((fn) => fn())
  };
  const document = {
    addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
    querySelectorAll: (sel) => (sel.includes('checkbox') ? checkboxes : []),
    querySelector: (sel) => {
      if (sel === '#checklist-count') return countEl;
      if (sel === '.checklist-reset') return clearBtn;
      return null;
    }
  };
  const sessionStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  vm.runInNewContext(portalJs, { document, sessionStorage, window: {}, URL, Blob });
  (listeners.DOMContentLoaded || []).forEach((fn) => fn());
  return { checkboxes, countEl, clearBtn, store };
}

describe('QA-60: Checklist (marcar, desmarcar y limpiar)', () => {
  it('actualiza el contador al marcar y desmarcar elementos y limpia todas las marcas', () => {
    const { checkboxes, countEl, clearBtn } = runChecklistDom();
    assert.equal(checkboxes.length, 7);
    assert.equal(countEl.textContent, '0');

    checkboxes[0].checked = true;
    checkboxes[0].trigger('change');
    checkboxes[2].checked = true;
    checkboxes[2].trigger('change');
    assert.equal(countEl.textContent, '2');

    checkboxes[0].checked = false;
    checkboxes[0].trigger('change');
    assert.equal(countEl.textContent, '1');

    clearBtn.click();
    assert.equal(countEl.textContent, '0');
    assert.ok(checkboxes.every((c) => c.checked === false));
  });
});
