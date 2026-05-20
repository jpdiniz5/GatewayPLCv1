# PLC Gateway - Start Script (Windows)
# Starts backend and frontend in separate windows

$BASE = $PSScriptRoot

Write-Host "Iniciando PLC Gateway..." -ForegroundColor Cyan

# Start Backend
Start-Process powershell -ArgumentList "-NoExit", "-Command", "
    Set-Location '$BASE\backend';
    Write-Host 'Iniciando Backend PLC Gateway...' -ForegroundColor Cyan;
    & '.\.venv\Scripts\python.exe' main.py
" -WindowStyle Normal

Start-Sleep -Seconds 2

# Start Frontend
Start-Process powershell -ArgumentList "-NoExit", "-Command", "
    Set-Location '$BASE\frontend';
    Write-Host 'Iniciando Frontend PLC Gateway...' -ForegroundColor Cyan;
    npm run dev
" -WindowStyle Normal

Write-Host ""
Write-Host "Sistema iniciado!" -ForegroundColor Green
Write-Host "Backend: http://localhost:8000" -ForegroundColor White
Write-Host "Frontend: http://localhost:3000" -ForegroundColor White
Write-Host "API Docs: http://localhost:8000/docs" -ForegroundColor White
