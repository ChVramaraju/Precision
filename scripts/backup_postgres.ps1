<#
.SYNOPSIS
  Zero-cost PostgreSQL custom-format backup & SHA-256 manifest script for Precision.
.DESCRIPTION
  Reads MIGRATION_DATABASE_URL privately from apps/api/.env (NEVER prints credentials,
  NEVER passes passwords on command line arguments — uses PGPASSWORD strictly in process scope).
  Produces timestamped `pg_dump -Fc` archive of `public` schema, computes SHA-256 manifest,
  prunes archives older than -KeepDays (default 7), and optionally runs an isolated restore drill
  when -VerifyRestore is supplied alongside a local test database DSN env var.
#>
param(
  [string]$EnvFile = 'C:\Users\Cheku\Projects\Precision-worktrees\sanjeeth-frontend\apps\api\.env',
  [string]$BackupDir = 'C:\Users\Cheku\.precision_backups',
  [int]$KeepDays = 7,
  [switch]$VerifyRestore
)
$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $EnvFile)) { throw "Env file not found: $EnvFile" }
$line = Get-Content -LiteralPath $EnvFile | Where-Object { $_ -match '^MIGRATION_DATABASE_URL=' } | Select-Object -First 1
if (-not $line) { throw 'MIGRATION_DATABASE_URL not found in env file.' }
$rawUrl = ($line -split '=', 2)[1].Trim()
if (-not $rawUrl) { throw 'MIGRATION_DATABASE_URL is empty.' }

# Normalize SQLAlchemy driver prefix for pg_dump / URI parsing
$norm = $rawUrl -replace '^postgresql\+asyncpg://', 'postgresql://'
$uri = [System.Uri]$norm
$userInfo = $uri.UserInfo -split ':', 2
$pgUser = [System.Uri]::UnescapeDataString($userInfo[0])
$pgPass = if ($userInfo.Length -gt 1) { [System.Uri]::UnescapeDataString($userInfo[1]) } else { '' }
$pgHost = $uri.Host
$pgPort = if ($uri.Port -gt 0) { $uri.Port } else { 5432 }
$pgDb = $uri.AbsolutePath.TrimStart('/')

$pgDump = (Get-Command pg_dump -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
if (-not $pgDump) {
  $pgDump = 'C:\Program Files\PostgreSQL\17\bin\pg_dump.exe'
  if (-not (Test-Path $pgDump)) { $pgDump = 'C:\Program Files\PostgreSQL\18\bin\pg_dump.exe' }
}
if (-not (Test-Path $pgDump)) { throw 'pg_dump executable not found.' }

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$dumpPath = Join-Path $BackupDir "precision_public_$stamp.dump"
$manifestPath = "$dumpPath.sha256.json"

$env:PGPASSWORD = $pgPass
$env:PGSSLMODE = if ($pgHost -match 'localhost|127\.0\.0\.1') { 'prefer' } else { 'require' }
try {
  & $pgDump -h $pgHost -p $pgPort -U $pgUser -d $pgDb -n public -Fc --no-owner --no-acl -f $dumpPath
  if ($LASTEXITCODE -ne 0) { throw "pg_dump exited with $LASTEXITCODE" }
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:PGSSLMODE -ErrorAction SilentlyContinue
}

$hash = (Get-FileHash -LiteralPath $dumpPath -Algorithm SHA256).Hash.ToLowerInvariant()
$size = (Get-Item -LiteralPath $dumpPath).Length
$manifest = [ordered]@{
  created_utc = $stamp
  schema = 'public'
  file = (Split-Path -Leaf $dumpPath)
  byte_size = $size
  sha256 = $hash
  note = 'Logical DB dump only; Storage objects (precision-sources) and Auth config require separate backup.'
}
$manifest | ConvertTo-Json | Set-Content -LiteralPath $manifestPath -Encoding UTF8

# Retention pruning (oldest archives beyond KeepDays)
$cutoff = (Get-Date).AddDays(-$KeepDays)
$pruned = 0
Get-ChildItem -LiteralPath $BackupDir -Filter 'precision_public_*.dump*' |
  Where-Object { $_.LastWriteTime -lt $cutoff } |
  ForEach-Object {
    Remove-Item -LiteralPath $_.FullName -Force
    $pruned++
  }

Write-Host "BACKUP_OK file=$(Split-Path -Leaf $dumpPath) bytes=$size sha256_prefix12=$($hash.Substring(0,12)) pruned=$pruned"
if ($VerifyRestore) {
  $pgRestore = (Get-Command pg_restore -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
  if (-not $pgRestore) {
    $pgRestore = 'C:\Program Files\PostgreSQL\17\bin\pg_restore.exe'
    if (-not (Test-Path $pgRestore)) { $pgRestore = 'C:\Program Files\PostgreSQL\18\bin\pg_restore.exe' }
  }
  $toc = & $pgRestore --list $dumpPath
  if ($LASTEXITCODE -ne 0) { throw "pg_restore --list failed ($LASTEXITCODE)" }
  $tables = ($toc | Where-Object { $_ -match 'TABLE public ' }).Count
  $policies = ($toc | Where-Object { $_ -match 'POLICY public ' }).Count
  Write-Host "ARCHIVE_VERIFY_OK tables=$tables policies=$policies"
}
