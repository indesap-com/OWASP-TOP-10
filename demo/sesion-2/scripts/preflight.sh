#!/usr/bin/env bash
set -u
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab_dir="$(cd "$script_dir/.." && pwd)"
missing=0
if gitleaks version >/dev/null 2>&1; then echo 'gitleaks: available'; else echo 'gitleaks: missing'; missing=1; fi
if git filter-repo --version >/dev/null 2>&1; then echo 'git-filter-repo: available'; else echo 'git-filter-repo: missing'; missing=1; fi
if node "$script_dir/check-replacements.js" "$lab_dir/fixtures/reemplazos.txt"; then :; else exit 1; fi
if (( missing )); then
  echo 'Fallback: complete the pre-commit exercise; the instructor demonstrates history cleanup in a prepared disposable repository.'
fi
exit 0
