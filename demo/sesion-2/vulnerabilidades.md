# Dónde están las vulnerabilidades de la sesión 2

Esta guía describe el estado inicial del laboratorio. A04, A07 y A09 son fallos del código de autenticación. A06, A03 y A08 se practican en archivos JSON que el verificador lee como datos de ejemplo.

| Kata | Sección donde aparece el fallo | Qué se debe corregir |
| --- | --- | --- |
| A06 · Diseño inseguro | [Perfil y origen del rol](fixtures/katas/A06.json#L2-L3) | Limitar los campos públicos y tomar el rol del perfil almacenado. |
| A04 · Fallas criptográficas | [Funciones de contraseña](auth.js#L15-L19), [inicio de sesión](auth.js#L29-L31) y [usuarios iniciales](db.js#L16-L21) | Usar un algoritmo para contraseñas con sal individual en el almacenamiento y la verificación. |
| A07 · Fallas de autenticación | [Validación del JWT en `GET /me`](auth.js#L39-L46) | Verificar el token antes de usar sus datos como identidad. |
| A03 · Cadena de suministro | [Versión de la dependencia ficticia](fixtures/katas/A03.json#L2-L4) | Fijar una versión exacta en el manifiesto de práctica. |
| A08 · Fallas de integridad | [Revisiones del historial simulado](fixtures/katas/A08.json#L2-L5) | Retirar el marcador ficticio de todas las revisiones que lo contienen. |
| A09 · Fallas de registro y alertamiento | [Evento de inicio de sesión](auth.js#L24-L29) | Registrar el resultado de autenticación sin incluir credenciales. |

## A06 · Diseño inseguro

En el JSON de práctica, `publicFields` incluye `internal_note`, un campo que debería quedar reservado al sistema. Además, `roleSource` apunta a `request`, lo que representa un diseño que concede al cliente autoridad sobre el rol. La ruta real de la sesión ya obtiene el rol de SQLite y devuelve cuatro campos explícitos. La kata usa el JSON para practicar esa separación de responsabilidades. [Caso A06](fixtures/katas/A06.json#L2-L3) · [Ruta real](auth.js#L44-L46)

La corrección consiste en conservar `id`, `email`, `role` y `display_name` como campos públicos y usar `stored-profile` como origen del rol. El verificador comprueba ambas condiciones. [Verificación A06](katas.js#L73-L81)

## A04 · Fallas criptográficas

`hashPassword` calcula un SHA-256 directo. El argumento `salt` se devuelve como metadato, pero el cálculo del hash solo recibe la contraseña. El problema también aparece en `POST /login`, que calcula SHA-256 por su cuenta, y en `db.js`, que crea usuarios de ejemplo con ese algoritmo y guarda una sal nula. Así, dos contraseñas iguales generan el mismo hash y el cálculo cuesta poco. [Funciones de contraseña](auth.js#L15-L19) · [Inicio de sesión](auth.js#L29-L31) · [Datos iniciales](db.js#L16-L21)

La corrección debe abarcar la creación de registros y la comprobación al iniciar sesión. El ejercicio espera scrypt con sal aleatoria individual y comparación en tiempo constante. La kata ejercita las funciones de hash y verificación con muestras sintéticas. Por eso también hay que revisar que el inicio de sesión y los datos iniciales utilicen las funciones corregidas. [Verificación A04](katas.js#L83-L93)

## A07 · Fallas de autenticación

En `GET /me`, `jwt.decode` lee los datos del token sin verificar su autenticidad ni su vigencia. La siguiente línea usa el campo `sub` para identificar al usuario consultado en SQLite. El fallo está en esa decisión de confianza. Firmar el token al emitirlo solo protege al consumidor si luego verifica esa firma. [Emisión del JWT](auth.js#L32-L33) · [Lectura del JWT](auth.js#L39-L46)

La corrección consiste en verificar la firma, el algoritmo permitido, el emisor, la audiencia y el vencimiento antes de usar `sub`. La kata revisa la verificación declarada en el código y si la aplicación cumple el control de autenticación. [Verificación A07](katas.js#L95-L102)

## A03 · Cadena de suministro

El manifiesto de práctica asigna `*` a la dependencia ficticia `training-widget`. Ese valor deja la versión abierta, por lo que el manifiesto no fija qué versión se usaría. En este ejercicio se inspecciona el JSON como ejemplo. [Caso A03](fixtures/katas/A03.json#L2-L4)

La corrección es fijar una versión exacta, como `1.0.0`. La kata comprueba ese dato y revisa también el lockfile y las comprobaciones de instalación y referencias de acciones del workflow activo. [Verificación A03](katas.js#L104-L116)

## A08 · Fallas de integridad

En el historial de ejemplo, la revisión `rev-1` guarda un marcador ficticio dentro de `settings.txt`. La revisión actual, `rev-2`, tiene un contenido distinto y conserva en el historial la revisión anterior. El caso muestra cómo la información sensible puede seguir disponible en versiones previas. [Caso A08](fixtures/katas/A08.json#L2-L5)

La corrección consiste en conservar las dos revisiones del JSON y retirar el marcador de los contenidos históricos. La kata cuenta cuántas revisiones aún contienen marcadores de entrenamiento y comprueba que el material de apoyo esté disponible. [Verificación A08](katas.js#L118-L132)

## A09 · Fallas de registro y alertamiento

`POST /login` envía el correo y la contraseña al evento `login_attempt` antes de comprobar la cuenta o verificar la contraseña. Por eso el logger recibe valores sensibles incluso cuando la autenticación falla. Quien tenga acceso a los registros podría leer esos valores. [Evento de registro](auth.js#L24-L31)

La corrección es registrar el resultado y el contexto operativo necesario sin guardar contraseñas, tokens ni datos personales innecesarios. La kata también comprueba que las respuestas de credenciales erróneas no revelen si la cuenta existe. [Clasificación del registro](katas.js#L19-L30) · [Verificación A09](katas.js#L134-L141)
