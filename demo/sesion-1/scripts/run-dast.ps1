# ==============================================================================
# Script PowerShell de Análisis Dinámico (DAST) con OWASP ZAP
# ==============================================================================

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = (Resolve-Path (Join-Path $ScriptDir "..")).Path
Set-Location $ProjectRoot

$ReportsDir = Join-Path $ProjectRoot "reports"
if (!(Test-Path $ReportsDir)) {
    New-Item -ItemType Directory -Path $ReportsDir | Out-Null
}

$TargetUrl = "http://localhost:3000"
$DockerTarget = "http://host.docker.internal:3000"

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host " 🌐 ANÁLISIS DINÁMICO DE SEGURIDAD (DAST) CON OWASP ZAP" -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "Objetivo: $TargetUrl"
Write-Host "-----------------------------------------------------------------"

# 1. Comprobar servidor
try {
    $res = Invoke-WebRequest -Uri "$TargetUrl/api/lab-data" -TimeoutSec 3 -UseBasicParsing -ErrorAction Stop
    Write-Host "[+] Servidor activo y respondiendo en $TargetUrl" -ForegroundColor Green
} catch {
    Write-Host "❌ ERROR: El servidor del laboratorio no está respondiendo en $TargetUrl" -ForegroundColor Red
    Write-Host "Por favor, inicia primero el monolito en otra terminal con: npm start"
    exit 1
}

$ReportHtml = "reports\zap-report.html"
$ReportJson = "reports\zap-report.json"

if (Get-Command docker -ErrorAction SilentlyContinue) {
    Write-Host "[+] Docker detectado. Ejecutando OWASP ZAP Baseline Scan oficial..." -ForegroundColor Green
    Write-Host "[*] Escaneando $DockerTarget..." -ForegroundColor Yellow

    docker run --rm -v "${ReportsDir}:/zap/wrk/:rw" -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t $DockerTarget -r "zap-report.html" -J "zap-report.json" -I
} else {
    Write-Host "❌ ERROR: Docker no está en ejecución ni en el PATH." -ForegroundColor Red
    Write-Host "Asegúrate de que Docker Desktop esté iniciado para ejecutar el contenedor oficial de OWASP ZAP."
    exit 1
}

Write-Host "`n=================================================================" -ForegroundColor Cyan
Write-Host "✅ Análisis DAST finalizado." -ForegroundColor Green
Write-Host "📄 Reporte visual HTML: $ReportHtml"
Write-Host "📊 Reporte JSON:        $ReportJson"
Write-Host "=================================================================" -ForegroundColor Cyan
