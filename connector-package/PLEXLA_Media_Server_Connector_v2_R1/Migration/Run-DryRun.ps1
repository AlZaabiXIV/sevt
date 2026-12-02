#Requires -Version 5.1
<#
Owner-history migration helper.
Default: DRY RUN - reads Plex, reports proposed records, writes nothing.
-Apply requires the owner to type IMPORT and is not part of normal installation.

Run on the Media PC from an elevated PowerShell window after the connector is
installed and the protected configuration exists.
#>
[CmdletBinding()]
param(
    [string]$DataDir = "$env:ProgramData\PLEXLA",
    [string]$UserId = "",
    [switch]$Apply
)
$ErrorActionPreference = "Stop"
$env:PLEXLA_DATA_DIR = $DataDir
. (Join-Path $PSScriptRoot "..\Management\_Common.ps1")

function Read-SecretText {
    param([string]$Prompt)
    $sec = Read-Host $Prompt -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

$paths = Get-PlexlaPaths
$cfg = Get-PlexlaConfig
if (-not $cfg) { throw "Connector configuration not found. Complete Setup first." }
if (-not (Test-Path $paths.Token)) { throw "Protected Plex token not found." }
if (-not $UserId) { $UserId = Read-Host "Owner SEVT account UUID" }
if (-not $UserId) { throw "An explicit SEVT account UUID is required." }

Write-PlexlaBanner "Owner history import"
Write-Host "  Destination SEVT account: $UserId" -ForegroundColor Gray
Write-Host "  Plex server: $($cfg.plexUrl)" -ForegroundColor Gray
if (-not $Apply) {
    Write-Host "  Mode: DRY RUN (no writes)" -ForegroundColor Green
} else {
    Write-Host "  Mode: REAL IMPORT" -ForegroundColor Red
    $confirm = Read-Host "Type IMPORT to write account media-state records"
    if ($confirm -cne "IMPORT") { Write-Host "Cancelled."; exit 0 }
}

$service = Read-SecretText "Supabase service-role key (input hidden; never stored)"
if (-not $service) { throw "The service-role key is required for this migration." }

$env:PLEX_URL = [string]$cfg.plexUrl
$env:PLEX_TOKEN = (Get-Content $paths.Token -Raw).Trim()
$env:SUPABASE_URL = [string]$cfg.supabaseUrl
$env:SUPABASE_SERVICE_KEY = $service
$env:SEVT_USER_ID = $UserId
$env:PLEX_SERVER_ID = "designated"
if (-not $Apply) { $env:DRY_RUN = "1" } else { Remove-Item Env:DRY_RUN -ErrorAction SilentlyContinue }

$node = Get-PlexlaNode
if (-not $node) { throw "Node.js was not found." }
$script = Join-Path $PSScriptRoot "import-owner-history.mjs"
& $node $script
$code = $LASTEXITCODE

Remove-Item Env:PLEX_TOKEN -ErrorAction SilentlyContinue
Remove-Item Env:SUPABASE_SERVICE_KEY -ErrorAction SilentlyContinue
exit $code
