# Sesión 3 · Secretos y controles de seguridad de una API

**Laboratorio en parejas.** Dediquen 35 minutos a detectar secretos antes del commit y 30 minutos a corregir una API y escribir sus pruebas de seguridad. Una persona ejecuta y la otra revisa los cambios y registra la evidencia. Cambien de rol al empezar la remediación de cada bloque.

La práctica usa marcadores sintéticos sin acceso a servicios. Gitleaks con `pre-commit` es el ejemplo de la guía. Yemerson confirma la herramienta para la sesión conforme a MDS-DEV-018-02, que admite `git-secrets`, TruffleHog o un equivalente.

## Preparación del facilitador · antes de iniciar el cronómetro

- Comparte la URL del repositorio de práctica con la rama `lab-secretos` publicada. En `indesap-com/OWASP-TOP-10`, la rama debe incluir `demo/sesion 3` y el workflow de la sesión. Comprueba que `config.js` y `api-controls.js` conserven los ejercicios por resolver.
- En cada equipo, prepara Git, Node.js 24 con npm, Python con `pip`, Gitleaks 8.30.1 en `PATH` y `curl.exe`. Configura también la identidad de Git para el commit de la pareja. La aplicación usa los módulos incluidos en Node.js y puede ejecutarse directamente después del clon. [Descarga de Gitleaks 8.30.1](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1).

```powershell
git --version
node --version
npm.cmd --version
python --version
gitleaks version
curl.exe --version
python -m pip install pre-commit
python -m pre_commit --version
```

## Bloque 1 · Detección de secretos · 35 min

### 1. Clonar, instalar el hook y arrancar · 5 min

En GitHub, creen un fork del repositorio de práctica. Al crearlo, desmarquen la opción de copiar únicamente la rama predeterminada para incluir `lab-secretos`. En la pestaña **Actions** del fork, habiliten los workflows si GitHub lo solicita. [Crear un fork](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo) · [GitHub Actions en forks](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflows-in-forked-repositories).

Reemplacen `TU-CUENTA` con la cuenta o la organización dueña del fork y ajusten `pareja-01` al identificador de su equipo. Ejecuten el resto de la guía desde la raíz del clon. En PowerShell, `npm.cmd` ejecuta npm aunque la política de Windows bloquee `npm.ps1`.

```powershell
git clone --branch lab-secretos https://github.com/TU-CUENTA/OWASP-TOP-10.git laboratorio-secretos
Set-Location laboratorio-secretos
git switch -c pareja-01/sesion-3
git remote -v
git status --short
python -m pre_commit install --config 'demo/sesion 3/.pre-commit-config.yaml'
```

