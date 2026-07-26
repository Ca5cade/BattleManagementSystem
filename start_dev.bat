@echo off
REM Command BMS — Local Development Launcher
REM Usage: Double-click or run from terminal: start_dev.bat

echo.
echo   ======================================
echo        Command BMS — Starting...
echo   ======================================
echo.

REM Load .env variables
for /f "usebackq tokens=1,2 delims==" %%a in ("%~dp0.env") do (
    set "line=%%a"
    if not "!line:~0,1!"=="#" (
        set "%%a=%%b"
    )
)

REM Enable delayed expansion after loading env
setlocal enabledelayedexpansion

set "API_PORT=8000"
set "FRONTEND_PORT=5173"

REM -------------------------------------------------------------------
REM 1. Start Backend (FastAPI + Uvicorn)
REM -------------------------------------------------------------------
echo [^^>^^>] Starting Backend on port %API_PORT%...

set "BACKEND_DIR=%~dp0backend"
set "VENV_PYTHON=%BACKEND_DIR%\.venv\Scripts\python.exe"

if not exist "%VENV_PYTHON%" (
    echo [!!] Python venv not found at %VENV_PYTHON%
    echo      Create it with:
    echo        cd backend
    echo        python -m venv .venv
    echo        .venv\Scripts\pip install -r requirements.txt
    echo.
    echo [!!] Skipping backend. Starting frontend only...
    goto :start_frontend
)

start "BMS-Backend" /D "%BACKEND_DIR%" "%VENV_PYTHON%" -m uvicorn main:app --host 0.0.0.0 --port %API_PORT% --reload
echo [OK] Backend starting...

REM -------------------------------------------------------------------
REM 2b. Start Offline Tile Server (port 8080)
REM -------------------------------------------------------------------
echo [^^>^^>] Starting Offline Tile Server on port 8080...

set "TILESERVER_DIR=%~dp0infrastructure\tileserver"
set "TILEDATA_DIR=%TILESERVER_DIR%\data"

if not exist "%TILEDATA_DIR%" mkdir "%TILEDATA_DIR%"

start "BMS-TileServer" /D "%TILESERVER_DIR%" python serve_offline_data.py --port 8080 --dir "%TILEDATA_DIR%"
echo [OK] Tile server starting...

:start_frontend
REM -------------------------------------------------------------------
REM 2. Start Frontend (Vite Dev Server)
REM -------------------------------------------------------------------
echo [^^>^^>] Starting Frontend on port %FRONTEND_PORT%...

set "FRONTEND_DIR=%~dp0frontend"

if not exist "%FRONTEND_DIR%\node_modules" (
    echo [!!] node_modules not found. Running npm install...
    cd /d "%FRONTEND_DIR%" && npm install
)

start "BMS-Frontend" /D "%FRONTEND_DIR%" npx vite --host 0.0.0.0 --port %FRONTEND_PORT%
echo [OK] Frontend starting...

REM -------------------------------------------------------------------
REM Summary
REM -------------------------------------------------------------------
echo.
echo   ----------------------------------------
echo    Frontend   : http://localhost:%FRONTEND_PORT%
echo    Backend    : http://localhost:%API_PORT%
echo    API Docs   : http://localhost:%API_PORT%/docs
echo    Tile Server: http://localhost:8080
echo   ----------------------------------------
echo.
echo   Close the terminal windows to stop services.
echo.

pause
