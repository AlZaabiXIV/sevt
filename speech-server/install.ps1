# TEMPLATE ONLY — review and run on the MEDIA PC with an account that may create scheduled tasks.
# It does not run automatically and contains no secrets.
param(
  [string]$InstallDir = "C:\SEVT\speech-server",
  [string]$NodeExe    = "C:\Program Files\nodejs\node.exe",
  [string]$Origin     = "https://alzaabixiv.github.io",
  [string]$SupabaseAnon,
  [string]$TicketSecret,
  [string]$VoskModel
)
$ErrorActionPreference = "Stop"
if (-not (Test-Path $InstallDir)) { throw "Install directory not found: $InstallDir" }
if (-not $SupabaseAnon -or -not $TicketSecret) { throw "Provide SupabaseAnon and TicketSecret as parameters (not stored in files)." }
$envLines = @(
  "PORT=8781",
  "HOST=127.0.0.1",
  "ALLOWED_ORIGINS=$Origin",
  "SUPABASE_ANON=$SupabaseAnon",
  "TICKET_SECRET=$TicketSecret",
  "VOSK_MODEL=$VoskModel"
)
$action  = New-ScheduledTaskAction -Execute $NodeExe -Argument "`"$InstallDir\server.js`"" -WorkingDirectory $InstallDir
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries
# Environment variables are inherited; set them machine-wide only after owner approval:
# [Environment]::SetEnvironmentVariable("TICKET_SECRET", $TicketSecret, "Machine") ...
Register-ScheduledTask -TaskName "SEVTSpeech" -Action $action -Trigger $trigger -Settings $settings -Description "SEVT Speech Server" -User "SYSTEM"
Write-Host "Task registered. Verify: Invoke-RestMethod http://127.0.0.1:8781/health"
