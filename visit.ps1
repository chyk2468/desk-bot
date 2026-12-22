# The robot walks in from the edge of the laptop screen, says one thing, and walks out again.
# Clicks go straight through it and it never takes the keyboard. It stays away from full-screen apps, presentations and a locked screen.
param([string]$Shot = '')
$in = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), [System.Text.Encoding]::UTF8); $o = $in.ReadLine() | ConvertFrom-Json
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class Win {
  [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int s);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int i, int v);
  public static int State() { int s; return SHQueryUserNotificationState(out s) == 0 ? s : 0; }
  // Click-through, never active, not in Alt+Tab.
  public static void Ghost(IntPtr h) { SetWindowLong(h, -20, GetWindowLong(h, -20) | 0x20 | 0x80 | 0x08000000); }
}
"@
$state = [Win]::State(); if ($state -ne 5 -and -not $Shot) { [Console]::WriteLine("no $state"); exit }
$W = 270; $H = 324; $dir = Join-Path $PSScriptRoot "visit\$($o.body)"; $kind = $o.kind
function Read-Clip($name, $n) {
  $b = New-Object System.Windows.Media.Imaging.BitmapImage; $b.BeginInit(); $b.CacheOption = 'OnLoad'; $b.UriSource = New-Object Uri (Join-Path $dir "$name.png"); $b.EndInit(); $b.Freeze()
  0..($n - 1) | ForEach-Object { $c = New-Object System.Windows.Media.Imaging.CroppedBitmap $b, (New-Object System.Windows.Int32Rect (($_ % 8) * $W), ([math]::Floor($_ / 8) * $H), $W, $H); $c.Freeze(); $c }
}
$walk = @(Read-Clip 'walk' 16); $talk = @(Read-Clip $kind $(if ($kind -in 'mail', 'wave') { 72 } else { 48 })); $last = $talk.Count - 1; $go = @(Read-Clip "$kind-go" 8)
[xml]$x = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" WindowStyle="None" AllowsTransparency="True" Background="Transparent" Topmost="True" ShowInTaskbar="False" ShowActivated="False" ResizeMode="NoResize" Width="620" Height="300" Title="Desk Bot">
  <Canvas>
    <Ellipse x:Name="shade" Width="150" Height="18" Canvas.Top="275"><Ellipse.Fill><RadialGradientBrush><GradientStop Color="#70000000" Offset="0"/><GradientStop Color="#00000000" Offset="1"/></RadialGradientBrush></Ellipse.Fill></Ellipse>
    <Image x:Name="robot" Width="240" Height="288" Canvas.Top="46" RenderTransformOrigin="0.5,0.5" RenderOptions.BitmapScalingMode="HighQuality"><Image.RenderTransform><ScaleTransform/></Image.RenderTransform></Image>
    <Border x:Name="bubble" Opacity="0" Width="350" Background="#F21C1C1E" CornerRadius="22" Padding="20,14" BorderBrush="#30FFFFFF" BorderThickness="1" Canvas.Top="84" RenderTransformOrigin="0.5,0.5"><Border.RenderTransform><ScaleTransform/></Border.RenderTransform>
      <TextBlock x:Name="words" Foreground="White" FontFamily="Segoe UI Variable Display, Segoe UI" FontWeight="SemiBold" FontSize="18" TextWrapping="Wrap" MaxHeight="76" TextTrimming="CharacterEllipsis"/></Border>
  </Canvas>
