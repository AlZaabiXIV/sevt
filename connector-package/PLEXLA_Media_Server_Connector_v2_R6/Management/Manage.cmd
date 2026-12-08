@echo off
setlocal EnableExtensions EnableDelayedExpansion
:menu
cls
echo.
echo   PLEXLA Media Server Connector v2 - Management
echo   ============================================
echo.
echo   1. Status
echo   2. Start
echo   3. Stop
echo   4. Restart
echo   5. Diagnostics
echo   6. Configure
echo   7. Update from package ZIP
echo   8. Uninstall
echo   9. Set TMDB / YouTube trailer keys (private)
echo  10. Test trailer providers (live authentication)
echo   0. Exit
echo.
set "CHOICE="
set /p "CHOICE=Select an option: "
if "%CHOICE%"=="1" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Status.ps1" & pause & goto menu
if "%CHOICE%"=="2" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start.ps1" & pause & goto menu
if "%CHOICE%"=="3" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Stop.ps1" & pause & goto menu
if "%CHOICE%"=="4" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Restart.ps1" & pause & goto menu
if "%CHOICE%"=="5" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Diagnostics.ps1" & pause & goto menu
if "%CHOICE%"=="6" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\Setup\Configure.ps1" & pause & goto menu
if "%CHOICE%"=="7" goto doUpdate
if "%CHOICE%"=="8" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Uninstall.ps1" & pause & goto menu
if "%CHOICE%"=="9" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Set-TrailerKeys.ps1" & pause & goto menu
if "%CHOICE%"=="10" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Test-Providers.ps1" & pause & goto menu
if "%CHOICE%"=="0" exit /b 0
goto menu

:doUpdate
echo.
set "PKGZIP="
set /p "PKGZIP=Package ZIP path (or drag the file here): "
if not defined PKGZIP goto menu
rem Strip surrounding quotes that Explorer or drag-and-drop may add.
set "PKGZIP=!PKGZIP:"=!"
if not exist "!PKGZIP!" (
  echo Package not found: !PKGZIP!
  pause
  goto menu
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Update.ps1" -PackageZip "!PKGZIP!"
pause
goto menu
