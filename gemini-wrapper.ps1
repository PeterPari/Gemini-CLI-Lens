
$choice = Read-Host "Launch Gemini CLI Lens GUI? (y/N)"
if ($choice -eq 'y' -or $choice -eq 'Y') {
    Write-Host "Launching Gemini CLI Lens GUI..."
    # Path to Gemini CLI Lens executable or launch script
    Start-Process "C:\Users\pariz\OneDrive\Documents\Gemini-CLI-Lens\Launch Gemini CLI Lens.bat"
}
else {
    # Launch the real gemini CLI
    # We use the full path to the original index.js to avoid recursion if we were to just call 'gemini'
    $geminiPath = "C:\Users\pariz\AppData\Roaming
pm
ode_modules\@google\gemini-cli\dist\index.js"
    node $geminiPath $args
}
