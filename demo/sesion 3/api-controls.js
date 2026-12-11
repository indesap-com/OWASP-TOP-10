'use strict';

class ControlPendingError extends Error {}

function parseInvoiceId(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,3}$/.test(value)) {
    return null;
  }
  return Number(value);
}

function findInvoice(db, id, principal) {
  // PS-02/PS-03: prepara SQL fijo con un parámetro por ID y dueño.
  // Pasa los argumentos por separado y devuelve solo id y amountCents.
  throw new ControlPendingError();
}

function parseProfileUpdate(body) {
  // Acepta un objeto con la única propiedad nombre. Rechaza tipos y campos extra.
  // Recorta el nombre y valida de 1 a 60 caracteres y los separadores internos.
  throw new ControlPendingError();
}

function logUnexpectedError(logError, ref, operation, error) {
  // Registra {ref, operation, code} con un código operativo de una lista permitida.
  // Evita imprimir el objeto Error, la petición o el contenido de la base de datos.
}

module.exports = {
  ControlPendingError,
  parseInvoiceId,
  findInvoice,
  parseProfileUpdate,
  logUnexpectedError,
};

// Skills framework by: INDESAP SAS V1.0.0
