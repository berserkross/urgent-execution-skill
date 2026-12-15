# Disposable Web installation and rollback · held for later validation

**Do not run on Windows now.** The reported 2.05 GiB available is below the
2.5 GiB floor. Only proceed after a fresh passing memory check, explicit Windows
installation approval, and a separate decision before boot. A local launch does
not authorize task dispatch, credentials, API calls or production use.

## Artifact

Use [ue2-dsh-s01.tgz](./ue2-dsh-s01.tgz) from commit
`7d988800aeca4ef5d230beb9c48984973f30ab1b`. Its SHA-256 is
`41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf`.
Save it locally as a file, outside any checkout or DSH home. Never link the source directory.
The archive contains all runtime modules. DSH supplies its own message factory only
if the separate task gate is open. The probe below leaves it closed.

## Future operator procedure

Use one private, disposable PowerShell 7 process, without startup scripts,
credentials, model or routing overrides, command-line wrappers, external clients
or inherited project configuration. Use an offline sandbox with egress blocked,
a fresh browser context and loopback only. Do not copy dotenv files, production
patches, skills or account state. Check for inherited settings by name only.
Stop on ambiguity, concurrent writers, reparse points, changed hashes, missing
tools, version warnings, required downloads, pending build scripts, or failed
checks. No fallback to a default profile. Do not print logs or config dumps publicly.

**1. Discover before writing.** Verify the CLI executable and version against the
user's inventory. Confirm the original DSH_HOME is the inspected production root.
Review profile names and paths locally, including any aliases. Keep the hashes in
memory only. Also check that the chosen disposable parent is physically outside
the production home, shared agents directory and Git. Do not proceed if the
production paths cannot be identified. Use one shell throughout.

```powershell
$ErrorActionPreference = 'Stop'
function Assert-MemoryFloor {
  if ((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory * 1KB -lt 2.5GB) {
    throw 'Memory gate closed'
  }
}
Assert-MemoryFloor
Get-Command dsh,node,tar | Select-Object Name,Source
if (!$env:DSH_HOME -or $env:DSH_PROFILE -or $env:DSH_PROFILE_DIR -or
    $env:UE2_NATIVE_PROFILE -or $env:UE2_TASK_PROFILE) { throw 'Unexpected environment' }
$prod = (Resolve-Path -LiteralPath $env:DSH_HOME).Path
$profiles = Join-Path $prod 'profiles'
$existing = @(Get-ChildItem -Force -LiteralPath $profiles)
$existing | Select-Object Name,FullName
if ($existing | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }) { throw 'Review paths' }
function Get-ProductionSnapshot {
  $items = @(Get-ChildItem -LiteralPath $profiles -Force | Sort-Object FullName)
  foreach ($p in @($prod) + @($items.FullName)) {
    $p
    foreach ($file in 'package.json','cordis.patch.yml','pnpm-workspace.yaml','pnpm-lock.yaml') {
      $path = Join-Path $p $file
      if (Test-Path -LiteralPath $path -PathType Leaf) {
        "$file " + (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
      }
    }
  }
}
$before = @(Get-ProductionSnapshot)
if ((dsh --version) -ne '0.3.0-rc.2' -or $LASTEXITCODE) { throw 'DSH mismatch' }
if ((node --version) -ne 'v24.22.3' -or $LASTEXITCODE) { throw 'Use verified Node build' }
```

**2. Verify, then stage in a new private directory.** Supply the actual path to
the downloaded archive. Check that the local application data directory and its
ancestors are trusted and do not redirect into production. Keep the archive at
this location for the life of the test. The helper exclusively creates a new
home and empty SQLite ledger. It cannot invoke DSH or create a profile.

```powershell
$archive = (Resolve-Path -LiteralPath (Read-Host 'Absolute path to ue2-dsh-s01.tgz')).Path
$expected = '41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf'
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $expected) { throw 'Bad archive' }
$parent = Join-Path $env:LOCALAPPDATA ('UE2-' + [guid]::NewGuid().ToString('N'))
if ($parent.StartsWith($prod,[StringComparison]::OrdinalIgnoreCase)) { throw 'Unsafe parent' }
New-Item -ItemType Directory -Path $parent | Out-Null
tar -xzf $archive -C $parent
if ($LASTEXITCODE) { throw 'Extraction failed' }
$name = node (Join-Path $parent 'package/stage.mjs') $parent
if ($LASTEXITCODE -or $name -isnot [string] -or $name -cnotmatch '^ue2-s01-[0-9a-f]{16}$' -or
    $existing.Name -contains $name) { throw 'Unsafe stage' }
$trial = Join-Path $parent $name
$env:DSH_HOME = $trial
$env:DSH_AGENTS_HOME = Join-Path $trial 'agents'
$env:DSH_TELEMETRY_DISABLED = '1'
Set-Location -LiteralPath (Join-Path $trial 'work')
$target = Join-Path $trial "profiles/$name"
function Assert-Trial {
  if ($env:DSH_HOME -cne $trial -or $trial -ieq $prod -or
      $env:DSH_AGENTS_HOME -cne (Join-Path $trial 'agents') -or
      $env:DSH_PROFILE -or $env:DSH_PROFILE_DIR -or $env:UE2_TASK_PROFILE -or
      (Get-Content -LiteralPath (Join-Path $trial 'ue2-stage') -Raw) -cne $name) {
    throw 'Trial identity mismatch'
  }
  if (Compare-Object $before @(Get-ProductionSnapshot)) { throw 'Production drift' }
}
Assert-Trial
```

