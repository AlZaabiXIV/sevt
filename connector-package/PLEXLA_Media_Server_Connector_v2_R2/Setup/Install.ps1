#Requires -Version 5.1
<#
PLEXLA Media Server Connector v2 R1 - guided installer.

Default mode: LOCAL INSTALLATION - REMOTE CONNECTION PENDING.
No domain, Cloudflare account, router change or public exposure is required.

Read-only detection:
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install.ps1 -InspectOnly
#>
[CmdletBinding()]
param(
    [string]$InstallDir = "$env:ProgramFiles\PLEXLA\Connector",
    [string]$DataDir = "$env:ProgramData\PLEXLA",
    [int]$Port = 4000,
    [switch]$InspectOnly,
    [switch]$LocalOnly,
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

function Get-PackageVersion {
    $v = Join-Path (Split-Path -Parent $PSScriptRoot) "VERSION.txt"
    if (Test-Path $v) { return ((Get-Content $v -TotalCount 1) -replace "\s+$", "") }
    return "unknown"
}

function Show-Inspection {
    $packageRoot = Split-Path -Parent $PSScriptRoot
    $os = Get-CimInstance Win32_OperatingSystem
    $disk = Get-PSDrive -Name ($env:SystemDrive.TrimEnd(":")) -ErrorAction SilentlyContinue
    $freeGb = if ($disk) { [math]::Round($disk.Free / 1GB, 1) } else { 0 }
    $plexPath = Get-PlexPath
    $plexHttp = Test-PlexHttp
    $nodePath = Get-PlexlaNode
    $nodeVer = Get-PlexlaNodeVersion $nodePath
    $major = 0
    if ($nodeVer -match "^v(\d+)") { $major = [int]$Matches[1] }
    $existing = Test-Path (Join-Path $InstallDir "Connector\server.js")
    $portUsed = Test-PlexlaPort $Port
    $cloudflared = Get-Command cloudflared.exe -ErrorAction SilentlyContinue
    if (-not $cloudflared -and (Test-Path (Join-Path $DataDir "bin\cloudflared.exe"))) {
        $cloudflared = Get-Item (Join-Path $DataDir "bin\cloudflared.exe")
    }
    $integrity = "NOT CHECKED"
    try { $null = Test-PlexlaPackage $packageRoot; $integrity = "VALID" } catch { $integrity = "FAILED: " + $_.Exception.Message }
    $dataAcl = Get-PlexlaAclStatus $DataDir
    $dataState = if (-not $dataAcl.Exists) { "NOT CREATED" } elseif ($dataAcl.Protected) { "PROTECTED" } else { "NOT PROTECTED" }

    Write-CheckLine "Package" ((Get-PackageVersion) + " at " + $packageRoot) "INFO"
    Write-CheckLine "Package integrity" $integrity $(if ($integrity -eq "VALID") { "PASS" } else { "FAIL" })
    Write-CheckLine "Windows" ($os.Caption + " " + $os.Version) "INFO"
    Write-CheckLine "Administrator" ($(if (Test-Admin) { "YES" } else { "NO" })) $(if (Test-Admin) { "PASS" } else { "WARN" })
    Write-CheckLine "Free disk" ("$freeGb GB") $(if ($freeGb -ge 1) { "PASS" } else { "FAIL" })
    Write-CheckLine "Plex installation" ($(if ($plexPath) { $plexPath } else { "NOT FOUND" })) $(if ($plexPath) { "PASS" } else { "WARN" })
    Write-CheckLine "Plex server" ($(if ($plexHttp.Ok) { "HTTP " + $plexHttp.Status } else { $plexHttp.Status })) $(if ($plexHttp.Ok) { "PASS" } else { "WARN" })
    Write-CheckLine "Node.js" ($(if ($nodePath) { "$nodeVer at $nodePath" } else { "NOT FOUND" })) $(if ($major -ge 18) { "PASS" } else { "FAIL" })
    Write-CheckLine "Node compatibility" ($(if ($major -ge 18) { "SUPPORTED (>=18)" } else { "UNSUPPORTED" })) $(if ($major -ge 18) { "PASS" } else { "FAIL" })
    Write-CheckLine "Existing connector" ($(if ($existing) { $InstallDir } else { "NOT INSTALLED" })) "INFO"
    Write-CheckLine "Port $Port" ($(if ($portUsed) { "IN USE" } else { "AVAILABLE" })) $(if ($portUsed) { "WARN" } else { "PASS" })
    Write-CheckLine "Protected data dir" $dataState $(if ($dataState -eq "PROTECTED" -or $dataState -eq "NOT CREATED") { "PASS" } else { "FAIL" })
    Write-CheckLine "cloudflared" ($(if ($cloudflared) { $cloudflared.Source } else { "NOT FOUND" })) "INFO"

    return [pscustomobject]@{
        PackageVersion = Get-PackageVersion
        Integrity = $integrity
        Windows = $os.Caption
        Admin = (Test-Admin)
        FreeGb = $freeGb
        PlexPath = $plexPath
        PlexHttp = $plexHttp
        Node = $nodePath
        NodeVersion = $nodeVer
        NodeMajor = $major
        Existing = $existing
        PortUsed = $portUsed
        DataAcl = $dataAcl
        Cloudflared = $cloudflared
    }
}

function Ensure-Node {
    param([string]$NodePath, [int]$Major)
    if ($Major -ge 18 -and $NodePath) { return $NodePath }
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
            $ver = Get-PlexlaNodeVersion $NodePath
            if ($ver -match "^v(\d+)") { $Major = [int]$Matches[1] }
            if ($Major -ge 18 -and $NodePath) { return $NodePath }
        }
    }
    Write-Host "Install the current Node.js LTS from https://nodejs.org/en/download, then re-run Setup." -ForegroundColor Yellow
    throw "Node.js 18+ is required."
}

