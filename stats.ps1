# Prints one JSON line every 3 seconds: foreground app, idle time, battery.
# Sends the app name only, never the window title (titles can hold private text).
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class Desk {
  [StructLayout(LayoutKind.Sequential)] struct LII { public uint cbSize; public uint dwTime; }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LII i);
  public static uint Pid() { uint p; GetWindowThreadProcessId(GetForegroundWindow(), out p); return p; }
  public static uint Idle() { var i = new LII(); i.cbSize = 8; GetLastInputInfo(ref i); return unchecked((uint)Environment.TickCount - i.dwTime) / 1000; }
}
"@
while ($true) {
  $app = ''
  try {
    $p = Get-Process -Id ([Desk]::Pid()) -ErrorAction Stop
    $app = $p.Description
    if (-not $app) { $app = $p.ProcessName }
  } catch {}
  $b = [System.Windows.Forms.SystemInformation]::PowerStatus
  $pct = $null
  if ($b.BatteryLifePercent -le 1 -and -not ($b.BatteryChargeStatus -band [System.Windows.Forms.BatteryChargeStatus]::NoSystemBattery)) { $pct = [math]::Round($b.BatteryLifePercent * 100) }
  # If the bot is gone, stop too.
  try { [Console]::WriteLine((@{ app = $app; idle = [Desk]::Idle(); battery = $pct; plugged = ("$($b.PowerLineStatus)" -eq 'Online') } | ConvertTo-Json -Compress)) } catch { exit }
  Start-Sleep -Seconds 3
}
