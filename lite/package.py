"""Bundle only the portable Lite distribution files into a reproducible ZIP."""

import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parent
FILES = (
    "README.md", "DEPLOY.zh-CN.md", "INSTALL-PROMPT.zh-CN.md", "ACCEPTANCE.zh-CN.md",
    "CONTRACT.md", "PASTE.zh-CN.md", "ROUTE.md", "cases.json", "install.py",
    "render.py", "urgent-execution/SKILL.md",
)


def build(output):
    payload = {file: (ROOT / file).read_bytes().replace(b"\r\n", b"\n") for file in FILES}
    sums = {file: hashlib.sha256(data).hexdigest() for file, data in payload.items()}
    payload["SHA256.json"] = (json.dumps(sums, indent=2, sort_keys=True) + "\n").encode("ascii")
    with ZipFile(output, "x", compression=ZIP_DEFLATED) as archive:
        for file, data in sorted(payload.items()):
            info = ZipInfo("ue2-lite/" + file)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=ZIP_DEFLATED)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="new .zip file in an existing directory")
    args = parser.parse_args()
    if args.output.suffix.lower() != ".zip":
        parser.error("Output must be a .zip file")
    build(args.output)
    print(f"{hashlib.sha256(args.output.read_bytes()).hexdigest()}  {args.output}")
