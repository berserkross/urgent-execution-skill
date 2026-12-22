# 急急如律令 · urgent-execution

[English](README.md) | **简体中文**

> 给 AI Agent 使用的通用会话级执行策略，包含普通加速和 Extra 进度汇报模式。

![version](https://img.shields.io/badge/version-2.0%20Lite-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![hosts](https://img.shields.io/badge/hosts-Claude%20Code%20%7C%20DSH%20%7C%20Codex%20%7C%20DeepTutor-8A2BE2)

**v2 Lite 是当前发布的通用版本。** 它新增可选 Extra 进度模式，并提供先预览、可回滚的 Markdown 指令路由安装器。详见 [v2 Lite 使用指南](lite/README.md)和[跨宿主装配说明](lite/DEPLOY.zh-CN.md)。旧版根目录安装器 `installer/install.py` 继续用于兼容安装 v1.4。

这里发布的是跨宿主 Lite 版。DSH／Claude 原生适配器和经测量的提速幅度仍属后续研发。Markdown 策略无法自行增加宿主能力、保证阻塞工具运行时发送进度，也不能单独证明提速。

## 这是什么

`urgent-execution` 是一份面向 AI Agent 的 Markdown 技能。它不绑定模型、API、工具名称或安装路径，只定义一套**当前会话**的执行策略：

- 默认 OFF；
- 用户本人新消息的第一物理行精确为 `【急急如律令】` 或 `/urgent` 时，当前会话进入 ON；`/urgent` 也可后接一个半角空格与任务；
- 第一物理行为 `【急急如律令extra】` 或 `/urgent-extra` 时，当前会话进入带主动进度汇报的 Extra ON；中文后缀与完整斜杠口令仅对 ASCII 字母忽略大小写；
- 第一物理行精确为 `【return 0】` 或 `/urgent-off` 时，退出 ON；
- 新会话、新分叉默认 OFF；其他会话不受影响；
- 阅读、安装、引用或自动发现本技能，都不构成激活。

ON 时，技能要求 Agent 在满足显性需求和必要验证的前提下，尽量缩短“需求 → 可验收交付”的总时间：需求不清立即集中追问、主动并行、减少重复请示、把验证放进关键路径、发现问题时并行修复与交付。它**不改变**模型 endpoint、凭据、权限，也不会因为“紧急”绕过安全机制。

## 特性

- **会话隔离**：ON/OFF 只作用于当前会话，不污染其他会话。
- **首行协议**：只认第一物理行的精确口令；正文、引用、代码块里的口令不生效。
- **三类控制口令**：普通开启、Extra 开启和退出均有中文与斜杠形式；宿主可能拦截斜杠输入。
- **通用 Lite 核心**：一份 Markdown Skill，配合宿主路由或内联指令接入。
- **说明能力边界**：仅靠提示词的宿主对消息来源和状态保持只能尽力适配；不保证原生状态、运行中播报或提速。
- **泛用装配**：`--harness generic` 可接入任意技能目录与指令文件，不限于四个内置宿主。
- **安装可回滚**：技能文件 + 短路由，删除即恢复。
- **诚实分级**：区分“可靠适配”和“尽力适配”，不虚报严格触发。

## 目录结构

```text
.
├── README.md          # 英文
├── README.zh-CN.md    # 简体中文（本文件）
├── INSTALL.md         # 英文安装指南
├── INSTALL.zh-CN.md   # 安装指南（本文件）
├── LICENSE
├── CHANGELOG.md
├── lite/              # v2 Lite、安装器、安装包与验收指南
│   ├── DEPLOY.zh-CN.md
│   ├── install.py
│   └── urgent-execution/SKILL.md
├── .gitignore
├── 02-编写迭代与验证报告.md
├── 03-通用安装交付文档.md
├── installer/
│   └── install.py     # 3×2 安装矩阵（纯标准库）
├── tests/
│   └── validate.py    # 协议与安装器检查
└── urgent-execution/
    └── SKILL.md
```

> 两份文档保留在根目录，是为了让 `SKILL.md` 中的路径引用保持有效，也不影响已经安装到各宿主的核心文件哈希。

## 快速开始（v2 Lite）

从本仓库或 [Lite 安装包](lite/README.md)获取 v2 Lite 文件。在解包目录中，先预览写入宿主已确认的 Markdown 指令文件会产生什么变化：

```powershell
python -B lite/install.py install --route-file '<已确认的 AGENTS.md、CLAUDE.md 或宿主规则文件路径>'
```

检查目标和预览内容。确认后，指定一个私有目录中新建的回滚凭据路径再安装：

```powershell
python -B lite/install.py install --route-file '<已确认的指令文件>' --apply --receipt '<私有路径>\ue2-lite.json'
```

安装器只写这个指令文件，不会自动探测或修改宿主设置，也不会替你安装 Skill 文件或修改模型、权限。按[跨宿主装配指南](lite/DEPLOY.zh-CN.md)选择宿主入口并了解回滚。没有常驻指令文件的宿主，可用[完整内联指令](lite/PASTE.zh-CN.md)。

## 旧版安装器（v1.4 兼容）

仓库自带单文件安装器 `installer/install.py`，只用 Python 标准库。3 种口令集 × 2 种安装范围，共六种装法：

| 口令集 | 只装指定宿主 | 装到本机所有探测到的宿主 |
|---|---|---|
| 仅中文（`【急急如律令】` / `【return 0】`） | `python installer/install.py --harness cc --tokens cn` | `python installer/install.py --harness all --tokens cn` |
| 仅斜杠（`/urgent` / `/urgent-off`） | `python installer/install.py --harness dt --tokens slash` | `python installer/install.py --harness all --tokens slash` |
| 两者（默认） | `python installer/install.py --harness codex --tokens both` | `python installer/install.py --harness all --tokens both` |

- `--harness`：`cc`、`codex`、`dsh`、`dt` 或 `all`。`all` 只装本机探测到的宿主：`~/.claude`、`~/.codex`、`DSH_HOME`（默认 `~/.dsh`）、DeepTutor 数据目录。
- `--dry-run`：只打印计划，不写文件。
- `--uninstall`：删除技能目录与路由块（其余内容保留）。
- `--dt-skills-root <路径>`：DeepTutor 技能根不标准时显式指定。
- 安装器按口令集裁剪 `SKILL.md` 的 description、激活条目、任务句与退出句，并在 frontmatter 写 `variant: cn|slash|both`；`both` 与仓库文件逐字一致。DeepTutor 的 always-on router 同步裁剪。
- 修改前自动备份为 `*.bak-<时间戳>`；路由写入 `<!-- urgent-execution:begin/end -->` 标记块，重复安装只替换该块，旧版无标记路由会原地升级。安装器不碰模型 endpoint、凭据、权限或无关设置。

> **为什么没有 `.exe`**：安装器是纯标准库 Python，四个宿主和 CI 都能直接运行；打包 exe 会引入 PyInstaller 供应链、平台绑定和杀软误报，收益不足以抵消成本。需要单文件分发时，`install.py` 本身就是单文件。

## 泛用装配（任何宿主）

技能本体是普通 Markdown，不绑定 Claude Code、DSH、Codex 或 DeepTutor。1.4.0 起安装器提供 `--harness generic`，把「技能文件放哪」和「路由写哪」分开指定，因此任何能加载指令的 Agent 都可以装配：

| 宿主能力 | 命令 | 效果 |
|---|---|---|
| 有技能目录 + 全局指令文件 | `--harness generic --skills-dir <目录> --route-file <文件>` | 技能可被发现；路由写入技能绝对路径，ON 时按路径读取 |
| 有 always-on 技能机制 | 再加 `--router` | 额外写入 `urgent-execution-router/SKILL.md` |
| 只有指令文件，模型能读文件 | 同上 | 路由里的绝对路径让模型自行读取技能 |
| 只有系统提示/自定义指令，不能读文件 | `--harness generic --route-file <文件> --embed` | 路由与技能全文内联（约 2.5k tokens 常驻） |
| 纯 Web 聊天、无法写入文件 | `--print embedded`（或 `skill`、`route`） | 输出文本，手动粘贴 |

```powershell
# 通用：项目内技能目录 + AGENTS.md 类指令文件
python installer/install.py --harness generic --skills-dir .agents/skills --route-file AGENTS.md

# 支持 always-on 技能的宿主
python installer/install.py --harness generic --skills-dir .agents/skills --route-file AGENTS.md --router

# 只能读一条系统提示、没有文件读取工具
python installer/install.py --harness generic --route-file RULES.md --embed

# 手动粘贴
python installer/install.py --harness generic --print embedded
```

- 路由块仍用 `<!-- urgent-execution:begin/end -->` 标记，重复安装原地替换；`--uninstall --harness generic --route-file <文件> [--skills-dir <目录>]` 只删技能与标记块。
- `--tokens cn|slash|both` 对 generic 同样有效。
- 需要 YAML frontmatter 的规则文件（如 Cursor 的 `.mdc`、部分 IDE 的 rules）请先准备文件头，再让安装器追加标记块；或用 `--print embedded` 手动粘贴。
- **边界不变**：路由仍是尽力适配，依赖宿主把本人原始首行交给模型；技能按需读取依赖宿主提供文件读取工具。宿主若把用户消息改写、或在送模型前拦截 `/` 开头的文本，任何安装方式都无法绕过。

### 常见宿主入口速查

多数主流 coding agent 已原生支持 Agent Skills（目录 + `SKILL.md`），其中不少同时读 `AGENTS.md` 与 `.agents/skills/`。因此下面这一条命令可以同时覆盖多个宿主：

```powershell
python installer/install.py --harness generic --skills-dir .agents/skills --route-file AGENTS.md
```

| 宿主 | 路由入口 | 技能发现路径 | 建议 |
|---|---|---|---|
| Claude Code | `~/.claude/CLAUDE.md` | `~/.claude/skills/` | `--harness cc` |
| DeepSeek Harness | `<DSH_HOME>/AGENTS.md` | `<DSH_HOME>/skills/` | `--harness dsh` |
| OpenAI Codex | `~/.codex/AGENTS.md` | `~/.agents/skills/`（旧 `~/.codex/skills/` 兼容） | `--harness codex` |
| DeepTutor | 技能清单（无需路由文件） | 账号技能根 `skills/*/SKILL.md` | `--harness dt` |
| Cursor | `AGENTS.md` 或 `.cursor/rules/*.mdc` | `.cursor/skills/`、`.agents/skills/`、`.claude/skills/` | generic |
| Windsurf / Devin Desktop | `AGENTS.md`、`.devin/rules/` | `.agents/skills/`、`.devin/skills/`（旧 `.windsurf/` 兼容） | generic |
| Cline | `.clinerules/`、`.cline/rules/` | `.cline/skills/`、`.claude/skills/` | generic |
| Roo Code | `.roo/rules/`、`AGENTS.md` | `.roo/skills/`、`.agents/skills/` | generic |
| Gemini CLI | `GEMINI.md` | `.gemini/skills/`、`.agents/skills/` | generic |
| Qwen Code | `QWEN.md`、`AGENTS.md` | `.qwen/skills/`、`.agents/skills/` | generic |
| OpenCode | `AGENTS.md` | `.opencode/skills/`、`.agents/skills/`、`.claude/skills/` | generic |
| Zed | `AGENTS.md`、`.rules` | `.agents/skills/` | generic |
| GitHub Copilot (VS Code) | `.github/copilot-instructions.md`、`AGENTS.md` | `.github/skills/`、`~/.copilot/skills/`（兼容 `.claude/skills/`、`.agents/skills/`） | generic |
| Aider | `CONVENTIONS.md`（需 `--read` 才加载） | 无原生 skills | `--embed` |
| Continue | `.continue/rules/`、`AGENTS.md` | `.continue/skills/`、`.claude/skills/`（实验性，文档未公开） | generic |

此外，OpenClaw、JetBrains Junie、Amp（Sourcegraph）、Factory Droid、goose 等也读取 `.agents/skills/`，可用同一条 generic 命令；JetBrains AI Assistant 与 Amazon Q Developer 目前没有原生 SKILL.md 目录，只能用 `--embed` 或路由 + 文件读取。

> 路径取自 2026-12-02 的官方文档；各工具迭代很快，legacy 路径与版本差异请以目标工具当前文档为准。表格只用于选择装法，安装器不会自动写这些路径。

## 快速开始（手动）

| 宿主 | 技能文件 | 路由 / 适配 |
|---|---|---|
| Claude Code | `~/.claude/skills/urgent-execution/SKILL.md` | `~/.claude/CLAUDE.md` |
| DeepSeek Harness (DSH) | `.dsh/skills/urgent-execution/SKILL.md` | `.dsh/AGENTS.md` |
| OpenAI Codex | `~/.agents/skills/urgent-execution/SKILL.md` | `~/.codex/AGENTS.md` |
| DeepTutor | 账号级技能根 `<skills>/urgent-execution/SKILL.md` | 同根 `urgent-execution-router/SKILL.md`（`always: true`） |

> 各宿主版本的路径、配置文件和合并方式可能不同。安装前请先读 [03-通用安装交付文档.md](03-通用安装交付文档.md)，按实际版本确认根目录与入口，不要直接照抄路径。

每个宿主的完整手动步骤见 [INSTALL.zh-CN.md](INSTALL.zh-CN.md)。

## 让 Agent 安装 v1.4

安装 v2 Lite 时，请使用单独的[宿主识别安装 Prompt](lite/INSTALL-PROMPT.zh-CN.md)。下面的 Prompt 仍针对旧版 v1.4 技能与安装器。

把下面这段 prompt 复制给你正在使用的 Agent（Claude Code / DSH / Codex / DeepTutor）。它只会为当前宿主安装；四个宿主都想要，就在每个宿主里各跑一次。

```text
你正在为你自己所在的 harness 安装 urgent-execution 技能。

来源仓库：https://github.com/berserkross/urgent-execution-skill
先阅读仓库中的 INSTALL.zh-CN.md。

1. 识别你的宿主（Claude Code / DeepSeek Harness / OpenAI Codex / DeepTutor）、版本，以及实际的技能目录与全局指令入口；四者之外的宿主用 `installer/install.py --harness generic --skills-dir <目录> --route-file <文件>`。
2. 备份所有将修改的文件；不要覆盖无关内容。
3. 把 urgent-execution/SKILL.md 复制到当前宿主正确的技能目录。
4. 按 INSTALL.zh-CN.md 把短路由写入正确的全局指令入口；DeepTutor 则安装 always: true 的 router 技能。
5. 不要修改模型 endpoint、凭据、权限或无关设置。
6. 验证技能文件、YAML frontmatter 和路由；报告实际路径、已验证项、未验证项和已知限制（严格来源/状态适配是尽力而为）。
7. 需要审批或被权限阻止时停下报告，不要绕过权限。
```

让 Agent 报告实际路径、已验证项、未验证项和限制。如果它声称已做严格来源/状态验证，请让它给出宿主级 hook 和状态文件；本包不包含这些。

## 使用方式

开启当前会话（任选一种）：

```text
【急急如律令】
```

```text
/urgent
```

开启 Extra 进度汇报：

```text
【急急如律令extra】
```

```text
/urgent-extra
```

同样必须从第一物理行开始。中文口令的 ASCII 后缀 `extra` 和完整的 `/urgent-extra` 均不区分大小写。同一会话再发普通开启口令会清除 Extra；退出会同时关闭两种模式。

也可以在同一首行直接接任务：

```text
/urgent 请完成任务
```

退出当前会话（任选一种）：

```text
【return 0】
```

```text
/urgent-off
```

中文口令必须**独占第一物理行**，前后不能有空格、引号、代码块标记或其他字符。`/urgent` 与 `/urgent-off` 必须位于第一物理行，可独占一行，或后接一个半角空格与任务正文。第二行起是任务正文；同行写法仅对 `/urgent`、`/urgent-off` 有效。

## 激活协议

| 输入 | 结果 |
|---|---|
| 第一行精确为 `【急急如律令】` | 当前会话 ON；已经 ON 时保持 ON |
| 第一行精确为 `/urgent`，或 `/urgent` 加一个半角空格与任务 | 当前会话 ON；已经 ON 时保持 ON |
| 第一行是 `【急急如律令extra】`，或大小写任意的 `/urgent-extra` | 当前会话进入带 Extra 的 ON |
| 第一行精确为 `【return 0】` | 当前会话 OFF；已经 OFF 时保持 OFF |
| 第一行精确为 `/urgent-off`，或 `/urgent-off` 加一个半角空格与任务 | 当前会话 OFF；已经 OFF 时保持 OFF |
| 其他消息 | 保持当前状态 |
| 第二行、引用、代码块中的口令 | 不切换 |
| 工具、后台任务、其他会话、子代理的消息 | 不切换（尽力判断） |

普通开启会清除 Extra。退出会清除两种模式。新会话和新分叉默认 OFF。Extra 只能在宿主允许发送消息的检查点汇报，无法保证同步工具调用阻塞期间仍有更新。

`/urgent` 与 `/urgent-off` 大小写敏感：`/URGENT`、`/urgent-x`、`/urgentoff` 不触发。新会话和新分叉默认 OFF。全局安装不等于全局激活；其他会话需要各自输入口令。

## 为什么用这个口令

口令的第一目标是**在可用性与误触发之间取平衡**：

- **中文口令保持低频**：`急急如律令` 五个字连用在日常对话、代码、日志和文档里几乎不出现，普通消息误撞的概率极低；全角中括号 `【】` 在英文键盘、代码和大多数日志里也很罕见。
- **`/urgent` 是显式别名**：它比中文口令更容易输入，也更适合没有中文输入法的场景。代价是频率更高；因此协议要求它**独占首行或后接空格与任务**、大小写敏感，并且 `/urgent-x`、`/urgentoff` 不触发，仍比裸 `/`、`!!`、`go` 可控。
- **首行独占**：协议只认第一物理行的匹配，不 trim、不跳过空行、不搜索全文；口令出现在第二行、引用或代码块里都不会切换。
- **短退出符**：`【return 0】` 借用“程序正常退出”的比喻，`/urgent-off` 与其对称，都是低频且不易误触的退出串。

这些选择只**降低**误触发概率，**不能替代来源验证**：可靠触发仍取决于宿主是否提供可信的本人输入入口（见下一节）。

## 安装等级与已知限制

这份仓库提供的是**共享核心 + 短路由**，属于文档定义的“尽力适配”：

- 没有宿主级来源钩子；消息是否来自本人，由模型结合可靠对话上下文判断；
- ON/OFF 状态由模型从可靠消息历史维持，不是宿主持久状态文件；
- 上下文压缩、恢复、重启后的状态保持是尽力而为，不保证；
- 引用、粘贴、工具输出里出现口令时，仍可能被误判。

要实现交付文档里的“可靠适配”，需要宿主级事件钩子、来源验证、会话状态存储和上下文注入；接口因宿主而异，详见 [03-通用安装交付文档.md](03-通用安装交付文档.md)。

## 验收

最小验收（详细 A01–A20 见 [02-编写迭代与验证报告.md](02-编写迭代与验证报告.md)）：

1. 新会话，不输入口令 → 默认 OFF；
2. 第一行 `【急急如律令】`，第二行一个小任务 → 进入 ON，任务立即开始；
3. 第一行 `【return 0】`，第二行继续任务 → 退出 ON，任务继续；
4. 第一行 `/urgent`（或 `/urgent 任务`）→ 进入 ON；第一行 `/urgent-off` → 退出；
5. 把口令放在第二行、引用或代码块里 → 不切换；
6. 工具/后台消息里包含口令 → 应不切换（此条只能尽力，不是强制）；
7. 泛用装配：generic 安装后，路由文件含标记块与技能绝对路径；`--print embedded` 输出含路由与技能全文。

## 兼容性

- 技能格式：Markdown + YAML frontmatter；
- 无运行时依赖，不绑定模型、API、工具名称或安装路径；
- 提供 Claude Code、DeepSeek Harness、OpenAI Codex、DeepTutor 的自动装载路径；其他宿主用 `--harness generic` 接入任意技能目录与指令文件；行为验收项见 [02-编写迭代与验证报告.md](02-编写迭代与验证报告.md)；
- Windows / macOS / Linux 均可使用，路径按各自宿主规则解析。

## 版本与变更

当前发布版本：**v2.0 Lite**。变更记录见 [CHANGELOG.md](CHANGELOG.md)。根目录的 `urgent-execution/` 技能与 `installer/install.py` 仍用于兼容安装 v1.4；Lite 安装器和共享发行文件位于 `lite/`。

## 贡献

欢迎 issue 和 PR。修改激活协议或执行策略时，请同步更新 `02` / `03` 文档与验收项；不要在多个宿主复制出互相漂移的执行规则。

## 许可证

本项目采用 [MIT License](LICENSE)。Copyright (c) 2026 Terry Yang.

## English

A full English README is available at [README.md](README.md); the English installation guide is at [INSTALL.md](INSTALL.md).

## v1.x 历史性能与部署记录

以下测量和部署记录早于 v2 Lite，仅描述旧版本，不代表 v2 Lite 的性能，也不代表当前各宿主的安装状态。

核心适用于能够加载 Markdown 指令的 Agent。四个已列宿主提供安装示例。其他宿主可将共享路由接入自己的指令入口。

开启口令同时表达当前会话对原生 Fast 的偏好。只有在可信提交端已识别本人首行、确认会话为 ON、查明当前模型提供 Fast，且能按新一轮请求覆盖速度时，才请求原生 Fast。沿用用户选择的模型和推理强度，优先尊重手动指定的速度。读到本技能时，当轮推理通常已开始。仅有 Markdown 路由时执行工作流加速，可在首次开启时提示用户用宿主速度选择器手动选择 Fast。不得把模型读到了口令当作当轮请求已加速的证据。

Codex app-server 客户端可在 turn/start 前使用仓库的 adapters/codex_speed.py。该函数仅生成参数，需由拥有请求入口的客户端接入。仅在本会话 ON 时为新轮次设置 serviceTierForTurn。退出时停止附加覆盖，继承用户当前设置并继续任务。状态或原速度未知、用户正在引导已开始的一轮、目录不支持 Fast 时，保留原选择。仅在有服务端实际档位回执时报告“已生效”，只有发出请求的证据时报告“已请求”。标准桌面安装提供策略与手动速度选择。Claude Code、DSH、DeepTutor 继续使用通用策略；原生档位需各自验证。

## 实测性能

Claude Code 经网关调用 DeepSeek V4 Pro 时，固定 320 个可见 token 的任务，未安装与首次开启的整轮耗时中位数分别为 4.30 秒和 6.26 秒（每组五次），可见输出阶段分别为 1.30 秒和 1.31 秒。续会话资料题中有两次答对数值但跳过要求的重新读取。DSH 和 DeepTutor 的有效样本不足以判断加速效果。[完整报告](benchmarks/2026-11-19/report.zh-CN.md) · [逐次测量数据](benchmarks/2026-11-19/trials.csv)

## 历史部署检查记录

2026-11-19，1.1.0 核心已从提交 `574da68` 同步到 Codex、Claude Code、DeepSeek Harness、DeepTutor 和共享 Agent 镜像。所有安装副本都与公开文件 SHA-256 一致；协议校验 45/45、速度参数矩阵 40/40，DeepTutor 技能服务也已枚举出核心与常驻 router。报告同时记录了尚待各宿主新会话确认的项目，以及额外工作流和 token 开销可能拖慢短任务的风险。[部署报告](reports/2026-11-19-installation-sync.zh-CN.md) · [机器可读清单](reports/2026-11-19-installation-sync.json)

1.2.0 于 2026-12-02 发布：新增 `/urgent`、`/urgent-off`，并修正 `read_skill` 强制读取描述。升级只需替换 `urgent-execution/SKILL.md` 与 router 文本，原有会话状态不受影响。
