$ErrorActionPreference = "SilentlyContinue"

$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptRoot
$RuntimeRoot = Join-Path $RepoRoot "runtime\agent"
$LogRoot = Join-Path $RuntimeRoot "logs"
$PidRoot = Join-Path $RuntimeRoot "pids"

function Get-PidFromFile {
  param([string]$Path)

  if (-not (Test-Path $Path)) {
    return $null
  }

  $raw = (Get-Content -Path $Path | Select-Object -First 1)
  $processIdValue = 0
  if ([int]::TryParse($raw, [ref]$processIdValue)) {
    return $processIdValue
  }

  return $null
}

function Test-ProcessAlive {
  param([Nullable[int]]$ProcessId)

  if (-not $ProcessId) {
    return $false
  }

  try {
    Get-Process -Id $ProcessId -ErrorAction Stop | Out-Null
    return $true
  } catch {
    return $false
  }
}

function Test-HttpOk {
  param([string]$Url)

  try {
    $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
    return ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500)
  } catch {
    return $false
  }
}

function Format-Alive {
  param([Nullable[int]]$ProcessId)

  if (-not $ProcessId) {
    return "sem pid"
  }

  if (Test-ProcessAlive -ProcessId $ProcessId) {
    return "PID $ProcessId ativo"
  }

  return "PID $ProcessId parado"
}

$agentPid = Get-PidFromFile -Path (Join-Path $PidRoot "agent.pid")
$apiPid = Get-PidFromFile -Path (Join-Path $PidRoot "api.pid")
$webPid = Get-PidFromFile -Path (Join-Path $PidRoot "web.pid")

Write-Host "Patri360 Dev Agent"
Write-Host "Repo: $RepoRoot"
Write-Host "Modo: sob demanda pelo chat/desenvolvimento"
Write-Host "Supervisor: $(Format-Alive -ProcessId $agentPid)"
Write-Host "API: $(Format-Alive -ProcessId $apiPid) | health: $(if (Test-HttpOk -Url "http://127.0.0.1:4000/api/health") { "OK" } else { "falhou" })"
Write-Host "Frontend: $(Format-Alive -ProcessId $webPid) | health: $(if (Test-HttpOk -Url "http://127.0.0.1:5174") { "OK" } else { "falhou" })"
Write-Host "Frontend legado 5173: $(if (Test-HttpOk -Url "http://127.0.0.1:5173") { "ativo" } else { "inativo" })"
Write-Host "Logs: $LogRoot"

$agentLog = Join-Path $LogRoot "agent.log"
if (Test-Path $agentLog) {
  Write-Host ""
  Write-Host "Ultimas linhas do agente:"
  Get-Content -Path $agentLog -Tail 12
}
