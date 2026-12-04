#!/usr/bin/env bash
set -euo pipefail
practice="${1:-}"
if [[ -z "$practice" ]]; then echo 'Usage: bash scripts/clean-history-lab.sh <temporary-practice-repo>' >&2; exit 2; fi
resolved="$(cd "$practice" 2>/dev/null && pwd -P)" || { echo 'Practice repository does not exist.' >&2; exit 1; }
temp_root="${TMPDIR:-${TEMP:-/tmp}}"; temp_root="$(cd "$temp_root" && pwd -P)"
case "$resolved/" in "$temp_root"/*/) ;; *) echo 'Refusing history rewrite outside the OS temporary directory.' >&2; exit 1;; esac
[[ -f "$resolved/.owasp-session-2-lab-marker" ]] || { echo 'Refusing: disposable lab marker is missing.' >&2; exit 1; }
[[ "$(cat "$resolved/.owasp-session-2-lab-marker")" == 'OWASP_SESSION_2_DISPOSABLE_HISTORY_LAB' ]] || { echo 'Refusing: lab marker is invalid.' >&2; exit 1; }
origin="$(git -C "$resolved" remote get-url origin 2>/dev/null || true)"
seed="$(git -C "$resolved" config --local --get owasp.session2Seed || true)"
[[ -n "$seed" && "$origin" == "$seed" && -d "$seed" ]] || { echo 'Refusing: origin is not the configured local disposable seed repository.' >&2; exit 1; }
node "$(dirname "${BASH_SOURCE[0]}")/history-lab-guard.js" "$resolved" "$temp_root" "$seed"
lab_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
node "$lab_dir/scripts/check-replacements.js" "$lab_dir/fixtures/reemplazos.txt"
git -C "$resolved" filter-repo --replace-text "$lab_dir/fixtures/reemplazos.txt"
if git -C "$resolved" log --all -S 'TRAINING_FAKE_AWS_ACCESS_KEY' --format='%H' | grep -q .; then echo 'Canary remains in rewritten history.' >&2; exit 1; fi
echo 'Disposable repository history cleaned and verified.'
