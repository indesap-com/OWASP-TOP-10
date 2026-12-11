'use strict';

class ControlPendingError extends Error {}

function parseInvoiceId(value) {
  // PS-03: acepta una cadena decimal canónica de 1 a 9999 o devuelve null.
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,3}$/.test(value)) {
    return null;
  }
  return Number(value);
}

function findInvoice(db, id, principal) {
  // PS-02/PS-03: prepara SQL fijo con un parámetro por ID y dueño.
  // Pasa los argumentos por separado y devuelve solo id y amountCents.
  return db.prepare(
    'SELECT id, amount_cents AS amountCents FROM invoices WHERE id = ? AND owner = ?',
  ).get(id, principal);
}

function parseProfileUpdate(body) {
  // Acepta un objeto con la única propiedad nombre. Rechaza tipos y campos extra.
  // Recorta el nombre y valida de 1 a 60 caracteres y los separadores internos.
  if (body === null || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).length !== 1 || typeof body.nombre !== 'string') {
    return null;
  }
  const nombre = body.nombre.trim();
  if (nombre.length < 1 || nombre.length > 60
      || !/^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u.test(nombre)) {
    return null;
  }
  return { nombre };
}

function logUnexpectedError(logError, ref, operation, error) {
  // Registra {ref, operation, code} con un código operativo de una lista permitida.
  // Evita imprimir el objeto Error, la petición o el contenido de la base de datos.
  const allowedCodes = new Set(['SQLITE_BUSY', 'SQLITE_LOCKED', 'SQLITE_IOERR']);
  const code = allowedCodes.has(error?.code) ? error.code : 'UNEXPECTED_ERROR';
  logError({ ref, operation, code });
}

module.exports = {
  ControlPendingError,
  parseInvoiceId,
  findInvoice,
  parseProfileUpdate,
  logUnexpectedError,
};

// Skills framework by: INDESAP SAS V1.0.0
