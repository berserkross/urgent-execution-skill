#requires -Version 7.4
# Run from a private PowerShell 7 session. No Web boot, activation or task mode.
[CmdletBinding(DefaultParameterSetName='Install')]
param(
  [Parameter(ParameterSetName='Install')]
  [string]$Bundle = (Join-Path $PSScriptRoot 'ue2-dsh-s01.tgz'),
  [Parameter(Mandatory,ParameterSetName='Rollback')]
  [ValidatePattern('^[a-f0-9]{32}\.[a-f0-9]{64}$')][string]$Rollback,
  [long]$ProductionStartFileTimeUtc,
  [string]$ExpectedTrustedHosts,
  [string]$DshEntry,
  [string]$PnpmExe
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if (!$IsWindows -or [Environment]::OSVersion.Version.Build -lt 22000 -or
    [Runtime.InteropServices.RuntimeInformation]::OSArchitecture -ne 'X64') {
  throw 'Requires Windows 11 x64.'
}
foreach ($key in 'DSH_PROFILE','DSH_PROFILE_DIR','UE2_TASK_PROFILE','UE2_NATIVE_PROFILE') {
  if (Test-Path "Env:$key") { throw "Stop. $key must be absent." }
}

# BEGIN shared production checks (kept identical by Windows CI)
# Trust is anchored to the reported installation, never derived from PATH,
# a command-line candidate, or the link target. No exception for data paths.
$modules = [IO.Path]::Combine([Environment]::GetFolderPath('UserProfile'),
  'Documents\Codex\apps\deepseek-harness\node_modules')

function Assert-LocalSyntax([string]$Value) {
  if ($Value -notmatch '^[A-Za-z]:[\\/]' -or $Value.Substring(2).Contains(':') -or
      $Value -match '[\\/](?:\.{1,2}|[^\\/]*[. ])(?:[\\/]|$)' -or $Value -match '[\x00-\x1f]') {
    throw 'Expected a local absolute path without traversal.'
  }
  if ([IO.DriveInfo]::new([IO.Path]::GetPathRoot($Value)).DriveType -ne 'Fixed') {
    throw 'Expected a fixed local disk.'
  }
}

function Resolve-PnpmDirectory([string]$Link, [string]$File, [string]$Kind) {
  if ($Kind -eq 'DSH' -and $Link -ceq [IO.Path]::Combine($modules,'@deepseek-ai\dsh') -and
      $File -ceq [IO.Path]::Combine($Link,'lib\bin.js')) {
    $pattern = '^@deepseek-ai\+dsh@0\.3\.0-rc\.2(?:_[0-9a-f]{32})?\\node_modules\\@deepseek-ai\\dsh$'
  } elseif ($Kind -eq 'pnpm' -and $File -ceq [IO.Path]::Combine($Link,'pnpm.exe') -and
            $Link -ceq [IO.Path]::Combine($modules,'@pnpm\exe.win32-x64')) {
    $pattern = '^@pnpm\+exe\.win32-x64@12\.29\.0\\node_modules\\@pnpm\\exe\.win32-x64$'
  } elseif ($Kind -eq 'pnpm' -and $File -ceq [IO.Path]::Combine($Link,'pnpm.exe') -and
            $Link -ceq [IO.Path]::Combine($modules,'pnpm')) {
    $pattern = '^pnpm@12\.29\.0\\node_modules\\pnpm$'
  } else { throw 'Unexpected package redirect.' }

  # Read one hop only. Do not follow a second link, including inside .pnpm.
  $raw = [IO.DirectoryInfo]::new($Link).LinkTarget
  if (!$raw) { throw 'Unsupported reparse point.' }
  if ([IO.Path]::IsPathRooted($raw)) {
    Assert-LocalSyntax $raw
  } else {
    # pnpm may use a relative target. Only leading parents within node_modules
    # are admissible. The actual destination comes from ResolveLinkTarget below.
    $baseDir = [IO.Path]::GetDirectoryName($Link)
    $leading = $true
    foreach ($part in ($raw -split '[\\/]')) {
      if ($part -eq '..') {
        if (!$leading -or $baseDir -ceq $modules) { throw 'Package link escapes installation.' }
        $baseDir = [IO.Path]::GetDirectoryName($baseDir)
      } else {
        if (!$part -or $part.Contains(':') -or $part -match '[. ]$') { throw 'Invalid relative package link.' }
        $leading = $false
      }
    }
  }
  $direct = [IO.Directory]::ResolveLinkTarget($Link,$false)
  if (!$direct) { throw 'Unresolved package link.' }
  $target = $direct.FullName
  Assert-LocalSyntax $target
  $store = [IO.Path]::Combine($modules,'.pnpm')
  $relative = [IO.Path]::GetRelativePath($store,$target)
  if (!$target.StartsWith($store + '\',[StringComparison]::Ordinal) -or $relative -cnotmatch $pattern) {
    throw 'Package target outside the pinned installation layout.'
  }
  return Local-Path $target
}

function Local-Path([string]$Value, [string]$Kind = '') {
  Assert-LocalSyntax $Value
  $full = [IO.Path]::GetFullPath($Value)
  $cursor = [IO.Path]::GetPathRoot($full)
  # Inspect ancestors first, before any existence probe or file read below them.
  foreach ($part in $full.Substring($cursor.Length).Split('\',[StringSplitOptions]::RemoveEmptyEntries)) {
    $cursor = [IO.Path]::Combine($cursor,$part)
    if ([IO.File]::GetAttributes($cursor) -band [IO.FileAttributes]::ReparsePoint) {
      if (!$Kind) { throw 'Path redirect refused.' }
      $cursor = Resolve-PnpmDirectory $cursor $full $Kind
    }
  }
  return $cursor
}
function Select-Artifact($Candidates, [string]$Digest, [string]$Label, [string]$Kind) {
  foreach ($candidate in $Candidates) {
    if (!$candidate) { continue }
    try {
      $file = Local-Path $candidate $Kind
    } catch [IO.FileNotFoundException], [IO.DirectoryNotFoundException] {
      continue
    } catch {
      throw "$Label path check failed. $($_.Exception.Message)"
    }
    if ([IO.File]::Exists($file) -and (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -eq $Digest) {
      return $file
    }
    throw "$Label digest mismatch."
  }
  throw "$Label missing. Supply the verified file explicitly. Do not use a shim."
}
$node = Local-Path (Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
$dshDigest = 'd35e3bd512c438ff509e4b0d0a39fc63d07076d340ea9d6a2a848c3a7c7e74ce'
$productionBin = [IO.Path]::Combine($modules,'@deepseek-ai\dsh\lib\bin.js')
function Assert-WebCommand([string]$Command, [string]$PhysicalBin, [string]$HostList) {
  # The operator supplies exact authorities independently. Never derive trust from argv.
  $hosts = $HostList.Split(',')
  $label = '[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?'
  $tail = "\A$label\.$label\.ts\.net(?::(?:80|3080))?\z"
  $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
  $tails = 0
  foreach ($authority in $hosts) {
    if (!$seen.Add($authority)) { throw 'Duplicate trusted host.' }
    if ($authority -cmatch $tail) { $tails++ }
    elseif ($authority -cnotmatch '\A(?:localhost|127\.0\.0\.1|\[::1\])(?::3080)?\z') {
      throw 'Invalid trusted host.'
    }
  }
  if ($tails -ne 1 -or $hosts.Count -lt 2) { throw 'Incomplete trusted hosts.' }

  # Reject ambiguous quoting before native decoding. No approved token contains
  # literal quotes, embedded quotes, controls or a trailing backslash.
  if ($Command -notmatch '\A(?:"[^"\x00-\x1f]+"|[^\s"\x00-\x1f]+)(?:[ \t]+(?:"[^"\x00-\x1f]+"|[^\s"\x00-\x1f]+))*[ \t]*\z' -or
      $Command.Contains('\"')) { throw 'Production Web command mismatch.' }
  if (!('UE2.WindowsArgv' -as [type])) {
    # PowerShell 7 compiles this fixed interop declaration in memory.
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
namespace UE2 {
  public static class WindowsArgv {
    [DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
    [DllImport("shell32.dll", CharSet=CharSet.Unicode, ExactSpelling=true)]
    static extern IntPtr CommandLineToArgvW(string command, out int count);
    [DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
    [DllImport("kernel32.dll", ExactSpelling=true)]
    static extern IntPtr LocalFree(IntPtr ptr);
    public static string[] Parse(string command) {
      IntPtr ptr = CommandLineToArgvW(command, out int count);
      if (ptr == IntPtr.Zero) throw new InvalidOperationException();
      try {
        var values = new string[count];
        for (int i = 0; i < count; i++)
          values[i] = Marshal.PtrToStringUni(Marshal.ReadIntPtr(ptr, i * IntPtr.Size));
        return values;
      } finally { LocalFree(ptr); }
    }
  }
}
'@
  }
  $tokens = [UE2.WindowsArgv]::Parse($Command)
  if ($tokens.Length -ne (7 + 2 * $hosts.Count)) { throw 'Production Web command mismatch.' }
  if (![string]::Equals($tokens[0],'node',[StringComparison]::OrdinalIgnoreCase) -and
      ![string]::Equals($tokens[0],'node.exe',[StringComparison]::OrdinalIgnoreCase) -and
      ![string]::Equals($tokens[0],$node,[StringComparison]::OrdinalIgnoreCase)) {
    throw 'Production Web executable mismatch.'
  }
  if (!$tokens[2].Equals($productionBin) -and !$tokens[2].Equals($PhysicalBin)) {
    throw 'Production Web entry mismatch.'
  }
  $expected = @($tokens[0],'--max-old-space-size=1536',$tokens[2],'web','--no-open','--port','3080')
  foreach ($authority in $hosts) { $expected += '--trusted-host',$authority }
  for ($i = 0; $i -lt $expected.Count; $i++) {
    if (!$tokens[$i].Equals($expected[$i])) { throw 'Production Web command mismatch.' }
  }
}
function Read-ProductionIdentity([long]$RequiredStart, [string]$HostList) {
  # Bind both observations to the approved process instance, independent of child churn.
  $main = Get-Process -Id 33632 -ErrorAction Stop
  $rows = @(Get-CimInstance Win32_Process -Filter 'ProcessId=33632' -Property ProcessId,Name,ExecutablePath,CreationDate,CommandLine -ErrorAction Stop)
  if (!$main -or $main.Id -ne 33632 -or $main.ProcessName -ne 'node' -or
      ![string]::Equals($main.Path,$node,[StringComparison]::OrdinalIgnoreCase) -or
      !$main.StartTime -or
      $rows.Count -ne 1) { throw 'Production PID identity mismatch.' }
  $startTime = $main.StartTime.ToFileTimeUtc()
  if ($startTime -le 0 -or ($RequiredStart -ne 0 -and $startTime -ne $RequiredStart)) {
    throw 'Production PID identity mismatch.'
  }
  $image = $rows[0]
  # CIM timestamps have microsecond precision. Get-Process must match the exact FILETIME.
  if ($image.ProcessId -ne 33632 -or $image.Name -ne 'node.exe' -or
      ![string]::Equals($image.ExecutablePath,$node,[StringComparison]::OrdinalIgnoreCase) -or
      !$image.CreationDate -or [Math]::Abs($image.CreationDate.ToFileTimeUtc() - $startTime) -ge 10 -or
      [string]::IsNullOrWhiteSpace($image.CommandLine)) { throw 'Production process metadata mismatch.' }

  $physicalBin = Select-Artifact $productionBin $dshDigest 'DSH rc.2 npm entry' 'DSH'
  Assert-WebCommand $image.CommandLine $physicalBin $HostList
  $listeners = @(Get-NetTCPConnection -LocalPort 3080 -State Listen -ErrorAction Stop)
  if (!$listeners.Count -or @($listeners | Where-Object { $_.OwningProcess -ne 33632 }).Count) {
    throw 'Production Web listener mismatch.'
  }
  $lineHash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::Unicode.GetBytes($image.CommandLine)))
  [pscustomobject]@{
    Start = $startTime
    Snapshot = "33632:node:$($startTime):$($node):$($physicalBin):$lineHash"
  }
}
# END shared production checks
$prod = Local-Path $env:DSH_HOME
$web = Local-Path (Join-Path $prod 'profiles\web')
$base = Local-Path ([Environment]::GetFolderPath('LocalApplicationData'))
$agents = if ($env:DSH_AGENTS_HOME) { $env:DSH_AGENTS_HOME } else { Join-Path $HOME '.agents' }
foreach ($protected in $prod,$agents) {
  if (![IO.Path]::IsPathFullyQualified($protected) -or
      ($base + '\').StartsWith(([IO.Path]::GetFullPath($protected).TrimEnd('\') + '\'),[StringComparison]::OrdinalIgnoreCase)) {
    throw 'Unsafe trial parent.'
  }
}
if ($ProductionStartFileTimeUtc -le 0) { throw 'Missing previously verified production start time.' }
function Get-ProductionState {
  (Read-ProductionIdentity $ProductionStartFileTimeUtc $ExpectedTrustedHosts).Snapshot
  foreach ($entry in Get-ChildItem -Force -LiteralPath (Join-Path $prod 'profiles') | Sort-Object Name) {
    if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Profile redirect refused.' }
    $entry.Name
  }
  foreach ($dir in $prod,$web) {
    foreach ($leaf in 'package.json','cordis.patch.yml','pnpm-lock.yaml','pnpm-workspace.yaml') {
      $file = Join-Path $dir $leaf
      if (Test-Path -LiteralPath $file) {
        $sha = (Get-FileHash -LiteralPath (Local-Path $file) -Algorithm SHA256).Hash
        "$leaf $sha"
      } elseif ($dir -eq $web -and $leaf -eq 'package.json') { throw 'Production Web manifest missing.' }
    }
  }
}
$before = @(Get-ProductionState)
if ((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory * 1KB -lt 2.5GB) { throw 'Memory gate closed.' }
$tools = @(Get-Command dsh.cmd,dsh.exe,pnpm.cmd,pnpm.exe -All -CommandType Application -ErrorAction SilentlyContinue |
  ForEach-Object { Split-Path -Parent $_.Source } | Sort-Object -Unique)
$entries = if ($DshEntry) { $DshEntry } else {
  [IO.Path]::Combine($modules,'@deepseek-ai\dsh\lib\bin.js')
  foreach ($dir in $tools) { Join-Path $dir 'node_modules\@deepseek-ai\dsh\lib\bin.js' }
}
$pmFiles = if ($PnpmExe) { $PnpmExe } else {
  [IO.Path]::Combine($modules,'@pnpm\exe.win32-x64\pnpm.exe')
  [IO.Path]::Combine($modules,'pnpm\pnpm.exe')
  foreach ($dir in $tools) {
    foreach ($suffix in 'pnpm.exe','node_modules\@pnpm\exe.win32-x64\pnpm.exe',
        'node_modules\pnpm\node_modules\@pnpm\exe.win32-x64\pnpm.exe','node_modules\pnpm\pnpm.exe') {
      Join-Path $dir $suffix
    }
  }
}
$entry = Select-Artifact $entries $dshDigest 'DSH rc.2 npm entry' 'DSH'
$pm = Select-Artifact $pmFiles '1ffb0d9c8257f30465125d9ebe25cb81b1a12f7e88aa37f53596428a8e3fc300' 'pnpm 12.29.0 x64' 'pnpm'
$mode = $PSCmdlet.ParameterSetName
$inputFile = if ($mode -eq 'Install') { Local-Path $Bundle } else { $Rollback }
$system = [Environment]::SystemDirectory
$start = [Diagnostics.ProcessStartInfo]::new($node)
$start.UseShellExecute = $false
$start.WorkingDirectory = $base
$start.RedirectStandardInput = $true
$start.StandardInputEncoding = [Text.UTF8Encoding]::new($false)
$start.RedirectStandardOutput = $true
$start.RedirectStandardError = $true
$start.Environment.Clear()
$start.Environment['SystemRoot'] = Split-Path $system
$start.Environment['WINDIR'] = Split-Path $system
$start.Environment['PATH'] = $system
$start.Environment['PATHEXT'] = '.EXE;.COM;.CMD;.BAT'
$start.Environment['ComSpec'] = Join-Path $system 'cmd.exe'
foreach ($arg in '--input-type=commonjs','-',$mode,$inputFile,$entry,$pm,$base,$prod,$agents) {
  $start.ArgumentList.Add($arg)
}
# Use Node's native argument arrays and the installed rc.2 resolver. No shell evaluation.
$worker = @'
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const {spawnSync} = require('node:child_process')
const {createRequire} = require('node:module')
const {join,resolve} = path
const [mode,input,cli,pm,base,production,agents] = process.argv.slice(2)
const check = (condition,reason) => { if (!condition) throw Error(reason) }
const hash = data => crypto.createHash('sha256').update(data).digest('hex')
const digest = file => hash(fs.readFileSync(file))
const expected = '41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf'
const exact = (a,b) => JSON.stringify(a) === JSON.stringify(b)
const list = dir => fs.readdirSync(dir).sort()
const ver = '0.3.0-rc.2'
const pkg = '@local/ue2-dsh-s01'
const web = ['@deepseek-ai/dsh-base','@deepseek-ai/dsh-web-app']
const install = mode === 'Install'
const id = install ? crypto.randomBytes(16).toString('hex') : input.split('.')[0]
check(process.version==='v26.15.0' && (install || mode==='Rollback'), 'toolchain')
check(/^[0-9a-f]{32}$/.test(id), 'invalid receipt')
const root = join(base,'UE2-G2-'+id)
const archive = join(root,'ue2-dsh-s01.tgz')
const readJSON = file => JSON.parse(fs.readFileSync(file,'utf8'))
function plain(p,dir) {
  const st=fs.lstatSync(p)
  check((dir ? st.isDirectory() : st.isFile()) && fs.realpathSync.native(p)===resolve(p),'redirect')
}
function fingerprint(dir,project) {
  plain(dir,true)
  return hash(JSON.stringify(list(dir).map(name=>{
    const p=join(dir,name)
    const st=fs.lstatSync(p)
    if(st.isSymbolicLink() && project && dir===join(pmHome,'store','v11','projects')){
      check(fs.realpathSync.native(p)===project,'unexpected pnpm project link')
      return [name,'project',project]
    }
    if(st.isDirectory()) return [name,'dir',fingerprint(p,project)]
    plain(p,false)
    return [name,'file',digest(p)]
  })))
}
for (const dir of [production,agents]) {
  const rel=path.relative(resolve(dir),root)
  check(rel.startsWith('..'+path.sep) || path.isAbsolute(rel),'protected root')
}
for(let p=base;;p=path.dirname(p)){
  const git=join(p,'.git')
  if(fs.existsSync(git) && (!fs.lstatSync(git).isDirectory() || list(git).length)) throw Error('Git worktree')
  if(path.dirname(p)===p)break
}
const marker = join(root,'trial.txt')
const pmHome = join(root,'pnpm')
const receipt = n => id+'.'+hash(fingerprint(join(root,n))+fingerprint(pmHome,join(root,n,'profiles',n)))
let name
if(install){
  check(digest(input)===expected,'archive SHA-256')
  fs.mkdirSync(root)
  fs.mkdirSync(pmHome)
  fs.copyFileSync(input,archive,fs.constants.COPYFILE_EXCL)
} else {
  plain(root,true)
  plain(marker,false)
  name=fs.readFileSync(marker,'utf8')
  check(/^ue2-s01-[0-9a-f]{16}$/.test(name) && input===receipt(name),'rollback receipt or trial drift')
}
plain(archive,false)
check(digest(archive)===expected,'trial archive')
const run = fs.mkdtempSync(join(root,'run-'))
const scratch = key => {const p=join(run,key);fs.mkdirSync(p);return p}
const bin=scratch('bin'), user=scratch('user'), temp=scratch('tmp')
const exe=join(bin,'pnpm.exe')
fs.copyFileSync(pm,exe,fs.constants.COPYFILE_EXCL)
check(digest(exe)===digest(pm),'pnpm copy')
const system=process.env.PATH
Object.assign(process.env,{
  PATH:bin+path.delimiter+system, HOME:user, USERPROFILE:user, APPDATA:scratch('roaming'),
  LOCALAPPDATA:scratch('local'), TEMP:temp, TMP:temp, PNPM_HOME:pmHome,
  XDG_CONFIG_HOME:scratch('config'), XDG_CACHE_HOME:scratch('cache'), XDG_DATA_HOME:scratch('data'),
  DSH_TELEMETRY_DISABLED:'1', PNPM_CONFIG_OFFLINE:'true', PNPM_CONFIG_IGNORE_SCRIPTS:'true',
  PNPM_CONFIG_IGNORE_PNPMFILE:'true', NO_COLOR:'1'
})
check(!Object.keys(process.env).some(k=>/^UE2_|^DSH_PROFILE/i.test(k)),'unexpected environment')
function invoke(file,args,cwd,step) {
  const r=spawnSync(file,args,{cwd,shell:false,windowsHide:true,encoding:'utf8',
    stdio:['ignore','pipe','pipe'],maxBuffer:8*1024*1024})
  check(!r.error && r.status===0 && !r.stderr.trim() &&
    !/(^|\s)(warn(ing)?|error|ignored build scripts)\b/im.test(r.stdout),step)
  return r.stdout.replace(/\r\n/g,'\n').trimEnd()
}
check(invoke(exe,['--version'],run,'pnpm version')==='12.29.0','pnpm version')
const unpack=scratch('unpack')
invoke(join(system,'tar.exe'),['-xzf',archive,'-C',unpack],run,'extract')
const source=join(unpack,'package')
if(install){
  name=invoke(process.execPath,[join(source,'stage.mjs'),root],run,'stage')
  check(/^ue2-s01-[0-9a-f]{16}$/.test(name),'stage name')
  fs.writeFileSync(marker,name,{flag:'wx'})
}
check(!list(join(production,'profiles')).some(x=>x.toLowerCase()===name),'production collision')
const home=join(root,name), profiles=join(home,'profiles'), dir=join(profiles,name)
const work=join(home,'work'), manifest=join(dir,'package.json')
const patch=join(dir,'cordis.patch.yml'), state=join(home,'state','admission.sqlite')
const moduleDir=join(dir,'node_modules',pkg)
const ledger=digest(state)
check(fs.statSync(state).size>0 && fs.statSync(state).nlink===1,'invalid ledger')
process.env.DSH_HOME=home
process.env.DSH_AGENTS_HOME=join(home,'agents')
process.chdir(work)
for(const [file,sha] of Object.entries({
  'bin-W6I3O0EG.js':'2bd4d727edb90f1cd333a524685292ef1c7a874986bbd0543deb984e3d0d7002',
  'plugin-Faq1Np55.js':'ed6269544dfee139ba8e4f653ae06b68401a0b0066fb2bd650fcf08bd9e77018',
  'profile-boot-CNviJeja.js':'7c882bae3a49075290d18406abaad00e1a4ac8c4225c610db4028d51aada4a81'
})) check(digest(join(path.dirname(cli),file))===sha,'rc.2 CLI mismatch')
const use=createRequire(cli)
for(const [spec,sha] of [
  ['@deepseek-ai/dsh-app-boot','97f6fdd5beb6eaa9765ed113c090ce3385f23e0891748ea167237cd9799efbfe'],
  ['@deepseek-ai/dsh-home-paths','eb8d2b6b458f5bf578b8252dc75e0ac695504cdb40b6a1ccfe4353fb14e3833f'],
  ['@deepseek-ai/dsh-official-bundles','b2e24f93a3b30f88cab11e77310c938b9d78cece253090b21c6d37fe6dd6afb1'],
  ['@deepseek-ai/dsh-plugin-manager/operations','323d44253a48103e889360204f4a37cc03846c3a6a9b56057fc2d11b2986b545']
]) check(digest(use.resolve(spec))===sha,'rc.2 dependency mismatch')
const boot=use('@deepseek-ai/dsh-app-boot')
const paths=use('@deepseek-ai/dsh-home-paths')
const template=use('@deepseek-ai/dsh-official-bundles').PROFILE_TEMPLATES.web.bundles
function guard(){
  for(const p of [root,home,work,process.env.DSH_AGENTS_HOME,join(home,'state')])plain(p,true)
  check(paths.resolveDshHome()===home && paths.resolveAgentsHome()===join(home,'agents') &&
    boot.resolveProfileDir(name)===dir && exact(template,web),'home or template')
  check(fs.readFileSync(join(home,'ue2-stage'),'utf8')===name && ledger===digest(state),'stage drift')
  check(list(work).length===0 && !list(join(home,'agents')).length &&
    list(home).every(x=>['agents','profiles','state','ue2-stage','work'].includes(x)), 'unexpected home content')
}
guard()
check(invoke(process.execPath,[cli,'--version'],work,'DSH version')===ver,'DSH mismatch')
if(install){
  guard()
  // No CLI replacement option. Both mkdir calls must win exclusive creation.
  fs.mkdirSync(profiles)
  fs.mkdirSync(dir)
  boot.initProfile(dir,template)
  const backup=scratch('before-add')
  for(const file of ['package.json','cordis.patch.yml','pnpm-workspace.yaml'])
    fs.copyFileSync(join(dir,file),join(backup,file),fs.constants.COPYFILE_EXCL)
}
const patchHash=digest(patch), workspace=join(dir,'pnpm-workspace.yaml'), workspaceHash=digest(workspace)
function verify(added) {
  guard()
  plain(profiles,true)
  plain(dir,true)
  check(exact(list(profiles),[name]),'another profile')
  for(const file of [patch,manifest,workspace])plain(file,false)
  check(digest(patch)===patchHash && digest(workspace)===workspaceHash &&
    fs.readFileSync(patch,'utf8').replace(/^#.*$/gm,'').trim()==='[]','unexpected patch or workspace')
  const m=readJSON(manifest)
  check(m.name==='dsh-profile-'+name && m.private===true && exact(m.dsh.profile.bundles,added?[...web,pkg]:web) &&
    exact(Object.keys(m.dependencies||{}),added?[pkg]:[]) && !m.scripts && !m.devDependencies &&
    !m.optionalDependencies && !m.peerDependencies,'manifest mismatch')
  if(added){
    check(m.dependencies[pkg].startsWith('file:') && fingerprint(moduleDir)===fingerprint(source),'package drift')
  } else check(!fs.existsSync(moduleDir),'package still present')
}
function dump(added){
  verify(added)
  const result=invoke(process.execPath,[cli,'--profile',name,'--dump-default-config'],work,'dump')
  check(result.includes('# == '+web[0]) && result.includes(web[1]),'missing Web layers')
  verify(added)
  return result
}
const extra="\n# == @local/ue2-dsh-s01\n- id: ue2-dsh-s01\n  name: '@local/ue2-dsh-s01'"
const initial=dump(!install)
const baseline=install?initial:initial.slice(0,-extra.length)
check(!baseline.includes('ue2-dsh-s01') && (install || initial===baseline+extra),'unexpected initial composition')
check(digest(archive)===expected,'archive drift')
verify(!install)
const args=install ? ['add',archive,'--offline','--ignore-scripts'] :
  ['remove',pkg,'--config.ignore-scripts=true','--config.offline=true']
invoke(process.execPath,[cli,'plugin','--profile',name,...args],work,'plugin '+args[0])
const final=dump(install)
check(final===(install?baseline+extra:baseline),'unexpected composition change')
console.log(JSON.stringify({name,root,action:args[0],receipt:install?receipt(name):null}))
'@
$proc = [Diagnostics.Process]::Start($start)
try {
  $out = $proc.StandardOutput.ReadToEndAsync()
  $err = $proc.StandardError.ReadToEndAsync()
  $proc.StandardInput.Write($worker)
  $proc.StandardInput.Close()
  $proc.WaitForExit()
  if ($proc.ExitCode -ne 0 -or $err.Result) {
    $detail = ($err.Result -split '\r?\n' | Where-Object { $_ -match '^Error: [a-zA-Z0-9 ._-]+$' } | Select-Object -First 1)
    if (!$detail) {
      $detail = ($err.Result -split '\r?\n' | Where-Object { $_ -match '^\[stdin\]:[0-9]+$|^  code: .[A-Z_]+.,?$' }) -join ' '
    }
    throw "G2 stopped. $detail Leave any new directory offline. No retry or replacement."
  }
  $result = $out.Result | ConvertFrom-Json
} finally {
  $proc.Dispose()
  if (Compare-Object $before @(Get-ProductionState)) { throw 'Production snapshot changed. Stop and investigate.' }
}
if ($result.action -eq 'add') {
  Write-Output "G2 INSTALL VERIFIED. Profile $($result.name). No Web boot."
  Write-Output "Keep private for rollback: $($result.receipt)"
} else {
  Write-Output "G2 REMOVAL VERIFIED. Profile $($result.name). Trial retained."
}
Write-Output "Trial directory: $($result.root)"
Write-Output 'Production process and configuration checks passed.'
