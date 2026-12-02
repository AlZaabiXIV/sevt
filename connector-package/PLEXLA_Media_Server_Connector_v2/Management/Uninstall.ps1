#Requires -Version 5.1
<#
Removes only the PLEXLA connector. It never uninstalls Plex, deletes media,
removes SEVT accounts, or deletes Supabase records.
#>
[CmdletBinding()]
param(
    [switch]$RemoveConfiguration,
    [switch]$RemoveCloudflareService,
    [switch]$Yes
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_Common.ps1")

Write-PlexlaBanner "Uninstall"
if (-not $Yes) {
    $a = Read-Host "Remove the PLEXLA connector? Plex and media files are not touched. [y/N]"
    if ($a -notmatch "^[Yy]") { Write-Host "Cancelled."; exit 0 }
}

& (Join-Path $PSScriptRoot "Stop.ps1")
$task = Get-PlexlaTask
if ($task) {
    Unregister-ScheduledTask -TaskName "Connector" -TaskPath "\PLEXLA\" -Confirm:$false
    Write-Host "  Scheduled task removed." -ForegroundColor Gray
}
$paths = Get-PlexlaPaths
if (Test-Path $paths.Root) {
    Remove-Item $paths.Root -Recurse -Force
    Write-Host "  Program files removed: $($paths.Root)" -ForegroundColor Gray
}

if ($RemoveCloudflareService) {
    $cf = Join-Path $paths.Data "bin\cloudflared.exe"
    if (Test-Path $cf) {
        & $cf service uninstall
        Write-Host "  Cloudflare Tunnel service removed." -ForegroundColor Gray
    }
}

if ($RemoveConfiguration) {
    if (Test-Path $paths.Data) {
        Remove-Item $paths.Data -Recurse -Force
        Write-Host "  Configuration and local credentials removed: $($paths.Data)" -ForegroundColor Gray
    }
} else {
    Write-Host "  Configuration and credentials preserved in $($paths.Data)." -ForegroundColor Yellow
    Write-Host "  Use -RemoveConfiguration to delete them." -ForegroundColor Gray
}

Write-Host "  Plex Media Server, libraries and media files were not modified." -ForegroundColor Green
