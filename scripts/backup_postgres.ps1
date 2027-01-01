<#
.SYNOPSIS
  PostgreSQL custom-format backup & SHA-256 manifest script for Precision.
.DESCRIPTION
  Reads MIGRATION_DATABASE_URL privately from apps/api/.env (NEVER prints credentials,
  NEVER passes passwords on command line arguments - uses PGPASSWORD strictly in process scope).
  Produces timestamped `pg_dump -Fc` archive of `public` schema, computes SHA-256 manifest,
  prunes archives older than -KeepDays (default 7), and optionally captures a paired
  `auth.users` data-only archive (-IncludeAuthUsers) so cross-schema foreign keys
  (e.g. fk_auth_audit_auth_users) restore in a single strict pass without disabling triggers.
  When -IncludeAuthUsers is enabled, encrypt the output directory/archives before off-host upload
  because auth.users contains email addresses and hashed identity metadata.
#>
param(
  [string]$EnvFile = '',
  [string]$BackupDir = 'C:\Users\Cheku\.precision_backups',
  [int]$KeepDays = 7,
  [switch]$IncludeAuthUsers,
  [switch]$VerifyRestore
)
$ErrorActionPreference = 'Stop'

if (-not $EnvFile) {
  $repoRoot = Split-Path -Parent $PSScriptRoot
  $EnvFile = Join-Path $repoRoot 'apps\api\.env'
}

if (-not (Test-Path -LiteralPath $EnvFile)) { throw "Env file not found: $EnvFile" }
$line = Get-Content -LiteralPath $EnvFile | Where-Object { $_ -match '^MIGRATION_DATABASE_URL=' } | Select-Object -First 1
if (-not $line) { throw 'MIGRATION_DATABASE_URL not found in env file.' }
$rawUrl = ($line -split '=', 2)[1].Trim()
if (-not $rawUrl) { throw 'MIGRATION_DATABASE_URL is empty.' }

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
  $pgDump = 'C:\Program Files\PostgreSQL\18\bin\pg_dump.exe'
  if (-not (Test-Path $pgDump)) { $pgDump = 'C:\Program Files\PostgreSQL\17\bin\pg_dump.exe' }
}
if (-not (Test-Path $pgDump)) { throw 'pg_dump executable not found.' }

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$dumpPath = Join-Path $BackupDir "precision_public_$stamp.dump"
$authDumpPath = Join-Path $BackupDir "precision_auth_users_$stamp.dump"
$manifestPath = "$dumpPath.sha256.json"

$env:PGPASSWORD = $pgPass
$env:PGSSLMODE = if ($pgHost -match 'localhost|127\.0\.0\.1') { 'prefer' } else { 'require' }
try {
  if ($IncludeAuthUsers) {
    & $pgDump -h $pgHost -p $pgPort -U $pgUser -d $pgDb -t auth.users --data-only -Fc --no-owner --no-acl -f $authDumpPath
    if ($LASTEXITCODE -ne 0) { throw "pg_dump (auth.users) exited with $LASTEXITCODE" }
  }
  & $pgDump -h $pgHost -p $pgPort -U $pgUser -d $pgDb -n public -Fc --no-owner --no-acl -f $dumpPath
  if ($LASTEXITCODE -ne 0) { throw "pg_dump (public) exited with $LASTEXITCODE" }
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:PGSSLMODE -ErrorAction SilentlyContinue
}

$hash = (Get-FileHash -LiteralPath $dumpPath -Algorithm SHA256).Hash.ToLowerInvariant()
$size = (Get-Item -LiteralPath $dumpPath).Length
$authEntry = $null
if ($IncludeAuthUsers) {
  $authHash = (Get-FileHash -LiteralPath $authDumpPath -Algorithm SHA256).Hash.ToLowerInvariant()
  $authSize = (Get-Item -LiteralPath $authDumpPath).Length
  $authEntry = [ordered]@{
    file = (Split-Path -Leaf $authDumpPath)
    byte_size = $authSize
    sha256 = $authHash
    sensitive_pii = $true
  }
}

$manifest = [ordered]@{
  created_utc = $stamp
  schema = 'public'
  file = (Split-Path -Leaf $dumpPath)
  byte_size = $size
  sha256 = $hash
  paired_auth_users = $authEntry
  encryption_note = 'Encrypt archives (age/GPG/KMS) before uploading to off-host storage; Storage objects (precision-sources) require separate replication.'
}
$manifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $manifestPath -Encoding UTF8

# Retention pruning (oldest archives beyond KeepDays)
$cutoff = (Get-Date).AddDays(-$KeepDays)
$pruned = 0
Get-ChildItem -LiteralPath $BackupDir -Filter 'precision_*.dump*' |
  Where-Object { $_.LastWriteTime -lt $cutoff } |
  ForEach-Object {
    Remove-Item -LiteralPath $_.FullName -Force
    $pruned++
  }

Write-Host "BACKUP_OK file=$(Split-Path -Leaf $dumpPath) bytes=$size sha256_prefix12=$($hash.Substring(0,12)) auth_users_paired=$([bool]$IncludeAuthUsers) pruned=$pruned"
if ($IncludeAuthUsers) {
  Write-Host 'SECURITY_NOTICE: auth.users archive contains sensitive identity metadata; encrypt before off-host storage.'
}
if ($VerifyRestore) {
  $pgRestore = (Get-Command pg_restore -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
  if (-not $pgRestore) {
    $pgRestore = 'C:\Program Files\PostgreSQL\18\bin\pg_restore.exe'
    if (-not (Test-Path $pgRestore)) { $pgRestore = 'C:\Program Files\PostgreSQL\17\bin\pg_restore.exe' }
  }
  $toc = & $pgRestore --list $dumpPath
  if ($LASTEXITCODE -ne 0) { throw "pg_restore --list failed ($LASTEXITCODE)" }
  $tables = ($toc | Where-Object { $_ -match 'TABLE public ' }).Count
  $policies = ($toc | Where-Object { $_ -match 'POLICY public ' }).Count
  Write-Host "ARCHIVE_VERIFY_OK tables=$tables policies=$policies (TOC check only; run isolated DB drill quarterly)"
}
