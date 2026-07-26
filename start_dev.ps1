# Command BMS — Local Development Launcher
# Usage: Right-click → Run with PowerShell, or: powershell -ExecutionPolicy Bypass -File start_dev.ps1

Write-Host ""
Write-Host "  ╔══════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "  ║     Command BMS — Starting...    ║" -ForegroundColor Cyan
Write-Host "  ╚══════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Load .env variables
$envFile = Join-Path $PSScriptRoot ".env"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
            [System.Environment]::SetEnvironmentVariable($Matches[1].Trim(), $Matches[2].Trim(), "Process")
        }
    }
    Write-Host "[OK] Loaded .env" -ForegroundColor Green
}

# -------------------------------------------------------------------
# 1. Start Backend (FastAPI + Uvicorn)
# -------------------------------------------------------------------
Write-Host "[>>] Starting Backend on port $env:API_PORT..." -ForegroundColor Yellow

$backendDir = Join-Path $PSScriptRoot "backend"
$venvPython = Join-Path $backendDir ".venv\Scripts\python.exe"

if (-Not (Test-Path $venvPython)) {
    Write-Host "[!!] Python venv not found at $venvPython" -ForegroundColor Red
    Write-Host "     Create it with: cd backend && python -m venv .venv && .venv\Scripts\pip install -r requirements.txt" -ForegroundColor DarkYellow
    exit 1
}

$backendJob = Start-Process -FilePath $venvPython -ArgumentList "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", $env:API_PORT, "--reload" `
    -WorkingDirectory $backendDir -PassThru -NoNewWindow

Write-Host "[OK] Backend PID: $($backendJob.Id)" -ForegroundColor Green

# -------------------------------------------------------------------
# 2b. Start Offline Tile Server (port 8080)
# -------------------------------------------------------------------
Write-Host "[>>] Starting Offline Tile Server on port 8080..." -ForegroundColor Yellow

$tileServerDir = Join-Path $PSScriptRoot "infrastructure\tileserver"
$tileDataDir = Join-Path $tileServerDir "data"
if (-Not (Test-Path $tileDataDir)) {
    New-Item -ItemType Directory -Path $tileDataDir -Force | Out-Null
}

$tileServerJob = Start-Process -FilePath "python" -ArgumentList "serve_offline_data.py", "--port", "8080", "--dir", $tileDataDir `
    -WorkingDirectory $tileServerDir -PassThru -NoNewWindow

Write-Host "[OK] Tile Server PID: $($tileServerJob.Id)" -ForegroundColor Green

# -------------------------------------------------------------------
# 3. Start Frontend (Vite Dev Server)
# -------------------------------------------------------------------
Write-Host "[>>] Starting Frontend on port $env:FRONTEND_PORT..." -ForegroundColor Yellow

$frontendDir = Join-Path $PSScriptRoot "frontend"

# Check if node_modules exists
if (-Not (Test-Path (Join-Path $frontendDir "node_modules"))) {
    Write-Host "[!!] node_modules not found. Running npm install..." -ForegroundColor DarkYellow
    Start-Process -FilePath "npm" -ArgumentList "install" -WorkingDirectory $frontendDir -Wait -NoNewWindow
}

$frontendJob = Start-Process -FilePath "npx" -ArgumentList "vite", "--host", "0.0.0.0", "--port", $env:FRONTEND_PORT `
    -WorkingDirectory $frontendDir -PassThru -NoNewWindow

Write-Host "[OK] Frontend PID: $($frontendJob.Id)" -ForegroundColor Green

# -------------------------------------------------------------------
# Summary
# -------------------------------------------------------------------
Write-Host ""
Write-Host "  ┌──────────────────────────────────────────┐" -ForegroundColor Cyan
Write-Host "  │  Frontend    : http://localhost:$env:FRONTEND_PORT   │" -ForegroundColor Cyan
Write-Host "  │  Backend     : http://localhost:$env:API_PORT       │" -ForegroundColor Cyan
Write-Host "  │  API Docs    : http://localhost:$env:API_PORT/docs  │" -ForegroundColor Cyan
Write-Host "  │  Tile Server : http://localhost:8080       │" -ForegroundColor Cyan
Write-Host "  └──────────────────────────────────────────┘" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Press Ctrl+C to stop all services." -ForegroundColor DarkGray
Write-Host ""

# Wait for either process to exit
try {
    while (-not $backendJob.HasExited -and -not $frontendJob.HasExited) {
        Start-Sleep -Seconds 1
    }
} finally {
    # Cleanup on exit
    Write-Host "`n[**] Shutting down..." -ForegroundColor Yellow
    if (-not $backendJob.HasExited) { Stop-Process -Id $backendJob.Id -Force -ErrorAction SilentlyContinue }
    if ($tileServerJob -and -not $tileServerJob.HasExited) { Stop-Process -Id $tileServerJob.Id -Force -ErrorAction SilentlyContinue }
    if (-not $frontendJob.HasExited) { Stop-Process -Id $frontendJob.Id -Force -ErrorAction SilentlyContinue }
    Write-Host "[OK] All services stopped." -ForegroundColor Green
}
