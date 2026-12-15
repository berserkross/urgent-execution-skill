# UE2 DSH Adapter Sprint 01

> **Sprint 01 historical record.** For the approved installation only, use the
> [Sprint 02 G2 procedure](../DSH-Adapter-Sprint-02/README.md). The newer snapshot
> reports 5.99 GiB available and an active production Web process. Do not run
> the old initialization, startup or rollback instructions below.

**Status:** OFFLINE ACCEPTED · WINDOWS INSTALLATION HOLD
**Base:** `ue2/fast-track-core`  
**Branch:** `ue2/dsh-adapter-sprint-01`  
**Authorization:** isolated development and testing only. Production profile, production plugin state, credentials, model routing, and formal experiment API budgets are out of scope.

## Objective

Deliver a locally installable DSH Web Host bundle that exposes native `/urgent`, `/urgent-off`, and `/urgent-status` controls, persists per-session state, and submits accepted task text at most once. Do not claim Preview readiness until a real Windows DSH Web profile has loaded the bundle and passed the acceptance matrix.

## Architecture decision

Use DSH's native human-facing command plane (`ctx.commands.register`) rather than prompt interception. The command handler receives the exact Agent, per-execution command invocation ID, and raw command input. It must use only the receiving Agent's session scope. Do not infer human authority from model/tool/session transcript text.

The Core event order is Core-local and must be assigned atomically by `CoreStore.receiveNext()`; DSH Session sequence numbers include unrelated event types and must not be reused as Core order. `CoreStore.ensure()` creates a session scope idempotently without resetting an existing scope.

For task submission, retain the exact accepted receipt and a durable dispatch/outcome checkpoint. Never automatically retry a task after an unknown external outcome. See [release evidence](Compatibility.md) for inbox semantics and delivery limitations. Use an explicit UE2 message source, not a fabricated `human_direct` event.

## Work packages

| ID | Scope | Current exit evidence | Status |
|---|---|---|---|
| DSH-01 | Release and isolation | [rc.2 audit](Compatibility.md), [resource gate](Safety.md). Live profile inventory deferred. | Source verified |
| DSH-02 | Native Web bundle | Three commands, packed entry and patch validated offline | Offline pass |
| DSH-03 | Core bridge | Atomic ordering, isolation, restart and replay tests | Offline pass |
| DSH-04 | Admission and delivery | Per-invocation deduplication and unknown-outcome holds. Real inbox untested. | Mock pass only |
| DSH-05 | Windows Web lifecycle | [Disposable procedure](Installation.md). No installation, activation, browser or removal test. | HOLD |
| DSH-06 | Independent review and handoff | [ChatGPT review and test evidence](Handoff.md). Independent offline review passed. Windows installation approval pending. Dual-Node CI passed. | Offline accepted |

## Acceptance matrix

1. Fresh test session is OFF.
2. `/urgent` switches ON without a model request.
3. `/urgent <task>` switches ON and submits the task once.
4. `/urgent-off` switches OFF without a model request.
5. `/urgent-status` reports the current session state without a model request.
6. Same command invocation ID replayed or redelivered does not enqueue twice.
7. Two sessions remain isolated; a fork/new session starts OFF.
8. State survives DSH process restart and session resume.
9. Tool, model, scheduled, peer, SDK, and background-origin content cannot control state.
10. Attachments are rejected safely until explicitly implemented.
11. Store failure, missing receipt, or unknown external dispatch outcome fails closed and does not auto-retry.
12. Test bundle can be removed without changing production profile or skill installation.

## Environment and safety gates

The user confirmed Node.js v26.15.0 and pnpm 12.29.0 on Windows. The cloud
installation simulation used pnpm 11.25.0. Independent testing of pnpm 12.29.0
in the actual DSH Windows installation workflow is still pending.

- First perform read-only discovery of the actual Windows DSH executable, version, active profile, profile path, plugin rows, and available memory.
- Never use `--from-default-profile` against an existing profile: it replaces the target profile.
- Create a uniquely named disposable profile from the shipped `web` template only after verifying that the name does not exist. Do not guess the profile name or path.
- Do not edit production `$DSH_HOME/profiles/desktop`, `web`, or any user profile. Do not edit the home-level patch.
- Keep runtime SQLite data under a dedicated DSH state path, never in Git.
- Do not install into production, alter credentials, switch models, run user tasks, or consume formal experiment API budget.
- Do not run package-manager scripts without reviewing and obtaining approval for pending build scripts.
- Before local installation, back up only the newly created test profile's relevant state. Keep the test profile isolated and disposable.
- If physical memory is below the G0 safety threshold, stop local runtime testing; continue source-level work and CI only.

## Rollback

Stop the test DSH process; remove only the Sprint bundle from the disposable test profile using the supported plugin manager; verify the bundle is absent and the production profile's manifest and patch hashes are unchanged. Preserve the Sprint branch and test logs. Never use broad recursive deletion against a guessed path.

## Current known limitations

Items 1–8, 10 and 11 have offline evidence only. Item 9 remains open because
the native receipt cannot authenticate a Web user against another registry
caller. Item 12 requires a later authorized installation and removal. No
Windows runtime or Preview acceptance has been granted.
