const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');

describe('QA-57: Información de requisitos (etapas y plazos públicos)', () => {
  const durationSection = indexHtml.match(/<section class="duration-section"[\s\S]*?<\/section>/)?.[0] || '';

  it('muestra las etapas clave y plazos reglamentarios coherentes', () => {
    assert.ok(durationSection.length > 0, 'Falta la sección duration-section');
    assert.match(durationSection, /60<span>%<\/span>/);
    assert.match(durationSection, /3–18<span>meses<\/span>/);
    assert.match(durationSection, /3<span>meses<\/span>/);
    assert.match(durationSection, /data-amount="300"[^>]*value="tecnico"|value="tecnico"[^>]*data-amount="300"/);
    assert.match(durationSection, /value="licenciatura"[^>]*data-amount="500"/);
    assert.match(durationSection, /value="maestria"[^>]*data-amount="200"/);
  });

  it('muestra fecha de actualización visible en la sección de requisitos', () => {
    assert.match(durationSection, /class="section-updated"/);
    assert.match(durationSection, /\d{2}\/\d{2}\/\d{4}/);
  });
});
