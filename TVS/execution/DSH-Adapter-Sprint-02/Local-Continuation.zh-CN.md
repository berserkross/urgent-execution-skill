# UE2 本地开发交接 · 2026-12-22

**阶段为 Sprint 02，G2 隔离安装暂停。** [原交付](Handoff.md)之后的独立审阅允许进行只读盘点。主机环境随后发生变化。旧探针和安装脚本的生产身份条件均已过期，不能直接重试。没有本轮安装、回执或回滚操作。

## 代码从哪里继续

| Git 位置 | 已交付内容 |
| --- | --- |
| `main` · `847fca9` | [P0 / G0 验收](../P0-G0/05-G0-Acceptance-Report.md) |
| `ue2/fast-track-core` · `909c2ba` | [Core 离线原型](../Fast-Track-Core/Results.md)，含会话状态、持久回执、依赖和恢复 |
| `ue2/dsh-adapter-sprint-01` · `c5fcba8` | [Sprint 01 交付包](../DSH-Adapter-Sprint-01/Handoff.md)与 [Sprint 02 安装准备](README.md)，已含前两条分支，领先 main 29 个提交 |
| `local/ue2-continuation` | 从 `c5fcba8` 建立的本地工作分支。保持上游和云端配置不变 |

两个同名云端配置均挂载 main。云端续作前核对实际分支和提交，避免遗漏适配器。原 Work 交付停在 [c5fcba8](https://github.com/berserkross/urgent-execution-skill/commit/c5fcba86866c05a8a5533bfb6786afa4047ae8f7)。[Windows 演练](https://github.com/berserkross/urgent-execution-skill/actions/runs/49529952262)和[技能验证](https://github.com/berserkross/urgent-execution-skill/actions/runs/49529952285)对应 b164cc0，后续到 c5fcba8 只有三份文档变化。演练模拟了生产进程和监听者。

## 本地复核

- Git 对象完整性检查通过。探针、安装器和归档的 SHA-256 与 [交付清单](README.md) 一致。
- Windows x64、Node 26.15.0。Core 和 DSH 模拟测试 34/34，兼容性向量 62/62。测试按文件串行运行，临时数据库集中到草稿目录，递归清理延后统一执行。未加载真实宿主。
- 归档内 11 个文件与源码构建结果一致。使用 Python 3.11.9 和 zlib 1.3.1 在内存中重建，8761 字节，与原包完全一致。Python 3.14.7 和 zlib-ng 生成 8793 字节，解压后的 tar 完全一致。保留原包和既有摘要。复查时应区分内容等价与归档字节一致。
- 本轮未运行安装、回滚、真实 Web、模型调用和性能基准。尚无真实任务加速结论。

## 后续工程问题

1. 生产端已到 rc.3，且入口带本地附加导入。隔离包仍限定 rc.2。生产观察与隔离 CLI 应分别验证。入口摘要相同也不能证明版本或依赖相同。
2. 优先在离线夹具验证独立批准的 PID 与启动时间组合，覆盖进程替换、PID 复用、监听者变化、参数和主机列表变化。实时发现结果只能用于报告。保留双采样、路径和摘要校验，禁止自动更新信任值。
3. 在独立确认生产启动来源、附加模块及隔离 CLI 来源之前保持暂停。后续实机操作还需复核可用内存至少 2.5 GiB、配置隔离和用户授权。G2 只覆盖隔离安装，不包含启动 Web、派发任务或合并主线。
