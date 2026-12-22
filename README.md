# Urgent Execution · 急急如律令

**English** | [简体中文](README.zh-CN.md)

A portable Markdown skill for session-scoped agent workflows and progress reporting. **v2 Lite** helps an agent clarify the deliverable, prioritize the work, and verify the result. Extra adds progress updates and time estimates when there is enough evidence.

## Install v2 Lite

1. [Download the portable ZIP and SHA-256 checksum](https://github.com/berserkross/urgent-execution-skill/releases/tag/v2.0-lite).
2. Follow the [deployment guide](lite/DEPLOY.zh-CN.md), or give its [installation prompt](lite/INSTALL-PROMPT.zh-CN.md) to your agent. Confirm which instruction file your host loads before applying changes.
3. For a host with custom instructions only, paste the [complete inline instructions](lite/PASTE.zh-CN.md). The [Lite guide](lite/README.md) covers preview, rollback and other installation options.

## Use it

Put a command on the first line of your own message. Put the task on the next line, or put it after a slash command separated by one ASCII space.

| Mode | First-line commands |
|---|---|
| ON | `【急急如律令】` or `/urgent` |
| Extra | `【急急如律令extra】` or `/urgent-extra` |
| OFF | `【return 0】` or `/urgent-off` |

New sessions and forks start OFF. Ordinary ON clears Extra. Switching modes keeps authorized work running and leaves permissions and approvals in force. Extra aliases ignore ASCII case on the `extra` suffix and on the full slash command. If your host intercepts slash input, use the Chinese form.

## Extra in action on DeepSeek Harness (DSH)

In a local DSH test, this prompt split the work into three separate foreground PowerShell calls, with a pause before each result.

```text
【急急如律令extra】
Run A, B, and C in order. For each stage, make a separate foreground PowerShell call, wait about 25 seconds, and print UE2-A, UE2-B, or UE2-C. Confirm each marker before starting the next stage. Report the results and total elapsed time at the end.
```

The progress messages below are paraphrased from that run.

| Checkpoint | What DSH reported |
|---|---|
| Before A | A → B → C, about 25 seconds per stage and 75–80 seconds overall. Starting A. |
| After A | `UE2-A` confirmed. Starting B. |
| After B | `UE2-B` confirmed. Starting C. |
| At the end | All three markers confirmed. Reported total time was about 78 seconds. |

DSH sent the intermediate updates between tool calls, so the user could see the task advancing before the final reply. This test did not measure speedup or verify live updates during a single blocking call.

## Scope and references

- Lite uses the tools and progress channels the host already provides. It does not change model speed settings or claim measured speedups.
- [Behavior contract](lite/CONTRACT.md) · [Host acceptance guide](lite/ACCEPTANCE.zh-CN.md) · [Changelog](CHANGELOG.md)
- [Legacy v1.4 installation](INSTALL.md) · [Historical v1.1.0 benchmark](benchmarks/2026-11-19/report.zh-CN.md) · [Historical deployment report](reports/2026-11-19-installation-sync.md)
- [Contributor index and native v2 research](TVS/README.md) · [MIT License](LICENSE)
