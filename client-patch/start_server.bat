@echo off
cd /d "%~dp0server"

if not exist "dist\main.js" (
    echo [start_server] dist\main.js not found, building...
    call npm run build
    if errorlevel 1 (
        echo [start_server] build failed.
        pause
        exit /b 1
    )
)

set PORT=8080
set DATABASE_PATH=data\dev.sqlite
echo [start_server] starting game server: ws://127.0.0.1:8080/ws
node dist\main.js

echo.
echo [start_server] server exited.
pause
