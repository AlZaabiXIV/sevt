# PLEXLA Media Server Connector v2 R3 - private trailer key configuration.
# Compatible with Windows PowerShell 5.1 (no -AsHashtable, no PS7-only syntax).
# Run on the MEDIA PC only. The key is written to the protected config.json and
# is never echoed, logged or sent to the browser.
[CmdletBinding()]
param(
    [string]$ConfigPath = (Join-Path $env:ProgramData 'PLEXLA\config.json')
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot "_Common.ps1")

function Read-PlainSecret {
    param([string]$Prompt)
    $secure = Read-Host -AsSecureString $Prompt
    if ($null -eq $secure) { return "" }
    $bstr = [IntPtr]::Zero
    try {
        $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    } finally {
        if ($bstr -ne [IntPtr]::Zero) {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
        }
        $secure.Dispose()
    }
}

function ConvertTo-OrderedHashtable {
    param($InputObject)
    if ($null -eq $InputObject) { return $null }
    if ($InputObject -is [System.Collections.IDictionary]) {
        $out = @{}
        foreach ($k in $InputObject.Keys) { $out[[string]$k] = ConvertTo-OrderedHashtable $InputObject[$k] }
        return $out
    }
    if ($InputObject -is [System.Management.Automation.PSCustomObject]) {
        $out = @{}
        foreach ($p in $InputObject.PSObject.Properties) { $out[$p.Name] = ConvertTo-OrderedHashtable $p.Value }
        return $out
    }
    if ($InputObject -is [System.Collections.IEnumerable] -and -not ($InputObject -is [string])) {
        $arr = @()
        foreach ($item in $InputObject) { $arr += ,(ConvertTo-OrderedHashtable $item) }
        return $arr
    }
    return $InputObject
}

function Write-ConfigAtomically {
    param([string]$Path, [hashtable]$Config)
    $json = $Config | ConvertTo-Json -Depth 10
    # Validate the serialized document before touching the live file.
    $null = $json | ConvertFrom-Json
    $dir = Split-Path -Parent $Path
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $backup = Join-Path $dir ("config.backup-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".json")
    if (Test-Path -LiteralPath $Path) { Copy-Item -LiteralPath $Path -Destination $backup -Force }
    $tmp = Join-Path $dir ("config." + [guid]::NewGuid().ToString("N") + ".tmp")
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [IO.File]::WriteAllText($tmp, $json, $utf8NoBom)
    # Final parse check of the bytes actually written.
    $null = [IO.File]::ReadAllText($tmp, $utf8NoBom) | ConvertFrom-Json
    Move-Item -LiteralPath $tmp -Destination $Path -Force
}

if (-not (Test-Path -LiteralPath $ConfigPath)) {
    Write-Host "Configuration not found: $ConfigPath" -ForegroundColor Red
    Write-Host "Run Setup\SetupLauncher.cmd first, or pass -ConfigPath." -ForegroundColor Yellow
    exit 1
}

$raw = Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8
try { $parsed = $raw | ConvertFrom-Json } catch {
    Write-Host "The existing configuration is not valid JSON. Nothing was changed." -ForegroundColor Red
    exit 1
}
$cfg = ConvertTo-OrderedHashtable $parsed

function Mask-Key {
    param([string]$Value)
    if ([string]::IsNullOrWhiteSpace($Value)) { return "not configured" }
    if ($Value.Length -le 8) { return "configured (hidden)" }
    return ("configured ..." + $Value.Substring($Value.Length - 4))
}

Write-Host ""
Write-Host "  PLEXLA trailer provider configuration" -ForegroundColor Yellow
Write-Host ("  Config file: " + $ConfigPath) -ForegroundColor Gray
Write-Host ("  TMDB key:    " + (Mask-Key (([string]$cfg['tmdbApiKey'])))) -ForegroundColor Gray
Write-Host ("  YouTube key: " + (Mask-Key (([string]$cfg['youtubeApiKey'])))) -ForegroundColor Gray
Write-Host ""
Write-Host "  Press Enter to keep the current value." -ForegroundColor DarkGray
Write-Host "  Type REMOVE to delete the stored key (asks for confirmation)." -ForegroundColor DarkGray
Write-Host ""

$tmdb = Read-PlainSecret "TMDB API key"
if (-not [string]::IsNullOrWhiteSpace($tmdb)) {
    if ($tmdb.Trim().ToUpperInvariant() -eq "REMOVE") {
        $yes = Read-Host "Remove the stored TMDB key? Type YES to confirm"
        if ($yes -eq "YES") {
            $cfg.Remove('tmdbApiKey')
            Write-Host "  TMDB key removed." -ForegroundColor Yellow
        } else {
            Write-Host "  Removal cancelled." -ForegroundColor Yellow
        }
    } else {
        $cfg['tmdbApiKey'] = $tmdb.Trim()
        Write-Host "  TMDB key updated." -ForegroundColor Green
    }
} else {
    Write-Host "  TMDB key unchanged." -ForegroundColor DarkGray
}
$tmdb = $null

$yt = Read-PlainSecret "Optional YouTube Data API key (Enter keeps current)"
if (-not [string]::IsNullOrWhiteSpace($yt)) {
    if ($yt.Trim().ToUpperInvariant() -eq "REMOVE") {
        $yesYt = Read-Host "Remove the stored YouTube Data API key? Type YES to confirm"
        if ($yesYt -eq "YES") {
            $cfg.Remove('youtubeApiKey')
            Write-Host "  YouTube key removed." -ForegroundColor Yellow
        } else {
            Write-Host "  Removal cancelled." -ForegroundColor Yellow
        }
    } else {
        $cfg['youtubeApiKey'] = $yt.Trim()
        Write-Host "  YouTube key updated." -ForegroundColor Green
    }
}
$yt = $null

try {
    Write-ConfigAtomically -Path $ConfigPath -Config $cfg
    Write-Host ""
    Write-Host "  Saved privately (UTF-8 without BOM, validated JSON)." -ForegroundColor Green
} catch {
    Write-Host ("  Could not save the configuration: " + $_.Exception.Message) -ForegroundColor Red
    exit 1
}

$verify = (Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json)
Write-Host ("  TMDB now: " + (Mask-Key (([string]$verify.tmdbApiKey)))) -ForegroundColor Gray
Write-Host ("  YouTube now: " + (Mask-Key (([string]$verify.youtubeApiKey)))) -ForegroundColor Gray
Write-Host ""
Write-Host "  Restart the connector for the change to take effect:" -ForegroundColor Cyan
Write-Host "    Management\Restart.ps1"
Write-Host "  Then validate:" -ForegroundColor Cyan
Write-Host "    Management\Status.ps1   (expect TMDB: configured + VALID)"
Write-Host "    Management\Test-Providers.ps1   (live provider authentication)"
