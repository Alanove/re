<#
.SYNOPSIS
  Creates one aaPanel Node project for a site, binds deploy.json domain, and requests a Let's Encrypt certificate.

.EXAMPLE
  .\scripts\deploy\provision.ps1 -Site reindiaglobal.com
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

function Get-Md5Hex([string]$Text) {
  $md5 = [System.Security.Cryptography.MD5]::Create()
  try {
    $hash = $md5.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($Text))
    return (([System.BitConverter]::ToString($hash)) -replace '-', '').ToLowerInvariant()
  } finally {
    $md5.Dispose()
  }
}

function Hide-Secrets([string]$Text) {
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  return [regex]::Replace($Text, '(?i)"(private_key|csr|cert|root|key)"\s*:\s*"(?:\\.|[^"\\])*"', '"$1":"..."')
}

function Get-PanelMessage($Parsed) {
  if ($null -eq $Parsed) { return '' }
  if ($Parsed -is [System.Array]) { return '' }
  foreach ($name in @('msg', 'message', 'error')) {
    if ($Parsed.PSObject.Properties.Name -notcontains $name -or $null -eq $Parsed.$name) { continue }
    $value = $Parsed.$name
    if ($value -is [string] -and $value -ne '') { return $value }
    if ($value -isnot [string]) {
      foreach ($inner in @('error_msg', 'data', 'msg', 'message')) {
        if ($value.PSObject.Properties.Name -contains $inner -and $value.$inner -is [string] -and $value.$inner -ne '') {
          return [string]$value.$inner
        }
      }
    }
  }
  return ''
}

function Test-PanelFailure($Parsed) {
  if ($null -eq $Parsed -or $Parsed -is [System.Array]) { return $false }
  if ($Parsed.PSObject.Properties.Name -notcontains 'status') { return $false }
  $status = $Parsed.status
  # This panel's v2 API uses 0 for success. true is the older success value.
  if ($status -eq $true -or "$status" -eq '0') { return $false }
  return $true
}

function Invoke-Panel {
  param(
    [string]$ActionPath,
    [hashtable]$Fields,
    [int]$TimeoutSec = 120
  )
  $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds().ToString()
  $token = Get-Md5Hex ($now + (Get-Md5Hex $script:PanelKey))
  $pairs = New-Object System.Collections.Generic.List[string]
  $pairs.Add(('request_time={0}' -f $now)) | Out-Null
  $pairs.Add(('request_token={0}' -f $token)) | Out-Null
  if ($null -ne $Fields) {
    foreach ($name in @($Fields.Keys)) {
      $pairs.Add(('{0}={1}' -f [uri]::EscapeDataString([string]$name), [uri]::EscapeDataString([string]$Fields[$name]))) | Out-Null
    }
  }
  $body = $pairs -join '&'
  $candidates = New-Object System.Collections.Generic.List[string]
  if ($ActionPath -match '^(/project/[^?]+)/1$') {
    $projectPath = $Matches[1]
    $candidates.Add('/v2' + $projectPath) | Out-Null
    $candidates.Add($projectPath) | Out-Null
  }
  $candidates.Add($ActionPath) | Out-Null
  $raw = $null
  $lastDetail = ''
  foreach ($candidate in $candidates) {
    $uri = '{0}{1}' -f $script:PanelUrl, $candidate
    try {
      $response = Invoke-WebRequest -Uri $uri -Method POST -Body $body -ContentType 'application/x-www-form-urlencoded' -TimeoutSec $TimeoutSec -UseBasicParsing
      $raw = [string]$response.Content
      break
    } catch {
      $detail = $_.Exception.Message
      $webResponse = $_.Exception.Response
      $statusCode = 0
      if ($webResponse) {
        $statusCode = [int]$webResponse.StatusCode
        try {
          $stream = $webResponse.GetResponseStream()
          $reader = New-Object System.IO.StreamReader($stream)
          $errorBody = $reader.ReadToEnd()
          $reader.Dispose()
          if ($errorBody) {
            $hidden = Hide-Secrets $errorBody
            $detail = '{0} {1}' -f $detail, $hidden.Substring(0, [Math]::Min(300, $hidden.Length))
          }
        } catch { }
      }
      $lastDetail = $detail
      if ($statusCode -ne 404) {
        Fail ("Panel request {0} failed: {1}" -f $candidate, $detail)
      }
    }
  }
  if ($null -eq $raw) {
    Fail ("Panel request {0} failed: {1}" -f $ActionPath, $lastDetail)
  }
  $parsed = $null
  try { $parsed = $raw | ConvertFrom-Json } catch { $parsed = $null }
  $message = Get-PanelMessage $parsed
  if ($message -match 'IP validation failed') {
    Fail ("aaPanel rejected this laptop. {0}`nAdd that address in Settings, API, IP whitelist, then run this script again." -f $message)
  }
  return @{
    Parsed  = $parsed
    Message = $message
    Raw     = $raw
    Failed  = (Test-PanelFailure $parsed) -or ($null -eq $parsed)
  }
}

