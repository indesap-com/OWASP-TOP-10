'use strict';

class ControlPendingError extends Error {}

function parseInvoiceId(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,3}$/.test(value)) {
    return null;
  }
  return Number(value);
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
  const fields = Object.keys(body);
  if (fields.length !== 1 || fields[0] !== 'nombre' || typeof body.nombre !== 'string') {
    return null;
  }

  const nombre = body.nombre.trim();
  const namePattern = /^\p{L}[\p{L}\p{M}]*(?:[ '’-]\p{L}[\p{L}\p{M}]*)*$/u;
  if ([...nombre].length > 60 || !namePattern.test(nombre)) {
    return null;
  }
  return { nombre };
}

function logUnexpectedError(logError, ref, operation, error) {
  const code = error?.code === 'SQLITE_BUSY' ? 'SQLITE_BUSY' : 'UNEXPECTED_ERROR';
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
