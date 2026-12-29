#Requires -RunAsAdministrator
<#
  ตั้งให้ Windows รัน "pm2 start" ของ med-cal ทันทีที่เปิดเครื่อง โดยไม่ต้องมีใครล็อกอิน
  รันซ้ำได้ เช่น หลังย้ายโฟลเดอร์หรืออัปเกรด Node.js ดูวิธีใช้ใน docs/production.md
#>
param(
  [string]$AppDir = (Split-Path $PSScriptRoot -Parent),
  [string]$Pm2Dir = "$env:ProgramFiles\pm2",
  [string]$Pm2Home = "$env:ProgramData\pm2",
  [string]$TaskName = "MedCal pm2"
)
$ErrorActionPreference = "Stop"

$node = (Get-Command node.exe).Source
$pm2 = Join-Path $Pm2Dir "node_modules\pm2\bin\pm2"
$ecosystem = Join-Path $AppDir "ecosystem.config.cjs"
foreach ($file in $pm2, $ecosystem, (Join-Path $AppDir ".env"), (Join-Path $AppDir ".next\BUILD_ID")) {
  if (-not (Test-Path $file)) { throw "File not found: $file" }
}

# SID แทนชื่อ เพราะชื่อบัญชีเปลี่ยนตามภาษาของ Windows
$admins = "*S-1-5-32-544"; $system = "*S-1-5-18"; $service = "*S-1-5-19"  # LOCAL SERVICE: สิทธิ์ต่ำ ไม่มีรหัสผ่าน
function Set-Access([string]$Path, [string[]]$Grants) {
  New-Item -ItemType Directory -Force $Path | Out-Null
  icacls $Path /inheritance:r /grant:r "${admins}:(OI)(CI)F" "${system}:(OI)(CI)F" $Grants /Q | Out-Null
  if ($LASTEXITCODE) { throw "icacls failed: $Path" }
}
# .env มีรหัสผ่านฐานข้อมูล ผู้ใช้อื่นบนเครื่องจึงต้องเปิดโฟลเดอร์นี้ไม่ได้ ส่วนแอปเขียนได้เฉพาะที่จำเป็น
Set-Access $AppDir "${service}:(OI)(CI)RX"
Set-Access (Join-Path $AppDir "storage") "${service}:(OI)(CI)M"
Set-Access (Join-Path $AppDir ".next") "${service}:(OI)(CI)M"
Set-Access $Pm2Home "${service}:(OI)(CI)M"

# ให้คำสั่ง pm2 ของผู้ดูแลกับงานตอนเปิดเครื่องใช้ pm2 ชุดเดียวกัน
[Environment]::SetEnvironmentVariable("PM2_HOME", $Pm2Home, "Machine")
$path = [Environment]::GetEnvironmentVariable("Path", "Machine")
if (($path -split ";") -notcontains $Pm2Dir) {
  [Environment]::SetEnvironmentVariable("Path", "$path;$Pm2Dir", "Machine")
}

$action = New-ScheduledTaskAction -Execute $node -WorkingDirectory $AppDir `
  -Argument "`"$pm2`" startOrRestart `"$ecosystem`""
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
Register-ScheduledTask -TaskName $TaskName -Force -Action $action -Settings $settings `
  -Trigger (New-ScheduledTaskTrigger -AtStartup) `
  -Principal (New-ScheduledTaskPrincipal -UserId "S-1-5-19" -LogonType ServiceAccount) `
  -Description "Starts med-cal through pm2 when Windows boots" | Out-Null

Write-Output "Task '$TaskName' registered. Open a new terminal, then run: Start-ScheduledTask '$TaskName'"
