@echo off
setlocal

REM --- go to server folder (important!) ---
cd /d "C:\Users\ofirs\source\repos\shkila_project\shkila_project\server"

REM --- optional: write a timestamp to log ---
echo ===== %date% %time% ===== >> server_task.log

REM --- run node with full path (most reliable) ---
"C:\Program Files\nodejs\node.exe" index.js >> server_task.log 2>&1