param([string]$Owner = 'Sinistero', [switch]$Watch)
$ErrorActionPreference = 'Stop'
$localRoot = Join-Path $env:LOCALAPPDATA 'SEVT/activity-local'
$module = Join-Path $localRoot 'runtime/node_modules/@electric-sql/pglite/dist/index.js'
if (-not (Test-Path -LiteralPath $module)) {
  npm.cmd install --prefix (Join-Path $localRoot 'runtime') --no-audit --no-fund @electric-sql/pglite
  if ($LASTEXITCODE -ne 0) { throw 'Could not install the local database runtime.' }
}
$env:SEVT_LOCAL_ACTIVITY_DATA = Join-Path $localRoot 'database'
$env:SEVT_LOCAL_ACTIVITY_PGLITE = $module
$env:SEVT_LOCAL_ACTIVITY_OWNER = $Owner
do {
  node (Join-Path $PSScriptRoot 'sevt-local-activity-server.mjs')
  if (-not $Watch) { exit $LASTEXITCODE }
  Start-Sleep -Seconds 5
} while ($Watch)