function Get-CollectionItems($Parsed) {
  if ($null -eq $Parsed) { return @() }
  if ($Parsed -is [System.Array]) { return @($Parsed) }
  $payload = $null
  foreach ($name in @('message', 'data', 'list', 'projects')) {
    if ($Parsed.PSObject.Properties.Name -contains $name) {
      $value = $Parsed.$name
      if ($value -is [System.Array] -or ($null -ne $value -and $value -isnot [string])) {
        $payload = $value
        break
      }
    }
  }
  if ($null -eq $payload) { return @() }
  if ($payload -is [System.Array]) { return @($payload) }
  if ($payload.PSObject.Properties.Name -contains 'data' -and @($payload.data).Count -ge 0 -and $null -ne $payload.data) {
    return @($payload.data)
  }
  return @()
}

function Get-PropertyText($Object, [string[]]$Names) {
  if ($null -eq $Object) { return '' }
  foreach ($name in $Names) {
    if ($Object.PSObject.Properties.Name -contains $name -and $null -ne $Object.$name) {
      return [string]$Object.$name
    }
  }
  return ''
}

function Get-Ipv4Addresses([string]$Name) {
  $records = @(Resolve-DnsName -Name $Name -Type A -ErrorAction Stop)
  return @($records | Where-Object { $_.Type -eq 'A' } | ForEach-Object { [string]$_.IPAddress })
}

function Invoke-Remote([string]$RemoteCommand) {
  $sshArgs = @('-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-p', "$script:SshPort")
  if ($script:IdentityFile) {
    $sshArgs += @('-i', [Environment]::ExpandEnvironmentVariables([string]$script:IdentityFile))
  }
  $sshArgs += @("$script:SshUser@$script:SshHost", $RemoteCommand)
  $ErrorActionPreference = 'Continue'
  $output = & ssh @sshArgs 2>&1 | ForEach-Object { "$_" }
  return @{ ExitCode = $LASTEXITCODE; Output = ($output -join "`n") }
}

$script:RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$localPath = Join-Path $PSScriptRoot 'deploy.local.json'
if (-not (Test-Path -LiteralPath $localPath)) {
  Fail "scripts/deploy/deploy.local.json is missing. Copy scripts/deploy/deploy.local.example.json and fill in the panel URL and API key."
}
$local = Get-Content -Raw -LiteralPath $localPath | ConvertFrom-Json
$script:SshHost = [string]$local.host
$script:SshUser = [string]$local.user
$script:SshPort = [string]$local.port
$script:IdentityFile = [string](Get-OptionalProperty $local 'identityFile')
$panel = Get-OptionalProperty $local 'panel'
$script:PanelUrl = ''
$script:PanelKey = ''
if ($null -ne $panel) {
  $script:PanelUrl = ([string](Get-OptionalProperty $panel 'url')).Trim().TrimEnd('/')
  $script:PanelKey = [string](Get-OptionalProperty $panel 'apiKey')
}
if ([string]::IsNullOrWhiteSpace($script:PanelUrl) -or [string]::IsNullOrWhiteSpace($script:PanelKey)) {
  Fail 'deploy.local.json panel.url and panel.apiKey are required. The API key stays in that gitignored file.'
}

