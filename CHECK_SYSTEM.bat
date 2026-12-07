@echo off
setlocal
title Virtual AI Production Office - System Check
cd /d "%~dp0"
set "ROOT_DIR=%cd%"

echo ============================================================================
echo   VIRTUAL AI PRODUCTION OFFICE - System Readiness Check
echo ============================================================================

echo.
echo [1/7] Node.js & npm:
node -v 2>nul || echo [MISSING] Node.js not found
call npm -v 2>nul || echo [MISSING] npm not found

echo.
echo [2/7] Python & Backend Venv:
if exist "%ROOT_DIR%\apps\api\.venv\Scripts\python.exe" (
    "%ROOT_DIR%\apps\api\.venv\Scripts\python.exe" --version
) else (
    echo [MISSING] apps\api\.venv not found
)

echo.
echo [3/7] FFmpeg & FFprobe:
ffmpeg -version 2>nul | findstr /B "ffmpeg version" || echo [WARN] ffmpeg not on PATH ^(check FFMPEG_PATH in .env^)
ffprobe -version 2>nul | findstr /B "ffprobe version" || echo [WARN] ffprobe not on PATH ^(check FFPROBE_PATH in .env^)

echo.
echo [4/7] NVIDIA GPU:
nvidia-smi --query-gpu=name,memory.total,memory.free --format=csv,noheader 2>nul || echo [INFO] No NVIDIA GPU detected ^(CPU mode^)

echo.
echo [5/7] Frontend Dependencies:
if exist "%ROOT_DIR%\apps\web\node_modules" (
    echo [OK] apps\web\node_modules present
) else (
    echo [MISSING] apps\web\node_modules missing
)

echo.
echo [6/7] Environment & Database:
if exist "%ROOT_DIR%\.env" (
    echo [OK] .env present
) else (
    echo [MISSING] .env missing
)
if exist "%ROOT_DIR%\apps\api\vaipo.db" (
    echo [OK] SQLite database vaipo.db present
) else (
    echo [INFO] vaipo.db will be created on first startup
)

echo.
echo [7/7] Docker & n8n:
docker info >nul 2>&1
if %ERRORLEVEL%==0 (
    echo [OK] Docker daemon running
) else (
    echo [INFO] Docker daemon not running ^(n8n optional; local pipeline worker active^)
)

echo.
echo System check complete.
pause
endlocal
