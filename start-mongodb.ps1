# Démarre MongoDB pour Compass + Nest (Windows).
# Usage : cd backend ; .\start-mongodb.ps1

$ErrorActionPreference = "Stop"

try {
  $alreadyUp = Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -WarningAction SilentlyContinue
  if ($alreadyUp.TcpTestSucceeded) {
    Write-Host "MongoDB est deja actif sur mongodb://127.0.0.1:27017" -ForegroundColor Green
    exit 0
  }
} catch {}

if (Get-Command docker -ErrorAction SilentlyContinue) {
  Write-Host "Demarrage MongoDB (Docker)..." -ForegroundColor Cyan
  Push-Location $PSScriptRoot
  try {
    docker compose -f ../docker-compose.yml up -d mongodb
  } finally {
    Pop-Location
  }
  Write-Host "OK. Compass : mongodb://127.0.0.1:27017 (sans authentification)" -ForegroundColor Green
  exit 0
}

$mongoServices = Get-Service -ErrorAction SilentlyContinue | Where-Object { $_.Name -match "MongoDB" }
foreach ($s in $mongoServices) {
  if ($s.Status -ne "Running") {
    Write-Host "Demarrage du service $($s.Name)..." -ForegroundColor Cyan
    try {
      Start-Service -Name $s.Name -ErrorAction Stop
    } catch {
      Write-Host "Echec du service ($($s.Name)). Tentative de demarrage en mode utilisateur..." -ForegroundColor Yellow
      try {
        $sc = sc.exe qc $s.Name | Out-String
        $exe = [regex]::Match($sc, 'BINARY_PATH_NAME\s+:\s+"([^"]+mongod\.exe)"').Groups[1].Value
        if (-not $exe) {
          throw "mongod.exe introuvable dans la configuration du service."
        }

        $fallbackDbPath = Join-Path $PSScriptRoot ".mongodb-data"
        New-Item -ItemType Directory -Force -Path $fallbackDbPath | Out-Null

        Start-Process -FilePath $exe -ArgumentList @(
          "--dbpath", $fallbackDbPath,
          "--bind_ip", "127.0.0.1",
          "--port", "27017"
        ) -WindowStyle Hidden | Out-Null

        Start-Sleep -Milliseconds 800
        $up = Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -WarningAction SilentlyContinue
        if (-not $up.TcpTestSucceeded) {
          throw "Le processus mongod a ete lance mais le port 27017 n'est pas accessible."
        }

        Write-Host "OK (mode utilisateur). Compass : mongodb://127.0.0.1:27017" -ForegroundColor Green
        exit 0
      } catch {
        Write-Host "Echec : lancez PowerShell en administrateur, ou verifiez les journaux Windows / mongod.cfg." -ForegroundColor Yellow
        Write-Host $_.Exception.Message
        exit 1
      }
    }
  }
}
if ($mongoServices) {
  Write-Host "OK. Compass : mongodb://127.0.0.1:27017" -ForegroundColor Green
  exit 0
}

Write-Host "MongoDB introuvable (ni Docker ni service Windows)." -ForegroundColor Red
Write-Host "  Option A : Docker Desktop, puis : npm run mongo:up  (dans backend/)"
Write-Host "  Option B : https://www.mongodb.com/try/download/community"
exit 1
