# Puts the Desk Bot app on the Desktop. Run again if the icon was deleted:  powershell -ExecutionPolicy Bypass -File desktop-icon.ps1
$edge = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe').'(default)'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Desk Bot.lnk'))
$s.TargetPath = $edge; $s.Arguments = '--app=http://127.0.0.1:4747/app.html'; $s.IconLocation = (Join-Path $PSScriptRoot 'visit\icon.ico'); $s.Description = 'To-dos, reminders and settings of the robot'; $s.Save()
'Desk Bot is on your Desktop.'
