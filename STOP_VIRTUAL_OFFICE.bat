@echo off
setlocal EnableDelayedExpansion
title Virtual AI Production Office - Stopper
cd /d "%~dp0"
set "ROOT_DIR=%cd%"
set "PID_FILE=%ROOT_DIR%\.vaipo_pids.txt"

echo ============================================================================
echo   VIRTUAL AI PRODUCTION OFFICE - Stopping Studio Processes
echo ============================================================================

if not exist "%PID_FILE%" (
    echo [INFO] No .vaipo_pids.txt found. No tracked studio processes to stop.
    goto :done
)

for /f "usebackq tokens=1,2 delims==" %%A in ("%PID_FILE%") do (
    if not "%%B"=="" (
        echo [INFO] Stopping %%A ^(PID %%B^)...
        taskkill /PID %%B /T /F >nul 2>&1
    )
)

del /q "%PID_FILE%" >nul 2>&1
echo [OK] Tracked Virtual AI Production Office processes stopped.

:done
endlocal
