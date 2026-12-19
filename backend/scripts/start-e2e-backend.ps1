param([switch]$Force)

# Starts the INU CampServe backend for E2E runs against the DEDICATED TEST DATABASE.
$ErrorActionPreference = "Stop"
$repo = "C:\Users\tutma\Desktop\INU CampServe\Injibara_University_Campus_Services_Portal"
$logFile = Join-Path $env:TEMP "campserve-e2e-backend.log"

# --- Validate the target database before anything else ---
$testLine = Get-Content (Join-Path $repo "backend\.env.test") | Where-Object { $_ -match "^TEST_DATABASE_URL=" } | Select-Object -First 1
if (-not $testLine) { Write-Output "ABORT: TEST_DATABASE_URL is not configured."; exit 1 }
$testUrl = ($testLine -split "=", 2)[1].Trim('"')
$dbName = ([uri]$testUrl).AbsolutePath.Trim("/")
if ($dbName -ne "inu_campserve_test_ci") { Write-Output "ABORT: TEST_DATABASE_URL targets '$dbName', expected inu_campserve_test_ci."; exit 1 }
Write-Output "E2E database target verified: $dbName (development database is not used)"

function Get-Listener { Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 }

$listener = Get-Listener
if ($listener) {
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
    Write-Output "Port 4000 is in use by PID $($proc.ProcessId)."
    if (-not $Force) { Write-Output "Refusing to stop it automatically. Re-run with -Force after confirming it is your instance."; exit 1 }
    $ids = @($proc.ProcessId)
    $parent = $proc.ParentProcessId
    for ($i = 0; $i -lt 4 -and $parent; $i++) {
        $pp = Get-CimInstance Win32_Process -Filter "ProcessId=$parent" -ErrorAction SilentlyContinue
        if (-not $pp -or $pp.Name -ne "node.exe") { break }
        $ids += $pp.ProcessId
        $parent = $pp.ParentProcessId
    }
    Stop-Process -Id $ids -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
}
if (Get-Listener) { Write-Output "Port 4000 still occupied; not starting a second instance."; exit 1 }

# Isolated configuration for this process only.
$env:DATABASE_URL = $testUrl
$env:AUTH_RATE_LIMIT_MAX = "1000"
Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm run dev > `"$logFile`" 2>&1" -WorkingDirectory (Join-Path $repo "backend") -WindowStyle Hidden

for ($i = 0; $i -lt 30; $i++) { Start-Sleep -Seconds 1; if (Get-Listener) { break } }
if (-not (Get-Listener)) { Write-Output "Backend did not start. See $logFile"; exit 1 }
$health = try { (Invoke-WebRequest -Uri "http://localhost:4000/health" -UseBasicParsing -TimeoutSec 5).StatusCode } catch { "unreachable" }
Write-Output "E2E backend running against $dbName on port 4000 (health: $health, rate limit raised for this process only)."
