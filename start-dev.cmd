@echo off
cd /d "%~dp0"
echo Starting Course Authoring Studio...
echo.
echo When the server is ready, open:
echo http://localhost:5173/
echo.
node scripts\dev-inline.mjs
echo.
echo Server stopped. Press any key to close this window.
pause >nul
