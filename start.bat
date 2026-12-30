@echo off
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)"
if errorlevel 1 (
 echo Install Node.js 24 or newer from nodejs.org and reopen this file.
 pause
 exit /b
)
node server.js --open
pause
