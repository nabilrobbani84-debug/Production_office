@echo off
setlocal EnableDelayedExpansion
title Export Virtual AI Production Office from Blender to GLB
cd /d "%~dp0\..\.."
set "ROOT_DIR=%cd%"

set "BLENDER_EXE="
where blender >nul 2>&1
if %ERRORLEVEL%==0 (
    for /f "delims=" %%I in ('where blender') do set "BLENDER_EXE=%%I"
)

if "%BLENDER_EXE%"=="" (
    for /d %%D in ("C:\Program Files\Blender Foundation\Blender *") do (
        if exist "%%D\blender.exe" set "BLENDER_EXE=%%D\blender.exe"
    )
)

if "%BLENDER_EXE%"=="" (
    echo [ERROR] Blender tidak ditemukan di PC ini.
    echo Instal Blender gratis ^(open-source GPL^) terlebih dahulu dengan:
    echo   winget install BlenderFoundation.Blender
    pause
    exit /b 1
)

echo [INFO] Menggunakan Blender: %BLENDER_EXE%
echo [INFO] Membuat model 3D kantor dan mengekspor ke apps\web\public\models\virtual_office.glb ...
"%BLENDER_EXE%" --background --python "%ROOT_DIR%\tools\blender\generate_virtual_office.py"
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Ekspor Blender gagal.
    pause
    exit /b 1
)

echo.
echo [OK] Selesai! Refresh http://127.0.0.1:5173/ — aplikasi akan otomatis memuat model 3D dari Blender.
pause
endlocal
