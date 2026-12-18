'use strict';

class ControlPendingError extends Error {}

const INVOICE_SQL =
  'SELECT id, amount_cents AS amountCents FROM invoices WHERE id = ? AND owner = ?';

const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;

const SAFE_ERROR_CODES = new Set([
  'SQLITE_BUSY',
  'SQLITE_LOCKED',
  'SQLITE_CONSTRAINT',
  'SQLITE_READONLY',
  'SQLITE_IOERR',
  'SQLITE_CORRUPT',
  'SQLITE_FULL',
  'SQLITE_CANTOPEN',
  'SQLITE_ERROR',
]);

function parseInvoiceId(value) {
  // PS-03: acepta una cadena decimal canónica de 1 a 9999 o devuelve null.
  if (typeof value !== 'string') {
    return null;
  }
  if (value.length < 1 || value.length > 4) {
    return null;
  }
  if (!/^[1-9][0-9]{0,3}$/.test(value)) {
    return null;
  }
  const id = Number(value);
  return id >= 1 && id <= 9999 ? id : null;
}

function findInvoice(db, id, principal) {
  // PS-02/PS-03: SQL fijo, ID y dueño como parámetros separados.
  const row = db.prepare(INVOICE_SQL).get(id, principal);
  if (!row) {
    return null;
  }
  return { id: row.id, amountCents: row.amountCents };
}

function parseProfileUpdate(body) {
  // Acepta un objeto con la única propiedad nombre. Rechaza tipos y campos extra.
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== 'nombre') {
    return null;
  }
  if (typeof body.nombre !== 'string') {
    return null;
  }
  const nombre = body.nombre.trim();
  const length = [...nombre].length;
  if (length < 1 || length > 60) {
    return null;
  }
  if (!NAME_PATTERN.test(nombre)) {
    return null;
  }
  return { nombre };
}

function logUnexpectedError(logError, ref, operation, error) {
  // Registra solo {ref, operation, code}; nunca el Error, la petición ni datos de la base.
  const rawCode = error && typeof error === 'object' ? error.code : undefined;
  const code = typeof rawCode === 'string' && SAFE_ERROR_CODES.has(rawCode)
    ? rawCode
    : 'UNCLASSIFIED';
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
