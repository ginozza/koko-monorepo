Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$infraRoot = Join-Path $repoRoot 'infra'

Set-Location $infraRoot

docker compose up -d
tailscale funnel --bg http://127.0.0.1:3000