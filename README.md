# Urgent Execution · 急急如律令

**English** | [简体中文](README.zh-CN.md)

A portable Markdown skill for session-scoped agent workflows and progress reporting. **v2 Lite** helps an agent clarify the deliverable, prioritize the work, and verify the result. Extra adds progress updates and time estimates when there is enough evidence.

## Install v2 Lite

1. [Download the portable ZIP and SHA-256 checksum](https://github.com/berserkross/urgent-execution-skill/releases/tag/v2.0-lite).
2. Use `DEPLOY.zh-CN.md` or `INSTALL-PROMPT.zh-CN.md` bundled in the ZIP. For a source checkout, use this [installation guide](INSTALL.md). Confirm which instruction file your host loads before applying changes.
3. For a host with custom instructions only, paste `PASTE.zh-CN.md` from the same package or [source checkout](lite/PASTE.zh-CN.md).

## Use it

Put a command on the first line of your own message. Put the task on the next line, or put it after a slash command separated by one ASCII space.

| Mode | First-line commands |
|---|---|
| ON | `【急急如律令】` or `/urgent` |
| Extra | `【急急如律令extra】` or `/urgent-extra` |
| OFF | `【return 0】` or `/urgent-off` |

New sessions and forks start OFF. Ordinary ON clears Extra. Switching modes keeps authorized work running and leaves permissions and approvals in force. The released `v2.0-lite` package ignores ASCII case for Extra only. In this checkout all commands ignore ASCII case, including `/URGENT` and `【RETURN 0】`. Use lowercase across versions. If your host intercepts slash input, use the Chinese form.

## Extra in action on DeepSeek Harness (DSH)

The PowerShell example below is historical. In a [separate DSH Web test](reports/dsh-lite.zh-CN.md), the candidate used a synthetic timer. Chrome showed both progress updates before the final reply. The turn took 132 seconds, beyond the initial 80–95 second estimate. The agent did not revise it.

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

All three runs recorded updates between tool calls. Only one included an overall estimate range. See the [DSH results](reports/dsh-lite.zh-CN.md). This test did not measure speedup or verify live updates during a single blocking call.

## Scope and references

- Lite uses the tools and progress channels the host already provides. It does not change model speed settings or claim measured speedups.
- [Behavior contract](lite/CONTRACT.md) · [Host acceptance guide](lite/ACCEPTANCE.zh-CN.md) · [Changelog](CHANGELOG.md)
- [Legacy v1.4 installation](legacy/INSTALL.md) · [Historical v1.1.0 benchmark](benchmarks/2026-11-19/report.zh-CN.md) · [Historical deployment report](reports/2026-11-19-installation-sync.md)
- [Release audit](docs/AUDIT.zh-CN.md) · [DSH design](docs/DSH-Design.zh-CN.md) · [Development archive](https://github.com/berserkross/urgent-execution-skill/tree/docs-dev/TVS) · [MIT License](LICENSE)
