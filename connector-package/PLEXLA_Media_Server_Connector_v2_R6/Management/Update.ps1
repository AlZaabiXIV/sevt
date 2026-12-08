#Requires -Version 5.1
<#
Applies a newer PLEXLA connector package ZIP using a safe staged procedure.

Preflight (before anything is stopped):
  - ZIP exists and extracts
  - SHA256SUMS.txt verifies every packaged file
  - required runtime modules exist (server.js, package.json, trailer-match.js)
  - the package version is not older than the installed version
  - Node.js is available

Then: backup -> stop -> stage -> merge -> start -> health check.
If the health check fails, the previous installation is restored and verified.
Configuration and credentials in ProgramData are never modified.
#>
[CmdletBinding()]
param([Parameter(Mandatory = $true)][string]$PackageZip)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_Common.ps1")

function Get-PackageVersion {
    param([string]$Root)
    $v = Join-Path $Root "VERSION.txt"
    if (-not (Test-Path $v)) { return $null }
    $first = (Get-Content $v -TotalCount 1)
    if ($first -match "\((\d+\.\d+\.\d+)\)") { return [version]$Matches[1] }
    return $null
}

function Wait-PlexlaHealth {
    param([int]$Attempts = 20)
    for ($i = 0; $i -lt $Attempts; $i++) {
        Start-Sleep -Milliseconds 900
        try {
            $st = Invoke-PlexlaStatus -TimeoutSec 3
            if ($st -and $st.ok) { return $st }
        } catch { }
    }
    return $null
}

Write-PlexlaBanner "Update"
if (-not (Test-Path $PackageZip)) { throw "Package not found: $PackageZip" }
$paths = Get-PlexlaPaths
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$temp = Join-Path $env:TEMP ("plexla-update-" + $stamp)
New-Item -ItemType Directory -Path $temp -Force | Out-Null
$backup = $null
$stopped = $false

try {
    # ---------- preflight ----------
    Expand-Archive -Path $PackageZip -DestinationPath $temp -Force
    $root = Get-ChildItem $temp -Directory | Where-Object { Test-Path (Join-Path $_.FullName "VERSION.txt") } | Select-Object -First 1
    if (-not $root) { throw "VERSION.txt not found in the update package." }
    $null = Test-PlexlaPackage $root.FullName
    Write-Host "  Package checksums verified." -ForegroundColor Green

    $null = Test-PlexlaRuntimeFiles (Join-Path $root.FullName "Connector")
    $null = Test-PlexlaPackageCompleteness $root.FullName
    $expectedVersion = Get-PackageVersion $root.FullName
    if (-not $expectedVersion) { throw "The package VERSION.txt does not declare a version." }
    $packagedFiles = @(Get-ChildItem -Path $root.FullName -Recurse -File | ForEach-Object { $_.FullName.Substring($root.FullName.Length).TrimStart('') })
    foreach ($req in @("Management\Start.ps1", "Management\Stop.ps1", "Setup\Configure.ps1", "README.txt")) {
        if (-not (Test-Path (Join-Path $root.FullName $req))) { throw "Package structure invalid: $req is missing." }
    }
    $newVer = Get-PackageVersion $root.FullName
    $oldVer = Get-PackageVersion $paths.Root
    if ($newVer -and $oldVer -and $newVer -lt $oldVer) {
        throw ("Package " + $newVer + " is older than the installed " + $oldVer + ". Update rejected.")
    }
    $node = Get-PlexlaNode
    if (-not $node) { throw "Node.js was not found. Install Node.js 18 or newer first." }
    Write-Host ("  Package " + $newVer + " is complete and compatible.") -ForegroundColor Green

    # ---------- backup ----------
    $backup = Join-Path $paths.Data ("backups\connector-" + $stamp)
    New-Item -ItemType Directory -Path $backup -Force | Out-Null
    Copy-Item (Join-Path $paths.Root "*") $backup -Recurse -Force
    $cfgBackup = Join-Path $paths.Data ("backups\config-" + $stamp + ".json")
    if (Test-Path $paths.Config) { Copy-Item $paths.Config $cfgBackup -Force }
    Write-Host "  Backup: $backup" -ForegroundColor Gray

    # ---------- stop ----------
    & (Join-Path $PSScriptRoot "Stop.ps1")
    $stopped = $true

    # ---------- stage and merge ----------
    foreach ($folder in @("Connector", "Management", "Setup", "Migration", "Documentation")) {
        $src = Join-Path $root.FullName $folder
        if (Test-Path $src) {
            $dst = Join-Path $paths.Root $folder
            if (-not (Test-Path $dst)) { New-Item -ItemType Directory -Path $dst -Force | Out-Null }
            Copy-Item (Join-Path $src "*") $dst -Recurse -Force
        }
    }
    foreach ($file in @("README.txt", "VERSION.txt")) {
        $src = Join-Path $root.FullName $file
        if (Test-Path $src) { Copy-Item $src $paths.Root -Force }
    }
    $null = Test-PlexlaRuntimeFiles $paths.Connector
    Set-PlexlaAcl $paths.Root

    # ---------- start and verify ----------
    & (Join-Path $PSScriptRoot "Start.ps1")
    $health = Wait-PlexlaHealth
    if (-not $health) { throw "The updated connector did not pass its health check." }
    if ([string]$health.version -ne [string]$expectedVersion) {
        throw ("The running connector reports v" + $health.version + " but the package declares v" + $expectedVersion + ".")
    }
    Write-Host ("  Connector v" + $health.version + " is running the expected build.") -ForegroundColor Green
    if ($health.plex -and [string]$health.plex.upstream -ne "online") {
        Write-Host ("  Plex upstream is currently " + $health.plex.upstream + ". The connector itself updated successfully; check Plex Media Server separately.") -ForegroundColor Yellow
    } else {
        Write-Host "  Plex upstream is online." -ForegroundColor Green
    }
    Write-Host "  Configuration and credentials were preserved." -ForegroundColor Green
} catch {
    $reason = $_.Exception.Message
    Write-Host ("  Update failed: " + $reason) -ForegroundColor Red
    if ($backup -and (Test-Path $backup)) {
        Write-Host "  Restoring the previous installation..." -ForegroundColor Yellow
        try {
            try { & (Join-Path $PSScriptRoot "Stop.ps1") } catch { }
            Copy-Item (Join-Path $backup "*") $paths.Root -Recurse -Force
            if ($cfgBackup -and (Test-Path $cfgBackup)) { Copy-Item $cfgBackup $paths.Config -Force }
            foreach ($rel in $packagedFiles) {
                $inBackup = Test-Path (Join-Path $backup $rel)
                if (-not $inBackup) {
                    $introduced = Join-Path $paths.Root $rel
                    if (Test-Path $introduced) { Remove-Item $introduced -Force -ErrorAction SilentlyContinue }
                }
            }
            & (Join-Path $PSScriptRoot "Start.ps1")
            $restored = Wait-PlexlaHealth
            if ($restored) {
                Write-Host ("  Previous connector v" + $restored.version + " restored and healthy.") -ForegroundColor Green
            } else {
                Write-Host "  The previous version was copied back but its health check failed. Review the logs." -ForegroundColor Red
            }
        } catch {
            Write-Host ("  Recovery error: " + $_.Exception.Message) -ForegroundColor Red
            Write-Host ("  Backup retained at: " + $backup) -ForegroundColor Yellow
        }
    }
    throw "Update failed and was rolled back where possible. See the message above."
} finally {
    Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
}
