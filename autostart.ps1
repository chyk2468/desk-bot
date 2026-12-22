# Starts the desk bot when you sign in to Windows, and starts it again if it crashes.
#   Turn on:   powershell -ExecutionPolicy Bypass -File autostart.ps1
#   Turn off:  powershell -ExecutionPolicy Bypass -File autostart.ps1 -Remove
# The installer also uses  -Stop  (off until the next line, for an update) and  -Resume  (on again after a cancelled update).
param([switch]$Remove, [switch]$Stop, [switch]$Resume, [string]$Dir = $PSScriptRoot, [string]$Name = 'Desk Bot')
$ErrorActionPreference = 'Stop'
$Dir = $Dir.TrimEnd('\'); $own = "$Dir\runtime\node.exe"
$link = Join-Path ([Environment]::GetFolderPath('Startup')) "$Name.lnk"
function Same($folder) { "$folder".TrimEnd('\') -eq $Dir }
function Get-Mine { Get-ScheduledTask -TaskName $Name -TaskPath '\' -ErrorAction SilentlyContinue | Where-Object { Same $_.Actions[0].WorkingDirectory } }
function Test-Link { (Test-Path -LiteralPath $link) -and (Same (New-Object -ComObject WScript.Shell).CreateShortcut($link).WorkingDirectory) }
# Only programs started from this folder's own runtime, and the PowerShell helpers they started.
function Stop-Own {
  for ($i = 0; $i -lt 20; $i++) {
    $all = @(Get-CimInstance Win32_Process -Filter "Name='node.exe' OR Name='powershell.exe'")
    $nodes = @($all | Where-Object { $_.ExecutablePath -eq $own }); if (-not $nodes) { return }
    $helpers = @($all | Where-Object { $_.Name -eq 'powershell.exe' -and $_.ParentProcessId -in $nodes.ProcessId })
    $nodes + $helpers | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 300
  }
  throw 'Desk Bot could not be stopped.'
}
$mine = Get-Mine
if ($Stop -or $Remove) {
  if ($mine) { $mine | Disable-ScheduledTask | Out-Null; $mine | Stop-ScheduledTask }
  Stop-Own
  if ($Remove) {
    if ($mine) { $mine | Unregister-ScheduledTask -Confirm:$false }
    if (Test-Link) { Remove-Item -LiteralPath $link }
    'Auto-start removed.'
  }
  return
}
$node = if (Test-Path -LiteralPath $own) { $own } else { (Get-Command node).Source }
$run = @{ FilePath = "$env:SystemRoot\System32\conhost.exe"; ArgumentList = "--headless `"$node`" server.js"; WorkingDirectory = $Dir }
if ($Resume) {
  if ($mine) { $mine | Enable-ScheduledTask | Out-Null; $mine | Start-ScheduledTask } elseif (Test-Link) { Start-Process @run }
  return
}
$me = "$env:USERDOMAIN\$env:USERNAME"
try {
  $action = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument $run.ArgumentList -WorkingDirectory $Dir
  # The second trigger is the safety net: every minute, start the bot if it isn't already running.
  $triggers = (New-ScheduledTaskTrigger -AtLogOn -User $me), (New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 1))
  # Priority 4: the default (7) makes Windows hold it back while everything else is starting.
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -Priority 4
  $who = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $Name -Action $action -Trigger $triggers -Settings $settings -Principal $who -Force -ErrorAction Stop | Out-Null
} catch {
  # Some work and school laptops refuse new tasks. A shortcut in the Startup folder needs no permission, but does not restart after a crash.
  "Windows refused the scheduled task ($($_.Exception.Message.Trim())). Using the Startup folder instead."
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
  $s.TargetPath = $run.FilePath; $s.Arguments = $run.ArgumentList; $s.WorkingDirectory = $Dir; $s.WindowStyle = 7; $s.Save()
  Start-Process @run
  return
}
if (Test-Link) { Remove-Item -LiteralPath $link }
Start-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue
# Without a desktop session Windows accepts the task but does not run it, so start the bot directly this once.
for ($i = 0; $i -lt 10 -and (Get-ScheduledTask -TaskName $Name).State -ne 'Running'; $i++) { Start-Sleep -Milliseconds 300 }
if ((Get-ScheduledTask -TaskName $Name).State -ne 'Running') { Start-Process @run }
'Auto-start is on.'
