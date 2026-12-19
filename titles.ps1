# Backup reader: window titles of music players and WhatsApp. Every other title is dropped here and never leaves this script.
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Win {
  delegate bool Each(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  public static List<KeyValuePair<int, string>> All() {
    var all = new List<KeyValuePair<int, string>>();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (IsWindowVisible(h)) {
        var s = new StringBuilder(400); GetWindowText(h, s, 400); uint p; GetWindowThreadProcessId(h, out p);
        if (s.Length > 0) all.Add(new KeyValuePair<int, string>((int)p, s.ToString()));
      }
      return true;
    }, IntPtr.Zero);
    return all;
  }
}
"@
$said = $null; $beat = 0
while ($true) {
  $spotify = @(Get-Process -Name Spotify -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
  $found = @(foreach ($w in [Win]::All()) {
    if ($spotify -contains $w.Key) { @{ app = 'Spotify'; title = $w.Value } }
    elseif ($w.Value -match ' - YouTube| - VLC media player$|^(\(\d+\+?\) )?WhatsApp\b') { @{ app = ''; title = $w.Value } }
  })
  $line = ConvertTo-Json -Compress -Depth 4 @{ windows = $found }
  if (++$beat % 10 -eq 0 -or $line -ne $said) { $said = $line; try { [Console]::WriteLine($line) } catch { exit } }
  Start-Sleep -Seconds 2
}
