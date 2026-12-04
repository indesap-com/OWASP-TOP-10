#!/usr/bin/env bash
set -euo pipefail
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab_dir="$(cd "$script_dir/.." && pwd)"
temp_root="${TMPDIR:-${TEMP:-/tmp}}"
temp_root="$(cd "$temp_root" && pwd)"
lab_id="owasp-s2-history-${RANDOM}-${RANDOM}"
bare="$temp_root/$lab_id-seed.git"
work="$temp_root/$lab_id-work"
practice="$temp_root/$lab_id-practice"
mkdir -p "$bare"
git init --bare -q "$bare"
printf '%s\n' 'OWASP_SESSION_2_DISPOSABLE_HISTORY_SEED' > "$bare/owasp-session-2-seed-marker"
git init -q "$work"
git -C "$work" config user.name 'OWASP Training'
git -C "$work" config user.email 'training@example.invalid'
git -C "$work" remote add origin "$bare"
cp "$lab_dir/fixtures/gitleaks-training.toml" "$work/.gitleaks-training.toml"
printf '%s\n' 'OWASP_SESSION_2_DISPOSABLE_HISTORY_LAB' > "$work/.owasp-session-2-lab-marker"
printf '%s\n' 'TRAINING_FAKE_AWS_ACCESS_KEY' > "$work/example.txt"
git -C "$work" add example.txt .gitleaks-training.toml .owasp-session-2-lab-marker
git -C "$work" commit -qm 'Add synthetic canary for history lab'
git -C "$work" push -q origin HEAD
git clone -q --no-local "$bare" "$practice"
cp "$lab_dir/fixtures/pre-commit-gitleaks.sh" "$practice/.git/hooks/pre-commit"
chmod +x "$practice/.git/hooks/pre-commit"
git -C "$practice" config user.name 'OWASP Training'
git -C "$practice" config user.email 'training@example.invalid'
git -C "$practice" config --local owasp.session2Seed "$bare"
echo "Disposable history practice repo: $practice"
echo "Temporary seed and build repo: $bare and $work"
echo 'Stage a synthetic TRAINING_FAKE_ canary and try to commit; the local pre-commit hook should block it.'
echo 'Only clean this marked temporary repository with clean-history-lab.sh.'
