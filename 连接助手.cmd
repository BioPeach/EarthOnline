@echo off
setlocal
cd /d "%~dp0"
codex mcp get earth_online >nul 2>nul
if errorlevel 1 codex mcp add earth_online -- "%~dp0runtime\node.exe" --no-warnings "%~dp0bridge.mjs"
codex mcp get earth_online
pause
