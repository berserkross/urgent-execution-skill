# Resource and safety decision

> **Sprint 01 historical record.** For the approved installation only, use the
> [Sprint 02 G2 procedure](../DSH-Adapter-Sprint-02/README.md). The newer snapshot
> reports 5.99 GiB available and an active production Web process. Do not run
> the old initialization, startup or rollback instructions below.

**HOLD Windows testing.** The user's read-only inspection found DSH 0.3.0-rc.2,
an explicit production DSH_HOME, unset DSH_PROFILE and DSH_PROFILE_DIR, and no
matching DSH or Node processes in the listing. Approximate physical RAM was
15.61 GiB with **2.05 GiB available**, about **0.45 GiB below** the 2.5 GiB
protection floor. This was a point-in-time report. Process absence alone cannot
open the gate. Production paths, profile names and manifest hashes stay private.

| Gate | Decision |
|---|---|
| Cloud source and tests | Completed using local Node, Python, disposable SQLite and mock services. Public release retrieval and GitHub CI were the only external dependencies of this verification. |
| Windows discovery, install and launch | No remote connection or Windows operations. Require a fresh read-only inventory, available RAM at or above 2.5 GiB and explicit permission. Recheck before each step. Use one trial process and stop it on pressure. |
| Profile | Generated name and separate home, agent root and working directory. Exact launch arguments, marker, empty user layers, explicit three-bundle list and existing regular ledger required. Reject redirected paths and Git worktrees. The stage helper does not replace profiles. See [procedure](Installation.md). |
| Task and model | No real task, model call, API budget, credential access or model route change. Task delivery is closed unless UE2_TASK_PROFILE exactly equals the new profile at activation. Leave it unset. It is an operator switch, not authentication. Actual dispatch can wake the agent and incur costs. It requires separate approval, a trustworthy ingress boundary and a safe test route. |
| Data | Ledger at `<trial>/state/admission.sqlite` outside Git stores opaque scope, receipt IDs, state and checkpoint metadata. Host command logs can contain full text. Use synthetic data only. Keep the home, backup, any journals, profile, log, hashes and browser state private. Do not publish dumps. |
| Recovery | Missing or changed state, duplicate IDs or uncertain external outcome require inspection. Preserve the original ledger. Do not replace it with a fresh store for an existing session. Stop on installation errors, backup drift or any production change. Follow the scoped rollback only. |

The launcher guard runs inside plugin activation. It cannot protect against
a prior wrong-profile CLI operation, malicious local files, sandbox escape or
another caller of the same command API. A private directory, exclusive access,
no overlays, no external clients, verified bundle digest and a clean offline
environment are operator prerequisites. The procedure has not been run in
PowerShell or against DSH. No Preview, performance or resource-usage claim.
