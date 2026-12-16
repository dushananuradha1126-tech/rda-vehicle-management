@echo off
setlocal
title RDA Vehicle Management Server
cd /d "%~dp0"

echo ==================================================
echo   Road Development Authority (RDA)
echo   Vehicle History ^& Fleet Management System
echo ==================================================
echo.

if not exist "client\dist\index.html" (
  echo Building frontend bundle...
  pushd client
  call npm.cmd run build
  popd
)

echo Starting server on http://localhost:4000 ...
echo Keep this window open while using the website.
echo Press Ctrl+C to stop the server.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4000"
cd /d "%~dp0server"
node src\index.js
pause
