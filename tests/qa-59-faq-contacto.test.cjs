const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const htmlFiles = ['index.html', 'procesos.html', 'cartas.html', 'checklist.html'];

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
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`El servidor no respondió en ${url}`);
}

describe('QA-59: FAQ y contacto (vínculos y datos oficiales sin links rotos)', () => {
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
    if (serverProcess && !serverProcess.killed) serverProcess.kill('SIGTERM');
  });

  it('publica preguntas frecuentes y datos de contacto de la UPS FMO-UES', () => {
    const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
    const helpSection = indexHtml.match(/<section class="help-section"[\s\S]*?<\/section>/)?.[0] || '';
    assert.match(helpSection, /Preguntas frecuentes/);
    assert.match(helpSection, /Unidad de Proyección Social/);
    assert.match(helpSection, /Facultad Multidisciplinaria Oriental/);
    assert.match(helpSection, /href="procesos\.html"/);
    assert.match(helpSection, /href="checklist\.html"/);
  });

  it('todos los enlaces internos entre páginas y documentos responden HTTP 200', async () => {
    const targets = new Set();
    for (const file of htmlFiles) {
      const html = fs.readFileSync(path.join(projectRoot, file), 'utf8');
      for (const m of html.matchAll(/href="([^"#?][^"]*)"/g)) {
        const href = m[1].split('#')[0].split('?')[0];
        if (href && !/^https?:\/\//i.test(href) && !href.startsWith('mailto:')) {
          targets.add(href);
        }
      }
    }
    for (const target of targets) {
      const res = await fetch(`${baseUrl}/${target}`);
      assert.equal(res.status, 200, `Enlace roto en servidor local: /${target} (${res.status})`);
    }
  });
});
