'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { test } = require('node:test');
const { createApi } = require('./api');
const { findInvoice } = require('./api-controls');

const invalidRequest = { status: 400, body: { error: 'Solicitud inválida' } };
const notFound = { status: 404, body: { error: 'Recurso no encontrado' } };
const initialProfile = { nombre: 'Ana', rol: 'member' };

async function startFixture(t, options) {
  const api = createApi(options);
  const server = createServer(api.handle);
  t.after(async () => {
    try {
      if (server.listening) {
        await new Promise((resolve, reject) => {
          server.close(error => error ? reject(error) : resolve());
        });
      }
    } finally {
      api.close();
    }
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  return async (path, init) => {
    const response = await fetch(base + path, init);
    return { status: response.status, body: await response.json() };
  };
}

function updateProfile(call, fields) {
  return call('/me', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  });
}

test('PS-02 · el dueño lee su factura y la API devuelve los campos públicos', async t => {
  const call = await startFixture(t, { principal: 'ana' });
  assert.deepEqual(await call('/invoices/1'), {
    status: 200,
    body: { id: 1, amountCents: 12000 },
  });
});

test('PS-02 · una factura ajena e inexistente producen el mismo 404', async t => {
  const call = await startFixture(t, { principal: 'ana' });
  assert.deepEqual(await call('/invoices/2'), notFound);
  assert.deepEqual(await call('/invoices/9999'), notFound);
});

test('PS-03 · los identificadores fuera de formato o rango se rechazan sin devolver datos', async t => {
  const call = await startFixture(t);
  for (const id of ['texto', '01', '0', '10000']) {
    assert.deepEqual(await call('/invoices/' + id), invalidRequest, 'ID de prueba: ' + id);
  }
});

test('PS-03 · SQLite recibe SQL estable y recibe el ID y el dueño como parámetros', () => {
  const statements = [];
  const bindings = [];
  const invoice = { id: 1, amountCents: 12000 };
  const db = {
    prepare(sql) {
      statements.push(sql);
      return {
        get(id, owner) {
          bindings.push([id, owner]);
          return invoice;
        },
      };
    },
  };

  assert.deepEqual(findInvoice(db, 1, 'ana'), invoice);
  findInvoice(db, 2, 'bea');

  assert.deepEqual(bindings, [[1, 'ana'], [2, 'bea']]);
  assert.equal(statements.length, 2);
  assert.equal(statements[0], statements[1]);
  assert.match(statements[0], /\bwhere\s+id\s*=\s*\?\s+and\s+owner\s*=\s*\?/i);
  assert.equal(statements[0].match(/\?/g)?.length, 2);
});

test('Validación · el perfil rechaza nombre de tipo, longitud y formato incorrectos', async t => {
  const call = await startFixture(t);
  const invalidNames = [
    { rule: 'tipo', value: 42 },
    { rule: 'longitud mínima', value: '' },
    { rule: 'longitud máxima', value: 'A'.repeat(61) },
    { rule: 'formato', value: 'Ana 2' },
  ];
  for (const { rule, value } of invalidNames) {
    assert.deepEqual(await updateProfile(call, { nombre: value }), invalidRequest, rule);
  }
  assert.deepEqual(await call('/me'), { status: 200, body: initialProfile });
});

test('Campos permitidos · se guarda el nombre y se conserva el rol', async t => {
  const call = await startFixture(t);
  const profile = { nombre: 'Ana María', rol: 'member' };
  assert.deepEqual(await updateProfile(call, { nombre: profile.nombre }), {
    status: 200,
    body: profile,
  });
  assert.deepEqual(await call('/me'), { status: 200, body: profile });
});

test('Campos permitidos · un campo adicional rechaza la actualización completa', async t => {
  const call = await startFixture(t);
  for (const fields of [{ nota: 'prueba' }, { rol: initialProfile.rol }]) {
    assert.deepEqual(await updateProfile(call, { nombre: 'Ana María', ...fields }), invalidRequest);
    assert.deepEqual(await call('/me'), { status: 200, body: initialProfile });
  }
});

test('Errores genéricos · la referencia de respuesta correlaciona el registro interno seguro', async t => {
  const failure = new Error('detalle interno del fixture');
  failure.code = 'SQLITE_BUSY';
  const logs = [];
  const call = await startFixture(t, {
    db: { prepare() { throw failure; } },
    logError: entry => logs.push(entry),
  });

  const { status, body } = await call('/me');
  assert.equal(status, 500);
  assert.match(body.ref, /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i);
  assert.deepEqual(body, { error: 'Error interno', ref: body.ref });
  assert.deepEqual(logs, [{ ref: body.ref, operation: 'profile.read', code: 'SQLITE_BUSY' }]);
});

test('Validación · se aceptan 60 caracteres y un nombre compuesto con guion o apóstrofo', async t => {
  const call = await startFixture(t);
  for (const nombre of ['Á'.repeat(60), 'Ana-María', "D'Angelo", 'José Luis']) {
    assert.deepEqual(await updateProfile(call, { nombre }), {
      status: 200,
      body: { nombre, rol: 'member' },
    }, nombre);
  }
  assert.deepEqual(await updateProfile(call, { nombre: '  Ana  ' }), {
    status: 200,
    body: { nombre: 'Ana', rol: 'member' },
  });
});

test('Validación · se rechazan separadores al borde, dobles o cuerpos que no son objeto', async t => {
  const call = await startFixture(t);
  for (const nombre of ['-Ana', 'Ana-', 'Ana--María', 'Ana  María', '   ', 'Ana<script>']) {
    assert.deepEqual(await updateProfile(call, { nombre }), invalidRequest, nombre);
  }
  for (const body of [[{ nombre: 'Ana' }], 'Ana', null]) {
    assert.deepEqual(await call('/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }), invalidRequest, JSON.stringify(body));
  }
  assert.deepEqual(await call('/me'), { status: 200, body: initialProfile });
});

test('PS-03 · los IDs con signos, espacios, decimales o inyección SQL devuelven 400', async t => {
  const call = await startFixture(t);
  for (const id of ['-1', '+1', '1.0', '1e3', '%201', '1%20OR%201=1', "1'--", '']) {
    assert.deepEqual(await call('/invoices/' + id), invalidRequest, 'ID de prueba: ' + id);
  }
  assert.deepEqual(await call('/invoices/9999'), notFound);
});

test('Errores genéricos · un fallo sin código permitido se registra con código genérico', async t => {
  const failure = new Error('SELECT * FROM profiles -- detalle sensible');
  failure.code = 'detalle interno no clasificado';
  const logs = [];
  const call = await startFixture(t, {
    db: { prepare() { throw failure; } },
    logError: entry => logs.push(entry),
  });

  const { status, body } = await call('/invoices/1');
  assert.equal(status, 500);
  assert.deepEqual(body, { error: 'Error interno', ref: body.ref });
  assert.deepEqual(logs, [{ ref: body.ref, operation: 'invoices.read', code: 'UNCLASSIFIED_ERROR' }]);
});

// Skills framework by: INDESAP SAS V1.0.0
