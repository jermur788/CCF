# Independent review: habitat save, wolf-tree copy, host paths, Rack 1 rival check

- Reviewer role: independent reviewer (read-only for the work under review). Model: Claude Opus 5.5, effort high, fast mode.
- Commit reviewed: `c9e1a546e908e6110f3dece5ef91c06819457d9d` on `origin/feat/multi-2d-habitat-save-polish-hygiene-20261219` (SHA confirmed after checkout).
- Base: `9f8a76c009887eadc4f05d5499415af268036c07` (`origin/integration/2d-sim`).
- Verification level: code and tests only (.NET 8 SDK 8.0.134, Linux node 22). No Unity, no browser, no UI server.
- Nothing in the work under review was edited. This file is the only change on the review branch.

## Verdict

No blocking findings. All four tasks meet the brief. I searched for player-reachable sequences that would make a save fail to write or fail to load, and found none. Every new legality check has a test that fails when that check is removed. Task D reproduces exactly.

## Checks I ran myself

| Check | Result |
|---|---|
| `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f781…34b3`, matches. Copied read-only, git-ignored, not rebuilt. |
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors |
| `dotnet run --no-build -c Release --project tests/Core.Tests/SitkaP1.Core.Tests.csproj` | 529/529 passed |
| `dotnet run -c Release --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 113/113 passed (104 base + 9 new) |
| `node --test tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs` | 2 pass, 0 fail |
| `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | 11 passed, 0 failed |
| `node --test tests/wave4-stage1-fixes/wave4.test.mjs` | 10 pass, 0 fail |
| `node build/2d-gate/module-graph.mjs` | MODULE-GRAPH PASS (48 modules) |
| `git diff --check 9f8a76c0 c9e1a546` | clean |
| File fence (every changed path against the allowed list) | 0 paths outside the fence |
| Host-path scan (Windows profile, home and media mount paths) over `Tools/MultiRackSitkaP1Lab` and this handoff folder at `c9e1a546` | 0 hits |

All `node` runs used `NODE_OPTIONS=--no-warnings`. I did not re-run `tests/tutorial-s1-50yr/stages.test.mjs`. The builder and the coordinator report it as passing on this commit.

### Mutation checks (do the new tests fail when the thing they check is broken?)

I made each change in the worktree, ran the Save suite, then restored the file with `git checkout`. `git status` was clean afterwards.

| Mutation | Result |
|---|---|
| Remove the decode-time `RequireConsistent` call in `SaveV3Codec.Decode` | HT-4, HT-5, HT-6, HT-7 fail (109/113) |
| Disable the dead-tree rule in `RequireConsistent` | HT-6 fails (112/113) |
| Restore carries an empty Habitat map instead of the decoded marks | HT-1 fails (112/113): "three marks restored: expected 3, got 0" |

The builder's own mutation table covers the other four rules (unknown area, unknown tree, Crop+Habitat, saved Fell/Prune). Together these cover every rule and both the write and load paths.

### Player-reachable save/load probe (throwaway, outside the repo, not committed)

A scratch console project referenced `src/Core` with assembly name `Phase1Save.Tests` (the existing `InternalsVisibleTo`). For each woodland it marked many living trees as Habitat (every tree or every 2nd/3rd), then ran years of simulation. After each year it wrote a Save v3 with a fixed timestamp, decoded it, ran `RestoreFromV3`, compared the marks, re-saved from the loaded session and checked the bytes were identical, and continued play from the loaded session. After every year it also checked that no mark sat on a dead or missing tree.

| Woodland | Marked | Years | Marks cleared by death | Write refusals | Load refusals | Mark or byte mismatches |
|---|---|---|---|---|---|---|
| Scenario 1 starter (pure Sitka, 2 racks) | 126 | 40 | 73 | 0 | 0 | 0 |
| Wet valley, start age 60, standing deadwood + old-age death | 1344 | 25 | 1126 | 0 | 0 | 0 |
| Sitka + edge broadleaves, age 60, old-age death, deadwood off | 384 | 25 | 162 | 0 | 0 | 0 |
| Sitka + edge broadleaves, windthrow + economy | 144 | 20 | 74 | 0 | 0 | 0 |
| Windthrow + standing deadwood + old-age death | 192 | 20 | 113 | 0 | 0 | 0 |
| Scots pine two-zone preset (marks on pine and Sitka) | 674 | 15 | 60 | 0 | 0 | 0 |
| Wet valley birch/alder preset | 674 | 15 | 27 | 0 | 0 | 0 |
| Sitka + edge broadleaves preset | 450 | 10 | 9 | 0 | 0 | 0 |
| Pure Sitka preset (one save/load at year 30) | 450 | 30 | 202 | 0 | 0 | 0 |

The probe also covered plan interactions after marking:

- **Crop over Habitat:** marking a Habitat Tree as Crop clears the Habitat mark, and the save loads.
- **Refusals:** Fell and scheduled Prune of a Habitat Tree are refused.
- **Plans:** batch prune, approve, execute and 5 more years all save and load.
- **Quick-Mark (whole stand):** tested with 0–5 Habitat marks, including marks placed on the Strong rival Quick-Mark would otherwise fell. It never staged a Fell or a Crop mark on a Habitat Tree. Each case still saved, loaded, executed, advanced a year and saved and loaded again.

The only mismatch the probe reported was a re-save after loading an *approved* plan. That is the existing load rule (an approved plan comes back as a Pending draft), not a Habitat effect.

