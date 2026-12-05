#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif

#include <windows.h>
#include <commdlg.h>
#include <commctrl.h>
#include <psapi.h>
#include <string>
#include <vector>
#include <sstream>
#include "resource.h"

#pragma comment(lib, "comctl32.lib")
#pragma comment(lib, "comdlg32.lib")
#pragma comment(lib, "psapi.lib")

namespace {
    HWND g_hEdit = nullptr;
    HWND g_hStatus = nullptr;
    HFONT g_hFont = nullptr;
    HBRUSH g_hDarkBrush = nullptr;
    HBRUSH g_hLightBrush = nullptr;
    bool g_darkMode = true;
    bool g_isModified = false;
    std::wstring g_currentFile;
    std::wstring g_activeTier = L"Freemium ($0/mo)";
    ULONGLONG g_startTick = 0;

    const wchar_t* kWelcomeText =
        L"# Welcome to Notepad Win32 Native\r\n"
        L"Lightweight standalone Windows executable (Zero Electron / Zero Runtime).\r\n\r\n"
        L"Features:\r\n"
        L"- UTF-8 File Open & Save (Ctrl+O / Ctrl+S)\r\n"
        L"- Dark & Light native theme toggle\r\n"
        L"- Pricing Tiers: Freemium, Basic, Pro, Max\r\n"
        L"- Live Process Health & Memory Telemetry (View -> Health Metrics)\r\n";

    std::wstring Utf8ToWide(const std::string& utf8) {
        if (utf8.empty()) return L"";
        int len = MultiByteToWideChar(CP_UTF8, 0, utf8.data(), static_cast<int>(utf8.size()), nullptr, 0);
        std::wstring wide(len, L'\0');
        MultiByteToWideChar(CP_UTF8, 0, utf8.data(), static_cast<int>(utf8.size()), &wide[0], len);
        return wide;
    }

    std::string WideToUtf8(const std::wstring& wide) {
        if (wide.empty()) return "";
        int len = WideCharToMultiByte(CP_UTF8, 0, wide.data(), static_cast<int>(wide.size()), nullptr, 0, nullptr, nullptr);
        std::string utf8(len, '\0');
        WideCharToMultiByte(CP_UTF8, 0, wide.data(), static_cast<int>(wide.size()), &utf8[0], len, nullptr, nullptr);
        return utf8;
    }

    void UpdateWindowTitle(HWND hwnd) {
        std::wstring fileName = g_currentFile.empty() ? L"Untitled" : g_currentFile;
        std::wstring title = (g_isModified ? L"*" : L"") + fileName + L" - Notepad Win32 [" + g_activeTier + L"]";
        SetWindowTextW(hwnd, title.c_str());
    }

    void UpdateStatusBar() {
        if (!g_hEdit || !g_hStatus) return;
        int len = GetWindowTextLengthW(g_hEdit);
        LRESULT lines = SendMessageW(g_hEdit, EM_GETLINECOUNT, 0, 0);
        std::wostringstream oss;
        oss << L" Lines: " << lines << L"   |   Chars: " << len << L"   |   Tier: " << g_activeTier
            << L"   |   Theme: " << (g_darkMode ? L"Dark" : L"Light");
        SendMessageW(g_hStatus, SB_SETTEXTW, 0, reinterpret_cast<LPARAM>(oss.str().c_str()));
    }

