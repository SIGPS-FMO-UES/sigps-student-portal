const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectRoot = path.resolve(__dirname, '..');
const checklistHtml = fs.readFileSync(path.join(projectRoot, 'checklist.html'), 'utf8');
const portalJs = fs.readFileSync(path.join(projectRoot, 'js', 'portal.js'), 'utf8');

function mountChecklist(store) {
  const listeners = {};
  const checkboxes = [...checklistHtml.matchAll(/data-checklist-id="([^"]+)"/g)].map((m) => {
    const cbListeners = {};
    return {
      checked: false,
      dataset: { checklistId: m[1] },
      addEventListener: (ev, fn) => { (cbListeners[ev] ||= []).push(fn); },
      trigger: (ev) => (cbListeners[ev] || []).forEach((fn) => fn())
    };
  });
  const countEl = { textContent: '0' };
  const document = {
    addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
    querySelectorAll: (sel) => (sel.includes('checkbox') ? checkboxes : []),
    querySelector: (sel) => (sel === '#checklist-count' ? countEl : null)
  };
  const sessionStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  vm.runInNewContext(portalJs, { document, sessionStorage, window: {}, URL, Blob });
  (listeners.DOMContentLoaded || []).forEach((fn) => fn());
  return { checkboxes, countEl };
}

describe('QA-61: Conservación de checklist en sesión', () => {
  it('conserva marcas en sessionStorage dentro de la misma sesión y no persiste en una nueva sesión', () => {
    const sameSessionStore = new Map();
    const firstLoad = mountChecklist(sameSessionStore);
    firstLoad.checkboxes[0].checked = true;
    firstLoad.checkboxes[0].trigger('change');
    firstLoad.checkboxes[4].checked = true;
    firstLoad.checkboxes[4].trigger('change');

    const afterNavigate = mountChecklist(sameSessionStore);
    assert.equal(afterNavigate.countEl.textContent, '2');
    assert.equal(afterNavigate.checkboxes[0].checked, true);
    assert.equal(afterNavigate.checkboxes[4].checked, true);

    const newSession = mountChecklist(new Map());
    assert.equal(newSession.countEl.textContent, '0');
    assert.ok(newSession.checkboxes.every((c) => c.checked === false));
  });
});
