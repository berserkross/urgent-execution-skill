# Changelog

本项目的重要变更记录在此文件中。

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## [Unreleased]

- Lite 细分短工具并行和子代理委派，对高风险改动引入独立反例复核。Extra 按回执区分在途、已核验和受阻项。原有六种口令不变。
- 增加 [DSH Web 八轮实测](benchmarks/2026-12-28/README.md)和[滚动调度实验](benchmarks/2026-12-28/parallel.zh-CN.md)，分别展示真实宿主和本地合成任务的表现。
- [四轮委派试验](benchmarks/2026-12-28/subagents.zh-CN.md)中，三轮正确完成，一轮被实验限制误拦。修订 Extra 的同一检查点重复汇报规则，尚未对新措辞做真机复验。
- [原生实验](native/README.zh-CN.md)支持 Extra 持久化、分叉隔离、只读消息回放和受限并发。没有安装宿主插件，不随 Lite ZIP 分发。

## [2.0.1 Lite] - 2026-12-28

- Lite 所有口令仅对 ASCII 字母忽略大小写。旧版不会触发的 `/URGENT`、`/URGENT-OFF`、`【RETURN 0】` 现在会切换状态。旧包与已安装副本不会自动更新。
- 将 v1.4 安装体系移入 `legacy/`，保留原 CLI 转发。历史研发资料归档至 `docs-dev`，主干保留 DSH 接入设计、实测记录和发布前独立盲审流程。
- Extra 在首个耗时操作前列出计划与估时，区分计划等待和实测耗时。耗时明显变化时，在检查点修正，不虚报未知开销。
- [隔离 DSH Web 复验](reports/dsh-lite.zh-CN.md)记录了延迟下的估时修正、阶段间更新、分叉和三种模式的合成动作审批。测试插件不随 ZIP 发布，未验证通用提速。
- L13 合成判分拒绝重复审批、多余授权和冲突的审批终态。分开报告模式解析与合成事件判分。
- 安装和回滚预览支持 `--diff`。安装可用 `--expect-preview`，回滚写入必须核对预览及同一份凭据。需要保留自定义 ACL 的文件仍需手动编辑。

### Documentation since 2.0 Lite

- 简化中英文首页，加入 DSH Extra 实例，保留 v1.4 兼容入口和历史测速。
- 明确 Lite 行为契约，增加口令一致性与合成审批轨迹检查。
- 整理原生 v2 研发索引，留下 DSH 接入设计与离线验收口径。

## [2.0 Lite] - 2026-12-22

### Added

- 发布跨宿主 Markdown-first Lite 包，包含普通 ON、Extra 进度汇报、单会话状态语义、安装说明与通用验收手册。
- 新增预览优先、凭据回滚的 Lite 安装与打包工具。
- 为 Lite 提供独立协议夹具和离线 CI 检查，不依赖尚未发布的原生适配器。

### Changed

- 中英文 README 将 v2 Lite 标为当前发布版本，并说明根目录安装器继续兼容 v1.4。
- 明确 Lite 的宿主能力、并行、进度播报和实测性能边界。

### Scope

- 本版不包含宿主原生事件适配、可信来源认证、原生速度控制或经验证的提速结论。完整原生 UE2 v2 仍需后续开发与验收。

## [1.4.0] - 2026-12-02

### Added

- 泛用装配：`--harness generic` 配合 `--skills-dir` / `--route-file`，可把技能装到任意宿主——不再局限于 Claude Code、DSH、Codex、DeepTutor。
- `--router`：为支持 always-on 技能清单的宿主额外写入 `urgent-execution-router`。
- `--embed`：把路由与技能全文内联到单个指令文件，适用于只能读系统提示、不能读文件的宿主。
- `--print skill|route|embedded`：只输出渲染结果，便于粘贴到 Web 聊天或自定义指令框。
- 通用路由会写入技能文件的绝对路径，模型在 ON 时按路径读取全文。
- `tests/validate.py` 增加 generic 模式检查：带路径路由、内联块、安装与卸载。

### Changed

- Codex 预设技能目录更新为当前官方路径 `~/.agents/skills`；若检测到旧版 `~/.codex/skills/urgent-execution`，安装器会同步刷新旧副本，卸载时一并清理。
- README（中英）新增“泛用装配”章节：三种装配等级、generic 命令示例，以及各宿主入口速查。
- INSTALL（中英）与 `03-通用安装交付文档.md` 补充 generic 用法与适配边界。

### Notes

