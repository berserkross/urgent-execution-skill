"""Print the Lite route and policy as one pasteable Markdown block."""

import argparse
from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parent
START = "<!-- urgent-execution-v2-lite:begin -->"
END = "<!-- urgent-execution-v2-lite:end -->"
LOCATION = "{{SKILL_PATH}}"


def render() -> str:
    route = (ROOT / "ROUTE.md").read_text(encoding="utf-8").strip()
    skill = (ROOT / "urgent-execution/SKILL.md").read_text(encoding="utf-8")
    before, separator, rest = skill.partition("---\n")
    meta, closing, policy = rest.partition("\n---\n")
    if before or not separator or not closing or not meta or not policy.strip():
        raise ValueError("Invalid skill frontmatter or empty policy")
    lines = route.split("\n")
    if (lines[0] != START or lines[-1] != END or lines.count(START) != 1
            or lines.count(END) != 1 or route.count(LOCATION) != 1):
        raise ValueError("Invalid route markers or read instruction")
    entry = next(i for i, line in enumerate(lines) if LOCATION in line)
    if not lines[entry].startswith("在 ON 时读取 `" + LOCATION + "`"):
        raise ValueError("Skill location must be in the ON read instruction")
    lines[entry] = "在 ON 时应用下方执行策略。"
    route_body = "\n".join(lines[:-1])
    return f"{route_body}\n\n{policy.strip()}\n{END}\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--always-on-skill", action="store_true",
                        help="include frontmatter for a host with a verified always-on Skill loader")
    args = parser.parse_args()
    prefix = ("---\nname: urgent-execution-router\n"
              "description: 识别用户本人首行的会话控制口令，安装和加载不激活。\n"
              "always: true\n---\n\n") if args.always_on_skill else ""
    sys.stdout.buffer.write((prefix + render()).encode("utf-8"))
