@echo off
echo [Notepad Build] Building production desktop installer...
cd /d "%~dp0..\frontend"
call npm run package
