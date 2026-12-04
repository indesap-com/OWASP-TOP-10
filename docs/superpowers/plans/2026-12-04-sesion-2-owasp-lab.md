# OWASP Top 10 — Sesión 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear un laboratorio autónomo de Sesión 2 en `demo/sesion-2` con un starter vulnerable, katas para remediarlo y ejercicios de cadena de suministro e integridad, preservando Sesión 1.

**Architecture:** App CommonJS/Express 5 con SQLite nativo y rutas `POST /login`, `GET /me`; `auth.js` concentra autenticación, `db.js` inicializa la base didáctica y `katas.js --verify` comprueba remediaciones con pruebas de comportamiento y configuración. Los ejemplos de workflow/manifiesto inseguros y el historial con canarios viven en fixtures desechables; un workflow de CI seguro valida solo Sesión 2.

**Tech Stack:** Node.js `>=22.13.0` (recomendado 24.x), Express 5, `node:sqlite`, `node:crypto` scrypt, `jsonwebtoken`, Node built-in test runner, Git Bash, Gitleaks y git-filter-repo.

**Spec:** `docs/superpowers/specs/2026-12-04-sesion-2-owasp-design.md`

## Global Constraints

- Crear archivos de laboratorio bajo `demo/sesion-2`; solo el workflow de CI va en `.github/workflows/session-2-lab.yml` en la raíz.
- No modificar `demo/sesion-1`, incluyendo los cambios locales existentes en `semgrep-rules.yml` y los reportes sin seguimiento.
- No poner secretos reales en el repo ni en `reemplazos.txt`; usar canarios con prefijo `TRAINING_FAKE_` y validar que cada línea cumpla ese formato.
- No ejecutar `git-filter-repo` ni otro rewrite sobre el repo del curso; el único destino permitido es el repo desechable marcado y preparado en `%TEMP%`.
- No activar ni ejecutar el fixture `curl | bash`; el workflow inseguro es material de análisis solamente.
- Mantener CommonJS y Express 5; usar SQL parametrizado; no agregar `lodash` ni dependencias con versión `*`.
- `package.json` y `package-lock.json` deben permitir `npm ci`; fijar versiones directas con `--save-exact` y acciones de GitHub por SHA completa.
- `npm run verify` evalúa el estado remediado: antes de remediar debe identificar katas pendientes y terminar con código distinto de cero.
- La práctica de contraseña usa scrypt con sal aleatoria única por usuario; documentar Argon2id como preferido por OWASP cuando el entorno permita usarlo sin fricción.
- El runtime requiere Node.js `>=22.13.0`, cuando `node:sqlite` deja de requerir la bandera experimental; mantener la nota de que SQLite sigue experimental en esa línea.
- El workflow activo no despliega ni instala scripts remotos; el flujo `curl | bash` permanece aislado en `fixtures/`.

## Review Focus

- **Email/contraseña malformados o con tipos distintos a string:** responder 400/401 genérico, sin excepción ni datos en logs. Test: `auth.test.js` cubre faltantes, arrays, objetos, email desconocido y clave incorrecta.
- **JWT sin Bearer, malformado, manipulado, expirado, issuer/audience incorrectos:** rechazar con 401; jamás confiar en `decode` ni en el rol del token. `katas --verify` prueba el app real; `katas.test.js` cubre el clasificador con respuestas simuladas para que `npm test` pase tanto antes como después de remediar.
- **Usuario borrado o rol cambiado tras emitir token:** `GET /me` obtiene identidad y rol actuales de SQLite y solo devuelve allowlist. Test: `auth.test.js` modifica la fila y verifica respuesta y autorización.
- **`JWT_SECRET` ausente o demasiado corto:** el servidor falla al iniciar, sin usar un secreto por defecto. Test: `startup.test.js` comprueba fallo cerrado.
- **`reemplazos.txt` con valor real, formato inválido o rewrite fuera del fixture:** preflight falla antes de editar historia. Test: `history-lab.test.js` comprueba prefijo ficticio, destino marcado bajo `%TEMP%`, y rechazo de cualquier otro repo.
- **Gitleaks o git-filter-repo faltante en Git Bash:** preflight informa qué herramienta falta y la guía deriva al ejercicio de pre-commit y demostración del instructor, sin instalar ni reescribir el repo del curso. Test: `preflight.test.js` cubre disponibilidad individual y fallback.

