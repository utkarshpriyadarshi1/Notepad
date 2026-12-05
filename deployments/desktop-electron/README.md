# Existing Electron Desktop App Executable

Packages the existing Electron + React + SQLite Notepad desktop application into native installers (`.exe` NSIS on Windows, `.dmg` on macOS, `.AppImage` / `.deb` on Linux).

## Build Executable / Installer
```powershell
cd frontend
npm run package
```
Or from root:
- Windows: `builder\build.bat`
- macOS / Linux: `./builder/build.sh`

Outputs are generated in `frontend/dist/`.
