# Live trailer-provider authentication test (Media PC only).
# Never prints the stored key. Distinguishes missing, invalid, rate-limited,
# network and provider failure.
#Requires -Version 5.1
[CmdletBinding()]
param()
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_Common.ps1")
Write-PlexlaBanner "Trailer provider test"

$tmdb = Invoke-PlexlaTmdbTest
$yt = Invoke-PlexlaYouTubeTest

$tmdbState = switch ($tmdb.Status) { "valid" { "PASS" } "not-configured" { "WARN" } "rate-limited" { "WARN" } default { "FAIL" } }
$ytState = switch ($yt.Status) { "valid" { "PASS" } "not-configured" { "INFO" } "rate-limited" { "WARN" } default { "FAIL" } }
Write-CheckLine "TMDB" ($tmdb.Status.ToUpper() + " - " + $tmdb.Detail) $tmdbState
Write-CheckLine "YouTube Data API" ($yt.Status.ToUpper() + " - " + $yt.Detail) $ytState
Write-Host ""
Write-Host "  A configured key is not necessarily a valid key. VALID requires a real authenticated provider response." -ForegroundColor DarkGray
