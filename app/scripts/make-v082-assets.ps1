$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$appDir = Split-Path -Parent $PSScriptRoot
$assetDir = Join-Path $appDir 'renderer\v082-assets'
New-Item -ItemType Directory -Path $assetDir -Force | Out-Null

$logoSource = 'C:\Users\ADMIN~1\AppData\Local\Temp\codex-clipboard-e10cb99d-da9d-4fe0-a19c-6eab7c3b9ef6.png'
$houseSource = 'D:\六爻工具\11_评测\新中式水墨素材\白墙黛瓦_透明_v2.png'
if (-not (Test-Path -LiteralPath $logoSource)) { throw "找不到用户选定的 Logo 原图：$logoSource" }
if (-not (Test-Path -LiteralPath $houseSource)) { throw "找不到江南白墙黛瓦原图：$houseSource" }

function Save-CroppedPng {
  param([string]$Source, [string]$Target, [System.Drawing.Rectangle]$Crop, [int]$Width, [int]$Height)
  $src = [System.Drawing.Bitmap]::FromFile($Source)
  try {
    $dst = New-Object System.Drawing.Bitmap($Width, $Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
      $gfx = [System.Drawing.Graphics]::FromImage($dst)
      try {
        $gfx.Clear([System.Drawing.Color]::Transparent)
        $gfx.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $gfx.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $gfx.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $gfx.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, $Width, $Height)), $Crop, [System.Drawing.GraphicsUnit]::Pixel)
      } finally { $gfx.Dispose() }
      $dst.Save($Target, [System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $dst.Dispose() }
  } finally { $src.Dispose() }
}

$logoPng = Join-Path $assetDir 'bridge-book-logo.png'
Save-CroppedPng -Source $logoSource -Target $logoPng -Crop (New-Object System.Drawing.Rectangle(75, 175, 1110, 930)) -Width 256 -Height 214
Save-CroppedPng -Source $houseSource -Target (Join-Path $assetDir 'jiangnan-houses.png') -Crop (New-Object System.Drawing.Rectangle(0, 0, 2001, 786)) -Width 1400 -Height 550

$iconPng = Join-Path $assetDir 'bridge-book-icon.png'
$src = [System.Drawing.Bitmap]::FromFile($logoPng)
try {
  $dst = New-Object System.Drawing.Bitmap(256, 256, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  try {
    $gfx = [System.Drawing.Graphics]::FromImage($dst)
    try {
      $gfx.Clear([System.Drawing.Color]::Transparent)
      $gfx.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $gfx.DrawImage($src, (New-Object System.Drawing.Rectangle(6, 28, 244, 204)))
    } finally { $gfx.Dispose() }
    $dst.Save($iconPng, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally { $dst.Dispose() }
} finally { $src.Dispose() }

# ICO 文件可以直接封装一张 256px PNG；Windows 10/11 与 Electron 均可读取。
$pngBytes = [System.IO.File]::ReadAllBytes($iconPng)
$out = Join-Path $appDir 'build\icon.ico'
$stream = [System.IO.File]::Create($out)
try {
  $writer = New-Object System.IO.BinaryWriter($stream)
  try {
    $writer.Write([UInt16]0)
    $writer.Write([UInt16]1)
    $writer.Write([UInt16]1)
    $writer.Write([byte]0)
    $writer.Write([byte]0)
    $writer.Write([byte]0)
    $writer.Write([byte]0)
    $writer.Write([UInt16]1)
    $writer.Write([UInt16]32)
    $writer.Write([UInt32]$pngBytes.Length)
    $writer.Write([UInt32]22)
    $writer.Write($pngBytes)
  } finally { $writer.Dispose() }
} finally { $stream.Dispose() }

Copy-Item -LiteralPath $iconPng -Destination (Join-Path $appDir 'renderer\brand-icon.png') -Force
Get-Item $logoPng, (Join-Path $assetDir 'jiangnan-houses.png'), $out | Select-Object FullName, Length
