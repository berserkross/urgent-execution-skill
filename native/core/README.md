# UE2 Core · 离线原型

在仓库根目录用 Node.js **24.22.3** 复现。使用 Node 原生 TypeScript 类型擦除和内置 `node:sqlite`，不需要 npm 安装、技能目录或 API。兼容性复核另用 Python 3.12 标准库。

~~~sh
node native/core/demo.mts
node --test tests/core/*.test.mts
python3 -B tests/core/compat.py
node native/core/bench.mts
~~~

示例用内存运行一次新建、预览、拒收、确认、重投、分叉、在途 OFF、暂停和完成。预期有 `replay duplicate`、`fork OFF parent ON`、`after OFF OFF running` 和最终 `succeeded`。不连接真实宿主。文件恢复、写入竞争和回滚用临时库测试。演示与基准均不读取用户配置。

[矩阵](../../TVS/execution/Fast-Track-Core/Test-Matrix.md) · [测试与局限](../../TVS/execution/Fast-Track-Core/Results.md) · [WBS](../../TVS/execution/Fast-Track-Core/Fast-Track-WBS.csv) · [G0 契约](../../TVS/execution/P0-G0/03-Control-and-Measurement-Contract.md)

## 模块与信任边界

- [control.mts](control.mts) 只做解析和状态转移。`parseCommand(text)` 只读第一物理行，保留正文内部 CR、LF 和附件顺序。中文独占；Slash 可接一个半角空格和非空正文。控制行与正文之间仅移除对应分隔符。`transition(state, input, seen)` 为纯函数，seen 必须来自同一会话的可信记录。
- [store.mts](store.mts) 提供离线参考实现。`receive` 在一个写事务里检查作用域、去重和序号，追加接纳记录、最新状态、任务及其依赖。事务提交后才返回意图。数据库约束和条件更新同时保护多进程写入。使用带索引的最新一行读取、32 条预编译语句缓存和 SQLite 页缓存；无全量会话反序列化，无跨进程常驻 JS 状态缓存。
- 宿主负责可信输入、权限、逐步等待、资源与预算、模型选择、结果验收和实际派发。Core 不发起请求，没有取消、改档或替用户授权的接口。调用者必须是受信代码，禁止直接把模型、网页、工具或插件产生的结构体当作事实。

## DSH 优先的适配接口

以 [G0 宿主矩阵](../../TVS/execution/P0-G0/02-Host-Capability-Matrix.md) 为约束。[模拟入口](../../tests/core/adapter.test.mts) 演示输入输出，未注册插件。

| 调用 | 适配器提供 | Core 返回或拒绝 |
|---|---|---|
| `new CoreStore(path)` | 独立可信目录的专用文件，或 `:memory:` | 新空库初始化，其他应用或版本报错。完成后 `close()` |
| `create(key)` | host、profile、session、generation | 唯一新键 OFF / revision 0 / lastOrder −1。重复键报错 |
| `resume(key)` | 同一会话及代次，压缩后仍用原键 | 返回最新状态，缺键或已检测到的非法快照报错。不可猜测 ON |
| `fork(parent, session)` | 新 session 句柄 | 返回子键，保留 host/profile/generation，状态 OFF，空账本。不复制历史控制事件 |
| `parseCommand(text)` | 可信首行原文 | 返回 mode 或 null 及 body。仅预览，不能据此写入或发任务 |
| `receive(key, input, dependsOn?)` | 可信适配器绑定的当前键、已分解事件、已有任务 ID 数组 | 返回 status、state、intent。只有 committed 且有本人正文或附件时产生意图 |
| `tasks(key)` / `ready(key)` | 当前键 | 查看任务或可领取任务。列表不锁定任务，恢复前先核 resume |
| `claim(key, task, owner, authorized)` | 最新任务快照、负责人、宿主刚核实的授权布尔值 | 仅 true 且依赖成功、版本匹配才能转 running，返回新快照 |
| `checkpoint(key, task, status, reference)` | 当前领取快照、目标状态、外部证据句柄 | 核 owner、版本、作用域及 running。返回新快照，旧版本作废 |

**输入契约**　Key 的三个名称、事件 ID、附件引用、owner 与 checkpoint 均用 1–128 位 ASCII 字母数字或 `_.:-` 的脱敏句柄。generation 和 order 为非负安全整数。适配器持有原始映射。重建同名会话须换代次，重投沿用原 ID 和原序号。

~~~ts
const input = {
  key: {host:"mock", profile:"p", session:"s", generation:0},
  id:"evt0", order:0, origin:"human_direct", accepted:true,
  text:"/urgent inspect", attachments:["img1"]
}
// receive 的 intent 为 {id:"evt0", body:"inspect", attachments:["img1"]}
// 原始正文只出现在返回值，存储只保留任务引用。
~~~

### 将 DSH 事件映射到 Core

1. 先按可信入口与真实会话选键。交互命令可从 `ctx.commands.register` 保留 rawInput 的分隔符，提前核验别名、大小写、粘贴、附件和本人来源。中文走原始首行。跨步来源不可证时只允许受限模式，不伪造 human_direct。
2. `agent/pre-step` 的 enter 仅代表候选。原生空开关须确认本地处理成功；有正文时核对实际已接纳消息及关联 ID。拒收、准备调用中取消或中间件短路不得提交。命令与正文属于同一逻辑输入时映射到同一收据。已由宿主入队的正文只绑定已有任务，禁止把返回意图再次投递。
3. 为本会话纳入 Core 的接纳事件建立**从 0 开始的连续序号**。宿主全局日志可含不相关事件，不能直接当作连续输入序号。去重在分配新号前完成。已接纳非本人事件可以占序，但不变更模式、不产生意图。input.key 必须与外层键一致。
4. `rejected` 不消耗序号。`duplicate` 按键和 ID 拒绝重投，即使重编号也不生效。`stale` 为旧序号，`gap` 为缺序。后三者均不写入、不派发。缺口先核对源日志，补齐后再投，冲突不得跳号。非法字段、依赖、锁超时或存储错误中止操作。不可改用另一会话重试。
5. 宿主在执行前按最新策略与独立授权领取。OFF 只切换策略，已领取任务继续，到安全点同步。只有通过真实验收的任务才写 succeeded。CC、Codex、DT 必须分别实现来源与接纳映射，同一事件只允许一个写者。

## 故障恢复与边界

事件表主键为会话和事件 ID，另有会话内唯一序号。每个事件保存该步的模式、revision 和最后控制 ID。只在模式变化时提升 revision。新任务 ID 就是输入 ID；仅能添加指向本会话既有任务的不可变依赖，数据库拒绝自环、重复边与缺失前驱。因所有边都指向更早的节点，不能形成环。仅 pending 或 paused 且所有前驱 succeeded 的任务可以领取。failed 阻断下游，终态不可覆盖。显式暂停表示已到安全点，恢复时仍须重新授权。

断点后先读 `resume`、`tasks`。pending/paused 需要宿主按 ID 找回正文、附件与证据；running 视为副作用待核，先向权威执行方核实结果、原写者和版本，禁止自动重领或重发。保留检查点后再决定继续、暂停或结案。Core 只保证本地收据与任务同事务提交，外部执行仍需宿主幂等键、授权和对账。没有外部持久映射时，丢失的正文无法通过本库恢复。

数据库只用于受控本地模拟。需用受限目录保护元数据，禁止提交运行数据库。没有加密、跨机器共识、租约、后台执行器、事件清理或防恶意回滚机制。恢复需可信代次与日志；删除整个历史、还原旧库等不能只靠本地快照自行发现。Node 同步 I/O 会占用当前线程，真实宿主适配前需评估原生状态端口与非阻塞存储。