# ------------------------------------------------------------------ start
if (-not $InspectOnly -and -not (Test-Admin) -and -not $NoElevate) {
    Write-Host "Administrator privileges are required. Re-opening elevated..." -ForegroundColor Yellow
    $argLine = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -InstallDir `"$InstallDir`" -DataDir `"$DataDir`" -Port $Port" + $(if ($LocalOnly) { " -LocalOnly" } else { "" })
    Start-Process -FilePath "powershell.exe" -Verb RunAs -ArgumentList $argLine
    exit
}

Write-PlexlaBanner "Dedicated Windows installation (R1)"
Write-Host "  Installs the protected connector only. Plex and your media are not modified." -ForegroundColor Gray
Write-Host ""

$inspect = Show-Inspection
if ($InspectOnly) {
    Write-Host ""
    Write-Host "Inspection finished. No changes were made." -ForegroundColor Cyan
    exit 0
}

if (-not $inspect.Admin) { throw "Administrator privileges are required for installation." }
if ($inspect.FreeGb -lt 1) { throw "At least 1 GB of free disk space is required." }
if ($inspect.Integrity -ne "VALID") { throw "Package integrity check failed: $($inspect.Integrity)" }
if ($inspect.NodeMajor -lt 18) { throw "Node.js 18 or newer is required." }

if ($inspect.PortUsed) {
    $newPort = Read-Host "Port $Port is in use. Enter another local port [4001]"
    if ($newPort) { $Port = [int]$newPort }
    if (Test-PlexlaPort $Port) { throw "Port $Port is also in use." }
}

if (-not $LocalOnly) {
    Write-Host ""
    Write-Host "  Installation mode" -ForegroundColor Yellow
    Write-Host "  1) Local installation - remote connection pending (recommended)" -ForegroundColor Gray
    Write-Host "  2) Local installation, prepare remote connection later" -ForegroundColor Gray
    $mode = Read-Host "Choose [1]"
    if ($mode -eq "2") { $LocalOnly = $false } else { $LocalOnly = $true }
}

$nodePath = Ensure-Node $inspect.Node $inspect.NodeMajor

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
    if (Test-Path $src) { Copy-Item $src (Join-Path $InstallDir $folder) -Recurse -Force }
}
foreach ($file in @("README.txt", "VERSION.txt")) {
    if (Test-Path (Join-Path $packageRoot $file)) { Copy-Item (Join-Path $packageRoot $file) $InstallDir -Force }
}

# Protected configuration is established before any token is written.
try {
    $cfgResult = & (Join-Path $InstallDir "Setup\Configure.ps1") -InstallDir $InstallDir -DataDir $DataDir -Port $Port -LocalOnly:$LocalOnly
} catch {
    Write-Host ""
    Write-Host "INSTALLATION FAILED at protected configuration." -ForegroundColor Red
    Write-Host "  $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "  No startup task was registered and the connector was not started." -ForegroundColor Yellow
    exit 1
}
if (-not $cfgResult -or -not $cfgResult.AclVerified) {
    Write-Host "INSTALLATION FAILED: credential protection could not be verified." -ForegroundColor Red
    exit 1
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
try {
    Register-ScheduledTask -TaskName "Connector" -TaskPath "\PLEXLA\" -Description "PLEXLA Media Server Connector v2 R1" -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
} catch {
    Write-Host "INSTALLATION FAILED at automatic startup registration: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
try {
    Start-ScheduledTask -TaskName "Connector" -TaskPath "\PLEXLA\"
} catch {
    Write-Host "INSTALLATION FAILED at connector startup: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
Start-Sleep -Seconds 5

$status = $null
try { $status = Invoke-PlexlaStatus } catch { }
$task = Get-PlexlaTask
$lib = $null
try { $lib = Test-PlexlaPlexLibrary } catch { }

$nodeOk = $inspect.NodeMajor -ge 18
$aclOk = [bool]$cfgResult.AclVerified
$connOk = [bool]$status
$plexOk = [bool]($status -and $status.plex.upstream -eq "online")
$libOk = [bool]($lib -and $lib.Sections -ge 1)
$taskOk = [bool]($task -and ($task.State -eq "Ready" -or $task.State -eq "Running"))

Write-Host ""
Write-Host "  Installation result" -ForegroundColor Yellow
Write-Host "  -------------------" -ForegroundColor DarkGray
Write-CheckLine "Installation" "COMPLETE" "PASS"
Write-CheckLine "Node.js compatibility" ($(if ($nodeOk) { "VERIFIED (" + $inspect.NodeVersion + ")" } else { "FAILED" })) $(if ($nodeOk) { "PASS" } else { "FAIL" })
Write-CheckLine "Credential protection" ($(if ($aclOk) { "VERIFIED" } else { "FAILED" })) $(if ($aclOk) { "PASS" } else { "FAIL" })
Write-CheckLine "Connector process" ($(if ($connOk) { "RUNNING" } else { "NOT RESPONDING" })) $(if ($connOk) { "PASS" } else { "FAIL" })
Write-CheckLine "Local Plex server" ($(if ($plexOk) { "CONNECTED" } else { "NOT CONNECTED" })) $(if ($plexOk) { "PASS" } else { "FAIL" })
Write-CheckLine "Authorized library access" ($(if ($libOk) { "VERIFIED (" + $lib.Sections + " sections)" } else { "NOT VERIFIED" })) $(if ($libOk) { "PASS" } else { "FAIL" })
Write-CheckLine "Windows automatic startup" ($(if ($taskOk) { "ENABLED" } else { "NOT VERIFIED" })) $(if ($taskOk) { "PASS" } else { "FAIL" })
Write-CheckLine "Remote connectivity" "NOT CONFIGURED" "INFO"

$ready = $nodeOk -and $aclOk -and $connOk -and $plexOk -and $libOk -and $taskOk
Write-Host ""
if ($ready) {
    Write-Host "  Overall status:" -ForegroundColor Green
    Write-Host "  LOCAL INSTALLATION READY" -ForegroundColor Green
    Write-Host "  REMOTE ACTIVATION PENDING" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "  Next: run Management\Status.ps1 and Management\Diagnostics.ps1." -ForegroundColor Gray
    Write-Host "  Configure remote access later, after a compliant transport decision." -ForegroundColor Gray
} else {
    Write-Host "  Overall status: INSTALLATION INCOMPLETE" -ForegroundColor Red
    Write-Host "  Review the failed line above and $logFile" -ForegroundColor Yellow
    Write-Host "  Do not treat this as a successful installation." -ForegroundColor Red
    exit 1
}
