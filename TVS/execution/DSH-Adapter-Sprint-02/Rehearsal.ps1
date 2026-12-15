# Hosted Windows CI only. All production observations are synthetic.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or !$IsWindows) {
  throw 'Hosted Windows runner required.'
}
$tools = Join-Path $env:RUNNER_TEMP 'g2-tools\node_modules'
$started = [datetime]::UtcNow.AddMinutes(-5)
$pin = $started.ToFileTimeUtc()
$opts = @{
  ProductionStartFileTimeUtc = $pin
  DshEntry = Join-Path $tools '@deepseek-ai\dsh\lib\bin.js'
  PnpmExe = Join-Path $tools '@pnpm\exe.win32-x64\pnpm.exe'
}
$script = Join-Path $PSScriptRoot 'G2.ps1'
$bundle = Join-Path (Split-Path -Parent $PSScriptRoot) 'DSH-Adapter-Sprint-01\ue2-dsh-s01.tgz'
$env:DSH_HOME = Join-Path $env:RUNNER_TEMP 'G2 mock production'
$fixture = Join-Path $env:DSH_HOME 'profiles\web'
New-Item -ItemType Directory -Path $fixture | Out-Null
$sentinel = Join-Path $fixture 'package.json'
[IO.File]::WriteAllText($sentinel,'{"fixture":true}')
$nodePath = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$expectedBin = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Documents\Codex\apps\deepseek-harness\node_modules\@deepseek-ai\dsh\lib\bin.js'
$expectedLine = '"{0}" "{1}" web --port 3080' -f $nodePath,$expectedBin
$observedMain = [pscustomobject]@{Id=33632;ProcessName='node';Path=$nodePath;StartTime=$started}
$observedCim = [pscustomobject]@{ProcessId=33632;Name='node.exe';ExecutablePath=$nodePath;CreationDate=$started.AddTicks(-3);CommandLine=$expectedLine}
$owner = 33632
function Get-Process($Id) {
  if ($Id -ne 33632) { throw 'Unexpected PID' }
  $observedMain
}
function Get-CimInstance($ClassName,$Filter,$Property) {
  if ($ClassName -eq 'Win32_OperatingSystem') { return [pscustomobject]@{FreePhysicalMemory=6000000} }
  if ($ClassName -ne 'Win32_Process' -or $Filter -ne 'ProcessId=33632') { throw 'Unexpected process query' }
  $observedCim
}
function Get-NetTCPConnection($LocalPort,$State) {
  if ($LocalPort -ne 3080 -or $State -ne 'Listen') { throw 'Unexpected socket query' }
  foreach ($id in $owner) { [pscustomobject]@{OwningProcess=$id} }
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

# PnpmLayout.ps1 installed these in the hosted runner's fresh user profile.
$local = [Environment]::GetFolderPath('LocalApplicationData')
$modules = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Documents\Codex\apps\deepseek-harness\node_modules'
$aliasDir = Join-Path $modules '@deepseek-ai\dsh'
$linkedEntry = Join-Path $aliasDir 'lib\bin.js'
$pmLink = Join-Path $modules '@pnpm\exe.win32-x64'
$linkedPm = Join-Path $pmLink 'pnpm.exe'
$target = [IO.Directory]::ResolveLinkTarget($aliasDir,$false).FullName
$pmTarget = [IO.Directory]::ResolveLinkTarget($pmLink,$false).FullName
function Require-Denial([scriptblock]$Action,[string]$Reason) {
  try { $null = & $Action }
  catch {
    if ($_.Exception.Message -notmatch $Reason) { throw }
    return
  }
  throw "Missing refusal for $Reason"
}
function Trials { Get-ChildItem -Directory -Force -LiteralPath $local -Filter 'UE2-G2-*' | ForEach-Object FullName }
function Switch-FixtureLink($Type,$Destination) {
  if (!(Get-Item -Force -LiteralPath $aliasDir).LinkType) { throw 'Expected fixture link.' }
  [IO.Directory]::Move($aliasDir,($aliasDir + '.' + [guid]::NewGuid().ToString('N')))
  New-Item -ItemType $Type -Path $aliasDir -Target $Destination | Out-Null
}
function Check-LinkedCycle {
  $output = @(& $script -ProductionStartFileTimeUtc $pin -Bundle $bundle)
  $receipt = ($output | Where-Object { $_ -like 'Keep private*' }).Split(' ')[-1]
  if ($receipt -notmatch '^[a-f0-9]{32}\.[a-f0-9]{64}$') { throw 'No linked install receipt' }
  $removed = @(& $script -ProductionStartFileTimeUtc $pin -Rollback $receipt)
  if (!($removed -match '^G2 REMOVAL VERIFIED')) { throw 'Linked removal failed' }
}
$observedCim.CommandLine = 'node "{0}" web' -f (Join-Path $target 'lib\bin.js')
Check-LinkedCycle
$observedCim.CommandLine = $expectedLine
Write-Host '::notice title=Native pnpm::Discovery, install and rollback passed.'

# A valid alternative worker CLI must not redefine the production identity.
$before = @(Trials)
function Reject-Identity([string]$reason) {
  Require-Denial { & $script @opts -Bundle $bundle } $reason
}
Require-Denial { & $script -Bundle $bundle } 'Missing previously verified'
$savedMain = $observedMain
$observedMain = $null
Reject-Identity 'PID identity'
$observedMain = $savedMain
$observedMain.StartTime = $observedCim.CreationDate = $started.AddSeconds(1)
Reject-Identity 'PID identity'
$observedMain.StartTime = $started
Reject-Identity 'metadata'
$observedCim.CreationDate = $started
$observedMain.ProcessName = 'dsh'
Reject-Identity 'PID identity'
$observedMain.ProcessName = 'node'
$observedCim.ProcessId = 33633
Reject-Identity 'metadata'
$observedCim.ProcessId = 33632
$observedMain.Path = $observedCim.ExecutablePath = 'C:\unexpected\node.exe'
Reject-Identity 'PID identity'
$observedMain.Path = $nodePath
Reject-Identity 'metadata'
$observedCim.ExecutablePath = $nodePath
$observedCim.CommandLine = $null
Reject-Identity 'metadata'
foreach ($wrong in 'node other.js web --port 3080', ('node "{0}" web' -f $opts.DshEntry),
    ('node "{0}" cli' -f $expectedBin), ($expectedLine + ' --port 3080'),
    ($expectedLine -replace '3080','3081'), ('node -e ' + $expectedLine),
    ('"C:\unexpected\node.exe" "{0}" web' -f $expectedBin)) {
  $observedCim.CommandLine = $wrong
  Reject-Identity 'Production Web (entry|command|executable) mismatch'
}
$observedCim.CommandLine = $expectedLine
$owner = @()
Reject-Identity 'listener mismatch'
$owner = 33632,33633
Reject-Identity 'listener mismatch'
$owner = 33632
if (Compare-Object $before @(Trials)) { throw 'Identity failure created a trial.' }
Write-Host '::notice title=Production identity::Pinned start, image, command, entry and port checks passed. Missing and reused PID refused.'

# Test the resolver without adding a test mode to the installer.
$errors = $null
$ast = [Management.Automation.Language.Parser]::ParseFile($script,[ref]$null,[ref]$errors)
if ($errors.Count) { throw 'G2 parse failed.' }
foreach ($s in $ast.EndBlock.Statements) {
  if ($s -is [Management.Automation.Language.FunctionDefinitionAst] -and
      $s.Name -in 'Assert-LocalSyntax','Local-Path','Resolve-PnpmDirectory','Select-Artifact') {
    . ([scriptblock]::Create($s.Extent.Text))
  }
}
# Supply a prior trial ID only in an isolated worker test. The installer has
# no ID override. It must fail at exclusive mkdir before changing the trial.
$assign = $ast.EndBlock.Statements | Where-Object {
  $_ -is [Management.Automation.Language.AssignmentStatementAst] -and $_.Left.Extent.Text -eq '$worker'
}
$workerBody = $assign.Right.Expression.Value
if (!$workerBody) { throw 'Missing worker body.' }
$fixedId = $other.Split('.')[0]
$prefix = @'
const forcedId = process.argv.pop()
require('node:crypto').randomBytes = () => Buffer.from(forcedId,'hex')
process.once('uncaughtException', e => {
  if(e.code !== 'EEXIST' || e.syscall !== 'mkdir' ||
     e.path !== require('node:path').join(process.argv[6],'UE2-G2-'+forcedId)) process.exitCode=1
  else console.log('collision refused')
})
'@
$collision = ($prefix + [Environment]::NewLine + $workerBody) |
  node.exe --input-type=commonjs - Install $bundle $opts.DshEntry $opts.PnpmExe $local $env:DSH_HOME $env:DSH_HOME $fixedId
if ($LASTEXITCODE -ne 0 -or $collision -cne 'collision refused' -or
    !(Test-Path -LiteralPath (Join-Path $root "$name\unexpected"))) { throw 'Collision guard failed.' }

if ((Local-Path $linkedEntry 'DSH') -cne (Join-Path $target 'lib\bin.js') -or
    (Local-Path $linkedPm 'pnpm') -cne (Join-Path $pmTarget 'pnpm.exe')) { throw 'Wrong canonical file.' }
Require-Denial { Local-Path $linkedEntry } 'Path redirect refused'
Require-Denial { Local-Path $linkedPm 'DSH' } 'Unexpected package redirect'
Require-Denial { Local-Path '\\invalid.example\share\bin.js' 'DSH' } 'local absolute path'
Require-Denial { Local-Path "$modules\..\node_modules\@deepseek-ai\dsh\lib\bin.js" 'DSH' } 'traversal'
Require-Denial { Local-Path ($linkedPm + ':data') 'pnpm' } 'local absolute path'
Require-Denial { Select-Artifact $linkedPm ('0'*64) 'fixture' 'pnpm' } 'digest mismatch'
Require-Denial { Select-Artifact $linkedEntry ('0'*64) 'fixture' 'DSH' } 'digest mismatch'

$before = @(Trials)
$protected = $env:DSH_HOME
$redirect = Join-Path $env:RUNNER_TEMP 'redirected-home'
New-Item -ItemType Junction -Path $redirect -Target $protected | Out-Null
try {
  $env:DSH_HOME = $redirect
  Require-Denial { & $script @opts -Bundle $bundle } 'Path redirect refused'
} finally { $env:DSH_HOME = $protected }
$badFile = Join-Path $env:RUNNER_TEMP 'redirected-bundle.tgz'
New-Item -ItemType SymbolicLink -Path $badFile -Target $bundle | Out-Null
Require-Denial { & $script @opts -Bundle $badFile } 'Path redirect refused'
if (Compare-Object $before @(Trials)) { throw 'Unsafe preflight wrote a trial.' }

# Change only fixture links on the ephemeral runner, never the targets.
Switch-FixtureLink SymbolicLink $target
Check-LinkedCycle
Switch-FixtureLink SymbolicLink (Split-Path (Split-Path $opts.DshEntry))
Require-Denial { & $script -ProductionStartFileTimeUtc $pin -DshEntry $linkedEntry -Bundle $bundle } 'DSH rc.2 npm entry path check failed'
$lookalike = Join-Path $modules '.pnpm-other\@deepseek-ai+dsh@0.3.0-rc.2\node_modules\@deepseek-ai\dsh'
New-Item -ItemType Directory -Path $lookalike | Out-Null
Switch-FixtureLink SymbolicLink $lookalike
Require-Denial { Local-Path $linkedEntry 'DSH' } 'outside the pinned installation'
Switch-FixtureLink Junction $protected
Require-Denial { Local-Path $linkedEntry 'DSH' } 'outside the pinned installation'
Switch-FixtureLink SymbolicLink $pmTarget
Require-Denial { Local-Path $linkedEntry 'DSH' } 'outside the pinned installation'
$nested = Join-Path $modules '.pnpm\@deepseek-ai+dsh@0.3.0-rc.2_0123456789abcdef0123456789abcdef\node_modules\@deepseek-ai\dsh'
New-Item -ItemType Directory -Path (Split-Path $nested) | Out-Null
New-Item -ItemType Junction -Path $nested -Target $target | Out-Null
Switch-FixtureLink SymbolicLink $nested
Require-Denial { Local-Path $linkedEntry 'DSH' } 'Path redirect refused'
Switch-FixtureLink SymbolicLink $target
Write-Host '::notice title=Path checks::Symbolic link, escape, nested junction, traversal, digest, collision and production guards passed.'

# A correct entry with missing CLI chunks must leave its stage intact.
$incomplete = Join-Path $env:RUNNER_TEMP 'incomplete-cli'
New-Item -ItemType Directory -Path $incomplete | Out-Null
Copy-Item -LiteralPath $opts.DshEntry -Destination $incomplete
$before = @(Trials)
Require-Denial { & $script -ProductionStartFileTimeUtc $pin -DshEntry (Join-Path $incomplete 'bin.js') -PnpmExe $opts.PnpmExe -Bundle $bundle } 'G2 stopped'
$failed = @(Trials | Where-Object { $_ -notin $before })
if ($failed.Count -ne 1) { throw 'Failed trial evidence missing.' }
$stage = Get-Content -LiteralPath (Join-Path $failed[0] 'trial.txt') -Raw
$failedHome = Join-Path $failed[0] $stage
if (!(Test-Path -LiteralPath (Join-Path $failedHome 'state\admission.sqlite')) -or
    (Test-Path -LiteralPath (Join-Path $failedHome 'profiles')) -or
    (Get-FileHash -LiteralPath (Join-Path $failed[0] 'ue2-dsh-s01.tgz')).Hash -ne (Get-FileHash $bundle).Hash) {
  throw 'Failure evidence or boundary mismatch.'
}
Write-Host '::notice title=Failure injection::Failed install retained its own evidence and stopped before profile creation.'

if ([IO.File]::ReadAllText($sentinel) -cne '{"fixture":true}' -or
    @(Get-ChildItem -LiteralPath (Join-Path $env:DSH_HOME 'profiles')).Count -ne 1) { throw 'Fixture drift' }
Write-Output 'Verified removal, fresh trial, wrong receipt, replay and changed trial refusal'
