cmake_minimum_required(VERSION 3.20)
project(NotepadWin32 VERSION 1.0.4 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_executable(NotepadWin32 WIN32
    src/main.cpp
    src/resource.h
)

target_compile_definitions(NotepadWin32 PRIVATE UNICODE _UNICODE)
target_link_libraries(NotepadWin32 PRIVATE comctl32 comdlg32 psapi user32 gdi32)
