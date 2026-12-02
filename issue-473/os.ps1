param([string]$Action, [int]$X = 0, [int]$Y = 0, [int]$W = 0, [int]$H = 0, [string]$Out = '')
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class U32 {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, IntPtr e);
}
'@
[U32]::SetProcessDPIAware() | Out-Null
switch ($Action) {
  'shot' {
    if ($W -eq 0) { $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $X = $b.X; $Y = $b.Y; $W = $b.Width; $H = $b.Height }
    $bmp = New-Object System.Drawing.Bitmap $W, $H
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($X, $Y, 0, 0, $bmp.Size)
    $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
    "saved $Out ${W}x$H"
  }
  'move' { [U32]::SetCursorPos($X, $Y) | Out-Null; 'moved' }
  'click' { [U32]::SetCursorPos($X, $Y) | Out-Null; Start-Sleep -Milliseconds 150; [U32]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); [U32]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); 'clicked' }
}
