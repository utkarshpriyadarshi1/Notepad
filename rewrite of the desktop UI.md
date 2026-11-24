This is a **rewrite of the desktop UI and host**, not a direct language conversion: the repository currently uses **React/Vite inside Electron**, with Electron handling windows, filesystem access, tray behavior, logging, and IPC. The UI also includes more than a simple text editor—there are workspaces, tabs, notes, SQLite persistence, version history, formatters, and diagnostics. See the [architecture overview](https://github.com/utkarshpriyadarshi1/Notepad/blob/50969b68c205eaaf5566b692479e56c03e2316ae/docs/architecture-overview.md) and [feature catalog](https://github.com/utkarshpriyadarshi1/Notepad/blob/50969b68c205eaaf5566b692479e56c03e2316ae/docs/feature-catalog.md).

## Recommended target architecture

Use **C# + WinUI 3 + MVVM** for the Windows application. Keep UI, app behavior, and Windows-specific services separate:

```text
Notepad.WinUI
  ├─ Views / XAML                 Window, workspace, tabs, dialogs
  ├─ ViewModels                   UI state and commands
  ├─ Application                  Use cases: open, save, search, restore
  ├─ Domain                       Notes, folders, documents, settings
  ├─ Infrastructure               SQLite, files, logging, backups
  └─ Windows                      Pickers, tray, notifications, window APIs
```

The React components and hooks are **behavioral references**, not reusable C# UI. Avoid translating the large `MainNotepadView.jsx` and `GenericEditorWorkspace.jsx` line by line; first identify and isolate their responsibilities.

## Migration steps

### 1. Confirm the scope and baseline

Before implementation, inventory the actual behavior and data:

- Reconcile the repository’s descriptions: the README calls it a code/text editor, while some technical docs describe sticky notes and widgets.
- Record supported workflows, keyboard shortcuts, file formats, settings, and workspace rules.
- Find the current SQLite schema and migration behavior; the technical specification describes schema version 14.
- Back up representative user databases and test against them throughout the migration.

Treat the current app as the behavior specification until those inconsistencies are resolved.

### 2. Create a separate WinUI app first

Add a new Windows solution/project alongside the existing app rather than replacing Electron immediately. Start from a WinUI 3 project using a supported .NET LTS and Windows App SDK. Decide early whether to package with **MSIX**; packaging affects file access, app identity, pickers, and deployment.

Keep the existing Electron app runnable during development so you can compare behavior and protect current users’ data.

### 3. Define the document/editor strategy

This is one of the most important design decisions. WinUI 3 does not provide a drop-in equivalent for a full code editor with syntax highlighting, bracket matching, and formatters.

Choose one:

- **Hybrid, lower-risk:** Build the shell and most UI in WinUI 3, but host a WebView2-based editor (for example, retain or adapt the existing editor surface) initially. This preserves editor capabilities while native features are migrated.
- **Fully native, higher effort:** Select a text-editor control with confirmed WinUI 3 support, or build/maintain an editor component. Validate syntax highlighting, large files, selection, undo/redo, IME, accessibility, and performance in a proof of concept before committing.

A basic WinUI `TextBox` is unlikely to replace the current editor experience by itself.

### 4. Extract application behavior and replace Electron IPC

The existing Electron main process performs OS and application work, and renderer code calls it through IPC. In the native app, replace those channels with injected C# interfaces and services—no local IPC layer is needed for a single-process app.

| Current responsibility | WinUI/.NET replacement |
|---|---|
| Electron window lifecycle and widget windows | WinUI `Window` / Windows App SDK window APIs |
| Electron dialogs | Windows file/folder pickers |
| Node filesystem handlers | .NET file and directory APIs |
| `fs.watch` file watching | `FileSystemWatcher`, with debounce and reload/conflict handling |
| Electron tray menu | Windows shell tray icon via interop; this is not a direct WinUI control |
| Electron logger | `Microsoft.Extensions.Logging` or an equivalent structured logger |
| Renderer-to-main IPC | Application service interfaces and events |
| Electron app config | Typed .NET options/settings, with a migration path for existing values |

The current Electron host responsibilities are visible in [`backend/main.js`](https://github.com/utkarshpriyadarshi1/Notepad/blob/50969b68c205eaaf5566b692479e56c03e2316ae/backend/main.js); filesystem/database operations are in [`backend/fsControllers.js`](https://github.com/utkarshpriyadarshi1/Notepad/blob/50969b68c205eaaf5566b692479e56c03e2316ae/backend/fsControllers.js).

### 5. Move SQLite behind a repository/service layer

Replace SQL.js/WASM in the UI with a .NET SQLite provider such as `Microsoft.Data.Sqlite`. Put database access behind repositories and application services; ViewModels should not issue SQL directly.

For compatibility:

- Preserve the existing database filename and schema initially.
- Test opening and updating copies of existing databases.
- Make schema upgrades explicit and transactional.
- Keep a backup/restore path before the first native launch.
- Define one database owner/writer and serialize writes; this matters if multiple windows remain.
- Verify that SQLite settings and file locking work correctly for the chosen workspace location.

The current data flow loads a binary SQLite file into SQL.js and serializes it back to disk, as described in the [technical specification](https://github.com/utkarshpriyadarshi1/Notepad/blob/50969b68c205eaaf5566b692479e56c03e2316ae/docs/technical-specification.md). A native SQLite connection can remove that serialization bridge, but the on-disk database still needs compatibility testing.

### 6. Rebuild UI features in vertical slices

Implement one complete workflow at a time, rather than porting every screen first:

1. App launch, workspace selection, and settings.
2. Database open/migration and basic document create/open/save.
3. Main workspace, explorer, tabs, and search.
4. Editor experience, then syntax highlighting and formatters.
5. Version snapshots and restore.
6. Diagnostics, logs, import/export, and remaining integrations.
7. Tray, multi-window behavior, and packaging.

Use WinUI controls and Fluent styling where appropriate. Recreate themes and layout behavior with XAML resources rather than translating Tailwind/CSS classes mechanically.

### 7. Add migration and release safeguards

Before replacing the current installer:

- Test existing databases, user settings, and workspace paths.
- Test unsaved changes, app shutdown, interrupted writes, and external file changes.
- Verify Unicode, keyboard navigation, accessibility, DPI scaling, and large documents.
- Compare native and existing app behavior with a regression checklist.
- Ship the WinUI app as an opt-in preview first, and retain an import/rollback route.

## Practical recommendation

Start with a **hybrid WinUI shell plus the existing editor surface**, while migrating storage and Windows integration into C# services. This gives you native windowing, dialogs, file handling, and packaging earlier, without making the editor rewrite the first blocker. Move to a fully native editor only after a focused prototype proves it can meet the current editing features and performance needs.
