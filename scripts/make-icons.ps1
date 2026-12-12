Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\public\icons'
New-Item -ItemType Directory -Force $out | Out-Null

function P($x, $y) { New-Object System.Drawing.PointF ([single]($script:o + $x * $script:u)), ([single]($script:o + $y * $script:u)) }
function New-Icon([int]$size, [string]$name, [double]$pad) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'
  $g.Clear([System.Drawing.Color]::FromArgb(255, 6, 11, 31))
  $s = $size * (1 - 2 * $pad); $o = $size * $pad; $script:o = $o
  $u = $s / 512.0; $script:u = $u
  $g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 14, 24, 62))), $o, $o, $s, $s)
  # шар
  $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 12, 26, 69))), $o + 86 * $u, $o + 66 * $u, 340 * $u, 340 * $u)
  # ёлка
  $tree = [System.Drawing.PointF[]]@((P 256 110), (P 316 200), (P 286 200), (P 342 280), (P 298 280), (P 352 350), (P 160 350), (P 214 280), (P 170 280), (P 226 200), (P 196 200))
  $g.FillPolygon((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 22, 128, 63))), $tree)
  $g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 90, 52, 24))), $o + 244 * $u, $o + 350 * $u, 24 * $u, 26 * $u)
  # звезда
  $star = [System.Drawing.PointF[]]@((P 256 84), (P 263 104), (P 285 104), (P 267 117), (P 274 138), (P 256 125), (P 238 138), (P 245 117), (P 227 104), (P 249 104))
  $g.FillPolygon((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 212, 90))), $star)
  # игрушки
  foreach ($b in @(@(232, 250, 9, 224, 38, 58), @(286, 300, 9, 255, 212, 90), @(224, 322, 8, 223, 230, 242))) {
    $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, $b[3], $b[4], $b[5]))), $o + ($b[0] - $b[2]) * $u, $o + ($b[1] - $b[2]) * $u, 2 * $b[2] * $u, 2 * $b[2] * $u)
  }
  # снег внизу
  $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 241, 245, 255))), $o + 146 * $u, $o + 352 * $u, 220 * $u, 40 * $u)
  # стекло: контур + блик
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(160, 188, 211, 255)), ([single](4 * $u))
  $g.DrawEllipse($pen, $o + 86 * $u, $o + 66 * $u, 340 * $u, 340 * $u)
  $hl = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(180, 255, 255, 255)), ([single](10 * $u))
  $hl.StartCap = 'Round'; $hl.EndCap = 'Round'
  $g.DrawArc($hl, $o + 120 * $u, $o + 100 * $u, 272 * $u, 272 * $u, 200, 50)
  # основание
  $g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 42, 20, 16))), $o + 120 * $u, $o + 396 * $u, 272 * $u, 56 * $u)
  $g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 217, 164, 65))), $o + 112 * $u, $o + 388 * $u, 288 * $u, 18 * $u)
  $bmp.Save((Join-Path $out $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
New-Icon 192 'icon-192.png' 0.02
New-Icon 512 'icon-512.png' 0.02
New-Icon 512 'icon-maskable-512.png' 0.12   # безопасная зона для maskable
New-Icon 180 'icon-180.png' 0.02
Get-ChildItem $out | Select-Object Name, Length
