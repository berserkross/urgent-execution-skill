# G2 verification record

**Hold for independent ChatGPT review.** The first local attempt stopped in
preflight. No local trial or receipt was produced. See the [handoff](Handoff.md)
for the original failure, the reproduced stack and the observed links.

## Production arguments and read-only probe

**Passed** on [b164cc0](https://github.com/berserkross/urgent-execution-skill/commit/b164cc03f695b5b6ab71be4e41a579ee3a9abb4e)
in the [hosted Windows x64 job](https://github.com/berserkross/urgent-execution-skill/actions/runs/49529952262/job/152491336573).
[Skill validation](https://github.com/berserkross/urgent-execution-skill/actions/runs/49529952285)
also passed. See the [handoff](Handoff.md) for the exact script and archive digests.

The [earlier passing job](https://github.com/berserkross/urgent-execution-skill/actions/runs/49524307279/job/152471751941)
used bare authorities and missed the reported port combination. The
[Windows rehearsal](Rehearsal.ps1) now uses `127.0.0.1:3080`, `localhost:3080`
and `device.example.ts.net:80` in this order with one `--trusted-host` per
value. Windows tokenization, the pinned pnpm installation and offline trial
operations are real. The production process, clock, memory and listener
observations are simulated.

Both scripts must refuse a substituted or omitted port, changed hostname,
missing, duplicated or reordered authority, wildcard, or missing approval.
For Tailscale `:443` and `:8080`, both loopback spellings with `:80` and the
wildcard, CI also supplies the same invalid list as the expected values.
Both scripts must still reject it. This checks the port and hostname rules
independently of exact list matching. The device's `:80` has no effect on
the required Web listener on TCP 3080.

| Check | Required result |
|---|---|
| Alias and physical DSH entry, exact heap limit, Web flags, port and repeated hosts | Return the expected decimal timestamp after two samples. Install and rollback with a separate test pin |
| Wrong image, path, entry, mode, PID, missing process, missing command or mismatched creation times | Refuse |
| Process replaced between samples | Probe refuses without returning a candidate |
| Both observations changed before the installer starts | Original approved pin rejects the replacement |
| Missing or changed heap limit, injected Node option, extra DSH flag, wrong or repeated port, malformed quote or abbreviated invocation | Refuse |
| Host missing, added, duplicated, changed, wildcard or missing independent list | Refuse |
| Absent listener or conflicting owner | Refuse |
| Probe success and failure | Preserve environment, monitored files and trial names. Emit no raw command or private host. Refusals produce only a fixed error |

Both files contain the same delimited validation region. CI compares its
source before running either script. This keeps the probe independently
usable with no dot-sourcing or installer invocation. PowerShell 7 compiles
a fixed interop declaration in memory. Windows `CommandLineToArgvW` splits
the command and `LocalFree` releases the buffer. Only the ordered token
sequence in the [operator guide](README.md) passes. The probe holds the
first timestamp in memory only for its second observation. It has no
approval or installation path.

The fixture checks the entire process environment in memory, paths and file
hashes under the synthetic production home and Sprint 02 directory, and the
trial directory inventory. It does not monitor every OS write or prove that
the user's endpoint security tools permit in-memory interop. No PowerShell
was run on the development computer or the user's PC for this correction.
The private command, actual listener, hostname spellings and timestamp still
require local verification after review. A different argument order or host
form stops verification. No Web instance was started.

## Earlier production identity coverage

These results apply to the previous abbreviated fixture. An implicit port
or an invocation missing the reported runtime and Web flags now fails.

**Passed** on [140d69b](https://github.com/berserkross/urgent-execution-skill/commit/140d69ba275f6c9077aee67f0abdf5d169e8e2c9)
in the [hosted Windows x64 job](https://github.com/berserkross/urgent-execution-skill/actions/runs/49521235095/job/152460993366).
[Skill validation](https://github.com/berserkross/urgent-execution-skill/actions/runs/49521235050)
also passed. Installer SHA-256
`80c0201b8c914b5f5759fe34ba6ffcdfeeef9af7b5d15b89086c7c2cdbd390ac`.
The rehearsal covered the production identity cases below and reran the
package-link, rollback, collision and failed-installation checks.

The [Windows rehearsal](Rehearsal.ps1) uses synthetic process, memory and
listener observations. Its production command names the actual pinned pnpm
package on the runner, even when a separate physical CLI runs the trial.
The identity checks run on both install and rollback. No production Web
service or network request to port 3080 is needed.

| Observation | Expected result |
|---|---|
| Correct PID, executable, start and creation times, quoted alias and explicit port | Accept |
| Verified physical entry, bare Node name, implicit port with correct listener | Accept |
| Absent time pin, missing process, reused PID with both times changed, CIM time disagreement | Stop |
| Wrong process name, wrong CIM PID, alternate executable in either observation or command | Stop |
| Missing command, other script, other installation, wrong mode, extra arguments or wrong port | Stop |
| Missing listener or conflicting owner | Stop |

All identity refusals must leave the trial inventory unchanged. The fixture
rejects any child inventory query. Child processes can restart independently
and do not identify the main Web service. Production profile names and selected
root/Web configuration files retain the previous snapshot checks.

## Earlier package-link regression coverage

**Passed** on [420e345](https://github.com/berserkross/urgent-execution-skill/commit/420e345958463320096759a84dec7441d71a708a)
in the [hosted Windows x64 job](https://github.com/berserkross/urgent-execution-skill/actions/runs/49519039526/job/152453338147).
[Skill validation](https://github.com/berserkross/urgent-execution-skill/actions/runs/49519039518)
also passed. The Windows job recorded both observed symbolic links, automatic
discovery, install and removal, path guard results and retained failure evidence.
The [historical digest](https://github.com/berserkross/urgent-execution-skill/blob/e4c757fa421cf43890c791b70071ebd70b37eaf4/TVS/execution/DSH-Adapter-Sprint-02/Handoff.md) applies only to that version.

The [layout fixture](PnpmLayout.ps1) uses a fresh Windows x64 user folder,
pnpm 12.29.0 with isolated linking and the release packages. It reproduces
the old preflight failure with only the historical selector and path checker.
The [rehearsal](Rehearsal.ps1) then exercises the current script. Production paths,
process observations and memory readings are synthetic. The collision case
injects a fixed trial ID into a test copy of the worker in memory.
No test Web server or model is involved.

| Check | Required outcome |
|---|---|
| Physical tools, automatic discovery via both installed package links, explicit NTFS directory symlink | Hash canonical files, install offline, verify composition, remove with receipt and restore dump |
| Wrong role, wrong digest, UNC path, traversal, alternate stream | Refuse before use |
| External target, sibling store, package swap, junction into production, second redirect inside store | Refuse even with a valid file elsewhere |
| Redirected home and linked archive | Refuse without creating a trial |
| Existing trial ID | Exclusive creation fails with EEXIST and the marker survives. A separate in-memory worker test supplies the ID |
| Wrong or replayed receipt, trial drift | Refuse rollback |
| Pinned entry with missing CLI modules | Stop before profile creation. Preserve the trial marker, database and matching archive in the runner sandbox |

An intermediate test supplied a bundle path containing a parent traversal.
The fixture now constructs an absolute path from its parent directory. The
installer still rejects traversal. The recorded results cover a hosted runner,
not the user's local executable location, credentials or processes.

## Original preparation and provenance

- Preparation began at [45eb7dc](https://github.com/berserkross/urgent-execution-skill/commit/45eb7dcd1bc0f4860ad29040a51ce8481abb0021). Reviewed Sprint 01 Installation, Handoff, the archive manifest, staging code and 11 packed files. SHA-256 `41a9952969b63d878073016fad29bb0c2d75a22fa1dc11925812c3bc7bcd5eaf`. No rebuild or Adapter changes.
- User-reported Windows 11 environment with 5.99 GiB available, Node.js 26.15.0, DSH 0.3.0-rc.2 and pnpm 12.29.0. A running production Web and child are expected. The original installation clearance is on hold. No user PC access, model requests, Web startup or telemetry probe took place.
- The toolchain for a particular Windows installation may differ from npm even when its version strings match. This procedure deliberately uses the npm CLI entry with the reviewed release modules, so a packaged carrier cannot silently substitute its own pnpm. The native Windows executable hash comes from the registry SHA-512-checked [x64 package](https://registry.npmjs.org/@pnpm/exe.win32-x64/-/exe.win32-x64-12.29.0.tgz).

## Why the CLI stays in the trial

These references point to the [pinned rc.2 source](https://github.com/deepseek-ai/deepseek-harness/tree/3c8592f5417a5cb74e52832ac656260f3a3b58ee). The installer also checks the loaded resolver results before initializing the profile.

1. [Home resolution](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/util/home-paths/src/index.ts#L101-L152) prefers an explicit override, then a nonblank environment value, then the default. Agent configuration has a separate root. The child starts with a cleared environment. Scratch HOME, USERPROFILE, application data, XDG, temporary paths, package store, work directory and DSH agents root are separate from production. No user environment, model credentials, routes, patches or skills are copied. No UE2 switch is set. These controls assume a trusted local toolchain, private directories and no concurrent writers. They do not sandbox the Windows account.
2. [Profile resolution and initialization](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/boot/app-boot/src/profile.ts#L195-L246) uses `resolveDshHome()` and `profiles/<name>`. G2 checks `resolveDshHome()`, `resolveAgentsHome()` and `resolveProfileDir(name)` against the staged absolute paths. The script creates both profile directories exclusively before calling `initProfile` with the exact shipped `PROFILE_TEMPLATES.web.bundles`. It omits the destructive `--from-default-profile` switch entirely.
3. [CLI dispatch](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/apps/cli/src/bin.ts#L29-L74) separates plugin operations and dumps from Web startup and its layered environment. The dump still writes `cordis.yml` during preparation and omits user layers. G2 separately requires an empty profile patch, no home patch, a unique trial and an unchanged ledger.
4. [CLI plugin forwarding](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/apps/cli/src/plugin.ts#L80-L103) resolves the selected directory and calls the [plugin manager](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/boot/plugin-manager/src/operations.ts). pnpm executes in the profile with the CLI environment. The manager reconciles the ordered bundle list from installed dependencies. G2 supplies a private PATH with a verified pnpm binary and a stable, trial-only store.

## Verified command forms

For audit only. These are argument lists inside the isolated worker. Do not run them in a production shell.

| Purpose | Arguments following Node and the pinned DSH entry |
|---|---|
| Composition only | `--profile <trial-name> --dump-default-config` |
| Install | `plugin --profile <trial-name> add <absolute-local-tgz> --offline --ignore-scripts` |
| Rollback | `plugin --profile <trial-name> remove @local/ue2-dsh-s01 --config.ignore-scripts=true --config.offline=true` |

Linux cloud tests exercised native pnpm 12.29.0 directly and via the actual npm CLI under Node 26.15.0. Add registered only the local dependency and one trailing bundle layer. Remove restored the original configuration dump byte for byte. An early cross-process removal attempt used a different pnpm store and failed. The revised procedure keeps one trial store and checks its fingerprint together with the home tree on rollback. The only allowed store link is the pnpm projects entry pointing back to this trial. The Linux rehearsal used platform-specific path and process fixtures. Wrong receipts, repeated removal and trial drift were rejected.

## Earlier hosted Windows rehearsal with physical paths

[GitHub Actions, job 152428033543](https://github.com/berserkross/urgent-execution-skill/actions/runs/49511753617/job/152428033543)
passed on [7e1b665](https://github.com/berserkross/urgent-execution-skill/commit/7e1b6656017cc7cf5d9e760fb7950222150d757d).
The hosted Windows runner used the production script, the accepted tarball,
Node 26.15.0, the npm rc.2 CLI, and pnpm 12.29.0 for Windows x64. The CI
fixture supplied explicit executable paths, a synthetic production directory,
simulated PID and child observations and simulated available memory. It did
not exercise automatic tool discovery or the user's actual running services.

An earlier Windows attempt stopped at the strict-mode parent path check.
The corrected script tests the underlying .NET directory type. The passing
run verified an exclusive fresh trial, add, matching installed files and
dump, removal and restored dump, a second unique trial, refusal of wrong
and reused receipts, refusal after file drift, and an unchanged production
fixture. The [CI fixture](Rehearsal.ps1) is for GitHub-hosted runners only.
Do not run it on the target machine.

## Remaining boundaries

The trusted Node path is the physical `node.exe` selected by the existing
tool lookup. Both Windows observations must agree with it. A different
toolchain or spelling outside the narrow command grammar can stop G2.
The approved FILETIME must match exactly in Get-Process. The CIM creation
time can differ by less than one microsecond due to its lower precision.
The original timestamp cannot be reconstructed from a PID alone.
The full command line is compared in memory by SHA-256 and never logged.
Socket ownership is checked locally without opening a connection.
The two snapshots do not continuously monitor the process or prove that
the Web service is healthy. A final refusal can leave trial data on disk.

The rollback receipt checks local consistency. Keep it private and use it only on a completed unchanged trial. A failure can leave a partial trial. Preserve it without retrying or deleting it. Windows user-machine results, actual activation and runtime behavior remain unverified.
