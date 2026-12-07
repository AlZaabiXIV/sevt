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
    $json = $config | ConvertTo-Json -Depth 6
    [IO.File]::WriteAllText($paths.Config, $json, (New-Object Text.UTF8Encoding($false)))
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
