#Requires -Version 5.1
[CmdletBinding()]
param()
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_Common.ps1")
Ensure-PlexlaAdmin $PSCommandPath

& (Join-Path $PSScriptRoot "Stop.ps1")
Start-Sleep -Seconds 1
& (Join-Path $PSScriptRoot "Start.ps1")
