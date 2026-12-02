#Requires -Version 5.1
<#
PLEXLA Media Server Connector v2 - guided installer.
Run by double-clicking SetupLauncher.cmd, or:
  powershell -NoProfile -ExecutionPolicy Bypass -File .\Install.ps1

Read-only detection without changes:
  powershell -NoProfile -ExecutionPolicy Bypass -File .\Install.ps1 -InspectOnly
#>
[CmdletBinding()]
param(
    [string]$InstallDir = "$env:ProgramFiles\PLEXLA\Connector",
    [string]$DataDir = "$env:ProgramData\PLEXLA",
    [int]$Port = 4000,
    [switch]$InspectOnly,
    [switch]$NoElevate
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "..\Management\_Common.ps1")

function Test-Admin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    $p = New-Object Security.Principal.WindowsPrincipal($id)
    return $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-PlexPath {
    $candidates = @(
        (Join-Path $env:ProgramFiles "Plex\Plex Media Server"),
        (Join-Path ${env:ProgramFiles(x86)} "Plex\Plex Media Server")
    )
    foreach ($c in $candidates) {
        if ($c -and (Test-Path (Join-Path $c "Plex Media Server.exe"))) { return $c }
    }
    return $null
}

function Test-PlexHttp {
    try {
        $r = Invoke-WebRequest -Uri "http://127.0.0.1:32400/identity" -UseBasicParsing -TimeoutSec 5
        return [pscustomobject]@{ Ok = $true; Status = [int]$r.StatusCode }
    } catch {
        return [pscustomobject]@{ Ok = $false; Status = $_.Exception.Message }
    }
}

function Show-Inspection {
    $os = Get-CimInstance Win32_OperatingSystem
    $disk = Get-PSDrive -Name ($env:SystemDrive.TrimEnd(":")) -ErrorAction SilentlyContinue
    $freeGb = if ($disk) { [math]::Round($disk.Free / 1GB, 1) } else { 0 }
    $plexPath = Get-PlexPath
    $plexHttp = Test-PlexHttp
    $nodePath = Get-PlexlaNode
    $nodeVer = Get-PlexlaNodeVersion $nodePath
    $existing = Test-Path (Join-Path $InstallDir "Connector\server.js")
    $portUsed = Test-PlexlaPort $Port
    $cloudflared = Get-Command cloudflared.exe -ErrorAction SilentlyContinue
    if (-not $cloudflared -and (Test-Path (Join-Path $DataDir "bin\cloudflared.exe"))) {
        $cloudflared = Get-Item (Join-Path $DataDir "bin\cloudflared.exe")
    }

    Write-CheckLine "Windows" ($os.Caption + " " + $os.Version) "INFO"
    Write-CheckLine "Administrator" ($(if (Test-Admin) { "YES" } else { "NO" })) $(if (Test-Admin) { "PASS" } else { "WARN" })
    Write-CheckLine "Free disk" ("$freeGb GB") $(if ($freeGb -ge 1) { "PASS" } else { "FAIL" })
    Write-CheckLine "Plex installation" ($(if ($plexPath) { $plexPath } else { "NOT FOUND" })) $(if ($plexPath) { "PASS" } else { "WARN" })
    Write-CheckLine "Plex server" ($(if ($plexHttp.Ok) { "HTTP " + $plexHttp.Status } else { $plexHttp.Status })) $(if ($plexHttp.Ok) { "PASS" } else { "WARN" })
    Write-CheckLine "Node.js" ($(if ($nodePath) { "$nodeVer at $nodePath" } else { "NOT FOUND" })) $(if ($nodePath) { "PASS" } else { "FAIL" })
    Write-CheckLine "Existing connector" ($(if ($existing) { $InstallDir } else { "NOT INSTALLED" })) "INFO"
    Write-CheckLine "Port $Port" ($(if ($portUsed) { "IN USE" } else { "AVAILABLE" })) $(if ($portUsed) { "WARN" } else { "PASS" })
    Write-CheckLine "cloudflared" ($(if ($cloudflared) { $cloudflared.Source } else { "NOT FOUND" })) $(if ($cloudflared) { "PASS" } else { "WARN" })

    return [pscustomobject]@{
        Windows = $os.Caption
        Admin = (Test-Admin)
        FreeGb = $freeGb
        PlexPath = $plexPath
        PlexHttp = $plexHttp
        Node = $nodePath
        NodeVersion = $nodeVer
        Existing = $existing
        PortUsed = $portUsed
        Cloudflared = $cloudflared
    }
}

