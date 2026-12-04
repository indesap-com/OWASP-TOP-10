#!/usr/bin/env bash
set -euo pipefail
gitleaks git --config .gitleaks-training.toml --pre-commit --staged
