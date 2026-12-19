# Starts the desk bot when you sign in to Windows, and starts it again if it crashes.
#   Turn on:   powershell -ExecutionPolicy Bypass -File autostart.ps1
#   Turn off:  powershell -ExecutionPolicy Bypass -File autostart.ps1 -Remove
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$name = 'Desk Bot'
if ($Remove) {
  Stop-ScheduledTask -TaskName $name; Unregister-ScheduledTask -TaskName $name -Confirm:$false
  "Auto-start removed."; return
}
$node = (Get-Command node).Source
$me = "$env:USERDOMAIN\$env:USERNAME"
$action = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless `"$node`" server.js" -WorkingDirectory $PSScriptRoot
# The second trigger is the safety net: every minute, start the bot if it isn't already running.
$triggers = (New-ScheduledTaskTrigger -AtLogOn -User $me), (New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 1))
# Priority 4: the default (7) makes Windows hold it back while everything else is starting.
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -Priority 4
$who = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -Action $action -Trigger $triggers -Settings $settings -Principal $who -Force | Out-Null
Start-ScheduledTask -TaskName $name
"Auto-start is on."
