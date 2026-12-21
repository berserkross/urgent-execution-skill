# UE2 Lite · 首个本地候选

2026-12-22，Windows 11 x64，Node 26.15.0，Python 3.14.7。候选只在本地 `local/ue2-continuation` 开发。沿用共享控制语义，独立交付 Markdown 路由、精简 Skill、内联版和安装 Prompt。1.4.0 的 Skill 与安装器、原生 DSH 代码均未改动。

| 交付 | 入口 |
| --- | --- |
| 通用 Lite 路由、文件式或内联安装 | [试用入口](../../../lite/README.md)、[完整指令文本](../../../lite/PASTE.zh-CN.md)、[安装 Prompt](../../../lite/INSTALL-PROMPT.zh-CN.md) |
| 行为与真实宿主验收 | [行为契约](../../../lite/CONTRACT.md)、[验收手册](../../../lite/ACCEPTANCE.zh-CN.md)、[机器向量](../../../lite/cases.json) |

## 离线复核

| 检查 | 结果 |
| --- | --- |
| `node --test tests/lite/control.test.mjs` | 26 个首行用例、14 个事件用例，全部通过。Node 把事件用例的父测试也计入，因此总计 41 个通过。事件来源和会话隔离为夹具输入。 |
| `python -B tests/lite/validate.py` | 3 项通过。验证路由与 Skill 的分发结构、内联版字节内容及共用规则。 |
| `python -B tests/core/compat.py` | 原版与 Core 一致性 62/62。 |
| `tests/validate.py` | 原版会话协议 73/73，速度映射 40/40，安装矩阵与通用安装、内联、卸载通过。原测试在工作区草稿夹具中执行，卸载的递归删除转由本机 `safe-delete.ps1` 完成。 |

新增离线工作流随候选保留，本轮未推送或运行远端 CI。上述结果不覆盖实际 agent 的路由遵循率、安装行为或性能。

## 陌生宿主候选 · Mika

已读 [Mika 快速路径](https://github.com/wangzan101/Mika/blob/main/docs/agent-quickstart.md)及 [Mika MCP 说明](https://github.com/wangzan101/Mika/blob/main/docs/mcp.md)。文档里的桌面端 Mika Skill 用于从电脑连手机。它不证明手机端有常驻加载第三方 `SKILL.md` 的入口。MCP 可新开独立 Mika 会话，但转交的文本属于代理输入，不能用它证明手机端接收了用户本人的首行。

真实试用优先走独立的 Mika 会话。只粘贴内联版，请用户在手机端直接提交合成控制用例。先测 L01–L04，再按入口能力测其余用例。除非取得宿主端的可核对证据，标为限会话的尽力适配。退出试用可结束该会话，无需修改全局设置或转交真实任务。若发现 Mika 有合适的常驻指令位，再单独记录来源和作用域。

当前未创建或改动真实宿主会话，未向 Mika 发送指令。本轮也没有确认 Muse 的具体接入入口。陌生宿主真实试装未运行。DSH 原生线维持[现有本地交接](../DSH-Adapter-Sprint-02/Local-Continuation.zh-CN.md)。
