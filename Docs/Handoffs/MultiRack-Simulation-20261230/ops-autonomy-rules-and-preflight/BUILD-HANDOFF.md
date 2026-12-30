# Autonomy rules and pre-flight | 2026-12-30

Base `9268706711`. Repair 1 ready for independent re-review. No merge.

- Aligned startup rules and the local orchestration and review skills. Queue 2-3 independent tasks, use fresh cross-family review and cap repairs at 2. Only APPROVED non-visual work with passing gates and zero conflicts may auto-merge into shared integration. Visual work and main need owner review.
- Bash runs startup checks. Python 3 standard library handles Git records and Linux process paths. Dry run is the default. Floors are 20 decimal GB per filesystem, 18 on Fedora. Apply rechecks all five gates, serializes reclaimers and keeps the last valid DLL. Lock idle lanes with `git worktree lock <path>`.

## Repair 1

- B1. A fresh clone of `f88cf7e36` returned exit 126 and failed 23/29 tests. Git ignored the local mode. Recorded `100755` and added a test of the committed tree.
- B2. Unconditional prune lost a missing checkout's registration. Now check the remaining registry, directories and verbose prune preview immediately before prune. Skip on doubt. The regression test removes an eligible lane and restores the missing folder with detached HEAD, reflog, index and staged data intact. No other repository-wide cleanup found.
- B3. The old coordination commit listed seven startup reads and lacked the card. Local-only `c1ef845b5` on `ops/workflow-foundation-v1` adds the identical card and short entry point over `a42eaadc4`. Ahead 2, behind 1, 3 modified, 28 untracked. All 4,679 tracked and non-ignored untracked file hashes matched before and after the commit. Only the user's storage line remains in the entry point diff. The verbatim storage section retains its final blank line, flagged by the local commit whitespace check. Backups verified under `~/ccf-config-backups/20261230-autonomy-lockin/`.

## Evidence

`bash -n` passed. From `Tools/MultiRackSitkaP1Lab`, `node --test tests/ops/test-preflight-and-reclaim.mjs` passed 33/33 both locally and in a fresh sparse clone. All five disabled gates caused the intended loss assertions to fail. Tests use synthetic pins, local origins and simulated disk readings.

Live dry run at `b0ecef87b` passed. GitHub and sign-in OK, 3 valid pins, no listeners on the four ports. Home had 24.439 GB and the repository drive 24.197 GB. Registry, refs and all 10 top-level listings matched. Removed zero.

- CCF-NonUnity and the review worktree qualified except for free space.
- Repository.git, this checkout, CCF-Primary and CCF-Integration-2d-sim were protected.
- CCF-SingleLauncher had skip-worktree flags. CCF-Multi-2D-View25dPathsRoad-20261204, CCF-ContextSync and CCF-Unity-B11-20261218 had untracked or ignored data.

## Limits

Some processes deny access to parts of `/proc`. Final checks cannot exclude concurrent activity. No real apply, native Fedora run, physical drive unmount, Unity, Blender, .NET or browser tests. ShellCheck was unavailable.

- N1. A timeout or read-only subdirectory can leave an unregistered remnant.
- N2. Lock wanted idle worktrees.
- N3. A moved origin tip may require a fetch.
- N4. Root Library and skip-worktree lanes stay protected.
- N5. Disposable folders can contain nested repositories that will also be lost.
- N6. Failed permission tests may leave a read-only fixture.
- N7. `AgentWorkflow.md` still allows optional reviews and differs on model routing and integration authority. Current owner rules apply.
- N8. Startup rules on main and integration/unity-3d remain outside scope.
