@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "PYEXE=python"
where python >nul 2>nul
if errorlevel 1 set "PYEXE=%USERPROFILE%\.workbuddy\binaries\python\versions\3.13.12\python.exe"
echo.
echo   Volleyball Dig-and-Set Lesson - local debug server
echo   Teacher : http://127.0.0.1:8900/#teacher
echo   Student : http://127.0.0.1:8900/#student
echo   Keep this window open while debugging. Close it to stop the server.
echo.
start "" "http://127.0.0.1:8900/#teacher"
"%PYEXE%" -m http.server 8900 --bind 0.0.0.0 --directory dist
echo.
echo   Server stopped (or port 8900 was already in use).
pause
