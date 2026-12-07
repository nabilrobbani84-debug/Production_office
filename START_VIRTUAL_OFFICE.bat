@echo off
setlocal EnableDelayedExpansion
title Virtual AI Production Office - Launcher
cd /d "%~dp0"
set "ROOT_DIR=%cd%"
set "PID_FILE=%ROOT_DIR%\.vaipo_pids.txt"

echo ============================================================================
echo   VIRTUAL AI PRODUCTION OFFICE - Starting Local Studio
echo ============================================================================
echo Project Directory: %ROOT_DIR%

if not exist "%ROOT_DIR%\.env" (
    if exist "%ROOT_DIR%\.env.example" (
        echo [INFO] .env not found. Creating .env from .env.example...
        copy "%ROOT_DIR%\.env.example" "%ROOT_DIR%\.env" >nul
    ) else (
        echo [ERROR] Missing .env and .env.example. Cannot start.
        pause
        exit /b 1
    )
)

if not exist "%ROOT_DIR%\apps\api\.venv\Scripts\python.exe" (
    echo [ERROR] Backend Python virtual environment not found at apps\api\.venv.
    echo Run CHECK_SYSTEM.bat or UPDATE_DEPENDENCIES.bat first.
    pause
    exit /b 1
)

if not exist "%ROOT_DIR%\apps\web\node_modules" (
    echo [ERROR] Frontend node_modules not found in apps\web.
    echo Run UPDATE_DEPENDENCIES.bat first.
    pause
    exit /b 1
)

:: Optional: Start n8n via Docker if Docker daemon is running
where docker >nul 2>&1
if %ERRORLEVEL%==0 (
    docker info >nul 2>&1
    if %ERRORLEVEL%==0 (
        echo [INFO] Docker daemon detected. Ensuring self-hosted n8n is running...
        docker compose up -d n8n >nul 2>&1
    ) else (
        echo [INFO] Docker daemon is not running. n8n skipped ^(local FastAPI worker will handle pipelines^).
    )
)

:: Check if backend port 8000 is already listening
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %ERRORLEVEL%==0 (
    echo [INFO] FastAPI backend already listening on http://127.0.0.1:8000 ^(skipping duplicate^).
) else (
    echo [INFO] Running database migrations...
    pushd "%ROOT_DIR%\apps\api"
    .venv\Scripts\alembic.exe upgrade head
    if !ERRORLEVEL! neq 0 (
        popd
        echo [ERROR] Alembic migration failed.
        pause
        exit /b 1
    )
    popd

    echo [INFO] Starting FastAPI backend on http://127.0.0.1:8000 ...
    powershell -NoProfile -Command "$p = Start-Process -FilePath '%ROOT_DIR%\apps\api\.venv\Scripts\uvicorn.exe' -ArgumentList 'app.main:app','--host','127.0.0.1','--port','8000' -WorkingDirectory '%ROOT_DIR%\apps\api' -WindowStyle Minimized -PassThru; Add-Content -Path '%PID_FILE%' -Value ('backend=' + $p.Id)"
)

:: Check if frontend port 5173 is already listening
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %ERRORLEVEL%==0 (
    echo [INFO] Frontend dev server already listening on http://127.0.0.1:5173 ^(skipping duplicate^).
) else (
    echo [INFO] Starting 3D Isometric Frontend on http://127.0.0.1:5173 ...
    powershell -NoProfile -Command "$p = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','npm run dev' -WorkingDirectory '%ROOT_DIR%\apps\web' -WindowStyle Minimized -PassThru; Add-Content -Path '%PID_FILE%' -Value ('frontend=' + $p.Id)"
)

echo [INFO] Waiting for services to become ready...
timeout /t 3 /nobreak >nul
start "" "http://127.0.0.1:5173/"

echo.
echo ============================================================================
echo   Virtual AI Production Office is LIVE!
echo   3D Office UI : http://127.0.0.1:5173/
echo   API Docs     : http://127.0.0.1:8000/docs
echo   Stop Studio  : Run STOP_VIRTUAL_OFFICE.bat
echo ============================================================================
endlocal
