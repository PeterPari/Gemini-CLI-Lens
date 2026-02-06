@ECHO off
SETLOCAL
SET "GEMINI_JS=C:\Users\pariz\AppData\Roaming
pm
ode_modules\@google\gemini-cli\dist\index.js"
SET "AETHER_LAUNCH=C:\Users\pariz\OneDrive\Documents\Gemini-CLI-Lens\Launch Gemini CLI Lens.bat"

IF "%~1"=="" GOTO ask_gui
GOTO run_cli

:ask_gui
SET /P "choice=Launch Gemini CLI Lens GUI? (y/n) [default: n]: "
IF /I "%choice%"=="y" GOTO run_gui
GOTO run_cli

:run_gui
echo Launching Gemini CLI Lens GUI...
start "" cmd /c "%AETHER_LAUNCH%"
EXIT /B 0

:run_cli
node "%GEMINI_JS%" %*
EXIT /B %ERRORLEVEL%
