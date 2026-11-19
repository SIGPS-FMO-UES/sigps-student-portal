const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`El servidor no respondió en ${url} dentro de ${timeoutMs} ms`);
}

describe('QA-52: Acceso público a la landing estudiantil', () => {
  let serverProcess;
  let baseUrl;

  before(async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    serverProcess = spawn(process.execPath, ['scripts/serve.cjs'], {
      cwd: projectRoot,
      env: { ...process.env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForServer(`${baseUrl}/`);
  });

  after(() => {
    if (serverProcess && !serverProcess.killed) {
      serverProcess.kill('SIGTERM');
    }
  });

  it('permite acceder a la raíz (/) sin sesión ni redirección a login', async () => {
    const res = await fetch(`${baseUrl}/`, { redirect: 'manual' });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/html/i);

    const html = await res.text();
    assert.match(html, /<title>Portal Estudiantil · Servicio Social · FMO–UES<\/title>/);
    assert.match(html, /<h1[^>]*id="hero-title"[^>]*>Servicio Social Estudiantil<\/h1>/);
    assert.doesNotMatch(html, /type=["']password["']/i);
  });

  it('permite acceder a /index.html y muestra las secciones públicas principales', async () => {
    const res = await fetch(`${baseUrl}/index.html`, { redirect: 'manual' });
    assert.equal(res.status, 200);

    const html = await res.text();
    for (const anchor of ['#formatos', '#responsabilidades', '#cartas', '#ayuda', '#guia']) {
      assert.ok(html.includes(`href="${anchor}"`), `Falta el enlace público ${anchor}`);
    }
    assert.match(html, /No\.\s*El portal es público y gratuito/i);
  });

  it('sirve los recursos estáticos de la landing sin requerir autenticación', async () => {
    for (const asset of ['/css/portal.css', '/js/portal.js', '/assets/logo-fmo-ues.jpg']) {
      const res = await fetch(`${baseUrl}${asset}`, { redirect: 'manual' });
      assert.equal(res.status, 200, `El recurso ${asset} debería responder 200`);
    }
  });
});
