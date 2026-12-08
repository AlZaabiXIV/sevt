#Requires -Version 5.1
<#
PLEXLA Media Server Connector v2 - named Cloudflare Tunnel setup.
Requires a Cloudflare account, a zone/domain, and a named-tunnel token.
The public hostname must route to http://127.0.0.1:4000 in the Cloudflare dashboard.
#>
[CmdletBinding()]
param(
    [string]$DataDir = "$env:ProgramData\PLEXLA",
    [string]$Token = "",
    [string]$PublicHostname = "",
    [switch]$AcknowledgeEligibility
)

$ErrorActionPreference = "Stop"
$env:PLEXLA_DATA_DIR = $DataDir

if (-not $AcknowledgeEligibility) {
    Write-Host ""
    Write-Host "  STOP - Cloudflare CDN eligibility has not been confirmed." -ForegroundColor Red
    Write-Host "  Cloudflare's current Service-Specific Terms restrict serving video and" -ForegroundColor Yellow
    Write-Host "  other large files through the CDN on Free, Pro and Business plans." -ForegroundColor Yellow
    Write-Host "  Do not activate a Tunnel public hostname for Plex video unless the" -ForegroundColor Yellow
    Write-Host "  account is genuinely eligible (for example Enterprise or a paid video" -ForegroundColor Yellow
    Write-Host "  service). This script does not verify eligibility." -ForegroundColor Yellow
    throw "Refusing to configure a possibly non-compliant video tunnel. Re-run only after confirming eligibility and passing -AcknowledgeEligibility."
}

. (Join-Path $PSScriptRoot "..\Management\_Common.ps1")

function Read-SecretText {
    param([string]$Prompt)
    $sec = Read-Host $Prompt -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

$bin = Join-Path $DataDir "bin"
New-Item -ItemType Directory -Path $bin -Force | Out-Null
$cf = Join-Path $bin "cloudflared.exe"

if (-not (Test-Path $cf)) {
    Write-Host "  Downloading the official cloudflared release..." -ForegroundColor Gray
    $url = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe"
    Invoke-WebRequest -Uri $url -OutFile $cf -UseBasicParsing -TimeoutSec 120
    $sig = Get-AuthenticodeSignature $cf
    if ($sig.Status -ne "Valid" -or $sig.SignerCertificate.Subject -notmatch "Cloudflare") {
        Remove-Item $cf -Force -ErrorAction SilentlyContinue
        throw "cloudflared signature verification failed. Download aborted."
    }
    Write-Host "  cloudflared signature verified." -ForegroundColor Green
} else {
    Write-Host "  Using existing $cf" -ForegroundColor Gray
}

if (-not $Token) { $Token = Read-SecretText "Named tunnel token (input hidden)" }
if (-not $Token) { throw "A named tunnel token is required." }

$svc = Get-Service -Name "cloudflared" -ErrorAction SilentlyContinue
if ($svc) {
    Write-Host "  cloudflared service already exists. Reinstalling with the supplied token..." -ForegroundColor Yellow
    try { & $cf service uninstall | Out-Null } catch { }
}

& $cf service install $Token
if ($LASTEXITCODE -ne 0) { throw "cloudflared service install failed." }
Start-Service -Name "cloudflared"
Start-Sleep -Seconds 3
$svc = Get-Service -Name "cloudflared" -ErrorAction Stop
Write-Host ("  Cloudflare Tunnel service: " + $svc.Status) -ForegroundColor Green

if (-not $PublicHostname) {
    $PublicHostname = Read-Host "Public hostname configured in Cloudflare (e.g. media.example.com, optional)"
}
$cfg = Get-PlexlaConfig
if ($cfg) {
    $cfg.publicHostname = $PublicHostname
    Save-PlexlaConfig $cfg
}

Write-Host ""
Write-Host "  In the Cloudflare dashboard, add a Public Hostname for the tunnel:" -ForegroundColor Yellow
Write-Host "    Subdomain/domain: the hostname you want" -ForegroundColor Gray
Write-Host "    Service: http://127.0.0.1:4000" -ForegroundColor Gray
Write-Host "  Do not route the tunnel directly to Plex port 32400." -ForegroundColor Yellow
Write-Host "  Set the same HTTPS hostname in website/connector-config.js." -ForegroundColor Gray
