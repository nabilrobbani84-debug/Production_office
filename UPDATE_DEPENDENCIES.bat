@echo off
setlocal
title Virtual AI Production Office - Controlled Dependency Update
cd /d "%~dp0"
set "ROOT_DIR=%cd%"

echo ============================================================================
echo   VIRTUAL AI PRODUCTION OFFICE - Controlled Dependency Installer/Updater
echo ============================================================================
echo This script installs/syncs pinned backend and frontend dependencies.
echo.

echo [1/2] Updating Backend Python environment...
pushd "%ROOT_DIR%\apps\api"
if not exist ".venv\Scripts\python.exe" (
    uv venv --python 3.12 .venv
)
uv pip install --python .venv\Scripts\python.exe -r requirements.txt
if %ERRORLEVEL% neq 0 (
    popd
    echo [ERROR] Backend dependency installation failed.
    pause
    exit /b 1
)
.venv\Scripts\alembic.exe upgrade head
popd

echo.
echo [2/2] Updating Frontend npm dependencies...
pushd "%ROOT_DIR%\apps\web"
call npm install --no-audit --no-fund
if %ERRORLEVEL% neq 0 (
    popd
    echo [ERROR] Frontend dependency installation failed.
    pause
    exit /b 1
)
popd

echo.
echo [OK] All dependencies synced and database migrated.
pause
endlocal
