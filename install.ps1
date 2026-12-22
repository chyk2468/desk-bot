# Installs Desk Bot on Windows 10 or 11 for you only; no administrator needed. Run it again to update: your data stays.
#   irm https://raw.githubusercontent.com/chyk2468/desk-bot/main/install.ps1 | iex
# To reach the phone only through this laptop's own hotspot instead of the Wi-Fi, set this first:  $env:DESK_BOT_NETWORK = 'hotspot'
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
function Find-Node { $n = Get-Command node -ErrorAction SilentlyContinue; if ($n -and [int]((& $n.Source -p 'process.versions.node.split(String.fromCharCode(46))[0]')) -ge 22) { $n.Source } }
if (-not (Find-Node)) {
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw 'Desk Bot needs Node.js 22 or newer, and this Windows has no winget to install it. Get Node.js from https://nodejs.org and run this again, or use Desk-Bot-Setup.exe from https://github.com/chyk2468/desk-bot/releases, which needs neither.' }
  'Installing Node.js...'
  winget install --id OpenJS.NodeJS.LTS --exact --silent --accept-source-agreements --accept-package-agreements | Out-Null
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not (Find-Node)) { throw 'Desk Bot needs Node.js 22 or newer. Get it from https://nodejs.org, then run this again.' }
}
$task = Get-ScheduledTask 'Desk Bot' -ErrorAction SilentlyContinue
# Started from a downloaded copy: use that folder. Started from the internet: download to your user folder.
if ($PSScriptRoot -and (Test-Path "$PSScriptRoot\server.js")) { $dir = $PSScriptRoot }
else {
  $dir = "$HOME\desk-bot"
  # Two copies would mean two sets of to-dos and settings.
  $there = if ($task) { "$($task.Actions[0].WorkingDirectory)".TrimEnd('\') }
  if ($there -and $there -ne $dir -and (Test-Path "$there\server.js")) { throw "Desk Bot is already installed in $there. If you used Desk-Bot-Setup.exe, download the new one to update. Otherwise run install.ps1 in that folder." }
  $tmp = Join-Path $env:TEMP "desk-bot-$PID"
  # The newest release, or the main branch while there is none.
  $ref = 'heads/main'
  try { $tag = (Invoke-RestMethod https://api.github.com/repos/chyk2468/desk-bot/releases/latest -UseBasicParsing).tag_name; if ($tag -match '^v[\w.-]+$') { $ref = "tags/$tag" } } catch {}
  "Downloading Desk Bot ($($ref -replace '^\w+/'))..."
  Invoke-WebRequest "https://github.com/chyk2468/desk-bot/archive/refs/$ref.zip" -OutFile "$tmp.zip" -UseBasicParsing
  Expand-Archive "$tmp.zip" $tmp -Force
  New-Item -ItemType Directory -Force $dir | Out-Null
  Copy-Item "$((Get-ChildItem $tmp -Directory)[0].FullName)\*" $dir -Recurse -Force
  Remove-Item "$tmp.zip", $tmp -Recurse -Force
}
New-Item -ItemType Directory -Force "$dir\data" | Out-Null
# An older copy keeps the way it already reaches the phone.
if (-not (Test-Path "$dir\data\config.json") -and -not (Test-Path "$dir\data\pin.json")) {
  $network = if ($env:DESK_BOT_NETWORK -eq 'hotspot') { 'hotspot' } else { 'wifi' }
  [IO.File]::WriteAllText("$dir\data\config.json", "{`"network`":`"$network`"}")
}
if ($task) { Stop-ScheduledTask 'Desk Bot' }
powershell -NoProfile -ExecutionPolicy Bypass -File "$dir\autostart.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -File "$dir\desktop-icon.ps1"
Start-Sleep -Seconds 2
Get-Item "$([Environment]::GetFolderPath('Desktop'))\Desk Bot.*" | Where-Object Extension -in '.lnk', '.url' | Select-Object -First 1 | ForEach-Object { Start-Process $_.FullName }
"Done. The Desk Bot window shows how to connect your phone. If Windows asks about the network, choose Allow, for the kind of network you use (private or public)."
