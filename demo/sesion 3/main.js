'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { join } = require('node:path');
const { parseEnv } = require('node:util');
const { createApi } = require('./api');
const { getServiceToken } = require('./config');

const host = '127.0.0.1';
const port = 3133;

function createHealthServer(log = console.log, api) {
  return createServer((request, response) => {
    const isHealthCheck = request.method === 'GET' && request.url === '/health';
    if (!isHealthCheck && api) {
      return api.handle(request, response);
    }
    const status = isHealthCheck ? 200 : 404;
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(isHealthCheck
      ? { configured: Boolean(getServiceToken()) }
      : { error: 'Ruta no encontrada' }));
    log(`HTTP ${status}`);
  });
}

function git(...args) {
  return execFileSync('git', args, { cwd: __dirname, encoding: 'utf8' }).trim();
}

async function verify() {
  assert.equal(git('ls-files', '--', '.env'), '', '.env debe quedar fuera del índice de Git');
  assert.equal(git('check-ignore', '--', '.env'), '.env', 'Git debe ignorar .env');
  const template = parseEnv(readFileSync(join(__dirname, '.env.example'), 'utf8'));
  assert.deepEqual(Object.entries(template), [['LAB_SERVICE_TOKEN', '']],
    '.env.example debe declarar LAB_SERVICE_TOKEN con valor vacío');
  console.log('PASS .env ignorado, fuera del índice y plantilla sin valores');

  const logs = [];
  const server = createHealthServer(message => logs.push(message));
  server.listen(0, host);
  await once(server, 'listening');
  const baseUrl = `http://${host}:${server.address().port}`;

  try {
    delete process.env.LAB_SERVICE_TOKEN;
    let response = await fetch(`${baseUrl}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { configured: false },
      '/health debe indicar configuración ausente cuando falta LAB_SERVICE_TOKEN');

    const marker = randomUUID();
    process.env.LAB_SERVICE_TOKEN = marker;
    assert.ok(getServiceToken() === marker, 'config.js debe leer LAB_SERVICE_TOKEN desde process.env');
    response = await fetch(`${baseUrl}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { configured: true },
      '/health debe devolver únicamente el estado de configuración');

    response = await fetch(`${baseUrl}/`);
    await response.text();
    assert.equal(response.status, 404);
    assert.deepEqual(logs, ['HTTP 200', 'HTTP 200', 'HTTP 404'],
      'La consola debe mostrar únicamente los códigos HTTP');
    console.log('PASS carga desde process.env y respuesta y consola sin valores');
  } finally {
    server.close();
  }
}

if (process.argv[2] === '--verify') {
  verify().catch(error => {
    console.error(`FAIL ${error.message}`);
    process.exitCode = 1;
  });
} else {
  const api = createApi();
  const server = createHealthServer(console.log, api);
  server.once('close', () => api.close());
  server.listen(port, host, () => {
    console.log(`curl -fsS http://${host}:${port}/health`);
  });
}

// Skills framework by: INDESAP SAS V1.0.0
