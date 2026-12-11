'use strict';

class ControlPendingError extends Error {}

const invoiceIdPattern = /^[1-9][0-9]{0,3}$/;
const namePattern = /^\p{L}+(?:[ '’-]\p{L}+)*$/u;
const safeErrorCodes = new Set(['ERR_SQLITE_ERROR', 'SQLITE_BUSY']);

function parseInvoiceId(value) {
  return typeof value === 'string' && invoiceIdPattern.test(value) ? Number(value) : null;
}

function findInvoice(db, id, principal) {
  return db.prepare(`
    SELECT id, amount_cents AS amountCents
    FROM invoices
    WHERE id = ? AND owner = ?
  `).get(id, principal);
}

function parseProfileUpdate(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }
  if (Object.keys(body).length !== 1 || !Object.hasOwn(body, 'nombre') || typeof body.nombre !== 'string') {
    return null;
  }

  const nombre = body.nombre.trim();
  if ([...nombre].length > 60 || !namePattern.test(nombre)) {
    return null;
  }
  return { nombre };
}

function logUnexpectedError(logError, ref, operation, error) {
  const code = safeErrorCodes.has(error?.code) ? error.code : 'UNEXPECTED_ERROR';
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
