# DSH 0.3.0-rc.2 compatibility record

**Source-level match with offline mocks. Host activation and Windows behavior remain unverified.**
The implementation targets the [release tag](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.2)
at [3c8592f5417a5cb74e52832ac656260f3a3b58ee](https://github.com/deepseek-ai/deepseek-harness/tree/3c8592f5417a5cb74e52832ac656260f3a3b58ee).
The downloaded tag archive had SHA-256
`651d5a8039813e4dbf66680adb25efb582ed885bb96d210e3be4940d46fe1220`.
The [published CLI](https://registry.npmjs.org/@deepseek-ai%2fdsh/0.3.0-rc.2)
tarball had SHA-256 `ea7632ce50de572d55abd24ca347287a04d11c8b3025140a3e65281ed2bcf439`.

For each of 16 npm packages at exactly this version the cloud audit checked the
download against registry SHA-512 integrity, then compared every shipped `src/`
file to the tag under the package's `repository.directory`. All **133/133**
matched byte for byte. The packages were `@deepseek-ai/dsh` and its siblings
with suffixes `-agent`, `-agent-loop`, `-agent-preset`, `-app-boot`, `-base`,
`-client-ui-commands`, `-commands`, `-home-paths`, `-llm`, `-official-bundles`,
`-plugin-manager`, `-sdk-jsonrpc-server`, `-session`, `-session-store` and
`-web-app`. This comparison excludes compiled outputs, other release files and
the user's installed binary. Paths below are relative to the pinned upstream tree.

## Native Web path

| Release evidence | Adapter behavior and limit |
|---|---|
| `packages/util/official-bundles/src/bundles.ts:10–18`, `packages/boot/app-boot/src/profile.ts:190–246,416–457`, `apps/cli/src/profile-boot.ts:107–171` | The shipped `web` template orders base then Web app. The home contains `profiles/<name>`. The template option replaces an existing custom profile. Require a new private home and an absent target. |
| `apps/cli/src/args.ts:175–213`, `apps/cli/src/plugin.ts:84–105`, `packages/boot/plugin-manager/src/operations.ts:305–393`, `apps/cli/reference/README.md:77–98` | CLI plugin operations forward to pnpm in the named profile and reconcile bundle declarations. A local tarball, exact DSH engine, empty patch layers and bundle order must be checked on site. Dumping layers cannot verify activation. |
| `packages/preset/agent-preset/skills/dsh-doc/references/host-plugin.md`, `packages/bundle/base/cordis.patch.yml:342–343` | Private ESM Host bundle, `dsh.bundle.patch`, YAML insert, injected commands and sessions, named apply, scoped registrations and cleanup. No client patch. Node 24.22.3 and 26.15.0 passed the [offline build matrix](Handoff.md). |
| `packages/interaction/commands/src/index.ts:41–80,124–131,269–290,350–465` | Register names without slash. The registry parses the line, mints an invocation ID, appends `command/run` with original arguments and provides the agent, signal and attachments. Match the live receipt before admitting. `command/done` closes it. Registry admission errors and cancellation differ from handler results. |
| `packages/client/ui-commands/src/client/service.ts:350–365,390–436`, `packages/client/ui-conversation/src/client/input/machine.ts:23–31,138–172` (tag) | All three use input claims so extra status text reaches a rejecting handler. Web rebuilds `/name ` plus args, even for a bare command. Decode the single empty separator only after matching the receipt. No promise of access to the pre-composer bytes. An absent registration can fall through to chat. |
| `packages/sdk/server/src/server.ts:412` and the registry implementation | SDK can call the same executor. Its `source.kind=user` label cannot authenticate a person. No `human_direct` assertion. Only a live matching native invocation in the armed disposable Web profile may use `native_command`. No transcript ingestion. See residual risk below. |
| `packages/core/session/src/{session.ts:33–55,types.ts:97–109,index.ts:75,store.ts:62–82}`, `packages/core/session-store/src/index.ts:405–416,757–788` | Require exact live session object and matching header ID. Scope by host, disposable profile, SHA-256 of session ID and creation milliseconds. Different IDs or generations start OFF. Fork seed events cannot re-admit a command. |
| `packages/llm/llm/src/message.ts:128–161,245–277` and `@deepseek-ai/dsh-llm` export `./message` | Host factory creates an immutable identified user-role text message with custom `ue2-command` source and command ID. Role describes message shape. Dynamic resolution and downstream treatment of the extension still need runtime validation. |
| `packages/core/agent-loop/src/agent.ts:168–186`, `inbox.ts:301–315` in the same directory, `packages/core/session-store/src/index.ts:757–778` | `followup` synchronously splices a next-turn message and wakes the agent. Check the same session, target, message ID and source, then require `sessions.flush` to return true. This means at least one listener participated and all settled successfully. No evidence of execution, completion, cost or model quality follows. |

## Delivery and recovery contract

1. Status is a read of current state with lazy OFF initialization. Unsupported
   attachments are rejected before execution, also checked in the handler.
   A task body while task mode is closed rejects the whole invocation. DSH
   records command arguments locally. Handler errors can clear a text-only Web
   draft. Preserve synthetic originals separately and check the command result.
2. For toggles and admitted tasks, `receiveNext` serializes order allocation,
   the unique scoped receipt, mode and optional task row in one SQLite write.
   Core retains no task text. The adapter alone handles DSH objects. OFF never
   touches an earlier task or cancels the agent.
3. After the commit, only that invocation may claim delivery. Persist a running
   checkpoint with the message ID before calling `followup`. A claim failure,
   missing splice, failed or absent flush, crash, or final write failure leaves
   an unresolved entry. No recovery worker or auto-retry exists. Only the
   dispatch record can reach `succeeded`, meaning inbox splice plus flush.
4. Reconcile unresolved entries manually by session, command ID, checkpoint
   message ID, command log and inbox history. A missing event alone cannot
   establish non-execution. Keep the hold until independently resolved. A new
   RPC gets a fresh ID, even for identical text. No cross-RPC deduplication or
   exactly-once external execution guarantee exists.

**Open boundary.** Synthetic non-user events are rejected in tests. An SDK or
other party that can invoke the same registry as Web can produce indistinguishable
receipts. The Web-only profile and closed task gate reduce exposure. They cannot
provide authenticated human provenance. Do not approve acceptance item 9 or
production use until the host supplies trusted ingress evidence or an independently
enforced client boundary has been demonstrated.
