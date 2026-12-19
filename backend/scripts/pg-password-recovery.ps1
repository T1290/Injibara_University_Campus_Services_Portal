$ErrorActionPreference = "Stop"
$data = "C:\Program Files\PostgreSQL\19\data"
$hba = Join-Path $data "pg_hba.conf"
$backupDir = "C:\Users\tutma\Desktop\INU CampServe\backups"
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backup = Join-Path $backupDir "pg_hba.conf.backup-$stamp"
$psql = "C:\Program Files\PostgreSQL\19\bin\psql.exe"
$pgctl = "C:\Program Files\PostgreSQL\19\bin\pg_ctl.exe"
$service = "postgresql-x64-19"
$repo = "C:\Users\tutma\Desktop\INU CampServe\Injibara_University_Campus_Services_Portal\backend"

if (-not (Test-Path $psql)) { Write-Output "psql not found"; exit 1 }

# --- 1. Generate the password BEFORE touching authentication configuration ---
# RandomNumberGenerator.Create() + instance GetBytes(byte[]) works on both
# Windows PowerShell 5.1 (.NET Framework) and PowerShell 7+ (.NET Core).
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $bytes = New-Object byte[] 24
    $rng.GetBytes($bytes)
    $pw = [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_').TrimEnd('=')
} finally {
    $rng.Dispose()
}
if (-not $pw -or $pw.Length -lt 20) { Write-Output "Password generation failed; aborting before any change."; exit 1 }
$encodedPw = [Uri]::EscapeDataString($pw)  # identity for base64url; safe for any charset
Write-Output "Secure password generated in memory (never displayed)."

# --- 2. Backup and controlled trust window ---
$original = Get-Content $hba -Raw
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
Copy-Item $hba $backup -Force
Write-Output "pg_hba.conf backed up to $backup"

$modified = $false
$resetSucceeded = $false
try {
    $trust = "host    inu_campserve    postgres    127.0.0.1/32    trust`r`n"
    [IO.File]::WriteAllText($hba, $trust + $original)
    $modified = $true
    Write-Output "Temporary loopback-only trust rule added (database inu_campserve, role postgres, 127.0.0.1)."

    & $pgctl reload -D $data 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Output "pg_ctl reload unavailable; restarting the service instead."
        Restart-Service -Name $service -Force
    }
    Start-Sleep -Seconds 3

    $check = & $psql -h 127.0.0.1 -p 5432 -U postgres -d inu_campserve -t -A -c "SELECT current_database() || '|' || current_user || '|' || inet_server_port();" 2>&1
    Write-Output "Trust-window connection: $check"

    if ("$check" -match "inu_campserve\|postgres\|5432") {
        # --- 3. Set the password (only after successful generation) ---
        $sql = "ALTER ROLE postgres WITH PASSWORD '$pw';"
        $sql | & $psql -h 127.0.0.1 -p 5432 -U postgres -d inu_campserve -v ON_ERROR_STOP=1 -q 2>&1 | Out-Null
        if ($LASTEXITCODE -ne 0) {
            Write-Output "ALTER ROLE failed with exit code $LASTEXITCODE; environment files were not changed."
        } else {
            Write-Output "Password updated for role postgres (value never displayed)."
            $resetSucceeded = $true

            # --- 4. Update environment files without printing the credential ---
            foreach ($file in @("$repo\.env", "$repo\.env.test", "$repo\backend.env")) {
                if (-not (Test-Path $file)) { continue }
                $lines = Get-Content $file
                $out = foreach ($line in $lines) {
                    if ($line -match '^(DATABASE_URL|TEST_DATABASE_URL)=') {
                        $key = $matches[1]
                        $value = ($line -split '=', 2)[1].Trim('"')
                        $schemeEnd = $value.IndexOf('://') + 3
                        $colon = $value.IndexOf(':', $schemeEnd)
                        $at = $value.IndexOf('@', $schemeEnd)
                        if ($colon -gt $schemeEnd -and $at -gt $colon) {
                            "$key=`"$($value.Substring(0, $colon + 1))$encodedPw$($value.Substring($at))`""
                            continue
                        }
                    }
                    $line
                }
                [IO.File]::WriteAllLines($file, @($out))
                Write-Output "Updated credential in $(Split-Path $file -Leaf)."
            }
        }
    } else {
        Write-Output "Trust-window connection did not succeed; password was not changed."
    }
} finally {
    # --- 5. Guaranteed restore of the original SCRAM configuration ---
    if ($modified) {
        [IO.File]::WriteAllText($hba, $original)
        try {
            & $pgctl reload -D $data 2>&1 | Out-Null
            if ($LASTEXITCODE -ne 0) { Restart-Service -Name $service -Force }
        } catch {
            Write-Output "Reload after restore failed: $($_.Exception.Message). Restart PostgreSQL manually."
        }
        Start-Sleep -Seconds 3
        $remaining = @(Get-Content $hba | Where-Object { $_ -match '\btrust\b' -and -not $_.StartsWith('#') })
        Write-Output "pg_hba.conf restored to the original SCRAM configuration (temporary trust rules remaining: $($remaining.Count))."
    }
}

# --- 6. Verify authentication with the NEW credential (never printed) ---
if ($resetSucceeded) {
    $env:PGPASSWORD = $pw
    try {
        $verify = & $psql -h 127.0.0.1 -p 5432 -U postgres -d inu_campserve -t -A -c "SELECT current_database() || '|' || current_user || '|' || inet_server_port();" 2>&1
    } finally {
        Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
    }
    Write-Output "Post-restore authentication with the new credential: $verify"
    if ("$verify" -match "inu_campserve\|postgres\|5432") {
        Write-Output "RESULT: password reset verified - PostgreSQL now accepts the new credential."
    } else {
        Write-Output "RESULT: reset could not be verified - check the service state before retrying."
    }
} else {
    Write-Output "RESULT: no password change was made."
}
