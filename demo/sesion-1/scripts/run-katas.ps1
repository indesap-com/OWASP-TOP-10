# ==============================================================================
# Script PowerShell para Katas de Seguridad OWASP Top 10
# Uso:
#   .\scripts\run-katas.ps1          (Menú interactivo)
#   .\scripts\run-katas.ps1 1        (Ejecuta Kata 1)
#   .\scripts\run-katas.ps1 --verify (Auditoría de todas las Katas)
# ==============================================================================

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location (Join-Path $ScriptDir "..")

node katas.js $args
