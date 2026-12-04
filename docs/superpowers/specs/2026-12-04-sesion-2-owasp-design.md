# Diseño: laboratorio OWASP Top 10 — Sesión 2

## Intención

Agregar un laboratorio didáctico independiente en `demo/sesion-2` para la segunda sesión del curso. Mantiene ejecutable la V1 en `demo/sesion-1` y adopta su patrón: una base intencionalmente vulnerable, retos de remediación (katas) y una verificación repetible.

El fragmento recibido se adapta a la arquitectura real: CommonJS, Express 5 y SQLite nativo, sin asumir Mongoose, `User.findOne`, un `logger` instalado ni un workflow de despliegue existente.

## Objetivos

- Enseñar diseño seguro, criptografía, autenticación, cadena de suministro, integridad y registro mediante ejemplos concretos y katas.
- Presentar los fallos del fragmento como ejercicios controlados: credenciales expuestas en logs, SHA-256 rápido para contraseñas, JWT decodificado sin verificar, manifiesto inválido o inseguro, y ejecución de scripts remotos sin verificación.
- Proveer retos que permitan remediar y verificar los controles sin tocar el código ni los datos de la Sesión 1.
- Verificar en Git Bash la disponibilidad de `gitleaks` y `git-filter-repo`, y permitir completar la actividad con un repositorio de práctica desechable cuando falte `git-filter-repo`.
- Mantener `reemplazos.txt` limitado a valores sintéticos, claramente marcados como ficticios; nunca introducir secretos reales en la demo.

## Fuera de alcance

- Cambiar `demo/sesion-1`, su base SQLite, reportes, reglas Semgrep o scripts.
- Conectar la demo con servicios externos o hacer un despliegue real; el repositorio no tiene destino de despliegue ni secretos de CI configurados.
- Reescribir el historial de este repositorio del curso. `git-filter-repo` se practica únicamente en un repositorio desechable preparado por el laboratorio.
- Simular controles de producción completos (rotación de llaves, revocación distribuida de JWT, rate limiting o un proveedor de identidad externo).

## Enfoques considerados

1. **Laboratorio enfocado en `demo/sesion-2` (seleccionado por el usuario):** app pequeña y autocontenida, siguiendo CommonJS/Express/SQLite y la estructura de katas de la V1. Conserva la V1 y limita dependencias y distracciones.
2. **Copiar la app completa de Sesión 1 y transformarla:** ofrece una UI familiar, pero duplica código, datos y vulnerabilidades que no son necesarias para los objetivos de esta sesión.
3. **Modificar Sesión 1:** descartado porque el usuario indicó expresamente que debe mantenerse igual.

## Diseño propuesto

### Aplicación y autenticación

- Crear una app autónoma en `demo/sesion-2` con `main.js`, módulo `auth.js`, SQLite local, datos sintéticos, `test-lab.js`, `katas.js`, `scripts/`, `readme.md`, `.gitignore`, `.env.example` y `fixtures/`, siguiendo la convención de Sesión 1.
- Exponer `POST /login` y `GET /me`. La integración con SQLite reemplaza los modelos Mongo sugeridos en el fragmento.
- El estado inicial del ejercicio muestra los defectos didácticos; `test-lab.js` demuestra los riesgos controlados y las katas guían la remediación. `katas.js --verify` combina pruebas de comportamiento y configuración: detecta si se registra contraseña/hash, si la contraseña usa scrypt nativo con sal aleatoria única por usuario y parámetros documentados, y si JWT se valida con firma, algoritmo permitido, expiración, emisor y audiencia antes de usar sus claims. `/me` solo devuelve campos permitidos. La guía explica que OWASP prefiere Argon2id cuando el entorno didáctico lo soporta.
- El middleware acepta únicamente `Authorization: Bearer`; errores de autenticación son genéricos. El rol usado por autorización se obtiene de la fila de usuario actual, no de un token simplemente decodificado.
- El registro de eventos usa `console` estructurado sin contraseñas, JWT, datos personales innecesarios ni detalles internos en la respuesta. El manejador de errores entrega un mensaje genérico y guarda detalles solo en la salida interna del proceso.

### Dependencias, cadena de suministro e integridad

