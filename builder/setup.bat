@echo off
echo [Notepad Setup] Installing frontend dependencies...
cd /d "%~dp0..\frontend"
call npm install
echo [Notepad Setup] Complete.
