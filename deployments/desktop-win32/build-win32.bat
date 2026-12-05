@echo off
setlocal
cd /d "%~dp0"
if not exist build mkdir build

where cmake >nul 2>nul
if %errorlevel%==0 (
    echo [Win32] Building with CMake...
    cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
    cmake --build build --config Release
    goto :done
)

where cl >nul 2>nul
if %errorlevel%==0 (
    echo [Win32] Building with MSVC cl.exe...
    cl /std:c++17 /EHsc /DUNICODE /D_UNICODE /O2 src\main.cpp /Fe:build\NotepadWin32.exe user32.lib gdi32.lib comctl32.lib comdlg32.lib psapi.lib /link /SUBSYSTEM:WINDOWS
    goto :done
)

where g++ >nul 2>nul
if %errorlevel%==0 (
    echo [Win32] Building with MinGW g++...
    g++ -std=c++17 -O2 -municode -mwindows src\main.cpp -o build\NotepadWin32.exe -lcomctl32 -lcomdlg32 -lpsapi -lgdi32 -luser32
    goto :done
)

echo [Win32] ERROR: Install CMake, Visual Studio Build Tools (cl.exe), or MinGW (g++) to compile NotepadWin32.exe.
exit /b 1

:done
echo [Win32] Build output available in deployments\desktop-win32\build\
