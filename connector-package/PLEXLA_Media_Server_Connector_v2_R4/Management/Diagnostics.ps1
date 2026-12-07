#Requires -Version 5.1
<#
Collects sanitized diagnostics. Never includes the Plex token, Supabase tokens,
tunnel credentials, or authorization headers.
#>
[CmdletBinding()]
param([string]$ExportPath = "")
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_Common.ps1")
Ensure-PlexlaAdmin $PSCommandPath

Write-PlexlaBanner "Diagnostics"
$paths = Get-PlexlaPaths
$cfg = Get-PlexlaConfig
$task = Get-PlexlaTask
$node = Get-PlexlaNode
$nodeVer = Get-PlexlaNodeVersion $node

$status = $null
try { $status = Invoke-PlexlaStatus } catch { }

$plex = $null
try {
    $r = Invoke-WebRequest -Uri "http://127.0.0.1:32400/identity" -UseBasicParsing -TimeoutSec 5
    $plex = "HTTP " + [int]$r.StatusCode
} catch { $plex = "UNREACHABLE: " + $_.Exception.Message }

$cf = Get-Service -Name "cloudflared" -ErrorAction SilentlyContinue
$cfExe = Join-Path $paths.Data "bin\cloudflared.exe"

$report = [ordered]@{
    generatedAt       = (Get-Date).ToString("o")
    connectorVersion  = "2.0.0"
    windows           = (Get-CimInstance Win32_OperatingSystem).Caption
    nodePath          = $node
    nodeVersion       = $nodeVer
    installDir        = $paths.Root
    dataDir           = $paths.Data
    configuration     = [ordered]@{
        present            = [bool]$cfg
        plexUrl            = $(if ($cfg) { $cfg.plexUrl } else { $null })
        supabaseUrl        = $(if ($cfg) { $cfg.supabaseUrl } else { $null })
        supabaseConfigured = [bool]($cfg -and $cfg.supabaseAnon)
        mediaAccess        = $(if ($cfg) { $cfg.mediaAccess } else { $null })
        port               = $(if ($cfg) { $cfg.port } else { $null })
        publicHostname     = $(if ($cfg) { $cfg.publicHostname } else { $null })
        tokenFilePresent   = (Test-Path $paths.Token)
        managementKeySet   = [bool]($cfg -and $cfg.managementKey)
    }
    task              = [ordered]@{
        registered = [bool]$task
        state      = $(if ($task) { [string]$task.State } else { $null })
    }
    connectorStatus   = $status
    directPlex        = $plex
    cloudflared       = [ordered]@{
        serviceState = $(if ($cf) { [string]$cf.Status } else { "NOT INSTALLED" })
        binary       = $(if (Test-Path $cfExe) { $cfExe } else { "NOT PRESENT" })
    }
    credentialProtection = [ordered]@{
        dataDir    = (Get-PlexlaAclStatus $paths.Data)
        tokenFile  = (Get-PlexlaAclStatus $paths.Token)
        configFile = (Get-PlexlaAclStatus $paths.Config)
    }
    logTail           = @()
}

$log = Join-Path $paths.Logs "connector.log"
if (Test-Path $log) {
    $report.logTail = Get-Content $log -Tail 20
}

$json = $report | ConvertTo-Json -Depth 8
Write-Host $json

if (-not $ExportPath) {
    $dir = Join-Path $paths.Data "diagnostics"
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    $ExportPath = Join-Path $dir ("plexla-diagnostics-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".json")
}
[IO.File]::WriteAllText($ExportPath, $json, (New-Object Text.UTF8Encoding($false)))
Write-Host ""
Write-Host "  Sanitized diagnostics written to $ExportPath" -ForegroundColor Green
Write-Host "  No tokens or authorization headers are included." -ForegroundColor Gray
