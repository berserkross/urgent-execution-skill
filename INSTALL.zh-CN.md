# 安装 v2 Lite

[English](INSTALL.md) · [下载正式包及校验文件](https://github.com/berserkross/urgent-execution-skill/releases/tag/v2.0-lite)

1. 核对 ZIP 的 SHA-256，解压后进入 `ue2-lite/`。若使用源码，进入 `lite/`。请全程使用同一版本的文件。
2. 确认宿主实际加载的入口，检查项目级和用户级规则是否重复。只有文本入口时，粘贴所选版本的[完整内联指令](lite/PASTE.zh-CN.md)。也可使用[安装 Prompt](lite/INSTALL-PROMPT.zh-CN.md)。
3. 使用 Python 3.10 或更新版本。将下方两处示例路径换成实际位置。先预览，确认目标与授权后再写入。回滚凭据含原指令全文，须放在已有的私有目录。需要保留自定义 ACL、所有者或同步属性时，改用宿主编辑器手动粘贴。

```sh
python -B install.py install --route-file project/AGENTS.md
python -B install.py install --route-file project/AGENTS.md --apply --receipt private/rollback.json
```

新建测试会话，核对默认 OFF。首行输入 `【急急如律令extra】`，下一行写一项短任务。随后输入 `【return 0】`，确认退出且审批仍有效。详见[验收手册](lite/ACCEPTANCE.zh-CN.md)与[装配指南](lite/DEPLOY.zh-CN.md)。

运行 `python -B install.py rollback --route-file project/AGENTS.md --receipt private/rollback.json` 预览回滚。核对后追加 `--apply`。文件若有后续修改，保留改动并手动处理。

[旧版 v1.4 安装](legacy/INSTALL.zh-CN.md)仅供兼容。原 CLI 仍安装旧版，避免两套路由同时生效。
