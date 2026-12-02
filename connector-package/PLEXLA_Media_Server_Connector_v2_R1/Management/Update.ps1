#Requires -Version 5.1
<#
Applies a newer PLEXLA connector package ZIP. Validates SHA256SUMS.txt,
backs up the current installation, stops the connector, replaces program files,
and starts it again. Configuration and credentials in ProgramData are preserved.
#>
[CmdletBinding()]
param([Parameter(Mandatory = $true)][string]$PackageZip)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_Common.ps1")

Write-PlexlaBanner "Update"
if (-not (Test-Path $PackageZip)) { throw "Package not found: $PackageZip" }
$paths = Get-PlexlaPaths
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$temp = Join-Path $env:TEMP ("plexla-update-" + $stamp)
New-Item -ItemType Directory -Path $temp -Force | Out-Null

try {
    Expand-Archive -Path $PackageZip -DestinationPath $temp -Force
    $root = Get-ChildItem $temp -Directory | Where-Object { Test-Path (Join-Path $_.FullName "VERSION.txt") } | Select-Object -First 1
    if (-not $root) { throw "VERSION.txt not found in the update package." }
    $sums = Join-Path $root.FullName "SHA256SUMS.txt"
    if (-not (Test-Path $sums)) { throw "SHA256SUMS.txt missing from the update package." }
    foreach ($line in Get-Content $sums) {
        if (-not $line.Trim()) { continue }
        $parts = $line -split "\s+", 2
        if ($parts.Count -ne 2) { continue }
        $expected = $parts[0].ToUpper()
        $rel = $parts[1].TrimStart("*").Trim()
        $file = Join-Path $root.FullName $rel
        if (-not (Test-Path $file)) { throw "Checksum entry missing file: $rel" }
        $actual = (Get-FileHash $file -Algorithm SHA256).Hash.ToUpper()
        if ($actual -ne $expected) { throw "Checksum mismatch: $rel" }
    }
    Write-Host "  Package checksums verified." -ForegroundColor Green

    & (Join-Path $PSScriptRoot "Stop.ps1")
    $backup = Join-Path $paths.Data ("backups\connector-" + $stamp)
    New-Item -ItemType Directory -Path $backup -Force | Out-Null
    Copy-Item (Join-Path $paths.Root "*") $backup -Recurse -Force
    Write-Host "  Backup: $backup" -ForegroundColor Gray

    foreach ($folder in @("Connector", "Management", "Setup", "Migration", "Documentation")) {
        $src = Join-Path $root.FullName $folder
        if (Test-Path $src) {
            $dst = Join-Path $paths.Root $folder
            if (Test-Path $dst) { Remove-Item $dst -Recurse -Force }
            Copy-Item $src $dst -Recurse -Force
        }
    }
    foreach ($file in @("README.txt", "VERSION.txt")) {
        $src = Join-Path $root.FullName $file
        if (Test-Path $src) { Copy-Item $src $paths.Root -Force }
    }
    Set-PlexlaAcl $paths.Root
    try {
        & (Join-Path $PSScriptRoot "Start.ps1")
    } catch {
        Write-Host "  Update failed to start. Restoring the previous version..." -ForegroundColor Red
        & (Join-Path $PSScriptRoot "Stop.ps1")
        Copy-Item (Join-Path $backup "*") $paths.Root -Recurse -Force
        & (Join-Path $PSScriptRoot "Start.ps1")
        throw "Update failed and the previous version was restored."
    }
    Write-Host "  Update completed. Configuration and credentials were preserved." -ForegroundColor Green
} finally {
    Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
}