- 泛用装配的“尽力适配”边界不变：路由依赖宿主把本人原始首行传给模型；技能按需读取依赖宿主的文件读取工具。
- 无文件读取能力、也没有指令文件的宿主只能手动粘贴 `--print embedded` 的输出。

## [1.3.0] - 2026-12-02

### Added

- `installer/install.py`：纯标准库单文件安装器，支持 `--tokens cn|slash|both` × `--harness cc|codex|dsh|dt|all` 六种装法，含 `--dry-run`、`--uninstall`、`--dt-skills-root`。
- 安装器按口令集裁剪 `SKILL.md` 的 description、激活条目、任务句与退出句，并写 `variant:` 标记；`both` 与仓库文件逐字一致。DeepTutor 的 always-on router 同步裁剪。
- 路由改用 `<!-- urgent-execution:begin/end -->` 标记块；重复安装原地替换，旧版无标记路由会被识别并升级，未知手写路由则跳过并提示人工合并。
- 修改前自动备份 `*.bak-<时间戳>`；卸载只删除技能目录与标记路由块。
- `tests/validate.py` 增加安装器渲染检查：三种口令集的口令包含/排除、router 变体，以及 `both` 与仓库文件逐字一致。

### Changed

- README（中英）新增“快速开始（安装器）”与 3×2 安装矩阵；目录结构补充 `installer/`、`tests/`。
- INSTALL（中英）新增安装器章节，手动步骤保留作为审查与受限环境的后备。
- `03-通用安装交付文档.md` 版本升至 1.3.0，并补充安装器说明。

### Notes

- 技能核心仍为 1.2.0，口令语义不变；1.3.0 只增加安装方式。
- 不提供 `.exe`：安装器是纯标准库 Python，四宿主与 CI 可直接运行；打包 exe 会引入 PyInstaller 供应链、平台绑定和杀软误报，收益不足。单文件分发时 `install.py` 本身就是单文件。

## [1.2.0] - 2026-12-02

### Added

- 新增首行口令 `/urgent`（开启）与 `/urgent-off`（退出），与【急急如律令】/【return 0】完全等效。
- 技能 description 明确“看到口令必须先调用 `read_skill` 读取技能全文”，修复只有技能清单、没有常驻路由的宿主（如 DeepTutor）里口令不自动激活的问题。

### Changed

- `/urgent` 与 `/urgent-off` 必须位于第一物理行：可独占一行，或后接一个半角空格与任务正文；大小写敏感，`/URGENT`、`/urgent-x`、`/urgentoff` 不触发。
- 更新 `03-通用安装交付文档.md` 的参考状态函数、共享适配契约示例与短路由模板。
- `tests/validate.py` 增加 `/urgent`、`/urgent-off` 与大小写/后缀/尾随空格边界用例。
- README 与 INSTALL 中英四份文档同步新口令、协议表、验收项与 DeepTutor router 文本。

### Notes

- `/urgent` 是较高频词，误触发面高于中文口令；仍依赖首行精确匹配与宿主来源判断，不能替代严格来源验证。
- 原口令继续有效；已有安装可原地升级核心与路由，无需改变会话状态。

## [1.1.0] - 2026-11-19

- Session-scoped native Fast preference, optional Codex request helper, bilingual setup notes and automated protocol checks.

### Added

- 发布 2026-11-19 四宿主安装同步报告与机器可读清单，记录 Codex、Claude Code、DeepSeek Harness、DeepTutor 和共享 Agent 镜像的版本、哈希、路由、验证边界与回滚方式。
- README 中英文版增加部署检查入口，并明确同步验证不等于原生 Fast 或严格消息来源认证。
- README 增加“为什么用这个口令”一节，说明低频词、全角中括号与首行独占的误触发防护。
- README 补充安装验证措辞的澄清。
- `INSTALL.md` / `INSTALL.zh-CN.md`：四宿主手动安装步骤与 Agent 自安装 prompt。
- README（中英）增加“让 Agent 自己安装”小节，并链接 INSTALL 文档。

### Changed

- 默认 README 改为英文 `README.md`；原中文版移至 `README.zh-CN.md`，两版顶部增加语言切换。

## [1.0.0] - 2026-11-11

### Added

- `urgent-execution/SKILL.md`：共享核心，定义首行口令、会话状态与 ON 执行策略。
- `03-通用安装交付文档.md`：通用安装流程、Claude Code / DSH 适配路线与参考状态函数。
- `02-编写迭代与验证报告.md`：设计决策、45/45 状态函数检查、待验收项与性能比较方案。
- 首次公开发布。
