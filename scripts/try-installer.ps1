# Installs the Windows app as a person would, uses it, then removes it. Made for CI.
$ErrorActionPreference = "Stop"
$name = "Beyond Worship"
$programs = "$env:LOCALAPPDATA\Programs"
$installer = Get-ChildItem "apps/desktop/dist/*-windows-x64-unsigned.exe" | Select-Object -First 1

Start-Process $installer.FullName -ArgumentList "/S" -Wait
$program = Get-ChildItem $programs -Recurse -Filter "$name.exe" | Select-Object -First 1
if (-not $program) { throw "The installer did not install $name.exe" }
Write-Host "Installed: $($program.FullName)"

$env:BTH_PROGRAM = $program.FullName
pnpm --filter "@bth/desktop" exec playwright test --project=installed
if ($LASTEXITCODE -ne 0) { throw "The installed app does not work" }

Start-Process "$($program.DirectoryName)\Uninstall $name.exe" -ArgumentList "/S" -Wait
$until = (Get-Date).AddSeconds(30)
while ((Test-Path $program.FullName) -and (Get-Date) -lt $until) { Start-Sleep 1 }
if (Test-Path $program.FullName) { throw "The uninstaller left the program behind" }
Write-Host "Removed"
