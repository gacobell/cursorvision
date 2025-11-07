#!/bin/bash

echo "========================================"
echo "Starting Alfrd Desktop Assistant"
echo "========================================"
echo ""

echo "[1/2] Starting FastAPI Backend..."
cd backend && python main.py &
BACKEND_PID=$!

sleep 3

echo "[2/2] Starting Electron App..."
cd .. && npm run dev &
APP_PID=$!

echo ""
echo "========================================"
echo "Alfrd is running"
echo "Backend: http://127.0.0.1:8787"
echo "Backend PID: $BACKEND_PID"
echo "App PID: $APP_PID"
echo ""
echo "Press Ctrl+C to stop both services"
echo "Emergency Stop: Ctrl+Alt+Backspace"
echo "(Windows) UIA Sidecar: dotnet run --project UiaSidecar/UiaSidecar.csproj --urls http://127.0.0.1:7091"
echo "========================================"

# Trap Ctrl+C and cleanup
trap "echo 'Stopping Alfrd...'; kill $BACKEND_PID $APP_PID 2>/dev/null; exit" INT

# Wait for processes
wait

