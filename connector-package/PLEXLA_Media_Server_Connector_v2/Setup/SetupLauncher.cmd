@echo off
setlocal
title PLEXLA Media Server Connector v2 - Setup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install.ps1"
echo.
echo Press any key to close this window.
pause >nul
