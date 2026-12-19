# Prints a line for each new WhatsApp notification that Windows shows. Other apps are skipped.
param([string]$App = 'WhatsApp')
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.UI.Notifications.Management.UserNotificationListener,Windows.UI.Notifications.Management,ContentType=WindowsRuntime]
[void][Windows.UI.Notifications.UserNotification,Windows.UI.Notifications,ContentType=WindowsRuntime]
$l = [Windows.UI.Notifications.Management.UserNotificationListener]::Current
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$list = $asTask.MakeGenericMethod([System.Collections.Generic.IReadOnlyList[Windows.UI.Notifications.UserNotification]])
function Send-Line($o) { try { [Console]::WriteLine((ConvertTo-Json $o -Compress)) } catch { exit } }
$access = "$($l.GetAccessStatus())"; Send-Line @{ access = $access }
if ($access -ne 'Allowed') { exit 3 }
$seen = @{}; $first = $true; $beat = 0
while ($true) {
  try {
    $t = $list.Invoke($null, @($l.GetNotificationsAsync(1)))
    if ($t.Wait(8000)) {
      $now = @{}
      foreach ($n in $t.Result) {
        $name = ''; try { $name = $n.AppInfo.DisplayInfo.DisplayName } catch {}
        # WhatsApp can also arrive through Phone Link, which only shows in the app id.
        $aumid = ''; try { $aumid = $n.AppInfo.AppUserModelId } catch {}
        if ("$name $aumid" -notlike "*$App*") { continue }
        $now[$n.Id] = 1
        if ($seen[$n.Id] -or $first) { continue }
        # One odd notification must not stop the rest from being read.
        $texts = @()
        try { $b = $n.Notification.Visual.GetBinding('ToastGeneric'); if (-not $b) { $b = $n.Notification.Visual.Bindings[0] }
          $texts = @($b.GetTextElements() | ForEach-Object { $_.Text } | Where-Object { $_ }) } catch {}
        if (-not $texts.Count) { $texts = @('someone') }
        Send-Line @{ id = "$($n.Id)"; from = "$($texts[0])"; text = "$(($texts | Select-Object -Skip 1) -join ' ')" }
      }
      $seen = $now; $first = $false
    }
  } catch {}
  if (++$beat % 20 -eq 0) { Send-Line @{ beat = 1 } }
  Start-Sleep -Milliseconds 1500
}
