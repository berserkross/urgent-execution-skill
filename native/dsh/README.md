# UE2 Web commands · Sprint 01

Private validation bundle for DSH 0.3.0-rc.2 only. Windows validation is on hold.
Do not install into an existing profile or enable any API. See the matching
[installation and rollback procedure](https://github.com/berserkross/urgent-execution-skill/blob/ue2/dsh-adapter-sprint-01/TVS/execution/DSH-Adapter-Sprint-01/Installation.md)
before staging. Only the built `ue2-dsh-s01.tgz` contains the compiled Core.

`/urgent` and `/urgent-off` toggle this session. `/urgent-status` shows the mode
and unresolved count. Task bodies are disabled by default. No attachment support.
DSH logs original arguments. Keep a copy of the draft and use synthetic data only.
A native command receipt cannot prove human identity. If a delivery is unresolved,
do not resubmit. OFF preserves previously admitted work.

Rebuild offline from repository root with Node 24.22.3 and Python 3.12+
using `python3 -B native/dsh/build.py`. Validate with the same command followed
by `--check`. No package installation or DSH process is needed.
