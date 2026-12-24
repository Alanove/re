# Registers a Windows Scheduled Task that keeps the site health watcher running
# while this laptop is awake. Checks run every 5 minutes (sites.json intervalMs).
# Alerts stop when the laptop sleeps, shuts down, or loses the network.
#
#   powershell -ExecutionPolicy Bypass -File scripts\health\install-task.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\health\install-task.ps1 -Remove

param(
  [switch]$Remove
)

$ErrorActionPreference = 'Stop'
$taskName = 'LiteWeb Site Health'
$healthDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (Resolve-Path (Join-Path $healthDir '..\..')).Path
$node = (Get-Command node -ErrorAction Stop).Source
$watchScript = Join-Path $healthDir 'health.mjs'

if ($Remove) {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host "Removed scheduled task '$taskName'."
  exit 0
}

$action = New-ScheduledTaskAction -Execute $node -Argument "`"$watchScript`" watch" -WorkingDirectory $repoRoot
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Start-ScheduledTask -TaskName $taskName
Write-Host "Installed and started '$taskName'."
Write-Host "The watcher checks every 5 minutes while this laptop is awake."
Write-Host "Open the status page with: node scripts/health/health.mjs ui"
