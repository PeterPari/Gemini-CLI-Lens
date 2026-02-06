# Gemini CLI Lens Boot Script
Set-Location "C:\Users\pariz\OneDrive\Documents\Gemini-CLI-Lens"

Write-Host "--- Gemini CLI Lens System Synchronization ---" -ForegroundColor Cyan

# Force kill any process using port 5173 (Vite) or named Electron
Write-Host "Clearing port 5173 and killing Electron..." -ForegroundColor Gray
$portProcess = Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue
if ($portProcess) {
    Stop-Process -Id $portProcess.OwningProcess -Force -ErrorAction SilentlyContinue
}
Stop-Process -Name "electron" -Force -ErrorAction SilentlyContinue

# Clear Vite cache to prevent Windows file lock errors
if (Test-Path "node_modules/.vite") {
    Write-Host "Resetting dependency cache..." -ForegroundColor Gray
    Remove-Item -Recurse -Force "node_modules/.vite"
}

# Ensure dist directories exist
if (-not (Test-Path "dist/main")) { New-Item -ItemType Directory -Path "dist/main" -Force }

# Build Main Process
Write-Host "Compiling Gemini CLI Lens Core..." -ForegroundColor Gray
npm.cmd run main-build

# Start Vite with a longer wait and explicit host
Write-Host "Launching Frontend Server..." -ForegroundColor Gray
$ViteProcess = Start-Process npm.cmd -ArgumentList "run dev -- --host localhost" -NoNewWindow -PassThru

Write-Host "Waiting for UI to stabilize..." -ForegroundColor Gray
Start-Sleep -Seconds 10

# Start Electron
Write-Host "Opening Gemini CLI Lens Window..." -ForegroundColor Green
npm.cmd run dev:electron

# Cleanup on exit
Stop-Process -Id $ViteProcess.Id -Force -ErrorAction SilentlyContinue
