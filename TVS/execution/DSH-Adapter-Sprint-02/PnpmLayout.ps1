# Hosted CI fixture only. Exercise real pnpm, then the two old preflight functions.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or
    !$IsWindows -or [Runtime.InteropServices.RuntimeInformation]::OSArchitecture -ne 'X64') {
  throw 'Hosted Windows x64 runner required.'
}
$pm = Join-Path $env:RUNNER_TEMP 'g2-tools\node_modules\@pnpm\exe.win32-x64\pnpm.exe'
if ((Get-FileHash -LiteralPath $pm).Hash -ne '1ffb0d9c8257f30465125d9ebe25cb81b1a12f7e88aa37f53596428a8e3fc300') {
  throw 'Wrong pnpm fixture.'
}
$app = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Documents\Codex\apps\deepseek-harness'
New-Item -ItemType Directory -Path $app | Out-Null
[IO.File]::WriteAllText((Join-Path $app 'package.json'),'{"private":true}')
Push-Location $app
try {
  & $pm add --ignore-scripts --config.node-linker=isolated '@deepseek-ai/dsh@0.3.0-rc.2' '@pnpm/exe.win32-x64@12.29.0'
  if ($LASTEXITCODE) { throw 'pnpm fixture preparation failed' }
} finally { Pop-Location }
$modules = Join-Path $app 'node_modules'
foreach ($package in '@deepseek-ai\dsh','@pnpm\exe.win32-x64') {
  $link = Get-Item -LiteralPath (Join-Path $modules $package) -Force
  if (!$link.LinkType) { throw 'Expected a package link.' }
  $relative = [IO.Path]::GetRelativePath($modules,$link.ResolveLinkTarget($false).FullName)
  Write-Host "::notice title=pnpm layout::$package $($link.LinkType) -> $relative"
}
$old = git show eac6ca875c25b683453ce356fcbc682c3c74bf32:TVS/execution/DSH-Adapter-Sprint-02/G2.ps1
if ($LASTEXITCODE) { throw 'Missing baseline' }
$errors = $null
$ast = [Management.Automation.Language.Parser]::ParseInput(($old -join [Environment]::NewLine),[ref]$null,[ref]$errors)
if ($errors.Count) { throw 'Baseline parse failed' }
foreach ($s in $ast.EndBlock.Statements) {
  if ($s -is [Management.Automation.Language.FunctionDefinitionAst] -and
      $s.Name -in 'Local-Path','Select-Artifact') { . ([scriptblock]::Create($s.Extent.Text)) }
}
try {
  Select-Artifact (Join-Path $modules '@deepseek-ai\dsh\lib\bin.js') 'd35e3bd512c438ff509e4b0d0a39fc63d07076d340ea9d6a2a848c3a7c7e74ce' 'DSH rc.2 npm entry'
  throw 'Old guard did not reproduce.'
} catch {
  if ($_.Exception.Message -ne 'Path redirect refused.' -or $_.ScriptStackTrace -notmatch 'Local-Path' -or
      $_.ScriptStackTrace -notmatch 'Select-Artifact') { throw }
  Write-Host 'Reproduced DSH entry refusal in Select-Artifact -> Local-Path before worker launch.'
}
