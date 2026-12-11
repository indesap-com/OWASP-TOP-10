'use strict';

const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { mkdtempSync, realpathSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { basename, dirname, join } = require('node:path');
const { createInterface } = require('node:readline');

const ruleId = 'session3-training-marker';
const findingExitCode = 23;
const temporaryPrefix = 'owasp-sesion3-';

function trainingEntry() {
  return `TRAINING_MARKER=SESION3-DEMO-${randomBytes(12).toString('hex')}\n`;
}

function createFixture() {
  writeFileSync(join(__dirname, 'config.txt'), trainingEntry(), { flag: 'wx', mode: 0o600 });
  console.log('[Kata 1] config.txt contiene un marcador sintético. Su valor queda oculto.');
  console.log('[Kata 1] Agrégalo al índice e intenta el commit con el hook instalado.');
}

function runCurl(number, path, args, displayedArgs) {
  const curl = process.platform === 'win32' ? 'curl.exe' : 'curl';
  const url = `http://127.0.0.1:3133${path}`;
  console.log(`[Kata ${number}] ${curl} ${displayedArgs} ${url}`);
  const result = spawnSync(curl, [...args, '--max-time', '5', url], { encoding: 'utf8', timeout: 6_000 });
  if (result.status !== 0) {
    throw new Error(`No se pudo consultar ${path}. Comprueba que curl esté instalado y ejecuta npm start en otra terminal.`);
  }
  return result.stdout;
}

function parseResponse(body, path) {
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(`${path} debe devolver un objeto JSON.`);
  }
}

function checkHealth() {
  const path = '/health';
  const health = parseResponse(runCurl(2, path, ['-fsS'], '-fsS'), path);
  if (typeof health?.configured !== 'boolean' || Object.keys(health).length !== 1) {
    throw new Error('/health debe devolver únicamente configured (booleano).');
  }
  console.log(JSON.stringify({ configured: health.configured }));
}

function checkInvoice() {
  const path = '/invoices/1';
  const result = runCurl(4, path, ['-sS', '-w', '\n%{http_code}'], '-sS -w "\\n%{http_code}"');
  const separator = result.lastIndexOf('\n');
  const status = Number(result.slice(separator + 1));
  console.log(`HTTP ${status}`);
  const invoice = parseResponse(result.slice(0, separator), path);

  if (status === 503 && invoice?.error === 'Control pendiente') {
    console.log('Resultado inicial esperado: control pendiente. Ejecuta npm test para ver qué debes corregir.');
    return;
  }
  if (status !== 200 || invoice?.id !== 1 || !Number.isInteger(invoice.amountCents)
      || Object.keys(invoice).length !== 2) {
    throw new Error('La consulta propia debe devolver solo el ID y el importe de la factura ficticia.');
  }
  console.log(JSON.stringify({ id: invoice.id, amountCents: invoice.amountCents }));
}

