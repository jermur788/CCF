# Independent delta review of hedgerow deblob Repair 1

- Task `multi-2d-hedgerow-deblob-v1`
- Reviewer OpenAI Codex (`gpt-6.2-sol`, GPT family), a fresh reviewer independent of the Anthropic Claude Opus 5.5 builder
- Reviewed `ae6c805746477f2d6f1df59687c2bc3cbaed7df8` on `origin/feat/multi-2d-hedgerow-deblob-v1`
- Original implementation `92c8c5243f2e5d9000df36d7017f27b24fabf9d4` on integration base `4ae2b942b0a3d581f309eb91dde8065898a91976`
- Project context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`
- Prior NEEDS CHANGES review recoverable at `8f886d76242e63aa5cfc4d79234d9f6c6d14ef86`, at this same file path

`git diff --stat 92c8c524..ae6c8057` shows five files, with 74 insertions and 24 deletions. The four test changes are under `tests/view25d-slice/` and `tests/view25d-hedgerows/`, and the only other change is the hedgerow handoff. The diff for all production source and protected directories is empty.

## Prior findings

Test and runner paths below are relative to `Tools/MultiRackSitkaP1Lab`.

| ID | Status | Independent evidence |
|---|---|---|
| HDB-01 | RESOLVED | `tests/view25d-slice/test-surround-disposal.mjs:70` and `:109` require exactly 10 instanced meshes and 56 resources across four build and double-dispose cycles. U17 passed all 24 assertions, including reachable-resource ownership, exactly-once disposal, shared-asset survival through stand switch, and idempotent destroy. |
| HDB-02 | RESOLVED | `tests/view25d-slice/test-surround-isolation.mjs:165`, `:176` and `:223` replace the retired mesh lookup with absence and ground-contact checks. All 278 stylised trees in each flat and sloped fixture sit 0.1 m into the drawn ground triangles. The unchanged downstream path, road and patch checks ran on both the two-rack and padded 16 × 80 m fixtures. They checked 51,863 and 51,791 surround points with no overlaps. U16 passed 41 assertions, compared with 40 on the base. |
| HDB-03 | RESOLVED | `tests/view25d-slice/test-surround-layout.mjs:183` through `:189` keep the positive geometry control and zero layer-reported intersections. An in-memory probe confirmed all three stock intersections belonged to the intended woodland-edge hawthorn instance. Temporarily restoring stock picking for that mesh produced layer-reported hits. U15 passed all 150 assertions. |
| HDB-04 | RESOLVED | `HANDOFF.md:78` identifies the dedicated Linux runner. Its unit list at `tests/view25d-slice/run-view25d-slice-linux.sh:62` assigns layout, isolation and disposal to U15–U17. The top-level `build/2d-gate.sh` has no route to those units. See HDB-06 for the command invocation. |
| HDB-05 | RESOLVED | `tests/view25d-hedgerows/test-hedgerow-deblob.mjs:103` reports 834 tree-part placements across 278 hedgerow trees and shrubs in the two-rack fixture. The same ground-contact threshold remains in place. The flat and sloped maximum gaps were `2.28e-6 m` and `3.64e-6 m` respectively. |

## Native Linux checks

Commands ran from `Tools/MultiRackSitkaP1Lab` with .NET SDK 8.0.133 selected by `global.json` and Node v26.14.0.

| Check | Observed result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 40 acyclic modules reachable from `main.js` and 1 module script tag |
| `env -u NODE_OPTIONS SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external evidence dir>` | Candidate and base each exited 1 with 23 passed and 1 failed. U11 was the sole failure on both. |
| `NODE_OPTIONS=--no-warnings SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external evidence dir>` | Candidate PASS, 24 passed and 0 failed. U11 passed 15 assertions, U15 passed 150, U16 passed 41, U17 passed 24, and U20 passed 26. |
| `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/view25d-slice/test-workshop-readiness.mjs` | Candidate and base each PASS, 15 assertions. |
| `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | PASS, 44 assertions. All 120 per-layer resources across 8 rebuilds and 12 shared resources were disposed exactly once. |
| `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS, 34 assertions, including detailed tree ground contact, picking, stand switch, double destroy and remount. |
| `git diff --check` and committed-range whitespace checks | PASS, zero whitespace errors in both the Repair 1 and base-to-candidate ranges. |
| `.p0ref/SitkaLab.Core.dll` | Git-ignored copy verified before and after the checks. SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |

I ran the base and candidate in the same checkout path. For both, a Node warning listener captured `MODULE_TYPELESS_PACKAGE_JSON` on the first dynamic `geometry.js` import. The ancestor `package.json` lacks a `type` field. U11 collects the warning through `console.error` and fails `no console errors in any case (1)`. Suppressing that one warning code restored a clean U11 run on both revisions. The two standalone hedgerow tests also emitted module-type warnings and exited successfully.

Raw logs are in `CCF/Verification/HedgerowDeblobRepair1Review.kWCYDRDl/` on the Files volume. The browser drive, screenshot matrices, full `2d-gate.sh`, Core.Tests, Phase1.Save.Tests, selftest and Unity were outside the review scope. No lab servers started. The rendered appearance remains unverified.

## New finding

| ID | Severity | Location | Evidence |
|---|---|---|---|
| HDB-06 | Minor, non-blocking | `Docs/Handoffs/MultiRack-Simulation-20261208/hedgerow-deblob/HANDOFF.md:101` | The documented invocation exits 126 with `Permission denied` because the runner is tracked as `100644` on both revisions. Prefix the script path with `bash` to reproduce the successful run. |

INTEGRATION DECISION: APPROVE
