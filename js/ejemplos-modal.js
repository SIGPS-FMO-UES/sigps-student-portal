/* Modal visual de ejemplo en línea (muestra el documento sin forzar descarga). */
(function (root) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function ensureModal() {
    let dlg = document.getElementById('ejemplo-modal');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'ejemplo-modal';
    dlg.className = 'ejemplo-modal';
    dlg.setAttribute('aria-labelledby', 'ejemplo-modal-title');
    dlg.innerHTML = `
      <div class="ejemplo-modal-shell">
        <header class="ejemplo-modal-head">
          <div>
            <span class="format-code" id="ejemplo-modal-code"></span>
            <h3 id="ejemplo-modal-title"></h3>
          </div>
          <div class="ejemplo-modal-actions">
            <a id="ejemplo-modal-generate" class="format-btn primary" hidden>Generar</a>
            <a id="ejemplo-modal-download" class="format-btn" download>Descargar Word</a>
            <button type="button" id="ejemplo-modal-close" class="ejemplo-close-btn" aria-label="Cerrar vista previa">Cerrar ✕</button>
          </div>
        </header>
        <div class="ejemplo-modal-body">
          <article class="ejemplo-sheet" id="ejemplo-modal-sheet"></article>
        </div>
      </div>
    `;
    document.body.appendChild(dlg);

    const closeModal = () => {
      if (typeof dlg.close === 'function' && dlg.open) dlg.close();
      else dlg.removeAttribute('open');
    };
    dlg.querySelector('#ejemplo-modal-close').addEventListener('click', closeModal);
    dlg.addEventListener('click', e => {
      if (e.target === dlg) closeModal();
    });
    return dlg;
  }

  function renderBlocks(blocks) {
    return (blocks || []).map(b => {
      if (b.t === 'p') {
        const alignClass = b.align === 'center' ? ' is-center' : b.align === 'right' ? ' is-right' : '';
        const boldClass = b.bold ? ' is-bold' : '';
        return `<p class="ejemplo-p${alignClass}${boldClass}">${esc(b.text).replace(/\n/g, '<br>')}</p>`;
      }
      if (b.t === 'tbl') {
        const rowsHtml = (b.rows || []).map((row, ri) => {
          const cells = row.map(c => {
            const span = c.colspan && c.colspan > 1 ? ` colspan="${c.colspan}"` : '';
            const txt = c.text ? esc(c.text).replace(/\n/g, '<br>') : '&nbsp;';
            return ri === 0 ? `<th${span}>${txt}</th>` : `<td${span}>${txt}</td>`;
          }).join('');
          return `<tr>${cells}</tr>`;
        }).join('');
        return `<div class="ejemplo-table-wrap"><table class="ejemplo-table">${rowsHtml}</table></div>`;
      }
      return '';
    }).join('');
  }

  function openPreview(key) {
    const data = root.SIGPSEjemplosVista?.[key];
    if (!data) return false;
    const dlg = ensureModal();
    dlg.querySelector('#ejemplo-modal-code').textContent = data.code || '';
    dlg.querySelector('#ejemplo-modal-title').textContent = data.title || '';

    const genEl = dlg.querySelector('#ejemplo-modal-generate');
    if (data.generateHref) {
      genEl.href = data.generateHref;
      genEl.hidden = false;
    } else {
      genEl.hidden = true;
    }

    const dlEl = dlg.querySelector('#ejemplo-modal-download');
    if (data.downloadHref) {
      dlEl.href = data.downloadHref;
      dlEl.hidden = false;
    } else {
      dlEl.hidden = true;
    }

    dlg.querySelector('#ejemplo-modal-sheet').innerHTML = renderBlocks(data.blocks);
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
    return true;
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('click', e => {
      const trigger = e.target.closest('[data-preview]');
      if (!trigger) return;
      const key = trigger.getAttribute('data-preview');
      if (key && openPreview(key)) {
        e.preventDefault();
      }
    });
  });

  root.SIGPSEjemplosModal = { openPreview };
})(typeof window === 'undefined' ? globalThis : window);
