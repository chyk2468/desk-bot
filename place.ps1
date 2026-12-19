# Says once where this laptop is, from Windows location. Rounded to 0.1 degrees (about 10 km) here, so the exact spot never leaves this script.
Add-Type -AssemblyName System.Device
$w = New-Object System.Device.Location.GeoCoordinateWatcher 'Default'
[void]$w.TryStart($true, [TimeSpan]::FromSeconds(4))
for ($i = 0; $i -lt 40 -and $w.Position.Location.IsUnknown; $i++) { Start-Sleep -Milliseconds 250 }
$l = $w.Position.Location; $w.Stop()
# A fix wider than 25 km is no better than the guess from the internet connection. No line means "not known".
if (-not $l.IsUnknown -and $l.HorizontalAccuracy -le 25000) { @{ lat = [math]::Round($l.Latitude, 1); lon = [math]::Round($l.Longitude, 1) } | ConvertTo-Json -Compress }
