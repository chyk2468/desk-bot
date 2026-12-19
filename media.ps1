# Says what is playing, from the same place as the Windows volume popup. Prints a line only when something changes.
# Reads only: it never plays, pauses or seeks.
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$toManager = $asTask.MakeGenericMethod([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$toProps = $asTask.MakeGenericMethod([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
$toStream = $asTask.MakeGenericMethod([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
$asStream = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsStreamForRead' -and $_.GetParameters().Count -eq 1 } | Select-Object -First 1
function Wait-For($how, $op) { $t = $how.Invoke($null, @($op)); if (-not $t.Wait(4000)) { throw 'too slow' }; $t.Result }
function Send-Line($text) { try { [Console]::WriteLine($text) } catch { exit } }
function Read-Picture($ref) {
  if (-not $ref) { return $null }
  $in = $asStream.Invoke($null, @((Wait-For $toStream $ref.OpenReadAsync())))
  try {
    if ($in.Length -gt 3000000) { return $null }
    $out = New-Object System.IO.MemoryStream; $in.CopyTo($out); if ($out.Length) { [Convert]::ToBase64String($out.ToArray()) }
  } finally { $in.Dispose() }
}
try { $m = Wait-For $toManager ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) } catch { exit 3 }
$said = $null; $song = $null; $looks = 0; $tries = 0; $sent = $false; $old = $null; $beat = 0; $bad = 0
while ($true) {
  try {
    $s = $m.GetCurrentSession()
    if (-not $s -or "$($s.GetPlaybackInfo().PlaybackStatus)" -ne 'Playing') {
      foreach ($x in $m.GetSessions()) { if ("$($x.GetPlaybackInfo().PlaybackStatus)" -eq 'Playing') { $s = $x; break } }
    }
    $p = if ($s) { Wait-For $toProps $s.TryGetMediaPropertiesAsync() }
    if (-not $p -or -not $p.Title) { $now = 'none'; $line = '{"track":null}'; $song = $null }
    else {
      $i = $s.GetPlaybackInfo(); $t = $s.GetTimelineProperties(); $playing = "$($i.PlaybackStatus)" -eq 'Playing'
      $pos = ($t.Position - $t.StartTime).TotalMilliseconds; $dur = ($t.EndTime - $t.StartTime).TotalMilliseconds
      # Apps give the position only now and then, with the time it was true.
      if ($playing -and $t.LastUpdatedTime.Year -gt 2000) { $rate = $i.PlaybackRate; if (-not $rate) { $rate = 1 }; $pos += ([DateTimeOffset]::Now - $t.LastUpdatedTime).TotalMilliseconds * $rate }
      $name = "$($s.SourceAppUserModelId)|$($p.Title)|$($p.Artist)|$($p.AlbumTitle)"
      $now = "$name|$playing|$dur|$($t.LastUpdatedTime.Ticks)|$($t.Position.Ticks)"
      $line = ConvertTo-Json -Compress @{ track = @{ app = "$($s.SourceAppUserModelId)"; title = "$($p.Title)"; artist = "$($p.Artist)"; album = "$($p.AlbumTitle)"; playing = $playing; pos = [math]::Round($pos); dur = [math]::Round($dur) } }
      if ($name -ne $song) { $song = $name; $looks = 0; $tries = 0; $sent = $false }
    }
    if ($now -ne $said) { $said = $now; Send-Line $line }
    # A new song can show the last song's picture for a moment, so an unchanged picture is only believed at the fourth look.
    # A picture that cannot be read must not stop the song itself from showing.
    if ($song -and -not $sent -and $looks -lt 8 -and $tries -lt 12) {
      $tries++; $pic = $null; try { $pic = Read-Picture $p.Thumbnail; $looks++ } catch {}
      if ($pic -and ($pic -ne $old -or $looks -ge 4)) { $old = $pic; $sent = $true; Send-Line ('{"picture":"' + $pic + '"}') }
    }
    $bad = 0
  } catch { if (++$bad -ge 10) { exit 4 } }
  if (++$beat % 20 -eq 0) { Send-Line '{"beat":1}' }
  Start-Sleep -Milliseconds 1000
}