function verifyHistory(repository) {
  const emptyConfig = join(repository, 'git-config-empty');
  writeFileSync(emptyConfig, '', { flag: 'wx' });
  const environment = Object.fromEntries(Object.entries(process.env).filter(
    ([name]) => !/^(GIT|GITLEAKS)_/i.test(name),
  ));
  Object.assign(environment, {
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: emptyConfig,
    GIT_AUTHOR_NAME: 'Laboratorio OWASP',
    GIT_AUTHOR_EMAIL: 'sesion3@example.invalid',
    GIT_COMMITTER_NAME: 'Laboratorio OWASP',
    GIT_COMMITTER_EMAIL: 'sesion3@example.invalid',
  });
  const options = { cwd: repository, env: environment, encoding: 'utf8', timeout: 30_000 };

  function git(...args) {
    const result = spawnSync('git', args, options);
    if (result.status !== 0) {
      throw new Error(`Falló git ${args[0]} (${result.error?.code ?? result.status}).`);
    }
    return result.stdout.trim();
  }

  git('init', '--quiet', '--template=');
  writeFileSync(join(repository, '.env'), trainingEntry(), { flag: 'wx', mode: 0o600 });
  git('add', '--', '.env');
  git('commit', '--quiet', '-m', 'Marcador sintético en laboratorio local');
  const simulatedLeakCommit = git('rev-parse', 'HEAD');
  console.log(`[Kata 3] Primer commit temporal con .env versionado (${simulatedLeakCommit}).`);

  writeFileSync(join(repository, '.gitignore'), '.env\n', { flag: 'wx' });
  git('rm', '--cached', '--quiet', '--', '.env');
  git('add', '--', '.gitignore');
  git('commit', '--quiet', '-m', 'Ignorar el archivo de entorno local');
  git('check-ignore', '--quiet', '--', '.env');
  if (git('ls-files', '--', '.env') || git('remote')) {
    throw new Error('El repositorio temporal no quedó aislado como se esperaba.');
  }
  console.log('[Kata 3] .env sigue en la carpeta temporal y Git lo ignora en el HEAD actual.');
  console.log('[Kata 3] Gitleaks examina el historial y oculta el valor en el reporte.');

  const result = spawnSync('gitleaks', [
    'git', '--redact=100', '--exit-code', String(findingExitCode),
    '--config', join(__dirname, '.gitleaks.toml'), '--enable-rule', ruleId,
    '--report-format', 'json', '--report-path=-', '.',
  ], options);
  if (result.status !== findingExitCode) {
    throw new Error(`Se esperaba un hallazgo de Gitleaks (${findingExitCode}). Resultado ${result.error?.code ?? result.status}.`);
  }
  const findings = JSON.parse(result.stdout);
  if (!findings.some((entry) => entry.RuleID === ruleId && entry.File === '.env'
      && entry.Commit === simulatedLeakCommit)) {
    throw new Error('El reporte no confirmó el hallazgo en .env del primer commit.');
  }
  console.log(`[Kata 3] Hallazgo confirmado. Regla ${ruleId}, archivo .env, commit ${simulatedLeakCommit}.`);
}

function history() {
  const temporaryRoot = realpathSync(tmpdir());
  const repository = realpathSync(mkdtempSync(join(temporaryRoot, temporaryPrefix)));
  if (dirname(repository) !== temporaryRoot || !basename(repository).startsWith(temporaryPrefix)) {
    throw new Error('La ruta del repositorio temporal está fuera de la ubicación esperada.');
  }
  try {
    verifyHistory(repository);
  } finally {
    rmSync(repository, { recursive: true, force: true });
  }
  console.log('[Kata 3] Repositorio temporal eliminado.');
}

const katas = [
  { number: '1', alias: 'fixture', label: 'Preparar el marcador para el commit', run: createFixture },
  { number: '2', alias: 'health', label: 'Consultar el estado con curl', run: checkHealth },
  { number: '3', alias: 'history', label: 'Escanear un historial temporal', run: history },
  { number: '4', alias: 'invoice', label: 'Consultar una factura propia con curl', run: checkInvoice },
];

async function selectKata() {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  console.log('Katas de detección de secretos');
  for (const { number, label } of katas) {
    console.log(`${number}. ${label}`);
  }
  console.log('0. Salir');
  terminal.setPrompt('Selecciona una kata: ');
  terminal.prompt();
  try {
    for await (const answer of terminal) {
      return answer.trim();
    }
    return '0';
  } finally {
    terminal.close();
  }
}

async function main() {
  const action = process.argv[2] ?? await selectKata();
  if (action === '0') {
    return;
  }
  const kata = katas.find(({ number, alias }) => action === number || action === alias);
  if (!kata) {
    throw new Error('Selecciona 1, 2, 3 o 4 con npm run kata -- <número>.');
  }
  kata.run();
}

main().catch(error => {
  console.error(error.code === 'EEXIST' ? 'La kata preservó el archivo existente.' : error.message);
  process.exitCode = 1;
});

// Skills framework by: INDESAP SAS V1.0.0
