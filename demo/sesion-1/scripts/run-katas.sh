#!/usr/bin/env bash
# ==============================================================================
# Script de ejecución de Katas de Seguridad OWASP Top 10 por Consola
# Uso:
#   ./scripts/run-katas.sh          (Abre el menú interactivo)
#   ./scripts/run-katas.sh 1        (Ejecuta la Kata 1)
#   ./scripts/run-katas.sh --verify (Evalúa el estado de todas las Katas)
# ==============================================================================

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$DIR"

if ! command -v node &> /dev/null; then
    echo "❌ Node.js no está instalado o no se encuentra en el PATH."
    exit 1
fi

node katas.js "$@"
