# 急急如律令 · Urgent Execution

[English](README.md) | **简体中文**

面向 AI Agent 的会话级执行策略与进度汇报技能。**v2 Lite** 通过 Markdown 让 Agent 明确交付、安排关键工作并验证结果。Extra 会主动汇报进度，并在有依据时给出预计时间。

## 安装 v2 Lite

1. [下载便携 ZIP 和 SHA-256 校验文件](https://github.com/berserkross/urgent-execution-skill/releases/latest)。
2. 便携包请使用解压目录内的 `DEPLOY.zh-CN.md` 或 `INSTALL-PROMPT.zh-CN.md`。源码安装请看[本分支安装指南](INSTALL.zh-CN.md)。应用变更前先确认宿主实际加载的指令入口。
3. 只有自定义指令的宿主可粘贴同版本的 `PASTE.zh-CN.md`，也可从[本分支](lite/PASTE.zh-CN.md)取用。

## 使用方式

把口令放在本人消息的第一行。任务从下一行开始。斜杠口令也可后接一个半角空格和同行任务。

| 模式 | 首行口令 |
|---|---|
| 普通开启 | `【急急如律令】` 或 `/urgent` |
| Extra | `【急急如律令extra】` 或 `/urgent-extra` |
| 关闭 | `【return 0】` 或 `/urgent-off` |

新会话和新分叉默认关闭。普通开启会清除 Extra。切换模式后，已授权的工作继续，原有权限和审批规则保持有效。旧包 `v2.0-lite` 仅 Extra 忽略 ASCII 字母大小写。从 `v2.0.1-lite` 起所有口令均忽略 ASCII 字母大小写，`/URGENT` 和 `【RETURN 0】` 也会切换状态。跨版本使用时请写小写。宿主拦截斜杠输入时，请用中文口令。

## Extra 实例 · DeepSeek Harness（DSH）

在[隔离 DSH Web 复验](reports/dsh-lite.zh-CN.md)中，原预计 6 秒的阶段用了 45 秒。Extra 在最后一段结束前撤回旧估计，并解释了为何暂时无法可靠重估。下方保留早期 PowerShell 示例，展示阶段之间的汇报。

这次本机 DSH 测试把任务拆成三次独立的前台 PowerShell 调用，每次等待后再输出结果。

```text
【急急如律令extra】
依次执行 A、B、C。每个阶段单独调用一次前台 PowerShell，等待约 25 秒，分别输出 UE2-A、UE2-B、UE2-C。确认上一阶段的标记后再开始下一阶段。最后汇总结果和总耗时。
```

以下是该次实测的进度消息摘要。

| 时点 | DSH 汇报 |
|---|---|
| A 开始前 | 按 A → B → C 执行，每阶段约 25 秒，整体预计 75–80 秒。现在开始 A。 |
| A 结束后 | 已确认 `UE2-A`，开始 B。 |
| B 结束后 | 已确认 `UE2-B`，开始 C。 |
| 全部完成 | 三个标记均已确认，汇报总耗时约 78 秒。 |

[三轮 DSH 实测](reports/dsh-lite.zh-CN.md)都有阶段间进度消息，仅上面这轮给出了整体时间范围。本次没有测量提速，也未验证单次阻塞调用期间的实时播报。

## 能力边界与参考资料

- Lite 使用宿主已有的工具和进度通道，不改变模型速度设置。[八轮工具对照](benchmarks/2026-12-28/README.md)中，未安装组已能并行读取，普通 ON 和 Extra 都没有比同轮未安装组更快。另有[四轮真实委派试验](benchmarks/2026-12-28/subagents.zh-CN.md)，三轮成功、一轮被测试限制误拦。样本不足以推断通用提速。
- [行为契约](lite/CONTRACT.md) · [宿主验收手册](lite/ACCEPTANCE.zh-CN.md) · [变更记录](CHANGELOG.md)
- [旧版 v1.4 安装](legacy/INSTALL.zh-CN.md) · [v1.1.0 历史测速](benchmarks/2026-11-19/report.zh-CN.md) · [历史部署报告](reports/2026-11-19-installation-sync.zh-CN.md)
- [发布前盲审](docs/AUDIT.zh-CN.md) · [DSH 设计](docs/DSH-Design.zh-CN.md) · [研发归档](https://github.com/berserkross/urgent-execution-skill/tree/docs-dev/TVS) · [MIT 许可证](LICENSE)
