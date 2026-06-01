param(
  [switch]$SelfTest
)

$ErrorActionPreference = "Stop"

$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptRoot
$EnvPath = Join-Path $RepoRoot "apps\api\.env"
$ApiLoginUrl = "http://127.0.0.1:4000/api/auth/login"
$KnownEnvOrder = @(
  "DATABASE_URL",
  "PORT",
  "WEB_ORIGIN",
  "JWT_SECRET",
  "SEED_TENANT_NAME",
  "SEED_TENANT_DOCUMENT",
  "SEED_ADMIN_NAME",
  "SEED_ADMIN_EMAIL",
  "SEED_ADMIN_PASSWORD",
  "SEED_ADMIN_POSITION",
  "SEED_ADMIN_ROTATE_PASSWORD",
  "SEED_BCRYPT_ROUNDS",
  "PROVISION_TENANT_NAME",
  "PROVISION_TENANT_DOCUMENT",
  "PROVISION_USER_NAME",
  "PROVISION_USER_EMAIL",
  "PROVISION_USER_PASSWORD",
  "PROVISION_USER_POSITION",
  "PROVISION_USER_ROLE",
  "PROVISION_BCRYPT_ROUNDS",
  "ALLOW_MOCK_DATA_PURGE"
)

function Write-Step {
  param([string]$Message)
  Write-Host ""
  Write-Host "==> $Message"
}

function ConvertFrom-SecureStringPlain {
  param([securestring]$Value)

  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  }
}

function Normalize-Digits {
  param([string]$Value)
  return ($Value -replace "\D", "")
}

function Test-Cnpj {
  param([string]$Value)

  $digits = Normalize-Digits $Value
  if ($digits.Length -ne 14) {
    return $false
  }
  if ($digits -match "^(\d)\1{13}$") {
    return $false
  }

  $weights1 = @(5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2)
  $weights2 = @(6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2)

  function Get-CheckDigit {
    param([int[]]$Weights, [int]$Length)
    $sum = 0
    for ($i = 0; $i -lt $Length; $i++) {
      $sum += [int]::Parse($digits[$i]) * $Weights[$i]
    }
    $rest = $sum % 11
    if ($rest -lt 2) {
      return 0
    }
    return 11 - $rest
  }

  return ((Get-CheckDigit -Weights $weights1 -Length 12) -eq [int]::Parse($digits[12]) -and
    (Get-CheckDigit -Weights $weights2 -Length 13) -eq [int]::Parse($digits[13]))
}

function Assert-Document {
  param([string]$Document)

  $digits = Normalize-Digits $Document
  if ([string]::IsNullOrWhiteSpace($Document) -or $digits.Length -lt 11) {
    throw "Documento/CNPJ obrigatorio e deve conter pelo menos 11 digitos."
  }
  if ($digits -match "^0+$" -or $digits -match "^0{8,}") {
    throw "Documento/CNPJ parece placeholder e foi recusado pela politica Zero Mock."
  }
  if ($Document.Trim() -eq "00.000.000/0001-00" -or $Document.Trim() -eq "00.000.000/0001-01") {
    throw "Documento/CNPJ parece placeholder e foi recusado pela politica Zero Mock."
  }
  if ($digits.Length -eq 14 -and -not (Test-Cnpj $digits)) {
    throw "CNPJ invalido: os digitos verificadores nao conferem."
  }
}

function Assert-Email {
  param([string]$Email)

  $normalized = $Email.Trim().ToLowerInvariant()
  if ($normalized -notmatch "^[^@\s]+@[^@\s]+\.[^@\s]+$") {
    throw "Email institucional invalido."
  }

  foreach ($fragment in @(".local", "patri360.local", "teste", "demo", "mock", "example")) {
    if ($normalized.Contains($fragment)) {
      throw "Email parece local, teste ou demonstracao e foi recusado."
    }
  }
}

function Assert-Role {
  param([string]$Role)

  if (@("ADMIN", "GESTOR", "USUARIO") -notcontains $Role.ToUpperInvariant()) {
    throw "Tipo de usuario deve ser ADMIN, GESTOR ou USUARIO."
  }
}

function Assert-StrongPassword {
  param([string]$Password)

  $failures = @()
  if ($Password.Length -lt 14) { $failures += "minimo de 14 caracteres" }
  if ($Password -notmatch "[A-Z]") { $failures += "letra maiuscula" }
  if ($Password -notmatch "[a-z]") { $failures += "letra minuscula" }
  if ($Password -notmatch "\d") { $failures += "numero" }
  if ($Password -notmatch "[^A-Za-z0-9]") { $failures += "caractere especial" }
  if ($Password -match "\s") { $failures += "sem espacos" }
  if ($Password.Contains('"') -or $Password.Contains("`n") -or $Password.Contains("`r")) {
    $failures += "sem aspas duplas ou quebra de linha"
  }

  $known = @("admin123!", "gestor123!", "usuario123!", "password", "senha123", "123456", "patrimonio360", "patri360")
  if ($known -contains $Password.Trim().ToLowerInvariant()) {
    $failures += "nao usar senha padrao conhecida"
  }

  if ($failures.Count) {
    throw "Senha fora da politica: $($failures -join ', ')."
  }
}

