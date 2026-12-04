# OWASP Top 10: Sesión 2

Laboratorio local y autocontenido sobre diseño seguro (A06), fallas criptográficas (A04), autenticación (A07), cadena de suministro (A03), integridad (A08) y registro/alertamiento (A09). La aplicación empieza intencionalmente vulnerable para que el grupo identifique, reproduzca y remedie cada defecto.

## Prerrequisitos: Git, Git LFS y hook de Gitleaks

Instala [Git for Windows](https://git-scm.com/download/win), que incluye Git Bash. Instala [Git LFS](https://git-lfs.com/) y registra sus filtros en tu usuario:

En Windows, instala el cliente desde PowerShell (si usas `winget`):

```powershell
winget install --id Git.Git --exact
winget install GitHub.GitLFS
winget install --id Gitleaks.Gitleaks --exact
winget install --id astral-sh.uv --exact
```

Abre una terminal nueva. Desde Git Bash, inicializa Git LFS y confirma que las tres herramientas estén disponibles:

```bash
git lfs install
git --version
git lfs version
gitleaks version
```

Instala Gitleaks siguiendo el método para Windows de su [guía oficial](https://github.com/gitleaks/gitleaks#installation), y confirma que Git Bash lo encuentra:

```bash
gitleaks version
```

El hook `pre-commit` de Gitleaks para esta práctica se instala automáticamente dentro del clon temporal al ejecutar `npm run prepare:history-lab`. No copies el hook a `.git/hooks` del repositorio del curso: el script crea un repositorio desechable en `%TEMP%` y limita allí la práctica. El hook escanea los cambios staged con la configuración didáctica. Además, el workflow activo escanea el historial con Gitleaks antes de probar la aplicación. Si el repositorio pertenece a una organización, configura el secreto `GITLEAKS_LICENSE` requerido por Gitleaks Action; en repositorios personales no se necesita.

Instala `git-filter-repo` como herramienta aislada de usuario:

```powershell
cd "C:\ruta\al\repositorio\demo\sesion-2"
npm run install:history-tool
```

El comando ejecuta `uv tool install git-filter-repo`. También puedes invocar ese comando directamente desde PowerShell. Abre una sesión nueva de Git Bash y confirma `git filter-repo --version`.

`git-filter-repo` es opcional para el preflight; si no está disponible, `npm run preflight` propone la instalación y muestra el recorrido alternativo del instructor. El preflight no instala herramientas.

Ejecuta el diagnóstico en Git Bash desde esta carpeta:

```bash
bash scripts/preflight.sh
```

## Requisitos de ejecución

- Node.js `>=22.13.0`; se recomienda Node 24. `node:sqlite` está disponible sin la bandera experimental desde 22.13, aunque el módulo sigue marcado experimental en esa línea.
- Git Bash para los scripts de la práctica de integridad.
- Git LFS queda disponible para los materiales del curso que lo requieran; este laboratorio no rastrea su base SQLite con LFS.
- No se requiere cuenta, servicio externo, secreto real ni despliegue.

Desde esta carpeta:

```bash
npm ci
cp .env.example .env
```

En PowerShell se puede copiar `.env.example` como `.env`. Reemplaza `JWT_SECRET` por un valor aleatorio local de al menos 32 bytes; nunca lo compartas ni lo guardes en Git. Las credenciales son sintéticas:

| Cuenta | Contraseña de entrenamiento |
| --- | --- |
| `ana@example.test` | `Training-Only-2026!` |
| `admin@example.test` | `Admin-Only-2026!` |

Arranca el servidor con `npm start` (usa `.env`) y en otra terminal ejecuta `npm test`. El servicio escucha en `http://localhost:3001` por defecto. La base local `data/lab.sqlite` se crea al iniciar y está excluida de Git.

## Recorrido de la sesión

1. **Diseño seguro (A06):** identifica límites de confianza, manejo de errores y campos que `/me` debe publicar.
2. **Contraseñas (A04):** inspecciona el SHA-256 rápido inicial y cámbialo por scrypt con parámetros documentados y sal aleatoria por usuario. OWASP prefiere Argon2id cuando el entorno permite usarlo sin fricción.
3. **Autenticación (A07):** `POST /login` recibe JSON `{ "email": "ana@example.test", "password": "..." }`; `GET /me` requiere `Authorization: Bearer <token>`. Ejecuta `node test-lab.js` para demostrar que el starter acepta un JWT manipulado; luego valida firma con `jwt.verify`, algoritmo HS256 explícito, issuer, audience y expiración. Obtén identidad y rol actuales desde SQLite y devuelve solo la allowlist.
4. **Cadena de suministro (A03):** compara `fixtures/package-vulnerable.json` con `package.json`, y examina los workflows en `fixtures/`. Son ejemplos inertes: no ejecutes ni actives el fixture con `curl | bash`. El workflow activo solo instala desde lockfile y ejecuta pruebas.
5. **Integridad (A08):** usa el preflight y el hook de pre-commit; después, si las herramientas están disponibles, crea un repo desechable bajo la carpeta temporal del sistema y practica limpieza allí.
6. **Registro (A09):** elimina contraseñas y tokens de eventos y conserva respuestas genéricas para el cliente; los detalles de excepciones deben permanecer solo en el logger interno.

`npm run katas` presenta el riesgo, la comprobación, la evidencia y el estado de los seis controles. `npm run verify` comprueba todos los controles y termina con un código distinto de cero si queda alguno pendiente. `npm test` prueba los contratos funcionales y las herramientas de apoyo.

### Ejecución individual y reinicio del starter

Desde `demo/sesion-2`, ejecuta una kata concreta para ver qué se comprobó y qué evidencia obtuvo el verificador.

```bash
npm run kata -- A06
npm run kata -- A04
npm run kata -- A07
npm run kata -- A03
npm run kata -- A08
npm run kata -- A09
```

En el estado inicial las seis katas deben indicar `CONTROL PENDIENTE`. Edita el archivo del ejercicio y vuelve a invocar el mismo código para comprobar la corrección.

| Kata | Archivo del ejercicio | Corrección esperada |
| --- | --- | --- |
| A06 | `fixtures/katas/A06.json` | Limitar el perfil a `id`, `email`, `role` y `display_name`. Usar `stored-profile` como origen del rol. |
| A04 | `auth.js` y `db.js` | Proteger las contraseñas con scrypt y sales individuales en el almacenamiento y la autenticación. |
| A07 | `auth.js` | Validar la autenticidad y vigencia del JWT. |
| A03 | `fixtures/katas/A03.json` | Fijar una versión exacta para la dependencia ficticia, por ejemplo `1.0.0`. |
| A08 | `fixtures/katas/A08.json` | Retirar el marcador ficticio de las revisiones históricas y conservar ambas revisiones. |
| A09 | `auth.js` | Eliminar los valores sensibles de los eventos de autenticación y conservar respuestas genéricas. |

Los archivos JSON de A06, A03 y A08 son ejercicios independientes para editar e inspeccionar. Para reiniciar la práctica, `npm run reset:vulnerable` sobrescribe `auth.js` y esos tres archivos con su contenido inicial.

## Integridad del historial con Git Bash

Primero valida las herramientas y el archivo fake-only:

```bash
bash scripts/preflight.sh
node scripts/check-replacements.js fixtures/reemplazos.txt
```

Si `gitleaks` está instalado, el ejercicio de pre-commit ejecuta `gitleaks git --config .gitleaks-training.toml --pre-commit --staged` en el clon descartable. `npm run prepare:history-lab` crea una semilla bare local y un clon marcado bajo `%TEMP%`/`$TMPDIR`, con un canario sintético ya presente en el historial. En el clon, crea y stagea un segundo archivo `TRAINING_FAKE_...`, intenta el commit y confirma que el hook lo bloquea.

Solo sobre la ruta temporal que imprimió el comando, ejecuta:

```bash
bash scripts/clean-history-lab.sh "/ruta/temporal/owasp-s2-history-...-practice"
```

Después del intento bloqueado, quita del índice y del árbol de trabajo solo el archivo de prueba que creaste dentro del clon temporal. El script de limpieza exige que el clon y la semilla marcada estén bajo el directorio temporal del sistema, el nombre de laboratorio, un marcador válido y `origin` local coincidente con la semilla antes de llamar a `git filter-repo`. Reescribe el historial sin `--force` y verifica que el canario ya no aparezca. Nunca uses el script sobre el repositorio del curso. Al terminar, elimina manualmente la carpeta temporal de práctica, la semilla bare y el repo de construcción asociados.

Si falta `git-filter-repo`, instala uv con `winget install --id astral-sh.uv --exact` y ejecuta `npm run install:history-tool` antes de la clase. Si no puedes instalarlo, completa el ejercicio de pre-commit y observa la demostración del instructor en su repositorio desechable preparado. El workflow inseguro no se ejecuta en ningún paso.

## Comandos disponibles

- `npm start`: inicia con `.env`.
- `npm test`: ejecuta las pruebas integradas de Node.
- `npm run katas`: presenta las seis katas y su estado.
- `npm run kata -- <A06|A04|A07|A03|A08|A09>`: explica y evalúa una kata individual.
- `npm run reset:vulnerable`: restaura `auth.js` y los tres casos JSON de práctica.
- `npm run verify`: verifica el estado remediado.
- `npm run preflight`: revisa herramientas y canarios en Git Bash.
- `npm run prepare:history-lab`: prepara el repositorio de práctica temporal.
- `npm run clean:history-lab -- <ruta>`: limpia solo el clon temporal marcado.
