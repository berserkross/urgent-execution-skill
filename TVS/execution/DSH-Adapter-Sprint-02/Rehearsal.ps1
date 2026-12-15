# Hosted Windows CI only. All production observations are synthetic.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or !$IsWindows) {
  throw 'Hosted Windows runner required.'
}
$tools = Join-Path $env:RUNNER_TEMP 'g2-tools\node_modules'
$opts = @{
  DshEntry = Join-Path $tools '@deepseek-ai\dsh\lib\bin.js'
  PnpmExe = Join-Path $tools '@pnpm\exe.win32-x64\pnpm.exe'
}
$script = Join-Path $PSScriptRoot 'G2.ps1'
$bundle = Join-Path $PSScriptRoot '..\DSH-Adapter-Sprint-01\ue2-dsh-s01.tgz'
$env:DSH_HOME = Join-Path $env:RUNNER_TEMP 'G2 mock production'
$fixture = Join-Path $env:DSH_HOME 'profiles\web'
New-Item -ItemType Directory -Path $fixture | Out-Null
$sentinel = Join-Path $fixture 'package.json'
[IO.File]::WriteAllText($sentinel,'{"fixture":true}')
function Get-Process($Id) {
  if ($Id -ne 33632) { throw 'Unexpected PID' }
  [pscustomobject]@{Id=$Id;ProcessName='node';StartTime=[datetime]'2026-01-01'}
}
function Get-CimInstance($ClassName,$Filter,$Property) {
  if ($ClassName -eq 'Win32_OperatingSystem') { return [pscustomobject]@{FreePhysicalMemory=6000000} }
  if ($Filter -ne 'ParentProcessId=33632') { throw 'Unexpected process query' }
  [pscustomobject]@{ProcessId=51;Name='fixture';CreationDate='2026-01-01'}
}
function Deny-Rollback([string]$Receipt) {
  try { & $script @opts -Rollback $Receipt }
  catch {
    if ($_ -match 'receipt or trial drift') { return }
    throw
  }
  throw 'Unexpected rollback approval'
}
$lines = @(& $script @opts -Bundle $bundle)
$ticket = ($lines | Where-Object { $_ -like 'Keep private*' }).Split(' ')[-1]
if ($ticket -notmatch '^[a-f0-9]{32}\.[a-f0-9]{64}$') { throw 'Missing receipt' }
Write-Output 'Verified native CLI add, package bytes and Web composition'
Deny-Rollback ($ticket.Split('.')[0]+'.'+('0'*64))
$result = @(& $script @opts -Rollback $ticket)
if (!($result -match '^G2 REMOVAL VERIFIED')) { throw 'Missing removal result' }
Deny-Rollback $ticket
$second = @(& $script @opts -Bundle $bundle)
$other = ($second | Where-Object { $_ -like 'Keep private*' }).Split(' ')[-1]
if ($ticket.Split('.')[0] -eq $other.Split('.')[0]) { throw 'Trial reused' }
$root = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) ('UE2-G2-'+$other.Split('.')[0])
$name = Get-Content -Raw -LiteralPath (Join-Path $root 'trial.txt')
New-Item -ItemType File -Path (Join-Path $root "$name\unexpected") | Out-Null
Deny-Rollback $other
if ([IO.File]::ReadAllText($sentinel) -cne '{"fixture":true}' -or
    @(Get-ChildItem -LiteralPath (Join-Path $env:DSH_HOME 'profiles')).Count -ne 1) { throw 'Fixture drift' }
Write-Output 'Verified removal, fresh trial, wrong receipt, replay and changed trial refusal'
