"""Check distribution data without writing files or starting a real host."""

import json
from pathlib import Path
import re
import subprocess
import sys
import unittest
from unittest.mock import patch

import ueclock


ROOT = Path(__file__).resolve().parents[2] / "lite"
BEGIN = "<!-- urgent-execution-v2-lite:begin -->"
END = "<!-- urgent-execution-v2-lite:end -->"


class ClockFixture(unittest.TestCase):
    @patch("ueclock.time.monotonic", side_effect=[1.0, 7.1, 8.0, 53.2, 55.0, 61.1])
    @patch("ueclock.time.sleep")
    def test_drift_exposes_measured_times_without_model_control(self, sleep, _clock):
        for stage, delay, measured in [("A", 6, "6.1"), ("B", 45, "45.2"), ("C", 6, "6.1")]:
            response = ueclock.respond({"method": "tools/call", "params": {
                "name": "ue_wait", "arguments": {"stage": stage},
            }}, drift=True)
            sleep.assert_called_with(delay)
            text = response["content"][0]["text"]
            self.assertIn("UE2-" + stage, text)
            self.assertIn(measured + " s", text)

    @patch("ueclock.time.sleep")
    def test_only_fixed_stages_can_wait(self, sleep):
        def call(**args):
            return ueclock.respond({"method": "tools/call", "params": {
                "name": "ue_wait", "arguments": args,
            }})

        for stage in "ABC":
            sleep.reset_mock()
            self.assertEqual(call(stage=stage)["content"][0]["text"], "UE2-" + stage)
            sleep.assert_called_once_with(25)
        sleep.reset_mock()
        self.assertIsNone(call(stage="D"))
        self.assertIsNone(call(stage="A", delay=1))
        self.assertIsNone(call())
        sleep.assert_not_called()


class LiteDistribution(unittest.TestCase):
    def test_case_rule_and_report_coverage(self):
        for name in ("CONTRACT.md", "ROUTE.md", "PASTE.zh-CN.md", "README.md"):
            self.assertIn("所有口令仅对 ASCII 字母忽略大小写，任务原文不变", (ROOT / name).read_text(encoding="utf-8"))
        guide = (ROOT / "ACCEPTANCE.zh-CN.md").read_text(encoding="utf-8")
        report = (ROOT.parent / "reports/dsh-lite.zh-CN.md").read_text(encoding="utf-8")
        rows = r"(?m)^\| (L\d+) \|"
        self.assertIn("L13", re.findall(rows, guide))
        self.assertEqual(re.findall(rows, guide), re.findall(rows, report))

    def test_file_reading_route(self):
        route = (ROOT / "ROUTE.md").read_text(encoding="utf-8")
        self.assertTrue(route.startswith(BEGIN + "\n"))
        self.assertTrue(route.rstrip().endswith(END))
        self.assertEqual(route.count("{{SKILL_PATH}}"), 1)
        self.assertNotIn("<!-- urgent-execution:begin -->", route)
        skill = (ROOT / "urgent-execution/SKILL.md").read_text(encoding="utf-8")
        self.assertTrue(skill.startswith("---\nname: urgent-execution\ndescription: "))

    def test_cli_outputs_exact_copy_paste_release(self):
        payload = subprocess.check_output([sys.executable, "-B", str(ROOT / "render.py")])
        copy_paste = (ROOT / "PASTE.zh-CN.md").read_text(encoding="utf-8")
        self.assertEqual(payload.decode("utf-8"), copy_paste)
        self.assertTrue(copy_paste.startswith(BEGIN + "\n"))
        self.assertTrue(copy_paste.endswith("\n" + END + "\n"))
        self.assertEqual(copy_paste.count(BEGIN), 1)
        self.assertEqual(copy_paste.count(END), 1)
        self.assertNotIn("{{SKILL_PATH}}", copy_paste)
        self.assertNotIn("name: urgent-execution", copy_paste)

    def test_inline_keeps_route_and_policy(self):
        route = (ROOT / "ROUTE.md").read_text(encoding="utf-8")
        skill = (ROOT / "urgent-execution/SKILL.md").read_text(encoding="utf-8")
        policy = skill.split("\n---\n", 1)[1].strip()
        inline = (ROOT / "PASTE.zh-CN.md").read_text(encoding="utf-8")
        route_rules = route.split("\n在 ON 时读取", 1)[0]
        self.assertTrue(inline.startswith(route_rules + "\n"))
        self.assertEqual(inline.count(policy), 1)
        self.assertIn("在 ON 时应用下方执行策略", inline)
        off_rule = next(line for line in route.splitlines() if line.startswith("OFF 时"))
        self.assertIn(off_rule, inline)

    def test_extra_is_present_in_both_installations(self):
        for name in ("ROUTE.md", "PASTE.zh-CN.md"):
            contents = (ROOT / name).read_text(encoding="utf-8")
            for token in ("【急急如律令extra】", "/urgent-extra", "清除 Extra"):
                self.assertIn(token, contents)
        self.assertIn("## Extra 模式", (ROOT / "PASTE.zh-CN.md").read_text(encoding="utf-8"))

    def test_contract_aliases_match_route_inline_and_vectors(self):
        contract = (ROOT / "CONTRACT.md").read_text(encoding="utf-8")
        vectors = json.loads((ROOT / "cases.json").read_text(encoding="utf-8"))

        def aliases(line):
            return list(dict.fromkeys(re.findall(r"`(【[^】]+】|/[a-z-]+)`", line)))

        expected = {}
        for label, mode, extra in (("开启", "ON", False), ("Extra", "ON", True), ("退出", "OFF", False)):
            row, = (line for line in contract.splitlines() if line.startswith(f"| {label} |"))
            tokens = aliases(row)
            self.assertEqual(len(tokens), 2, row)
            for alias in tokens:
                self.assertNotIn(alias, expected)
                expected[alias] = (mode, extra)
        self.assertEqual(len(expected), 6)
        for name in ("ROUTE.md", "PASTE.zh-CN.md"):
            route = (ROOT / name).read_text(encoding="utf-8")
            mode_line, = (line for line in route.splitlines() if "进入普通 ON" in line)
            for label, state in (("进入普通 ON", ("ON", False)),
                                 ("开启 Extra", ("ON", True)),
                                 ("关闭", ("OFF", False))):
                clause, = (part for part in mode_line.split("。") if label in part)
                self.assertEqual(aliases(clause), [token for token in expected if expected[token] == state])
        for alias, (mode, extra) in expected.items():
            row, = (row for row in vectors["line"] if row[1] == alias)
            self.assertEqual((row[2], row[3], row[4] if len(row) > 4 else False),
                             (mode, "", extra), row)


if __name__ == "__main__":
    unittest.main(verbosity=2)
