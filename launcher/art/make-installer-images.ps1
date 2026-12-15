# Renders the installer's two pictures (art/*.svg) to the 24-bit BMP files NSIS
# takes, with Edge, which every Windows has. Run after `node art/make-art.mjs`.
# They are twice the size NSIS shows at 100 % (164x314 and 150x57), so they stay
# sharp on a screen set to 125, 150 or 200 %.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$out = Join-Path $PSScriptRoot '..\src-tauri\installer'
$work = Join-Path ([IO.Path]::GetTempPath()) ('larp-art-' + [guid]::NewGuid())
New-Item -ItemType Directory $work | Out-Null
try {
    foreach ($image in @(@('sidebar', 328, 628), @('header', 300, 114))) {
        $name, $width, $height = $image
        # Drawn four times larger, then scaled down, for clean edges.
        $svg = [IO.File]::ReadAllText((Join-Path $PSScriptRoot "installer-$name.svg"))
        $svg = $svg.Replace('<svg ', "<svg width=`"$($width * 4)`" height=`"$($height * 4)`" style=`"display:block`" ")
        $page = Join-Path $work "$name.html"
        [IO.File]::WriteAllText($page, "<body style=`"margin:0;overflow:hidden`">$svg</body>")
        $png = Join-Path $work "$name.png"
        $arguments = @('--headless', '--disable-gpu', '--hide-scrollbars', "--user-data-dir=`"$work\edge`"",
            "--window-size=$([Math]::Max($width * 4, 700)),$([Math]::Max($height * 4, 400))", "--screenshot=`"$png`"", "`"file:///$($page.Replace('\', '/'))`"")
        Start-Process $edge $arguments -Wait -WindowStyle Hidden
        $source = New-Object Drawing.Bitmap $png
        $target = New-Object Drawing.Bitmap $width, $height, ([Drawing.Imaging.PixelFormat]::Format24bppRgb)
        $graphics = [Drawing.Graphics]::FromImage($target)
        $graphics.InterpolationMode = 'HighQualityBicubic'
        $graphics.PixelOffsetMode = 'HighQuality'
        $from = New-Object Drawing.Rectangle 0, 0, ($width * 4), ($height * 4)
        $to = New-Object Drawing.Rectangle 0, 0, $width, $height
        $graphics.DrawImage($source, $to, $from, [Drawing.GraphicsUnit]::Pixel)
        $graphics.Dispose(); $source.Dispose()
        $target.Save((Join-Path (Resolve-Path $out) "$name.bmp"), [Drawing.Imaging.ImageFormat]::Bmp)
        $target.Dispose()
    }
} finally {
    Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}