---

### Task 1: Scaffold the isolated Session 2 app and functional baseline

**Files:**
- Create: `demo/sesion-2/package.json`
- Create: `demo/sesion-2/package-lock.json`
- Create: `demo/sesion-2/.gitignore`
- Create: `demo/sesion-2/.env.example`
- Create: `demo/sesion-2/main.js`
- Create: `demo/sesion-2/db.js`
- Create: `demo/sesion-2/auth.js`
- Create: `demo/sesion-2/test/helpers/lab-db.js`
- Create: `demo/sesion-2/test/auth.test.js`
- Create: `demo/sesion-2/test/errors.test.js`
- Create: `demo/sesion-2/test/startup.test.js`

**Interfaces:**
- `createApp({ db, jwtSecret, logger = console }) -> express.Application` in `main.js`; tests inject an in-memory `DatabaseSync` and a logger spy.
- `createAuthRouter({ db, jwtSecret, logger }) -> express.Router` in `auth.js`.
- `createLabDatabase({ path }) -> DatabaseSync` in `db.js`; default runtime path is `demo/sesion-2/data/lab.sqlite`, ignored by Git.
- `getUserByEmail(db, email) -> user | undefined` uses a prepared SQLite statement.

- [ ] **Step 1: Create the valid dependency manifest and lockfile**

  In `demo/sesion-2`, create a minimal CommonJS `package.json` with `start` and `test` scripts, then add Express 5 and `jsonwebtoken` as exact direct dependencies using `npm install --save-exact express@5 jsonwebtoken`. Expected: valid JSON and a coherent `package-lock.json`; no `expresss`, wildcard version or lodash.

- [ ] **Step 2: Write failing route/startup tests**

  Run `npm ci`, then add `test/helpers/lab-db.js` with an in-memory SQLite schema and synthetic seed data plus the test files. In `test/auth.test.js`, assert a seeded synthetic account can log in, invalid credentials receive the same generic 401 body, missing/array/object credentials are rejected with a client error, and a request with no Bearer header is rejected by `/me`. In `test/errors.test.js`, assert thrown internal errors return a generic response and private details go only to the injected process logger. In `test/startup.test.js`, assert server creation rejects an absent or short `JWT_SECRET`. The test-lab demonstration of forged-token acceptance belongs to Task 2 because the starter intentionally uses `jwt.decode`.

- [ ] **Step 3: Run the new tests to confirm the route scaffold is missing**

  Run in `demo/sesion-2`: `node --test test/auth.test.js test/errors.test.js test/startup.test.js`.
  Expected: FAIL because `createApp`, the database module and auth routes do not exist; dependency resolution succeeds.

- [ ] **Step 4: Create the local-only app and vulnerable teaching baseline**

  In `db.js`, create synthetic users and prepared-query helpers. In `auth.js`, validate that email and password are strings, then implement the starter defects for the exercise: log the submitted password, use unsalted SHA-256 for the seeded lab password, and decode `/me` tokens without verification. Sign tokens with the injected environment secret; never hardcode a real secret. `main.js` builds the app, uses a generic error response with details sent only to the injected internal logger, and starts the app only when run directly.

- [ ] **Step 5: Run tests and install from the lockfile**

  Run: `npm ci` then `node --test test/auth.test.js test/errors.test.js test/startup.test.js`.
  Expected: PASS for functional login/startup; the vulnerable behaviors remain clearly isolated for katas.

- [ ] **Step 6: Commit the Session 2 scaffold only**

  Stage only `demo/sesion-2/`; confirm `git status --short -- demo/sesion-1` is unchanged before committing.

### Task 2: Add exploit demonstrations and remediation katas

**Files:**
- Create: `demo/sesion-2/test/lab-demo.test.js`
- Create: `demo/sesion-2/test/katas.test.js`
- Create: `demo/sesion-2/test/logging.test.js`
- Create: `demo/sesion-2/test-lab.js`
- Create: `demo/sesion-2/katas.js`
- Modify: `demo/sesion-2/package.json`
- Modify: `demo/sesion-2/auth.js`
- Modify: `demo/sesion-2/db.js`

