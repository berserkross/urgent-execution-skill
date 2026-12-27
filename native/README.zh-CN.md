# UE2 原生核心实验

本目录保留[早期研发分支的离线核心](https://github.com/berserkross/urgent-execution-skill/tree/c5fcba86866c05a8a5533bfb6786afa4047ae8f7/native/core)，把控制语义对齐 [v2.0.1-lite](../lite/CONTRACT.md)。这里没有宿主插件、可信身份服务或模型连接。旧 rc.2 的安装脚本和插件不参与测试。Lite ZIP 的文件清单保持独立。

## 如何验证

在仓库根目录使用 Node 24.22.3 或更新版本，自带 TypeScript 类型擦除、SQLite 和 Zstandard 支持。无需安装 npm 包。

```sh
node --test --test-concurrency=1 "tests/core/*.test.mts" "tests/core/*.test.mjs"
```

文件持久化用例会创建专用 SQLite 测试文件。可将 `UE_TEST_DIR` 指向已有的隔离测试目录，由调用者在结束后清理。其余示例与回放不访问个人配置。测试还会复算[两组实测](../benchmarks/2026-12-28/subagents.zh-CN.md)的汇总数据，不连接模型。

## 控制与恢复

- [解析器](core/control.mts)只处理第一物理行，ASCII 大小写不影响六种口令，正文按原始偏移截取。发布版的 [cases.json](../lite/cases.json) 对 Lite 独立参考实现和原生实现分别判分。
- [CoreStore](core/store.mts)按宿主、配置、会话和代次分区。提供方须先证明来源与接纳，绑定不可重用的事件 ID 和顺序。模型输出不能自行指定 `human_direct` 或 `native_command`。未知会话调用 `resume` 会失败，不能为恢复方便调用 `ensure` 并假设已关闭。
- 普通 ON 和 Extra 共享开关版本号。区分二者时读取 `extra` 和最新 `lastOrder`。数据库格式 2 单独存储 Extra，恢复时核对同一分区内最新控制记录。格式 1 不自动迁移。仅使用新建的专用库，不把旧文件替换或清空。
- 任务依赖、领取、检查点和控制收据在同一数据库中。正文和附件内容不落库。宿主另行保管任务和授权，分叉从 OFF 开始。未确认的在途任务需要先核对实际结果，不能因退出或进程重启而自动再发。

## 在给定权限内补位

[runReady](core/run.mts) 处理已登记任务中本轮选定的部分。按计划顺序从依赖已满足的任务中补位。可用上限为零则不再启动新任务。失败或暂停不会放行依赖，缺终态的任务保持在途。返回的 `started` 和 `peak` 仅统计此轮实际执行回调，`states` 则是整份指定计划的持久状态。不能仅凭本轮没有异常就宣称全部完成。

宿主必须提供真实授权查询、实时容量、执行和验收回执。授权查询只读、同步，不得在 SQLite 事务中弹窗或发起远程请求。所有同会话协调者须使用相同的资源声明和上限。资源标识由宿主统一处理别名、目录覆盖与大小写。跨会话互斥、共享预算、真实代理启动和只读限制仍由宿主负责。本模块不连接 DSH，不能作为权限控制器。参见[场景与数据](../benchmarks/2026-12-28/parallel.zh-CN.md)。

## DSH Web 0.3.0-rc.3 只读回放

```sh
node native/dsh/observe.mjs <独立测试会话的session.v4.jsonl.zstd> [inheritedEventCount]
```

可选的[分叉复验](../tests/core/rc3-fork.mjs)需要已信任的本机 DSH rc.3 安装。运行 `node tests/core/rc3-fork.mjs <DSH的lib/bin.js> <独立单轮日志1> [独立单轮日志2 ...]`。它从指定程序安装中加载 `@deepseek-ai/dsh-session` 的分叉函数，不启动 Web 服务。测试会话需为不同的新会话，各有一轮已完成的合成输入。不要指向下载后未经核对的程序或生产日志。

[观察器](dsh/observe.mjs)只给出关联计数和首行类别。不得把计数、角色名或 RPC 标识转换为控制授权。它既不写入 CoreStore，也不调用模型。只读取已获准的合成测试日志，解压上限 32 MiB，不打印输入正文、路径或标识符。

1. 对新会话核对连续序号、主会话身份及版本。分叉时必须另由宿主提供 `session.inheritedEventCount`，并与最后一处带 `inherited: true` 的 `session/end-seed` 标记吻合。恢复之后只统计最近边界之后的新输入。
2. 关联 `agent/inbox/spliced` 和回合中的 `user/message` 追加事件。两者的消息、RPC、来源和文本必须一致。仅入队、转队、重投、历史拷贝、内容替换或缺少证据都不能算第二条新消息。仅覆盖无 principal 的单段文本输入。
3. 在 Windows 上回放 12 个新建合成会话，各观察到一次匹配。5 条无开关，3 条普通 ON，4 条 Extra。没有真实退出样本。对每份日志分别在用户消息和回合末尾调用已安装的 rc.3 `buildForkSeed`，再各分叉一次。24 份一级与 24 份二级派生记录都未报告新的输入。这是离线函数测试。真实 Web 新分叉、浏览器自动化与用户身份认证需要分开验收。
