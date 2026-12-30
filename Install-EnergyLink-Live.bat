@echo off
setlocal EnableExtensions DisableDelayedExpansion
title EnergyLink Live - Server and Mobile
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
Write-Host 'LIVE: Modbus, MQTT, alarms and billing jobs will run. Configured users may receive real notifications.'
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
    $runOnly = ([IO.Path]::GetFileName($env:ENL_SELF) -eq 'Run-EnergyLink-Live.bat') -and (Test-Path -LiteralPath "$root\.energylink-runtime-id")
    if ($runOnly) {
        $savedId = [IO.File]::ReadAllText("$root\.energylink-runtime-id").Trim()
        if ($savedId -notmatch '^[0-9]{8}-[0-9]{6}-[a-f0-9]{6}$') { throw 'Invalid runtime ID. Reinstall from the original installer.' }
        $py = Join-Path $env:LOCALAPPDATA "EnergyLink\Full-$savedId\venv\Scripts\python.exe"
        if (!(Test-Path -LiteralPath $py)) { throw 'Missing Python environment. Run the full installer.' }
        $env:PYTHONUTF8 = '1'
        $env:PYTHONIOENCODING = 'utf-8'
    }
    New-Item -ItemType Directory -Path $work | Out-Null
    if (!$runOnly) {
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
    & $py -m pip install --disable-pip-version-check --quiet -r "$stage\energylink-server\requirements.txt" playwright psutil 'paho-mqtt>=2.1,<3' 'pymodbus==3.6.9'
    if ($LASTEXITCODE -ne 0) { throw 'Python dependencies failed.' }
    $env:PYTHONUTF8 = '1'
    $env:PYTHONIOENCODING = 'utf-8'
    $patch = @'
from pathlib import Path
import os,re,sys,ast,hashlib
from dotenv import load_dotenv
base=Path(sys.argv[1])
app=base/'app'
load_dotenv(base/'.env')
load_dotenv(base.parent/'.env')
def save(p,s):
    compile(s,str(p),'exec')
    p.write_text(s,encoding='utf-8')
def read(p):
    return p.read_text(encoding='utf-8-sig')
def change(s,old,new):
    if s.count(old)!=1: raise RuntimeError('Unexpected upstream version: '+old[:32])
    return s.replace(old,new)
# Keep both import namespaces on the same readings and alert registry.
p=base/'main.py'
s=change(read(p),'import uvicorn',"""from app import shared_state
sys.modules['services.backend.shared_state'] = shared_state
import uvicorn""")
save(p,s)
p=app/'read_modbus/modbus_poller_final.py'
s=change(read(p),"os.path.join(base_dir, '..', '..', 'projects')","os.path.join(base_dir, '..', 'projects')")
s=change(s,"'template': dev.get('template'),","'template': dev.get('template') or dev.get('template_ref'),")
s=s.replace('                    func = reg.get("function", 3)','''                    func = int(reg.get("function", 3))
                    if func not in (1,2,3,4):
                        continue''')
s=change(s,"            if all(k in cfg for k in required):","""            if not cfg.get('registers'):
                print('[Modbus] Missing register mapping for', dev_id)
                continue
            if all(k in cfg for k in required):""")
save(p,s)
p=app/'fastapi_app.py'
s=read(p)
s=change(s,"            projects_root = os.path.join(base_dir, 'projects')\n            for pid, devs in READINGS.items():","            projects_root = PROJECTS_ROOT\n            for pid, devs in READINGS.items():")
s=change(s,'        for r in rows:\n            did = r[\'device_id\']\n            key = r[\'parameter\']',"""        # A fresh device reading takes precedence over a cached database value.
        with READINGS_LOCK:
            live = dict(READINGS.get(project_id, {}))
        merged = {(str(r['device_id']), r['parameter']): r for r in rows}
        for did, rec in live.items():
            if not rec.get('online'): continue
            for key, value in (rec.get('values') or {}).items():
                if isinstance(value, dict): value = value.get('value')
                if value is None: continue
                idx = (str(did), key)
                old = merged.get(idx, {})
                unit = (rec.get('meta') or {}).get(key, {}).get('unit') or old.get('unit','')
                merged[idx] = dict(device_id=str(did), parameter=key, device_name=rec.get('device_name'),
                                   value=value, unit=unit, last_updated=rec.get('timestamp'))
        for r in merged.values():
            did = r['device_id']
            key = r['parameter']""")
a=s.index('def _start_mqtt():')
b=s.index('@app.post("/public/ingest")',a)
s=s[:a]+'''
_mqtt_client = None
def _start_mqtt():
    global _mqtt_client
    broker = os.getenv('MQTT_BROKER','').strip()
    if not broker:
        print('[MQTT] Missing MQTT_BROKER. Set it in energylink-server/.env')
        return
    topic = os.getenv('MQTT_TOPIC') or 'energylink/ingest'
    tls = os.getenv('MQTT_TLS','').lower() in ('true','yes','1','on')
    port = int(os.getenv('MQTT_PORT') or (8883 if tls else 1883))
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    user = os.getenv('MQTT_USERNAME') or os.getenv('MQTT_USER')
    if user: client.username_pw_set(user,os.getenv('MQTT_PASSWORD'))
    if tls: client.tls_set(ca_certs=os.getenv('MQTT_CA_CERT') or None)
    def connected(c,u,flags,rc,props):
        if rc.is_failure:
            print('[MQTT] Connection refused:',rc)
            return
        c.subscribe(topic)
    def subscribed(c,u,mid,reasons,props):
        print('[MQTT] Subscription rejected' if any(r.is_failure for r in reasons) else '[MQTT] Subscribed')
    def receive(c,u,msg):
        try:
            d=json.loads(msg.payload.decode('utf-8'))
            pid=d.get('project_id')
            if not isinstance(pid,str) or not pid or os.path.basename(pid)!=pid or pid in ('.','..'):
                raise ValueError('invalid project')
            if not os.path.isfile(os.path.join(PROJECTS_ROOT,pid,'Project.json')):
                raise ValueError('missing project')
            if not d.get('device_id') or not isinstance(d.get('values'),dict):
                raise ValueError('missing device or values')
            _apply_ingest(d)
        except Exception as err:
            print('[MQTT] Message rejected:',type(err).__name__)
    client.on_connect=connected
    client.on_subscribe=subscribed
    client.on_message=receive
    client.on_disconnect=lambda *args: print('[MQTT] Disconnected')
    client.reconnect_delay_set(min_delay=1,max_delay=60)
    _mqtt_client=client
    client.connect_async(broker,port,60)
    client.loop_start()
    print('[MQTT] Connecting')
@app.on_event('shutdown')
def _stop_mqtt():
    if _mqtt_client:
        _mqtt_client.disconnect()
        _mqtt_client.loop_stop()

'''+s[b:]
save(p,s)
# Never use credentials shipped with the archive. Only local settings are accepted.
line=app/'integrations/line_bot/line_config.py'
legacy=app/'api/line/config.py'
email=app/'api/email/config.py'
unsafe=set()
for path in [line,legacy,email]:
    for n in ast.walk(ast.parse(read(path))):
        if isinstance(n,ast.Call) and getattr(n.func,'attr','')=='getenv' and len(n.args)>1:
            v=getattr(n.args[1],'value',None)
            if isinstance(v,str) and v: unsafe.add(hashlib.sha256(v.encode()).hexdigest())
s=read(line)
s=s[:s.index('        # Try to load')]+'''        return cls(channel_access_token=os.getenv('LINE_CHANNEL_ACCESS_TOKEN',''),
                   channel_secret=os.getenv('LINE_CHANNEL_SECRET',''))

'''+s[s.index('    def validate(self)'):]
save(line,s)
s=read(legacy)
s=s[:s.index('# LINE Configuration')]+'''LINE_CHANNEL_ACCESS_TOKEN = os.getenv('LINE_CHANNEL_ACCESS_TOKEN','')
LINE_CHANNEL_SECRET = os.getenv('LINE_CHANNEL_SECRET','')

'''+s[s.index('# AI Configuration'):]
save(legacy,s)
s=read(email)
s=re.sub(r'(?m)^SENDER_PASSWORD\s*=.*$',"SENDER_PASSWORD = os.getenv('EMAIL_PASSWORD','')",s)
s+="""
SMTP_SERVER = os.getenv('SMTP_SERVER') or SMTP_SERVER
SMTP_PORT = int(os.getenv('SMTP_PORT') or SMTP_PORT)
SENDER_EMAIL = os.getenv('SENDER_EMAIL') or os.getenv('EMAIL_SENDER') or ''
if not SENDER_EMAIL: SENDER_PASSWORD = ''
"""
save(email,s)
p=base/'main.py'
guard="""from pathlib import Path
import hashlib
load_dotenv(Path(SERVER_DIR).parent / '.env')
for key in ('LINE_CHANNEL_ACCESS_TOKEN','LINE_CHANNEL_SECRET','EMAIL_PASSWORD'):
    if hashlib.sha256(os.environ.get(key,'').strip().encode()).hexdigest() in %r:
        print('[Config] Replace exposed credential:',key)
        os.environ[key] = ''
if not os.getenv('LINE_CHANNEL_SECRET'):
    os.environ['LINE_CHANNEL_ACCESS_TOKEN']=''
"""%sorted(unsafe)
save(p,change(read(p),'from app import shared_state',guard+'from app import shared_state'))
for key in ('MQTT_BROKER','LINE_CHANNEL_ACCESS_TOKEN','LINE_CHANNEL_SECRET','EMAIL_PASSWORD'):
    val=os.getenv(key,'').strip()
    if not val or hashlib.sha256(val.encode()).hexdigest() in unsafe: print('[Config] Missing or exposed: '+key)
if not (os.getenv('SENDER_EMAIL') or os.getenv('EMAIL_SENDER')):print('[Config] Missing SENDER_EMAIL for SMTP')
if not list((base/'projects').glob('*/ConfigDevice.json')):print('[Modbus] No local projects/*/ConfigDevice.json found')
# Only one poller owns each channel. Never send poll requests to push-only devices.
p=app/'read_modbus/modbus_poller_final.py'
s=change(read(p),"                did = str(dev.get('id'))\n                host =", """                if conv.get('ingest_only') or dev.get('ingest_only') or dev.get('template_ref'):
                    continue
                did = str(dev.get('id'))
                host =""")
save(p,s)
p=app/'fastapi_app.py'
s=change(read(p),"            key = f\"{project_id}:{device_id}\"\n            \n            # Check existing thread","""            if not dev.get('template_ref'):
                # Inline registers and legacy templates use the JSON poller.
                continue
            key = f"{project_id}:{device_id}"
            
            # Check existing thread""")
s=change(s,"    regs = tpl.get('registers', [])\n    \n    if not regs:", """    regs = [r for r in (tpl.get('registers') or dev.get('registers') or []) if int(r.get('function') or 3) in (1,2,3,4)]
    
    if not regs:""")
save(p,s)
p=app/'api/billing/database.py'
s=change(read(p),'Base = declarative_base()', 'import threading\n_init_lock = threading.Lock()\nBase = declarative_base()')
s=change(s,'        Base.metadata.create_all(bind=engine)','        with _init_lock:\n            Base.metadata.create_all(bind=engine)')
save(p,s)
# Resolve Windows and legacy references against the actual app/device_templates folder.
p=app/'fastapi_app.py'
s=change(read(p),"""    candidates = []
    candidates.append(os.path.join(ROOT, rel))""","""    candidates = []
    parts = rel.replace(chr(92),'/').split('/')
    if 'device_templates' in parts:
        parts = parts[parts.index('device_templates')+1:]
    if all(part not in ('', '.', '..') and ':' not in part for part in parts):
        local = os.path.join(ROOT,'app','device_templates',*parts)
        candidates.append(local if local.lower().endswith('.json') else local+'.json')
    candidates.append(os.path.join(ROOT, rel))""")
save(p,s)

'@
    [IO.File]::WriteAllText("$work\livepatch.py",$patch,[Text.UTF8Encoding]::new($false))
    & $py "$work\livepatch.py" "$stage\energylink-server"
    if ($LASTEXITCODE -ne 0) { throw 'Server integration failed before switch.' }
    }
    $configRoot = if ($runOnly) { $root } else { $stage }
    $port = & $py -c "import sys,dotenv; print(dotenv.dotenv_values(sys.argv[1]).get('SERVER_PORT') or 5000)" "$configRoot\energylink-server\.env"
    if ($LASTEXITCODE -ne 0 -or $port -notmatch '^\d{1,5}$' -or [int]$port -lt 1 -or [int]$port -gt 65535 -or [int]$port -eq 5174) { throw 'Invalid SERVER_PORT in Server .env.' }
    $port = [int]$port
    Check-Port $port
    $api = "http://127.0.0.1:$port"
    $env:VITE_SERVER_URL = $api
    $env:SERVER_HOST = '127.0.0.1'
    $env:SERVER_PORT = [string]$port
    if (!$runOnly) {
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
    [IO.File]::Copy($env:ENL_SELF,"$stage\Run-EnergyLink-Live.bat",$true)
    [IO.File]::WriteAllText("$stage\.energylink-runtime-id",$run)
    Write-Host "[5/6] Keeping the entire original as $backup"
    [IO.Directory]::Move($root,$backup)
    $moved = $true
    [IO.Directory]::Move($stage,$root)
    $switched = $true
    }
    Write-Host "[6/6] Starting Server $api and Mobile $web"
    $server = Start-Process -FilePath $py -ArgumentList @('-u','-m','uvicorn','main:fastapi_app','--host','127.0.0.1','--port',"$port",'--lifespan','on') -WorkingDirectory "$root\energylink-server" -RedirectStandardOutput "$work\server.log" -RedirectStandardError "$work\server-error.log" -WindowStyle Hidden -PassThru
    Wait-Http $server "$api/api/public/projects" '"projects"'
    $mobile = Start-Process -FilePath $node -ArgumentList @('node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5174','--strictPort') -WorkingDirectory "$root\energylink-mobile" -RedirectStandardOutput "$work\mobile.log" -RedirectStandardError "$work\mobile-error.log" -WindowStyle Hidden -PassThru
    Wait-Http $mobile "$web/login" '/src/main.jsx'
    if ($server.HasExited) { throw 'Server stopped during Mobile launch.' }
    $success = $true
    Write-Host "Ready: $web/login    API: $api" -ForegroundColor Green
    if ($moved) { Write-Host "Backup: $backup" }
    Write-Host "Next start: $root\Run-EnergyLink-Live.bat"
    Write-Host "HTTP is ready. Device and notification status depends on your site configuration."
    Start-Sleep -Seconds 2
    Get-Content -LiteralPath "$work\server.log" -Tail 250 | Where-Object { $_ -match '^\[(MQTT|Modbus|Config|Offline Monitor)\]|^\* (Modbus Poller started|Reloaded [0-9]+ devices)' } | Select-Object -Last 12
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
    if (!$success) { Write-Warning "Startup did not complete. Logs: $work" }
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}
