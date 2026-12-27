# 安装 v2 Lite

[English](INSTALL.md) · [下载正式包及校验文件](https://github.com/berserkross/urgent-execution-skill/releases/latest)

正式 ZIP 用户请核对 SHA-256，再按解压目录 `ue2-lite/` 内的 `DEPLOY.zh-CN.md` 操作。旧包 `v2.0-lite` 支持的参数与下文不同。以下命令适用于本分支源码。

1. 进入 `lite/`。
2. 确认宿主实际加载的入口，检查项目级和用户级规则是否重复。只有文本入口时，粘贴所选版本的[完整内联指令](lite/PASTE.zh-CN.md)。也可使用[安装 Prompt](lite/INSTALL-PROMPT.zh-CN.md)。
3. 使用 Python 3.10 或更新版本。将下方两处示例路径换成实际位置。先预览，确认目标与授权后再写入。回滚凭据含原指令全文，须放在已有的私有目录。需要保留自定义 ACL、所有者或同步属性时，改用宿主编辑器手动粘贴。

```sh
python -B install.py install --route-file project/AGENTS.md --diff
python -B install.py install --route-file project/AGENTS.md --apply --receipt private/rollback.json --expect-preview REPLACE_WITH_PREVIEW_ID
```

将 `REPLACE_WITH_PREVIEW_ID` 换成第一条命令返回的 `preview_id`。差异可能包含私有指令，请勿外发。

新建测试会话，核对默认 OFF。首行输入 `【急急如律令extra】`，下一行写一项短任务。随后输入 `【return 0】`，确认退出且审批仍有效。详见[验收手册](lite/ACCEPTANCE.zh-CN.md)与[装配指南](lite/DEPLOY.zh-CN.md)。

只使用自己生成并私下保管的凭据。摘要可检查内容一致性，无法认证来源。先核对回滚差异与 `operation`，其中 `restore-file` 表示恢复原文件，`delete-file` 表示删除安装时新建的文件。文件若有后续修改，保留改动并手动处理。

```sh
python -B install.py rollback --route-file project/AGENTS.md --receipt private/rollback.json --diff
python -B install.py rollback --route-file project/AGENTS.md --receipt private/rollback.json --apply --expect-preview REPLACE_WITH_ROLLBACK_PREVIEW_ID
```

[旧版 v1.4 安装](legacy/INSTALL.zh-CN.md)仅供兼容。原 CLI 仍安装旧版，避免两套路由同时生效。
