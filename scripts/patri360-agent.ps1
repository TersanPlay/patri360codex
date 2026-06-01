param(
  [int]$ApiPort = 4000,
  [int]$WebPort = 5174,
  [int]$LegacyWebPort = 5173,
  [string]$WebHost = "127.0.0.1",
  [int]$IntervalSeconds = 10,
  [switch]$Once,
  [switch]$Restart,
  [switch]$Stop,
  [switch]$Force,
  [switch]$KillPorts
)

$ErrorActionPreference = "Stop"

$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptRoot
$RuntimeRoot = Join-Path $RepoRoot "runtime\agent"
$LogRoot = Join-Path $RuntimeRoot "logs"
$PidRoot = Join-Path $RuntimeRoot "pids"

New-Item -ItemType Directory -Force -Path $LogRoot, $PidRoot | Out-Null

$AgentPidFile = Join-Path $PidRoot "agent.pid"
$ApiPidFile = Join-Path $PidRoot "api.pid"
$WebPidFile = Join-Path $PidRoot "web.pid"
$AgentLog = Join-Path $LogRoot "agent.log"
$ApiLog = Join-Path $LogRoot "api.log"
$WebLog = Join-Path $LogRoot "web.log"
$DbPath = Join-Path $RepoRoot "apps\api\prisma\dev.db"
$DatabaseUrl = "file:" + (($DbPath -replace "\\", "/"))
$WebOrigin = "http://localhost:$WebPort"

function Write-AgentLog {
  param(
    [string]$Message,
    [string]$Level = "INFO"
  )

  $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  $line = "[$timestamp] [$Level] $Message"
  Add-Content -Path $AgentLog -Value $line
  Write-Host $line
}

function Get-PidFromFile {
  param([string]$Path)

  if (-not (Test-Path $Path)) {
    return $null
  }

  $raw = (Get-Content -Path $Path -ErrorAction SilentlyContinue | Select-Object -First 1)
  $processIdValue = 0
  if ([int]::TryParse($raw, [ref]$processIdValue)) {
    return $processIdValue
  }

  return $null
}

function Test-ProcessAlive {
  param([int]$ProcessId)

  try {
    Get-Process -Id $ProcessId -ErrorAction Stop | Out-Null
    return $true
  } catch {
    return $false
  }
}

function Get-ProcessInfo {
  param([int]$ProcessId)

  try {
    return Get-CimInstance Win32_Process -Filter "ProcessId = $ProcessId" -ErrorAction Stop
  } catch {
    return $null
  }
}

function Stop-ProcessTree {
  param([int]$ProcessId)

  try {
    $children = @(Get-CimInstance Win32_Process -Filter "ParentProcessId = $ProcessId" -ErrorAction SilentlyContinue)
    foreach ($child in $children) {
      Stop-ProcessTree -ProcessId ([int]$child.ProcessId)
    }

    if (Test-ProcessAlive -ProcessId $ProcessId) {
      Stop-Process -Id $ProcessId -Force -ErrorAction SilentlyContinue
    }
  } catch {
    Write-AgentLog "Falha ao encerrar arvore de processo ${ProcessId}: $($_.Exception.Message)" "WARN"
  }
}

function Test-OwnedByRepo {
  param([int]$ProcessId)

  $processInfo = Get-ProcessInfo -ProcessId $ProcessId
  if (-not $processInfo) {
    return $false
  }

  $repoWindows = $RepoRoot.ToLowerInvariant()
  $repoUnix = ($RepoRoot -replace "\\", "/").ToLowerInvariant()
  $rawLine = [string]::Concat($processInfo.CommandLine, " ", $processInfo.ExecutablePath)
  $line = $rawLine.ToLowerInvariant()

  return (
    $line.Contains($repoWindows) -or
    $line.Contains($repoUnix) -or
    $line.Contains("@patrimonio360") -or
    $line.Contains("patrimonio360")
  )
}

