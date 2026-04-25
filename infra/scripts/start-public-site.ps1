Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = 'C:\Users\Juan Simancas\Documents\Projects\bajonivel'
$infraRoot = Join-Path $repoRoot 'infra'

Set-Location $infraRoot

docker compose up -d
tailscale funnel --bg http://127.0.0.1:3000