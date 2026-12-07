# PLEXLA Media Server Connector v2 R2 - private trailer key configuration.
# Run on the MEDIA PC only. The key is written to the protected config.json and
# is never displayed again, logged or sent to the browser.
param(
    [string]$ConfigPath = (Join-Path $env:ProgramData 'PLEXLA\config.json')
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $ConfigPath)) {
    Write-Host "Configuration not found: $ConfigPath" -ForegroundColor Red
    Write-Host "Run Setup\SetupLauncher.cmd first, or pass -ConfigPath." -ForegroundColor Yellow
    exit 1
}

$cfg = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json -AsHashtable

Write-Host "PLEXLA trailer provider configuration" -ForegroundColor Cyan
Write-Host "Current status:"
Write-Host ("  tmdbApiKey    : " + $(if ($cfg.tmdbApiKey) { 'configured' } else { 'not configured' }))
Write-Host ("  youtubeApiKey : " + $(if ($cfg.youtubeApiKey) { 'configured' } else { 'not configured' }))
Write-Host ""

$tmdbSecure = Read-Host -AsSecureString 'Paste the TMDB API key (Enter keeps the current value)'
$tmdbPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($tmdbSecure))
if (-not [string]::IsNullOrWhiteSpace($tmdbPlain)) {
    $cfg.tmdbApiKey = $tmdbPlain.Trim()
    Write-Host "TMDB key updated." -ForegroundColor Green
} else {
    Write-Host "TMDB key unchanged." -ForegroundColor Yellow
}
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($tmdbSecure))

$ytSecure = Read-Host -AsSecureString 'Optional YouTube Data API key (Enter skips)'
$ytPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($ytSecure))
if (-not [string]::IsNullOrWhiteSpace($ytPlain)) {
    $cfg.youtubeApiKey = $ytPlain.Trim()
    Write-Host "YouTube Data API key updated." -ForegroundColor Green
}
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($ytSecure))

$tmp = "$ConfigPath.tmp"
($cfg | ConvertTo-Json -Depth 8) | Set-Content -LiteralPath $tmp -Encoding UTF8
Move-Item -LiteralPath $tmp -Destination $ConfigPath -Force

Write-Host ""
Write-Host "Saved privately. Restart the connector for the change to take effect:" -ForegroundColor Cyan
Write-Host "  Management\Restart.ps1"
Write-Host ""
Write-Host "Then verify (never prints the key):"
Write-Host "  Management\Status.ps1   -> expects trailerSources.tmdb = true"
