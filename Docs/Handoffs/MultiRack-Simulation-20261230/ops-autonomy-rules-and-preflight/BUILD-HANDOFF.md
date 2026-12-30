# Autonomy rules and pre-flight | 2026-12-30

Base `9268706711`. Ready for independent review. No merge.

- Aligned startup rules and the local orchestration and review skills. Queue 2-3 independent tasks, use fresh cross-family review and cap repairs at 2. Only APPROVED non-visual work with passing gates and zero conflicts may auto-merge into shared integration. Visual work and main need owner review.
- Bash runs startup checks. Python 3 standard library handles Git records and Linux process paths. Dry run is the default. Floors are 20 decimal GB per filesystem, 18 on Fedora. Apply rechecks all five gates, serializes reclaimers and keeps the last valid DLL. Lock idle lanes with `git worktree lock <path>`.
- CCF-Primary stayed on `ops/workflow-foundation-v1` at `a42eaadc4`, ahead 1 and behind 1. Before and after, 3 modified files. Untracked went from 28 to 29. Only the entry point changed and the identical card was added. The full storage section and 30 other file hashes match. Local backups and manifests verified under `~/ccf-config-backups/20261230-autonomy-lockin/`.

## Evidence

`bash -n` passed. From `Tools/MultiRackSitkaP1Lab`, `node --test tests/ops/test-preflight-and-reclaim.mjs` passed 29/29. Each disabled gate caused the intended loss assertion to fail in isolation (ignored file, stale origin, live cwd, primary, healthy disk). Dry snapshots matched. Tests use synthetic pins, local origins and simulated disk readings.

Live dry run at `6f3402791` passed. GitHub and sign-in OK, 3 valid pins, no listeners on the four ports. Home had 25.990 GB and the repository drive 24.203 GB. Registry and all 9 top-level listings matched. Removed zero.

- CCF-NonUnity alone qualified except for free space.
- Repository.git, this checkout, CCF-Primary and CCF-Integration-2d-sim were protected.
- CCF-SingleLauncher had skip-worktree flags. CCF-Multi-2D-View25dPathsRoad-20261204, CCF-ContextSync and CCF-Unity-B11-20261218 had untracked or ignored data.

## Limits

Some processes deny access to parts of `/proc`. Visibility and final checks cannot exclude concurrent activity. No real apply, native Fedora run, Unity, Blender, .NET or browser tests. ShellCheck was unavailable.

`AgentWorkflow.md` remains unchanged. Its model preferences, optional or batched reviews and separate self-integration permission differ from the current card and standing owner instruction. Existing mandatory gates still apply.
