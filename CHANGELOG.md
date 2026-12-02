# Changelog

本项目的重要变更记录在此文件中。

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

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

## [Unreleased]

### Added

- 发布 2026-11-19 四宿主安装同步报告与机器可读清单，记录 Codex、Claude Code、DeepSeek Harness、DeepTutor 和共享 Agent 镜像的版本、哈希、路由、验证边界与回滚方式。
- README 中英文版增加最新部署检查入口，并明确同步验证不等于原生 Fast 或严格消息来源认证。

## [1.1.0] - 2026-11-19

- Session-scoped native Fast preference, optional Codex request helper, bilingual setup notes and automated protocol checks.

### Added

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