function Ensure-Node {
    param([string]$NodePath)
    $major = 0
    if ($NodePath) {
        $ver = Get-PlexlaNodeVersion $NodePath
        if ($ver -match "^v(\d+)") { $major = [int]$Matches[1] }
    }
    if ($major -ge 18) { return $NodePath }

    Write-Host ""
    Write-Host "A supported Node.js runtime (18 or newer) was not found." -ForegroundColor Yellow
    $winget = Get-Command winget.exe -ErrorAction SilentlyContinue
    if ($winget) {
        $answer = Read-Host "Install the current Node.js LTS with winget now? [Y/n]"
        if ($answer -eq "" -or $answer -match "^[Yy]") {
            & winget.exe install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
            if ($LASTEXITCODE -ne 0) { throw "winget could not install Node.js. Install it manually from https://nodejs.org/en/download and re-run Setup." }
            $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
            $NodePath = Get-PlexlaNode
            if ($NodePath) { return $NodePath }
        }
    }
    Write-Host "Install the current Node.js LTS from https://nodejs.org/en/download, then re-run Setup." -ForegroundColor Yellow
    throw "Node.js 18+ is required."
}

function Ensure-CloudflaredOptional {
    $answer = Read-Host "Configure a named Cloudflare Tunnel now? [y/N]"
    if ($answer -match "^[Yy]") {
        & (Join-Path $PSScriptRoot "Cloudflare.ps1") -DataDir $DataDir
    } else {
        Write-Host "Skipped. Configure the tunnel later with Setup\Cloudflare.ps1." -ForegroundColor Gray
    }
}

# ------------------------------------------------------------------ start
if (-not $InspectOnly -and -not (Test-Admin) -and -not $NoElevate) {
    Write-Host "Administrator privileges are required. Re-opening elevated..." -ForegroundColor Yellow
    $argLine = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -InstallDir `"$InstallDir`" -DataDir `"$DataDir`" -Port $Port"
    Start-Process -FilePath "powershell.exe" -Verb RunAs -ArgumentList $argLine
    exit
}

Write-PlexlaBanner "Dedicated Windows installation"
Write-Host "  This installs the protected connector only. Plex Media Server and your" -ForegroundColor Gray
Write-Host "  media files are not modified." -ForegroundColor Gray
Write-Host ""

$inspect = Show-Inspection

if ($InspectOnly) {
    Write-Host ""
    Write-Host "Inspection finished. No changes were made." -ForegroundColor Cyan
    exit 0
}

if (-not $inspect.Admin) { throw "Administrator privileges are required for installation." }
if ($inspect.FreeGb -lt 1) { throw "At least 1 GB of free disk space is required." }
if ($inspect.PortUsed) {
    $newPort = Read-Host "Port $Port is in use. Enter another local port [4001]"
    if ($newPort) { $Port = [int]$newPort }
    if (Test-PlexlaPort $Port) { throw "Port $Port is also in use." }
}

$nodePath = Ensure-Node $inspect.Node

$confirm = Read-Host "Install to `"$InstallDir`" with data in `"$DataDir`"? [Y/n]"
if ($confirm -and $confirm -notmatch "^[Yy]") { Write-Host "Cancelled."; exit 0 }

$packageRoot = Split-Path -Parent $PSScriptRoot
foreach ($required in @("Connector\server.js", "Management\_Common.ps1", "Setup\Configure.ps1", "Migration\import-owner-history.mjs")) {
    if (-not (Test-Path (Join-Path $packageRoot $required))) { throw "Package is incomplete: missing $required" }
}

New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $DataDir "logs") -Force | Out-Null

