# Reads the laptop's volume meter (the number behind the green bar in the Windows mixer) and prints it, 50 numbers a second.
# It is a loudness level only. No sound is recorded or kept.
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Text; using System.Threading; using System.Diagnostics; using System.Globalization;
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class DeviceList { }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDeviceList { int A(); [PreserveSig] int GetDefault(int flow, int role, out IDevice d); }
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevice { [PreserveSig] int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); int B(); [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id); }
[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMeter { [PreserveSig] int GetPeak(out float v); }
public static class Beat {
  [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint ms);
  static IMeter Open(IDeviceList list, ref string was) {
    IDevice d; if (list.GetDefault(0, 1, out d) != 0) { was = null; return null; }
    string id; d.GetId(out id); if (id == was) return null; was = id;
    object o; var g = typeof(IMeter).GUID; return d.Activate(ref g, 1, IntPtr.Zero, out o) == 0 ? (IMeter)o : null;
  }
  public static void Run() {
    timeBeginPeriod(5); var list = (IDeviceList)new DeviceList(); string id = null; IMeter m = Open(list, ref id);
    var t = Stopwatch.StartNew(); long slot = 0; float top = 0; int n = 0, looks = 0; var line = new StringBuilder();
    while (true) {
      Thread.Sleep(7); float v = 0; if (m != null && m.GetPeak(out v) != 0) { m = null; id = null; } if (v > top) top = v;
      // Every slot is exactly 20 ms long, however late Windows wakes this up.
      for (long now = t.ElapsedMilliseconds / 20; slot < now; slot++) { if (n++ > 0) line.Append(','); line.Append(top.ToString("0.###", CultureInfo.InvariantCulture)); if (slot == now - 1) top = 0; }
      if (n < 20) continue;
      Console.WriteLine("{\"v\":[" + line + "]}"); line.Clear(); n = 0;
      // Headphones plugged in: follow the sound to the new device.
      if (++looks % 12 == 0) { var other = Open(list, ref id); if (other != null) m = other; else if (id == null) m = null; }
    }
  }
}
"@
try { [Beat]::Run() } catch { exit 3 }
