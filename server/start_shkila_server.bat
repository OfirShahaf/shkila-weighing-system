@echo off
setlocal

REM Run the server from this script's directory.
cd /d "%~dp0"

echo ===== %date% %time% ===== >> server_task.log
node index.js >> server_task.log 2>&1
