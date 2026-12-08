#Requires -Version 5.1
[CmdletBinding()]
param()
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_Common.ps1")
Ensure-PlexlaAdmin $PSCommandPath

Write-PlexlaBanner "Start"
$task = Get-PlexlaTask
if (-not $task) { throw "The PLEXLA Connector task is not registered. Run Setup\Install.ps1 first." }
Start-ScheduledTask -TaskName "Connector" -TaskPath "\PLEXLA\"
Start-Sleep -Seconds 4
& (Join-Path $PSScriptRoot "Status.ps1")