- El manifiesto ejecutable de la demo debe ser válido y tener `package-lock.json`; usa la versión mayor de Express ya presente en V1 y no agrega lodash si no se necesita. Instalar con `npm ci`.
- Las muestras de dependencias inseguras (nombre `expresss`, `*`) y del workflow con `curl | bash` quedan aisladas como fixtures del reto para que no impidan instalar el laboratorio ni puedan ejecutarse.
- Añadir en la raíz del repo un workflow activo de CI limitado a los cambios de Sesión 2: instalar desde el lockfile y correr verificaciones funcionales. No publica ni despliega. Las acciones externas se fijan a referencias inmutables.
- La práctica de integridad contiene un repositorio desechable preparado con historial de prueba y canarios ficticios, y un `reemplazos.txt` en el fixture. Antes de limpiar, los participantes verifican en Git Bash `gitleaks version` y `git filter-repo --version` y revisan que `reemplazos.txt` solo contenga valores sintéticos. Nunca se ejecuta la reescritura sobre el repo del curso.
- Si falta `git-filter-repo` en el equipo del participante, se completa el ejercicio de pre-commit y el instructor muestra la limpieza del historial en el repositorio desechable preparado; no se instala software ni se reescribe el repo del curso durante la sesión. El hook sigue la invocación de pre-commit documentada por Gitleaks (`gitleaks git --pre-commit --staged`), no el subcomando antiguo `protect`.

### Correspondencia con OWASP

Se etiqueta la sesión usando OWASP Top 10:2025: A03 (fallas de cadena de suministro), A04 (fallas criptográficas), A07 (fallas de autenticación), A08 (integridad de software o datos) y A09 (fallas de registro y alertamiento). La categoría A06 (diseño inseguro) se usa para revisar los límites del ejemplo y el flujo de remediación.

## Restricciones y decisiones

- V1 queda intacta; actualmente el árbol ya contiene cambios locales del usuario en `demo/sesion-1/semgrep-rules.yml` y reportes sin seguimiento. No sobrescribirlos ni incorporarlos a la V2.
- Reusar el estilo de CommonJS y katas existente en vez de reestructurar la V1.
- Requerir Node.js `>=22.13.0`, el mínimo que permite usar `node:sqlite` sin la bandera experimental; documentar que el módulo sigue marcado experimental. Recomendar la línea Node 24 indicada en la guía de V1.
- Usar scrypt nativo como opción de laboratorio para evitar agregar una dependencia nativa/compilada; configurar sal aleatoria única y parámetros de memoria/CPU alineados con OWASP. La guía explica que Argon2id es preferido cuando el entorno puede soportarlo sin complicar la instalación del taller.
- No inferir respuestas de laboratorio ni usar secretos reales. Las credenciales de demostración y los ejemplos de `reemplazos.txt` son artificiales.
- Como no existe configuración de despliegue ni credenciales de CI, el workflow solo valida; no publica ni despliega.

## Criterios de aceptación

1. `demo/sesion-2` puede instalarse desde cero con el runtime documentado, iniciar el servicio y ejecutar pruebas/katas sin leer ni escribir archivos de Sesión 1.
2. Hay ejemplos didácticos para diseño, criptografía, autenticación, dependencias/cadena de suministro, integridad del historial y registro seguro; sus katas indican la remediación y tienen modo de verificación.
3. Después de completar las katas, ninguna ruta de autenticación registra contraseñas o tokens; `/me` rechaza tokens inválidos o expirados y solo devuelve campos permitidos.
4. El manifiesto raíz tiene dependencias declaradas y lockfile coherente; la CI no ejecuta scripts remotos sin verificación y sus acciones están fijadas.
5. El flujo de Gitleaks muestra el preflight solicitado y `reemplazos.txt` contiene únicamente canarios ficticios.
6. El ejercicio de historial nunca modifica el repositorio del curso y tiene recorrido alternativo documentado si `git-filter-repo` no está instalado.
7. `demo/sesion-1` y sus cambios locales existentes permanecen sin modificación.

## Referencias

- OWASP Top 10:2025: https://top10.owasp.org/
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP JSON Web Token Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html
- Node.js SQLite API (Node 22.13): https://nodejs.org/download/release/v22.13.0/docs/api/sqlite.html
- Gitleaks pre-commit and staged scan: https://github.com/gitleaks/gitleaks#pre-commit
- git-filter-repo replacement and history rewrite guide: https://github.com/newren/git-filter-repo/blob/main/Documentation/git-filter-repo.txt
