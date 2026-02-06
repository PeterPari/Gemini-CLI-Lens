# Aether Launcher Script
cd "C:\Users\pariz\OneDrive\Documents\Aether"

Write-Host "--- Aether Development Boot ---" -ForegroundColor Cyan

# Check if node_modules exists
if (-not (Test-Path "node_modules")) {
    Write-Host "Installing dependencies first..." -ForegroundColor Yellow
    npm.cmd install
}

# Compile main process
Write-Host "Compiling Aether Core..." -ForegroundColor Gray
npm.cmd run main-build

# Start Vite in a new background process
Write-Host "Launching Frontend Server..." -ForegroundColor Gray
$ViteProcess = Start-Process npm.cmd -ArgumentList "run dev" -NoNewWindow -PassThru

# Give Vite time to start
Write-Host "Waiting for server to stabilize..." -ForegroundColor Gray
Start-Sleep -Seconds 6

# Start Electron
Write-Host "Opening Aether Window..." -ForegroundColor Green
npm.cmd run dev:electron

# Cleanup
Stop-Process -Id $ViteProcess.Id -ErrorAction SilentlyContinue