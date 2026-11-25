const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');

describe('QA-64: Números y comunicaciones oficiales', () => {
  const contactCard = indexHtml.match(/<aside class="contact-card"[\s\S]*?<\/aside>/)?.[0] || '';

  it('publica el correo oficial de la UPS FMO-UES con enlace mailto válido', () => {
    assert.ok(contactCard.length > 0, 'Falta la tarjeta de contacto');
    assert.match(contactCard, /href="mailto:prosocial\.fmo@ues\.edu\.sv"/);
    assert.match(contactCard, /prosocial\.fmo@ues\.edu\.sv/);
  });

  it('indica el horario oficial de atención y no inventa números telefónicos', () => {
    assert.match(contactCard, /Lunes a viernes de 8:00 a\. m\. a 4:00 p\. m\./i);
    assert.match(contactCard, /Tel[eé]fono:.*No disponible/i);
    assert.doesNotMatch(contactCard, /href="tel:/i);
  });
});
