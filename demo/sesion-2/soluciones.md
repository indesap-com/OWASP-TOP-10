# Soluciones aplicadas en la sesión 2

Esta guía describe los cambios implementados para las seis katas. Desde `demo/sesion-2`, ejecuta `npm run verify` para verificarlas juntas. Puedes verificar cada una por separado con los comandos indicados. El estado esperado es `CONTROL SUPERADO`.

## A06 · Limitar los datos públicos y usar un rol confiable

Se retiró `internal_note` de `publicFields` en el perfil simulado. La lista contiene `id`, `email`, `role` y `display_name`. Se cambió el origen del rol a `stored-profile`. La ruta `GET /me` consulta el rol actual en SQLite y construye la respuesta con esos cuatro campos. [Perfil de práctica](fixtures/katas/A06.json#L2-L3) · [Consulta y respuesta de `GET /me`](auth.js#L80-L82)

Ejecuta `npm run kata -- A06`. El log debe confirmar que solo se publican los campos autorizados y que el rol se obtiene del perfil almacenado.

## A04 · Proteger las contraseñas con scrypt

Se sustituyó el SHA-256 directo por scrypt asíncrono con una sal aleatoria de 16 bytes por registro. El hash y la sal se guardan en hexadecimal. Durante el inicio de sesión se deriva la clave con la sal guardada y se compara con `timingSafeEqual`. Las cuentas inexistentes o con un registro inválido también pasan por una derivación y reciben la respuesta genérica de credenciales inválidas. [Hash y verificación](auth.js#L22-L44) · [Inicio de sesión](auth.js#L47-L63)

El arranque usa la misma función para preparar los usuarios de práctica. En una SQLite existente, se actualiza el hash únicamente de las cuentas sintéticas que conservan el valor exacto del starter y carecen de sal. Las demás cuentas antiguas sin un registro válido requieren volver a establecer su contraseña. [Carga y actualización de usuarios de práctica](db.js#L13-L45)

Ejecuta `npm run kata -- A04`. El log debe indicar que las dos muestras usaron sales distintas.

## A07 · Verificar el JWT antes de consultar la cuenta

Se sustituyó `jwt.decode` por `jwt.verify`. El token debe tener una firma válida y coincidir con el algoritmo HS256, el emisor y la audiencia configurados. También se exige un vencimiento válido y que `sub` represente un identificador positivo de SQLite. Si falla la validación o no existe la cuenta, `GET /me` devuelve `401 Unauthorized`. [Validación en `GET /me`](auth.js#L65-L85)

Ejecuta `npm run kata -- A07`. El log debe indicar que la aplicación cumple el control de validación.

## A03 · Fijar la versión de la dependencia

Se cambió `training-widget` de `*` a `1.0.0` en el manifiesto ficticio. Así, el caso de práctica especifica una versión concreta. [Manifiesto de práctica](fixtures/katas/A03.json#L2-L4)

Ejecuta `npm run kata -- A03`. El log debe confirmar la versión exacta en el caso de práctica y que la configuración activa cumple las comprobaciones de la kata.

## A08 · Limpiar las revisiones afectadas

Se sustituyó el marcador de `rev-1` por texto neutro en `settings.txt`. El historial de ejemplo conserva `rev-1` y `rev-2`. [Historial simulado](fixtures/katas/A08.json#L2-L5)

Ejecuta `npm run kata -- A08`. El log debe indicar `Revisiones con marcadores ficticios: 0/2`.

## A09 · Registrar el resultado sin incluir credenciales

Se eliminó el registro del correo y la contraseña en `POST /login`. Los eventos de éxito, rechazo y error usan resultados fijos y omiten los datos de la petición y el token. Las respuestas de credenciales incorrectas mantienen el mismo estado `401` y el mismo cuerpo. El manejador general registra una razón fija para el error y responde con un mensaje genérico. [Eventos de autenticación](auth.js#L47-L63) · [Manejo general de errores](main.js#L14-L19)

Ejecuta `npm run kata -- A09`. El log debe confirmar que los eventos capturados no contienen datos sensibles de las muestras.
