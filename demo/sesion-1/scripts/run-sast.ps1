# ==============================================================================
# Script PowerShell de Analisis Estatico de Codigo (SAST) con Semgrep
# ==============================================================================

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = (Resolve-Path (Join-Path $ScriptDir "..")).Path
Set-Location $ProjectRoot

if (!(Test-Path "reports")) {
    New-Item -ItemType Directory -Path "reports" | Out-Null
}

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host " [SAST] ANALISIS ESTATICO DE CODIGO CON SEMGREP" -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "Objetivo: main.js"
Write-Host "Reglas: semgrep-rules.yml (OWASP Top 10)"
Write-Host "-----------------------------------------------------------------"

$OutputTxt = "reports\sast-semgrep.txt"
$OutputJson = "reports\sast-semgrep.json"

if (Get-Command semgrep -ErrorAction SilentlyContinue) {
    Write-Host "[+] Semgrep nativo detectado en el PATH." -ForegroundColor Green
    semgrep scan --config semgrep-rules.yml main.js --text --output $OutputTxt
    semgrep scan --config semgrep-rules.yml main.js --json --output $OutputJson
    Get-Content $OutputTxt
} elseif (Get-Command docker -ErrorAction SilentlyContinue) {
    docker info *>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[!] ERROR: Docker esta instalado pero Docker Desktop no esta iniciado." -ForegroundColor Red
        Write-Host "Por favor, abre Docker Desktop, espera a que el motor este listo y vuelve a intentarlo." -ForegroundColor Yellow
        exit 1
    }
    Write-Host "[+] Semgrep nativo no encontrado. Ejecutando mediante Docker (semgrep/semgrep)..." -ForegroundColor Yellow
    docker run --rm -v "${ProjectRoot}:/src" semgrep/semgrep semgrep scan --config /src/semgrep-rules.yml /src/main.js --text --output "/src/reports/sast-semgrep.txt"
    docker run --rm -v "${ProjectRoot}:/src" semgrep/semgrep semgrep scan --config /src/semgrep-rules.yml /src/main.js --json --output "/src/reports/sast-semgrep.json"
    if (Test-Path $OutputTxt) {
        Get-Content $OutputTxt
    }
} else {
    Write-Host "[!] ERROR: No se encontro 'semgrep' ni 'docker' instalado." -ForegroundColor Red
    Write-Host "Instala Semgrep con: pip install semgrep, o ejecuta Docker Desktop."
    exit 1
}

Write-Host "`n=================================================================" -ForegroundColor Cyan
Write-Host "[OK] Analisis SAST completado." -ForegroundColor Green
Write-Host "Reporte de texto: $OutputTxt"
Write-Host "Reporte JSON:     $OutputJson"
Write-Host "=================================================================" -ForegroundColor Cyan
