# Urgent Execution · 急急如律令

**English** | [简体中文](README.zh-CN.md)

> A portable, session-scoped execution policy for AI agents, with ordinary and Extra progress-reporting modes.

![version](https://img.shields.io/badge/version-2.0%20Lite-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![hosts](https://img.shields.io/badge/hosts-Claude%20Code%20%7C%20DSH%20%7C%20Codex%20%7C%20DeepTutor-8A2BE2)

**v2 Lite is the current portable release.** It adds the opt-in Extra progress mode and a preview-first, rollback-capable installer for Markdown instruction routes. See the [v2 Lite guide](lite/README.md) and [deployment instructions](lite/DEPLOY.zh-CN.md). The legacy `installer/install.py` still installs the compatible v1.4 skill.

This is the cross-host Lite release. Native DSH/Claude adapters and measured performance gains are separate development work. Markdown policy cannot add host capabilities, guarantee live updates during a blocked tool call, or prove speedups.

## What it is

`urgent-execution` is a Markdown skill for AI agents. It does not bind to a model, API, tool name, or installation path; it defines a policy for the **current session**:

- OFF by default.
- When the first physical line of a new message from the user is exactly `【急急如律令】` or `/urgent`, the current session turns ON. `/urgent` may be followed by one ASCII space and the task.
- When the first physical line is `【急急如律令extra】` or `/urgent-extra`, the current session turns ON with Extra progress reporting. The `extra` suffix and complete slash token ignore ASCII letter case.
- When the first physical line is exactly `【return 0】` or `/urgent-off`, it turns OFF.
- New sessions and new forks start OFF; other sessions are unaffected.
- Reading, installing, quoting, or auto-discovering this skill does not activate it.

When ON, the skill asks the agent to minimize time-to-verified-delivery while meeting explicit requirements and necessary verification: ask focused questions early, parallelize independent work, avoid repeated approvals, put verification on the critical path, and ship usable parts while fixing defects. It does **not** change model endpoints, credentials, or permissions, and it never bypasses safety mechanisms in the name of urgency.

## Features

- **Session-scoped**: ON/OFF affects only the current session.
- **First-line protocol**: only an exact first physical line switches state; commands in the body, quotes, or code blocks do not.
- **Three controls**: Chinese and slash tokens for ordinary ON, Extra ON, and OFF. Hosts may intercept slash input.
- **Shared Lite core**: one Markdown Skill, with host-specific routes where available and an inline option for instruction-only hosts.
- **Measured boundaries**: best-effort message-origin handling on prompt-only hosts; no host-native state, timing, or performance guarantee.
- **Reversible install**: a skill file plus a short route; delete them to roll back.

## Repository layout

```text
.
├── README.md          # English (this file)
├── README.zh-CN.md    # 简体中文
├── INSTALL.md         # per-host manual install
├── INSTALL.zh-CN.md   # 安装指南（中文）
├── LICENSE
├── CHANGELOG.md
├── lite/              # v2 Lite release, installer, package and acceptance guide
│   ├── DEPLOY.zh-CN.md
│   ├── install.py
│   └── urgent-execution/SKILL.md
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

## Quick start (v2 Lite)

Get the v2 Lite files from this repository or the [portable release package](lite/README.md). From the extracted package, first preview the change to the host's confirmed Markdown instruction file:

```powershell
python -B lite/install.py install --route-file '<confirmed path to AGENTS.md, CLAUDE.md, or host rule file>'
```

Review the output and destination. To install, provide a private, new rollback-receipt path:

```powershell
python -B lite/install.py install --route-file '<confirmed instruction file>' --apply --receipt '<private path>\ue2-lite.json'
```

The installer writes only that route file. It does not discover or edit host settings, install the Skill file, or change model and permission settings. Use the host-specific entry and rollback details in [DEPLOY.zh-CN.md](lite/DEPLOY.zh-CN.md). Hosts without a persistent instruction file can use the inline route and policy from [PASTE.zh-CN.md](lite/PASTE.zh-CN.md).

## Legacy installer (v1.4 compatibility)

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

## Generic installation (any harness)

The skill itself is plain Markdown and is not tied to Claude Code, DSH, Codex, or DeepTutor. Since 1.4.0 the installer has a `--harness generic` mode that lets you specify where the skill file goes and where the route goes, so any agent that loads instructions can use it:

| Host capability | Command | Effect |
|---|---|---|
| Skill directory + global instruction file | `--harness generic --skills-dir <dir> --route-file <file>` | Skill is discoverable; the route carries the skill's absolute path and reads it on ON |
| Always-on skill mechanism | add `--router` | Also writes `urgent-execution-router/SKILL.md` |
| Instruction file only, model can read files | same as above | The absolute path in the route lets the model read the skill |
| System prompt / custom instructions only, no file reads | `--harness generic --route-file <file> --embed` | Route and full skill inlined (~2.5k tokens resident) |
| Web chat only, cannot write files | `--print embedded` (or `skill`, `route`) | Output text for manual paste |

```powershell
# Generic: project skill directory + an AGENTS.md-style instruction file
python installer/install.py --harness generic --skills-dir .agents/skills --route-file AGENTS.md

# Hosts with an always-on skill mechanism
python installer/install.py --harness generic --skills-dir .agents/skills --route-file AGENTS.md --router

# Only one system prompt, no file-reading tool
python installer/install.py --harness generic --route-file RULES.md --embed

# Manual paste
python installer/install.py --harness generic --print embedded
```

- The route is still wrapped in `<!-- urgent-execution:begin/end -->`, so re-installs replace it in place; `--uninstall --harness generic --route-file <file> [--skills-dir <dir>]` removes only the skill and the marked block.
- `--tokens cn|slash|both` works for generic mode too.
- Rule files that require YAML frontmatter (Cursor `.mdc`, some IDE rule formats) need that header prepared first; let the installer append the marked block, or paste `--print embedded`.
- **Limits unchanged**: the route is best-effort and depends on the host handing the user's raw first line to the model; reading the skill on demand depends on a file-reading tool. If a host rewrites user messages or intercepts `/`-prefixed text before the model sees it, no installation method can bypass that.

### Host entry points at a glance

Most mainstream coding agents now support Agent Skills natively (a directory with `SKILL.md`), and many also read `AGENTS.md` and `.agents/skills/`. One command therefore covers several hosts:

```powershell
python installer/install.py --harness generic --skills-dir .agents/skills --route-file AGENTS.md
```

| Host | Route entry | Skill discovery | Suggested |
|---|---|---|---|
| Claude Code | `~/.claude/CLAUDE.md` | `~/.claude/skills/` | `--harness cc` |
| DeepSeek Harness | `<DSH_HOME>/AGENTS.md` | `<DSH_HOME>/skills/` | `--harness dsh` |
| OpenAI Codex | `~/.codex/AGENTS.md` | `~/.agents/skills/` (legacy `~/.codex/skills/` kept in sync) | `--harness codex` |
| DeepTutor | skill catalog (no route file) | account skill root `skills/*/SKILL.md` | `--harness dt` |
| Cursor | `AGENTS.md` or `.cursor/rules/*.mdc` | `.cursor/skills/`, `.agents/skills/`, `.claude/skills/` | generic |
| Windsurf / Devin Desktop | `AGENTS.md`, `.devin/rules/` | `.agents/skills/`, `.devin/skills/` (legacy `.windsurf/` accepted) | generic |
| Cline | `.clinerules/`, `.cline/rules/` | `.cline/skills/`, `.claude/skills/` | generic |
| Roo Code | `.roo/rules/`, `AGENTS.md` | `.roo/skills/`, `.agents/skills/` | generic |
| Gemini CLI | `GEMINI.md` | `.gemini/skills/`, `.agents/skills/` | generic |
| Qwen Code | `QWEN.md`, `AGENTS.md` | `.qwen/skills/`, `.agents/skills/` | generic |
| OpenCode | `AGENTS.md` | `.opencode/skills/`, `.agents/skills/`, `.claude/skills/` | generic |
| Zed | `AGENTS.md`, `.rules` | `.agents/skills/` | generic |
| GitHub Copilot (VS Code) | `.github/copilot-instructions.md`, `AGENTS.md` | `.github/skills/`, `~/.copilot/skills/` (also `.claude/skills/`, `.agents/skills/`) | generic |
| Aider | `CONVENTIONS.md` (must be loaded with `--read`) | no native skills | `--embed` |
| Continue | `.continue/rules/`, `AGENTS.md` | `.continue/skills/`, `.claude/skills/` (experimental, undocumented) | generic |

OpenClaw, JetBrains Junie, Amp (Sourcegraph), Factory Droid, and goose also read `.agents/skills/`, so the same generic command covers them; JetBrains AI Assistant and Amazon Q Developer have no native SKILL.md folder today and need `--embed` or route plus file reads.

> Paths reflect official docs checked on 2026-12-02. These tools move fast; confirm legacy paths and version differences against the target tool's current docs. The table only helps you choose a mode; the installer never writes these paths automatically.

## Quick start (manual)

| Host | Skill file | Route / adapter |
|---|---|---|
| Claude Code | `~/.claude/skills/urgent-execution/SKILL.md` | `~/.claude/CLAUDE.md` |
| DeepSeek Harness (DSH) | `.dsh/skills/urgent-execution/SKILL.md` | `.dsh/AGENTS.md` |
| OpenAI Codex | `~/.agents/skills/urgent-execution/SKILL.md` | `~/.codex/AGENTS.md` |
| DeepTutor | account-level skill root `<skills>/urgent-execution/SKILL.md` | `urgent-execution-router/SKILL.md` (with `always: true`) in the same root |

> Paths and configuration files vary by host version. Read [03-通用安装交付文档.md](03-通用安装交付文档.md) (in Chinese) and confirm the actual root and entry point before installing; do not copy paths blindly.

Full manual steps for each host: [INSTALL.md](INSTALL.md).

## Let your agent install v1.4

For v2 Lite, use the separate [host-aware installation prompt](lite/INSTALL-PROMPT.zh-CN.md). The prompt below targets the legacy v1.4 skill and installer.

Copy this prompt into the agent you are running (Claude Code, DSH, Codex, or DeepTutor). It installs only for that harness; run it once in each harness if you want all four.

```text
You are installing the "urgent-execution" skill for the harness you are running in.

Source repository: https://github.com/berserkross/urgent-execution-skill
Read INSTALL.md in that repository first.

1. Detect your harness (Claude Code, DeepSeek Harness, OpenAI Codex, or DeepTutor), its version, and the actual skill and global-instruction paths. For any other harness use `installer/install.py --harness generic --skills-dir <dir> --route-file <file>`.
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

Turn on Extra progress reporting:

```text
【急急如律令extra】
```

```text
/urgent-extra
```

The first-line rule still applies. The ASCII `extra` suffix and complete `/urgent-extra` token are case-insensitive. In the same session, an ordinary ON token clears Extra; OFF clears both modes.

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
6. A tool/background message containing the command → should not switch (best-effort, not enforced);
7. Generic install: after a generic run the route file holds the marked block and the skill's absolute path; `--print embedded` emits both route and full skill.

## Compatibility

- Skill format: Markdown + YAML frontmatter.
- No runtime dependencies; no binding to a model, API, tool name, or install path.
- Automated install paths are provided for Claude Code, DeepSeek Harness, OpenAI Codex, and DeepTutor; any other host can use `--harness generic` with its own skill directory and instruction file; behavioral acceptance is tracked in the delivery report.
- Works on Windows, macOS, and Linux; paths follow each host's own rules.

## Versioning

Current release: **v2.0 Lite**. See [CHANGELOG.md](CHANGELOG.md). The root `urgent-execution/` skill and `installer/install.py` remain available for v1.4-compatible installs. The Lite installer and shared release files live under `lite/`.

## Contributing

Issues and pull requests are welcome. If you change the activation protocol or execution policy, update the `02` / `03` documents and the acceptance items as well; do not let per-host copies drift.

## License

[MIT License](LICENSE). Copyright (c) 2026 Terry Yang.

## Chinese documentation

The Chinese README is at [README.zh-CN.md](README.zh-CN.md), and the Chinese installation guide is at [INSTALL.zh-CN.md](INSTALL.zh-CN.md). The detailed installation and validation documents are currently in Chinese: [03-通用安装交付文档.md](03-通用安装交付文档.md) and [02-编写迭代与验证报告.md](02-编写迭代与验证报告.md).

## Historical v1.x speed and deployment records

The following measurements and deployment records predate v2 Lite. They describe earlier versions and do not establish v2 Lite performance or current host installation state.


The core is portable to agents that can load Markdown instructions. The four documented hosts are examples. Another host can connect the same activation protocol to its own instruction entry point.

The activation line expresses a preference for Fast in the current session. A trusted submitting client can request it before a new turn when the selected model advertises Fast. Keep the selected model and reasoning effort. On exit, omit the override and inherit the user's current speed. The standard Markdown installation accelerates the workflow and leaves native speed selection to the user. Report a request as confirmed only when the service reports the tier actually used.

For custom Codex app-server clients, see [the optional turn parameter helper](adapters/codex_speed.py). The standard desktop installer does not register a request interceptor. Other hosts use the shared workflow until their request paths are verified.

## Measured performance

In a Claude Code test through a DeepSeek V4 Pro gateway, the median time to finish a fixed 320-token answer was 4.30 s without the skill and 6.26 s on first activation (five runs per condition). Visible output took 1.30 s and 1.31 s respectively. Two resumed file-review trials returned the correct numbers but skipped the requested reread. The DSH and DeepTutor samples were too small to establish a speed effect. [Full report (Chinese)](benchmarks/2026-11-19/report.zh-CN.md) · [Per-trial data](benchmarks/2026-11-19/trials.csv)

## Historical installation check

On 2026-11-19, the 1.1.0 core was synchronized from commit `574da68` into Codex, Claude Code, DeepSeek Harness, DeepTutor, and the shared agent mirror. Installed copies matched the published SHA-256; the protocol validator passed 45/45 checks, the Fast parameter matrix passed 40/40, and DeepTutor's skill service enumerated both the core and always-on router. The report also records the remaining per-host reload checks and the risk that added workflow and token overhead can slow short tasks. [Deployment report](reports/2026-11-19-installation-sync.md) · [Machine-readable manifest](reports/2026-11-19-installation-sync.json)

1.2.0 shipped on 2026-12-02: it adds `/urgent` and `/urgent-off` and the mandatory `read_skill` description. Upgrading replaces `urgent-execution/SKILL.md` and the router text only; existing session state is unaffected.