Why nothing reachable is refused at write time: every live command that could break a rule refuses first. `MarkHabitat` refuses trees in a Fell or Prune plan. `AddPending`, `AddPrune`, `QueueBatchPrune`, `Execute` and Quick-Mark refuse Habitat Trees. `MarkCrop` clears the Habitat mark. `Advance` drops marks on trees that died that year (`KeepLivingHabitat`). `RequireConsistent` matches the plan checks across areas by tree ID alone, as the live commands do. That is safe because tree IDs are unique across the woodland (the canopy evaluator enforces this).

## Task D reproduction (read-only)

Woodland: the Scenario 1 starter recipe (`40, 40, 2, 25, 1_800, Year0RackClearance.StarterSeed, PureSitka`), Year 0, 252 living trees. Rack 1 is `MA-A`, the first of `Source.AreaIds` (`MA-A,MA-B`). Candidates come from `GetCropTreeCandidates()` filtered to `MA-A`. Rivals come from `Competition(fence, "MA-A", id).Competition.Neighbours`.

- **28 candidates**, rival count **min 10, max 37**, **none with fewer than 2**. This matches the builder.
- Every per-candidate row matches the builder's table: all three counts, for all 28 trees.
- Strong or Moderate: min 2, max 10. Strong only: min 0, max 3.

## Findings

### NOTE 1: handoff summary miscount (record-keeping)

- File: `Docs/Handoffs/MultiRack-Simulation-20261219/habitat-save-polish-hygiene/BUILDER-HANDOFF.md`, Task D results table, row "Strong only".
- Reproduce: count the zeros in the handoff's own "Strong" column, or run the probe above.
- Observed: the summary says "18 have 0". Expected: 17 (0015, 0021, 0024, 0025, 0031, 0042, 0055, 0057, 0060, 0062, 0069, 0072, 0085, 0088, 0099, 0110, 0116). The per-tree table is correct.

### NOTE 2: an older build cannot open a save that has Habitat marks

- File: `src/Core/Saves/FeatureBlockRegistry.cs:84` (unknown block key → `SaveBlockUnknown`).
- Reproduce: open a marked save with a build from before this commit.
- Observed: the load is refused as an unknown block. Expected: this is the existing v3 feature-block rule (`stemFormDamage` works the same way), and an unmarked save is byte-identical, so it still opens in older builds. Worth a line in release notes. Not a defect.

### NOTE 3: built-in Save v2 stands still drop Habitat marks when saved

- File: `src/Core/MultiArea/MultiAreaContinuation.cs:1107` (v2 `Restore` starts fresh stand records). HT-9 pins this.
- Observed: a marked `MA-1` / `MA-1-MIXED` stand saves and loads with no marks. Expected per the brief (v2 frozen, no migration). No player-facing text claims otherwise (I searched `src/Ui`; only code comments say "session-only"). It may surprise a player on a built-in stand. Product follow-up only.

### NOTE 4: two defensive branches have no test of their own

- `src/Core/Saves/HabitatTreesFeatureBlockCodec.cs:120`, the `savedApproval.Prunes` branch. HT-7 covers a pending Prune, and an approved Fell through `savedApproval`, but not an *approved* Prune in the saved approval.
- `src/Core/MultiArea/MultiAreaContinuation.cs:1038`, the second `RequireConsistent` in `RestoreVerifiedV3IntoFreshSession`. It is defence in depth behind the decode-time check, which runs first in the only caller path.
- No file that gameplay can produce reaches either branch alone, so this is coverage polish only.

## Requirement-by-requirement

- **A. Habitat marks in Save v3.** Met.
  - **Format:** no schema bump, and the v2 constant is still 2. Block order and tree IDs are ordinal and canonical.
  - **No marks:** no block is written, and the bytes are identical (HT-2; all existing goldens and hashes still pass).
  - **Older saves:** an older v3 save loads with no marks (HT-3). v2 is unchanged (HT-9).
  - **Fail-closed:** a bad block is refused on decode before any session exists, and the live session stays unchanged (HT-4 to HT-7).
  - **Engine maths:** no change to growth, competition, mortality, regeneration or candidate rules. The diff touches only `Saves/**`, the restore carry-over, and comments.
- **Placement of the code.** Sound and within permission. `src/Core/Phase1/**` is the frozen v2 code (`DENY_PREFIX` in `build/2d-gate/protected-paths.txt`). Its payload cannot carry the marks without a v2 format change. The v3 feature-block codec under `src/Core/Saves/**` is the existing pattern for added state, and it falls under the brief's "minimal save-mapping touch in `src/Core/**`". The `MultiArea/**` edits are the restore carry-over (save mapping) and comment corrections.
- **B. Wolf-tree copy.** Met.
  - **Content:** the new paragraph tells the player not to blindly take the top-ranked rival and to look for a coarse, aggressive wolf tree.
  - **Racks:** it uses "Rack 1", and the lesson has no "corridor" or "extraction" wording.
  - **Unchanged structure:** `mark-wording.test.mjs` checks that the file equals the pinned base with only that paragraph replaced, and that `LESSON.steps` deep-equals the base. So step ids, step count and selectors are unchanged.
  - **Test edit:** that test is a Stage 1 tutorial unit test asserting the exact wolf-tree copy, which the brief allows.
- **C. Host paths.** Met. Each file changed one line, to "off-repo verification storage". The ignore rules are unchanged.
- **D. Rival check.** Reproduced exactly (see above).

## Review branch

`review/multi-2d-habitat-save-polish-hygiene-20261219`, created from `c9e1a546`. It adds only this file. Pushed; not merged; no PR.

INTEGRATION DECISION: APPROVE