Confirmen que `origin` apunte al fork y que el árbol de trabajo esté limpio. El hook usa Gitleaks instalado en el equipo y revisa los cambios preparados para el commit. [Instalación de pre-commit](https://pre-commit.com/#pre-commit-install-options).

Comprueben la sintaxis del proyecto con Node.js y arranquen el servicio. `npm start` carga el archivo `.env` de la sesión si existe y muestra el comando `curl` para consultar el servicio local. Dejen el proceso en ejecución y abran una segunda consola en la raíz del clon para las katas. [Variables de entorno en Node.js](https://nodejs.org/api/cli.html#--env-file-if-existsfile).

```powershell
npm.cmd --prefix 'demo/sesion 3' run build
npm.cmd --prefix 'demo/sesion 3' start
```

### 2. Provocar y registrar el bloqueo · 8 min

En la segunda consola, abran el menú numerado y elijan la kata 1.

```powershell
npm.cmd --prefix 'demo/sesion 3' run katas
```

Para ejecutar la misma kata directamente, usen `npm.cmd --prefix 'demo/sesion 3' run kata -- 1`. La kata crea `config.txt` con un marcador nuevo sin mostrar su valor. Agreguen solo ese archivo al índice y comparen el SHA antes y después del intento de commit.

```powershell
git add -- 'demo/sesion 3/config.txt'
git diff --cached --name-only
$headAntes = git rev-parse HEAD
git commit -m 'prueba de detección de secreto sintético'
$codigoCommit = $LASTEXITCODE
$headDespues = git rev-parse HEAD
"Código de salida: $codigoCommit"
"HEAD sin cambios: $($headAntes -eq $headDespues)"
```

La evidencia es una captura de la consola con el hallazgo redactado, la regla, la ruta `config.txt`, el código de salida distinto de cero y `HEAD sin cambios: True`. Si el hook queda omitido o falla por una dependencia, revisen la instalación y repitan. Si el commit se crea, deténganse y avisen al facilitador antes de publicar la rama. [Opciones de redacción de Gitleaks](https://github.com/gitleaks/gitleaks/blob/v8.30.1/README.md#usage).

### 3. Remediar y comprobar la configuración · 12 min

Cambien de rol. Con el servicio aún en ejecución, consulten el estado inicial con la kata 2. La respuesta esperada de `/health` es `{"configured":false}`. La verificación local debe informar que falta el cambio en `config.js`.

```powershell
npm.cmd --prefix 'demo/sesion 3' run kata -- 2
npm.cmd --prefix 'demo/sesion 3' run verify
```

Retiren del índice y borren únicamente el archivo de prueba creado en el paso anterior. Verifiquen que Git ignore `.env` y que el archivo no figure entre los versionados.

```powershell
git restore --staged -- 'demo/sesion 3/config.txt'
Remove-Item -LiteralPath 'demo/sesion 3/config.txt'
git check-ignore -- 'demo/sesion 3/.env'
git ls-files -- 'demo/sesion 3/.env'
```

El primer chequeo de `.env` debe mostrar su ruta y el segundo debe quedar vacío. Copien `.env.example` a `.env` si aún no existe y asignen a `LAB_SERVICE_TOKEN` un texto ficticio elegido por la pareja. Dejen `LAB_SERVICE_TOKEN=` vacío en `.env.example` y conserven la regla de `.gitignore`.

```powershell
if (-not (Test-Path -LiteralPath 'demo/sesion 3/.env')) {
    Copy-Item -LiteralPath 'demo/sesion 3/.env.example' -Destination 'demo/sesion 3/.env'
}
```

Detengan el servicio con `Ctrl+C`, editen `getServiceToken` en `config.js` para que devuelva `process.env.LAB_SERVICE_TOKEN` y vuelvan a iniciar el servicio.

```powershell
npm.cmd --prefix 'demo/sesion 3' start
```

Desde la segunda consola, repitan la kata 2. También pueden ejecutar el mismo chequeo con `curl` directamente. La respuesta esperada ahora es `{"configured":true}`. El cuerpo HTTP solo contiene el estado de configuración.

```powershell
npm.cmd --prefix 'demo/sesion 3' run kata -- 2
curl.exe -fsS http://127.0.0.1:3133/health
```

Ejecuten de nuevo la verificación local. Si pasa, preparen el cambio y creen su commit. Antes de confirmar, revisen en la lista que el único archivo preparado sea `config.js`.

```powershell
npm.cmd --prefix 'demo/sesion 3' run verify
git add -- 'demo/sesion 3/config.js'
git diff --cached --name-only
git commit -m 'Cargar configuración del laboratorio desde el entorno'
git rev-parse HEAD
```

### 4. Revisar un historial local · 7 min

```powershell
npm.cmd --prefix 'demo/sesion 3' run kata -- 3
```

En la consola, sigan la creación de un repositorio temporal sin remoto. La kata incorpora un marcador sintético en el primer commit, incorpora `.env` a `.gitignore` y lo retira del índice con `git rm --cached .env` en un segundo commit. El escaneo del historial todavía debe encontrar el marcador en el primer commit. Anoten la ruta y el SHA que muestra la salida redactada. El script limpia el repositorio temporal al terminar.

La versión de la guía usa `gitleaks git` con `--redact`. El comando correspondiente para la versión 8.18.4 del ejemplo original es `gitleaks detect --source . -v --redact`. [Comandos de Gitleaks 8.18.4](https://github.com/gitleaks/gitleaks/blob/v8.18.4/README.md#commands).

### 5. Publicar la remediación y registrar evidencia · 3 min

```powershell
git push -u origin HEAD
```

En el fork, abran un pull request en borrador con `lab-secretos` como rama base y la rama de la pareja como rama de comparación. Guarden la captura del bloqueo, el SHA del commit de remediación y el SHA del hallazgo histórico. El check completo requiere que terminen también el bloque de API. Mantengan los archivos `.env` y `config.txt` fuera de la entrega.

**Si el hallazgo fuera real**, repórtenlo al Cybersecurity Lead según POL-CIB-008. Bloqueen o revoquen la credencial expuesta y rótela. Cualquier limpieza del historial se coordina con el equipo responsable, porque pueden existir clones y otros registros con copias.

## Bloque 2 · Corregir la API y probar sus controles · 30 min

Las láminas «Corrige la API» y «Escribe las pruebas de seguridad de tu API» se aplican aquí a facturas y perfiles ficticios. El servidor de práctica conoce a Ana como personaje de la sesión. Su identidad se fija en el servidor. Las pruebas usan datos sembrados en una base temporal en memoria.

### 1. Observar el estado inicial y escribir una prueba · 8 min

Con el servicio del bloque 1 en ejecución, abran la kata 4 en la segunda terminal. La petición consulta la factura ficticia de Ana, `GET /invoices/1`. La base del ejercicio responde `503` y mantiene cerradas las operaciones pendientes. Si necesitan arrancar el servicio, usen `npm.cmd --prefix 'demo/sesion 3' start` en la primera terminal.

```powershell
npm.cmd --prefix 'demo/sesion 3' run kata -- 4
curl.exe -sS -i http://127.0.0.1:3133/invoices/1
```

Añadan al menos una prueba de borde en `api.test.js`. Pueden comprobar que se acepte un nombre de exactamente 60 caracteres o un nombre compuesto con guion interno. En el nombre de la prueba indiquen `PS-02`, `PS-03` o el control correspondiente. Ejecuten la suite con su nuevo caso y guarden el resultado. Debe haber pruebas rojas porque los controles están pendientes. Identifiquen qué esperaba cada prueba y qué devolvió la API.

```powershell
$antesApi = Join-Path $env:TEMP "sesion3-api-antes-$PID.txt"
npm.cmd --prefix 'demo/sesion 3' test 2>&1 | Tee-Object -FilePath $antesApi
"Código de salida: $LASTEXITCODE"
"Evidencia inicial: $antesApi"
```

### 2. Aplicar los cuatro controles · 13 min

Cambien de rol. Completen las funciones pendientes en `api-controls.js`. Usen `api.test.js` para identificar el comportamiento esperado.

| Control | Corrección y comprobación |
| --- | --- |
| 1. Validar las entradas | En `parseInvoiceId`, comprueben tipo, longitud, formato y rango. El ID de factura debe ser un entero decimal entre 1 y 9999, sin cero inicial. Una entrada inválida devuelve `400` sin datos y sin cambios. |
| 2. Parametrizar la consulta · PS-03 | En `findInvoice`, mantengan el SQL constante con marcadores `?` y pasen el ID y el dueño por separado en `.get(id, principal)`. La prueba del repositorio comprueba ambos parámetros. La prueba HTTP verifica el `400` ante una entrada fuera del formato. |
| 3. Autorizar por objeto · PS-02 | Filtren por ID y por el dueño que el servidor asigna a la sesión. Ana recibe `200` y los campos públicos de su factura. Para un registro ajeno o inexistente, el estado y el cuerpo son el mismo `404` genérico. |
| 4. Permitir campos y manejar errores | En `parseProfileUpdate`, acepten un objeto JSON con solo `nombre`. Tras recortar los extremos, debe tener entre 1 y 60 caracteres y usar letras Unicode. Se permiten espacios, apóstrofos y guiones internos. Un campo extra devuelve `400` y el perfil conserva el rol y el nombre previos. Si el repositorio falla, la respuesta `500` contiene un mensaje genérico y una referencia UUID. En `logUnexpectedError`, registren esa referencia, la operación y un código operativo seguro, con un código genérico para fallos sin clasificar. |

### 3. Repetir la suite y la kata · 4 min

Ejecuten las mismas pruebas que al inicio, incluido el caso de borde que añadieron. Guarden el resultado final.

```powershell
$despuesApi = Join-Path $env:TEMP "sesion3-api-despues-$PID.txt"
npm.cmd --prefix 'demo/sesion 3' test 2>&1 | Tee-Object -FilePath $despuesApi
"Código de salida: $LASTEXITCODE"
"Evidencia final: $despuesApi"
```

El código de salida debe ser `0`. Reinicien el servidor y repitan la kata 4 para comprobar `200` en la factura de Ana.

### 4. Entregar la evidencia R-02 · 5 min

Valídenlo todo localmente. Cuando pasen los tres comandos, preparen el commit de la API y comprueben que el índice contiene solo los cambios del ejercicio. El hook vuelve a revisar el contenido preparado.

```powershell
npm.cmd --prefix 'demo/sesion 3' run build
npm.cmd --prefix 'demo/sesion 3' test
npm.cmd --prefix 'demo/sesion 3' run verify
git add -- 'demo/sesion 3/api-controls.js' 'demo/sesion 3/api.test.js'
git diff --cached --name-only
git commit -m 'Completar y probar los controles de la API del laboratorio'
git rev-parse HEAD
git push
```

Marquen el pull request como listo para revisión. En **Checks**, comprueben que pasen Gitleaks, la validación de código, las pruebas de API y la verificación de secretos. Adjunten a la entrega R-02 los resultados inicial y final de las pruebas, el SHA del commit de la API y el enlace al PR con sus checks. Incluyan las evidencias guardadas en el bloque de secretos.

<!-- Skills framework by: INDESAP SAS V1.0.0 -->
