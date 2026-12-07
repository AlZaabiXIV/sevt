#Requires -Version 5.1
[CmdletBinding()]
param()
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_Common.ps1")
Ensure-PlexlaAdmin $PSCommandPath

Write-PlexlaBanner "Stop"
$task = Get-PlexlaTask
if ($task) { Stop-ScheduledTask -TaskName "Connector" -TaskPath "\PLEXLA\" -ErrorAction SilentlyContinue }

$paths = Get-PlexlaPaths
$proc = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like "*$($paths.Connector)\server.js*" }
foreach ($p in $proc) {
    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    Write-Host ("  Stopped connector PID " + $p.ProcessId) -ForegroundColor Gray
}
Write-Host "  Connector stopped. Plex Media Server was not touched." -ForegroundColor Green
