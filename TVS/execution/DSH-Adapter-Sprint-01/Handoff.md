# Sprint 01 checkpoint · 2026-12-15 UTC

**Ready for review and later isolated installation validation. Windows HOLD.**
The implementation and archive are pinned at
[7d988800aeca4ef5d230beb9c48984973f30ab1b](https://github.com/berserkross/urgent-execution-skill/commit/7d988800aeca4ef5d230beb9c48984973f30ab1b)
on `ue2/dsh-adapter-sprint-01`. No merge to main. Start with the
[WBS](Plan.md), [API findings](Compatibility.md), [safety gate](Safety.md)
and [installation and rollback](Installation.md). The [archive](ue2-dsh-s01.tgz)
is 8,761 bytes, SHA-256 `41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf`.
The 17 implementation files matched local Git bytes via HTTP 200 from both
the commit and branch Raw endpoints at delivery.

## Reproduction and evidence

Run at repository root in a cloud checkout with Node 24.22.3 and Python 3.12.
No dependencies, DSH, credentials or external model connections are needed.

```sh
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
- Next review instruction — inspect this commit offline, especially the native
  authority boundary, crash windows and the profile procedure. Report findings
  before requesting any Windows action. Require fresh adequate memory and
  explicit authorization. Do not install, boot, enable task delivery, merge or
  announce Preview on the strength of this checkpoint.
