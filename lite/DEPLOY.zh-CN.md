# v2 Lite 装配与回滚

先确认目标客户端实际加载的指令入口。每个会话只留一个生效的急急如律令路由。项目规则可能和用户全局规则叠加，也可能被覆盖。尤其在多个宿主共用工作区时，应确认生效范围，再写入共享文件。建议先在仅包含合成任务的测试作用域装配。

## 入口选择

| 宿主 | 优先接法 | 验收注意事项 |
| --- | --- | --- |
| Codex | 项目 `AGENTS.md`，检查 `AGENTS.override.md` 和当前配置的加载路径。 | 检查是否已有全局 v1 路由。不能把 Lite 项目路由叠加到该入口后宣称迁移完成。用隔离配置，或在获准后原位替换旧路由。参考 [Codex 指令文档](https://developers.openai.com/codex/guides/agents-md)。 |
| Claude Code | 项目 `CLAUDE.md`。用客户端的指令检查入口核对实际加载。 | 先确认用户级 `CLAUDE.md` 是否也包含旧路由。参考 [Claude Code 文档](https://code.claude.com/docs/en/memory)。 |
| DeepSeek Harness | 已确认活跃 profile 的常驻指令入口。已有隔离 SDK 接法优先使用同一装载链。 | 本机旧 Lite 曾在隔离 SDK 验证。新版和 Web 仍需实测。测试先发中文口令，别把 SDK 入队结果当成 Web 验收。 |
| DeepTutor | 确认该版本允许账号自建 Skill 常驻后，使用下方常驻 Skill 入口。也可在测试会话粘贴。 | 技能可导入不代表可常驻。发布渠道会移除常驻标记时，走该版本的本地或账号内常驻入口。参考 [DeepTutor 项目文档](https://github.com/HKUDS/DeepTutor#readme)。 |
| Gemini CLI、Antigravity | Gemini CLI 使用已确认的 `GEMINI.md`，Antigravity 可用当前项目发现的 `AGENTS.md` 或 `GEMINI.md`。 | 检查全局、项目与插件注入是否重复。参考 [Gemini CLI 文档](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/gemini-md.md)和 [Antigravity 文档](https://antigravity.google/docs/rules/)。 |
| GitHub Copilot CLI、VS Code | 可优先选当前项目的 `.github/copilot-instructions.md`。 | GitHub Copilot CLI、编辑器和自定义子代理的加载可能不同，分别核对。参考 [CLI 文档](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-custom-instructions)和 [VS Code 文档](https://code.visualstudio.com/docs/agents/reference/custom-instructions-reference)。 |
| Mika、Muse、其他聊天客户端 | 有测试用的自定义指令入口就粘贴完整块。否则在一条独立测试会话里粘贴。 | 当前未确认 Mika 和 Muse 有常驻入口或能保留第一物理行。不得通过修改内部数据库、覆盖整个个人设定或猜测配置目录来装配。 |

这个表给出接入候选。真实宿主达到可用需要确认规则实际加载，并通过[验收手册](ACCEPTANCE.zh-CN.md)。没有任何可设定的指令入口，或模型收不到中文口令时，该入口不支持 Lite。没有可信原始消息和会话状态的宿主，只能按尽力适配记录。

## 有常驻 Markdown 指令

给安装工具一个已确认的 `.md` 或 `.mdc` 文件。父目录必须已存在。若宿主要求特定 frontmatter，先由宿主创建有效的规则文件。需要保留专门 ACL、所有权或外部同步属性时，使用宿主的编辑入口手动粘贴，文件替换式安装不保留所有元数据。

解包后，在包含 `install.py` 的目录运行。使用 Python 3.10 及以上，不需要下载依赖。以下均为示例路径。

```powershell
# 本地查看增删行，勿外发可能含私有指令的差异。
python -B install.py install --route-file 'D:\sandbox\AGENTS.md' --diff

# 确认目标与权限后才写入。回滚凭据包含原始规则，放在私有目录。
python -B install.py install --route-file 'D:\sandbox\AGENTS.md' --apply --receipt 'D:\private\ue2-test.json' --expect-preview REPLACE_WITH_PREVIEW_ID

# 先预览回滚，确认后执行。安装后若有任何额外修改，脚本会停止自动回滚。
python -B install.py rollback --route-file 'D:\sandbox\AGENTS.md' --receipt 'D:\private\ue2-test.json' --diff
python -B install.py rollback --route-file 'D:\sandbox\AGENTS.md' --receipt 'D:\private\ue2-test.json' --apply --expect-preview REPLACE_WITH_ROLLBACK_PREVIEW_ID
```

用各自预览返回的 `preview_id` 替换示例值。写入会核对目标路径与变更前后的内容。回滚还会核对凭据路径和原始字节，写入前必须提供回滚预览 ID。回滚预览会列明操作，`restore-file` 表示恢复原文件，`delete-file` 表示删除安装时新建的文件。只使用自己生成并私下保管的凭据，内含的摘要无法认证来源。迁移旧块时，两次安装命令都要带 `--replace-v1`。若旧版不支持这些参数，请使用同包文档并人工比对。保留原文件字节不保证恢复文件元数据。

默认内联完整规则。可先放置同版本的 `urgent-execution/SKILL.md`，然后通过 `--skill-file` 登记它的实际路径，让常驻文件只装短路由。工具只改指令文件，登记的 Skill 由放置者管理。重装相同内容无额外改动。升级不同内容使用新的回滚凭据。

单个带成对标记的 1.4.0 路由可以用 `--replace-v1` 迁移。应先预览并核对旧 Skill 不会由其他路由再次触发。无标记、重复标记和跨文件加载冲突需先人工确认。工具不会搜索或写入其他宿主目录，不改模型、鉴权、权限或客户端配置。回滚凭据保留原规则字节，安装时勿提交到仓库。若后来改过目标文件，按差异只移除或恢复自己的标记块。

## 有常驻 Skill，或只有提示词

- 能确认本宿主支持自建常驻 Skill 时，运行 `python -B render.py --always-on-skill`，将输出按宿主要求写入专用路由 Skill。目录名为 `urgent-execution-router`。已有同名旧路由时用受控迁移。若该版本用界面开关控制常驻，需核对开关实际打开。
- 只有自定义指令时，使用 [完整可粘贴块](PASTE.zh-CN.md)。已有指令时只增补自己的标记块。只有普通聊天框时，在单个专用会话发送安装 Prompt 及完整块，不能保证长会话和恢复后仍完整可见。
- 初次验收建议走中文口令。若宿主吞掉斜杠文本，记录该入口限制。退出测试应确认继续原任务，别把关模式变成取消任务。

## 加速验收

参考 [dsh-purge 的 Response speed 说明](https://github.com/HandlerOne01/dsh-purge/blob/master/README.md#response-speed)。多次工具调用在界面上成批出现，并不意味着并发运行。先用互不依赖的合成工作确认真实起止时间。保留宿主审批、沙箱、资源限制和并发配额。

要测提速，使用同一宿主、模型、档位、任务与验收标准，比较 OFF 与 ON 并交替试验顺序。记录到验收通过的时间、实际并发峰值、调用和重跑数、资源或限流告警以及合并是否正确。Extra 单独记录首条进度可见时间、有无重复派发和估时是否合理。离线测试仅验证装配和协议，不能用于宣称提速幅度。