function Read-RequiredText {
  param(
    [string]$Label,
    [scriptblock]$Validator
  )

  while ($true) {
    $value = (Read-Host $Label).Trim()
    try {
      if ([string]::IsNullOrWhiteSpace($value)) {
        throw "$Label e obrigatorio."
      }
      if ($Validator) {
        & $Validator $value
      }
      return $value
    } catch {
      Write-Host "Valor recusado: $($_.Exception.Message)" -ForegroundColor Yellow
    }
  }
}

function Read-UserRole {
  while ($true) {
    $value = (Read-Host "Tipo de usuario [ADMIN/GESTOR/USUARIO]").Trim().ToUpperInvariant()
    try {
      Assert-Role $value
      return $value
    } catch {
      Write-Host "Valor recusado: $($_.Exception.Message)" -ForegroundColor Yellow
    }
  }
}

function Read-UserPassword {
  while ($true) {
    $first = ConvertFrom-SecureStringPlain (Read-Host "Senha forte do usuario" -AsSecureString)
    $second = ConvertFrom-SecureStringPlain (Read-Host "Confirmar senha forte do usuario" -AsSecureString)
    try {
      if ($first -ne $second) {
        throw "as senhas nao conferem."
      }
      Assert-StrongPassword $first
      return $first
    } catch {
      Write-Host "Senha recusada: $($_.Exception.Message)" -ForegroundColor Yellow
    }
  }
}

function Generate-Secret {
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $bytes = New-Object byte[] 48
    $rng.GetBytes($bytes)
    return [Convert]::ToBase64String($bytes)
  } finally {
    $rng.Dispose()
  }
}

function Read-EnvValues {
  $values = [ordered]@{}
  if (-not (Test-Path $EnvPath)) {
    return $values
  }

  foreach ($line in Get-Content -Path $EnvPath) {
    if ($line -match "^\s*#" -or $line -notmatch "^\s*([^=]+)=(.*)$") {
      continue
    }
    $key = $matches[1].Trim()
    $value = $matches[2].Trim()
    if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
      $value = $value.Substring(1, $value.Length - 2)
    }
    $values[$key] = $value
  }
  return $values
}