function Stop-ManagedService {
  param(
    [string]$Name,
    [string]$PidFile
  )

  $storedProcessId = Get-PidFromFile -Path $PidFile
  if ($storedProcessId -and (Test-ProcessAlive -ProcessId $storedProcessId)) {
    Write-AgentLog "Encerrando $Name gerenciado pelo agente. PID supervisor: $storedProcessId"
    Stop-ProcessTree -ProcessId $storedProcessId
  }

  Remove-Item -Path $PidFile -ErrorAction SilentlyContinue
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

function Get-PortOwnerPid {
  param([int]$Port)

  try {
    $lines = @(netstat -ano -p tcp | Select-String -Pattern "LISTENING")
    foreach ($line in $lines) {
      if ($line.Line -match "^\s*TCP\s+\S+:$Port\s+\S+\s+LISTENING\s+(\d+)\s*$") {
        return [int]$matches[1]
      }
    }
  } catch {
    return $null
  }

  return $null
}

function Stop-PortOwner {
  param(
    [string]$Name,
    [int]$Port
  )

  $portOwner = Get-PortOwnerPid -Port $Port
  if (-not $portOwner) {
    return
  }

  if ($KillPorts -or (Test-OwnedByRepo -ProcessId $portOwner)) {
    Write-AgentLog "Encerrando $Name antigo na porta $Port. PID: $portOwner"
    Stop-ProcessTree -ProcessId $portOwner
    return
  }

  Write-AgentLog "$Name na porta $Port pertence ao PID $portOwner e nao foi encerrado sem -KillPorts." "WARN"
}

function Wait-PortFree {
  param([int]$Port)

  for ($i = 0; $i -lt 20; $i++) {
    if (-not (Get-PortOwnerPid -Port $Port)) {
      return $true
    }
    Start-Sleep -Milliseconds 500
  }

  return $false
}

function Wait-Health {
  param(
    [string]$Name,
    [string]$Url,
    [int]$Seconds = 35
  )

  for ($i = 0; $i -lt $Seconds; $i++) {
    if (Test-HttpOk -Url $Url) {
      Write-AgentLog "$Name respondeu em $Url."
      return $true
    }

    Start-Sleep -Seconds 1
  }

  Write-AgentLog "$Name nao respondeu em $Url apos ${Seconds}s." "WARN"
  return $false
}

function Test-Preflight {
  if (-not (Test-Path (Join-Path $RepoRoot "node_modules"))) {
    Write-AgentLog "Dependencias nao encontradas. Execute npm install ou npm run setup antes do agente." "ERROR"
    return $false
  }

  return $true
}

function Start-ManagedCommand {
  param(
    [string]$Name,
    [string]$Command,
    [string]$PidFile,
    [string]$ServiceLog
  )

  Add-Content -Path $ServiceLog -Value ""
  Add-Content -Path $ServiceLog -Value "===== $Name iniciado pelo Patri360 Agent em $(Get-Date -Format "yyyy-MM-dd HH:mm:ss") ====="

  $process = Start-Process `
    -FilePath "cmd.exe" `
    -ArgumentList @("/d", "/c", $Command) `
    -WorkingDirectory $RepoRoot `
    -WindowStyle Hidden `
    -PassThru

  Set-Content -Path $PidFile -Value $process.Id -Encoding ascii
  Write-AgentLog "$Name iniciado. PID supervisor: $($process.Id)"
}

function Start-Api {
  $command = "set `"DATABASE_URL=$DatabaseUrl`" && set `"PORT=$ApiPort`" && set `"WEB_ORIGIN=$WebOrigin`" && npm run dev -w @patrimonio360/api >> `"$ApiLog`" 2>&1"
  Start-ManagedCommand -Name "API" -Command $command -PidFile $ApiPidFile -ServiceLog $ApiLog
}

function Start-Web {
  $command = "npm run dev -w @patrimonio360/web -- --host $WebHost --port $WebPort >> `"$WebLog`" 2>&1"
  Start-ManagedCommand -Name "Frontend" -Command $command -PidFile $WebPidFile -ServiceLog $WebLog
}

function Ensure-Service {
  param(
    [string]$Name,
    [string]$HealthUrl,
    [int]$Port,
    [string]$PidFile,
    [scriptblock]$Starter
  )

  if (Test-HttpOk -Url $HealthUrl) {
    return
  }

  Write-AgentLog "$Name nao respondeu em $HealthUrl. Verificando reinicio." "WARN"
  Stop-ManagedService -Name $Name -PidFile $PidFile
  Stop-PortOwner -Name $Name -Port $Port

  if (-not (Wait-PortFree -Port $Port)) {
    Write-AgentLog "$Name nao foi iniciado porque a porta $Port continuou ocupada." "WARN"
    return
  }

  & $Starter
}

function Restart-DevelopmentServices {
  Write-AgentLog "Reinicio sob demanda solicitado pelo chat/desenvolvimento."

  Stop-ManagedService -Name "API" -PidFile $ApiPidFile
  Stop-ManagedService -Name "Frontend" -PidFile $WebPidFile
  Stop-PortOwner -Name "API" -Port $ApiPort
  Stop-PortOwner -Name "Frontend" -Port $WebPort
  if ($LegacyWebPort -ne $WebPort) {
    Stop-PortOwner -Name "Frontend legado" -Port $LegacyWebPort
  }

  Wait-PortFree -Port $ApiPort | Out-Null
  Wait-PortFree -Port $WebPort | Out-Null
  if ($LegacyWebPort -ne $WebPort) {
    Wait-PortFree -Port $LegacyWebPort | Out-Null
  }

  if (-not (Test-Preflight)) {
    exit 1
  }

  Start-Api
  Start-Web

  $apiOk = Wait-Health -Name "API" -Url "http://127.0.0.1:$ApiPort/api/health"
  $webOk = Wait-Health -Name "Frontend" -Url "http://127.0.0.1:$WebPort"

  if (-not ($apiOk -and $webOk)) {
    exit 1
  }
}

if ($Stop) {
  Write-AgentLog "Solicitado stop do Patri360 Agent."
  Stop-ManagedService -Name "API" -PidFile $ApiPidFile
  Stop-ManagedService -Name "Frontend" -PidFile $WebPidFile

  if ($KillPorts) {
    Stop-PortOwner -Name "API" -Port $ApiPort
    Stop-PortOwner -Name "Frontend" -Port $WebPort
    if ($LegacyWebPort -ne $WebPort) {
      Stop-PortOwner -Name "Frontend legado" -Port $LegacyWebPort
    }
  }

  Remove-Item -Path $AgentPidFile -ErrorAction SilentlyContinue
  Write-AgentLog "Servicos gerenciados encerrados."
  exit 0
}

if ($Restart) {
  Restart-DevelopmentServices
  Write-AgentLog "Reinicio sob demanda concluido."
  exit 0
}

if (-not $Once) {
  $existingAgentPid = Get-PidFromFile -Path $AgentPidFile
  if ($existingAgentPid -and $existingAgentPid -ne $PID -and (Test-ProcessAlive -ProcessId $existingAgentPid)) {
    if ($Force) {
      Write-AgentLog "Agente anterior encontrado no PID $existingAgentPid. Encerrando por Force." "WARN"
      Stop-ProcessTree -ProcessId $existingAgentPid
    } else {
      Write-AgentLog "Patri360 Agent ja esta em execucao no PID $existingAgentPid. Use -Force para reiniciar." "WARN"
      exit 0
    }
  }

  Set-Content -Path $AgentPidFile -Value $PID -Encoding ascii
}

Write-AgentLog "Patri360 Agent iniciado. API=$ApiPort, Web=$WebPort, intervalo=${IntervalSeconds}s."

if (-not (Test-Preflight)) {
  exit 1
}

do {
  Ensure-Service `
    -Name "API" `
    -HealthUrl "http://127.0.0.1:$ApiPort/api/health" `
    -Port $ApiPort `
    -PidFile $ApiPidFile `
    -Starter { Start-Api }

  Ensure-Service `
    -Name "Frontend" `
    -HealthUrl "http://127.0.0.1:$WebPort" `
    -Port $WebPort `
    -PidFile $WebPidFile `
    -Starter { Start-Web }

  if ($Once) {
    Write-AgentLog "Verificacao unica concluida."
    break
  }

  Start-Sleep -Seconds $IntervalSeconds
} while ($true)
