# Install v2 Lite

[简体中文](INSTALL.zh-CN.md) · [Latest public Lite package](https://github.com/berserkross/urgent-execution-skill/releases/latest)

For the published ZIP, verify the SHA-256 and follow `DEPLOY.zh-CN.md` inside the extracted `ue2-lite/` directory. The older `v2.0-lite` installer has a different option set. The commands below are for this source checkout.

1. Open `lite/`.
2. Identify one instruction file your host actually loads. Check for existing routes at both project and user scope. For a text-only host, paste the entire [inline block](lite/PASTE.zh-CN.md) from your chosen version.
3. With Python 3.10+ and a private directory for the receipt, preview, inspect, then apply only authorized changes. Replace both example paths. Use the host editor instead if you need custom ACLs, ownership or sync metadata preserved. Receipts contain the original instructions.

```sh
python -B install.py install --route-file project/AGENTS.md --diff
python -B install.py install --route-file project/AGENTS.md --apply --receipt private/rollback.json --expect-preview REPLACE_WITH_PREVIEW_ID
```

Use the `preview_id` from the first command. Keep the diff private if it includes personal instructions.

In a fresh test session check OFF, send `【急急如律令extra】` on its own first line with a short task on the next, then send `【return 0】`. Verify that approvals still apply. [Host tests](lite/ACCEPTANCE.zh-CN.md) · [Deployment](lite/DEPLOY.zh-CN.md)

Use only a receipt you created and kept in a private location. Its digests check consistency and cannot authenticate its origin. Review the rollback diff and check whether `operation` is `restore-file` or `delete-file` before applying with the rollback preview ID. Preserve later edits manually if the digest changed.

```sh
python -B install.py rollback --route-file project/AGENTS.md --receipt private/rollback.json --diff
python -B install.py rollback --route-file project/AGENTS.md --receipt private/rollback.json --apply --expect-preview REPLACE_WITH_ROLLBACK_PREVIEW_ID
```

For existing [v1.4 installations](legacy/INSTALL.md) only, the old CLI still runs v1.4. Avoid combining routes.
