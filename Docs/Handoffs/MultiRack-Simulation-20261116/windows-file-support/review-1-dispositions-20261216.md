# Windows file support — first review and repair dispositions

**NEEDS CHANGES** on `495739cc72743568a1d86857308d1f56990f30f1`. Independent reviewer Claude Opus 5.5, fresh thread. This is the builder's record of the review relayed in the repair packet. The reviewer reported no blocking Core defect. All three blockers concerned whether the Windows qualification bundle could give a trustworthy result. The reviewer’s emulation does not constitute a native Windows pass.

Repaired implementation and bundle source `0a12703600d6ba29c2950e96d29c5253d2a727e2`. [Implementation, Microsoft sources, build commands and owner run](implementation-20261216.md). **Re-review pending. Windows execution pending.**

## Blocking findings

| Finding | Disposition | Evidence and remaining checks |
|---|---|---|
| B1. Failure reports pointed at shared helpers and lost refusal details. | The runner reports the check, step, first test location outside helper frames, expected and actual refusals, available Windows number and server REFUSED code. The child drains stderr before reporting an early exit. Output uses controlled text, basename and line number. | In a disposable source copy a reversed path-length assertion reached Program.cs line 56. A synthetic OpenFailed with Windows error 32 instead of FileMissing reached line 60. A missing server fixture produced startup exit 2 REFUSED FileMissing at Child.cs line 77. A private path and session-address canary were absent from the result. |
| B2. Last-bit differences across operating systems could fail otherwise good saves. | The local runner records the six frozen numeric pins, Q6, P2-10 D-01 and both fixed-time captures in a separate same/different section. It keeps within-machine comparisons, P0 identity, the codec golden and Linux v2/v3 live restores as requirements. The original Core test runner and pins are untouched. | A disposable comparison with a different Linux reference printed D-01 different and the actual hash, with 30 passed, zero failed, four skipped and exit 0. Forcing a different local second result failed D-01 at Phase2Tests.cs line 1324. Together with the three B1 probes this yielded 26 passed, four failed, four skipped and exit 1. No mutation entered Git. |
| B3. Negative exits, missing summaries or partial extraction could look successful. | The command file captures the exact exit code, treats every nonzero value as failure, checks SUMMARY, keeps stderr locally in Errors.txt and checks a required-file manifest. A missing summary with exit 0 becomes exit 2. Missing files prompt extraction. Only the interactive launch pauses. Cleanup retries five times, with any remaining temporary directory reported as a note. | Verified CRLF, 527 required files, archive integrity and embedded source revisions on Linux. Batch control flow was inspected only. Negative exits, interrupted extraction, missing summary and cleanup retries still need a native exercise. |

## Other findings and requested changes

- **Phase1 scope.** Restored the entire protected folder to the base. The Windows v2 and v3 server paths use SaveV3Slots. Linux v2 retains the original delegation. A native-only check creates the folder, verifies listing, inspection and read, and requires direct Phase1 save and recovery to refuse with PlatformUnverifiable, leaving no temp or new primary. The existing Phase1 constructor checks links after initial directory creation. Use a trusted per-user parent.
- **Durability.** FILE_FLAG_WRITE_THROUGH, checked file flushes before and after handle rename and NTFS detection by handle now gate confirmation. If the post-rename flush or volume check fails, publication still succeeds with durability unconfirmed. The same rule covers recovery and any refreshed backup. Hardware power failure was not simulated.
- **Backup race.** The writer reads the primary again after the BeforeBackup hook. A deterministic test replaces the file at that point and requires the newer bytes in the backup. This narrows the race, with no cross-process transaction across two names.
- **Filesystem compatibility.** Only Windows error 87 on the tag query permits the basic handle-attribute fallback. It rejects every reparse point when the tag cannot be verified. FAT32, exFAT, NTFS and cloud behavior await native checks.
- **Cleanup.** The primary and backup temp names both start with the primary slot extension and .tmp-v3-. The leftover test covers the legacy and current prefixes.
- **Ancestor test.** An empty directory is held through WindowsRead.Anchor with no open temp or descendant file. The same rename must fail while held and succeed after release.
- **Resource limits.** The runner executes checks sequentially, stops each owned server before restart and allows three minutes for startup output and each HTTP request. The final Linux run's maximum resident set size from /usr/bin/time -v was 551,908 KiB. This is a Linux observation, not a Windows memory guarantee.
- **Minor UI issue left open.** A briefly locked slot may appear corrupt in the existing UI. No permission to edit src/Ui. A failed read is not permission to recover over the primary.

## Gate isolation and file fence

The unmodified G7 function can run independently. From the lab root, use a fresh evidence directory and extract the single function, excluding the full orchestration that would rebuild the pin.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
GATE_DATA_DIR="$PWD/build/2d-gate"
BASE_COMMIT=7b398c97b344f7810d70dbb543a5dafb56831107
EVIDENCE_DIR="$(mktemp -d)"
sed -n '/^run_stage_G7() {/,/^}/p' build/2d-gate.sh > "$EVIDENCE_DIR/g7.sh"
log_line() { echo "$*"; }
emit_marker() { echo "$*"; }
fail_stage() { echo "$*"; exit 4; }
source "$EVIDENCE_DIR/g7.sh"
run_stage_G7
```

**G7 failed with exit 4** on the candidate and the untouched base. The control used an isolated bare Git directory with its HEAD at the base and read-only access to the original object store. G7 checks both the task base and historical `47b27a8d3873b32726f315ce1182118da38c50b1`. Both reports contained the same seven violations, all inherited from the historical comparison.

- AGENTS.md
- Docs/Project/coordination/active-tasks.md
- Docs/Project/coordination/archive/active-tasks-2026-11.md
- The four Docs/Project/instructions files for assets-blender, ecology-teaching, multi-agent and unity-3d

The task delta adds no violations. The P0 and wwwroot trees match their pins. Phase1 has zero delta. No waiver, gate edit or full gate pass is claimed. A Windows result and a fresh independent review are still required.
