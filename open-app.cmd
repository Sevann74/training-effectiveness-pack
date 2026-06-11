@echo off
cd /d "%~dp0"
echo Starting Course Authoring Studio...
echo.
echo A browser tab will open in a few seconds.
echo Keep this window open while using the app.
echo.
start "" cmd /c "timeout /t 4 >nul && start http://localhost:5173/"
node scripts\dev-inline.mjs
echo.
echo Server stopped. Press any key to close this window.
pause >nul
