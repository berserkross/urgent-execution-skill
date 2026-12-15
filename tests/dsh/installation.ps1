# Parse every snippet but exercise only the guards against synthetic paths.
$ErrorActionPreference = 'Stop'
if (Test-Path Env:UE2_TASK_PROFILE) { throw 'Task profile must be absent' }
$doc = Get-Content -Raw -LiteralPath 'TVS/execution/DSH-Adapter-Sprint-01/Installation.md'
$blocks = [regex]::Matches($doc, '(?s)```powershell\r?\n(.*?)```')
if ($blocks.Count -ne 6) { throw 'Review installation procedure' }
foreach ($block in $blocks) {
  $errors = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseInput(
    $block.Groups[1].Value, [ref]$null, [ref]$errors)
  if ($errors.Count) { throw ($errors -join [Environment]::NewLine) }
  foreach ($statement in $ast.EndBlock.Statements) {
    if ($statement -is [System.Management.Automation.Language.FunctionDefinitionAst] -and
        $statement.Name -in 'Test-Ue2Node','Assert-Trial') {
      . ([scriptblock]::Create($statement.Extent.Text))
    }
  }
}

foreach ($v in 'v24.22.3','v24.23.0','v26.13.1','v26.15.0','v27.0.0',(node --version)) {
  if (!(Test-Ue2Node $v)) { throw "Rejected $v" }
}
foreach ($v in 'v23.99.0','v24.22.2','v25.0.0','v26.13.0','v26.15.0-rc.1','bad') {
  if (Test-Ue2Node $v) { throw "Accepted $v" }
}

function Get-ProductionSnapshot { 'fixture' }
function Expect-Refusal([scriptblock]$check) {
  try { & $check } catch { return }
  throw "Expected refusal of $check"
}
$before = @('fixture')
$existing = @()
$parent = [IO.Directory]::CreateTempSubdirectory('ue2-doc-').FullName
$prod = Join-Path $parent 'production-fixture'
$name = 'ue2-s01-1234567890abcdef'
$trial = Join-Path $parent $name
$target = Join-Path $trial "profiles/$name"
$env:DSH_HOME = $trial
$env:DSH_AGENTS_HOME = Join-Path $trial 'agents'
[void][IO.Directory]::CreateDirectory($env:DSH_AGENTS_HOME)
[void][IO.Directory]::CreateDirectory((Join-Path $trial 'work'))
[IO.File]::WriteAllText((Join-Path $trial 'ue2-stage'),$name)
Assert-Trial -Fresh
Expect-Refusal { Assert-Trial }
$env:DSH_HOME = $prod
Expect-Refusal { Assert-Trial -Fresh }
$env:DSH_HOME = $trial
[void][IO.Directory]::CreateDirectory($target)
Expect-Refusal { Assert-Trial -Fresh }
$patch = Join-Path $target 'cordis.patch.yml'
[IO.File]::WriteAllText($patch,"# shipped`r`n[]`r`n")
Assert-Trial
[IO.File]::WriteAllText($patch,'- insert: []')
Expect-Refusal { Assert-Trial }
[IO.Directory]::Delete($parent,$true)
Write-Output 'PowerShell syntax, Node version boundaries and trial guards passed'
