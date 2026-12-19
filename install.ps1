# Installs Desk Bot on Windows 10 or 11 for you only; no administrator needed. Run it again to update: your data stays.
#   irm https://raw.githubusercontent.com/chyk2468/desk-bot/main/install.ps1 | iex
# To reach the phone only through this laptop's own hotspot instead of the Wi-Fi, set this first:  $env:DESK_BOT_NETWORK = 'hotspot'
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
function Find-Node { $n = Get-Command node -ErrorAction SilentlyContinue; if ($n -and [int]((& $n.Source -p 'process.versions.node.split(String.fromCharCode(46))[0]')) -ge 22) { $n.Source } }
if (-not (Find-Node)) {
  'Installing Node.js...'
  winget install --id OpenJS.NodeJS.LTS --exact --silent --accept-source-agreements --accept-package-agreements | Out-Null
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not (Find-Node)) { throw 'Desk Bot needs Node.js 22 or newer. Get it from https://nodejs.org, then run this again.' }
}
# Started from a downloaded copy: use that folder. Started from the internet: download to your user folder.
if ($PSScriptRoot -and (Test-Path "$PSScriptRoot\server.js")) { $dir = $PSScriptRoot }
else {
  $dir = "$HOME\desk-bot"; $tmp = Join-Path $env:TEMP "desk-bot-$PID"
  'Downloading Desk Bot...'
  Invoke-WebRequest https://github.com/chyk2468/desk-bot/archive/refs/heads/main.zip -OutFile "$tmp.zip" -UseBasicParsing
  Expand-Archive "$tmp.zip" $tmp -Force
  New-Item -ItemType Directory -Force $dir | Out-Null
  Copy-Item "$tmp\desk-bot-main\*" $dir -Recurse -Force
  Remove-Item "$tmp.zip", $tmp -Recurse -Force
}
New-Item -ItemType Directory -Force "$dir\data" | Out-Null
# An older copy keeps the way it already reaches the phone.
if (-not (Test-Path "$dir\data\config.json") -and -not (Test-Path "$dir\data\pin.json")) {
  $network = if ($env:DESK_BOT_NETWORK -eq 'hotspot') { 'hotspot' } else { 'wifi' }
  [IO.File]::WriteAllText("$dir\data\config.json", "{`"network`":`"$network`"}")
}
if (Get-ScheduledTask 'Desk Bot' -ErrorAction SilentlyContinue) { Stop-ScheduledTask 'Desk Bot' }
powershell -NoProfile -ExecutionPolicy Bypass -File "$dir\autostart.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -File "$dir\desktop-icon.ps1"
Start-Sleep -Seconds 4
Start-Process ([Environment]::GetFolderPath('Desktop') + '\Desk Bot.lnk')
"Done. The Desk Bot window shows how to connect your phone. If Windows asks about the network, choose Allow for private networks."
