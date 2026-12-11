'use strict';

const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { mkdtempSync, realpathSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { basename, dirname, join } = require('node:path');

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
  console.log(`[Kata 2] Primer commit temporal con .env versionado (${simulatedLeakCommit}).`);

  writeFileSync(join(repository, '.gitignore'), '.env\n', { flag: 'wx' });
  git('rm', '--cached', '--quiet', '--', '.env');
  git('add', '--', '.gitignore');
  git('commit', '--quiet', '-m', 'Ignorar el archivo de entorno local');
  git('check-ignore', '--quiet', '--', '.env');
  if (git('ls-files', '--', '.env') || git('remote')) {
    throw new Error('El repositorio temporal no quedó aislado como se esperaba.');
  }
  console.log('[Kata 2] .env sigue en la carpeta temporal y Git lo ignora en el HEAD actual.');
  console.log('[Kata 2] Gitleaks examina el historial y oculta el valor en el reporte.');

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
  console.log(`[Kata 2] Hallazgo confirmado. Regla ${ruleId}, archivo .env, commit ${simulatedLeakCommit}.`);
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
  console.log('[Kata 2] Repositorio temporal eliminado.');
}

try {
  const action = process.argv[2];
  if (action === 'fixture') {
    createFixture();
  } else if (action === 'history') {
    history();
  } else {
    throw new Error('Usa node katas.js fixture o node katas.js history.');
  }
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'La kata preservó el archivo existente.' : error.message);
  process.exitCode = 1;
}

// Skills framework by: INDESAP SAS V1.0.0