**Interfaces:**
- `hashPassword(password, { salt? } = {}) -> Promise<{ salt, hash, params }>` and `verifyPassword(password, record) -> Promise<boolean>` in `auth.js`; starter implementation uses fast SHA-256, remediation replaces it with scrypt (`N=131072`, `r=8`, `p=1`, 64-byte key, sufficient `maxmem`) and compares derived keys with `crypto.timingSafeEqual`.
- `runVerifyAll({ appFactory, dbFactory, repoRoot }) -> Promise<{ passed, total, failures }>` in `katas.js`; `--verify` starts a temporary in-process app with a logger spy, runs HTTP/config probes, closes it, and returns exit code 1 until every remediation passes.
- Katas verify in code/config or by HTTP behavior; no grader depends on a single exact source-code spelling.

- [ ] **Step 1: Write tests for the vulnerability demonstrations and grading contract**

  Test the lab probe classifier with mocked vulnerable, protected and unexpected responses so its tests keep passing after participants remediate the app. Assert `runVerifyAll` reports pending controls and a non-zero CLI status on the starter. Use a logger spy in test doubles to verify the detector fails for events containing the synthetic password and passes for sanitized events; do not make `npm test` depend on the app staying vulnerable.

- [ ] **Step 2: Run the tests and confirm the kata runner is absent**

  Run: `node --test test/lab-demo.test.js test/katas.test.js test/logging.test.js`.
  Expected: FAIL because `test-lab.js` and `katas.js` are not yet implemented.

- [ ] **Step 3: Implement the six topic checks**

  Add katas for A06 design decisions, A04 password storage, A07 authentication/JWT, A03 dependency/workflow integrity, A08 secret/history integrity and A09 safe logging/errors. Use a captured logger for behavior checks, JWTs with test-only keys, and repository fixtures for static checks. Make the secure expectations explicit: no password/token in logs, scrypt with per-user random salt, JWT `verify` allowlisted to HS256 with issuer/audience/expiry, DB-sourced role and `/me` field allowlist, generic errors, and current package/workflow controls.

- [ ] **Step 4: Add regression tests for key failures and passing remediations**

  Extend probe-runner unit tests with simulated responses for tampered/expired/wrong-issuer/wrong-audience JWTs, unequal/same bad-credential responses, repeated salts, sensitive log events and unexpected `/me` fields. Assert `runVerifyAll` returns pass only when every simulated security probe passes. The live CLI separately tests the actual app state; keep `npm test` green on both the vulnerable starter and a remediated learner copy.

- [ ] **Step 5: Verify the teaching baseline and grader behavior**

  Run: `npm test` and `npm run verify` in `demo/sesion-2`.
  Expected: functional tests pass; the initial kata summary identifies outstanding remediations, returns a non-zero exit status, and does not print any real secret. Unit tests inject mock secure probe results to prove the grader reaches 100% only when every probe passes.

- [ ] **Step 6: Commit kata and test harness files**

  Stage only files under `demo/sesion-2/`; confirm no Session 1 file appears in the staged diff.

### Task 3: Add dependency, workflow and software-integrity fixtures

**Files:**
- Create: `demo/sesion-2/fixtures/package-vulnerable.json`
- Create: `demo/sesion-2/fixtures/deploy-vulnerable.yml`
- Create: `demo/sesion-2/fixtures/deploy-hardened.yml`
- Create: `demo/sesion-2/test/supply-chain.test.js`
- Create: `.github/workflows/session-2-lab.yml`
- Modify: `demo/sesion-2/package.json`
- Modify: `demo/sesion-2/package-lock.json`

**Interfaces:**
- Active workflow: path-filter to `demo/sesion-2/**` and `.github/workflows/session-2-lab.yml`; steps use full-SHA-pinned checkout/setup-node actions, Node 24, `npm ci`, `npm test`. It does not deploy or run `npm run verify` against the intentionally vulnerable starter.
- Vulnerable manifest and `curl | bash` workflow remain inert fixtures and are never referenced by CI.

- [ ] **Step 1: Write structural supply-chain tests**

  In `supply-chain.test.js`, assert the executable manifest has no `expresss`, no wildcard dependency, includes a matching lockfile and omits unused lodash; assert active workflow contains `npm ci`, full 40-character action SHAs and no remote-shell pipeline; assert the vulnerable workflow is only under `fixtures/` and is not an active workflow.

- [ ] **Step 2: Run tests to confirm the supply-chain fixtures and workflow are absent**

  Run: `node --test test/supply-chain.test.js`.
  Expected: FAIL because the required fixtures and workflow do not exist yet.

