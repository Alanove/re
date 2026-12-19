<#
.SYNOPSIS
  Downloads the live server .env for one site into websites/<domain>/.env.production
  (gitignored). Does not print file contents.

.EXAMPLE
  .\scripts\deploy\pull-env.ps1 -Site thronetrading.com
  .\scripts\deploy\pull-env.ps1 -Site thronetrading.com -Yes
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$Site,

  [switch]$Yes
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Fail([string]$Message) {
  Write-Host "ERROR: $Message" -ForegroundColor Red
  exit 1
}

function Confirm-YesNo([string]$Question) {
  while ($true) {
    $answer = (Read-Host "$Question [y/n]").Trim().ToLowerInvariant()
    if ($answer -in @('y', 'yes')) { return $true }
    if ($answer -in @('n', 'no')) { return $false }
    Write-Host 'Please answer y or n.' -ForegroundColor Yellow
  }
}

function Step([string]$Message) {
  Write-Host "==> $Message" -ForegroundColor Cyan
}

function Get-OptionalProperty($Object, [string]$Name) {
  if ($null -ne $Object -and $Object.PSObject.Properties.Name -contains $Name) {
    return $Object.$Name
  }
  return $null
}

function Get-FileSha256([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
  return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

$script:RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not (Test-Path (Join-Path $script:RepoRoot 'websites'))) {
  Fail 'Could not find the repository root (expected scripts/deploy inside it).'
}

if ($Site -notmatch '^[a-z0-9][a-z0-9._-]*$' -or $Site -match '\.\.') {
  Fail "'$Site' is not a site folder name. Pulls take exactly one folder from websites/, for example: -Site thronetrading.com"
}
$siteDir = Join-Path $script:RepoRoot "websites/$Site"
if (-not (Test-Path (Join-Path $siteDir 'package.json'))) {
  $known = (Get-ChildItem (Join-Path $script:RepoRoot 'websites') -Directory | ForEach-Object Name) -join ', '
  Fail "No site folder websites/$Site. Known sites: $known"
}

$deployJsonPath = Join-Path $siteDir 'deploy.json'
if (-not (Test-Path $deployJsonPath)) {
  Fail "websites/$Site/deploy.json is missing. See docs/deployment.md."
}
$deploy = Get-Content -Raw $deployJsonPath | ConvertFrom-Json

$serverPath = [string](Get-OptionalProperty $deploy 'serverPath')
if ($serverPath -notmatch '^/[A-Za-z0-9._/-]+$' -or $serverPath -match '\.\.' -or $serverPath -eq '/') {
  Fail "deploy.json serverPath must be an absolute Linux path such as /www/wwwroot/$Site"
}

$localJsonPath = Join-Path $PSScriptRoot 'deploy.local.json'
if (-not (Test-Path $localJsonPath)) {
  Fail 'scripts/deploy/deploy.local.json is missing. Copy deploy.local.example.json and fill in the SSH details.'
}
$localConfig = Get-Content -Raw $localJsonPath | ConvertFrom-Json
$sshHost = [string](Get-OptionalProperty $localConfig 'host')
$sshUser = [string](Get-OptionalProperty $localConfig 'user')
if ($sshHost -notmatch '^[A-Za-z0-9.-]+$' -or $sshUser -notmatch '^[a-z_][a-z0-9_-]*$') {
  Fail 'deploy.local.json needs a valid host and user.'
}
$sshPort = Get-OptionalProperty $localConfig 'port'
if (-not $sshPort) { $sshPort = 22 }
$identityFile = Get-OptionalProperty $localConfig 'identityFile'
$runAs = Get-OptionalProperty $localConfig 'runAs'
if (-not $runAs) { $runAs = 'www' }
if ($runAs -notmatch '^[a-z_][a-z0-9_-]*$') { Fail 'deploy.local.json runAs is not a valid Linux user name.' }

$localEnvPath = Join-Path $siteDir '.env.production'
$sshBase = @('-T', '-o', 'BatchMode=yes', '-p', "$sshPort")
$scpBase = @('-o', 'BatchMode=yes', '-P', "$sshPort")
if ($identityFile) {
  $expandedIdentity = [Environment]::ExpandEnvironmentVariables([string]$identityFile)
  $sshBase += @('-i', $expandedIdentity)
  $scpBase += @('-i', $expandedIdentity)
}
$sshTarget = "$sshUser@$sshHost"

function Invoke-RemoteBash([string]$ScriptText, [string[]]$BashArgs) {
  $normalized = ($ScriptText -replace "`r`n", "`n" -replace "`r", "`n")
  if ($normalized.Length -gt 0 -and [int][char]$normalized[0] -eq 0xFEFF) {
    $normalized = $normalized.Substring(1)
  }
  if (-not $normalized.EndsWith("`n")) { $normalized += "`n" }

  $stamp = [guid]::NewGuid().ToString('N')
  $localScript = Join-Path $env:TEMP "pull-env-$stamp.sh"
  $remoteScript = "/tmp/pull-env-$stamp.sh"
  [System.IO.File]::WriteAllText($localScript, $normalized, (New-Object System.Text.UTF8Encoding $false))

  try {
    $ErrorActionPreference = 'Continue'
    & scp @scpBase $localScript "${sshTarget}:$remoteScript"
    if ($LASTEXITCODE -ne 0) {
      Fail "scp of helper script to $remoteScript failed."
    }

    $quoted = (@($BashArgs) | ForEach-Object { "'$_'" }) -join ' '
    if ($sshUser -eq $runAs) {
      $remoteCommand = "bash -s -- $quoted < $remoteScript; ec=`$?; rm -f $remoteScript; exit `$ec"
    } else {
      $remoteCommand = "sudo -n -u $runAs -H bash -s -- $quoted < $remoteScript; ec=`$?; rm -f $remoteScript; exit `$ec"
    }
    $sshArgs = $sshBase + @($sshTarget, $remoteCommand)
    $output = & ssh @sshArgs 2>&1 | ForEach-Object { "$_" }
    $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
  } finally {
    Remove-Item -LiteralPath $localScript -Force -ErrorAction SilentlyContinue
  }

  if ($code -ne 0) {
    Fail "Remote command failed (exit $code):`n$($output -join "`n")"
  }
  return @($output)
}

$probeScript = @'
set -euo pipefail
f="$1"
if [[ ! -f "$f" ]]; then
  echo MISSING
  exit 2
fi
sha="$(sha256sum "$f" | awk '{print $1}')"
bytes="$(wc -c < "$f" | tr -d ' ')"
printf 'OK\t%s\t%s\n' "$sha" "$bytes"
'@

Step "Checking server .env on $sshHost"
$probeOut = $null
try {
  $probeOut = Invoke-RemoteBash $probeScript @("$serverPath/.env")
} catch {
  if ("$_" -match 'MISSING' -or "$_" -match 'exit 2') {
    Fail "Server $serverPath/.env is missing. Nothing to pull."
  }
  throw
}
$probeLine = ($probeOut | Where-Object { $_ -is [string] -and $_ -match '^OK\t' } | Select-Object -First 1)
if (-not $probeLine) {
  Fail 'Could not read server .env metadata.'
}
$parts = $probeLine -split "`t"
$remoteHash = $parts[1].ToLowerInvariant()
$remoteBytes = $parts[2]

Write-Host ''
Write-Host "Site:    $Site"
Write-Host "Server:  $sshUser@${sshHost}:$serverPath/.env (reads as $runAs)"
Write-Host "Remote:  $remoteBytes bytes, sha256 $($remoteHash.Substring(0, 12))..."
if (Test-Path -LiteralPath $localEnvPath -PathType Leaf) {
  $localHash = Get-FileSha256 $localEnvPath
  if ($localHash -eq $remoteHash) {
    Write-Host 'Local:   already matches the server copy.' -ForegroundColor Green
    Write-Host ''
    Write-Host "websites/$Site/.env.production is already up to date." -ForegroundColor Green
    exit 0
  }
  Write-Host "Local:   differs (sha256 $($localHash.Substring(0, 12))...). Pull will overwrite it." -ForegroundColor Yellow
} else {
  Write-Host "Local:   missing (will create websites/$Site/.env.production)"
}
Write-Host 'Contents are never printed.' -ForegroundColor DarkGray
Write-Host ''

if (-not $Yes) {
  if (-not (Confirm-YesNo "Download server .env into websites/$Site/.env.production now?")) {
    Fail 'Cancelled.'
  }
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$remoteTmp = "/tmp/pull-env-$Site-$stamp.env"
$localTmp = Join-Path $env:TEMP "pull-env-$Site-$stamp.env"

$copyScript = @'
set -euo pipefail
src="$1"
dst="$2"
install -m 600 "$src" "$dst"
'@

Step 'Staging remote copy'
Invoke-RemoteBash $copyScript @("$serverPath/.env", $remoteTmp) | Out-Null

$ErrorActionPreference = 'Continue'
& ssh @($sshBase + @($sshTarget, "chmod a+r '$remoteTmp'"))
if ($LASTEXITCODE -ne 0) {
  Invoke-RemoteBash @'
set -euo pipefail
rm -f "$1"
'@ @($remoteTmp) | Out-Null
  Fail "Could not chmod $remoteTmp for download."
}

Step 'Copying to laptop'
& scp @scpBase "${sshTarget}:$remoteTmp" $localTmp
$scpCode = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
Invoke-RemoteBash @'
set -euo pipefail
rm -f "$1"
'@ @($remoteTmp) | Out-Null
if ($scpCode -ne 0) {
  Fail 'scp of server .env failed.'
}

$downloadedHash = Get-FileSha256 $localTmp
if ($downloadedHash -ne $remoteHash) {
  Remove-Item -Force -ErrorAction SilentlyContinue $localTmp
  Fail 'Downloaded file hash does not match the server copy.'
}

Step "Writing websites/$Site/.env.production"
Move-Item -LiteralPath $localTmp -Destination $localEnvPath -Force

Write-Host ''
Write-Host "Pulled server .env into websites/$Site/.env.production." -ForegroundColor Green
Write-Host 'This file is gitignored. Edit it, then run push-env.ps1. Delete it when finished.'
