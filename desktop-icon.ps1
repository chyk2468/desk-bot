# Puts the Desk Bot app on the Desktop. Run again if the icon was deleted:  powershell -ExecutionPolicy Bypass -File desktop-icon.ps1
# Take it away:  powershell -ExecutionPolicy Bypass -File desktop-icon.ps1 -Remove
param([switch]$Remove, [string]$Desktop = [Environment]::GetFolderPath('Desktop'))
$lnk = Join-Path $Desktop 'Desk Bot.lnk'; $url = Join-Path $Desktop 'Desk Bot.url'; $icon = Join-Path $PSScriptRoot 'visit\icon.ico'
$shell = New-Object -ComObject WScript.Shell
if ($Remove) {
  # Only an icon made by this folder.
  if ((Test-Path -LiteralPath $lnk) -and $shell.CreateShortcut($lnk).IconLocation -like "$([WildcardPattern]::Escape($icon)),*") { Remove-Item -LiteralPath $lnk }
  if ((Test-Path -LiteralPath $url) -and (Get-Content -LiteralPath $url) -contains "IconFile=$icon") { Remove-Item -LiteralPath $url }
  return
}
# The bot writes its port on its first start. An older copy has a PIN and no port file: that one is on 4747.
$file = "$PSScriptRoot\data\port"
for ($i = 0; $i -lt 40 -and -not (Test-Path -LiteralPath $file) -and -not (Test-Path -LiteralPath "$PSScriptRoot\data\pin.json"); $i++) { Start-Sleep -Milliseconds 250 }
$port = 4747; if ("$(Get-Content -LiteralPath $file -TotalCount 1 -ErrorAction SilentlyContinue)".Trim() -match '^\d{4,5}$') { $port = [int]$Matches[0] }
$page = "http://127.0.0.1:$port/app.html"
$browser = foreach ($name in 'msedge.exe', 'chrome.exe') { foreach ($root in 'HKCU:', 'HKLM:') {
  $exe = (Get-ItemProperty "$root\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$name" -ErrorAction SilentlyContinue).'(default)'
  if ($exe -and (Test-Path -LiteralPath $exe.Trim('"'))) { $exe.Trim('"') }
} }
$browser = @($browser)[0]
if ($browser) {
  $s = $shell.CreateShortcut($lnk)
  $s.TargetPath = $browser; $s.Arguments = "--app=$page"; $s.IconLocation = "$icon,0"; $s.Description = 'To-dos, reminders and settings of the robot'; $s.Save()
  if (Test-Path -LiteralPath $url) { Remove-Item -LiteralPath $url }
} else {
  # No Edge or Chrome: a web shortcut opens in whatever browser there is.
  "[InternetShortcut]`r`nURL=$page`r`nIconFile=$icon`r`nIconIndex=0" | Set-Content -LiteralPath $url -Encoding Unicode
  if (Test-Path -LiteralPath $lnk) { Remove-Item -LiteralPath $lnk }
}
'Desk Bot is on your Desktop.'