    bool SaveTextToFile(const std::wstring& path) {
        int len = GetWindowTextLengthW(g_hEdit);
        std::wstring content(len + 1, L'\0');
        GetWindowTextW(g_hEdit, &content[0], len + 1);
        content.resize(len);
        std::string utf8 = WideToUtf8(content);

        HANDLE hFile = CreateFileW(path.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
        if (hFile == INVALID_HANDLE_VALUE) return false;
        DWORD written = 0;
        BOOL ok = WriteFile(hFile, utf8.data(), static_cast<DWORD>(utf8.size()), &written, nullptr);
        CloseHandle(hFile);
        return ok != FALSE;
    }

    bool LoadTextFromFile(const std::wstring& path) {
        HANDLE hFile = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
        if (hFile == INVALID_HANDLE_VALUE) return false;
        LARGE_INTEGER size{};
        GetFileSizeEx(hFile, &size);
        std::string buf(static_cast<size_t>(size.QuadPart), '\0');
        DWORD readBytes = 0;
        BOOL ok = ReadFile(hFile, &buf[0], static_cast<DWORD>(buf.size()), &readBytes, nullptr);
        CloseHandle(hFile);
        if (!ok) return false;
        buf.resize(readBytes);
        std::wstring wide = Utf8ToWide(buf);
        SetWindowTextW(g_hEdit, wide.c_str());
        return true;
    }

    void DoOpenFile(HWND hwnd) {
        wchar_t filePath[MAX_PATH] = L"";
        OPENFILENAMEW ofn{};
        ofn.lStructSize = sizeof(ofn);
        ofn.hwndOwner = hwnd;
        ofn.lpstrFilter = L"Text & Code Files\0*.txt;*.md;*.sql;*.json;*.js;*.cpp;*.h\0All Files\0*.*\0";
        ofn.lpstrFile = filePath;
        ofn.nMaxFile = MAX_PATH;
        ofn.Flags = OFN_FILEMUSTEXIST | OFN_HIDEREADONLY;
        if (GetOpenFileNameW(&ofn)) {
            if (LoadTextFromFile(filePath)) {
                g_currentFile = filePath;
                g_isModified = false;
                UpdateWindowTitle(hwnd);
                UpdateStatusBar();
            }
        }
    }

    void DoSaveFile(HWND hwnd, bool saveAs) {
        if (saveAs || g_currentFile.empty()) {
            wchar_t filePath[MAX_PATH] = L"note.md";
            OPENFILENAMEW ofn{};
            ofn.lStructSize = sizeof(ofn);
            ofn.hwndOwner = hwnd;
            ofn.lpstrFilter = L"Markdown (*.md)\0*.md\0Text (*.txt)\0*.txt\0All Files\0*.*\0";
            ofn.lpstrFile = filePath;
            ofn.nMaxFile = MAX_PATH;
            ofn.Flags = OFN_OVERWRITEPROMPT;
            if (!GetSaveFileNameW(&ofn)) return;
            g_currentFile = filePath;
        }
        if (SaveTextToFile(g_currentFile)) {
            g_isModified = false;
            UpdateWindowTitle(hwnd);
        }
    }

    void ShowHealthMetricsDialog(HWND hwnd) {
        MEMORYSTATUSEX mem{};
        mem.dwLength = sizeof(mem);
        GlobalMemoryStatusEx(&mem);

        PROCESS_MEMORY_COUNTERS_EX pmc{};
        GetProcessMemoryInfo(GetCurrentProcess(), reinterpret_cast<PROCESS_MEMORY_COUNTERS*>(&pmc), sizeof(pmc));

        ULONGLONG uptimeSec = (GetTickCount64() - g_startTick) / 1000;
        SYSTEM_INFO sysInfo{};
        GetSystemInfo(&sysInfo);

        std::wostringstream oss;
        oss << L"Application Status: HEALTHY\n"
            << L"Runtime: Native Win32 C++ (x64/x86)\n"
            << L"Active Tier: " << g_activeTier << L"\n"
            << L"Uptime: " << uptimeSec << L"s\n"
            << L"Process Working Set: " << (pmc.WorkingSetSize / 1024) << L" KB\n"
            << L"Private Bytes: " << (pmc.PrivateUsage / 1024) << L" KB\n"
            << L"System RAM Load: " << mem.dwMemoryLoad << L"% (" << sysInfo.dwNumberOfProcessors << L" CPU cores)";
        MessageBoxW(hwnd, oss.str().c_str(), L"Notepad Win32 - Health Metrics", MB_OK | MB_ICONINFORMATION);
    }

    HMENU BuildMainMenu() {
        HMENU hBar = CreateMenu();

        HMENU hFile = CreatePopupMenu();
        AppendMenuW(hFile, MF_STRING, ID_FILE_NEW, L"&New\tCtrl+N");
        AppendMenuW(hFile, MF_STRING, ID_FILE_OPEN, L"&Open...\tCtrl+O");
        AppendMenuW(hFile, MF_STRING, ID_FILE_SAVE, L"&Save\tCtrl+S");
        AppendMenuW(hFile, MF_STRING, ID_FILE_SAVEAS, L"Save &As...");
        AppendMenuW(hFile, MF_SEPARATOR, 0, nullptr);
        AppendMenuW(hFile, MF_STRING, ID_FILE_EXIT, L"E&xit");

        HMENU hEdit = CreatePopupMenu();
        AppendMenuW(hEdit, MF_STRING, ID_EDIT_UNDO, L"&Undo\tCtrl+Z");
        AppendMenuW(hEdit, MF_SEPARATOR, 0, nullptr);
        AppendMenuW(hEdit, MF_STRING, ID_EDIT_CUT, L"Cu&t\tCtrl+X");
        AppendMenuW(hEdit, MF_STRING, ID_EDIT_COPY, L"&Copy\tCtrl+C");
        AppendMenuW(hEdit, MF_STRING, ID_EDIT_PASTE, L"&Paste\tCtrl+V");
        AppendMenuW(hEdit, MF_SEPARATOR, 0, nullptr);
        AppendMenuW(hEdit, MF_STRING, ID_EDIT_SELECTALL, L"Select &All\tCtrl+A");

        HMENU hView = CreatePopupMenu();
        AppendMenuW(hView, MF_STRING, ID_VIEW_DARKMODE, L"Toggle &Dark Mode");
        AppendMenuW(hView, MF_STRING, ID_VIEW_HEALTH, L"&Health Metrics Dashboard...");

        HMENU hTier = CreatePopupMenu();
        AppendMenuW(hTier, MF_STRING, ID_TIER_FREEMIUM, L"Freemium ($0/mo)");
        AppendMenuW(hTier, MF_STRING, ID_TIER_BASIC, L"Basic ($4/mo)");
        AppendMenuW(hTier, MF_STRING, ID_TIER_PRO, L"Pro ($12/mo)");
        AppendMenuW(hTier, MF_STRING, ID_TIER_MAX, L"Max ($29/mo)");

        HMENU hHelp = CreatePopupMenu();
        AppendMenuW(hHelp, MF_STRING, ID_HELP_WELCOME, L"&Welcome Note");
        AppendMenuW(hHelp, MF_STRING, ID_HELP_ABOUT, L"&About Notepad Win32");

        AppendMenuW(hBar, MF_POPUP, reinterpret_cast<UINT_PTR>(hFile), L"&File");
        AppendMenuW(hBar, MF_POPUP, reinterpret_cast<UINT_PTR>(hEdit), L"&Edit");
        AppendMenuW(hBar, MF_POPUP, reinterpret_cast<UINT_PTR>(hView), L"&View");
        AppendMenuW(hBar, MF_POPUP, reinterpret_cast<UINT_PTR>(hTier), L"&Plans");
        AppendMenuW(hBar, MF_POPUP, reinterpret_cast<UINT_PTR>(hHelp), L"&Help");
        return hBar;
    }
}

LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    switch (msg) {
        case WM_CREATE: {
            g_startTick = GetTickCount64();
            g_hDarkBrush = CreateSolidBrush(RGB(15, 23, 42));
            g_hLightBrush = CreateSolidBrush(RGB(248, 250, 252));

            g_hEdit = CreateWindowExW(
                0, L"EDIT", kWelcomeText,
                WS_CHILD | WS_VISIBLE | WS_VSCROLL | ES_LEFT | ES_MULTILINE | ES_AUTOVSCROLL | ES_WANTRETURN,
                0, 0, 100, 100, hwnd, reinterpret_cast<HMENU>(IDC_EDITOR), nullptr, nullptr
            );

            g_hFont = CreateFontW(
                -15, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE,
                DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS,
                CLEARTYPE_QUALITY, FIXED_PITCH | FF_MODERN, L"Consolas"
            );
            SendMessageW(g_hEdit, WM_SETFONT, reinterpret_cast<WPARAM>(g_hFont), TRUE);

            g_hStatus = CreateWindowExW(
                0, STATUSCLASSNAMEW, nullptr,
                WS_CHILD | WS_VISIBLE | SBARS_SIZEGRIP,
                0, 0, 0, 0, hwnd, reinterpret_cast<HMENU>(IDC_STATUSBAR), nullptr, nullptr
            );

            UpdateWindowTitle(hwnd);
            UpdateStatusBar();
            return 0;
        }
        case WM_SIZE: {
            RECT rc{};
            GetClientRect(hwnd, &rc);
            SendMessageW(g_hStatus, WM_SIZE, 0, 0);
            RECT stRc{};
            GetWindowRect(g_hStatus, &stRc);
            int statusH = stRc.bottom - stRc.top;
            MoveWindow(g_hEdit, 0, 0, rc.right, rc.bottom - statusH, TRUE);
            return 0;
        }
        case WM_CTLCOLOREDIT: {
            HDC hdc = reinterpret_cast<HDC>(wParam);
            if (g_darkMode) {
                SetTextColor(hdc, RGB(226, 232, 240));
                SetBkColor(hdc, RGB(15, 23, 42));
                return reinterpret_cast<LRESULT>(g_hDarkBrush);
            } else {
                SetTextColor(hdc, RGB(15, 23, 42));
                SetBkColor(hdc, RGB(248, 250, 252));
                return reinterpret_cast<LRESULT>(g_hLightBrush);
            }
        }
        case WM_COMMAND: {
            if (LOWORD(wParam) == IDC_EDITOR && HIWORD(wParam) == EN_CHANGE) {
                g_isModified = true;
                UpdateWindowTitle(hwnd);
                UpdateStatusBar();
                return 0;
            }
            switch (LOWORD(wParam)) {
                case ID_FILE_NEW:
                    SetWindowTextW(g_hEdit, L"");
                    g_currentFile.clear();
                    g_isModified = false;
                    UpdateWindowTitle(hwnd);
                    UpdateStatusBar();
                    break;
                case ID_FILE_OPEN:
                    DoOpenFile(hwnd);
                    break;
                case ID_FILE_SAVE:
                    DoSaveFile(hwnd, false);
                    break;
                case ID_FILE_SAVEAS:
                    DoSaveFile(hwnd, true);
                    break;
                case ID_FILE_EXIT:
                    PostMessageW(hwnd, WM_CLOSE, 0, 0);
                    break;
                case ID_EDIT_UNDO:
                    SendMessageW(g_hEdit, WM_UNDO, 0, 0);
                    break;
                case ID_EDIT_CUT:
                    SendMessageW(g_hEdit, WM_CUT, 0, 0);
                    break;
                case ID_EDIT_COPY:
                    SendMessageW(g_hEdit, WM_COPY, 0, 0);
                    break;
                case ID_EDIT_PASTE:
                    SendMessageW(g_hEdit, WM_PASTE, 0, 0);
                    break;
                case ID_EDIT_SELECTALL:
                    SendMessageW(g_hEdit, EM_SETSEL, 0, -1);
                    break;
                case ID_VIEW_DARKMODE:
                    g_darkMode = !g_darkMode;
                    InvalidateRect(g_hEdit, nullptr, TRUE);
                    UpdateStatusBar();
                    break;
                case ID_VIEW_HEALTH:
                    ShowHealthMetricsDialog(hwnd);
                    break;
                case ID_TIER_FREEMIUM:
                    g_activeTier = L"Freemium ($0/mo)";
                    UpdateWindowTitle(hwnd);
                    UpdateStatusBar();
                    break;
                case ID_TIER_BASIC:
                    g_activeTier = L"Basic ($4/mo)";
                    UpdateWindowTitle(hwnd);
                    UpdateStatusBar();
                    break;
                case ID_TIER_PRO:
                    g_activeTier = L"Pro ($12/mo)";
                    UpdateWindowTitle(hwnd);
                    UpdateStatusBar();
                    break;
                case ID_TIER_MAX:
                    g_activeTier = L"Max ($29/mo)";
                    UpdateWindowTitle(hwnd);
                    UpdateStatusBar();
                    break;
                case ID_HELP_WELCOME:
                    SetWindowTextW(g_hEdit, kWelcomeText);
                    g_currentFile.clear();
                    g_isModified = false;
                    UpdateWindowTitle(hwnd);
                    UpdateStatusBar();
                    break;
                case ID_HELP_ABOUT:
                    MessageBoxW(
                        hwnd,
                        L"Notepad Win32 Native Edition v1.0.4\nSeparate pure Win32 C++ executable (no Electron runtime).",
                        L"About Notepad Win32",
                        MB_OK | MB_ICONINFORMATION
                    );
                    break;
            }
            return 0;
        }
        case WM_DESTROY:
            if (g_hFont) DeleteObject(g_hFont);
            if (g_hDarkBrush) DeleteObject(g_hDarkBrush);
            if (g_hLightBrush) DeleteObject(g_hLightBrush);
            PostQuitMessage(0);
            return 0;
    }
    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

int WINAPI wWinMain(HINSTANCE hInstance, HINSTANCE, PWSTR, int nCmdShow) {
    INITCOMMONCONTROLSEX icex{ sizeof(icex), ICC_BAR_CLASSES };
    InitCommonControlsEx(&icex);

    const wchar_t CLASS_NAME[] = L"NotepadWin32Class";
    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInstance;
    wc.lpszClassName = CLASS_NAME;
    wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    wc.hbrBackground = reinterpret_cast<HBRUSH>(COLOR_WINDOW + 1);
    RegisterClassExW(&wc);

    HWND hwnd = CreateWindowExW(
        0, CLASS_NAME, L"Notepad Win32",
        WS_OVERLAPPEDWINDOW,
        CW_USEDEFAULT, CW_USEDEFAULT, 960, 640,
        nullptr, BuildMainMenu(), hInstance, nullptr
    );
    if (!hwnd) return 1;

    ShowWindow(hwnd, nCmdShow);
    UpdateWindow(hwnd);

    MSG msg{};
    while (GetMessageW(&msg, nullptr, 0, 0)) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    return static_cast<int>(msg.wParam);
}
