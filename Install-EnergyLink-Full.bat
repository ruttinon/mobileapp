@echo off
setlocal EnableExtensions DisableDelayedExpansion
title EnergyLink Full - Server and Mobile
set "ENL_SELF=%~f0"
cd /d "%TEMP%"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command "try { $code = [IO.File]::ReadAllText($env:ENL_SELF); $code = ($code -split '(?m)^#BEGIN_POWERSHELL\r?$',2)[1]; if (!$code) {throw 'Incomplete installer'}; & ([scriptblock]::Create($code)) } catch { Write-Host ('ERROR: ' + $_.Exception.Message) -ForegroundColor Red; exit 1 }"
if errorlevel 1 (
  echo Update did not complete. Read the message above.
  pause
  exit /b 1
)
exit /b 0
#BEGIN_POWERSHELL
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $env:TEMP
$ProgressPreference = 'SilentlyContinue'
$root = Join-Path $env:USERPROFILE 'Desktop\appenl'
$rev = '567edd9b78ef374127a36a091caeee64b422c22b'
$url = "https://codeload.github.com/ruttinon/mobileapp/zip/$rev"
$zipHash = '96b0918316ffe1bcb1e23d6c9ec7fb65c60ededb77eb4502f3bff444d4b797fc'
$run = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,6)
$work = Join-Path $env:LOCALAPPDATA "EnergyLink\Full-$run"
$stage = Join-Path (Split-Path -Parent $root) "appenl-staging-$run"
$backup = "$root-backup-$run"
$py = "$work\venv\Scripts\python.exe"
$web = 'http://127.0.0.1:5174'
$server = $null
$mobile = $null
$moved = $false
$switched = $false
$success = $false

