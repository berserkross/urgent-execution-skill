"""Install one Lite instruction block in an explicitly selected Markdown file."""

import argparse
import base64
import codecs
import difflib
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
import tempfile

from render import END, LOCATION, ROOT, START, render


LEGACY = ("<!-- urgent-execution:begin -->", "<!-- urgent-execution:end -->")
LITE = (START, END)
NL = rb"\r\n|\n|\r"
FENCE = re.compile(rb"^ {0,3}(`{3,}|~{3,})(.*)$")


def fingerprint(data):
    return None if data is None else hashlib.sha256(data).hexdigest()


def regular_bytes(path):
    try:
        info = path.lstat()
    except FileNotFoundError:
        return None
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        raise ValueError(f"Expected a regular, unlinked file: {path}")
    return path.read_bytes()


def output_block(skill):
    if skill is None:
        return render()
    skill = skill.resolve(strict=True)
    source = ROOT / "urgent-execution/SKILL.md"
    if skill.read_bytes().replace(b"\r\n", b"\n") != source.read_bytes().replace(b"\r\n", b"\n"):
        raise ValueError("Skill file does not match this Lite package")
    if any(c in str(skill) for c in "`\r\n"):
        raise ValueError("Skill path cannot be represented in the Markdown route")
    return (ROOT / "ROUTE.md").read_text(encoding="utf-8").replace(LOCATION, str(skill))


def block_spans(data):
    """Recognize standalone markers outside fenced examples, retaining byte offsets."""
    markers = {item.encode("ascii"): [] for item in (*LEGACY, *LITE)}
    fence = None
    start = 0
    for stop in [m.start() for m in re.finditer(NL, data)] + [len(data)]:
        line = data[start:stop]
        next_line = re.match(NL, data[stop:stop + 2])
        match = FENCE.match(line)
        if match:
            run, suffix = match.groups()
            if fence is None:
                fence = run
            elif run[:1] == fence[:1] and len(run) >= len(fence) and not suffix.strip():
                fence = None
        elif line.strip() in markers:
            if fence is not None or line not in markers:
                raise ValueError("Managed markers must be standalone, outside examples")
            markers[line].append((start, stop))
        start = stop + (next_line.end() if next_line else 0)
    if fence:
        raise ValueError("Instruction file has an unclosed Markdown fence")
    spans = {}
    for begin, end in (LEGACY, LITE):
        a, b = markers[begin.encode("ascii")], markers[end.encode("ascii")]
        if not a and not b:
            continue
        if len(a) != 1 or len(b) != 1 or a[0][0] >= b[0][0]:
            raise ValueError("Managed markers are missing, repeated, or out of order")
        spans[begin] = (a[0][0], b[0][1])
    if len(spans) > 1:
        raise ValueError("Both v1 and Lite blocks are present; resolve the conflict first")
    return spans


def propose(before, block, replace_v1):
    data = before or b""
    bom = codecs.BOM_UTF8 if data.startswith(codecs.BOM_UTF8) else b""
    data = data[len(bom):]
    decoded = data.decode("utf-8")
    if "\x00" in decoded:
        raise ValueError("Expected a UTF-8 Markdown instruction file")
    spans = block_spans(data)
    newline = re.search(NL, data)
    newline = newline.group() if newline else b"\n"
    route = block.strip().encode("utf-8").replace(b"\n", newline)
    if spans:
        begin, (start, stop) = next(iter(spans.items()))
        if begin == LEGACY[0] and not replace_v1:
            raise ValueError("A v1 block is active here. Review its scope and use --replace-v1 to migrate it.")
        return bom + data[:start] + route + data[stop:]
    if "urgent-execution 控制规则始终可识别" in decoded:
        raise ValueError("Possible unmarked v1 route; inspect and migrate it manually")
    separator = b"" if not data else newline if data.endswith((b"\n", b"\r")) else newline * 2
    return bom + data + separator + route + newline


def atomic_write(target, new, expected):
    # Stage beside the destination so replace cannot cross filesystems.
    fd, name = tempfile.mkstemp(prefix=".ue2-", suffix=".pending", dir=target.parent)
    staging = Path(name)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(new)
            f.flush()
            os.fsync(f.fileno())
        if regular_bytes(target) != expected:
            raise ValueError("Instruction file changed after reading; review it again")
        if expected is not None:
            staging.chmod(stat.S_IMODE(target.stat().st_mode))
            staging.replace(target)
        elif os.name == "nt":
            # Windows rename fails if the destination already exists.
            staging.rename(target)
        else:
            # Exclusive creation even if another process added the target after the check.
            os.link(staging, target)
    finally:
        staging.unlink(missing_ok=True)


def preview_id(target, before, after, *binding):
    fields = [str(target), fingerprint(before), fingerprint(after), *binding]
    return fingerprint(json.dumps(fields).encode("ascii"))


