# Sesión 3 · Detección de secretos antes del commit

**Laboratorio de 35 minutos en parejas.** Una persona ejecuta los comandos y la otra revisa qué se prepara para el commit y registra la evidencia. Cambien de rol al empezar la remediación.

La práctica usa marcadores sintéticos sin acceso a servicios. Gitleaks con `pre-commit` es el ejemplo de la guía. Yemerson confirma la herramienta para la sesión conforme a MDS-DEV-018-02, que admite `git-secrets`, TruffleHog o un equivalente.

## Preparación del facilitador · antes de iniciar el cronómetro

- Comparte la URL del repositorio de práctica con la rama `lab-secretos` publicada. En `indesap-com/OWASP-TOP-10`, la rama debe incluir `demo/sesion 3` y el workflow de la sesión como base limpia. Si el laboratorio ya está publicado bajo otra rama, crea `lab-secretos` desde esa base antes de que las parejas hagan fork. Comprueba que `config.js` conserve el ejercicio por resolver.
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

## 1. Clonar, instalar el hook y arrancar · 5 min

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

## 2. Provocar y registrar el bloqueo · 8 min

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

## 3. Remediar y comprobar la configuración · 12 min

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

## 4. Revisar un historial local · 7 min

```powershell
npm.cmd --prefix 'demo/sesion 3' run kata -- 3
```

En la consola, sigan la creación de un repositorio temporal sin remoto. La kata incorpora un marcador sintético en el primer commit, incorpora `.env` a `.gitignore` y lo retira del índice con `git rm --cached .env` en un segundo commit. El escaneo del historial todavía debe encontrar el marcador en el primer commit. Anoten la ruta y el SHA que muestra la salida redactada. El script limpia el repositorio temporal al terminar.

La versión de la guía usa `gitleaks git` con `--redact`. El comando correspondiente para la versión 8.18.4 del ejemplo original es `gitleaks detect --source . -v --redact`. [Comandos de Gitleaks 8.18.4](https://github.com/gitleaks/gitleaks/blob/v8.18.4/README.md#commands).

## 5. Publicar la remediación y entregar evidencia · 3 min

```powershell
git push -u origin HEAD
```

En el fork, abran un pull request con `lab-secretos` como rama base y la rama de la pareja como rama de comparación. En **Checks**, revisen el escaneo de Gitleaks y la verificación de la remediación cuando termine el workflow. Entreguen la captura del bloqueo, el SHA del commit de remediación, el SHA del hallazgo histórico y el enlace al pull request con el resultado de los checks. Mantengan los archivos `.env` y `config.txt` fuera de la entrega.

**Si el hallazgo fuera real**, repórtenlo al Cybersecurity Lead según POL-CIB-008. Bloqueen o revoquen la credencial expuesta y rótela. Cualquier limpieza del historial se coordina con el equipo responsable, porque pueden existir clones y otros registros con copias.

<!-- Skills framework by: INDESAP SAS V1.0.0 -->
