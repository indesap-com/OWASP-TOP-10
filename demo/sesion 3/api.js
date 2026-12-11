'use strict';

const { randomUUID } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const {
  ControlPendingError,
  parseInvoiceId,
  findInvoice,
  parseProfileUpdate,
  logUnexpectedError,
} = require('./api-controls');

const maxProfileBytes = 1024;

function createDatabase() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE invoices (id INTEGER PRIMARY KEY, owner TEXT NOT NULL, amount_cents INTEGER NOT NULL);
    CREATE TABLE profiles (owner TEXT PRIMARY KEY, nombre TEXT NOT NULL, rol TEXT NOT NULL);
    INSERT INTO invoices VALUES (1, 'ana', 12000), (2, 'bea', 25000);
    INSERT INTO profiles VALUES ('ana', 'Ana', 'member'), ('bea', 'Bea', 'member');
  `);
  return db;
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

function badRequest(response) {
  sendJson(response, 400, { error: 'Solicitud inválida' });
}

function notFound(response) {
  sendJson(response, 404, { error: 'Recurso no encontrado' });
}

async function readProfileJson(request) {
  const mime = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (mime !== 'application/json') {
    request.resume();
    return null;
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxProfileBytes) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }

  try {
    const json = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, size));
    return JSON.parse(json);
  } catch (error) {
    if (error instanceof SyntaxError || error.code === 'ERR_ENCODING_INVALID_ENCODED_DATA') {
      return null;
    }
    throw error;
  }
}

function createApi({ principal = 'ana', db, logError = console.error } = {}) {
  const database = db ?? createDatabase();

  function readProfile() {
    const profile = database.prepare('SELECT nombre, rol FROM profiles WHERE owner = ?').get(principal);
    return profile && { nombre: profile.nombre, rol: profile.rol };
  }

  async function handle(request, response) {
    const pathname = request.url.split('?', 1)[0];
    const invoicePath = /^\/invoices\/([^/]*)$/.exec(pathname);
    let operation = 'request';

    try {
      if (request.method === 'GET' && invoicePath) {
        operation = 'invoices.read';
        const id = parseInvoiceId(invoicePath[1]);
        if (id === null) {
          return badRequest(response);
        }
        const invoice = findInvoice(database, id, principal);
        return invoice
          ? sendJson(response, 200, { id: invoice.id, amountCents: invoice.amountCents })
          : notFound(response);
      }

      if (pathname === '/me' && request.method === 'GET') {
        operation = 'profile.read';
        const profile = readProfile();
        return profile ? sendJson(response, 200, profile) : notFound(response);
      }

      if (pathname === '/me' && request.method === 'PATCH') {
        operation = 'profile.update';
        const body = await readProfileJson(request);
        if (body === null) {
          return badRequest(response);
        }
        const update = parseProfileUpdate(body);
        if (update === null) {
          return badRequest(response);
        }
        const result = database.prepare('UPDATE profiles SET nombre = ? WHERE owner = ?')
          .run(update.nombre, principal);
        return result.changes > 0 ? sendJson(response, 200, readProfile()) : notFound(response);
      }

      return notFound(response);
    } catch (error) {
      if (error instanceof ControlPendingError) {
        return sendJson(response, 503, { error: 'Control pendiente' });
      }

      const ref = randomUUID();
      try {
        logUnexpectedError(logError, ref, operation, error);
      } catch {
        // Un fallo del destino de log no debe afectar la respuesta al cliente.
      }
      return sendJson(response, 500, { error: 'Error interno', ref });
    }
  }

  return {
    handle,
    close() {
      if (db == null) {
        database.close();
      }
    },
  };
}

module.exports = { createApi };

// Skills framework by: INDESAP SAS V1.0.0