function ConvertTo-EnvLine {
  param([string]$Key, [string]$Value)
  $safe = $Value.Replace('"', "'")
  return "$Key=`"$safe`""
}

function Test-UnsafeJwt {
  param([string]$Value)
  if ([string]::IsNullOrWhiteSpace($Value)) {
    return $true
  }
  if ($Value.Length -lt 32) {
    return $true
  }
  $lower = $Value.ToLowerInvariant()
  foreach ($fragment in @("<", ">", "change-me", "dev-only", "gere-um", "placeholder", "patri360-local")) {
    if ($lower.Contains($fragment)) {
      return $true
    }
  }
  return $false
}

function Write-EnvValues {
  param([System.Collections.IDictionary]$Values)

  $lines = @(
    "# Gerado pelo agente interativo de usuarios reais do Patrimonio360.",
    "# Nao versionar este arquivo.",
    "# O bloco SEED_* continua reservado ao bootstrap inicial; o agente usa PROVISION_* em modo create-only."
  )

  foreach ($key in $KnownEnvOrder) {
    if (-not $Values.Contains($key)) {
      continue
    }

    if ($key -in @("PORT", "SEED_BCRYPT_ROUNDS", "PROVISION_BCRYPT_ROUNDS")) {
      $lines += "$key=$($Values[$key])"
    } else {
      $lines += (ConvertTo-EnvLine $key $Values[$key])
    }

    if ($key -in @("JWT_SECRET", "SEED_BCRYPT_ROUNDS", "PROVISION_BCRYPT_ROUNDS")) {
      $lines += ""
    }
  }

  foreach ($key in $Values.Keys) {
    if ($KnownEnvOrder -contains $key) {
      continue
    }
    $lines += (ConvertTo-EnvLine $key $Values[$key])
  }

  $folder = Split-Path -Parent $EnvPath
  if (-not (Test-Path $folder)) {
    New-Item -ItemType Directory -Path $folder | Out-Null
  }

  [IO.File]::WriteAllText($EnvPath, ($lines -join [Environment]::NewLine) + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
}

function Invoke-Npm {
  param(
    [string]$StepName,
    [string[]]$Arguments
  )

  Write-Step $StepName
  Push-Location $RepoRoot
  try {
    & npm @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "npm $($Arguments -join ' ') falhou com codigo $LASTEXITCODE."
    }
  } finally {
    Pop-Location
  }
}

function Invoke-LoginValidation {
  param([string]$Email, [string]$Password, [string]$Role)

  Write-Step "Validando login $Role"
  $payload = @{ email = $Email; password = $Password } | ConvertTo-Json -Compress
  $response = Invoke-WebRequest -Uri $ApiLoginUrl -Method POST -ContentType "application/json" -Body $payload -UseBasicParsing -TimeoutSec 10
  $body = $response.Content | ConvertFrom-Json

  if ($response.StatusCode -ne 200 -or $body.user.role -ne $Role) {
    throw "Login validado nao retornou usuario $Role."
  }

  Write-Host "Login validado para $Email com role $Role."
}

function Invoke-SelfTest {
  Assert-Document "22.938.658/0001-81"
  try {
    Assert-Document "00.000.000/0001-01"
    throw "placeholder aceito indevidamente."
  } catch {
    if ($_.Exception.Message -eq "placeholder aceito indevidamente.") {
      throw
    }
  }
  Assert-Email "admin.admin@parauapebas.pa.leg.br"
  try {
    Assert-Email "admin@patri360.local"
    throw "email local aceito indevidamente."
  } catch {
    if ($_.Exception.Message -eq "email local aceito indevidamente.") {
      throw
    }
  }
  Assert-Role "ADMIN"
  Assert-Role "GESTOR"
  Assert-Role "USUARIO"
  try {
    Assert-Role "ROOT"
    throw "role invalida aceita indevidamente."
  } catch {
    if ($_.Exception.Message -eq "role invalida aceita indevidamente.") {
      throw
    }
  }
  Assert-StrongPassword "SenhaForte!2026"
  try {
    Assert-StrongPassword "Admin123!"
    throw "senha fraca aceita indevidamente."
  } catch {
    if ($_.Exception.Message -eq "senha fraca aceita indevidamente.") {
      throw
    }
  }
  Write-Host "SelfTest OK."
}

if ($SelfTest) {
  Invoke-SelfTest
  exit 0
}

Write-Step "Agente interativo para criar usuario real"
Write-Host "Regra create-only: se o email ja existir, o agente recusa e nao altera senha, perfil, nome, cargo ou status."
$tenantName = Read-RequiredText "Orgao" $null
$tenantDocument = Read-RequiredText "Documento/CNPJ" { param($value) Assert-Document $value }
$userName = Read-RequiredText "Nome do usuario" $null
$userEmail = Read-RequiredText "Email institucional do usuario" { param($value) Assert-Email $value }
$userPosition = Read-RequiredText "Cargo/funcao" $null
$userRole = Read-UserRole
$userPassword = Read-UserPassword

$envValues = Read-EnvValues
if (-not $envValues.Contains("DATABASE_URL") -or [string]::IsNullOrWhiteSpace($envValues["DATABASE_URL"])) {
  $envValues["DATABASE_URL"] = "file:./dev.db"
}
if (-not $envValues.Contains("PORT") -or [string]::IsNullOrWhiteSpace($envValues["PORT"])) {
  $envValues["PORT"] = "4000"
}
if (-not $envValues.Contains("WEB_ORIGIN") -or [string]::IsNullOrWhiteSpace($envValues["WEB_ORIGIN"])) {
  $envValues["WEB_ORIGIN"] = "http://localhost:5174"
}
if (-not $envValues.Contains("ALLOW_MOCK_DATA_PURGE") -or [string]::IsNullOrWhiteSpace($envValues["ALLOW_MOCK_DATA_PURGE"])) {
  $envValues["ALLOW_MOCK_DATA_PURGE"] = "false"
}
if (-not $envValues.Contains("JWT_SECRET") -or (Test-UnsafeJwt $envValues["JWT_SECRET"])) {
  $envValues["JWT_SECRET"] = Generate-Secret
}

$envValues["PROVISION_TENANT_NAME"] = $tenantName
$envValues["PROVISION_TENANT_DOCUMENT"] = $tenantDocument
$envValues["PROVISION_USER_NAME"] = $userName
$envValues["PROVISION_USER_EMAIL"] = $userEmail.Trim().ToLowerInvariant()
$envValues["PROVISION_USER_PASSWORD"] = $userPassword
$envValues["PROVISION_USER_POSITION"] = $userPosition
$envValues["PROVISION_USER_ROLE"] = $userRole
$envValues["PROVISION_BCRYPT_ROUNDS"] = "12"

Write-Step "Atualizando apps/api/.env"
Write-EnvValues $envValues
Write-Host ".env atualizado sem imprimir senha ou segredo. O bloco SEED_* foi preservado quando existente."

Invoke-Npm "Criando usuario em modo create-only" @("run", "provision:user", "-w", "@patrimonio360/api")

Write-Step "Limpando fingerprints mockados antigos"
$oldPurge = $env:ALLOW_MOCK_DATA_PURGE
$env:ALLOW_MOCK_DATA_PURGE = "true"
try {
  Invoke-Npm "Executando purge seguro" @("run", "db:purge-mocks", "-w", "@patrimonio360/api")
} finally {
  $env:ALLOW_MOCK_DATA_PURGE = $oldPurge
}

Invoke-Npm "Reiniciando API e frontend" @("run", "agent:restart")
Invoke-LoginValidation -Email $envValues["PROVISION_USER_EMAIL"] -Password $userPassword -Role $userRole

Write-Step "Usuario real criado"
Write-Host "Orgao: $tenantName"
Write-Host "Email: $($envValues["PROVISION_USER_EMAIL"])"
Write-Host "Perfil: $userRole"