if ($Site -notmatch '^[a-z0-9][a-z0-9._-]*$' -or $Site -match '\.\.') {
  Fail "Invalid site name: $Site"
}
$siteDir = Join-Path $script:RepoRoot "websites\$Site"
$deployPath = Join-Path $siteDir 'deploy.json'
if (-not (Test-Path -LiteralPath $deployPath)) {
  Fail "websites/$Site/deploy.json is missing."
}
$deploy = Get-Content -Raw -LiteralPath $deployPath | ConvertFrom-Json
$serverPath = [string](Get-OptionalProperty $deploy 'serverPath')
$port = Get-OptionalProperty $deploy 'port'
$project = [string](Get-OptionalProperty $deploy 'aapanelProject')
$domain = ([string](Get-OptionalProperty $deploy 'domain')).Trim().ToLowerInvariant()
$liveDomain = ([string](Get-OptionalProperty $deploy 'liveDomain')).Trim().ToLowerInvariant()

if ($serverPath -notmatch '^/[A-Za-z0-9._/-]+$' -or $serverPath -match '\.\.' -or $serverPath -eq '/') {
  Fail "deploy.json serverPath must be an absolute Linux path such as /www/wwwroot/$Site"
}
if ($null -eq $port -or "$port" -notmatch '^[0-9]+$' -or [int]$port -lt 1 -or [int]$port -gt 65535) {
  Fail 'deploy.json port must be a number between 1 and 65535.'
}
if ([string]::IsNullOrWhiteSpace($project) -or $project -notmatch '^[A-Za-z0-9._-]+$') {
  Fail 'deploy.json aapanelProject is required to create the Node project. Use letters, digits, dot, dash and underscore.'
}
$hostPattern = '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
if ($domain -notmatch $hostPattern) {
  Fail 'deploy.json domain must be the hostname to bind now, for example reindiaglobal.liteweb.info.'
}
if (-not [string]::IsNullOrWhiteSpace($liveDomain) -and $liveDomain -notmatch $hostPattern) {
  Fail 'deploy.json liveDomain must be a hostname. Leave it out if there is no live name yet.'
}

Write-Host "Site:       $Site"
Write-Host "Project:    $project"
Write-Host "Folder:     $serverPath"
Write-Host "Port:       $port"
Write-Host "Domain:     $domain"
if (-not [string]::IsNullOrWhiteSpace($liveDomain) -and $liveDomain -ne $domain) {
  Write-Host "Live name:  $liveDomain (recorded only, not sent to aaPanel)"
}
if (-not $Yes) {
  if (-not (Confirm-YesNo "Create or update the aaPanel project for $domain")) { exit 0 }
}

Step 'Checking DNS'
try {
  $domainIps = @(Get-Ipv4Addresses $domain)
  $serverIps = @(Get-Ipv4Addresses $script:SshHost)
} catch {
  Fail ("Could not resolve {0}. Create the DNS name before requesting a certificate. {1}" -f $domain, $_.Exception.Message)
}
$shared = @($domainIps | Where-Object { $serverIps -contains $_ })
if ($shared.Count -eq 0) {
  Write-Host ("WARNING: {0} resolves to {1}. {2} resolves to {3}. Continuing because the name may be proxied (Cloudflare). Let's Encrypt still has to reach this server on port 80." -f $domain, ($domainIps -join ', '), $script:SshHost, ($serverIps -join ', ')) -ForegroundColor Yellow
} else {
  Write-Host ("{0} points at this server ({1})." -f $domain, ($shared -join ', '))
}

