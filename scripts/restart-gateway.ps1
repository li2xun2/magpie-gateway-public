# 重启 magpie（网关 + 网页版界面），保持原有拓扑
#
# 为什么需要这个脚本：
#   1) `magpie web` 和 `magpie serve` 是**同一个可执行文件**的两个子命令。
#      用 `Get-Process -Name 'magpie-windows-amd64' | Stop-Process` 会把两者一起杀，
#      网页版界面就消失了（2026-12-12 踩过）。
#   2) 只杀 serve 而不杀 web 也不行：serve 一停，web 会立刻接管 3425 成为网关，
#      之后关掉网页就连网关一起停了。
#   所以正确做法是**两个都重启，且顺序固定：先 serve（拥有网关），后 web（只读页面）**。
#
# 用法：
#   .\scripts\restart-gateway.ps1
#   .\scripts\restart-gateway.ps1 -Exe 'D:\path\magpie-windows-amd64.exe' -WebKey 'my-web-key'
#
# 重启后网页版需要手动刷新一次；地址因为固定了 MAGPIE_WEB_KEY 而保持不变。

param(
  [string]$Exe = (Join-Path $env:LOCALAPPDATA 'Programs\magpie\magpie.exe'),
  [string]$WebKey = $env:MAGPIE_WEB_KEY,
  [int]$TimeoutSeconds = 30
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path $Exe)) {
  throw "找不到 magpie 可执行文件：$Exe（用 -Exe 指定）"
}
if (-not $WebKey) { $WebKey = '<MAGPIE_WEB_KEY>' }

function Wait-Http {
  param([string]$Url, [int]$Seconds)
  $deadline = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 500
    try {
      if ((Invoke-WebRequest $Url -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200) { return $true }
    } catch {}
  }
  return $false
}

# 1) 停掉所有 magpie 进程（serve + web 都停，避免 web 抢走网关）
$exeName = [System.IO.Path]::GetFileName($Exe)
$procs = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq $exeName }
foreach ($p in $procs) {
  Write-Host "停止 magpie 进程 PID $($p.ProcessId)"
  Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
}
if (-not $procs) { Write-Host "没有正在运行的 magpie 进程" }
Start-Sleep -Seconds 2

# 2) 先起 serve：它拥有网关（3425）
# 输出重定向到文件：不重定向的话子进程会继承调用方的 stdout，
# 被脚本或工具调用时会一直等这个句柄关闭（表现为「脚本跑完了却不返回」）
$serveOut = Join-Path $env:TEMP 'magpie-serve-out.txt'
$serveErr = Join-Path $env:TEMP 'magpie-serve-err.txt'
Remove-Item $serveOut, $serveErr -Force -ErrorAction SilentlyContinue
Start-Process -FilePath $Exe -ArgumentList 'serve' -WorkingDirectory $env:USERPROFILE `
  -RedirectStandardOutput $serveOut -RedirectStandardError $serveErr -WindowStyle Hidden
if (-not (Wait-Http -Url 'http://127.0.0.1:3425/' -Seconds $TimeoutSeconds)) {
  Write-Error "网关在 $TimeoutSeconds 秒内没有就绪，检查 $env:USERPROFILE\.config\magpie 或手动运行 magpie serve"
  exit 1
}
Write-Host "网关就绪" -ForegroundColor Green

# 3) 再起 web：只读页面，监听 3430，不抢网关
$env:MAGPIE_WEB_KEY = $WebKey
$webOut = Join-Path $env:TEMP 'magpie-web-out.txt'
$webErr = Join-Path $env:TEMP 'magpie-web-err.txt'
Remove-Item $webOut, $webErr -Force -ErrorAction SilentlyContinue
Start-Process -FilePath $Exe -ArgumentList 'web', '--no-open' `
  -RedirectStandardOutput $webOut -RedirectStandardError $webErr -WindowStyle Hidden

$webUrl = "http://127.0.0.1:3430/?k=$WebKey"
if (Wait-Http -Url $webUrl -Seconds 15) {
  Write-Host "网页版就绪：$webUrl" -ForegroundColor Green
} else {
  Write-Host "网页版没有起来，可手动运行：magpie web --no-open" -ForegroundColor Yellow
}

# 4) 报告最终拓扑
$status = & $Exe status --json 2>$null | ConvertFrom-Json
$web = Get-NetTCPConnection -LocalPort 3430 -State Listen -ErrorAction SilentlyContinue
Write-Host ""
Write-Host "最终状态："
Write-Host "  网关   $($status.addr)   role=$($status.role)  pid=$($status.pid)"
if ($status.role -ne 'serve') {
  Write-Host "  ⚠ 网关不是由 serve 提供（role=$($status.role)），拓扑不对，请重跑本脚本" -ForegroundColor Yellow
}
Write-Host "  网页   $(if ($web) { "监听 3430，pid=$($web[0].OwningProcess)" } else { '未运行' })"
