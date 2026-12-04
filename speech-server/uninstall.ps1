# MEDIA PC (Administrator): removes the scheduled task and service files. Keeps Plex/PLEXLA untouched.
$ErrorActionPreference = "Stop"
Unregister-ScheduledTask -TaskName "SEVTSpeech" -Confirm:$false -ErrorAction SilentlyContinue
[Environment]::SetEnvironmentVariable("SEVT_SPEECH_TICKET_SECRET", $null, "Machine")
[Environment]::SetEnvironmentVariable("SEVT_SPEECH_SUPABASE_ANON", $null, "Machine")
[Environment]::SetEnvironmentVariable("SEVT_SPEECH_ORIGIN", $null, "Machine")
Write-Host "SEVTSpeech removed. Delete C:\SEVT\speech-server manually if desired. No Caddy/Plex changes were made."
