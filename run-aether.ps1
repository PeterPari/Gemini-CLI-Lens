# Aether Launcher Script
cd "C:\Users\pariz\OneDrive\Documents\Aether"

Write-Host "Starting Aether Development Environment..." -ForegroundColor Cyan

# Start Vite in the background
Start-Process npm.cmd -ArgumentList "run dev" -NoNewWindow

# Wait for Vite to warm up
Start-Sleep -Seconds 5

# Start Electron
npm.cmd run dev:electron