# Sprint 02 · G2 isolated installation only

**Prepared for user execution.** The user reported 5.99 GiB available on
Windows 11, above the 2.5 GiB floor. Production DSH Web is running at PID
33632 with a Billion Context child and `$env:DSH_HOME\profiles\web`. Leave
both processes and the profile alone. Installation is authorized. Web startup,
activation, task dispatch, model access and merge are excluded. This procedure
supersedes Sprint 01's installation and rollback commands.

## Preflight and inputs

Use ordinary non-elevated PowerShell 7.4+ on Windows 11 x64. Choose a private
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
| [G2.ps1](G2.ps1) | `b4abe6106d680adb70a9881ee6ee986ddfb22fd285f7889b246556d2215f77aa` |
| [ue2-dsh-s01.tgz](../DSH-Adapter-Sprint-01/ue2-dsh-s01.tgz) | `41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf` |

The script expects Node.js v26.15.0, the official npm distribution of
`@deepseek-ai/dsh@0.3.0-rc.2` and the native Windows x64 pnpm 12.29.0 binary.
It looks beside installed commands for the actual files. It never executes a
package-manager bootstrapper or an arbitrary DSH wrapper. Other installation
layouts may require explicit verified paths. If discovery alone fails, check
the paths locally with `Get-Command node.exe,dsh,pnpm | Select-Object Name,Source`.
Use `-DshEntry` for the installed `@deepseek-ai\dsh\lib\bin.js` and `-PnpmExe`
for the native `@pnpm\exe.win32-x64\pnpm.exe` only if known. Use the same options
for rollback. If either file is absent, stop. No toolchain installation or
upgrade is included.

## Install once

In PowerShell 7.4+ from the folder containing the two verified files, paste
the entire block. Save the raw downloads without changing encoding or line endings.
The installer checks the bundle again before extraction and
add. Use the original archive without unpacking it.

```powershell
& {
  $ErrorActionPreference = 'Stop'
  if ((Get-FileHash -LiteralPath .\G2.ps1 -Algorithm SHA256).Hash -ne 'b4abe6106d680adb70a9881ee6ee986ddfb22fd285f7889b246556d2215f77aa') { throw 'Script digest mismatch' }
  if ((Get-FileHash -LiteralPath .\ue2-dsh-s01.tgz -Algorithm SHA256).Hash -ne '41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf') { throw 'Bundle digest mismatch' }
  pwsh.exe -NoLogo -NoProfile -NonInteractive -File .\G2.ps1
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
  if ((Get-FileHash -LiteralPath .\G2.ps1 -Algorithm SHA256).Hash -ne 'b4abe6106d680adb70a9881ee6ee986ddfb22fd285f7889b246556d2215f77aa') { throw 'Script digest mismatch' }
  $receipt = Read-Host 'Paste the private G2 rollback receipt'
  pwsh.exe -NoLogo -NoProfile -NonInteractive -File .\G2.ps1 -Rollback $receipt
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
