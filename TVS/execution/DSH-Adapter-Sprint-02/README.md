# Sprint 02 · G2 isolated installation only

**HOLD · Independent ChatGPT review required.** Do not retry either installer.
The first local preflight stopped on a reparse point before the Node worker
started. No trial, profile or rollback receipt exists for that attempt.
There is nothing to roll back. See the [hotfix handoff](Handoff.md).

The user reported 5.99 GiB available on
Windows 11, above the 2.5 GiB floor. The last report placed production DSH Web at PID
33632 with a Billion Context child and `$env:DSH_HOME\profiles\web`. Leave
both processes and the profile alone. Local installation is paused. Web startup,
activation, task dispatch, model access and merge are excluded. This procedure
supersedes Sprint 01's installation and rollback commands.

## Preflight and inputs

After review and clearance, use ordinary non-elevated PowerShell 7.4+ on Windows 11 x64. Choose a private
local folder outside Git, the production home and all profile trees. Keep
other writers out of the trial. Leave the production `DSH_HOME` in the calling
shell so the script can identify the protected root. Check it matches the
running production home. `DSH_PROFILE`, `DSH_PROFILE_DIR`, `UE2_NATIVE_PROFILE`
and `UE2_TASK_PROFILE` must all be absent. If a check fails, stop. Never bypass
execution policy, relax a hash check or change a live profile to make this pass.

Save these files by their exact names in the private folder and review the
script. The commands below run locally from that folder. The installation
uses a local archive and offline pnpm. No registry download is required.

| File | SHA-256 |
|---|---|
| [G2.ps1](G2.ps1) | `80c0201b8c914b5f5759fe34ba6ffcdfeeef9af7b5d15b89086c7c2cdbd390ac` |
| [ue2-dsh-s01.tgz](../DSH-Adapter-Sprint-01/ue2-dsh-s01.tgz) | `41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf` |

## Production identity required for both operations

Keep local execution on hold. The recorded PID alone cannot distinguish
the original process from a later instance with the same number. The
available record has no independently verified start time. Both reference
blocks require the same previously approved decimal Windows FILETIME
(`StartTime.ToFileTimeUtc()`, 100 ns ticks since 1601 UTC) for PID 33632.
Do not derive it automatically from the process being checked. An absent
value, a restart or an unreadable identity requires a stop and review.

Before and after the worker, Windows must report the expected Node executable
and the same start time. The executable must match the physical Node selected
by tool discovery. The command must begin with that path, `node.exe` or `node`,
then the exact absolute Windows path to the pinned DSH entry
under the installation below or its verified physical target, followed by
`web` with no other options except optional `--port 3080` or `--port=3080`.
PID 33632 must own the TCP listener on 3080 even when the port is implicit.
The script reads local socket metadata without connecting to the service.
Do not paste a production command line into reports.

Direct children can come and go independently. Their inventory does not
gate G2. A changed main process, listener ownership, profile inventory or
protected configuration still stops verification. If the final check fails,
preserve the trial and stop.

## Accepted tool paths

G2 checks Node.js v26.15.0, DSH rc.2 and the native pnpm 12.29.0 x64
executable. Physical paths remain supported. The reviewed package-link
root is fixed to
`%USERPROFILE%\Documents\Codex\apps\deepseek-harness\node_modules`.
It is independent of the production DSH home. Changing PATH or supplying
`-DshEntry` or `-PnpmExe` does not add a trusted root.

| Package alias under this root | Only accepted file | Required virtual-store package |
|---|---|---|
| `@deepseek-ai\dsh` | `lib\bin.js` | `@deepseek-ai+dsh@0.3.0-rc.2` with optional 32-hex peer suffix |
| `@pnpm\exe.win32-x64` | `pnpm.exe` | `@pnpm+exe.win32-x64@12.29.0` |
| `pnpm` | `pnpm.exe` | `pnpm@12.29.0` |

An alias must lead directly into the same root's physical
`.pnpm\<package>\node_modules\<exact package name>` directory. G2 uses
.NET to resolve the actual directory link, then checks the destination
and executable components again. The worker receives the physical path.
Server shares, device paths, traversal, redirects in parents or descendants,
and mismatched hashes stop installation. No link exception applies to
production, the trial, the archive or Node.

Keep the original tools installed. A different user profile, redirected
Documents folder, nonstandard store or packaged CLI may be refused. Stop on
a mismatch and report the sanitized stage. Do not relocate links, weaken
policy or reinstall the toolchain as a workaround.

## Install once · reference only until review

Only after clearance, in PowerShell 7.4+ from the folder containing the two verified files, paste
the entire block. Save the raw downloads without changing encoding or line endings.
The installer checks the bundle again before extraction and
add. Use the original archive without unpacking it.

```powershell
& {
  $ErrorActionPreference = 'Stop'
  if ((Get-FileHash -LiteralPath .\G2.ps1 -Algorithm SHA256).Hash -ne '80c0201b8c914b5f5759fe34ba6ffcdfeeef9af7b5d15b89086c7c2cdbd390ac') { throw 'Script digest mismatch' }
  if ((Get-FileHash -LiteralPath .\ue2-dsh-s01.tgz -Algorithm SHA256).Hash -ne '41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf') { throw 'Bundle digest mismatch' }
  [long]$approvedStart = Read-Host 'Previously verified UTC FILETIME for PID 33632'
  pwsh.exe -NoLogo -NoProfile -NonInteractive -File .\G2.ps1 -ProductionStartFileTimeUtc $approvedStart
  if ($LASTEXITCODE -ne 0) { throw 'Stop. Keep the trial offline.' }
}
```

**Stop after** `G2 INSTALL VERIFIED` **and** `Production process and configuration checks passed.`
Save the rollback receipt and trial location privately. Report only the result
or a sanitized error stage and whether production checks passed. No real task
probe, browser session or test Web process is part of G2. A successful dump
shows composition only. The child environment expires when the installer exits.

## Optional rollback of a completed, untouched G2 trial

Use this only for a deliberate rollback. It requires the receipt from that
installation and the same toolchain and production checks. It does not take
an arbitrary home, profile or PID. Run from the same verified folder.

```powershell
& {
  $ErrorActionPreference = 'Stop'
  if ((Get-FileHash -LiteralPath .\G2.ps1 -Algorithm SHA256).Hash -ne '80c0201b8c914b5f5759fe34ba6ffcdfeeef9af7b5d15b89086c7c2cdbd390ac') { throw 'Script digest mismatch' }
  $receipt = Read-Host 'Paste the private G2 rollback receipt'
  [long]$approvedStart = Read-Host 'Previously verified UTC FILETIME for PID 33632'
  pwsh.exe -NoLogo -NoProfile -NonInteractive -File .\G2.ps1 -ProductionStartFileTimeUtc $approvedStart -Rollback $receipt
  if ($LASTEXITCODE -ne 0) { throw 'Stop. Do not retry, delete or restore directories.' }
}
```

Expect `G2 REMOVAL VERIFIED` and unchanged production checks. The manager
removes only the UE2 dependency from the identified trial and verifies the
original Web layers. The trial itself, its store, backup and ledger stay in
place. There is no recursive cleanup or automatic retry. A receipt stops
working after rollback or after changes to the captured trees. If interrupted,
if production changes, or if the receipt fails, leave the trial offline. Do
not repeat initialization, guess a target or use Sprint 01's rollback steps.

See [verification and limitations](Verification.md) for the CLI contract,
test scope, guard behavior and remaining Windows checks.
