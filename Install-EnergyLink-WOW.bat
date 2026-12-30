@echo off
setlocal EnableExtensions DisableDelayedExpansion
title EnergyLink WOW - Backup, update and run
set "ENL_SELF=%~f0"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command "try { $code = [IO.File]::ReadAllText($env:ENL_SELF); $code = ($code -split '(?m)^#BEGIN_POWERSHELL\r?$',2)[1]; if (!$code) {throw 'Incomplete installer'}; & ([scriptblock]::Create($code)) } catch { Write-Host ('ERROR: ' + $_.Exception.Message) -ForegroundColor Red; exit 1 }"
if errorlevel 1 (
  echo Update did not complete. Read the message above.
  pause
  exit /b 1
)
exit /b 0
#BEGIN_POWERSHELL
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:USERPROFILE 'Desktop\appenl'
$app = Join-Path $root 'energylink-mobile'
$url = 'https://raw.githubusercontent.com/ruttinon/mobileapp/5fdb5f984f9c0b781202591f26e437727eade135/EnergyLink-WOW-Overlay.zip'
$hash = 'c8aa74c0b5e9b37e32e725df81baae13600970f53c7b1e7ca8a92680725e8997'
$homeUrl = 'http://127.0.0.1:5174/'
$files = @(
    'src/main.jsx'
    'src/LoginPage.jsx'
    'src/mobile/App.jsx'
    'src/mobile/components/Layout/MobileLayout.jsx'
    'src/mobile/components/Monitor/MobileMonitor.jsx'
    'src/mobile/components/Dashboard/MobileDashboard.jsx'
    'src/services/api.js'
    'src/mobile/components/Monitor/MeterReadings.jsx'
    'src/mobile/wow/wow.js'
    'src/mobile/wow/wow.css'
    'public/power-lab.html'
)
function Check-Dir($path) {
    if (Test-Path -LiteralPath $path) {
        if ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw "Linked path is not supported: $path"
        }
    }
}
Write-Host "Target: $app"
foreach ($path in @($root,$app,"$app\node_modules")) { Check-Dir $path }
foreach ($f in @('package.json','src\main.jsx','src\mobile\App.jsx','vite.config.js')) {
    if (!(Test-Path -LiteralPath "$app\$f" -PathType Leaf)) { throw "Expected project file not found: $app\$f" }
}
$pkg = Get-Content -LiteralPath "$app\package.json" -Raw | ConvertFrom-Json
if ($pkg.name -ne 'energylink-mobile') { throw 'Unexpected package name. Nothing changed.' }
foreach ($f in $files) {
    $path = $app
    foreach ($part in $f.Split('/')) { $path = Join-Path $path $part; Check-Dir $path }
    if (Test-Path -LiteralPath $path -PathType Container) { throw "Expected a file at $path" }
}
if (!(Get-Command node.exe -ErrorAction SilentlyContinue) -or !(Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw 'Install Node.js LTS with npm and run this file again.'
}
$node = (Get-Command node.exe).Source
if ([int](& $node -p 'parseInt(process.versions.node)') -lt 18) { throw 'Use a current Node.js LTS release with npm.' }
$lock = [Threading.Mutex]::new($false,'Local\EnergyLinkWowUpdate')
if (!$lock.WaitOne(0)) { throw 'Another update is in progress.' }
$run = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,6)
$base = Join-Path $env:LOCALAPPDATA 'EnergyLink\Backups'
$backup = Join-Path $base $run
$work = Join-Path $root ('.wow-stage-' + $run)
$stage = Join-Path $work 'energylink-mobile'
$previous = Join-Path $backup 'previous-node_modules'
$modified = @()
$oldMoved = $false
$newMoved = $false
$server = $null
$ready = $false
try {
    if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() | Where-Object { $_.Port -eq 5174 }) {
        throw 'Port 5174 is busy. Close the existing dev server first.'
    }
    Write-Host "[1/5] Backing up mobile project to $backup" -ForegroundColor Cyan
    New-Item -Path $backup -ItemType Directory -Force | Out-Null
    New-Item -Path $stage -ItemType Directory -Force | Out-Null
    & robocopy.exe $app "$backup\energylink-mobile" /E /XJ /R:1 /W:1 /NFL /NDL /NJH /NJS /NP /XD node_modules .git
    if ($LASTEXITCODE -ge 8) { throw "Backup failed. Robocopy code $LASTEXITCODE" }
    foreach ($f in $files) {
        if (Test-Path -LiteralPath "$app\$f") {
            if ((Get-FileHash -LiteralPath "$app\$f").Hash -ne (Get-FileHash -LiteralPath "$backup\energylink-mobile\$f").Hash) { throw "Backup mismatch: $f" }
        }
    }
    Write-Host '[2/5] Downloading and checking the pinned ZIP...'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $zip = Join-Path $work 'wow.zip'
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip -TimeoutSec 180
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $hash) { throw 'ZIP checksum mismatch. Stopping.' }
    & robocopy.exe "$backup\energylink-mobile" $stage /E /XJ /R:1 /W:1 /NFL /NDL /NJH /NJS /NP /XD dist dist-web
    if ($LASTEXITCODE -ge 8) { throw 'Could not prepare test copy.' }
    Expand-Archive -LiteralPath $zip -DestinationPath "$work\unpacked"
    $overlay = "$work\unpacked\energylink-mobile"
    foreach ($f in $files) {
        if (!(Test-Path -LiteralPath "$overlay\$f" -PathType Leaf)) { throw "Missing ZIP entry: $f" }
        [IO.Directory]::CreateDirectory((Split-Path -Parent "$stage\$f")) | Out-Null
        Copy-Item -LiteralPath "$overlay\$f" -Destination "$stage\$f" -Force
    }
    Write-Host '[3/5] Installing dependencies and building a test copy...'
    Push-Location -LiteralPath $stage
    try {
        if (Test-Path -LiteralPath '.\package-lock.json') {
            & npm.cmd ci '--include=dev' --no-audit --no-fund
        } else {
            & npm.cmd install --no-save --no-package-lock '--include=dev' --no-audit --no-fund
        }
        if ($LASTEXITCODE -ne 0) { throw 'npm dependency installation failed.' }
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Build failed. Original project unchanged.' }
    } finally { Pop-Location }
    Write-Host '[4/5] Applying the verified files...'
    foreach ($f in $files) {
        $dst = "$app\$f"
        $src = "$backup\energylink-mobile\$f"
        if ((Test-Path -LiteralPath $dst) -ne (Test-Path -LiteralPath $src)) { throw "File changed during installation: $f" }
        if ((Test-Path -LiteralPath $dst) -and ((Get-FileHash -LiteralPath $dst).Hash -ne (Get-FileHash -LiteralPath $src).Hash)) { throw "File changed: $f" }
        [IO.Directory]::CreateDirectory((Split-Path -Parent $dst)) | Out-Null
        $modified += $f
        Copy-Item -LiteralPath "$overlay\$f" -Destination $dst -Force
        if ((Get-FileHash -LiteralPath $dst).Hash -ne (Get-FileHash -LiteralPath "$overlay\$f").Hash) { throw "Write failed: $f" }
    }
    if (Test-Path -LiteralPath "$app\node_modules") {
        [IO.Directory]::Move("$app\node_modules",$previous)
        $oldMoved = $true
    }
    [IO.Directory]::Move("$stage\node_modules","$app\node_modules")
    $newMoved = $true
    Write-Host '[5/5] Starting EnergyLink at http://127.0.0.1:5174/'
    $server = Start-Process -FilePath $node -WorkingDirectory $app -ArgumentList @('node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5174','--strictPort') -NoNewWindow -PassThru
    for ($i=0; $i -lt 60; $i++) {
        Start-Sleep -Milliseconds 600
        if ($server.HasExited) { throw 'Vite exited during startup.' }
        try {
            $page = Invoke-WebRequest -UseBasicParsing -Uri $homeUrl -TimeoutSec 2
            if ($page.StatusCode -eq 200 -and $page.Content -match '/src/main.jsx' -and !$server.HasExited) { $ready = $true; break }
        } catch { }
    }
    if (!$ready) { throw 'Local server did not become ready.' }
} catch {
    $failure = $_.Exception.Message
    if ($server -and !$server.HasExited) { Stop-Process -Id $server.Id -ErrorAction SilentlyContinue }
    $issues = @()
    if ($newMoved) { try { [IO.Directory]::Move("$app\node_modules","$stage\node_modules") } catch { $issues += $_.Exception.Message } }
    if ($oldMoved) { try { [IO.Directory]::Move($previous,"$app\node_modules") } catch { $issues += $_.Exception.Message } }
    foreach ($f in $modified) {
        try {
            if (Test-Path -LiteralPath "$backup\energylink-mobile\$f") {
                Copy-Item -LiteralPath "$backup\energylink-mobile\$f" -Destination "$app\$f" -Force
            } elseif (Test-Path -LiteralPath "$app\$f") { Remove-Item -LiteralPath "$app\$f" -Force }
        } catch { $issues += $_.Exception.Message }
    }
    if ($issues.Count) { Write-Warning "Recovery incomplete. Backup: $backup. Dependencies: $previous. $issues" }
    elseif ($modified.Count) { Write-Host 'Rolled back the update.' }
    throw $failure
} finally {
    if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
    $lock.ReleaseMutex()
    $lock.Dispose()
}
Write-Host "Ready. Source backup: $backup" -ForegroundColor Green
if ($oldMoved) { Write-Host "Previous dependencies retained at $previous" }
Write-Host "Keep this window open. Press Ctrl+C to stop. $homeUrl"
try { Start-Process $homeUrl } catch { Write-Warning "Open $homeUrl manually." }
$server.WaitForExit()