**3. Initialize once, then back up only the new profile.** The CLI can replace an
existing target. Require the *entire* profiles directory to be absent, including
dangling links. Run the next block once under exclusive ownership. If interrupted,
inspect the existing trial. Never repeat the replacement command against it.

```powershell
Assert-MemoryFloor
Assert-Trial
if ((Get-ChildItem -Force -LiteralPath $trial).Name -contains 'profiles' -or
    (Test-Path -LiteralPath $target)) { throw 'Refusing existing target' }
dsh --profile $name --from-default-profile web --dump-default-config | Out-Null
if ($LASTEXITCODE) { throw 'Initialization failed' }
$manifest = Join-Path $target 'package.json'
function Get-TrialBundles {
  ((Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json).dsh.profile.bundles -join '|')
}
$web = '@deepseek-ai/dsh-base|@deepseek-ai/dsh-web-app'
if ((Get-TrialBundles) -cne $web) { throw 'Unexpected template' }
$backup = New-Item -ItemType Directory -Path (Join-Path $trial 'before-add')
foreach ($leaf in 'package.json','cordis.patch.yml','pnpm-workspace.yaml','pnpm-lock.yaml') {
  $p = Join-Path $target $leaf
  if (Test-Path -LiteralPath $p) { Copy-Item -LiteralPath $p -Destination $backup.FullName }
}
```

**4. Add the local archive through the profile plugin manager.** Inspect the
trial patch first. It must be the empty shipped layer, with no home patch.
DSH forwards to its pnpm provider. Require an available offline provider and
no scripts. Never approve builds, relax engine checks or edit a bundle list by hand.

```powershell
Assert-Trial
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $expected) { throw 'Archive changed' }
dsh plugin --profile $name add --offline --ignore-scripts $archive
if ($LASTEXITCODE -or (Get-TrialBundles) -cne "$web|@local/ue2-dsh-s01") { throw 'Add failed' }
$dump = dsh --profile $name --dump-default-config
if ($LASTEXITCODE -or !($dump -match 'ue2-dsh-s01')) { throw 'Missing bundle layer' }
$dump = $null
Assert-Trial
```

A successful dump establishes composition only. Stop here unless boot is separately
authorized. If it is, check memory again and run **only** in that same verified
shell. Do not fall back to `dsh web`. Verify loopback binding and actual activation
before typing any command. An unregistered slash command may become ordinary chat.
Stop if the Web UI requires provider setup, account access or network traffic.

```powershell
Assert-Trial
Assert-MemoryFloor
$env:UE2_NATIVE_PROFILE = $name
dsh --profile $name --no-open
```

For a later control-only validation, verify all three names in the catalog, OFF
on a fresh session, ON, status, independent fork OFF, resume ON after restart,
then OFF. Check that control operations created no model turns. No task probes
or attachments are authorized. Preserve only sanitized observations.

## Rollback

Stop just the trial server using its own console. Check the exact trial marker,
path, profile manifest and process ownership. With the same verified variables
and no running trial, remove only this bundle if installed.

```powershell
$env:UE2_NATIVE_PROFILE = $null
Assert-Trial
if ((Get-TrialBundles) -cne "$web|@local/ue2-dsh-s01") { throw 'Review trial first' }
dsh plugin --profile $name remove --ignore-scripts @local/ue2-dsh-s01
if ($LASTEXITCODE -or (Get-TrialBundles) -cne $web) { throw 'Removal incomplete' }
$dump = dsh --profile $name --dump-default-config
if ($LASTEXITCODE -or ($dump -match 'ue2-dsh-s01')) { throw 'Unexpected layer' }
$dump = $null
Assert-Trial
```

Verify no dependency or active row remains and recheck production hashes. Close the
shell to discard its overrides. If anything fails, leave the trial offline and
quarantine it with its backup, ledger and logs for inspection. Do not restore older
receipts over a live session, retry unknown tasks, replace a profile, or recursively
delete a guessed path. No edits to production are part of rollback.