if ($inspect.Existing) {
    $backup = Join-Path $DataDir ("backups\connector-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
    New-Item -ItemType Directory -Path $backup -Force | Out-Null
    Copy-Item (Join-Path $InstallDir "*") $backup -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "  Previous installation backed up to $backup" -ForegroundColor Gray
}

foreach ($folder in @("Connector", "Management", "Setup", "Migration", "Documentation")) {
    $src = Join-Path $packageRoot $folder
    if (Test-Path $src) {
        Copy-Item $src (Join-Path $InstallDir $folder) -Recurse -Force
    }
}
foreach ($file in @("README.txt", "VERSION.txt")) {
    if (Test-Path (Join-Path $packageRoot $file)) { Copy-Item (Join-Path $packageRoot $file) $InstallDir -Force }
}

# Configuration (writes protected config.json and token.txt).
try {
    & (Join-Path $InstallDir "Setup\Configure.ps1") -InstallDir $InstallDir -DataDir $DataDir -Port $Port
} catch {
    throw "Configuration failed: $($_.Exception.Message)"
}

$logDir = Join-Path $DataDir "logs"
$logFile = Join-Path $logDir "connector.log"
$configFile = Join-Path $DataDir "config.json"
$runCmd = Join-Path $InstallDir "RunConnector.cmd"
$runBody = @"
@echo off
setlocal
set "PLEXLA_CONFIG=$configFile"
set "PLEXLA_DATA_DIR=$DataDir"
if not exist "$logDir" mkdir "$logDir"
"$nodePath" "$InstallDir\Connector\server.js" >> "$logFile" 2>&1
"@
[IO.File]::WriteAllText($runCmd, $runBody, (New-Object Text.ASCIIEncoding))

$action = New-ScheduledTaskAction -Execute "cmd.exe" -Argument ('/c "{0}"' -f $runCmd) -WorkingDirectory $InstallDir
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName "Connector" -TaskPath "\PLEXLA\" -Description "PLEXLA Media Server Connector v2" -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null

Set-PlexlaAcl $InstallDir
Set-PlexlaAcl $DataDir

Start-ScheduledTask -TaskName "Connector" -TaskPath "\PLEXLA\"
Start-Sleep -Seconds 5

Write-Host ""
Write-Host "  Installation summary" -ForegroundColor Yellow
Write-Host "  --------------------" -ForegroundColor DarkGray
Write-CheckLine "Connector files" "INSTALLED" "PASS"
Write-CheckLine "Automatic startup" "SCHEDULED TASK AT BOOT" "PASS"
try {
    $st = Invoke-PlexlaStatus
    Write-CheckLine "Connector process" "RUNNING" "PASS"
    Write-CheckLine "Local Plex" $st.plex.upstream $(if ($st.plex.upstream -eq "online") { "PASS" } else { "WARN" })
} catch {
    Write-CheckLine "Connector process" "NOT VERIFIED" "FAIL"
    Write-Host "  Check $logFile" -ForegroundColor Yellow
}
Write-Host ""
Write-Host "  Remote connection is a separate stage. Run Setup\Cloudflare.ps1 after" -ForegroundColor Gray
Write-Host "  creating the named tunnel and public hostname." -ForegroundColor Gray
Write-Host ""

Ensure-CloudflaredOptional

Write-Host ""
Write-Host "  Setup finished. Use Management\Status.ps1 and Management\Diagnostics.ps1." -ForegroundColor Green
Write-Host "  The installation manual is in Documentation." -ForegroundColor Gray
