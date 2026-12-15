# Sprint 01 checkpoint · 2026-12-15 UTC

> **Sprint 01 historical record.** For the approved installation only, use the
> [Sprint 02 G2 procedure](../DSH-Adapter-Sprint-02/README.md). The newer snapshot
> reports 5.99 GiB available and an active production Web process. Do not run
> the old initialization, startup or rollback instructions below.

**Independent offline review passed. Windows installation approval pending.**

ChatGPT performed the independent offline review. User sign-off remains pending.

The implementation and archive are pinned at
[7d988800aeca4ef5d230beb9c48984973f30ab1b](https://github.com/berserkross/urgent-execution-skill/commit/7d988800aeca4ef5d230beb9c48984973f30ab1b)
on `ue2/dsh-adapter-sprint-01`. No merge to main. Start with the
[WBS](Plan.md), [API findings](Compatibility.md), [safety gate](Safety.md)
and [installation and rollback](Installation.md). The [archive](ue2-dsh-s01.tgz)
is 8,761 bytes, SHA-256 `41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf`.
The 17 implementation files matched local Git bytes via HTTP 200 from both
the commit and branch Raw endpoints at delivery.

## Final delivery revision

[861ab59](https://github.com/berserkross/urgent-execution-skill/commit/861ab59ebb3ff33e0a1730e89796e2bcece5f7c8)
updates installation checks and CI. The Core, Adapter and archive remain byte-identical
to the independently accepted checkpoint `fcbbe2a`. Keep the accepted digest above.
No profile, credentials, model settings or task switch were provisioned.

| Linux verification | Node 24.22.3 | Node 26.15.0 |
|---|---|---|
| Core / Adapter mocks / compatibility | 17/17 · 17/17 · 62/62 | 17/17 · 17/17 · 62/62 |
| Rebuild, packed entry, 11 files and SHA-256 | Identical | Identical |
| GitHub Actions | [Passed](https://github.com/berserkross/urgent-execution-skill/actions/runs/49448770785/job/152216681974) | [Passed](https://github.com/berserkross/urgent-execution-skill/actions/runs/49448770785/job/152216682328) |

[Skill validation passed](https://github.com/berserkross/urgent-execution-skill/actions/runs/49448770833).
Both matrix jobs parsed the six PowerShell blocks, tested the stable version
range and exercised the trial guards on synthetic paths. They verified the
committed package, rebuilt it, validated it again and checked for binary drift.
The cloud rebuild used Python 3.12.14. Node 26.15.0 came from the official
Linux x64 archive checked against its [published checksum](https://nodejs.org/dist/v26.15.0/SHASUMS256.txt).

**Installation findings.** The pinned rc.2 CLI calls template replacement
before a boot-free dump. The dump still writes the trial root configuration.
Only the initial call may name the template, after rejecting any existing
profiles directory. Subsequent commands recheck the unique trial, isolated
roots, exact profile, empty patch and production snapshot. Keep
`UE2_TASK_PROFILE` absent at every step.

**Windows toolchain.** The user confirmed Node.js v26.15.0 and pnpm 12.29.0
are installed locally. Independent testing of pnpm 12.29.0 in the actual
DSH Windows installation workflow is still pending.

**Cloud installation simulation.** The release CLI forwards plugin arguments
to pnpm. On Linux, pnpm 11.25.0
added the local archive offline with scripts disabled in a fresh synthetic
profile and resolved its declared patch. Its `remove --ignore-scripts` failed
with an unknown option. A fresh add/remove cycle passed with the documented
config flags and verified package absence. This exercised pnpm directly.
The DSH wrapper, live bundle registration, Windows paths and actual rollback
still require separate approval and validation.

## Reproduction and evidence

Run at repository root in a cloud checkout once per Node version above with Python 3.12.
The PowerShell guard check uses pwsh 7 on the Linux CI runner.
No dependencies, DSH, credentials or external model connections are needed.

```sh
pwsh -NoProfile -File tests/dsh/installation.ps1
node --test tests/core/*.test.mts
node native/core/demo.mts
python3 -B tests/core/compat.py
node --test tests/dsh/*.test.mjs
python3 -B native/dsh/build.py --check
```

| Check | Actual result |
|---|---|
| Baseline ed44737777cbc98ba3cd833bc9324853441abd9a | 16/16 Core locally. [Offline CI](https://github.com/berserkross/urgent-execution-skill/actions/runs/49444111007) and [skill validation](https://github.com/berserkross/urgent-execution-skill/actions/runs/49444110947) passed. No prior bridge or CI failure. |
| Core at implementation commit | 17/17, zero failures or skips. Demo completed. 62 legacy guide compatibility vectors passed. |
| Adapter mocks | 17/17, zero failures or skips. Covers Web separator, default OFF, session and generation isolation, resume, changed text under duplicate ID, concurrent replay, OFF during flush, disabled tasks, invalid or missing provenance and unsupported attachments. |
| Injected failures | Missing task, pre-send checkpoint, exception after send, missing or wrong splice, false or rejected flush, final write, failed admission and unknown outcome after reopen all handled. No duplicate send on replay. |
| Archive | Two builds produced the same digest. Verified 11 allowlisted files and metadata against source, script-free manifest, patch and packaged imports under temporary node_modules. Mock apply, profile overrides, extra bundles, user patch, missing ledger, restart and duplicate checks passed. |
| GitHub Actions on implementation commit | [Offline Core and DSH](https://github.com/berserkross/urgent-execution-skill/actions/runs/49446456013) passed including both test suites, demo, compatibility and bundle validation. [Validate skill](https://github.com/berserkross/urgent-execution-skill/actions/runs/49446456009) passed. |

The first archive test rejected a sandbox's empty `.git` placeholder. The guard
now rejects nonempty Git metadata directories and worktree pointer files. The
fixture exercises a Git HEAD. No failed offline checks remain. For a rebuild,
run `python3 -B native/dsh/build.py` in a disposable checkout. The builder
strips only erasable Core types and rewrites local paths for plain ESM under
node_modules. The check compares expanded bytes and tar metadata so compressor
differences do not mask a source mismatch. Verify the distributed compressed
file separately against the stated digest.

## Resume boundary

- [Source](../../../native/dsh), [Core](../../../native/core) and
  [tests](../../../tests/dsh) are separate from the release skill. No host
  configuration or user profile was edited. No DSH process or model was invoked.
- Real Cordis loading, CLI path behavior, Web command rendering, resolver access
  to the Host factory, storage participation, human origin, runtime restart,
  busy-agent behavior and rollback remain unverified. The packed entry test
  used a mock context with dispatch disabled. Task tests used an injected mock
  factory and agent. Dispatch success refers only to a witnessed inbox write
  and participating flush.
- Keep task mode closed. An SDK invocation can look identical to Web. A second
  RPC has a new ID. Never replay an uncertain submission. Do not assume
  attachment support or rely on the composer preserving rejected text.
- Stop here. Await explicit Windows installation approval and fresh memory
  evidence of at least 2.5 GiB available. Recheck profile inventory before any
  write. Installation approval alone cannot authorize Web startup or task
  dispatch. No Preview or merge approval has been granted.
