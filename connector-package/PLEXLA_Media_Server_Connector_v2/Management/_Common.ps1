# PLEXLA Media Server Connector - shared management helpers.
# ASCII-only for Windows PowerShell 5.1 compatibility.

$ErrorActionPreference = "Stop"

function Get-PlexlaRoot {
    return (Split-Path -Parent $PSScriptRoot)
}

function Get-PlexlaPaths {
    $root = Get-PlexlaRoot
    $data = if ($env:PLEXLA_DATA_DIR) { $env:PLEXLA_DATA_DIR } else { Join-Path $env:ProgramData "PLEXLA" }
    return [pscustomobject]@{
        Root       = $root
        Connector  = Join-Path $root "Connector"
        Management = Join-Path $root "Management"
        Data       = $data
        Config     = Join-Path $data "config.json"
        Token      = Join-Path $data "token.txt"
        Logs       = Join-Path $data "logs"
    }
}

function Test-PlexlaAdmin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    $p = New-Object Security.Principal.WindowsPrincipal($id)
    return $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-PlexlaConfig {
    $paths = Get-PlexlaPaths
    if (-not (Test-Path $paths.Config)) { return $null }
    try { return Get-Content $paths.Config -Raw | ConvertFrom-Json } catch { return $null }
}

function Save-PlexlaConfig($config) {
    $paths = Get-PlexlaPaths
    if (-not (Test-Path $paths.Data)) { New-Item -ItemType Directory -Path $paths.Data -Force | Out-Null }
    $json = $config | ConvertTo-Json -Depth 6
    [IO.File]::WriteAllText($paths.Config, $json, (New-Object Text.UTF8Encoding($false)))
}

function Set-PlexlaAcl {
    param([string]$Path)
    if (-not (Test-Path $Path)) { return }
    try {
        & icacls.exe $Path /inheritance:r /grant:r "BUILTIN\Administrators:(OI)(CI)F" "NT AUTHORITY\SYSTEM:(OI)(CI)F" | Out-Null
    } catch { }
}

function Get-PlexlaNode {
    $cmd = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $candidates = @(
        (Join-Path $env:ProgramFiles "nodejs\node.exe"),
        (Join-Path ${env:ProgramFiles(x86)} "nodejs\node.exe")
    )
    foreach ($c in $candidates) { if ($c -and (Test-Path $c)) { return $c } }
    return $null
}

function Get-PlexlaNodeVersion($nodePath) {
    if (-not $nodePath) { return $null }
    try { return (& $nodePath --version).Trim() } catch { return $null }
}

function Get-PlexlaTask {
    try { return Get-ScheduledTask -TaskName "Connector" -TaskPath "\PLEXLA\" -ErrorAction SilentlyContinue } catch { return $null }
}

function Invoke-PlexlaStatus {
    param([int]$TimeoutSec = 6)
    $cfg = Get-PlexlaConfig
    if (-not $cfg) { throw "Configuration not found. Run Setup\Configure.ps1 first." }
    if (-not $cfg.managementKey) { throw "Management key missing from configuration." }
    $port = if ($cfg.port) { [int]$cfg.port } else { 4000 }
    $headers = @{ "X-PLEXLA-Management" = [string]$cfg.managementKey }
    return Invoke-RestMethod -Uri ("http://127.0.0.1:{0}/local/status" -f $port) -Headers $headers -TimeoutSec $TimeoutSec -UseBasicParsing
}

function Test-PlexlaPort {
    param([int]$Port)
    try {
        $c = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        return [bool]$c
    } catch { return $false }
}

function Write-PlexlaBanner {
    param([string]$Subtitle = "")
    Write-Host ""
    Write-Host "  ============================================================" -ForegroundColor DarkYellow
    Write-Host "   PLEXLA Media Server Connector v2" -ForegroundColor Yellow
    Write-Host "   Sinistero Electric Vehicle Tools" -ForegroundColor DarkGray
    if ($Subtitle) { Write-Host ("   " + $Subtitle) -ForegroundColor Gray }
    Write-Host "  ============================================================" -ForegroundColor DarkYellow
    Write-Host ""
}

function Write-CheckLine {
    param([string]$Label, [string]$Value, [string]$State = "INFO")
    $color = switch ($State) { "PASS" { "Green" } "FAIL" { "Red" } "WARN" { "Yellow" } default { "Gray" } }
    Write-Host ("  {0,-28} {1}" -f ($Label + ":"), $Value) -ForegroundColor $color
}
