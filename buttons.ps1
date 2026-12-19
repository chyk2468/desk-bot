# Presses one laptop button. Only the names listed here work.
param([ValidateSet('play','next','back','louder','quieter','mute','lock')][string]$Key)
if ($Key -eq 'lock') { rundll32.exe user32.dll,LockWorkStation; exit }
Add-Type -Name K -Namespace D -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, System.UIntPtr e);'
$code = @{ play = 0xB3; next = 0xB0; back = 0xB1; louder = 0xAF; quieter = 0xAE; mute = 0xAD }[$Key]
$times = if ($Key -in 'louder', 'quieter') { 3 } else { 1 }
for ($i = 0; $i -lt $times; $i++) { [D.K]::keybd_event($code, 0, 0, [UIntPtr]::Zero); [D.K]::keybd_event($code, 0, 2, [UIntPtr]::Zero) }
