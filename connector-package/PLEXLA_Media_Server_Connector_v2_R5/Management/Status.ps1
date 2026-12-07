#Requires -Version 5.1
[CmdletBinding()]
param()
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_Common.ps1")
Ensure-PlexlaAdmin $PSCommandPath

Write-PlexlaBanner "Status"
$paths = Get-PlexlaPaths
$cfg = Get-PlexlaConfig
$task = Get-PlexlaTask
$node = Get-PlexlaNode

Write-CheckLine "Installation" ($(if (Test-Path (Join-Path $paths.Connector "server.js")) { "PRESENT" } else { "MISSING" })) $(if (Test-Path (Join-Path $paths.Connector "server.js")) { "PASS" } else { "FAIL" })
$runtimeMissing = @()
foreach ($rf in @("server.js","package.json","trailer-match.js")) { if (-not (Test-Path (Join-Path $paths.Connector $rf))) { $runtimeMissing += $rf } }
Write-CheckLine "Runtime modules" ($(if ($runtimeMissing.Count -eq 0) { "server.js, package.json, trailer-match.js" } else { "MISSING: " + ($runtimeMissing -join ", ") })) $(if ($runtimeMissing.Count -eq 0) { "PASS" } else { "FAIL" })
Write-CheckLine "Node.js" ($(if ($node) { (Get-PlexlaNodeVersion $node) } else { "NOT FOUND" })) $(if ($node) { "PASS" } else { "FAIL" })
Write-CheckLine "Task" ($(if ($task) { [string]$task.State } else { "NOT REGISTERED" })) $(if ($task) { "PASS" } else { "FAIL" })
Write-CheckLine "Configuration" ($(if ($cfg) { $paths.Config } else { "MISSING" })) $(if ($cfg) { "PASS" } else { "FAIL" })
$dataAcl = Get-PlexlaAclStatus $paths.Data
$tokenAcl = Get-PlexlaAclStatus $paths.Token
$configAcl = Get-PlexlaAclStatus $paths.Config
$aclOk = $dataAcl.Protected -and $tokenAcl.Protected -and $configAcl.Protected
Write-CheckLine "Protected storage" ($(if ($aclOk) { "VERIFIED (Administrators + SYSTEM)" } else { "NOT VERIFIED: " + $dataAcl.Error })) $(if ($aclOk) { "PASS" } else { "FAIL" })

$st = $null
try { $st = Invoke-PlexlaStatus } catch { }
if ($st) {
    Write-CheckLine "Connector" ("RUNNING v" + $st.version + " (up " + $st.uptimeSec + "s)") "PASS"
    Write-CheckLine "Local endpoint" ($st.bind + ":" + $st.port) "INFO"
    Write-CheckLine "Plex upstream" ($st.plex.upstream + " (" + $st.plex.latencyMs + " ms)") $(if ($st.plex.upstream -eq "online") { "PASS" } else { "FAIL" })
    Write-CheckLine "Media policy" $st.configured.mediaAccess "INFO"
    Write-CheckLine "Public hostname" ($(if ($st.configured.publicHostname) { $st.configured.publicHostname } else { "NOT CONFIGURED" })) "INFO"
    $loadedTmdb = $false
    $loadedYt = $false
    try { $loadedTmdb = [bool]$st.configured.trailerSources.tmdb } catch { }
    try { $loadedYt = [bool]$st.configured.trailerSources.youtubeDataApi } catch { }
    $tmdb = Invoke-PlexlaTmdbTest
    $tmdbState = switch ($tmdb.Status) { "valid" { "PASS" } "not-configured" { "WARN" } "rate-limited" { "WARN" } default { "FAIL" } }
    Write-CheckLine "TMDB trailers" ($tmdb.Status.ToUpper() + " - " + $tmdb.Detail) $tmdbState
    Write-CheckLine "TMDB loaded by connector" ($(if ($loadedTmdb) { "YES" } else { "NO - restart after configuring" })) $(if ($loadedTmdb) { "PASS" } else { "WARN" })
    $yt = Invoke-PlexlaYouTubeTest
    $ytState = switch ($yt.Status) { "valid" { "PASS" } "not-configured" { "INFO" } "rate-limited" { "WARN" } default { "FAIL" } }
    Write-CheckLine "YouTube Data API" ($yt.Status.ToUpper() + " - " + $yt.Detail) $ytState
    Write-CheckLine "YouTube loaded by connector" ($(if ($loadedYt) { "YES" } else { "NO" })) "INFO"
} else {
    Write-CheckLine "Connector" "NOT RESPONDING" "FAIL"
    Write-Host "  Check the task state and $($paths.Logs)\connector.log" -ForegroundColor Yellow
}

$proc = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like "*$($paths.Connector)\server.js*" }
Write-CheckLine "Process" ($(if ($proc) { "PID " + ($proc.ProcessId -join ",") } else { "NONE" })) $(if ($proc) { "PASS" } else { "WARN" })