Step 'Reading Node projects from aaPanel'
$listCall = Invoke-Panel '/project/nodejs/get_project_list/1' @{ p = '1'; limit = '100' }
if ($listCall.Failed) {
  Fail ("Could not list Node projects. {0}" -f $(if ($listCall.Message) { $listCall.Message } else { Hide-Secrets $listCall.Raw.Substring(0, [Math]::Min(400, $listCall.Raw.Length)) }))
}
$projects = @(Get-CollectionItems $listCall.Parsed)
$existing = $projects | Where-Object { (Get-PropertyText $_ @('project_name', 'name')) -eq $project } | Select-Object -First 1

$nodeVersion = ''
if ($null -eq $existing) {
  Step 'Choosing the Node 22 runtime'
  $versionCall = Invoke-Panel '/project/nodejs/get_nodejs_version/1' @{}
  if ($versionCall.Failed) {
    Fail ("Could not list Node versions. {0}" -f $(if ($versionCall.Message) { $versionCall.Message } else { 'Empty response' }))
  }
  $versionText = Hide-Secrets $versionCall.Raw
  $found = @([regex]::Matches($versionText, 'v?22\.\d+\.\d+') | ForEach-Object { $_.Value })
  if ($found.Count -eq 0) {
    Fail 'Node.js 22 is not installed in aaPanel. Install it in the panel, then run this script again.'
  }
  $nodeVersion = $found[-1]
  if ($nodeVersion -notmatch '^v') { $nodeVersion = "v$nodeVersion" }
  Write-Host "Node runtime: $nodeVersion"

  Step "Creating $serverPath"
  # /www/wwwroot is owned by root. The panel API creates the folder; www cannot.
  $made = Invoke-Panel '/v2/files?action=CreateDir' @{ path = $serverPath }
  $exists = Invoke-Remote "if sudo -n -u www test -d '$serverPath'; then echo EXISTS; else echo MISSING; fi"
  if ($exists.Output -notmatch 'EXISTS') {
    $reason = $made.Message
    if (-not $reason) { $reason = 'The panel did not create it and gave no reason.' }
    Fail ("Could not create {0}. {1}" -f $serverPath, $reason)
  }

  Step "Creating project $project"
  $createCall = Invoke-Panel '/project/nodejs/create_project/1' @{
    project_name       = $project
    project_cwd        = $serverPath
    project_script     = 'npm start'
    nodejs_version     = $nodeVersion
    port               = "$port"
    run_user           = 'www'
    is_power_on        = '0'
    max_memory_limit   = '4096'
    project_ps         = $Site
    bind_extranet      = '1'
    domains            = ('["{0}:80"]' -f $domain)
    pkg_manager        = 'npm'
    install_dependency = '0'
  }
  if ($createCall.Failed) {
    $again = Invoke-Panel '/project/nodejs/get_project_list/1' @{ p = '1'; limit = '100' }
    $createdAnyway = @(Get-CollectionItems $again.Parsed) | Where-Object { (Get-PropertyText $_ @('project_name', 'name')) -eq $project } | Select-Object -First 1
    if ($null -eq $createdAnyway) {
      Fail ("aaPanel did not create {0}. {1}" -f $project, $(if ($createCall.Message) { $createCall.Message } else { Hide-Secrets $createCall.Raw.Substring(0, [Math]::Min(500, $createCall.Raw.Length)) }))
    }
    Write-Host ("WARNING: create returned an error, but {0} is now in the project list. {1}" -f $project, $createCall.Message) -ForegroundColor Yellow
  } else {
    Write-Host "Created $project. It is not started; deploy starts it after the code is on the server."
  }
} else {
  Write-Host "Project $project already exists. Leaving it in place."
}

