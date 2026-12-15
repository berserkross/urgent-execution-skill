#requires -Version 7.4
# Standalone. No installer, state file, child process or automatic approval.
[CmdletBinding()]
param([string]$ExpectedTrustedHosts)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if (!$IsWindows -or [Environment]::OSVersion.Version.Build -lt 22000 -or
    [Runtime.InteropServices.RuntimeInformation]::OSArchitecture -ne 'X64') {
  throw 'Requires Windows 11 x64.'
}
try {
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
  # Pin the second independent sample to the first. Only the user can
  # approve a candidate. A replacement predating both samples is unknowable.
  $first = Read-ProductionIdentity 0 $ExpectedTrustedHosts
  $last = Read-ProductionIdentity $first.Start $ExpectedTrustedHosts
  if (!$first.Snapshot.Equals($last.Snapshot)) { throw 'Process changed.' }
} catch {
  throw 'Production identity verification failed. No candidate issued.'
}
'Verified twice: PID 33632, Node image, DSH entry, Web arguments, creation time and TCP 3080 owner.'
"Candidate ProductionStartFileTimeUtc = $($first.Start)"
'Independent review required. No installation or approval performed.'
