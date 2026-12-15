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

## Files and operator prerequisites

After review and clearance, use a clean, non-elevated PowerShell 7.4+ session started without a profile on Windows 11 x64. Choose a private
local folder outside Git, the production home and all profile trees. Keep
other writers out of the trial. For G2 only, leave the production `DSH_HOME` in the calling
shell so the script can identify the protected root. Check it matches the
running production home. `DSH_PROFILE`, `DSH_PROFILE_DIR`, `UE2_NATIVE_PROFILE`
and `UE2_TASK_PROFILE` must all be absent. If a check fails, stop. Never bypass
execution policy, relax a hash check or change a live profile to make this pass.

Save raw files under their exact names without editing their line endings.
The standalone probe needs only its own file and the existing installed tools. The commands below run locally from that folder. The installation
uses a local archive and offline pnpm. No registry download is required.

| File | SHA-256 |
|---|---|
| [Get-ProductionIdentity.ps1](Get-ProductionIdentity.ps1) | `0df1f85c4fc313dec6a682be7d56318e367d3e7097cd3c63beea73afedaa3edf` |
| [G2.ps1](G2.ps1) | `ead2ba6fa05cf13ff4236a9ee194d63bee3ee09ad5c8ca4024ceb4e35a8ac33c` |
| [ue2-dsh-s01.tgz](../DSH-Adapter-Sprint-01/ue2-dsh-s01.tgz) | `41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf` |

## Standalone read-only probe · reference pending review

Use a clean, non-elevated PowerShell 7.4+ session without a profile, with
local tool search paths and no transcript. Run only after separate clearance,
from the verified download directory. No DSH home or bundle is required for
this step. The probe reads Windows process and listener metadata, resolves
the local Node path and hashes the pinned DSH entry. It does not contact the port.

1. Consult the previously approved launch settings independently of PID 33632.
   Identify the exact ordered values of all `--trusted-host` arguments. Type
   those values only, separated by commas without spaces, at the masked prompt.
   Keep the list private. Do not copy a running process's command line or use
   the synthetic CI values as evidence. Stop if no independent record exists.
2. Verify the probe digest against the reviewed commit and run this block
   by itself. It does not run G2.

```powershell
& {
  $ErrorActionPreference = 'Stop'
  if ((Get-FileHash -LiteralPath .\Get-ProductionIdentity.ps1 -Algorithm SHA256).Hash -ne '0df1f85c4fc313dec6a682be7d56318e367d3e7097cd3c63beea73afedaa3edf') { throw 'Probe digest mismatch' }
  $approvedHosts = Read-Host -MaskInput 'Approved host values in order, comma separated'
  & .\Get-ProductionIdentity.ps1 -ExpectedTrustedHosts $approvedHosts
}
```

3. Expect a sanitized verification summary and one decimal
   `Candidate ProductionStartFileTimeUtc`. A refusal produces no candidate.
   Stop here. Review the value and process history independently. Windows
   FILETIME counts 100 ns ticks since 1601 UTC. To inspect its UTC date,
   use `[datetime]::FromFileTimeUtc([long](Read-Host 'Candidate FILETIME'))`.
   Compare with the known launch time, original process and any restart record.
   Two matching samples cannot establish continuity before the first sample.
4. Only after explicit approval, manually enter the original approved integer
   and the same independently approved host list in a separately authorized
   operation. Never pipe a probe result into G2, populate a parameter from
   live discovery or replace a stale pin automatically. Any uncertainty,
   changed process or failed check requires a stop and review.

## Exact identity policy

Both scripts require PID 33632, the discovered physical Node executable,
matching process names and creation times, the pinned rc.2 DSH package
alias or verified physical entry and sole ownership of TCP 3080 listeners.
The command must begin with that executable path, `node.exe` or `node`.
The only subsequent arguments, in order, are:

- `--max-old-space-size=1536` and the absolute DSH entry
- `web --no-open --port 3080`
- one `--trusted-host` and one authority for **each** approved value in order

There must be at least one loopback value (`127.0.0.1`, `localhost` or
`[::1]`) and exactly one device name of the form `device.tailnet.ts.net`.
Loopback values can be bare or carry `:3080`. The device name can be bare
or carry `:80` or `:3080`. Each authority must match the independently
approved list exactly, including its port, spelling, position and count.
If `:80` is approved, omitting it or substituting `:3080` fails. The Web
listener remains on TCP 3080. Duplicates, wildcards and unlisted options fail.
The private values are neither shipped nor inferred. The shorthand command
from the earlier rehearsal is no longer accepted. Windows parses complete
quoted or unquoted tokens. Embedded quotes and malformed quoting are refused.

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

Only after clearance in a separate clean session with the verified installer and archive, paste
the entire block. Save the raw downloads without changing encoding or line endings.
The installer checks the bundle again before extraction and
add. Use the original archive without unpacking it.

```powershell
& {
  $ErrorActionPreference = 'Stop'
  if ((Get-FileHash -LiteralPath .\G2.ps1 -Algorithm SHA256).Hash -ne 'ead2ba6fa05cf13ff4236a9ee194d63bee3ee09ad5c8ca4024ceb4e35a8ac33c') { throw 'Script digest mismatch' }
  if ((Get-FileHash -LiteralPath .\ue2-dsh-s01.tgz -Algorithm SHA256).Hash -ne '41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf') { throw 'Bundle digest mismatch' }
  [long]$approvedStart = Read-Host 'Previously verified UTC FILETIME for PID 33632'
  $approvedHosts = Read-Host -MaskInput 'Approved host values in order, comma separated'
  & .\G2.ps1 -ExpectedTrustedHosts $approvedHosts -ProductionStartFileTimeUtc $approvedStart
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
  if ((Get-FileHash -LiteralPath .\G2.ps1 -Algorithm SHA256).Hash -ne 'ead2ba6fa05cf13ff4236a9ee194d63bee3ee09ad5c8ca4024ceb4e35a8ac33c') { throw 'Script digest mismatch' }
  $receipt = Read-Host 'Paste the private G2 rollback receipt'
  [long]$approvedStart = Read-Host 'Previously verified UTC FILETIME for PID 33632'
  $approvedHosts = Read-Host -MaskInput 'Approved host values in order, comma separated'
  & .\G2.ps1 -ExpectedTrustedHosts $approvedHosts -ProductionStartFileTimeUtc $approvedStart -Rollback $receipt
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
