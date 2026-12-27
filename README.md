# Urgent Execution · 急急如律令

**English** | [简体中文](README.zh-CN.md)

A portable Markdown skill for session-scoped agent workflows and progress reporting. **v2 Lite** helps an agent clarify the deliverable, prioritize the work, and verify the result. Extra adds progress updates and time estimates when there is enough evidence.

## Install v2 Lite

1. [Download the portable ZIP and SHA-256 checksum](https://github.com/berserkross/urgent-execution-skill/releases/latest).
2. Use `DEPLOY.zh-CN.md` or `INSTALL-PROMPT.zh-CN.md` bundled in the ZIP. For a source checkout, use this [installation guide](INSTALL.md). Confirm which instruction file your host loads before applying changes.
3. For a host with custom instructions only, paste `PASTE.zh-CN.md` from the same package or [source checkout](lite/PASTE.zh-CN.md).

## Use it

Put a command on the first line of your own message. Put the task on the next line, or put it after a slash command separated by one ASCII space.

| Mode | First-line commands |
|---|---|
| ON | `【急急如律令】` or `/urgent` |
| Extra | `【急急如律令extra】` or `/urgent-extra` |
| OFF | `【return 0】` or `/urgent-off` |

New sessions and forks start OFF. Ordinary ON clears Extra. Switching modes keeps authorized work running and leaves permissions and approvals in force. `v2.0-lite` ignored ASCII case for Extra only. Starting with `v2.0.1-lite`, all commands ignore ASCII case, including `/URGENT` and `【RETURN 0】`. Use lowercase across versions. If your host intercepts slash input, use the Chinese form.

## Extra in action on DeepSeek Harness (DSH)

In an [isolated DSH Web test](reports/dsh-lite.zh-CN.md), a stage expected to take 6 seconds took 45. Extra withdrew its estimate before the last stage finished and explained why it could not give a reliable new one. The earlier PowerShell example below shows how updates appear between stages.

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

- Lite uses the host's tools and progress channels and leaves model speed settings unchanged. In [eight DSH Web trials](benchmarks/2026-12-28/README.md), the unmodified host already ran all three reads concurrently. Neither ON nor Extra beat the corresponding uninstalled run. In [four delegation trials](benchmarks/2026-12-28/subagents.zh-CN.md), three succeeded and the test guard blocked one in error. These small samples do not establish a general speedup.
- [Behavior contract](lite/CONTRACT.md) · [Host acceptance guide](lite/ACCEPTANCE.zh-CN.md) · [Changelog](CHANGELOG.md)
- [Legacy v1.4 installation](legacy/INSTALL.md) · [Historical v1.1.0 benchmark](benchmarks/2026-11-19/report.zh-CN.md) · [Historical deployment report](reports/2026-11-19-installation-sync.md)
- [Release audit](docs/AUDIT.zh-CN.md) · [DSH design](docs/DSH-Design.zh-CN.md) · [Development archive](https://github.com/berserkross/urgent-execution-skill/tree/docs-dev/TVS) · [MIT License](LICENSE)
