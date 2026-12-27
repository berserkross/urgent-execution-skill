"""Compatibility entry point for existing v1.4 CLI commands."""
from pathlib import Path
import runpy
import sys


if __name__ == "__main__":
    print("Legacy installer (v1.4). For v2 Lite see INSTALL.md.", file=sys.stderr)
    runpy.run_path(str(Path(__file__).resolve().parents[1] / "legacy/installer/install.py"),
                   run_name="__main__")
