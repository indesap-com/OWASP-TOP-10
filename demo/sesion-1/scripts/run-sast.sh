#!/usr/bin/env bash
# ==============================================================================
# Script de Análisis Estático de Código (SAST) con Semgrep
# Analiza el código de 'main.js' buscando vulnerabilidades OWASP Top 10 e ISO 27001
# ==============================================================================

set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$DIR"

mkdir -p reports

echo "================================================================="
echo " 🔍 INICIANDO ANÁLISIS ESTÁTICO DE CÓDIGO (SAST) CON SEMGREP"
echo "================================================================="
echo "Objetivo: main.js"
echo "Reglas: semgrep-rules.yml (OWASP Top 10 / ISO 27001)"
echo "-----------------------------------------------------------------"

OUTPUT_TXT="reports/sast-semgrep.txt"
OUTPUT_JSON="reports/sast-semgrep.json"

if command -v semgrep &> /dev/null; then
    echo "[+] Semgrep nativo detectado en el sistema."
    echo "[*] Ejecutando análisis..."
    semgrep scan --config semgrep-rules.yml main.js --text --output "$OUTPUT_TXT" || true
    semgrep scan --config semgrep-rules.yml main.js --json --output "$OUTPUT_JSON" || true
    cat "$OUTPUT_TXT"
elif command -v docker &> /dev/null; then
    echo "[+] Semgrep nativo no encontrado. Ejecutando mediante Docker (semgrep/semgrep)..."
    docker run --rm \
        -v "$DIR:/src" \
        semgrep/semgrep \
        semgrep scan --config /src/semgrep-rules.yml /src/main.js --text --output /src/reports/sast-semgrep.txt || true

    docker run --rm \
        -v "$DIR:/src" \
        semgrep/semgrep \
        semgrep scan --config /src/semgrep-rules.yml /src/main.js --json --output /src/reports/sast-semgrep.json || true

    if [ -f "$OUTPUT_TXT" ]; then
        cat "$OUTPUT_TXT"
    fi
else
    echo "❌ ERROR: No se encontró 'semgrep' ni 'docker' instalado."
    echo ""
    echo "Para ejecutar el análisis SAST tienes dos opciones:"
    echo "  1. Instalar Semgrep nativo con Python: pip install semgrep"
    echo "  2. O iniciar Docker Desktop en tu equipo."
    exit 1
fi

echo ""
echo "================================================================="
echo "✅ Análisis SAST completado."
echo "📄 Reporte de texto generado en: $OUTPUT_TXT"
echo "📊 Reporte JSON generado en:   $OUTPUT_JSON"
echo "================================================================="