</Window>
'@
$win = [Windows.Markup.XamlReader]::Load((New-Object System.Xml.XmlNodeReader $x))
$robot = $win.FindName('robot'); $shade = $win.FindName('shade'); $bubble = $win.FindName('bubble'); $words = $win.FindName('words'); $words.Text = "$($o.text)"
$area = [System.Windows.SystemParameters]::WorkArea; $right = $o.side -ne 'left'; $dirX = if ($right) { 1 } else { -1 }
# The pictures face left, for coming in from the right edge. From the left edge everything is mirrored, except the words.
$at = if ($right) { 372 } else { 8 }; [System.Windows.Controls.Canvas]::SetLeft($robot, $at); [System.Windows.Controls.Canvas]::SetLeft($shade, $at + 45); [System.Windows.Controls.Canvas]::SetLeft($bubble, $(if ($right) { 14 } else { 256 }))
$home0 = if ($right) { $area.Right - 620 } else { $area.Left }; $far = 270 * $dirX
$win.Top = $area.Bottom - 300; $win.Left = $home0 + $far; $robot.Source = $walk[0]; $robot.Opacity = 0; $shade.Opacity = 0
$win.Add_SourceInitialized({ [Win]::Ghost((New-Object System.Windows.Interop.WindowInteropHelper $win).Handle) })
# The end of the eye break: one soft white flash over the whole screen, noticed with closed eyes and with the sound off. Clicks go through it.
$flash = $null; if ($kind -eq 'eyes') {
  $flash = New-Object System.Windows.Window; $flash.WindowStyle = 'None'; $flash.AllowsTransparency = $true; $flash.Background = 'White'; $flash.Opacity = 0; $flash.Topmost = $true; $flash.ShowInTaskbar = $false; $flash.ShowActivated = $false; $flash.ResizeMode = 'NoResize'
  $flash.Left = 0; $flash.Top = 0; $flash.Width = [System.Windows.SystemParameters]::PrimaryScreenWidth; $flash.Height = [System.Windows.SystemParameters]::PrimaryScreenHeight
  $flash.Add_SourceInitialized({ [Win]::Ghost((New-Object System.Windows.Interop.WindowInteropHelper $flash).Handle) }); $win.Add_Closed({ $flash.Close() })
}
$WAIT = 1.5; $IN = 1.9; $STAY = if ($kind -eq 'eyes') { 26 } elseif ($kind -eq 'stretch') { 9 } else { 6.4 }; $OUT = 1.9
[Console]::WriteLine("go " + [int](($WAIT + $IN + $STAY + .5 + $OUT) * 1000))
$clock = [System.Diagnostics.Stopwatch]::StartNew(); $script:shown = $null; $script:shots = 0
function Set-Frame($f, $flip) { if ($script:shown -ne $f) { $robot.Source = $f; $script:shown = $f }; $robot.RenderTransform.ScaleX = $flip }
$timer = New-Object System.Windows.Threading.DispatcherTimer ([System.Windows.Threading.DispatcherPriority]::Render); $timer.Interval = [TimeSpan]::FromMilliseconds(16)
$timer.Add_Tick({
  try {
    $t = $clock.Elapsed.TotalSeconds - $WAIT; if ($t -lt 0) { return }; $robot.Opacity = 1; $shade.Opacity = 1
    $step = { param($s) $walk[[int][math]::Floor($s / .748 * 16) % 16] }; $b = 0
    if ($t -lt $IN) { $win.Left = $home0 + $far * (1 - $t / $IN); Set-Frame (& $step $t) $dirX }
    elseif ($t -lt $IN + $STAY) {
      # To the end once, then to and fro over the last second and a half.
      $win.Left = $home0; $s = $t - $IN; $i = [int][math]::Floor($s * 15); if ($i -gt $last) { $k = ($i - $last) % 44; $i = if ($k -le 22) { $last - $k } else { $last - 44 + $k } }
      if ($kind -eq 'eyes') {
        # 3 seconds to read it, 20 to rest, then it opens its eyes again: the beginning played backwards.
        $left = [int][math]::Ceiling(23 - $s); $say = if ($s -lt 3) { "$($o.text)" } elseif ($left -gt 0) { "Keep them closed... $left" } else { $i = [math]::Max(0, 25 - [int](($s - 23) * 15)); 'Done! Open your eyes' }
        if ($words.Text -ne $say) { $words.Text = $say }
        if ($s -ge 23 -and $s -lt 24.6) { if (-not $flash.IsVisible) { $flash.Show() }; $flash.Opacity = .9 * [math]::Max(0, [math]::Min(($s - 23) / .15, (24.6 - $s) / .6)) } elseif ($flash.IsVisible) { $flash.Hide() }
      }
      Set-Frame $talk[$i] $dirX
      $b = [math]::Max(0, [math]::Min(1, [math]::Min(($s - .5) / .25, ($STAY - $s) / .2)))
    }
    elseif ($t -lt $IN + $STAY + .5) { Set-Frame $go[[math]::Min(7, [int][math]::Floor(($t - $IN - $STAY) * 15))] $dirX }
    elseif ($t -lt $IN + $STAY + .5 + $OUT) { $s = $t - $IN - $STAY - .5; $win.Left = $home0 + $far * $s / $OUT; Set-Frame (& $step $s) (-$dirX) }
    else { $timer.Stop(); $win.Close(); return }
    $bubble.Opacity = $b; $z = .92 + .08 * (1 - (1 - $b) * (1 - $b)); $bubble.RenderTransform.ScaleX = $z; $bubble.RenderTransform.ScaleY = $z
    # For checks: pictures of this window only, never of the screen behind it.
    if ($Shot) { $due = if ($kind -eq 'eyes') { @(1, 4, 8, 20, 26, 28.5) } else { @(1, 2.4, 3.4, 5.5, 8.6, 9.6) }; if ($script:shots -lt 6 -and $t -ge $due[$script:shots]) { $r = New-Object System.Windows.Media.Imaging.RenderTargetBitmap 620, 300, 96, 96, ([System.Windows.Media.PixelFormats]::Pbgra32); $r.Render($win.Content); $e = New-Object System.Windows.Media.Imaging.PngBitmapEncoder; $e.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($r)); $f = [System.IO.File]::Create("$Shot-$($script:shots).png"); $e.Save($f); $f.Close(); $script:shots++ } }
  } catch { [Console]::Error.WriteLine($_.Exception.Message); $timer.Stop(); $win.Close() }
})
$timer.Start(); [void]$win.ShowDialog()
