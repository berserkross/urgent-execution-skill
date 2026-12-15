# UE2 DSH Adapter Sprint 01

**Status:** ACTIVE — DESIGN / CORE BRIDGE ONLY  
**Base:** `ue2/fast-track-core`  
**Branch:** `ue2/dsh-adapter-sprint-01`  
**Authorization:** isolated development and testing only. Production profile, production plugin state, credentials, model routing, and formal experiment API budgets are out of scope.

## Objective

Deliver a locally installable DSH Web Host bundle that exposes native `/urgent`, `/urgent-off`, and `/urgent-status` controls, persists per-session state, and submits accepted task text at most once. Do not claim Preview readiness until a real Windows DSH Web profile has loaded the bundle and passed the acceptance matrix.

## Architecture decision

Use DSH's native human-facing command plane (`ctx.commands.register`) rather than prompt interception. The command handler receives the exact Agent, stable command invocation ID, and raw command input. It must use only the receiving Agent's session scope. Do not infer human authority from model/tool/session transcript text.

The Core event order is Core-local and must be assigned atomically by `CoreStore.receiveNext()`; DSH Session sequence numbers include unrelated event types and must not be reused as Core order. `CoreStore.ensure()` creates a session scope idempotently without resetting an existing scope.

For task submission, retain the exact accepted receipt and a durable dispatch/outcome checkpoint. Never automatically retry a task after an unknown external outcome. Verify DSH's inbox API and its persistence semantics before implementing the final dispatch boundary. Use an explicit UE2 message source, not a fabricated `human_direct` event.

## Work packages

| ID | Scope | Exit evidence |
|---|---|---|
| DSH-01 | Confirm running DSH version, profile isolation, plugin loading contract | Version/config evidence; production profile untouched |
| DSH-02 | Native command bundle and three commands | Package manifest, bundle patch, unit tests |
| DSH-03 | Core session bridge and persistent store | ensure/receiveNext tests, restart/replay tests |
| DSH-04 | Exactly-once admission and dispatch boundary | duplicate invocation and unknown-outcome tests |
| DSH-05 | Isolated Windows DSH Web integration | real profile activation and browser command tests |
| DSH-06 | Independent review and handoff | CI, acceptance report, rollback procedure |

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

The Core prototype has offline tests only. The real DSH Web adapter is not yet implemented or installed. Windows hardware availability and current DSH runtime/profile configuration have not been inspected in this turn. No production behavior has been changed.
