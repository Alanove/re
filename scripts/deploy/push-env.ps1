<#
.SYNOPSIS
  Uploads websites/<domain>/.env.production onto the server as .env (mode 600),
  backs up the previous file, and restarts the site. Does not print file contents.

.EXAMPLE
  .\scripts\deploy\push-env.ps1 -Site thronetrading.com
  .\scripts\deploy\push-env.ps1 -Site thronetrading.com -Yes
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

function Get-DotEnvValue([string[]]$Lines, [string]$Key) {
  $match = $Lines | Where-Object { $_ -match ("^\s*(export\s+)?" + [regex]::Escape($Key) + "\s*=") } | Select-Object -Last 1
  if (-not $match) { return $null }
  $value = ($match -replace ("^\s*(export\s+)?" + [regex]::Escape($Key) + "\s*="), '').Trim()
  if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
    $value = $value.Substring(1, $value.Length - 2)
  }
  return $value
}

$script:RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not (Test-Path (Join-Path $script:RepoRoot 'websites'))) {
  Fail 'Could not find the repository root (expected scripts/deploy inside it).'
}

if ($Site -notmatch '^[a-z0-9][a-z0-9._-]*$' -or $Site -match '\.\.') {
  Fail "'$Site' is not a site folder name. Pushes take exactly one folder from websites/, for example: -Site thronetrading.com"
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
$port = Get-OptionalProperty $deploy 'port'
if ($null -eq $port) {
  Fail "deploy.json port is not set yet for $Site."
}
if ("$port" -notmatch '^\d+$' -or [int]$port -lt 1 -or [int]$port -gt 65535) {
  Fail 'deploy.json port must be a number between 1 and 65535.'
}
$healthPath = Get-OptionalProperty $deploy 'healthPath'
if (-not $healthPath) { $healthPath = '/' }
if ($healthPath -notmatch '^/[A-Za-z0-9._/?=&-]*$') {
  Fail 'deploy.json healthPath must start with / and contain only URL-safe characters.'
}
$project = Get-OptionalProperty $deploy 'aapanelProject'
if ($project -and $project -notmatch '^[A-Za-z0-9._-]+$') {
  Fail 'deploy.json aapanelProject may only contain letters, digits, dot, dash and underscore.'
}
$restartCommand = Get-OptionalProperty $deploy 'restartCommand'

$localEnvPath = Join-Path $siteDir '.env.production'
if (-not (Test-Path -LiteralPath $localEnvPath -PathType Leaf)) {
  Fail "websites/$Site/.env.production is missing. Run pull-env.ps1 first, or create it from .env.example."
}

$envLines = Get-Content -LiteralPath $localEnvPath
$envPort = Get-DotEnvValue $envLines 'PORT'
$envNode = Get-DotEnvValue $envLines 'NODE_ENV'
if ($envPort -and $envPort -ne "$port") {
  Fail ".env.production sets PORT=$envPort but deploy.json port is $port. Make them match."
}
if ($envNode -ne 'production') {
  Fail '.env.production must set NODE_ENV=production.'
}

$tracked = @(git -C $script:RepoRoot ls-files -- "websites/$Site/.env.production" 2>$null | Where-Object { $_ })
if ($tracked.Count -gt 0) {
  Fail "websites/$Site/.env.production is still tracked in git. Untrack it before pushing secrets to the server."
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
  $localScript = Join-Path $env:TEMP "push-env-$stamp.sh"
  $remoteScript = "/tmp/push-env-$stamp.sh"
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

$localBytes = (Get-Item -LiteralPath $localEnvPath).Length
$localHash = (Get-FileHash -LiteralPath $localEnvPath -Algorithm SHA256).Hash.ToLowerInvariant()

Write-Host ''
Write-Host "Site:    $Site"
Write-Host "Server:  $sshUser@${sshHost}:$serverPath/.env (writes as $runAs)"
Write-Host "Local:   websites/$Site/.env.production ($localBytes bytes, sha256 $($localHash.Substring(0, 12))...)"
Write-Host "Checks:  NODE_ENV=production, PORT matches deploy.json ($port)"
Write-Host 'Previous server .env is backed up under /www/deploy/state/<site>/env-backups/.' -ForegroundColor Yellow
Write-Host 'Contents are never printed.' -ForegroundColor DarkGray
Write-Host ''

if (-not $Yes) {
  if (-not (Confirm-YesNo "Replace the live .env on $Site and restart the site now?")) {
    Fail 'Cancelled.'
  }
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$remoteTmp = "/tmp/push-env-$Site-$stamp.env"

Step 'Uploading .env.production'
$ErrorActionPreference = 'Continue'
& scp @scpBase $localEnvPath "${sshTarget}:$remoteTmp"
$scpCode = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($scpCode -ne 0) {
  Fail "scp of .env.production to $remoteTmp failed."
}

$ErrorActionPreference = 'Continue'
& ssh @($sshBase + @($sshTarget, "chmod a+r '$remoteTmp' && sudo -n chown ${runAs}:${runAs} '$remoteTmp'"))
if ($LASTEXITCODE -ne 0) {
  Fail "Could not hand $remoteTmp to $runAs."
}
$ErrorActionPreference = 'Stop'

$restartB64 = '-'
if ($restartCommand) {
  $restartB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$restartCommand))
}
$projectArg = if ($project) { [string]$project } else { '-' }

$applyScript = @'
set -euo pipefail
server_path="$1"
remote_tmp="$2"
site="$3"
port="$4"
health_path="$5"
project="$6"
restart_b64="$7"
expected_hash="$8"
NODE_ROOT="${NODE_ROOT:-/www/server/nodejs}"
REQUIRED_USER="${REQUIRED_USER:-www}"
HEALTH_TIMEOUT_SECONDS=120
STOP_TIMEOUT_SECONDS=15

[[ "$(id -un)" == "$REQUIRED_USER" ]] || { echo "Running as $(id -un); need $REQUIRED_USER" >&2; exit 1; }
[[ -d "$server_path" ]] || { echo "Site folder missing: $server_path" >&2; exit 1; }
[[ -f "$remote_tmp" ]] || { echo "Upload missing: $remote_tmp" >&2; exit 1; }

got_hash="$(sha256sum "$remote_tmp" | awk '{print $1}')"
[[ "$got_hash" == "$expected_hash" ]] || { echo "Uploaded hash mismatch" >&2; rm -f "$remote_tmp"; exit 1; }

# Strip UTF-8 BOM if present
sed '1s/^\xEF\xBB\xBF//' "$remote_tmp" > "$remote_tmp.clean"
mv "$remote_tmp.clean" "$remote_tmp"

state_dir="/www/deploy/state/$site"
mkdir -p "$state_dir/env-backups"
if [[ -f "$server_path/.env" ]]; then
  backup="$state_dir/env-backups/.env.$(date +%Y%m%d-%H%M%S)"
  install -m 600 "$server_path/.env" "$backup"
  echo "BACKUP=$backup"
fi
install -m 600 "$remote_tmp" "$server_path/.env"
rm -f "$remote_tmp"
echo "APPLIED=$server_path/.env"

if [[ ! -f "$server_path/package.json" ]]; then
  echo "Site code is not on the server yet; skip restart until the first deploy."
  exit 0
fi

regex_escape() { printf '%s' "$1" | sed 's/[][\.*^$+?(){}|/]/\\&/g'; }
kill_tree() {
  local pid="$1" signal="$2" child
  for child in $(pgrep -P "$pid" 2>/dev/null || true); do
    kill_tree "$child" "$signal"
  done
  kill "-$signal" "$pid" 2>/dev/null || true
}
port_in_use() { [[ -n "$(ss -ltnH "sport = :$1" 2>/dev/null)" ]]; }
port_listener_pid() {
  ss -ltnpH "sport = :$1" 2>/dev/null | grep -oE 'pid=[0-9]+' | head -n 1 | cut -d= -f2 || true
}

restart_command=""
if [[ "$restart_b64" != "-" ]]; then
  restart_command="$(printf '%s' "$restart_b64" | base64 -d)" || { echo "restartCommand is not valid base64" >&2; exit 1; }
fi

project_script=""
if [[ -z "$restart_command" ]]; then
  scripts_dir="$NODE_ROOT/vhost/scripts"
  if [[ "$project" != "-" ]]; then
    [[ -f "$scripts_dir/$project.sh" ]] || { echo "aaPanel project script missing: $scripts_dir/$project.sh" >&2; exit 1; }
    project_script="$scripts_dir/$project.sh"
  else
    pattern="$(regex_escape "$server_path")/?([\"' ;&]|$)"
    mapfile -t matches < <(grep -lE -- "$pattern" "$scripts_dir"/*.sh 2>/dev/null || true)
    if [[ ${#matches[@]} -eq 1 ]]; then
      project_script="${matches[0]}"
    else
      echo "No unique aaPanel project for $server_path. Set aapanelProject or restartCommand." >&2
      exit 1
    fi
  fi
fi

stop_site() {
  local pid_file="" pid waited
  if [[ -n "$project_script" ]]; then
    pid_file="$NODE_ROOT/vhost/pids/$(basename "$project_script" .sh).pid"
  fi
  if [[ -n "$pid_file" && -f "$pid_file" ]]; then
    pid="$(tr -dc '0-9' < "$pid_file")"
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      echo "Stopping PID $pid"
      kill_tree "$pid" TERM
    fi
  fi
  for ((waited = 0; waited < STOP_TIMEOUT_SECONDS; waited++)); do
    port_in_use "$port" || return 0
    sleep 1
  done
  pid="$(port_listener_pid "$port")"
  if [[ -n "$pid" ]]; then
    echo "Forcing stop of PID $pid on port $port"
    kill_tree "$pid" KILL
    sleep 1
  fi
  if port_in_use "$port"; then
    echo "Port $port still in use" >&2
    return 1
  fi
}

if [[ -n "$restart_command" ]]; then
  echo "Restarting with restartCommand"
  (cd "$server_path" && bash -c "$restart_command") || { echo "restartCommand failed" >&2; exit 1; }
else
  stop_site || exit 1
  echo "Starting with $project_script"
  (cd "$server_path" && setsid nohup bash "$project_script" >/dev/null 2>&1 < /dev/null &) || { echo "start failed" >&2; exit 1; }
fi

url="http://127.0.0.1:$port$health_path"
for ((waited = 0; waited < HEALTH_TIMEOUT_SECONDS; waited++)); do
  if node --input-type=module -e "try { const r = await fetch(process.argv[1], { redirect: 'manual' }); process.exit(r.status < 400 ? 0 : 1); } catch { process.exit(1); }" "$url"; then
    echo "HEALTH_OK=$url"
    exit 0
  fi
  sleep 1
done
echo "Health check failed after ${HEALTH_TIMEOUT_SECONDS}s: $url" >&2
exit 1
'@

Step 'Installing on server and restarting'
$applyOut = Invoke-RemoteBash $applyScript @(
  $serverPath,
  $remoteTmp,
  $Site,
  "$port",
  $healthPath,
  $projectArg,
  $restartB64,
  $localHash
)
foreach ($line in $applyOut) {
  if ($line -is [string] -and (
      $line.StartsWith('BACKUP=') -or
      $line.StartsWith('APPLIED=') -or
      $line.StartsWith('HEALTH_OK=') -or
      $line.StartsWith('Stopping') -or
      $line.StartsWith('Starting') -or
      $line.StartsWith('Restarting') -or
      $line.StartsWith('Forcing')
    )) {
    Write-Host $line
  }
}

Write-Host ''
Write-Host "Pushed websites/$Site/.env.production to the server and restarted $Site." -ForegroundColor Green
Write-Host 'You can delete the local .env.production now; pull it again when you need to edit.'
