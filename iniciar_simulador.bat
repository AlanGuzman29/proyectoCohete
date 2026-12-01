@echo off
title Lanzador de Simulador de Cohete Orbital - Equipo 9
echo =======================================================================
echo  Iniciando Prototipo de Cohete Orbital Reutilizable (Equipo 9)
echo =======================================================================
cd /d "%~dp0"

REM 1. Intentar con Python si esta instalado
where py >nul 2>&1
if %errorlevel% equ 0 (
    echo Iniciando con Python...
    py servidor.py
    goto end
)

where python >nul 2>&1
if %errorlevel% equ 0 (
    echo Iniciando con Python...
    python servidor.py
    goto end
)

REM 2. Si Python no esta en PATH, usar el de AppData directamente
if exist "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" (
    echo Iniciando con Python 3.13...
    "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" servidor.py
    goto end
)

REM 3. Intentar con Node / npx serve si esta disponible
where npx >nul 2>&1
if %errorlevel% equ 0 (
    echo Iniciando con npx serve...
    start http://localhost:8080/
    npx serve -l 8080 .
    goto end
)

REM 4. Fallback con PowerShell
echo Iniciando con PowerShell...
start http://127.0.0.1:8080/
powershell -ExecutionPolicy Bypass -File "%~dp0servidor_local.ps1" -Port 8080 -RootFolder "%~dp0"

:end
pause
