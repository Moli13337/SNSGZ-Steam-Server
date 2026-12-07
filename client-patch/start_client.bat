@echo off
cd /d "%~dp0"

if not exist "HeroicWarPrincess.exe" (
    echo [start_client] HeroicWarPrincess.exe not found.
    pause
    exit /b 1
)

findstr /C:"GLOBAL_IP: 'ws://127.0.0.1:8080/ws'" main.js >nul 2>&1
if errorlevel 1 (
    echo [start_client] WARNING: main.js is not patched for the private server.
    echo [start_client] Run: copy reverse\client-smoke\main.js main.js
    pause
    exit /b 1
)

echo [start_client] launching client. make sure the server is running.
start "" HeroicWarPrincess.exe
