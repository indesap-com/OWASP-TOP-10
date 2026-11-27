#!/usr/bin/env bash
# ==============================================================================
# Script de Análisis Dinámico de Seguridad (DAST) con OWASP ZAP (Zed Attack Proxy)
# Escanea en caliente los endpoints de http://localhost:3000
# ==============================================================================

set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$DIR"

mkdir -p reports

TARGET_URL="http://localhost:3000"
DOCKER_TARGET="http://host.docker.internal:3000"

echo "================================================================="
echo " 🌐 INICIANDO ANÁLISIS DINÁMICO DE SEGURIDAD (DAST) CON OWASP ZAP"
echo "================================================================="
echo "Objetivo local: $TARGET_URL"
echo "-----------------------------------------------------------------"

# 1. Verificar si el monolito está respondiendo
echo "[*] Comprobando disponibilidad del servidor monolito..."
if ! curl -s --max-time 3 "$TARGET_URL/api/lab-data" > /dev/null; then
    echo "❌ ERROR: El servidor del laboratorio no está respondiendo en $TARGET_URL"
    echo "Por favor, inicia primero el monolito en otra terminal con:"
    echo "   npm start"
    exit 1
fi
echo "[+] Servidor activo y respondiendo."

REPORT_HTML="reports/zap-report.html"
REPORT_JSON="reports/zap-report.json"

# 2. Ejecución mediante Docker (ghcr.io/zaproxy/zaproxy:stable)
if command -v docker &> /dev/null; then
    echo "[+] Docker detectado. Ejecutando OWASP ZAP Baseline Scan oficial..."
    echo "[*] Descargando/usando imagen ghcr.io/zaproxy/zaproxy:stable..."
    echo "[*] Escaneando $DOCKER_TARGET..."

    # zap-baseline.py realiza el crawling pasivo y análisis de cabeceras, rutas y configuraciones
    docker run --rm \
        -v "$DIR/reports:/zap/wrk/:rw" \
        -t ghcr.io/zaproxy/zaproxy:stable \
        zap-baseline.py \
        -t "$DOCKER_TARGET" \
        -r "zap-report.html" \
        -J "zap-report.json" \
        -I || true

elif command -v zap-baseline.py &> /dev/null; then
    echo "[+] zap-baseline.py nativo detectado."
    zap-baseline.py -t "$TARGET_URL" -r "$DIR/$REPORT_HTML" -J "$DIR/$REPORT_JSON" -I || true
else
    echo "❌ ERROR: No se encontró Docker ni zap-baseline.py instalado."
    echo ""
    echo "Para ejecutar el escaneo dinámico DAST con OWASP ZAP:"
    echo "  1. Inicia Docker Desktop en tu equipo (Recomendado)."
    echo "  2. O descarga OWASP ZAP desde https://www.zaproxy.org/ e instala zap-cli."
    exit 1
fi

echo ""
echo "================================================================="
echo "✅ Análisis DAST con OWASP ZAP finalizado."
if [ -f "$REPORT_HTML" ]; then
    echo "📄 Reporte visual HTML: $REPORT_HTML"
fi
if [ -f "$REPORT_JSON" ]; then
    echo "📊 Reporte de datos JSON: $REPORT_JSON"
fi
echo "================================================================="
