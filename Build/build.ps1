$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
New-Item -ItemType Directory -Force -Path 'runtime' | Out-Null
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /optimize+ /codepage:65001 /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /win32icon:Build\earth.ico /out:runtime\Reminder.exe Build\Reminder.cs
if ($LASTEXITCODE) {throw 'Reminder build failed'}
Add-Type -AssemblyName System.Drawing
$iconFile = Join-Path $PSScriptRoot 'earth.ico'
[xml]$globe=Get-Content -LiteralPath 'public\pixel.svg' -Raw -Encoding UTF8
$frames=@()
foreach ($size in @(16,20,24,32,40,48,64,96,128,256)) {
    $bitmap = [System.Drawing.Bitmap]::new($size,$size,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $canvas = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
        $canvas.Clear([System.Drawing.Color]::Transparent)
        foreach ($layer in $globe.svg.path) {
            $brush=[System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml($layer.fill))
            try {
                foreach ($pt in [regex]::Matches($layer.d,'M(\d+) (\d+)h1v1h-1z')) {
                    $col=[int]$pt.Groups[1].Value
                    $row=[int]$pt.Groups[2].Value
                    $x=[int][math]::Round($col*$size/18)
                    $y=[int][math]::Round($row*$size/18)
                    $right=[int][math]::Round(($col+1)*$size/18)
                    $bottom=[int][math]::Round(($row+1)*$size/18)
                    $canvas.FillRectangle($brush,$x,$y,($right-$x),($bottom-$y))
                }
            } finally { $brush.Dispose() }
        }
        $ms=[System.IO.MemoryStream]::new()
        $bitmap.Save($ms,[System.Drawing.Imaging.ImageFormat]::Png)
        $frames += [pscustomobject]@{Size=$size;Bytes=$ms.ToArray()}
        $ms.Dispose()
    } finally { $canvas.Dispose(); $bitmap.Dispose() }
}
$bw=[System.IO.BinaryWriter]::new([System.IO.File]::Create($iconFile))
try {
    $bw.Write([uint16]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]$frames.Count)
    $pos=6+16*$frames.Count
    foreach($frame in $frames){
        $bw.Write([byte]($frame.Size%256))
        $bw.Write([byte]($frame.Size%256))
        $bw.Write([uint16]0)
        $bw.Write([uint16]1)
        $bw.Write([uint16]32)
        $bw.Write([int]$frame.Bytes.Length)
        $bw.Write([int]$pos)
        $pos+=$frame.Bytes.Length
    }
    foreach ($frame in $frames) { $bw.Write([byte[]]$frame.Bytes) }
} finally { $bw.Close() }
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:anycpu /optimize+ /codepage:65001 /reference:System.Windows.Forms.dll /win32icon:Build\earth.ico /out:地球online.exe Build\EarthOnline.cs
if ($LASTEXITCODE) {throw 'Windows application build failed'}
Get-Item -LiteralPath '地球online.exe' | Select-Object Name,Length,@{Name='Product';Expression={$_.VersionInfo.ProductName}}

