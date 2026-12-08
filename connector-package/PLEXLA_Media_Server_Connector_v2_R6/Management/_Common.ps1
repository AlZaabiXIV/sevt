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


function Ensure-PlexlaAdmin {
    param([string]$ScriptPath)
    if (Test-PlexlaAdmin) { return }
    $argLine = "-NoProfile -ExecutionPolicy Bypass -File `"$ScriptPath`""
    Start-Process -FilePath "powershell.exe" -Verb RunAs -ArgumentList $argLine
    exit
}

function Get-PlexlaConfig {
    $paths = Get-PlexlaPaths
    if (-not (Test-Path $paths.Config)) { return $null }
    try { return Get-Content $paths.Config -Raw | ConvertFrom-Json } catch { return $null }
}

function Save-PlexlaConfig($config) {
    $paths = Get-PlexlaPaths
    if (-not (Test-Path $paths.Data)) { New-Item -ItemType Directory -Path $paths.Data -Force | Out-Null }
    $json = $config | ConvertTo-Json -Depth 10
    # Validate before replacing the live file, then write atomically.
    $null = $json | ConvertFrom-Json
    $tmp = $paths.Config + "." + [guid]::NewGuid().ToString("N") + ".tmp"
    [IO.File]::WriteAllText($tmp, $json, (New-Object Text.UTF8Encoding($false)))
    $null = [IO.File]::ReadAllText($tmp, (New-Object Text.UTF8Encoding($false))) | ConvertFrom-Json
    Move-Item -LiteralPath $tmp -Destination $paths.Config -Force
}

# Live provider checks. Distinguishes missing, invalid, rate-limited, network
# and provider failure. Never prints the key.
function Invoke-PlexlaTmdbTest {
    $cfg = Get-PlexlaConfig
    if (-not $cfg) { return [pscustomobject]@{ Status = "config-missing"; Detail = "Configuration not found" } }
    $key = [string]$cfg.tmdbApiKey
    if ([string]::IsNullOrWhiteSpace($key)) { return [pscustomobject]@{ Status = "not-configured"; Detail = "No TMDB key stored" } }
    try {
        $u = "https://api.themoviedb.org/3/authentication?api_key=" + [uri]::EscapeDataString($key)
        $r = Invoke-WebRequest -Uri $u -UseBasicParsing -TimeoutSec 8
        if ($r.StatusCode -eq 200) { return [pscustomobject]@{ Status = "valid"; Detail = "Authenticated with TMDB" } }
        return [pscustomobject]@{ Status = "provider-error"; Detail = ("HTTP " + $r.StatusCode) }
    } catch [System.Net.WebException] {
        $resp = $_.Exception.Response
        if ($resp) {
            $code = [int]$resp.StatusCode
            if ($code -eq 401) { return [pscustomobject]@{ Status = "invalid"; Detail = "TMDB rejected the key" } }
            if ($code -eq 429) { return [pscustomobject]@{ Status = "rate-limited"; Detail = "TMDB rate limit" } }
            return [pscustomobject]@{ Status = "provider-error"; Detail = ("HTTP " + $code) }
        }
        return [pscustomobject]@{ Status = "network"; Detail = "TMDB unreachable" }
    } catch { return [pscustomobject]@{ Status = "network"; Detail = "TMDB unreachable" } }
}

function Invoke-PlexlaYouTubeTest {
    $cfg = Get-PlexlaConfig
    if (-not $cfg) { return [pscustomobject]@{ Status = "config-missing"; Detail = "Configuration not found" } }
    $key = [string]$cfg.youtubeApiKey
    if ([string]::IsNullOrWhiteSpace($key)) { return [pscustomobject]@{ Status = "not-configured"; Detail = "No YouTube Data API key stored" } }
    try {
        $u = "https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key=" + [uri]::EscapeDataString($key)
        $r = Invoke-WebRequest -Uri $u -UseBasicParsing -TimeoutSec 8
        if ($r.StatusCode -eq 200) { return [pscustomobject]@{ Status = "valid"; Detail = "Authenticated with Google" } }
        return [pscustomobject]@{ Status = "provider-error"; Detail = ("HTTP " + $r.StatusCode) }
    } catch [System.Net.WebException] {
        $resp = $_.Exception.Response
        if ($resp) {
            $code = [int]$resp.StatusCode
            if ($code -eq 400 -or $code -eq 401 -or $code -eq 403) { return [pscustomobject]@{ Status = "invalid"; Detail = "Google rejected the key" } }
            if ($code -eq 429) { return [pscustomobject]@{ Status = "rate-limited"; Detail = "Google rate limit" } }
            return [pscustomobject]@{ Status = "provider-error"; Detail = ("HTTP " + $code) }
        }
        return [pscustomobject]@{ Status = "network"; Detail = "Google unreachable" }
    } catch { return [pscustomobject]@{ Status = "network"; Detail = "Google unreachable" } }
}

function Test-PlexlaPackageCompleteness {
    param([string]$Root)
    $required = @(
        "Connector/server.js", "Connector/package.json", "Connector/trailer-match.js",
        "Management/Start.ps1", "Management/Stop.ps1", "Management/Update.ps1",
        "Management/Set-TrailerKeys.ps1", "Management/Test-Providers.ps1",
        "Configuration/config.schema.json", "Setup/Configure.ps1", "Setup/Install.ps1",
        "README.txt", "VERSION.txt", "SHA256SUMS.txt"
    )
    foreach ($rel in $required) {
        if (-not (Test-Path (Join-Path $Root $rel))) { throw "Package incomplete: $rel is required." }
    }
    $sumsPath = Join-Path $Root "SHA256SUMS.txt"
    $listed = @{}
    foreach ($line in Get-Content $sumsPath) {
        if (-not $line.Trim()) { continue }
        $parts = $line -split "\s+", 2
        if ($parts.Count -eq 2) { $listed[$parts[1].TrimStart("*").Trim()] = $true }
    }
    $dirs = @("Connector", "Configuration", "Management", "Setup", "Migration", "Documentation")
    $missing = @()
    foreach ($d in $dirs) {
        $p = Join-Path $Root $d
        if (-not (Test-Path $p)) { continue }
        Get-ChildItem -Path $p -Recurse -File | ForEach-Object {
            $rel = $_.FullName.Substring($Root.Length).TrimStart("\")
            if ($rel -ne "SHA256SUMS.txt" -and -not $listed.ContainsKey($rel)) { $missing += $rel }
        }
    }
    foreach ($f in @("README.txt", "VERSION.txt")) {
        if (-not $listed.ContainsKey($f)) { $missing += $f }
    }
    if ($missing.Count -gt 0) {
        throw ("Package manifest does not cover: " + (($missing | Select-Object -First 5) -join ", "))
    }
    return $true
}

function Test-PlexlaRuntimeFiles {
    param([string]$ConnectorDir)
    $required = @("server.js", "package.json", "trailer-match.js")
    foreach ($f in $required) {
        if (-not (Test-Path (Join-Path $ConnectorDir $f))) { throw "Required runtime file missing: Connector\$f" }
    }
    return $true
}

function Set-PlexlaAcl {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { throw "ACL target does not exist: $Path" }
    try {
        $isDir = (Get-Item -LiteralPath $Path).PSIsContainer
        $system = New-Object System.Security.Principal.SecurityIdentifier("S-1-5-18")
        $admins = New-Object System.Security.Principal.SecurityIdentifier("S-1-5-32-544")
        if ($isDir) {
            $acl = New-Object System.Security.AccessControl.DirectorySecurity
            $inherit = [System.Security.AccessControl.InheritanceFlags]"ContainerInherit, ObjectInherit"
        } else {
            $acl = New-Object System.Security.AccessControl.FileSecurity
            $inherit = [System.Security.AccessControl.InheritanceFlags]::None
        }
        $acl.SetAccessRuleProtection($true, $false)
        foreach ($sid in @($system, $admins)) {
            $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($sid, [System.Security.AccessControl.FileSystemRights]::FullControl, $inherit, [System.Security.AccessControl.PropagationFlags]::None, [System.Security.AccessControl.AccessControlType]::Allow)
            $acl.AddAccessRule($rule)
        }
        Set-Acl -Path $Path -AclObject $acl -ErrorAction Stop
    } catch {
        throw "Failed to apply protected permissions to $Path. $($_.Exception.Message)"
    }
    try { return Assert-PlexlaAcl -Path $Path }
    catch { throw "Failed to verify protected permissions on $Path. $($_.Exception.Message)" }
}

function Assert-PlexlaAcl {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { throw "ACL target does not exist: $Path" }
    $acl = Get-Acl -LiteralPath $Path -ErrorAction Stop
    if (-not $acl.AreAccessRulesProtected) { throw "ACL inheritance is still enabled on $Path." }
    $sids = New-Object System.Collections.Generic.List[string]
    foreach ($rule in $acl.Access) {
        if ($rule.AccessControlType -ne "Allow") { continue }
        try { $sid = $rule.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value }
        catch { $sid = [string]$rule.IdentityReference.Value }
        if (-not $sids.Contains($sid)) { $sids.Add($sid) }
    }
    foreach ($broad in @("S-1-1-0", "S-1-5-11", "S-1-5-32-545")) {
        if ($sids.Contains($broad)) { throw "Broad Windows identity remains on $Path ($broad)." }
    }
    foreach ($need in @("S-1-5-18", "S-1-5-32-544")) {
        if (-not $sids.Contains($need)) { throw "Required Windows identity missing on $Path ($need)." }
    }
    return [pscustomobject]@{ Path = $Path; Protected = $true; Sids = @($sids) }
}

function Get-PlexlaAclStatus {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) {
        return [pscustomobject]@{ Path = $Path; Exists = $false; Protected = $false; Sids = @(); Error = "not created" }
    }
    try {
        $r = Assert-PlexlaAcl -Path $Path
        return [pscustomobject]@{ Path = $Path; Exists = $true; Protected = $true; Sids = $r.Sids; Error = "" }
    } catch {
        return [pscustomobject]@{ Path = $Path; Exists = $true; Protected = $false; Sids = @(); Error = $_.Exception.Message }
    }
}

function Test-PlexlaPackage {
    param([string]$Root)
    $sums = Join-Path $Root "SHA256SUMS.txt"
    if (-not (Test-Path $sums)) { throw "SHA256SUMS.txt not found in $Root" }
    foreach ($line in Get-Content $sums) {
        if (-not $line.Trim()) { continue }
        $parts = $line -split "\s+", 2
        if ($parts.Count -ne 2) { continue }
        $expected = $parts[0].ToUpper()
        $rel = $parts[1].TrimStart("*").Trim()
        $file = Join-Path $Root $rel
        if (-not (Test-Path $file)) { throw "Package file missing: $rel" }
        $actual = (Get-FileHash $file -Algorithm SHA256).Hash.ToUpper()
        if ($actual -ne $expected) { throw "Package checksum mismatch: $rel" }
    }
    return $true
}

function Test-PlexlaPlexLibrary {
    $cfg = Get-PlexlaConfig
    if (-not $cfg) { throw "Configuration not found." }
    $tokenPath = [string]$cfg.plexTokenFile
    if (-not $tokenPath -or -not (Test-Path $tokenPath)) { $tokenPath = Join-Path (Get-PlexlaPaths).Data "token.txt" }
    if (-not (Test-Path $tokenPath)) { throw "Protected Plex token not found." }
    $token = (Get-Content $tokenPath -Raw).Trim()
    if (-not $token) { throw "Protected Plex token is empty." }
    $url = ([string]$cfg.plexUrl).TrimEnd("/") + "/library/sections?X-Plex-Token=" + [uri]::EscapeDataString($token)
    $r = Invoke-RestMethod -Uri $url -Headers @{ Accept = "application/json" } -TimeoutSec 8
    $dirs = @($r.MediaContainer.Directory)
    return [pscustomobject]@{ Ok = $true; Sections = $dirs.Count; Names = @($dirs | ForEach-Object { $_.title }) }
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
