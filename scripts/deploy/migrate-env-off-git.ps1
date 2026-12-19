<#
.SYNOPSIS
  Untracks every websites/<site>/.env.production from git. Compares each local
  file to the live server .env (LF-normalized hash). Matching local copies are
  deleted; mismatches and missing server files are kept locally (gitignored)
  and reported by site name only (never prints secret values).

.EXAMPLE
  .\scripts\deploy\migrate-env-off-git.ps1
  .\scripts\deploy\migrate-env-off-git.ps1 -Yes
#>
[CmdletBinding()]
param(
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

function Get-NormalizedSha256([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
  $text = [System.IO.File]::ReadAllText($Path) -replace "`r`n", "`n" -replace "`r", "`n"
  if ($text.Length -gt 0 -and [int][char]$text[0] -eq 0xFEFF) {
    $text = $text.Substring(1)
  }
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
    return [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant()
  } finally {
    $sha.Dispose()
  }
}

$script:RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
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
  if (-not $normalized.EndsWith("`n")) { $normalized += "`n" }
  $stamp = [guid]::NewGuid().ToString('N')
  $localScript = Join-Path $env:TEMP "migrate-env-$stamp.sh"
  $remoteScript = "/tmp/migrate-env-$stamp.sh"
  [System.IO.File]::WriteAllText($localScript, $normalized, (New-Object System.Text.UTF8Encoding $false))
  try {
    $ErrorActionPreference = 'Continue'
    & scp @scpBase $localScript "${sshTarget}:$remoteScript"
    if ($LASTEXITCODE -ne 0) { Fail 'scp of helper script failed.' }
    $quoted = (@($BashArgs) | ForEach-Object { "'$_'" }) -join ' '
    if ($sshUser -eq $runAs) {
      $remoteCommand = "bash -s -- $quoted < $remoteScript; ec=`$?; rm -f $remoteScript; exit `$ec"
    } else {
      $remoteCommand = "sudo -n -u $runAs -H bash -s -- $quoted < $remoteScript; ec=`$?; rm -f $remoteScript; exit `$ec"
    }
    $output = & ssh @($sshBase + @($sshTarget, $remoteCommand)) 2>&1 | ForEach-Object { "$_" }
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

$tracked = @(git -C $script:RepoRoot ls-files -- 'websites/*/.env.production' | Where-Object { $_ -and $_ -notlike '*.example' })
if ($tracked.Count -eq 0) {
  Write-Host 'No tracked websites/*/.env.production files. Nothing to migrate.' -ForegroundColor Green
  exit 0
}

Write-Host "Found $($tracked.Count) tracked .env.production file(s)."
Write-Host 'All will be untracked. Matching local copies are deleted; mismatches are kept (gitignored).'
Write-Host 'Reports use site names only (no secrets).'
Write-Host ''

if (-not $Yes) {
  if (-not (Confirm-YesNo 'Compare with the server and untrack these files now?')) {
    Fail 'Cancelled.'
  }
}

$hashScript = @'
set -euo pipefail
f="$1"
if [[ ! -f "$f" ]]; then
  printf 'MISSING\n'
  exit 0
fi
# Strip BOM and CR so Windows CRLF local files can match Linux LF server files.
hash="$(tr -d '\r' < "$f" | sed '1s/^\xEF\xBB\xBF//' | sha256sum | awk '{print $1}')"
printf 'OK\t%s\n' "$hash"
'@

$matched = [System.Collections.Generic.List[string]]::new()
$mismatch = [System.Collections.Generic.List[string]]::new()
$missingServer = [System.Collections.Generic.List[string]]::new()
$missingLocal = [System.Collections.Generic.List[string]]::new()
$toUntrack = [System.Collections.Generic.List[string]]::new()

foreach ($rel in $tracked) {
  if ($rel -notmatch '^websites/([^/]+)/\.env\.production$') { continue }
  $site = $Matches[1]
  $localPath = Join-Path $script:RepoRoot ($rel -replace '/', [IO.Path]::DirectorySeparatorChar)
  $deployJsonPath = Join-Path $script:RepoRoot "websites/$site/deploy.json"
  $toUntrack.Add($site)

  if (-not (Test-Path $deployJsonPath)) {
    $mismatch.Add("$site (no deploy.json)")
    continue
  }
  $deploy = Get-Content -Raw $deployJsonPath | ConvertFrom-Json
  $serverPath = [string](Get-OptionalProperty $deploy 'serverPath')
  if (-not $serverPath) {
    $mismatch.Add("$site (no serverPath)")
    continue
  }

  Step $site
  $remoteOut = Invoke-RemoteBash $hashScript @("$serverPath/.env")
  $remoteLine = ($remoteOut | Where-Object { $_ -is [string] -and ($_ -eq 'MISSING' -or $_ -match '^OK\t') } | Select-Object -First 1)
  if (-not $remoteLine -or $remoteLine -eq 'MISSING') {
    $missingServer.Add($site)
    Write-Host '  server .env missing; keep local file' -ForegroundColor Yellow
    continue
  }
  $remoteHash = ($remoteLine -split "`t")[1].ToLowerInvariant()

  if (-not (Test-Path -LiteralPath $localPath -PathType Leaf)) {
    $missingLocal.Add($site)
    Write-Host '  local file missing' -ForegroundColor Yellow
    continue
  }
  $localHash = Get-NormalizedSha256 $localPath
  if ($localHash -eq $remoteHash) {
    $matched.Add($site)
    Write-Host '  matches server; delete local after untrack' -ForegroundColor Green
  } else {
    $mismatch.Add($site)
    Write-Host '  differs from server; keep local file' -ForegroundColor Yellow
  }
}

Step "Untracking $($toUntrack.Count) file(s)"
foreach ($site in $toUntrack) {
  $rel = "websites/$site/.env.production"
  git -C $script:RepoRoot rm --cached --quiet -- $rel
  if ($LASTEXITCODE -ne 0) { Fail "git rm --cached failed for $rel" }
  if ($matched -contains $site) {
    $localPath = Join-Path $script:RepoRoot ($rel -replace '/', [IO.Path]::DirectorySeparatorChar)
    if (Test-Path -LiteralPath $localPath) {
      Remove-Item -LiteralPath $localPath -Force
    }
  }
}

Write-Host ''
Write-Host "Matched (untracked + local deleted): $($matched.Count)" -ForegroundColor Green
Write-Host "Untracked: $($toUntrack.Count)"
if ($mismatch.Count -gt 0) {
  Write-Host "Differ from server (local kept): $($mismatch -join ', ')" -ForegroundColor Yellow
  Write-Host '  Decide which copy wins, then run push-env.ps1 or pull-env.ps1.'
}
if ($missingServer.Count -gt 0) {
  Write-Host "No server .env yet (local kept): $($missingServer -join ', ')" -ForegroundColor Yellow
  Write-Host '  Run push-env.ps1 for each before the next deploy.'
}
if ($missingLocal.Count -gt 0) {
  Write-Host "Missing locally: $($missingLocal -join ', ')" -ForegroundColor Yellow
}
Write-Host ''
Write-Host 'Commit the .gitignore change and the git rm --cached result when ready.'
Write-Host 'Other laptop: pull this commit before deploying a commit that no longer contains .env.production.'
