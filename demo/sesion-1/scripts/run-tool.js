#!/usr/bin/env node

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const tool = process.argv[2]; // 'sast' o 'dast'
if (!['sast', 'dast'].includes(tool)) {
  console.error('Uso: node scripts/run-tool.js <sast|dast>');
  process.exit(1);
}

const projectRoot = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';

let cmd, args;
if (isWindows) {
  cmd = 'powershell.exe';
  args = [
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    path.join(__dirname, `run-${tool}.ps1`)
  ];
} else {
  cmd = 'bash';
  args = [path.join(__dirname, `run-${tool}.sh`)];
}

const result = spawnSync(cmd, args, {
  cwd: projectRoot,
  stdio: 'inherit'
});

process.exit(result.status ?? 1);
