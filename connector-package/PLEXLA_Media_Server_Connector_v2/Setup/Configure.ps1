#Requires -Version 5.1
<#
PLEXLA Media Server Connector v2 - protected configuration.
Writes config.json and token.txt under the persistent data directory and applies
an Administrators/SYSTEM-only ACL. It never prints the Plex token.
#>
[CmdletBinding()]
param(
    [string]$InstallDir = "$env:ProgramFiles\PLEXLA\Connector",
    [string]$DataDir = "$env:ProgramData\PLEXLA",
    [int]$Port = 4000,
    [string]$PlexUrl = "http://127.0.0.1:32400",
    [string]$SupabaseUrl = "",
    [string]$SupabaseAnon = "",
    [string]$SevtOrigin = "https://alzaabixiv.github.io",
    [string]$MediaAccess = "",
    [string]$PublicHostname = "",
    [switch]$NonInteractive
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
$existing = Get-PlexlaConfig
New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $DataDir "logs") -Force | Out-Null

Write-Host ""
Write-Host "  Protected connector configuration" -ForegroundColor Yellow
Write-Host "  ---------------------------------" -ForegroundColor DarkGray

if (-not $NonInteractive) {
    $v = Read-Host "Local Plex URL [$PlexUrl]"
    if ($v) { $PlexUrl = $v }
    $v = Read-Host "Local connector port [$Port]"
    if ($v) { $Port = [int]$v }
    $v = Read-Host "Supabase project URL [$SupabaseUrl]"
    if ($v) { $SupabaseUrl = $v }
    if (-not $SupabaseAnon) { $SupabaseAnon = Read-Host "Supabase anon public key" }
    $v = Read-Host "Allowed SEVT accounts: all, or comma-separated UUIDs [$MediaAccess]"
    if ($v) { $MediaAccess = $v }
    $v = Read-Host "Public connector hostname (optional, e.g. media.example.com) [$PublicHostname]"
    if ($v) { $PublicHostname = $v }
}

if (-not $SupabaseUrl) { throw "Supabase URL is required." }
if (-not $SupabaseAnon) { throw "Supabase anon key is required." }
if (-not $MediaAccess) { $MediaAccess = "all" }

# Plex token: keep an existing protected token unless the owner chooses to replace it.
$tokenPath = Join-Path $DataDir "token.txt"
$token = ""
if (Test-Path $tokenPath) {
    $keep = Read-Host "Keep the existing Plex token? [Y/n]"
    if (-not $keep -or $keep -match "^[Yy]") { $token = (Get-Content $tokenPath -Raw).Trim() }
}
if (-not $token) {
    $token = Read-SecretText "Plex administrator token (input hidden)"
    if (-not $token) { throw "A Plex token is required." }
}

Write-Host "  Checking Plex at $PlexUrl ..." -ForegroundColor Gray
try {
    $uri = $PlexUrl.TrimEnd("/") + "/identity?X-Plex-Token=" + [uri]::EscapeDataString($token)
    $r = Invoke-WebRequest -Uri $uri -UseBasicParsing -TimeoutSec 8
    if ([int]$r.StatusCode -ne 200) { throw "HTTP $($r.StatusCode)" }
    Write-Host "  Plex connection verified." -ForegroundColor Green
} catch {
    Write-Host "  Plex did not confirm the token: $($_.Exception.Message)" -ForegroundColor Yellow
    $go = Read-Host "Continue configuration anyway? [y/N]"
    if ($go -notmatch "^[Yy]") { throw "Configuration cancelled." }
}

Write-Host "  Checking Supabase ..." -ForegroundColor Gray
try {
    $null = Invoke-RestMethod -Uri ($SupabaseUrl.TrimEnd("/") + "/auth/v1/settings") -Headers @{ apikey = $SupabaseAnon } -TimeoutSec 8
    Write-Host "  Supabase project reachable." -ForegroundColor Green
} catch {
    Write-Host "  Supabase check failed: $($_.Exception.Message)" -ForegroundColor Yellow
    $go = Read-Host "Continue configuration anyway? [y/N]"
    if ($go -notmatch "^[Yy]") { throw "Configuration cancelled." }
}

# Preserve a key created by a previous installation.
$mgmt = ""
if ($existing -and $existing.managementKey) { $mgmt = [string]$existing.managementKey }
if (-not $mgmt) {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $mgmt = -join ($bytes | ForEach-Object { $_.ToString("x2") })
}

$config = [ordered]@{
    version        = "2.0.0"
    plexUrl        = $PlexUrl.TrimEnd("/")
    plexTokenFile  = $tokenPath
    supabaseUrl    = $SupabaseUrl.TrimEnd("/")
    supabaseAnon   = $SupabaseAnon
    sevtOrigin     = $SevtOrigin.TrimEnd("/")
    port           = [int]$Port
    bind           = "127.0.0.1"
    mediaAccess    = $MediaAccess
    authCacheMs    = 60000
    managementKey  = $mgmt
    publicHostname = $PublicHostname
}

[IO.File]::WriteAllText($tokenPath, $token, (New-Object Text.ASCIIEncoding))
Save-PlexlaConfig $config
Set-PlexlaAcl $DataDir
Set-PlexlaAcl $tokenPath

Write-Host "  Configuration written to $($paths.Config)" -ForegroundColor Green
Write-Host "  Protected token written to $tokenPath" -ForegroundColor Green
Write-Host "  Media access policy: $MediaAccess" -ForegroundColor Gray
if ($MediaAccess -eq "all") {
    Write-Host "  Note: 'all' allows every registered SEVT account to access this media." -ForegroundColor Yellow
    Write-Host "  For initial verification, set a UUID allowlist in config.json." -ForegroundColor Yellow
}
