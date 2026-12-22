# Builds Desk-Bot-Setup.exe and its .sha256. Needs Inno Setup 6.7 (https://jrsoftware.org).
#   powershell -ExecutionPolicy Bypass -File installer\build.ps1
param([string]$Work = (Join-Path $env:TEMP 'desk-bot-build'), [string]$Out = $Work, [string]$Iscc = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
  [switch]$IncludeNew) # also takes files git does not track yet, to try a build before a commit
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
# To move to a newer Node.js 24: change both lines. The hash is in https://nodejs.org/dist/v<version>/SHASUMS256.txt
$node = '24.24.0'
$hash = '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
$root = Split-Path $PSScriptRoot; $version = (Get-Content "$root\package.json" -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw "package.json has version '$version'. It must look like 1.2.3." }
New-Item -ItemType Directory -Force $Out, $Work | Out-Null; $Out = (Resolve-Path $Out).Path; $Work = (Resolve-Path $Work).Path
$zip = "$Work\node-v$node-win-x64.zip"
if (-not (Test-Path $zip)) { Invoke-WebRequest "https://nodejs.org/dist/v$node/node-v$node-win-x64.zip" -OutFile $zip -UseBasicParsing }
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $hash) { Remove-Item $zip; throw 'The Node.js download does not match its pinned hash.' }
$stage = "$Work\stage"; if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory "$stage\runtime" | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem
$z = [IO.Compression.ZipFile]::OpenRead($zip)
try { foreach ($f in 'node.exe', 'LICENSE') { [IO.Compression.ZipFileExtensions]::ExtractToFile($z.GetEntry("node-v$node-win-x64/$f"), "$stage\runtime\$f") } } finally { $z.Dispose() }
# Only what the bot needs to run. Everything else, and always data/, stays out.
$ask = @('-C', $root, '-c', 'core.quotepath=off', 'ls-files', '--cached') + $(if ($IncludeNew) { '--others', '--exclude-standard' })
$files = @(& git $ask | Where-Object { $_ -match '^(public|feeds|visit|hook)/|^[^/]+\.(js|ps1)$|^(package\.json|LICENSE|THIRD-PARTY-NOTICES\.md)$' -and $_ -notmatch '\.test\.js$|^(test|dev)\.js$|^install\.ps1$|^visit/make\.js$|^feeds/samples\.json$' })
if ($LASTEXITCODE -or $files -notcontains 'server.js') { throw 'Could not list the files with git.' }
foreach ($f in $files) { $to = Join-Path $stage $f; New-Item -ItemType Directory -Force (Split-Path $to) | Out-Null; Copy-Item -LiteralPath (Join-Path $root $f) $to }
& $Iscc /Q "/DStage=$stage" "/DVersion=$version" "/O$Out" "$PSScriptRoot\desk-bot.iss"
if ($LASTEXITCODE) { throw 'Inno Setup failed.' }
$exe = "$Out\Desk-Bot-Setup.exe"
[IO.File]::WriteAllText("$exe.sha256", "$((Get-FileHash $exe -Algorithm SHA256).Hash.ToLower())  Desk-Bot-Setup.exe`n")
"Desk Bot $version, $($files.Count) files, $([math]::Round((Get-Item $exe).Length / 1MB, 1)) MB: $exe"
