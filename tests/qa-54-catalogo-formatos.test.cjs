const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');

function extractFormatCards(html) {
  const cards = [];
  const cardRegex = /<article class="format-card">([\s\S]*?)<\/article>/g;
  for (const match of html.matchAll(cardRegex)) {
    const block = match[1];
    const code = block.match(/<span class="format-code">([^<]+)<\/span>/)?.[1]?.trim() || '';
    const title = block.match(/<h4 class="format-title">([^<]+)<\/h4>/)?.[1]?.trim() || '';
    const desc = block.match(/<p class="format-desc">([^<]+)<\/p>/)?.[1]?.trim() || '';
    const meta = block.match(/<p class="format-meta">([^<]+)<\/p>/)?.[1]?.trim() || '';
    cards.push({ code, title, desc, meta });
  }
  return cards;
}

describe('QA-54: Listado de F1–F8 (catálogo completo y vigencia)', () => {
  const cards = extractFormatCards(indexHtml);

  it('muestra los 8 formularios F1 a F8 con código, nombre y descripción', () => {
    for (let n = 1; n <= 8; n += 1) {
      const code = `Formulario N.º ${n}`;
      const card = cards.find((item) => item.code === code);
      assert.ok(card, `Falta la tarjeta para ${code}`);
      assert.ok(card.title.length > 0, `Falta el nombre en ${code}`);
      assert.ok(card.desc.length > 0, `Falta la descripción en ${code}`);
    }
  });

  it('muestra versión y fecha de vigencia en cada formato F1 a F8', () => {
    for (let n = 1; n <= 8; n += 1) {
      const code = `Formulario N.º ${n}`;
      const card = cards.find((item) => item.code === code);
      assert.ok(card, `Falta la tarjeta para ${code}`);
      assert.match(card.meta, /Versi[oó]n/i, `Falta versión en ${code}`);
      assert.match(card.meta, /\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2}/, `Falta fecha en ${code}`);
    }
  });
});
