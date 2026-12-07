#Requires -Version 5.1
<#
PLEXLA Media Server Connector v2 R1 - protected configuration.

Security order:
  1. Create the data directory.
  2. Apply Administrators/SYSTEM-only ACLs and verify them.
  3. Create empty token/config files and protect them.
  4. Only then prompt for and write private credentials.

If any ACL step fails, the script throws before a token is written. The installer
turns that into a failed installation; it never reports success.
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
    [switch]$LocalOnly,
    [switch]$AllowAllAccounts,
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

# ---------------------------------------------------------------- ACL first
Write-Host "  Establishing protected storage before any secret is written..." -ForegroundColor Gray
Set-PlexlaAcl -Path $DataDir | Out-Null

$tokenPath = Join-Path $DataDir "token.txt"
if (-not (Test-Path -LiteralPath $tokenPath)) { New-Item -ItemType File -Path $tokenPath | Out-Null }
Set-PlexlaAcl -Path $tokenPath | Out-Null

$configPath = $paths.Config
if (-not (Test-Path -LiteralPath $configPath)) { New-Item -ItemType File -Path $configPath | Out-Null }
Set-PlexlaAcl -Path $configPath | Out-Null

$dirAcl = Assert-PlexlaAcl -Path $DataDir
$tokenAcl = Assert-PlexlaAcl -Path $tokenPath
$configAcl = Assert-PlexlaAcl -Path $configPath
Write-Host "  Credential protection verified: Administrators + SYSTEM only." -ForegroundColor Green

# ---------------------------------------------------------------- prompts
if (-not $NonInteractive) {
    $v = Read-Host "Local Plex URL [$PlexUrl]"
    if ($v) { $PlexUrl = $v }
    $v = Read-Host "Local connector port [$Port]"
    if ($v) { $Port = [int]$v }
    $v = Read-Host "Supabase project URL [$SupabaseUrl]"
    if ($v) { $SupabaseUrl = $v }
    if (-not $SupabaseAnon) { $SupabaseAnon = Read-Host "Supabase anon public key" }
    if (-not $LocalOnly) {
        $v = Read-Host "Public connector hostname (optional, e.g. media.example.com) [$PublicHostname]"
        if ($v) { $PublicHostname = $v }
    }
}

if (-not $SupabaseUrl) { throw "Supabase URL is required." }
if (-not $SupabaseAnon) { throw "Supabase anon key is required." }

# ---------------------------------------------------------------- media access
if (-not $MediaAccess -and $existing -and $existing.mediaAccess) { $MediaAccess = [string]$existing.mediaAccess }
if (-not $MediaAccess) {
    Write-Host ""
    Write-Host "  Initial media access is restricted. Enter the SEVT account UUID(s)" -ForegroundColor Yellow
    Write-Host "  that may use this library. Find the UUID in Supabase Dashboard ->" -ForegroundColor Gray
    Write-Host "  Authentication -> Users. Do not use the display name." -ForegroundColor Gray
    $MediaAccess = Read-Host "Owner SEVT UUID(s), comma-separated"
}
if (-not $MediaAccess) { throw "At least one SEVT account UUID is required. 'all' is not the default." }

$ids = @($MediaAccess -split "," | ForEach-Object { $_.Trim() } | Where-Object { $_ })
if ($ids.Count -eq 0) { throw "At least one SEVT account UUID is required." }
if ($ids -contains "all") {
    if ($ids.Count -gt 1) { throw "Do not mix 'all' with individual UUIDs." }
    if (-not $AllowAllAccounts) {
        $confirm = Read-Host "This allows every registered SEVT account. Type ALL to confirm"
        if ($confirm -cne "ALL") { throw "Broad media access was not confirmed. Installation cancelled." }
    }
} else {
    foreach ($id in $ids) {
        if ($id -notmatch "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$") {
            throw "Invalid SEVT UUID: $id"
        }
    }
}
$MediaAccess = ($ids -join ",")

# ---------------------------------------------------------------- credential
$token = ""
if ((Test-Path -LiteralPath $tokenPath) -and (Get-Item $tokenPath).Length -gt 0) {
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

$libUri = $PlexUrl.TrimEnd("/") + "/library/sections?X-Plex-Token=" + [uri]::EscapeDataString($token)
$sectionCount = 0
try {
    $lib = Invoke-RestMethod -Uri $libUri -Headers @{ Accept = "application/json" } -TimeoutSec 8
    $sectionCount = @($lib.MediaContainer.Directory).Count
    Write-Host ("  Authorized Plex library access verified: {0} section(s)." -f $sectionCount) -ForegroundColor Green
} catch {
    Write-Host "  Plex library check failed: $($_.Exception.Message)" -ForegroundColor Yellow
}

$mgmt = ""
if ($existing -and $existing.managementKey) { $mgmt = [string]$existing.managementKey }
if (-not $mgmt) {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $mgmt = -join ($bytes | ForEach-Object { $_.ToString("x2") })
}

$config = [ordered]@{
    version        = "2.2.2"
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
    localOnly      = [bool]$LocalOnly
}

[IO.File]::WriteAllText($tokenPath, $token, (New-Object Text.ASCIIEncoding))
Save-PlexlaConfig $config
Set-PlexlaAcl -Path $tokenPath | Out-Null
Set-PlexlaAcl -Path $configPath | Out-Null
Set-PlexlaAcl -Path $DataDir | Out-Null
$null = Assert-PlexlaAcl -Path $tokenPath
$null = Assert-PlexlaAcl -Path $configPath

Write-Host "  Configuration written to $configPath" -ForegroundColor Green
Write-Host "  Protected token written to $tokenPath" -ForegroundColor Green
Write-Host "  Media access policy: $MediaAccess" -ForegroundColor Gray
if ($MediaAccess -eq "all") {
    Write-Host "  Broad registered-user access is enabled." -ForegroundColor Yellow
}

return [pscustomobject]@{
    Version       = "2.0.1"
    AclVerified   = $true
    DataDir       = $DataDir
    ConfigPath    = $configPath
    TokenPath     = $tokenPath
    MediaAccess   = $MediaAccess
    PlexSections  = $sectionCount
    LocalOnly     = [bool]$LocalOnly
    PublicHostname = $PublicHostname
}
