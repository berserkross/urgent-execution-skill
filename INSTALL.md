# Install v2 Lite

[简体中文](INSTALL.zh-CN.md) · [Latest public Lite package](https://github.com/berserkross/urgent-execution-skill/releases/tag/v2.0-lite)

1. Verify the ZIP against its adjacent SHA-256 file. Use one version throughout. Open `ue2-lite/` in the extracted ZIP or `lite/` in a checkout.
2. Identify one instruction file your host actually loads. Check for existing routes at both project and user scope. For a text-only host, paste the entire [inline block](lite/PASTE.zh-CN.md) from your chosen version.
3. With Python 3.10+ and a private directory for the receipt, preview, inspect, then apply only authorized changes. Replace both example paths. Use the host editor instead if you need custom ACLs, ownership or sync metadata preserved. Receipts contain the original instructions.

```sh
python -B install.py install --route-file project/AGENTS.md
python -B install.py install --route-file project/AGENTS.md --apply --receipt private/rollback.json
```

In a fresh test session check OFF, send `【急急如律令extra】` on its own first line with a short task on the next, then send `【return 0】`. Verify that approvals still apply. [Host tests](lite/ACCEPTANCE.zh-CN.md) · [Deployment](lite/DEPLOY.zh-CN.md)

Preview rollback with `python -B install.py rollback --route-file project/AGENTS.md --receipt private/rollback.json`. Add `--apply` after checking. Preserve later edits manually if the digest changed.

For existing [v1.4 installations](legacy/INSTALL.md) only, the old CLI still runs v1.4. Avoid combining routes.