function Is-Protected([string]$rel) {
    return ($rel -match '(^|/)(\.env[^/]*|\.git|node_modules|\.venv|venv|__pycache__)(/|$)' -or
        $rel -match '^energylink-server/(.*/)?(projects|data|modbus_data|backups|logs|uploads|sessions)(/|$)' -or
        $rel -match '(^|/)(active_project|users|sessions|admins?|control|secrets|credentials|settings)\.json$' -or
        $rel -match '\.(db|sqlite3?|pem|key|pfx)(-wal|-shm)?$')
}
function Apply-Overlay([string]$from,[string]$to) {
    $count = 0
    foreach ($item in (Get-ChildItem -LiteralPath $from -File -Recurse -Force)) {
        $rel = $item.FullName.Substring($from.Length + 1).Replace('\','/')
        if (Is-Protected $rel) { continue }
        $target = Join-Path $to $rel
        [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target)) | Out-Null
        [IO.File]::Copy($item.FullName,$target,$true)
        $count++
    }
    Write-Host "Applied $count project files. Local environment and runtime data preserved."
}
function Assert-Env([string]$original,[string]$copy) {
    $pending = New-Object 'System.Collections.Generic.Stack[string]'
    $pending.Push($original)
    $count = 0
    while ($pending.Count) {
        foreach ($item in (Get-ChildItem -LiteralPath $pending.Pop() -Force)) {
            if ($item.PSIsContainer -and $item.Name -in @('node_modules','.git','.venv','venv','__pycache__')) { continue }
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
                throw "Linked/online-only path: $($item.FullName). Use a local project copy."
            }
            if ($item.PSIsContainer) { $pending.Push($item.FullName); continue }
            if ($item.Name -notlike '.env*') { continue }
            $other = Join-Path $copy $item.FullName.Substring($original.Length + 1)
            if (!(Test-Path -LiteralPath $other -PathType Leaf) -or
                (Get-FileHash -LiteralPath $other).Hash -ne (Get-FileHash -LiteralPath $item.FullName).Hash) {
                throw "Environment file missing or changed: $($item.FullName)"
            }
            $count++
        }
    }
    Write-Host "Verified $count existing .env files."
}
function Check-Port([int]$port) {
    if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() | Where-Object { $_.Port -eq $port }) {
        throw "Port $port is busy. Stop the existing service and run again."
    }
}
function Wait-Http($process,[string]$address,[string]$pattern) {
    for ($i=0;$i -lt 90;$i++) {
        if ($process.HasExited) { throw "Startup failed: $address. See $work for logs." }
        try {
            $resp = Invoke-WebRequest -UseBasicParsing -Uri $address -TimeoutSec 3
            if ($resp.StatusCode -eq 200 -and $resp.Content -match $pattern -and !$process.HasExited) { return }
        } catch { }
        Start-Sleep -Milliseconds 750
    }
    throw "Timeout: $address. See $work for logs."
}
function Stop-Owned($proc) {
    if ($proc -and !$proc.HasExited) {
        & "$env:SystemRoot\System32\taskkill.exe" /PID $proc.Id /T /F 2>$null | Out-Null
        [void]$proc.WaitForExit(5000)
    }
}
Write-Host "EnergyLink full update: $root" -ForegroundColor Cyan
Write-Host 'Local demo only. Server startup jobs (Modbus, MQTT, billing notifications) are disabled.'
if (!(Test-Path -LiteralPath "$root\energylink-mobile\package.json" -PathType Leaf) -or
    !(Test-Path -LiteralPath "$root\energylink-server\main.py" -PathType Leaf)) {
    throw "Expected existing energylink-mobile and energylink-server under $root"
}
if ((Get-Item -LiteralPath $root -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Use a local project folder.' }
if ((Get-Content -Raw -LiteralPath "$root\energylink-mobile\package.json" | ConvertFrom-Json).name -ne 'energylink-mobile') { throw 'Unexpected app identity.' }
$node = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
if (!$node -or !(Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'Install Node.js LTS with npm first.' }
if ([int](& $node -p 'parseInt(process.versions.node)') -lt 18) { throw 'Please update Node.js.' }
$python = $null
foreach ($cmd in @('py.exe','python.exe')) {
    $found = Get-Command $cmd -ErrorAction SilentlyContinue
    if (!$found) { continue }
    $argsPy = @()
    if ($cmd -eq 'py.exe') { $argsPy = @('-3') }
    $candidate = & $found.Source @argsPy -c 'import sys; print(sys.executable) if sys.version_info >= (3,10) else None'
    if ($LASTEXITCODE -eq 0 -and $candidate -and (Test-Path -LiteralPath $candidate)) { $python = $candidate; break }
}
if (!$python) { throw 'Python 3.10+ with pip is needed. Python 3.12 recommended.' }
$mutex = [Threading.Mutex]::new($false,'Local\EnergyLinkWowUpdate')
if (!$mutex.WaitOne(0)) { throw 'An EnergyLink update is already running.' }
try {
    Check-Port 5174
    if ((Get-Process -Name 'node','python','pythonw' -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($root+'\',[StringComparison]::OrdinalIgnoreCase) })) {
        throw 'Please stop running processes in appenl before updating.'
    }
    New-Item -ItemType Directory -Path $work | Out-Null
    New-Item -ItemType Directory -Path $stage | Out-Null
    Write-Host '[1/6] Copying current project before download. Keep editors and services closed.'
    & robocopy.exe $root $stage /E /XJ /R:1 /W:1 /NFL /NDL /NJH /NJS /NP /XD "$root\energylink-mobile\node_modules"
    if ($LASTEXITCODE -ge 8) { throw "Project copy failed: robocopy $LASTEXITCODE" }
    Assert-Env $root $stage
    Write-Host '[2/6] Downloading the complete GitHub ZIP and verifying SHA-256...'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $zip = "$work\full.zip"
    for ($attempt=1;$attempt -le 3;$attempt++) {
        try {
            Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip -TimeoutSec 600
            if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $zipHash) { throw 'Unexpected ZIP hash. Update blocked.' }
            break
        } catch { if ($attempt -eq 3) { throw }; Start-Sleep -Seconds 3 }
    }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($zip,"$work\unpack")
    $source = "$work\unpack\mobileapp-$rev"
    foreach ($f in @('energylink-server\main.py','energylink-server\requirements.txt','energylink-mobile\package-lock.json','energylink-mobile\public\power-lab.html')) {
        if (!(Test-Path -LiteralPath "$source\$f" -PathType Leaf)) { throw "Incomplete download: $f" }
    }
    Apply-Overlay $source $stage
    [IO.Directory]::Delete("$work\unpack",$true)
    [IO.File]::Delete($zip)
    Write-Host '[3/6] Preparing an isolated Python environment...'
    & $python -m venv "$work\venv"
    if ($LASTEXITCODE -ne 0) { throw 'Virtual environment setup failed.' }
    & $py -m pip install --disable-pip-version-check --quiet -r "$stage\energylink-server\requirements.txt" playwright psutil
    if ($LASTEXITCODE -ne 0) { throw 'Python dependencies failed.' }
    $env:PYTHONUTF8 = '1'
    $env:PYTHONIOENCODING = 'utf-8'
    $port = & $py -c "import sys,dotenv; print(dotenv.dotenv_values(sys.argv[1]).get('SERVER_PORT') or 5000)" "$stage\energylink-server\.env"
    if ($LASTEXITCODE -ne 0 -or $port -notmatch '^\d{1,5}$' -or [int]$port -lt 1 -or [int]$port -gt 65535 -or [int]$port -eq 5174) { throw 'Invalid SERVER_PORT in Server .env.' }
    $port = [int]$port
    Check-Port $port
    $api = "http://127.0.0.1:$port"
    $env:VITE_SERVER_URL = $api
    $env:SERVER_HOST = '127.0.0.1'
    $env:SERVER_PORT = [string]$port
    Write-Host '[4/6] Preparing and building Mobile...'
    Push-Location -LiteralPath "$stage\energylink-mobile"
    try {
        & npm.cmd ci '--include=dev' --no-fund --no-audit
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Mobile build failed.' }
    } finally { Pop-Location }
    Assert-Env $root $stage
    Check-Port $port
    Check-Port 5174
    Write-Host "[5/6] Keeping the entire original as $backup"
    [IO.Directory]::Move($root,$backup)
    $moved = $true
    [IO.Directory]::Move($stage,$root)
    $switched = $true
    Write-Host "[6/6] Starting Server $api and Mobile $web"
    $server = Start-Process -FilePath $py -ArgumentList @('-u','-m','uvicorn','main:fastapi_app','--host','127.0.0.1','--port',"$port",'--lifespan','off') -WorkingDirectory "$root\energylink-server" -RedirectStandardOutput "$work\server.log" -RedirectStandardError "$work\server-error.log" -WindowStyle Hidden -PassThru
    Wait-Http $server "$api/api/public/projects" '"projects"'
    $mobile = Start-Process -FilePath $node -ArgumentList @('node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5174','--strictPort') -WorkingDirectory "$root\energylink-mobile" -RedirectStandardOutput "$work\mobile.log" -RedirectStandardError "$work\mobile-error.log" -WindowStyle Hidden -PassThru
    Wait-Http $mobile "$web/login" '/src/main.jsx'
    if ($server.HasExited) { throw 'Server stopped during Mobile launch.' }
    $success = $true
    Write-Host "Ready: $web/login    API: $api" -ForegroundColor Green
    Write-Host "Backup: $backup"
    Write-Host "Logs: $work"
    try { Start-Process "$web/login" } catch { Write-Warning 'Open the login URL manually.' }
    [void](Read-Host 'Press ENTER to stop both services')
} finally {
    foreach ($proc in @($mobile,$server)) {
        try { Stop-Owned $proc } catch { Write-Warning $_.Exception.Message }
    }
    if (!$success -and $moved) {
        try {
            if ($switched) { [IO.Directory]::Move($root,$stage) }
            [IO.Directory]::Move($backup,$root)
            Write-Host 'Restored the original project.'
        } catch { Write-Warning "Recovery incomplete. Original files: $backup. $($_.Exception.Message)" }
    }
    if (!$success) { Write-Warning "Update did not complete. Logs: $work. Staging path: $stage" }
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}
