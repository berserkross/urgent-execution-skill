# 01 · 可复现起点与历史证据

UE2-MRP 1.2 · P0 / WP 0.1 · G0-20261214-232823Z · **PASS（审计）**

## 实际核验 · 云端 Linux

开始于 2026-12-14 23:28:23 UTC。初始 `git status -sb` 仅 `## work`，无已有工作区改动。`git rev-parse HEAD` 与 `git ls-remote origin refs/heads/main` 均为 [8c25ee329d56c31c38331626737e75a711510be8](https://github.com/berserkross/urgent-execution-skill/tree/8c25ee329d56c31c38331626737e75a711510be8/TVS)，树 `d935a1f5d66c288955c9aba188edb008e6848534`。本地分支名 work，交付目的 main。1.2 为 Decision-Integrated Draft，之前 1.1 为 93c03cc，1.0 为 0d2917d。相对 6970da3，`git diff 6970da3 HEAD -- . ':!TVS'` 为空。未发现 UE2 Native 实现。

| 范围 | 云端现场 | Windows 用户报告，未远程复核 |
|---|---|---|
| 系统 | Linux x86_64，cgroup 上限 32 GiB、CPU 400000/100000，相当于 4 核配额 | ASUS FX608JMR 候选，物理可用约 1.5 GiB，拒启 |
| 工具 | Python 3.12.14、Node 24.22.3、Git 2.56.1 | Python 3.14.7、Node 26.15.0、Git 2.56.1 |
| 宿主 | 只查 PATH，Codex 可解析，dsh、claude、deeptutor 未找到。未启动任何被测端 | 版本与入口分列于 [02](02-Host-Capability-Matrix.md) 和 [04](04-Resource-Budget-Gate.md)。已装变体、插件配置、实际加载及路由指纹 TBD |

## 版本关系与复现材料

- README.md:256、README.zh-CN.md:257、CHANGELOG.md、通用安装文档一致指向发行 **1.4.0**。SKILL.md:11 为核心 **1.2.0**，340b963 添加 Slash 别名。1.3.0（cf71179）新增安装器，1.4.0（6970da3）扩展 generic。计划号与软件号分别管理。
- 安装器与 Codex 请求辅助函数无独立发行号，按下表末次变更追踪。仓库 CI 为 push / PR 的 Python 3.12 验证。未读个人配置，表中仅有 Git 受管文件。
- 以下为起点文件的 Git 字节 SHA-256。复核用 `git show 8c25ee3:<路径> | sha256sum`。WBS、Handoff、Decision 的旧值也可按此提交取回。归档目录不动。

| 相对仓库根的路径 | 末次变更 | SHA-256 |
|---|---|---|
| `.github/workflows/validate.yml` | 3c19987 | `dc54658043ec4b45b8b00262d8e4754f346ec6bbf7f235fa478586624c84576e` |
| `.gitignore` | bba8297 | `315b91331a2fce7d174c07945d07d4b063f0d521f5ce9647738c632a54175519` |
| `02-编写迭代与验证报告.md` | 6970da3 | `5d96ea80e303a6a245ceaf7df8de6a95a51ba34716c85e1f814e04f160f25c9b` |
| `03-通用安装交付文档.md` | 6970da3 | `b60b2c16123eff86247699e09bff5121bc583eaeb34b44ba112ef2c88c72c6e7` |
| `CHANGELOG.md` | 6970da3 | `c231ccc8214239700f8bcf11d733a3d1ac1ebdeed6b92dd586b7d18244efa768` |
| `INSTALL.md` | 6970da3 | `e71288137294d061bc2c90e4fd3cdaf529818b853a0c27143040114c7474e574` |
| `INSTALL.zh-CN.md` | 6970da3 | `d53fd26044c23f521496e361a347a7a6fc5f6da449280a19a9b660253fcedfb7` |
| `LICENSE` | bba8297 | `da2654b74b7ee344472986ffd3bd5200a02775aded2ba6f4c6072b681e887943` |
| `README.md` | 6970da3 | `6c261a11d5eeb65e2938172f8bc595a7c0ee75b6caa0f41c3496fd5a2911475d` |
| `README.zh-CN.md` | 6970da3 | `5ea7c5673b16684f01743d57deccefd01265d21598a03e76976e684aae4a05c0` |
| `TVS/UE2-AgentChatHistory-Synthesis.md` | 8c25ee3 | `973c76d5b672abf72ade6405e3923bd8df1bdda1d91c4b6f48f24fe42494a970` |
| `TVS/UE2-Decision-Register.md` | 8c25ee3 | `9b0cbc0462a58360cecb492e2b67d6be84dbb277602f4cf8ce810a483b2d78f4` |
| `TVS/UE2-Environment-Summary.md` | 8c25ee3 | `44c3f4d970cc429cbd933e9d593a4cb2b0bea532f829bbae73c51d152131faea` |
| `TVS/UE2-Handoff.md` | 8c25ee3 | `8fd4790921befc037fa99c0f87d96d05ff9756c28f561e2c32eca8aac97f8829` |
| `TVS/UE2-Master-Plan.html` | 8c25ee3 | `2354a4e61143d23d58bc5343453230e9848918e7a286174cae6b1d1c8243affa` |
| `TVS/UE2-Master-Plan.md` | 8c25ee3 | `644fcddb86107e2b1323c0b2ac89c178eb7602e85f21b315ea8647074e024296` |
| `TVS/UE2-Review-Revision-Log.md` | 8c25ee3 | `142c81851ccafd37e43af4d5aa3958f9ff55c5571346d71041871daa7fbc1dfc` |
| `TVS/UE2-Slot-Allocation.csv` | 8c25ee3 | `aff36c55cbe2ae2a6c61332c39409b5fe729ae43e82452f9280237e9438d0060` |
| `TVS/UE2-WBS.csv` | 8c25ee3 | `a91b29c06f80c35c5f4e9d7e304d828f61a1f330f18b05e1b5b93c7865f19533` |
| `TVS/WBS-Scheduling.csv` | 8c25ee3 | `a91b29c06f80c35c5f4e9d7e304d828f61a1f330f18b05e1b5b93c7865f19533` |
| `adapters/README.md` | 3c19987 | `11bcdb79cda35ed77b80b064526e310eae0e18c40b162e547fa1fb245f0b5095` |
| `adapters/codex_speed.py` | 3c19987 | `ae1fed0d5c6bdc03b58dcb8a0b0bec6f770952655216525e649b7debb71e575c` |
| `benchmarks/2026-11-19/report.zh-CN.md` | 574da68 | `be530ed7322834349c4fc5fd2870da82576d2bb538ebb31ddba709982419d6f2` |
| `benchmarks/2026-11-19/trials.csv` | 574da68 | `44cb2599b84b8274be552d725278b16b20cdde7c2e940e30903340636356e89d` |
| `installer/install.py` | 6970da3 | `a434d023cfdd2dccebe715f897d79048dac05dab0bfc67a1e89874003fea0534` |
| `reports/2026-11-19-installation-sync.json` | c8c6c04 | `eb5992f2f4e113a6d6597d5f38e76d73603f19c3723c4d811011d4ea0ff74c94` |
| `reports/2026-11-19-installation-sync.md` | c8c6c04 | `7c9dc1a55da9b8b3ea2ba759b0ed6c23ca5ff91115de6b7b254d7b586dd43769` |
| `reports/2026-11-19-installation-sync.zh-CN.md` | c8c6c04 | `31f249186152a3b4a8d1a346b4ae300df53b73f9d4e14830694cafa11738434d` |
| `tests/validate.py` | 6970da3 | `72320f121ab11c72eaf443537ea8b330457952fcbf0f6029b290a96fc64240eb` |
| `urgent-execution/SKILL.md` | 340b963 | `3ddece91c45c5b852bc010c0e2923bc298601aa9a588d75488650ff77c46864a` |

### 安装变体

只调用 install.py 的纯渲染函数。按 UTF-8 无 BOM、LF 计算 SHA-256，route 不传机器路径。`both` 文本与核心相同，仓库核心为 CRLF 10802 B，LF 为 10730 B。原字节与归一化值分别存证，不 trim、不折叠空白。generic 带路径时散列需针对获准目标另算，公开稿仅记匹配结果。

| 口令集 | 渲染函数 | LF SHA-256 |
|---|---|---|
| cn | render_skill | `abda5447ad6c127fcc80b2f155e8d4a413664a29c38d91921d93dc4586f9c0d2` |
| cn | render_router | `dd9fcd9c7333d253ed6ca2383e698ca5d4c5e5b6efea64a9493ff22efb9295ba` |
| cn | render_route | `6298c055ea7ee752b53a0cbad0d2f13b1f1c917a09d8eb3d7c84e7fd901c3544` |
| cn | render_embedded | `02ef820babe84ff1573479e9005568b2812f0758d2ee662f80f21d25c53c3a57` |
| slash | render_skill | `eb3bd2f66d43b7cfacf51affc2aee2c6bc6f6d53e819a3197ecbde1858731fd1` |
| slash | render_router | `ef6715a0b8c72487e6e86596bafeec93bb5e535914ae7dafc54f69893fc539b9` |
| slash | render_route | `2069328880833ddf270f4c4b966559248226ba9a6c2cf6e64d56662d361716cd` |
| slash | render_embedded | `a3a5e5a84d96c620df7baa92a350364ce3f63d218d65432b150da03fa403775c` |
| both | render_skill | `db92714c6c1c761d05b721e6f5d9031ec7fba6f1dfd991920de109af1550b90d` |
| both | render_router | `3602e72dd8f2291140b1cfb045369396743da8d378d9f1c33e808ce077d9820d` |
| both | render_route | `487c1d4131cd2c5c9f96ab0fa136958ac3722f34f169936e74e250e8fb638450` |
| both | render_embedded | `8f3c6896623900b70a23d4844aa756f4c38da1dcd5063cf6883231331a45759f` |

预设为 cc、codex、dsh、dt 或 all，3×2 指口令集与单端/全部范围。CC 用 CLAUDE.md，DSH 和 Codex 用各自 AGENTS.md，Codex 兼查旧技能副本。DT 另写 always router。generic 可写技能、带路径路由、额外 router 或内联。已知标记块替换，旧模板迁移，未知手写标记可跳过。未来需分别核实入口实际命中、同名遮蔽和旧副本，不能按文件存在判加载。

**静态风险**　install.py:244–266 的备份名精度到秒，且 mkdir 早于 dry_run 返回。:372–395 卸载递归删除匹配目录。dry-run 不保证零写入，标记备份不保证恢复目录。本轮未调用这些路径。后续 1.1 仅用明确授权的隔离副本，6.1 按 H06/H07 验证范围、备份唯一性及恢复。

## 本轮确定性复核

在仓库根运行以下内存片段，退出码 0。先检查指南代码与模块入口，停在第一个临时安装块之前。未执行完整 CI、安装、卸载、重复安装或宿主集成。1.2 对此前这些结果的转述仍属历史证据。

~~~python
# python -B，禁写字节码
from pathlib import Path
p = Path("tests/validate.py").resolve()
__file__ = str(p)
exec(compile(p.read_text(encoding="utf-8").split("with tempfile.TemporaryDirectory()")[0], str(p), "exec"))
~~~

| 结果 | 覆盖与边界 |
|---|---|
| 73/73 | tests/validate.py 从 03 文档提取 new_state / reduce_event，检查首行、拒收、来源、版本、顺序、隔离和 JSON 等。输入中的身份与顺序由测试提供 |
| 40/40 | speed_override 的 ON 与否 × 新轮与否 × 五种继承档 × 两种目录。仅 ON、新轮、default、有匹配 Fast 项时测试期望 priority 覆盖。另过手选优先断言。没有发请求 |
| 额外断言通过 | 文档入口、元信息、三种核心/路由、路径与内联。打印的 3×2 字样不能证明六种真实安装成功 |
| 额外反例已复现 | 同一会话依次提交 (a,0,/urgent)、(b,1,/urgent-off)、(a,2,/urgent)，旧函数输出 ON/1 → OFF/2 → ON/3。原函数按 order 防旧序号，无法自行拦截重新编号的旧 ID。严格适配需保留身份与顺序，见 [03](03-Control-and-Measurement-Contract.md) |

## 历史证据 · 只重算已存数据

[2026-11-19 报告](../../../benchmarks/2026-11-19/report.zh-CN.md)及 [CSV](../../../benchmarks/2026-11-19/trials.csv) 属于 1.1.0。80 行数据，65 行有整轮时间，63 行 ok=True。未启动的 15 行保留为资源拒绝，仅排除出耗时统计。报告中另述的探针冲突不向 CSV 追加计数。

| 端 | 行数 | 有计时 / 通过 | 说明 |
|---|---:|---:|---|
| CC 2.1.316 | 60 | 60 / 58 | SDK 自带 CLI，经网关 Pro。四组各 15。continued review 仅 3/5，CSV 行 9、33 无 Read。两次失败保留耗时。first 15/15 有 Skill，bare/off 均无。fastMode 历史请求回报 standard |
| DSH 0.2.2-rc.5 | 9 | 3 / 3 | 6 次内存拒启。仅 sequence 裸、关、首次各 1，4325/3493/6725 ms，headless 未证加载 |
| DT 1.7.2 | 11 | 2 / 2 | 9 次内存拒启。仅 sequence 关、首次各 1，20867/19318 ms，零工具步骤，未证加载 |

CC 单独按 (task, rep) 对齐，要求 first、off 各恰一行且均有计时。下表行号含表头，差均为 first 减 off，单位 ms。另 30 行 bare/continued 不属此对比。DSH/DT 同键有重复失败记录，不能套用 CC 唯一键假设。

| 任务 | rep | off / first 行 | off ms | first ms | Δ整轮 | Δfirst_ms |
|---|---:|---|---:|---:|---:|---:|
| sequence | 0 | 3 / 4 | 3981 | 5320 | +1339 | +1410 |
| sequence | 1 | 16 / 14 | 3980 | 6584 | +2604 | +2589 |
| sequence | 2 | 27 / 28 | 3861 | 6265 | +2404 | +2301 |
| sequence | 3 | 40 / 38 | 4406 | 6679 | +2273 | +2219 |
| sequence | 4 | 51 / 52 | 4869 | 5958 | +1089 | +1034 |
| review | 0 | 7 / 8 | 6524 | 6672 | +148 | +109 |
| review | 1 | 20 / 18 | 4130 | 5729 | +1599 | +1627 |
| review | 2 | 31 / 32 | 4715 | 6304 | +1589 | +1591 |
| review | 3 | 44 / 42 | 4566 | 6238 | +1672 | +1659 |
| review | 4 | 55 / 56 | 4081 | 6515 | +2434 | +2405 |
| repair | 0 | 11 / 12 | 2800 | 4920 | +2120 | +2165 |
| repair | 1 | 24 / 22 | 4319 | 4975 | +656 | +688 |
| repair | 2 | 35 / 36 | 2729 | 5404 | +2675 | +2237 |
| repair | 3 | 48 / 46 | 2712 | 6343 | +3631 | +3589 |
| repair | 4 | 59 / 60 | 3604 | 5305 | +1701 | +1725 |

15/15 整轮更慢，配对差中位 **+1701 ms**，最终回答首段差中位 **+1725 ms**。按三类表序，样本 SD[ln(first/off)] 分别 0.1296、0.1619、0.2731（各 5 对）。首段从客户端启动起算，包含工具与推理。continued 重复同题可复用答案，DSH/DT 计时原点不同，不能跨端比较、推断服务端吞吐、分解纯加载因果或充当新实验方差。

另据 [02 报告](../../../02-编写迭代与验证报告.md)，Codex app-server 0.167.2 的 12 次短题每格 3 次。普通 Standard/Fast 中位 6.41/4.26 s，ON 为 9.59/11.76 s。只有请求档证据。旧版协议为 45 项。

[同步报告](../../../reports/2026-11-19-installation-sync.zh-CN.md) 只描述当时的 1.1.0。574da68 的核心 Git 字节 SHA-256 为 `4a45f09514bf5aed3966c5b3e960d286a011497544aaead32f4d3f01afc7b805`，仅 LF 转 CRLF 即得到报告值 `3e2d8521fa249da7c969d14811da06b187d65bc1dbb3d86657409b051f000861`。可解释字节差异，无法据此认证现在的安装。未核项目由设备负责人在后续获准隔离核验时比对，漂移先登记，不自动覆盖。
