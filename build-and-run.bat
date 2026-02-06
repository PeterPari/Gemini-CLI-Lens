@echo off
title Aether Launcher (Production)
cd /d "%~dp0"

echo --- Aether Production Build & Run ---
echo.

echo [1/3] Building Frontend...
call npm.cmd run build
if %errorlevel% neq 0 (
    echo [ERROR] Frontend build failed.
    pause
    exit /b %errorlevel%
)

echo.
echo [2/3] Building Main Process...
call npm.cmd run main-build
if %errorlevel% neq 0 (
    echo [ERROR] Main process build failed.
    pause
    exit /b %errorlevel%
)

echo.
echo [3/3] Launching Aether...
call npm.cmd start
