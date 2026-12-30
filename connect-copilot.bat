@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)"
if errorlevel 1 (
 echo Install Node.js 24 or later, then try again.
 pause
 exit /b 1
)
node setup.js
if errorlevel 1 (
 pause
 exit /b 1
)
where code >nul 2>nul
if errorlevel 1 (
 echo Open the copilot folder manually in VS Code.
) else (
 call code -n ".\copilot"
)
node server.js --open
pause
