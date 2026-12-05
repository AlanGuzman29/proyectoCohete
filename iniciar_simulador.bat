@echo off
setlocal
title Cohete STEAM - Equipo 9
cd /d "%~dp0"
echo Iniciando Cohete STEAM sin dependencias de Internet...
py -3 --version >nul 2>&1
if %errorlevel% equ 0 (
    py -3 servidor.py
    if not errorlevel 1 goto end
)
python --version >nul 2>&1
if %errorlevel% equ 0 (
    python servidor.py
    if not errorlevel 1 goto end
)
if exist "%LOCALAPPDATA%\Python\bin\python.exe" (
    "%LOCALAPPDATA%\Python\bin\python.exe" servidor.py
    if not errorlevel 1 goto end
)
node --version >nul 2>&1
if %errorlevel% equ 0 (
    start "" http://127.0.0.1:8080/
    node tools/server.js
    goto end
)
start "" http://127.0.0.1:8080/
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0servidor_local.ps1" -Port 8080 -RootFolder "%~dp0"
:end
pause
