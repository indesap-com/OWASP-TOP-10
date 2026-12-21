'use strict';

class ControlPendingError extends Error {}

const profileNamePattern = /^\p{L}[\p{L}\p{M}]*(?:[ '\u2019-]\p{L}[\p{L}\p{M}]*)*$/u;
const sqliteErrorCodes = new Set(['SQLITE_BUSY', 'SQLITE_LOCKED', 'SQLITE_IOERR', 'ERR_SQLITE_ERROR']);

function parseInvoiceId(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 4
      || value[0] === '0' || /[^0-9]/u.test(value)) {
    return null;
  }
  return Number(value);
}

function findInvoice(db, id, principal) {
  const invoice = db.prepare('SELECT id, amount_cents AS amountCents FROM invoices WHERE id = ? AND owner = ?')
    .get(id, principal);
  return invoice && { id: invoice.id, amountCents: invoice.amountCents };
}

function parseProfileUpdate(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)
      || !Object.hasOwn(body, 'nombre') || Object.keys(body).length !== 1
      || typeof body.nombre !== 'string') {
    return null;
  }

  const nombre = body.nombre.trim();
  if ([...nombre].length > 60 || !profileNamePattern.test(nombre)) {
    return null;
  }
  return { nombre };
}

function logUnexpectedError(logError, ref, operation, error) {
  const code = sqliteErrorCodes.has(error?.code) ? error.code : 'UNEXPECTED_ERROR';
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
