# The Start menu of this computer. Without -Icon: every app as JSON. With -Icon and -Out: saves the picture of one app as a PNG.
param([string]$Icon, [string]$Out)
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
if (-not $Icon) { ConvertTo-Json -Compress @(Get-StartApps | ForEach-Object { @{ name = $_.Name; id = $_.AppID } }); return }
Add-Type -ReferencedAssemblies System.Drawing @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class AppIcon {
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void SHCreateItemFromParsingName(string p, IntPtr b, [MarshalAs(UnmanagedType.LPStruct)] Guid r, [MarshalAs(UnmanagedType.Interface)] out IFactory o);
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IFactory { [PreserveSig] int GetImage(SZ s, int f, out IntPtr h); }
  [StructLayout(LayoutKind.Sequential)] struct SZ { public int w, h; }
  [StructLayout(LayoutKind.Sequential)] struct BM { public int t, w, h, wb; public short pl, bpp; public IntPtr bits; }
  [DllImport("gdi32.dll")] static extern int GetObject(IntPtr h, int n, out BM b);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
  public static void Save(string id, string file) {
    IFactory f; SHCreateItemFromParsingName("shell:AppsFolder\\" + id, IntPtr.Zero, typeof(IFactory).GUID, out f);
    SZ s; s.w = s.h = 128; IntPtr h; if (f.GetImage(s, 4, out h) != 0) throw new Exception("no icon");
    try {
      BM b; GetObject(h, Marshal.SizeOf(typeof(BM)), out b);
      if (b.bpp == 32 && b.bits != IntPtr.Zero) { using (var m = new Bitmap(b.w, b.h, b.w * 4, PixelFormat.Format32bppPArgb, b.bits)) using (var c = new Bitmap(m)) { c.RotateFlip(RotateFlipType.RotateNoneFlipY); c.Save(file, ImageFormat.Png); } }
      else using (var m = Image.FromHbitmap(h)) m.Save(file, ImageFormat.Png);
    } finally { DeleteObject(h); }
  }
}
"@
[AppIcon]::Save($Icon, $Out)
