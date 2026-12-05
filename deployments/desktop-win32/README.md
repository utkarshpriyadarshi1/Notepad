# Native Win32 Desktop App Executable (Separate from Electron)

A standalone, ultra-lightweight native Windows C++ (`NotepadWin32.exe`) implementation using pure Win32 APIs—completely separate from the Electron desktop build.

## Features
- Native Win32 `EDIT` workspace + status bar (line/char count, tier, theme)
- Full UTF-8 File New / Open / Save / Save As dialogs
- Dark / Light theme toggle
- Welcome screen & Pricing Tier selector (`Freemium`, `Basic`, `Pro`, `Max`)
- Live Win32 Process Health & Memory Metrics dialog

## Build Instructions (Windows)
Run `deployments\desktop-win32\build-win32.bat` using **CMake**, **MSVC (`cl.exe`)**, or **MinGW (`g++`)**.
Output executable: `deployments\desktop-win32\build\NotepadWin32.exe`
