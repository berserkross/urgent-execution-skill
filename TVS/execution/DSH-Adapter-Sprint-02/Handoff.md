# G2 production identity · review handoff

**HOLD for independent ChatGPT review. No local retry or rollback.**

The user reported that the first attempt stopped before the Node installation
worker. There was no trial directory, profile, rollback receipt, Web boot or
task dispatch. Production PID 33632 remained alive. No commands were issued
on that computer during this investigation.

## Current review

The [installer](G2.ps1) binds PID 33632 to the local Node executable, a
previously verified UTC start time, the exact DSH Web command and TCP 3080
ownership at both snapshots. It compares the complete command by digest.
Changes to direct children alone do not stop G2. The pnpm resolver, protected profile and
configuration checks, worker and bundle remain byte-identical to those in
[the reviewed baseline](https://github.com/berserkross/urgent-execution-skill/commit/e4c757fa421cf43890c791b70071ebd70b37eaf4).

The [required start time](README.md) is absent from the local evidence
supplied so far. Neither install nor rollback can proceed without a verified
value. Do not substitute a live PID lookup. The exact Windows command spelling
and listener ownership on the user's machine also remain unverified.
See [verification](Verification.md) for regression evidence and limits.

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
| G2.ps1 | `80c0201b8c914b5f5759fe34ba6ffcdfeeef9af7b5d15b89086c7c2cdbd390ac` |
| DSH rc.2 lib/bin.js | `d35e3bd512c438ff509e4b0d0a39fc63d07076d340ea9d6a2a848c3a7c7e74ce` |
| pnpm 12.29.0 Windows x64 | `1ffb0d9c8257f30465125d9ebe25cb81b1a12f7e88aa37f53596428a8e3fc300` |
| Sprint 01 bundle | `41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf` |

The next action is independent review of these files and Windows CI evidence.
No local action is requested. Keep the existing Web instance running. No
Preview, activation, model access or merge is authorized.
