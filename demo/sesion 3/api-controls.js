'use strict';

class ControlPendingError extends Error {}

const invoiceIdPattern = /^[1-9]\d{0,3}$/;
const namePattern = /^(?:\p{L}\p{M}*)+(?:[ '’-](?:\p{L}\p{M}*)+)*$/u;
const maxNameLength = 60;
const invoiceSql = 'SELECT id, amount_cents AS amountCents FROM invoices WHERE id = ? AND owner = ?';
const safeErrorCodes = new Set([
  'SQLITE_BUSY',
  'SQLITE_LOCKED',
  'SQLITE_ERROR',
  'SQLITE_CONSTRAINT',
  'SQLITE_READONLY',
  'SQLITE_FULL',
  'SQLITE_IOERR',
  'SQLITE_CORRUPT',
  'SQLITE_CANTOPEN',
  'ERR_SQLITE_ERROR',
]);
const unclassifiedErrorCode = 'UNCLASSIFIED_ERROR';

function parseInvoiceId(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 4) {
    return null;
  }
  if (!invoiceIdPattern.test(value)) {
    return null;
  }
  const id = Number(value);
  return Number.isInteger(id) && id >= 1 && id <= 9999 ? id : null;
}

function findInvoice(db, id, principal) {
  const row = db.prepare(invoiceSql).get(id, principal);
  return row ? { id: row.id, amountCents: row.amountCents } : undefined;
}

function parseProfileUpdate(body) {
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
  if (length < 1 || length > maxNameLength || !namePattern.test(nombre)) {
    return null;
  }
  return { nombre };
}

function logUnexpectedError(logError, ref, operation, error) {
  const code = typeof error?.code === 'string' && safeErrorCodes.has(error.code)
    ? error.code
    : unclassifiedErrorCode;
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
