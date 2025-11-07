@echo off
echo ========================================
echo Starting Alfrd Desktop Assistant
echo ========================================
echo.

echo [1/2] Starting FastAPI Backend...
start "Alfrd Backend" cmd /k "cd backend && python main.py"

timeout /t 3 /nobreak >nul

echo [2/2] Starting Electron App...
start "Alfrd App" cmd /k "npm run dev"

echo.
echo ========================================
echo Alfrd is starting...
echo Backend: http://127.0.0.1:8787
echo.
echo Press Ctrl+C in either window to stop
echo Emergency Stop: Ctrl+Alt+Backspace
echo (Windows) UIA Sidecar: dotnet run --project UiaSidecar\UiaSidecar.csproj --urls http://127.0.0.1:7091
echo ========================================

