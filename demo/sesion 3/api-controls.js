'use strict';

class ControlPendingError extends Error {}

function parseInvoiceId(value) {
  if (
    typeof value !== 'string' ||
    value.length < 1 ||
    value.length > 4 ||
    !/^[1-9][0-9]{0,3}$/.test(value)
  ) {
    return null;
  }

  const id = Number(value);

  if (id < 1 || id > 9999 || String(id) !== value) {
    return null;
  }

  return id;
}

function findInvoice(db, id, principal) {
  const sql = `
    SELECT id, amount_cents AS amountCents
    FROM invoices
    WHERE id = ? AND owner = ?
  `;

  return db.prepare(sql).get(id, principal);
}

function parseProfileUpdate(body) {
  if (
    body === null ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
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

  if ([...nombre].length < 1 || [...nombre].length > 60) {
    return null;
  }

  const validName = /^\p{L}[\p{L}\p{M}]*(?:[ '’-]\p{L}[\p{L}\p{M}]*)*$/u;

  if (!validName.test(nombre)) {
    return null;
  }

  return { nombre };
}

function logUnexpectedError(logError, ref, operation, error) {
  const allowedCodes = new Set([
    'SQLITE_BUSY',
    'SQLITE_LOCKED',
    'SQLITE_CONSTRAINT',
    'SQLITE_IOERR',
    'ERR_SQLITE_ERROR',
  ]);

  const code = allowedCodes.has(error?.code)
    ? error.code
    : 'UNEXPECTED_ERROR';

  logError({
    ref,
    operation,
    code,
  });
}

module.exports = {
  ControlPendingError,
  parseInvoiceId,
  findInvoice,
  parseProfileUpdate,
  logUnexpectedError,
};

// Skills framework by: INDESAP SAS V1.0.0
