#!/usr/bin/env bash
set -u
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab_dir="$(cd "$script_dir/.." && pwd)"
required_missing=0
history_missing=0
if gitleaks version >/dev/null 2>&1; then echo 'gitleaks: available'; else echo 'gitleaks: missing (required for the pre-commit exercise)'; required_missing=1; fi
if git lfs version >/dev/null 2>&1; then echo 'git-lfs: available'; else echo 'git-lfs: missing (required course prerequisite; install it and run git lfs install)'; required_missing=1; fi
if git filter-repo --version >/dev/null 2>&1; then echo 'git-filter-repo: available'; else echo 'git-filter-repo: missing (optional history-rewrite exercise)'; history_missing=1; fi
if node "$script_dir/check-replacements.js" "$lab_dir/fixtures/reemplazos.txt"; then :; else exit 1; fi
if (( history_missing )); then
  echo 'Install from PowerShell with: winget install --id astral-sh.uv --exact'
  echo 'Then install the tool with: npm run install:history-tool'
  echo 'Fallback: complete the pre-commit exercise; the instructor demonstrates history cleanup in a prepared disposable repository.'
fi
if (( required_missing )); then echo 'Install the missing required prerequisites using the README; preflight does not install tools.'; exit 1; fi
exit 0
