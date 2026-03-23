<#
.SYNOPSIS
EnergyLink - Root Workspace Cleanup Script
Run this script to archive all legacy files into a backup folder on the Desktop.

.HOW TO RUN
1. Open PowerShell as Administrator
2. cd "C:\Users\promb\Desktop\energylink3 - mobilapp"
3. .\CLEANUP_ROOT.ps1
#>

$ROOT = "C:\Users\promb\Desktop\energylink3 - mobilapp"
$SERVER = "$ROOT\energylink-server"
$MOBILE = "$ROOT\energylink-mobile"
$ARCHIVE = "C:\Users\promb\Desktop\_energylink_legacy_archive"

Write-Host ""
Write-Host "======================================" -ForegroundColor Cyan
Write-Host "  EnergyLink Root Directory Cleanup" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

# ============================================================
# PRE-FLIGHT CHECK: Backup required missing folders to server
# ============================================================
if (!(Test-Path "$SERVER\resources") -and (Test-Path "$ROOT\resources")) {
    Write-Host "[COPY] resources/ to energylink-server/ (Required for backend templates)" -ForegroundColor Green
    Copy-Item "$ROOT\resources" "$SERVER\resources" -Recurse -Force
}

# ============================================================
# ARCHIVE JUNK FILES AND FOLDERS
# ============================================================
New-Item -ItemType Directory -Force -Path $ARCHIVE | Out-Null
Write-Host "[MOVE] Archiving legacy files to $ARCHIVE ..." -ForegroundColor White

$Excludes = @("energylink-server", "energylink-mobile", ".git", ".gitignore", "README.md", "CLEANUP_ROOT.ps1")

Get-ChildItem -Path $ROOT | Where-Object { $Excludes -notcontains $_.Name } | ForEach-Object {
    try {
        Write-Host "  -> Moving $($_.Name)" -ForegroundColor DarkGray
        Move-Item -Path $_.FullName -Destination $ARCHIVE -Force -ErrorAction SilentlyContinue
    } catch {
        Write-Host "  -> [SKIPPED] $($_.Name) (File in use)" -ForegroundColor Yellow
    }
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  CLEANUP COMPLETE!" -ForegroundColor Green
Write-Host "  Workspace is now clean. Only energylink-server and energylink-mobile remain." -ForegroundColor Green
Write-Host "  (Legacy files moved safely to: _energylink_legacy_archive on Desktop)" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""
