"""Exercise installation against synthetic files, without launching a harness."""

import codecs
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile


REPO = Path(__file__).resolve().parents[2]
LITE = REPO / "lite"
sys.path.insert(0, str(LITE))
from package import FILES, build


class Installation(unittest.TestCase):
    def setUp(self):
        scratch = REPO / "tmp"
        name = os.getenv("UE2_TEST_SCRATCH")
        if name:
            if Path(name).name != name or name in {".", ".."}:
                raise ValueError("UE2_TEST_SCRATCH must be a single directory name under tmp")
            scratch /= name
        scratch.mkdir(parents=True, exist_ok=True)
        self.root = Path(tempfile.mkdtemp(prefix="lite-install-", dir=scratch))
        self.target = self.root / "AGENTS.md"
        self.receipt = self.root / "rollback.json"
        self.alt_receipt = self.root / "rollback2.json"
        self.addCleanup(self.root.rmdir)
        for name in ("AGENTS.md", "CLAUDE.md", "GEMINI.md", "copilot-instructions.md",
                     "custom.mdc", "SKILL.md", "rollback.json", "rollback2.json"):
            self.addCleanup((self.root / name).unlink, missing_ok=True)

    def cli(self, *args, code=0):
        result = subprocess.run(
            [sys.executable, "-X", "utf8", "-B", str(LITE / "install.py"), args[0], "--route-file",
             str(self.target), "--receipt", str(self.receipt), *map(str, args[1:])],
            capture_output=True, encoding="utf-8",
        )
        self.assertEqual(result.returncode, code, (result.stdout, result.stderr))
        return json.loads(result.stdout) if code == 0 else result.stderr

    def apply_rollback(self, *args):
        preview = self.cli("rollback", *args)
        return self.cli("rollback", *args, "--apply", "--expect-preview", preview["preview_id"])

    def test_preview_and_replace_across_file_entries(self):
        for name in ("AGENTS.md", "CLAUDE.md", "GEMINI.md", "copilot-instructions.md", "custom.mdc"):
            with self.subTest(name=name):
                self.target = self.root / name
                before = codecs.BOM_UTF8 + "---\r\ndescription: 测试\r\n---\r\nRule".encode()
                self.target.write_bytes(before)
                self.assertEqual(self.cli("install")["status"], "preview")
                self.assertEqual(self.target.read_bytes(), before)
                self.assertFalse(self.receipt.exists())
                self.assertEqual(self.cli("install", "--apply")["status"], "installed")
                after = self.target.read_bytes()
                self.assertTrue(after.startswith(before + b"\r\n\r\n"))
                self.assertNotIn(b"\n", after.replace(b"\r\n", b""))
                self.assertIn("【急急如律令extra】".encode(), after)
                self.assertEqual(self.cli("install", "--apply")["status"], "unchanged")
                self.assertEqual(self.cli("rollback")["status"], "preview-rollback")
                self.assertEqual(self.target.read_bytes(), after)
                self.assertEqual(self.apply_rollback()["status"], "restored")
                self.assertEqual(self.target.read_bytes(), before)
                self.receipt.unlink()

    def test_uninstall_created_file(self):
        self.cli("install", "--apply")
        self.assertTrue(self.target.is_file())
        preview = self.cli("rollback", "--diff")
        self.assertEqual(preview["operation"], "delete-file")
        self.assertIn("--expect-preview", self.cli("rollback", "--apply", code=1))
        self.assertTrue(self.target.is_file())
        self.cli("rollback", "--apply", "--expect-preview", preview["preview_id"])
        self.assertFalse(self.target.exists())
        self.assertEqual(self.cli("rollback", "--apply")["status"], "unchanged")

    def test_migrate_in_place_with_mixed_newlines(self):
        prefix = "规则\r\n".encode()
        v1 = b"<!-- urgent-execution:begin -->\nold\r<!-- urgent-execution:end -->"
        suffix = "\r\n\r\n用户规则".encode()
        before = prefix + v1 + suffix
        self.target.write_bytes(before)
        self.assertIn("--replace-v1", self.cli("install", "--apply", code=1))
        self.assertEqual(self.target.read_bytes(), before)
        preview = self.cli("install", "--replace-v1")
        self.assertNotIn("diff", preview)
        self.assertIn("ACL", preview["warning"])
        detail = self.cli("install", "--replace-v1", "--diff")
        self.assertEqual(preview["preview_id"], detail["preview_id"])
        self.assertIn("-old", detail["diff"])
        self.assertNotIn("用户规则", "".join(detail["diff"]))
        self.target.write_bytes(before.replace(b"old", b"changed"))
        apply = ("install", "--apply", "--replace-v1", "--expect-preview", preview["preview_id"])
        self.assertIn("Preview changed", self.cli(*apply, code=1))
        self.assertFalse(self.receipt.exists())
        self.assertIn(b"changed", self.target.read_bytes())
        self.target.write_bytes(before)
        self.cli(*apply)
        data = self.target.read_bytes()
        self.assertTrue(data.startswith(prefix + b"<!-- urgent-execution-v2-lite:begin -->"))
        self.assertTrue(data.endswith(suffix))
        self.apply_rollback()
        self.assertEqual(self.target.read_bytes(), before)

    def test_split_and_update_receipt_chain(self):
        skill = self.root / "SKILL.md"
        skill.write_bytes((LITE / "urgent-execution/SKILL.md").read_bytes())
        self.cli("install", "--apply", "--skill-file", skill)
        split = self.target.read_bytes()
        self.assertIn(str(skill).encode(), split)
        self.assertNotIn("## Extra 模式".encode(), split)
        self.cli("install", "--apply", "--receipt", self.alt_receipt)
        self.assertIn("## Extra 模式".encode(), self.target.read_bytes())
        self.apply_rollback("--receipt", self.alt_receipt)
        self.assertEqual(self.target.read_bytes(), split)
        self.apply_rollback()
        self.assertFalse(self.target.exists())

    def test_differing_skill_file_rejected(self):
        skill = self.root / "SKILL.md"
        skill.write_text("wrong edition", encoding="utf-8")
        self.assertIn("does not match", self.cli("install", "--skill-file", skill, code=1))
        self.assertFalse(self.target.exists())

    def test_refuse_duplicate_partial_or_fenced_blocks(self):
        begin = b"<!-- urgent-execution-v2-lite:begin -->"
        end = b"<!-- urgent-execution-v2-lite:end -->"
        for blob in (begin, begin + b"\n" + begin + b"\n" + end,
                     b"```md\n" + begin + b"\n" + end + b"\n```",
                     b"```text\nunfinished",
                     begin + b"\na\n" + end + b"\n"
                     b"<!-- urgent-execution:begin -->\nb\n<!-- urgent-execution:end -->"):
            with self.subTest(blob=blob):
                self.target.write_bytes(blob)
                self.cli("install", "--apply", code=1)
                self.assertEqual(self.target.read_bytes(), blob)
                self.assertFalse(self.receipt.exists())

    def test_rollback_preserves_post_install_edits(self):
        self.cli("install", "--apply")
        new = self.target.read_bytes() + b"\nUser added a rule."
        self.target.write_bytes(new)
        self.assertIn("changed after install", self.cli("rollback", "--apply", code=1))
        self.assertEqual(self.target.read_bytes(), new)

    def test_receipt_is_target_bound_and_never_overwritten(self):
        self.cli("install", "--apply")
        record = self.receipt.read_bytes()
        self.target = self.root / "CLAUDE.md"
        self.assertIn("different target", self.cli("rollback", "--apply", code=1))
        self.cli("install", "--apply", code=1)
        self.assertEqual(self.receipt.read_bytes(), record)
        self.assertFalse(self.target.exists())

    def test_corrupt_receipt_wont_restore(self):
        self.target.write_bytes(b"original")
        self.cli("install", "--apply")
        after = self.target.read_bytes()
        record = json.loads(self.receipt.read_bytes())
        record["before_base64"] = "YWx0ZXJlZA=="
        self.receipt.write_bytes(json.dumps(record).encode())
        self.assertIn("does not match", self.cli("rollback", "--apply", code=1))
        self.assertEqual(self.target.read_bytes(), after)

    def test_rollback_requires_the_reviewed_receipt(self):
        self.target.write_bytes(b"original\n")
        self.cli("install", "--apply")
        after = self.target.read_bytes()
        preview = self.cli("rollback", "--diff")
        self.assertEqual(preview["operation"], "restore-file")
        self.assertNotIn("original", "".join(preview["diff"]))
        self.assertIn("--expect-preview", self.cli("rollback", "--apply", code=1))
        self.assertEqual(self.target.read_bytes(), after)
        receipt = self.receipt.read_bytes()
        self.receipt.write_bytes(receipt + b"\n")
        apply = ("rollback", "--apply", "--expect-preview", preview["preview_id"])
        self.assertIn("Preview changed", self.cli(*apply, code=1))
        self.assertEqual(self.target.read_bytes(), after)
        self.receipt.write_bytes(receipt)
        self.assertEqual(self.cli(*apply)["status"], "restored")
        self.assertEqual(self.target.read_bytes(), b"original\n")


class Package(unittest.TestCase):
    def test_package_is_reproducible_and_digest_manifest_is_complete(self):
        a, b = io.BytesIO(), io.BytesIO()
        build(a)
        build(b)
        self.assertEqual(a.getvalue(), b.getvalue())
        with ZipFile(a) as archive:
            prefix = "ue2-lite/"
            manifest = json.loads(archive.read(prefix + "SHA256.json"))
            self.assertEqual(set(manifest), set(FILES))
            self.assertEqual(set(archive.namelist()), {prefix + file for file in (*FILES, "SHA256.json")})
            for file, digest in manifest.items():
                self.assertEqual(hashlib.sha256(archive.read(prefix + file)).hexdigest(), digest)

    def test_always_on_candidate_wraps_exact_inline_payload(self):
        router = subprocess.check_output([sys.executable, "-B", str(LITE / "render.py"), "--always-on-skill"])
        header, payload = router.split(b"\n---\n\n", 1)
        self.assertIn(b"name: urgent-execution-router\n", header)
        self.assertTrue(header.endswith(b"\nalways: true"))
        self.assertEqual(payload, (LITE / "PASTE.zh-CN.md").read_bytes().replace(b"\r\n", b"\n"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