def install(args, target, before):
    after = propose(before, output_block(args.skill_file), args.replace_v1)
    if args.expect_preview and args.expect_preview != preview_id(target, before, after):
        raise ValueError("Preview changed; inspect the target and proposed changes again")
    if before == after:
        return "unchanged", after
    if not args.apply:
        return "preview", after
    if not args.receipt:
        raise ValueError("--apply requires --receipt in a private directory")
    receipt = args.receipt.absolute()
    if receipt.resolve() == target or receipt.suffix.lower() != ".json":
        raise ValueError("Receipt must be a separate .json file")
    record = {
        "schema": 1, "route": str(target), "installed_sha256": fingerprint(after),
        "before_base64": None if before is None else base64.b64encode(before).decode("ascii"),
        "before_sha256": fingerprint(before),
    }
    fd = os.open(receipt, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(record, f, ensure_ascii=False)
        f.flush()
        os.fsync(f.fileno())
    atomic_write(target, after, before)
    return "installed", after


def rollback(args, target, current):
    if not args.receipt:
        raise ValueError("Rollback requires --receipt")
    receipt = args.receipt.absolute()
    payload = regular_bytes(receipt)
    if payload is None:
        raise ValueError("Receipt not found")
    record = json.loads(payload)
    if record["schema"] != 1 or record["route"] != str(target):
        raise ValueError("Receipt belongs to a different target or schema")
    encoded = record["before_base64"]
    before = None if encoded is None else base64.b64decode(encoded, validate=True)
    if fingerprint(before) != record["before_sha256"]:
        raise ValueError("Receipt backup does not match its recorded digest")
    reviewed = preview_id(target, current, before, "rollback", str(receipt), fingerprint(payload))
    if args.expect_preview and args.expect_preview != reviewed:
        raise ValueError("Preview changed; inspect the target and receipt again")
    if current == before:
        return "unchanged", before, reviewed
    if fingerprint(current) != record["installed_sha256"]:
        raise ValueError("File changed after install; preserve later edits and review the block manually")
    if args.apply:
        if not args.expect_preview:
            raise ValueError("Rollback --apply requires --expect-preview from a reviewed rollback preview")
        if before is None:
            if regular_bytes(target) != current:
                raise ValueError("Instruction file changed; review it again")
            target.unlink()
        else:
            atomic_write(target, before, current)
    return ("restored" if args.apply else "preview-rollback"), before, reviewed


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("install", "rollback"))
    parser.add_argument("--route-file", required=True, type=Path)
    parser.add_argument("--apply", action="store_true", help="write changes (default: preview)")
    parser.add_argument("--receipt", type=Path, help="private rollback file, must be new when installing")
    parser.add_argument("--replace-v1", action="store_true", help="replace a single marked v1 block")
    parser.add_argument("--skill-file", type=Path, help="existing matching Skill; omit for inline")
    parser.add_argument("--diff", action="store_true", help="include potentially private changed lines in the preview")
    parser.add_argument("--expect-preview", help="bind --apply to the preview_id from the dry run; required for rollback changes")
    args = parser.parse_args(argv)
    if args.diff and args.apply:
        parser.error("--diff requires a preview")
    if args.expect_preview is not None and not (args.expect_preview and args.apply):
        parser.error("--expect-preview requires a nonempty ID and --apply")
    try:
        target = args.route_file.absolute()
        if target.suffix.lower() not in {".md", ".mdc"} or target != target.resolve():
            raise ValueError("Use the real .md or .mdc target path, without links or aliases")
        if not target.parent.is_dir():
            raise ValueError("The instruction file's parent directory must already exist")
        if args.skill_file and args.skill_file.resolve() == target:
            raise ValueError("Skill and route must use separate files")
        before = regular_bytes(target)
        if args.action == "install":
            status, after = install(args, target, before)
            reviewed = preview_id(target, before, after)
        else:
            status, after, reviewed = rollback(args, target, before)
        output = {"status": status, "route": str(target), "before_sha256": fingerprint(before),
                  "after_sha256": fingerprint(after)}
        if args.receipt and status == "installed":
            output["receipt"] = str(args.receipt.absolute())
        if args.action == "rollback":
            output["operation"] = "none" if before == after else "delete-file" if after is None else "restore-file"
            output["receipt"] = str(args.receipt.absolute())
        if not args.apply:
            output["preview_id"] = reviewed
            if args.diff:
                old = (before or b"").decode("utf-8-sig").splitlines()
                new = (after or b"").decode("utf-8-sig").splitlines()
                output["diff"] = list(difflib.unified_diff(old, new, "before", "after", n=0, lineterm=""))
        if before is not None and before != after and after is not None:
            output["warning"] = "Replacement may change ownership, ACLs or sync metadata. Use the host editor if required."
        print(json.dumps(output))
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"UE2 Lite: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
