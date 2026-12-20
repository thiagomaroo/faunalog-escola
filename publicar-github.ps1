# Publicacao automatica do FaunaLog Escola no GitHub (1 clique)
param(
  [string]$Mensagem = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

# Localiza git.exe (mesmo em sessoes que ainda nao recarregaram o PATH)
$git = Get-Command git -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $git -and (Test-Path "C:\Program Files\Git\cmd\git.exe")) {
  $git = "C:\Program Files\Git\cmd\git.exe"
}
if (-not $git) {
  Write-Host "ERRO: Git nao encontrado. Instale o Git para Windows e tente novamente." -ForegroundColor Red
  exit 1
}

Write-Host ""
Write-Host "=== Publicando FaunaLog Escola no GitHub ===" -ForegroundColor Cyan

$status = & $git status --porcelain
if ([string]::IsNullOrWhiteSpace(($status -join ""))) {
  Write-Host "Nenhuma alteracao local pendente. Verificando se ha commits para enviar..." -ForegroundColor Yellow
} else {
  if ([string]::IsNullOrWhiteSpace($Mensagem)) {
    $stamp = Get-Date -Format "dd/MM/yyyy HH:mm"
    $Mensagem = "Atualizacao FaunaLog Escola ($stamp)"
  }
  Write-Host "1/3 Adicionando arquivos modificados..." -ForegroundColor Gray
  & $git add -A
  Write-Host "2/3 Salvando versao: $Mensagem" -ForegroundColor Gray
  & $git commit -m $Mensagem
}

Write-Host "3/3 Enviando para o GitHub (origin main)..." -ForegroundColor Gray
& $git pull --rebase origin main
& $git push -u origin main

if ($LASTEXITCODE -eq 0) {
  Write-Host ""
  Write-Host "SUCESSO! Arquivos atualizados no GitHub!" -ForegroundColor Green
  Write-Host "Acompanhe a compilacao do novo APK (~1m30s) em:" -ForegroundColor White
  Write-Host "  https://github.com/thiagomaroo/faunalog-escola/actions" -ForegroundColor Cyan
  Write-Host "Link publico dos alunos (Release):" -ForegroundColor White
  Write-Host "  https://github.com/thiagomaroo/faunalog-escola/releases/latest" -ForegroundColor Cyan
  Write-Host ""
} else {
  Write-Host "Houve um erro ao enviar para o GitHub. Verifique sua conexao ou login." -ForegroundColor Red
  exit 1
}