- [ ] **Step 3: Add the safe package/workflow materials**

  Keep the root manifest valid with exact direct versions and `package-lock.json`; put the `expresss`/`*` example only in the inert fixture. Add an active root workflow using verified immutable action SHAs, path filters, `npm ci` and `npm test`; it must have no deploy target and must not pipe network content into a shell. Add a hardened workflow fixture explaining the safe replacement.

- [ ] **Step 4: Run dependency and structural checks**

  Run in `demo/sesion-2`: `npm ci`, `npm test`, and `node --test test/supply-chain.test.js`.
  Expected: PASS; no install depends on the intentionally invalid fixture.

- [ ] **Step 5: Commit Session 2 supply-chain files only**

  Stage the two fixture/workflow paths and `demo/sesion-2/package*.json`; confirm the staged diff excludes Session 1 changes.

### Task 4: Add Gitleaks pre-commit and disposable history exercise

**Files:**
- Create: `demo/sesion-2/fixtures/reemplazos.txt`
- Create: `demo/sesion-2/fixtures/gitleaks-training.toml`
- Create: `demo/sesion-2/fixtures/pre-commit-gitleaks.sh`
- Create: `demo/sesion-2/scripts/preflight.sh`
- Create: `demo/sesion-2/scripts/check-replacements.js`
- Create: `demo/sesion-2/scripts/prepare-history-lab.sh`
- Create: `demo/sesion-2/scripts/clean-history-lab.sh`
- Create: `demo/sesion-2/test/preflight.test.js`
- Create: `demo/sesion-2/test/history-lab.test.js`
- Modify: `demo/sesion-2/package.json`

