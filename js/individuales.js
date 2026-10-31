/* UI minimalista para llenar y generar formularios y cartas individuales en Word. */
(function (root) {
  let activeId = null;
  let values = {};
  let students = [{ nombre: '', carnet: '' }];
  let downloadURL = '';
  let catalogState = null;
  let catalogLoading = false;
  let catalogError = '';

  const $ = id => document.getElementById(id);
  const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function getRequestedFormat() {
    const params = new URLSearchParams(root.location.search);
    const id = params.get('formato');
    const doc = root.SIGPSIndividualesDocumento;
    return id && doc?.FORMS?.[id] ? id : null;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const doc = root.SIGPSIndividualesDocumento;
    const templates = root.SIGPSIndividualesPlantillas;
    const catalogAPI = root.SIGPSCatalogoAcademico;
    const section = $('formato-builder');
    if (!doc || !templates || !section) return;

    activeId = getRequestedFormat();
    if (!activeId) return;

    const formMeta = doc.FORMS[activeId];
    const usesCatalog = Boolean(root.SIGPSApiConfig?.localCatalog || root.SIGPSApiConfig?.baseURL);
    let storage;
    try { storage = root.localStorage; } catch {}
    const catalogClient = usesCatalog && catalogAPI?.createClient
      ? catalogAPI.createClient({
          baseURL: root.SIGPSApiConfig?.baseURL,
          localCatalog: root.SIGPSApiConfig?.localCatalog,
          storage
        })
      : null;

    async function loadCatalog() {
      if (!catalogClient || catalogLoading) return;
      catalogLoading = true;
      catalogError = '';
      try {
        catalogState = await catalogClient.load();
      } catch (e) {
        catalogError = e.message;
      } finally {
        catalogLoading = false;
        renderFields();
      }
    }

    function showBuilder() {
      if ($('stage-content')) $('stage-content').hidden = true;
      if ($('builder')) $('builder').hidden = true;
      if ($('registration-builder')) $('registration-builder').hidden = true;
      section.hidden = false;

      $('formato-title').textContent = `${formMeta.code} · ${formMeta.title}`;
      if ($('formato-blank-link')) {
        $('formato-blank-link').setAttribute('data-preview', activeId);
      }
      if ($('formato-download')) {
        $('formato-download').hidden = true;
        $('formato-download').download = formMeta.filename;
      }
      if ($('formato-status')) $('formato-status').textContent = '';

      if (formMeta.needsAcademic && usesCatalog && !catalogState) {
        loadCatalog();
      }
      renderFields();
    }

    function saveInputs() {
      const formEl = $('formato-form');
      if (!formEl) return;
      formEl.querySelectorAll('[data-fmt-field]').forEach(el => {
        values[el.dataset.fmtField] = el.value.trim();
      });
      formEl.querySelectorAll('[data-fmt-student]').forEach(el => {
        const idx = Number(el.dataset.fmtStudent);
        const key = el.dataset.fmtKey;
        students[idx] = students[idx] || { nombre: '', carnet: '' };
        students[idx][key] = el.value.trim();
      });
      if (formMeta.needsAcademic && catalogAPI && catalogState) {
        try {
          const snap = catalogAPI.snapshot(catalogState.catalog, values.id_departamento, values.id_carrera, catalogState);
          Object.assign(values, snap, { catalogoAcademico: snap });
        } catch {}
      }
    }

    function renderAcademicBlock() {
      if (!formMeta.needsAcademic) return '';
      if (usesCatalog && catalogAPI) {
        return catalogAPI.renderFields({
          state: catalogState,
          values,
          loading: catalogLoading,
          error: catalogError,
          esc: escape,
          prefix: 'fmt',
          dataAttribute: 'data-fmt-field',
          errorPrefix: 'fmt-error-',
          retryId: 'fmt-catalog-retry'
        });
      }
      return `
        <div class="form-field"><label for="fmt-departamento">Departamento *</label><input id="fmt-departamento" type="text" data-fmt-field="departamento" value="${escape(values.departamento || '')}" required><span class="field-error" id="fmt-error-id_departamento"></span></div>
        <div class="form-field"><label for="fmt-carrera">Carrera *</label><input id="fmt-carrera" type="text" data-fmt-field="carrera" value="${escape(values.carrera || '')}" required><span class="field-error" id="fmt-error-id_carrera"></span></div>
      `;
    }

    function renderStudentsBlock() {
      if (!formMeta.needsAcademic && !formMeta.supportsTeam) return '';
      const rows = students.map((s, idx) => `
        <div class="form-grid" style="margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #f1f5f9">
          <div class="form-field">
            <label for="fmt-st-name-${idx}">Nombre completo ${students.length > 1 ? idx + 1 : ''} *</label>
            <input id="fmt-st-name-${idx}" type="text" data-fmt-student="${idx}" data-fmt-key="nombre" value="${escape(s.nombre || '')}" required>
            <span class="field-error" id="fmt-error-student_${idx}_nombre"></span>
          </div>
          <div class="form-field">
            <label for="fmt-st-carnet-${idx}">Carné *</label>
            <input id="fmt-st-carnet-${idx}" type="text" data-fmt-student="${idx}" data-fmt-key="carnet" value="${escape(s.carnet || '')}" required placeholder="Ej. SG21015">
            <span class="field-error" id="fmt-error-student_${idx}_carnet"></span>
          </div>
          ${formMeta.supportsTeam && students.length > 1 ? `<div class="form-field wide"><button type="button" class="text-button" data-fmt-remove-student="${idx}">Quitar integrante</button></div>` : ''}
        </div>
      `).join('');

      const addBtn = formMeta.supportsTeam && students.length < 5
        ? `<button type="button" id="fmt-add-student" class="text-button">+ Agregar integrante</button>`
        : '';

      return `
        <div class="form-section-card">
          <h3 class="form-section-title">${formMeta.supportsTeam ? '1. Carrera y Estudiante(s)' : '1. Carrera y Estudiante'}</h3>
          <div class="form-grid" style="margin-bottom:12px">${renderAcademicBlock()}</div>
          ${rows}
          ${addBtn}
        </div>
      `;
    }

    function renderDocFieldsBlock() {
      const fields = doc.fieldsFor(activeId);
      const areaOpts = root.SIGPSAreasConocimiento?.options ? root.SIGPSAreasConocimiento.options() : [];
      const controls = fields.map(([key, label, type, required, ph]) => {
        const val = escape(values[key] ?? '');
        const attrs = `id="fmt-${key}" data-fmt-field="${key}" ${required ? 'required' : ''}`;
        let inputHtml = '';
        if (type === 'select' && key === 'area') {
          inputHtml = `<select ${attrs}><option value="">Selecciona un área</option>${areaOpts.map(a => `<option value="${escape(a.nombre)}" ${a.nombre === values[key] ? 'selected' : ''}>${escape((a.codigo ? a.codigo + ' · ' : '') + a.nombre)}</option>`).join('')}</select>`;
        } else if (type === 'textarea') {
          inputHtml = `<textarea ${attrs} rows="3" placeholder="${escape(ph || '')}">${val}</textarea>`;
        } else {
          const extra = type === 'number' ? 'min="0" step="1"' : '';
          inputHtml = `<input ${attrs} type="${type}" value="${val}" ${extra} placeholder="${escape(ph || '')}">`;
        }
        return `
          <div class="form-field ${type === 'textarea' ? 'wide' : ''}">
            <label for="fmt-${key}">${escape(label)} ${required ? '*' : '<span>Opcional</span>'}</label>
            ${inputHtml}
            <span class="field-error" id="fmt-error-${key}"></span>
          </div>
        `;
      }).join('');

      const stepNum = (formMeta.needsAcademic || formMeta.supportsTeam) ? '2.' : '1.';
      return `
        <div class="form-section-card">
          <h3 class="form-section-title">${stepNum} Datos del documento</h3>
          <div class="form-grid">${controls}</div>
        </div>
      `;
    }

    function renderFields() {
      const container = $('formato-fields');
      if (!container) return;
      container.innerHTML = renderStudentsBlock() + renderDocFieldsBlock();
    }

    function showErrors(errs) {
      const box = $('formato-errors');
      section.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
      section.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
      const keys = Object.keys(errs);
      if (!keys.length) {
        if (box) box.hidden = true;
        return false;
      }
      if (box) {
        box.innerHTML = '<strong>Revisa estos campos:</strong><ul>' + keys.map(k => `<li>${escape(errs[k])}</li>`).join('') + '</ul>';
        box.hidden = false;
        box.focus();
      }
      keys.forEach(k => {
        const errEl = $(`fmt-error-${k}`);
        if (errEl) errEl.textContent = errs[k];
      });
      return true;
    }

    $('formato-fields')?.addEventListener('change', e => {
      if (e.target.dataset.fmtField === 'id_departamento') {
        saveInputs();
        values.id_carrera = '';
        renderFields();
        const car = $('fmt-id_carrera');
        if (car) car.focus();
      }
    });

    $('formato-fields')?.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.id === 'fmt-catalog-retry') {
        loadCatalog();
        return;
      }
      if (btn.id === 'fmt-add-student') {
        saveInputs();
        if (students.length < 5) students.push({ nombre: '', carnet: '' });
        renderFields();
        return;
      }
      if (btn.hasAttribute('data-fmt-remove-student')) {
        saveInputs();
        const idx = Number(btn.dataset.fmtRemoveStudent);
        if (students.length > 1) students.splice(idx, 1);
        renderFields();
      }
    });

    $('formato-demo-btn')?.addEventListener('click', () => {
      const d = doc.demo(activeId);
      values = { ...d.values };
      students = d.students.map(s => ({ ...s }));
      if ($('fmt-demo-notice')) {
        $('fmt-demo-notice').hidden = false;
        $('fmt-demo-notice').textContent = 'Datos de ejemplo cargados. Puedes editarlos antes de generar el Word.';
      }
      renderFields();
      showErrors({});
    });

    $('formato-form')?.addEventListener('submit', e => {
      e.preventDefault();
      saveInputs();
      const errs = doc.validate(activeId, values, students);
      if (showErrors(errs)) return;
      try {
        const b64 = templates[activeId];
        if (!b64) throw new Error('Plantilla no encontrada.');
        const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        const outBytes = doc.generate(activeId, bytes, values, students);
        const blob = new Blob([outBytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        if (downloadURL) URL.revokeObjectURL(downloadURL);
        downloadURL = URL.createObjectURL(blob);
        const dl = $('formato-download');
        dl.href = downloadURL;
        dl.download = formMeta.filename;
        dl.hidden = false;
        if ($('formato-status')) {
          $('formato-status').textContent = `Documento ${formMeta.code} listo para descargar.`;
        }
        dl.click();
      } catch (err) {
        showErrors({ form: 'No se pudo generar el documento: ' + err.message });
      }
    });

    showBuilder();
  });

  root.SIGPSIndividuales = { isActive: () => Boolean(getRequestedFormat()) };
})(typeof window === 'undefined' ? globalThis : window);
