# Downloads the official Vosk English model and verifies its SHA-256.
$ErrorActionPreference = "Stop"
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$models = Join-Path $dir "models"
New-Item -ItemType Directory -Force -Path $models | Out-Null
$zip = Join-Path $models "vosk-model-small-en-us-0.15.zip"
$expected = "30F26242C4EB449F948E42CB302DD7A686CB29A3423A8367F99FF41780942498"
if (-not (Test-Path $zip)) {
  Invoke-WebRequest -Uri "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip" -OutFile $zip
}
$hash = (Get-FileHash $zip -Algorithm SHA256).Hash
if ($hash -ne $expected) { throw "Model checksum mismatch: $hash" }
$target = Join-Path $models "vosk-model-small-en-us-0.15"
if (-not (Test-Path $target)) { Expand-Archive -Path $zip -DestinationPath $models -Force }
Write-Host "Model ready: $target"
