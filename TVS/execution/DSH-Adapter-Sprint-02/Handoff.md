# G2 production identity · review handoff

**HOLD for independent ChatGPT review. No local retry or rollback.**

The user reported that the first attempt stopped before the Node installation
worker. There was no trial directory, profile, rollback receipt, Web boot or
task dispatch. Production PID 33632 remained alive. No commands were issued
on that computer during this investigation.

## Current review

[0c411cd](https://github.com/berserkross/urgent-execution-skill/commit/0c411cd381c71221c5e8d285d2223694bc6dc354)
passed implementation review but rejected the reported Tailscale port.
The only change in each production script is the Tailscale hostname pattern.
It now also permits `:80` when explicitly present in the independently
approved list. Loopback still permits only an optional `:3080`. The Web
listener and `--port 3080` checks are unchanged.
The [installer](G2.ps1) and [standalone probe](Get-ProductionIdentity.ps1)
apply the [same ordered argument policy](README.md) with Windows native
tokenization. Hosted CI checks their shared source for equality.

The probe verifies two observations of PID 33632, its executable, launch
time, DSH entry, full arguments and ownership of TCP 3080. It returns only
a sanitized summary and a candidate FILETIME. It cannot authorize the
candidate. G2 still requires a separately approved timestamp for both
operations. The approved host list must be supplied independently to each.
No private hostname, production command line or real timestamp is committed.

The reported authority ports in order are `3080, 3080, 80`. CI exercises
this sequence with a synthetic device name. The actual hostname, command
and process identity remain unverified on the user machine.
See [verification](Verification.md) for limits. No user computer was accessed.
The pnpm resolver, profile checks, worker, rollback logic and bundle are
unchanged from the reviewed baseline. Direct-child changes alone do not gate G2.

## Earlier package-link failure

The original error did not identify a caller. The supplied layout places the
DSH package alias under `%USERPROFILE%\Documents\Codex\apps\deepseek-harness\node_modules`.
In [the original script](https://github.com/berserkross/urgent-execution-skill/blob/eac6ca875c25b683453ce356fcbc682c3c74bf32/TVS/execution/DSH-Adapter-Sprint-02/G2.ps1#L22-L44),
line 94 selects the DSH entry. Line 40 calls `Local-Path $candidate` on
`@deepseek-ai\dsh\lib\bin.js`. Walking up from the file reaches the package
directory link and line 32 throws `Path redirect refused.` The same old
check can fail for a linked pnpm executable at line 95.

[Windows x64 reproduction](https://github.com/berserkross/urgent-execution-skill/actions/runs/49517803449/job/152448978887)
created an isolated pnpm 12.29.0 installation with actual DSH rc.2 and
called just the two historical preflight functions. The stack matched
`Select-Artifact` and `Local-Path`. The runner reported the following two
directory symbolic links under the installation root.

| Alias | Observed target relative to node_modules |
|---|---|
| `@deepseek-ai\dsh` | `.pnpm\@deepseek-ai+dsh@0.3.0-rc.2_6605b42ebd4d0d1ed3f0057e44b3fc33\node_modules\@deepseek-ai\dsh` |
| `@pnpm\exe.win32-x64` | `.pnpm\@pnpm+exe.win32-x64@12.29.0\node_modules\@pnpm\exe.win32-x64` |

This identifies a deterministic failure on the reported layout. The original
unlabelled message alone cannot establish which path was reached first on
the user's machine. The full peer suffix and pnpm executable location above
were observed on the hosted runner.

## Earlier package-link review

[Windows x64 CI passed](https://github.com/berserkross/urgent-execution-skill/actions/runs/49519039526/job/152453338147)
on `420e345958463320096759a84dec7441d71a708a` before the process
identity change. Local Windows installation remains unverified.

- [Installer](G2.ps1) checks each path from the drive down. Only the DSH and
  pnpm artifact selectors may use the [listed aliases](README.md). No caller
  can provide an alternate trust root. Regular physical files remain supported.
- .NET reads the direct link and resolves a single hop. Both the store boundary
  and exact package layout must match. The peer suffix, if present, must be
  32 lowercase hex digits. The target is walked without link exceptions.
  The physical path is passed to the worker after hashing. A trusted, stable
  local installation and exclusive trial ownership remain prerequisites.
- The package-link change left the production snapshot and worker intact.
  The home, profile, agent directory, ledger, pnpm store and rollback receipt
  stay independent. No change to source, task mode, the archive or its digest.
- [Layout fixture](PnpmLayout.ps1) and [rehearsal](Rehearsal.ps1) are hosted
  CI tests. The fixture uses real tools and simulated production observations.
  [Verification](Verification.md) records the final run and tested limits.

## SHA-256

| Artifact | Digest |
|---|---|
| Get-ProductionIdentity.ps1 | `0df1f85c4fc313dec6a682be7d56318e367d3e7097cd3c63beea73afedaa3edf` |
| G2.ps1 | `ead2ba6fa05cf13ff4236a9ee194d63bee3ee09ad5c8ca4024ceb4e35a8ac33c` |
| DSH rc.2 lib/bin.js | `d35e3bd512c438ff509e4b0d0a39fc63d07076d340ea9d6a2a848c3a7c7e74ce` |
| pnpm 12.29.0 Windows x64 | `1ffb0d9c8257f30465125d9ebe25cb81b1a12f7e88aa37f53596428a8e3fc300` |
| Sprint 01 bundle | `41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf` |

The next action is independent review of these files and Windows CI evidence.
No local action is requested. Keep the existing Web instance running. No
Preview, activation, model access or merge is authorized.