**Interfaces:**
- `scripts/check-replacements.js <path> -> exit 0 | non-zero`; every non-comment expression must match the documented `TRAINING_FAKE_...==>TRAINING_FAKE_REDACTED` pattern.
- `scripts/preflight.sh` independently checks `gitleaks version` and `git filter-repo --version`, then runs the replacement-file validator in Git Bash; it reports both tool states and fallback instructions without installing tools.
- `scripts/prepare-history-lab.sh -> temporary practice-repo path`; it builds a canary-only history and marker beneath `"$TMPDIR"`/`"$TEMP"`.
- `scripts/clean-history-lab.sh <practice-repo> -> rewrites only if a fixed lab marker exists, resolved path is under the OS temp directory, and the configured clone remote points to the local fixture bare repo. It runs `git filter-repo --replace-text` without `--force`, then verifies the canary is absent from all refs.

- [ ] **Step 1: Write tests for fake-only replacements and rewrite safety guards**

  Assert the committed replacement file contains only `TRAINING_FAKE_` canaries and fake redaction values; assert malformed lines or non-fake values fail. Mock shell calls to assert cleanup refuses the course repo, a missing marker, any path outside `%TEMP%`, or a non-local remote.

- [ ] **Step 2: Run tests to confirm the preflight and practice scripts are absent**

  Run: `node --test test/preflight.test.js test/history-lab.test.js`.
  Expected: FAIL because the scripts and fake replacement fixture are not present yet.

- [ ] **Step 3: Implement the Git Bash preflight and Gitleaks hook**

  Preflight checks `gitleaks version` and `git filter-repo --version`; do not install either tool. The hook scans staged changes with current Gitleaks syntax, `gitleaks git --config .gitleaks-training.toml --pre-commit --staged`, and blocks a commit when a finding exists. `gitleaks-training.toml` defines one lab-only rule for the fake canary format and is copied only into the disposable repo. The replacement validator rejects any line outside the synthetic marker format.

- [ ] **Step 4: Prepare and guard the temporary history repo**

  Build a local bare seed repo with one committed fake canary and a fresh clone under the OS temp directory. Copy the lab-only Gitleaks config, mark the clone, and install the pre-commit hook only into that clone; then stage a second synthetic canary and demonstrate that the hook blocks its commit. `clean-history-lab.sh` validates the marker and local-only origin before invoking filter-repo with `reemplazos.txt`; after rewriting, verify with `git log -S` that the historical canary is gone. Never run this script on the course repo.

- [ ] **Step 5: Verify normal and missing-tool flows**

  Run from Git Bash: `bash scripts/preflight.sh`, `bash scripts/prepare-history-lab.sh`, then `bash scripts/clean-history-lab.sh <printed-temp-path>` when `git filter-repo --version` succeeds. If it is missing, run the pre-commit exercise and use the instructor's prepared disposable repo for the history-cleanup demonstration; do not install software during class. Expected: `reemplazos.txt` validator passes, fake canary is blocked at pre-commit, and the disposable repo has no canary after rewrite.

- [ ] **Step 6: Commit only the fixtures and guarded practice scripts**

  Confirm the practice `.git` directory was generated under the OS temp location and is not staged. Stage only listed fixture/script/test files.

### Task 5: Write the learner and instructor runbook; perform acceptance review

**Files:**
- Create: `demo/sesion-2/readme.md`
- Modify: `demo/sesion-2/package.json`
- Modify: `demo/sesion-2/katas.js`
- Create: `demo/sesion-2/test/acceptance.test.js`

**Interfaces:**
- README is the single session handout: setup, `npm ci`, `.env.example`, startup, demo credentials (synthetic), route examples, kata order, tool preflight, safe history exercise, fallback, and teardown of the temporary repo.
- Package scripts: `start` (`node --env-file=.env main.js`), `test`, `katas`, `verify`, `preflight`, `prepare:history-lab`, `clean:history-lab`.

- [ ] **Step 1: Write acceptance tests for documented commands and file-safety boundaries**

  Assert every documented npm script exists; assert README identifies Node `>=22.13.0`, Git Bash commands exactly, a fake-only replacement file and fallback; assert no step directs students to rewrite the course repo or execute the vulnerable workflow fixture.

- [ ] **Step 2: Run acceptance tests to confirm the runbook is missing**

  Run: `node --test test/acceptance.test.js`.
  Expected: FAIL because README and final script mappings are not yet complete.

- [ ] **Step 3: Complete README, instructor fallback and package scripts**

  Document exact lesson flow across design, crypto, authentication, supply chain, integrity and logging. Explain the intentionally vulnerable starting point and how to run katas after each remediation. Include the fallback: if a participant lacks git-filter-repo, complete pre-commit and watch the instructor demonstrate cleanup in the prepared throwaway repo. State that no real credentials or deployment are used.

- [ ] **Step 4: Run acceptance checks from clean-install state**

  Run: `npm ci`, `npm test`, `npm run verify` (expected non-zero on untouched vulnerable baseline with outstanding katas), `node --test test/acceptance.test.js`, then review `git status --short -- demo/sesion-1`.
  Expected: functional/fixture tests pass; the verifier accurately reports pending katas; no Session 1 file changed.

- [ ] **Step 5: Commit runbook and acceptance coverage**

  Stage only `demo/sesion-2/` and `.github/workflows/session-2-lab.yml`; confirm pre-existing `demo/sesion-1/semgrep-rules.yml` and reports are not in the staged diff.

## Final verification checklist

- From `demo/sesion-2`, run `npm ci` and `npm test` on Node 24; also confirm Node `>=22.13.0` is the documented floor for the SQLite module.
- Start the lab with a test-only `JWT_SECRET`; verify `POST /login` works with synthetic account data and `/me` fails closed for tampered/expired tokens after remediations.
- Before remediation, run `npm run verify` and confirm it reports pending katas with a non-zero exit status; after applying each kata, confirm all six topic checks pass.
- From Git Bash, run `gitleaks version` and `git filter-repo --version`; validate `reemplazos.txt`; block a staged fake canary at pre-commit; demonstrate history rewrite only in the marked temp repo.
- If `git-filter-repo` is absent on a participant machine, skip install and rewriting there; complete pre-commit and instructor demo using the prepared disposable repo.
- Confirm active CI is path-scoped, all actions use full commit SHAs, `npm ci` is used and no remote script is piped to a shell.
- Confirm `git status --short -- demo/sesion-1` shows only the pre-existing user changes and that no `demo/sesion-2` script or workflow touched the V1.

## Sources used for exact requirements

- OWASP Top 10:2025: https://top10.owasp.org/
- OWASP Password Storage: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP JWT: https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html
- Node.js SQLite (22.13): https://nodejs.org/download/release/v22.13.0/docs/api/sqlite.html
- Gitleaks pre-commit and staged scan: https://github.com/gitleaks/gitleaks#pre-commit
- git-filter-repo `--replace-text` and safety: https://github.com/newren/git-filter-repo/blob/main/Documentation/git-filter-repo.txt