Step "Binding $domain"
$domainCall = Invoke-Panel '/project/nodejs/project_get_domain/1' @{ project_name = $project }
$domainRaw = Hide-Secrets $domainCall.Raw
$domainBound = $domainRaw.ToLowerInvariant().Contains($domain)
if (-not $domainBound) {
  $addCall = Invoke-Panel '/project/nodejs/project_add_domain/1' @{
    project_name = $project
    domain       = "${domain}:80"
    domains      = ('["{0}:80"]' -f $domain)
  }
  if ($addCall.Failed -and $addCall.Message -notmatch 'already|exist') {
    Write-Host ("WARNING: could not add {0} by itself. {1}" -f $domain, $(if ($addCall.Message) { $addCall.Message } else { 'No message' })) -ForegroundColor Yellow
  }
  $bindCall = Invoke-Panel '/project/nodejs/bind_extranet/1' @{
    project_name = $project
    domains      = ('["{0}:80"]' -f $domain)
  }
  if ($bindCall.Failed -and $bindCall.Message -notmatch 'already|exist|mapping') {
    Write-Host ("WARNING: mapping {0} returned: {1}" -f $domain, $(if ($bindCall.Message) { $bindCall.Message } else { 'No message' })) -ForegroundColor Yellow
  }
  $domainCall = Invoke-Panel '/project/nodejs/project_get_domain/1' @{ project_name = $project }
  $domainRaw = Hide-Secrets $domainCall.Raw
  $domainBound = $domainRaw.ToLowerInvariant().Contains($domain)
}
if (-not $domainBound) {
  Fail "aaPanel does not list $domain on project $project, so a certificate was not requested."
}
Write-Host "$domain is bound to $project."

Step "Checking that www can write $serverPath"
$remote = Invoke-Remote "if sudo -n -u www test -d '$serverPath'; then if sudo -n -u www test -w '$serverPath'; then echo WRITABLE; else echo NOT_WRITABLE; fi; else echo MISSING; fi"
$remoteText = $remote.Output.Trim()
$writable = $remoteText -match 'WRITABLE' -and $remoteText -notmatch 'NOT_WRITABLE'
if ($remote.ExitCode -ne 0 -or $remoteText -notmatch 'WRITABLE|MISSING') {
  Write-Host $remote.Output
  Fail "Could not check $serverPath over SSH."
}
if ($remoteText -match 'MISSING') {
  Fail "Site folder $serverPath does not exist. aaPanel did not create it."
}
if (-not $writable) {
  Write-Host "WARNING: www cannot write $serverPath. On the server as root, run: chown -R www:www $serverPath" -ForegroundColor Yellow
} else {
  Write-Host "www can write $serverPath."
}

