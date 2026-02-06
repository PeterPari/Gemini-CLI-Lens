@echo off
title Gemini CLI Lens Launcher
cd /d "C:\Users\pariz\OneDrive\Documents\Gemini-CLI-Lens"
echo Launching Gemini CLI Lens...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "run-gemini-lens.ps1"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Gemini CLI Lens failed to start.
    pause
)
