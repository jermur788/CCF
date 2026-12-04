# Evidence notes — `.p0ref` staging and compact-frame baseline

## Log index
| File | What it is |
|---|---|
| `1-module-graph.txt` | Re-run at 0fe9eafa (worktree HEAD f9205171): PASS, exit 0 |
| `2-dotnet-build-FAILED-before-p0ref.txt` | ORIGINAL builder run, kept as-is: failed, `P0 Core reference missing` (no `.p0ref/` in a fresh worktree) |
| `2-dotnet-build-PASS-with-p0ref.txt` | Re-run after the coordinator staged `.p0ref/`: Build succeeded, 0 warnings, 0 errors, exit 0 |
| `3-theme-test.txt` | Re-run: PASS 13 checks, exit 0 |
| `4-compact-frame.txt` | Re-run: 11 passed, 241 failed, exit 1 (pre-existing, see below) |

## How `.p0ref/` was staged
- `.p0ref/` is a gitignored build input (`SitkaLab.Core.dll` plus `provenance.txt`). The csproj gate (`SitkaP1.Core.csproj`) verifies its sha256 against the pin.
- The coordinator copied the pinned qualified artifact from the sibling worktree
  `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Floor-20261204/Tools/MultiRackSitkaP1Lab/.p0ref`
  into this worktree's `Tools/MultiRackSitkaP1Lab/.p0ref`.
- A local rebuild with the installed .NET 8 SDK (8.0.133 here) produced `bcbdbf05...`, not the pinned `9a99f781...`, so the rebuild was not used.
- Verified in this run: `sha256sum .p0ref/SitkaLab.Core.dll` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, matching `dllSha256` in `.p0ref/provenance.txt` (p0QualifiedCommit a7f41983c2f2f233b8fe999d1a5b10e72bdd2866).
- No source file was changed to make the build pass.

## compact-frame baseline (not a regression)
| Tree | Result |
|---|---|
| Base `610d9296` (clean detached worktree) | 11 passed, 241 failed (coordinator-run) |
| Base with my `src`/`tests/theme` changes stashed (original builder run) | 11 passed, 241 failed |
| Candidate `0fe9eafa` / HEAD `f9205171` (this run) | 11 passed, 241 failed |

Identical counts at base and candidate: an environment failure at base (node v26.x, fresh worktree), not caused by this change. Root cause not investigated. The gate therefore cannot show "unchanged PASS"; it shows "unchanged failure".
