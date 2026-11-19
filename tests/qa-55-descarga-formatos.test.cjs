const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const net = require('node:net');
const { spawn } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
const ejemplosCode = fs.readFileSync(path.join(projectRoot, 'js', 'ejemplos-vista.js'), 'utf8');

const sandbox = { window: {} };
vm.runInNewContext(ejemplosCode, sandbox);
const ejemplos = sandbox.window.SIGPSEjemplosVista;

const expectedFiles = {
  f1: 'documentos/individuales/formulario_1_inscripcion.docx',
  f2: 'documentos/individuales/formulario_2_asesorias.docx',
  f3: 'documentos/individuales/formulario_3_informe_50.docx',
  f4: 'documentos/individuales/formulario_4_informe_100.docx',
  f5: 'documentos/individuales/formulario_5_supervision.docx',
  f6: 'documentos/individuales/formulario_6_desempeno.docx',
  f7: 'documentos/individuales/formulario_7_asistencia.docx',
  f8: 'documentos/individuales/formulario_8_mined.docx'
};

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
      // Server starting
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`El servidor no respondió en ${url}`);
}

describe('QA-55: Descarga de formatos F1–F8', () => {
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

  it('cada botón F1–F8 enlaza a su entrada correcta y archivo DOCX existente', () => {
    for (const [key, expectedPath] of Object.entries(expectedFiles)) {
      assert.ok(indexHtml.includes(`data-preview="${key}"`), `Falta botón data-preview="${key}"`);
      const entry = ejemplos[key];
      assert.ok(entry, `Falta definición en SIGPSEjemplosVista para ${key}`);
      assert.equal(entry.downloadHref, expectedPath, `Ruta incorrecta para ${key}`);

      const fullPath = path.join(projectRoot, expectedPath);
      assert.ok(fs.existsSync(fullPath), `No existe el archivo ${expectedPath}`);
      const header = fs.readFileSync(fullPath).subarray(0, 4);
      assert.equal(header.toString('binary'), 'PK\x03\x04', `${expectedPath} no es un DOCX válido`);
    }
  });

  it('cada archivo F1–F8 se descarga vía HTTP con código 200 y tamaño íntegro', async () => {
    for (const [key, expectedPath] of Object.entries(expectedFiles)) {
      const res = await fetch(`${baseUrl}/${expectedPath}`);
      assert.equal(res.status, 200, `Descarga fallida para ${key}`);
      assert.match(res.headers.get('content-type') || '', /wordprocessingml\.document/);
      const buffer = Buffer.from(await res.arrayBuffer());
      const expectedSize = fs.statSync(path.join(projectRoot, expectedPath)).size;
      assert.equal(buffer.length, expectedSize, `Tamaño distinto para ${key}`);
    }
  });
});
