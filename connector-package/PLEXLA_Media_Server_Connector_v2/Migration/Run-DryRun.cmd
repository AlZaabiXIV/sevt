@echo off
title PLEXLA owner history dry run
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Run-DryRun.ps1"
echo.
pause
