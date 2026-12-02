# Urgent Execution · 急急如律令

**English** | [简体中文](README.zh-CN.md)

> A session-scoped execution-speed skill for AI agents: one line to turn it on, one line to turn it off.

![version](https://img.shields.io/badge/version-1.3.0-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![hosts](https://img.shields.io/badge/hosts-Claude%20Code%20%7C%20DSH%20%7C%20Codex%20%7C%20DeepTutor-8A2BE2)

## What it is

`urgent-execution` is a Markdown skill for AI agents. It does not bind to a model, API, tool name, or installation path; it defines a policy for the **current session**:

- OFF by default.
- When the first physical line of a new message from the user is exactly `【急急如律令】` or `/urgent`, the current session turns ON. `/urgent` may be followed by one ASCII space and the task.
- When the first physical line is exactly `【return 0】` or `/urgent-off`, it turns OFF.
- New sessions and new forks start OFF; other sessions are unaffected.
- Reading, installing, quoting, or auto-discovering this skill does not activate it.

When ON, the skill asks the agent to minimize time-to-verified-delivery while meeting explicit requirements and necessary verification: ask focused questions early, parallelize independent work, avoid repeated approvals, put verification on the critical path, and ship usable parts while fixing defects. It does **not** change model endpoints, credentials, or permissions, and it never bypasses safety mechanisms in the name of urgency.

## Features

- **Session-scoped**: ON/OFF affects only the current session.
- **First-line protocol**: only an exact first physical line switches state; commands in the body, quotes, or code blocks do not.
- **Dual tokens**: the Chinese phrase and `/urgent` are equivalent; use whichever you prefer.
- **Shared core**: one `SKILL.md`, adaptable to Claude Code, DeepSeek Harness, OpenAI Codex, and DeepTutor.
- **Reversible install**: a skill file plus a short route; delete them to roll back.
- **Honest levels**: distinguishes strict adaptation from best-effort adaptation.

## Repository layout

```text
.
├── README.md          # English (this file)
├── README.zh-CN.md    # 简体中文
├── INSTALL.md         # per-host manual install
├── INSTALL.zh-CN.md   # 安装指南（中文）
├── LICENSE
├── CHANGELOG.md
├── .gitignore
├── 02-编写迭代与验证报告.md
├── 03-通用安装交付文档.md
├── installer/
│   └── install.py     # 3×2 install matrix (standard library only)
├── tests/
│   └── validate.py    # protocol and installer checks
└── urgent-execution/
    └── SKILL.md
```

> The two documents remain at the repository root so that path references inside `SKILL.md` stay valid and the hashes of installed copies do not change.

## Quick start (installer)

The repository ships a single-file installer, `installer/install.py`, using only the Python standard library. Three token sets × two scopes give six ways to install:

| Token set | One host only | Every host detected on this PC |
|---|---|---|
| Chinese only (`【急急如律令】` / `【return 0】`) | `python installer/install.py --harness cc --tokens cn` | `python installer/install.py --harness all --tokens cn` |
| Slash only (`/urgent` / `/urgent-off`) | `python installer/install.py --harness dt --tokens slash` | `python installer/install.py --harness all --tokens slash` |
| Both (default) | `python installer/install.py --harness codex --tokens both` | `python installer/install.py --harness all --tokens both` |

- `--harness`: `cc`, `codex`, `dsh`, `dt`, or `all`. `all` installs only what it detects: `~/.claude`, `~/.codex`, `DSH_HOME` (default `~/.dsh`), and the DeepTutor data directory.
- `--dry-run`: print the plan without writing.
- `--uninstall`: remove the skill directory and route block, leaving everything else intact.
- `--dt-skills-root <path>`: point at a non-standard DeepTutor skills root.
- The installer prunes `SKILL.md` (description, activation bullets, task and exit clauses) to the chosen token set and writes `variant: cn|slash|both` to the frontmatter; `both` is byte-identical to the repository file. The DeepTutor always-on router is pruned the same way.
- Modified files are backed up as `*.bak-<timestamp>`; routes live in a `<!-- urgent-execution:begin/end -->` block, so re-installs replace the block in place and legacy unmarked routes are upgraded. The installer never touches model endpoints, credentials, permissions, or unrelated settings.

> **Why there is no `.exe`**: the installer is pure standard-library Python and runs on all four hosts and in CI. Packaging an exe adds a PyInstaller supply chain, platform lock-in, and antivirus false positives without buying anything: `install.py` already is the single file you distribute.

## Quick start (manual)

| Host | Skill file | Route / adapter |
|---|---|---|
| Claude Code | `~/.claude/skills/urgent-execution/SKILL.md` | `~/.claude/CLAUDE.md` |
| DeepSeek Harness (DSH) | `.dsh/skills/urgent-execution/SKILL.md` | `.dsh/AGENTS.md` |
| OpenAI Codex | `~/.codex/skills/urgent-execution/SKILL.md` | `~/.codex/AGENTS.md` |
| DeepTutor | account-level skill root `<skills>/urgent-execution/SKILL.md` | `urgent-execution-router/SKILL.md` (with `always: true`) in the same root |

> Paths and configuration files vary by host version. Read [03-通用安装交付文档.md](03-通用安装交付文档.md) (in Chinese) and confirm the actual root and entry point before installing; do not copy paths blindly.

Full manual steps for each host: [INSTALL.md](INSTALL.md).

## Let your agent install it

Copy this prompt into the agent you are running (Claude Code, DSH, Codex, or DeepTutor). It installs only for that harness; run it once in each harness if you want all four.

```text
You are installing the "urgent-execution" skill for the harness you are running in.

Source repository: https://github.com/berserkross/urgent-execution-skill
Read INSTALL.md in that repository first.

1. Detect your harness (Claude Code, DeepSeek Harness, OpenAI Codex, or DeepTutor), its version, and the actual skill and global-instruction paths.
2. Back up every file you will modify. Do not overwrite unrelated content.
3. Copy urgent-execution/SKILL.md to the correct skill directory for your harness.
4. Add the short route from INSTALL.md to the correct global instruction entry; for DeepTutor, install the always-on router skill instead.
5. Do not change model endpoints, credentials, permissions, or unrelated settings.
6. Verify the skill file, YAML frontmatter, and route; then report the exact paths, what you verified, what you could not verify, and the known limitations (strict origin/state adaptation is best-effort).
7. If a step needs approval or is blocked by permissions, stop and report it. Do not bypass permissions.
```

Ask the agent to report the exact paths, what it verified, and what it could not verify. If it claims strict origin/state verification, ask for the host-level hook and state file; this package does not include them.

## Usage

Turn the current session ON (either form):

```text
【急急如律令】
```

```text
/urgent
```

You may also put the task on the same first line:

```text
/urgent finish the task
```

Turn it OFF (either form):

```text
【return 0】
```

```text
/urgent-off
```

The Chinese command must occupy the **first physical line** exactly, with no leading/trailing spaces, quotes, code fences, or other characters. `/urgent` and `/urgent-off` must start on the first physical line; they may stand alone or be followed by one ASCII space and the task text. The task otherwise starts on the second line.

## Activation protocol

| Input | Result |
|---|---|
| First line exactly `【急急如律令】` | Current session ON; stays ON if already ON |
| First line exactly `/urgent`, or `/urgent` + one space + task | Current session ON; stays ON if already ON |
| First line exactly `【return 0】` | Current session OFF; stays OFF if already OFF |
| First line exactly `/urgent-off`, or `/urgent-off` + one space + task | Current session OFF; stays OFF if already OFF |
| Any other message | Current state is preserved |
| Command on the second line, in a quote, or in a code block | No state change |
| Messages from tools, background jobs, other sessions, or subagents | No state change (best-effort) |

`/urgent` and `/urgent-off` are case-sensitive: `/URGENT`, `/urgent-x`, and `/urgentoff` do not trigger. New sessions and new forks start OFF. A global install is not a global activation; every other session must enter the command itself.

## Why this token

The tokens balance convenience against accidental activation:

- **The Chinese phrase stays low-frequency**: the five-character sequence `急急如律令` almost never appears in everyday chat, code, logs, or documentation; the full-width brackets `【】` are rare outside Chinese input. A normal message is extremely unlikely to collide with it.
- **`/urgent` is an explicit alias**: it is easier to type and works without a Chinese IME. It is also a more common string, so the protocol requires it to start the first physical line, be case-sensitive, and reject `/urgent-x` and `/urgentoff`; that remains far safer than a bare `/`, `!!`, or `go`.
- **First-line only**: the protocol matches the first physical line, with no trimming, blank-line skipping, or full-text search. A command on the second line, inside a quote, or inside a code block does not switch anything.
- **Short exit token**: `【return 0】` borrows the metaphor of a program exiting normally; `/urgent-off` mirrors it. Both are unlikely in prose.

These choices **reduce** the chance of false triggers; they **do not replace origin verification**. Reliable activation still depends on the host providing a trusted entry point for the user's own input (see the next section).

## Installation levels and limitations

This repository ships a **shared core + thin route**, which the delivery document calls **best-effort adaptation**:

- There is no host-level origin hook; whether a message came from the user is judged by the model from reliable conversation context.
- ON/OFF state is maintained by the model from reliable message history, not by a host-persisted state file.
- State survival across context compaction, session restore, or process restart is best-effort, not guaranteed.
- A command that appears in a quote, a paste, or tool output can still be misread.

The delivery document's **strict adaptation** requires host-level event hooks, origin verification, per-session state storage, and context injection; the interfaces differ by host. See [03-通用安装交付文档.md](03-通用安装交付文档.md) (in Chinese).

## Acceptance

Minimal checks (the full A01–A20 matrix is in [02-编写迭代与验证报告.md](02-编写迭代与验证报告.md), in Chinese):

1. New session with no command → OFF by default.
2. First line `【急急如律令】`, second line a small task → ON and the task starts immediately.
3. First line `【return 0】`, second line "continue" → OFF and the task continues.
4. First line `/urgent` (or `/urgent task`) → ON; first line `/urgent-off` → OFF.
5. Command on the second line, in a quote, or in a code block → no switch.
6. A tool/background message containing the command → should not switch (best-effort, not enforced).

## Compatibility

- Skill format: Markdown + YAML frontmatter.
- No runtime dependencies; no binding to a model, API, tool name, or install path.
- Install paths are provided for Claude Code, DeepSeek Harness, OpenAI Codex, and DeepTutor; behavioral acceptance is tracked in the delivery report.
- Works on Windows, macOS, and Linux; paths follow each host's own rules.

## Versioning

Current version: **1.3.0**. See [CHANGELOG.md](CHANGELOG.md). The skill core is still 1.2.0; 1.3.0 adds the installer and install matrix without changing token semantics.

## Contributing

Issues and pull requests are welcome. If you change the activation protocol or execution policy, update the `02` / `03` documents and the acceptance items as well; do not let per-host copies drift.

## License

[MIT License](LICENSE). Copyright (c) 2026 Terry Yang.

## Chinese documentation

The Chinese README is at [README.zh-CN.md](README.zh-CN.md), and the Chinese installation guide is at [INSTALL.zh-CN.md](INSTALL.zh-CN.md). The detailed installation and validation documents are currently in Chinese: [03-通用安装交付文档.md](03-通用安装交付文档.md) and [02-编写迭代与验证报告.md](02-编写迭代与验证报告.md).

### Native Fast and workflow speed

The core is portable to agents that can load Markdown instructions. The four documented hosts are examples. Another host can connect the same activation protocol to its own instruction entry point.

The activation line expresses a preference for Fast in the current session. A trusted submitting client can request it before a new turn when the selected model advertises Fast. Keep the selected model and reasoning effort. On exit, omit the override and inherit the user's current speed. The standard Markdown installation accelerates the workflow and leaves native speed selection to the user. Report a request as confirmed only when the service reports the tier actually used.

For custom Codex app-server clients, see [the optional turn parameter helper](adapters/codex_speed.py). The standard desktop installer does not register a request interceptor. Other hosts use the shared workflow until their request paths are verified.

## Measured performance

In a Claude Code test through a DeepSeek V4 Pro gateway, the median time to finish a fixed 320-token answer was 4.30 s without the skill and 6.26 s on first activation (five runs per condition). Visible output took 1.30 s and 1.31 s respectively. Two resumed file-review trials returned the correct numbers but skipped the requested reread. The DSH and DeepTutor samples were too small to establish a speed effect. [Full report (Chinese)](benchmarks/2026-11-19/report.zh-CN.md) · [Per-trial data](benchmarks/2026-11-19/trials.csv)

## Latest installation check

On 2026-11-19, the 1.1.0 core was synchronized from commit `574da68` into Codex, Claude Code, DeepSeek Harness, DeepTutor, and the shared agent mirror. Installed copies matched the published SHA-256; the protocol validator passed 45/45 checks, the Fast parameter matrix passed 40/40, and DeepTutor's skill service enumerated both the core and always-on router. The report also records the remaining per-host reload checks and the risk that added workflow and token overhead can slow short tasks. [Deployment report](reports/2026-11-19-installation-sync.md) · [Machine-readable manifest](reports/2026-11-19-installation-sync.json)

1.2.0 shipped on 2026-12-02: it adds `/urgent` and `/urgent-off` and the mandatory `read_skill` description. Upgrading replaces `urgent-execution/SKILL.md` and the router text only; existing session state is unaffected.
