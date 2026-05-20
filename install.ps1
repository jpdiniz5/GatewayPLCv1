# PLC Gateway - Install Script (Windows)
# Run as Administrator

param(
    [switch]$SkipVenv,
    [switch]$SkipFrontend,
    [switch]$SkipDB
)

$ErrorActionPreference = "Stop"
$BASE = $PSScriptRoot

Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "  PLC Gateway - Instalacao" -ForegroundColor Cyan
Write-Host "  Desenvolvido por: Joao Paulo Diniz" -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host ""

# --- Backend Setup ---
Write-Host "[1/4] Configurando Backend Python..." -ForegroundColor Yellow

Set-Location "$BASE\backend"

if (-not $SkipVenv) {
    if (Test-Path ".venv") {
        Write-Host "  .venv ja existe, pulando criacao"
    } else {
        Write-Host "  Criando ambiente virtual Python..."
        python -m venv .venv
    }

    Write-Host "  Instalando dependencias Python..."
    & ".venv\Scripts\pip.exe" install --upgrade pip --quiet
    & ".venv\Scripts\pip.exe" install -r requirements.txt
    Write-Host "  Backend OK" -ForegroundColor Green
}

# --- .env Setup ---
Write-Host "[2/4] Configurando variaveis de ambiente..." -ForegroundColor Yellow
if (-not (Test-Path "$BASE\backend\.env")) {
    Copy-Item "$BASE\backend\.env.example" "$BASE\backend\.env"
    Write-Host "  .env criado a partir de .env.example" -ForegroundColor Green
    Write-Host "  IMPORTANTE: Edite o arquivo backend\.env com suas configuracoes!" -ForegroundColor Red
} else {
    Write-Host "  .env ja existe, pulando"
}

# --- Frontend Setup ---
if (-not $SkipFrontend) {
    Write-Host "[3/4] Configurando Frontend React..." -ForegroundColor Yellow
    Set-Location "$BASE\frontend"

    if (Get-Command npm -ErrorAction SilentlyContinue) {
        Write-Host "  Instalando dependencias npm..."
        npm install --silent
        Write-Host "  Frontend OK" -ForegroundColor Green
    } else {
        Write-Host "  AVISO: npm nao encontrado. Instale Node.js 20+ e execute: cd frontend && npm install" -ForegroundColor Red
    }
}

# --- Database Setup ---
if (-not $SkipDB) {
    Write-Host "[4/4] Configurando Banco de Dados..." -ForegroundColor Yellow
    Write-Host "  Para usar MySQL local, certifique-se de que o MySQL esta rodando e"
    Write-Host "  ajuste as variaveis DB_* no arquivo backend\.env"
    Write-Host "  O banco sera criado automaticamente na primeira execucao."
}

# --- Summary ---
Write-Host ""
Write-Host "=============================================" -ForegroundColor Green
Write-Host "  Instalacao concluida!" -ForegroundColor Green
Write-Host "=============================================" -ForegroundColor Green
Write-Host ""
Write-Host "Para iniciar o sistema:" -ForegroundColor Cyan
Write-Host ""
Write-Host "  1. Backend (Terminal 1):" -ForegroundColor White
Write-Host "     cd backend" -ForegroundColor Gray
Write-Host "     .\.venv\Scripts\python.exe main.py" -ForegroundColor Gray
Write-Host ""
Write-Host "  2. Frontend (Terminal 2):" -ForegroundColor White
Write-Host "     cd frontend" -ForegroundColor Gray
Write-Host "     npm run dev" -ForegroundColor Gray
Write-Host ""
Write-Host "  3. Acesse: http://localhost:3000" -ForegroundColor White
Write-Host "     Login: admin / admin123" -ForegroundColor White
Write-Host ""
Write-Host "  4. API Docs: http://localhost:8000/docs" -ForegroundColor White
Write-Host ""

Set-Location $BASE
