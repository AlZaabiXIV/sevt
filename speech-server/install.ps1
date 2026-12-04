# SEVT Speech Server installer (MEDIA PC, Administrator).
# Idempotent: creates a venv, installs pinned dependencies, downloads/verifies the model,
# stores secrets as machine environment variables, and registers a startup task.
param(
  [string]$InstallDir = "C:\SEVT\speech-server",
  [string]$Python = "python",
  [string]$SupabaseAnon,
  [string]$Origin = "https://alzaabixiv.github.io"
)
$ErrorActionPreference = "Stop"
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw "Run as Administrator." }
if (-not $SupabaseAnon) { throw "Provide -SupabaseAnon (public anon key only)." }
Set-Location $InstallDir
if (-not (Test-Path ".venv")) { & $Python -m venv .venv }
& ".\.venv\Scripts\python.exe" -m pip install --upgrade pip | Out-Null
& ".\.venv\Scripts\python.exe" -m pip install -r requirements.txt
& powershell -NoProfile -ExecutionPolicy Bypass -File "$InstallDir\download-model.ps1"
# Secrets: machine-scope environment variables (readable by administrators only for this service).
$secret = -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) })
# Prefer a cryptographic RNG:
$bytes = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes); $secret = [Convert]::ToHexString($bytes)
[Environment]::SetEnvironmentVariable("SEVT_SPEECH_TICKET_SECRET", $secret, "Machine")
[Environment]::SetEnvironmentVariable("SEVT_SPEECH_SUPABASE_ANON", $SupabaseAnon, "Machine")
[Environment]::SetEnvironmentVariable("SEVT_SPEECH_ORIGIN", $Origin, "Machine")
$action = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c `"$InstallDirun-speech.cmd`"" -WorkingDirectory $InstallDir
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries
Register-ScheduledTask -TaskName "SEVTSpeech" -Action $action -Trigger $trigger -Settings $settings -Description "SEVT Speech Server" -User "SYSTEM" -Force
Write-Host "Registered SEVTSpeech. Configure environment in run-speech.cmd or machine env, then: Start-ScheduledTask SEVTSpeech"