Step "Requesting a Let's Encrypt certificate for $domain (file verification)"
$projectCall = Invoke-Panel '/project/nodejs/get_project_list/1' @{ p = '1'; limit = '100' }
$projectRow = @(Get-CollectionItems $projectCall.Parsed) | Where-Object { (Get-PropertyText $_ @('project_name', 'name')) -eq $project } | Select-Object -First 1
$siteId = Get-PropertyText $projectRow @('id')
$siteName = $project
if (-not $siteId) {
  Fail "Project $project is not in the Node project list, so a certificate was not requested."
}
# The panel labels this "File Verification". auth_type http is that option; dns is the other radio.
$certFields = @{
  domains       = ('["{0}"]' -f $domain)
  id            = "$siteId"
  auth_to       = "$siteId"
  auth_type     = 'http'
  auto_wildcard = '0'
  siteName      = $siteName
}
$certCall = Invoke-Panel '/acme?action=apply_cert_api' $certFields 180
$certOk = -not $certCall.Failed
if (-not $certOk -and $siteId -ne $serverPath) {
  $certFields.auth_to = $serverPath
  $fileCall = Invoke-Panel '/acme?action=apply_cert_api' $certFields 180
  if (-not $fileCall.Failed) {
    $certCall = $fileCall
    $certOk = $true
  } else {
    $first = $(if ($certCall.Message) { $certCall.Message } else { 'File verification failed' })
    $second = $(if ($fileCall.Message) { $fileCall.Message } else { 'File verification against the site folder failed' })
    Write-Host "WARNING: certificate was not issued. The Node project and domain binding were left in place." -ForegroundColor Yellow
    Write-Host "File verification: $first" -ForegroundColor Yellow
    Write-Host "File verification using the site folder: $second" -ForegroundColor Yellow
  }
} elseif (-not $certOk) {
  $first = $(if ($certCall.Message) { $certCall.Message } else { 'File verification failed' })
  Write-Host "WARNING: certificate was not issued. The Node project and domain binding were left in place." -ForegroundColor Yellow
  Write-Host "File verification: $first" -ForegroundColor Yellow
}
$hash = ''
$store = Invoke-Panel '/v2/ssl_domain?action=list_ssl_info' @{ p = '1'; limit = '100' }
foreach ($item in @(Get-CollectionItems $store.Parsed)) {
  $names = @()
  if ($null -ne $item -and $item.PSObject.Properties.Name -contains 'verify_domains') {
    $names = @($item.verify_domains)
  }
  if ($names -contains $domain -and $item.hash) {
    $hash = [string]$item.hash
    break
  }
}
if (-not $hash -and $certOk) {
  $parsed = $certCall.Parsed
  $privateKey = Get-PropertyText $parsed @('private_key')
  $certificate = Get-PropertyText $parsed @('cert')
  $rootCert = Get-PropertyText $parsed @('root')
  if ($privateKey -and $certificate) {
    $uploaded = Invoke-Panel '/v2/ssl_domain?action=upload_cert' @{
      key  = $privateKey
      cert = ($certificate + $rootCert)
    }
    $uploadMessage = $null
    if ($uploaded.Parsed -and $uploaded.Parsed.PSObject.Properties.Name -contains 'message') {
      $uploadMessage = $uploaded.Parsed.message
    }
    if ($uploadMessage -and $uploadMessage -isnot [string] -and $uploadMessage.PSObject.Properties.Name -contains 'hash') {
      $hash = [string]$uploadMessage.hash
    }
    if (-not $hash) {
      Write-Host ("WARNING: the certificate was issued but was not saved. {0}" -f $uploaded.Message) -ForegroundColor Yellow
      $certOk = $false
    }
  }
}
if ($hash) {
  $deployed = Invoke-Panel '/v2/ssl_domain?action=cert_deploy_sites' @{
    hash    = $hash
    domains = ('["{0}"]' -f $domain)
  }
  if ($deployed.Failed) {
    Write-Host ("WARNING: the certificate was not attached to {0}. {1}" -f $domain, $deployed.Message) -ForegroundColor Yellow
    $certOk = $false
  } else {
    $check = Invoke-Panel '/project/nodejs/get_project_list/1' @{ p = '1'; limit = '100' }
    $row = @(Get-CollectionItems $check.Parsed) | Where-Object { (Get-PropertyText $_ @('project_name', 'name')) -eq $project } | Select-Object -First 1
    $subject = ''
    $expires = ''
    if ($null -ne $row -and $row.PSObject.Properties.Name -contains 'ssl' -and $row.ssl -isnot [string] -and $row.ssl -isnot [ValueType]) {
      $subject = Get-PropertyText $row.ssl @('subject')
      $expires = Get-PropertyText $row.ssl @('notAfter')
    }
    if ($subject -ne $domain) {
      Write-Host "WARNING: the certificate was saved but the project does not show it for $domain." -ForegroundColor Yellow
      $certOk = $false
    } else {
      Write-Host "Certificate for $domain is installed (expires $expires)."
      $certOk = $true
    }
  }
} elseif (-not $certOk) {
  Write-Host "WARNING: no certificate for $domain is in the panel store." -ForegroundColor Yellow
}

if (-not [string]::IsNullOrWhiteSpace($liveDomain) -and $liveDomain -ne $domain) {
  Write-Host "Live domain $liveDomain is recorded in deploy.json and was not added."
}
Write-Host "Next: powershell -ExecutionPolicy Bypass -File scripts\deploy\deploy.ps1 -Site $Site" -ForegroundColor Green
if (-not $writable -or -not $certOk) { exit 1 }
exit 0
