# Builder handoff: habitat save, wolf-tree copy, host paths, Rack 1 rival check

- Branch: `feat/multi-2d-habitat-save-polish-hygiene-20261219`
- Base: `origin/integration/2d-sim` at `9f8a76c009887eadc4f05d5499415af268036c07` (confirmed before starting)
- Role: Builder (write). Pushed the feature branch only. Not merged; no PR; no review branch.
- Verification level: code and tests only (.NET 8 SDK, Linux node). No Unity, no browser sweep, no server-backed UI test.

## Summary

| Task | Result |
|---|---|
| A. Habitat marks in Save v3 | Done. New `habitatTrees` v3 feature block, restore carries the marks into the loaded session, fail-closed checks, 9 new save tests. |
| B. Wolf-tree card wording | Done. Stage 1 `mark` step, first paragraph only. |
| C. Two host paths | Done. Privacy scan over `Tools/MultiRackSitkaP1Lab` now has 0 hits. |
| D. Rack 1 rival check | Done (read-only). 28 candidates. No candidate has fewer than 2 rivals. |

## A. Habitat Tree marks in Save v3

### What I found

- Live Habitat marks are held in `MultiAreaStandRecordsState.HabitatTreeIdsByArea` (`src/Core/MultiArea/StandRecords.cs`), on the root's `StandRecords`. They were never saved: both load paths replaced the stand records with a fresh `MultiAreaStandRecordsState.Start(...)`.
- Save Version 3 is not in `src/Core/Phase1/**`. It lives in `src/Core/Saves/**` (`SaveV3Codec`, `SaveV3Format`, `FeatureBlockRegistry`, one codec per feature block). V3 wraps the frozen v2 header and payload unchanged and adds ordinal-sorted `blocks`.
- `src/Core/Phase1/**` is the frozen Save v2 code. It is `DENY_PREFIX` in `build/2d-gate/protected-paths.txt`, and the v3 code comments say it stays byte-identical. The v2 payload is shared by v2 and v3 files. A new field there would also be a v2 format change.
- The Scenario 1 starter is a Forest Maker stand, so player saves of it are v3. The built-in stands (`MA-1`, `MA-1-MIXED`) still save as v2.

### Design (and why it is not in `Phase1SaveValidator`)

I followed the existing v3 pattern for added state (the `stemFormDamage` block works the same way). **I made no edits under `src/Core/Phase1/**`.** The brief asked for the checks in `Phase1SaveValidator`. That validator only sees the frozen v2 payload, and the payload cannot carry the marks without a v2 format change. So the same fail-closed checks live in the v3 block's validator, which runs inside `SaveV3Codec.Decode`.

- **Block key:** `habitatTrees`, block version 1, registered in `FeatureBlockRegistry.CreateDefault`.
- **Canonical data:** `{"areas":[{"areaId":"MA-A","treeIds":["MA-A-0002","MA-A-0006"]},{"areaId":"MA-B","treeIds":["MA-B-0004"]}]}`.
  Areas are ordinal-sorted by ID. Tree IDs within an area are ordinal-sorted with no repeats. The output is the same whatever order the player marked the trees in.
- **No marks, no block:** the block is written only when at least one tree is marked. A save with no mark is byte-identical to one written before this change. HT-2 proves this against a root with no stand records, including after a mark followed by an unmark. All existing v3 hashes and goldens are unchanged.
- **Older v3 saves:** a save with no block loads with no Habitat Tree (HT-3).
- **Save v2:** untouched. The `SchemaVersion` constant is still 2. The v2 golden test passes unchanged. A v2 save of a marked built-in woodland is byte-identical to one with no marks, and a v2 load has no marks (HT-9; the existing Core test EF-R2 also covers this). No migration.
- **Strict decode (refused as `SaveNotCanonical` and similar):** an empty `areas` list, an area with no tree IDs, unsorted or duplicate IDs, a duplicate area, non-canonical spacing, an unknown key, or a block version other than 1 (HT-8).
- **Legality checks (refused as `SaveInconsistent`, whole load):** `HabitatTreesFeatureBlockCodec.RequireConsistent`. A mark must name:
  1. an area of this woodland;
  2. a tree of that area (an ID from the other rack counts as unknown);
  3. a tree that is living;
  4. a tree that is not also a Crop Tree;
  5. a tree that no saved Fell order names, pending or approved;
  6. a tree that no saved Prune order names, pending or approved.

  Rules 5 and 6 match what the live Mark Habitat and Add Fell commands already refuse.
- **Where the legality checks run:**
  - After every block has decoded, in `SaveV3Codec.Decode`. Species blocks add their own trees back after this block's key, and the saved approved plan is passed in too. This runs before any session is created, so a refused file never replaces the live woodland.
  - Again on the final candidate in `RestoreVerifiedV3IntoFreshSession`, as defence in depth.
  - Before a save is written (`SaveV3Codec.Encode`), so the game never writes a file it would refuse to load.
- **Restore:** `RestoreVerifiedV3IntoFreshSession` still starts fresh baselines and growth checkpoints. Only `HabitatTreeIdsByArea` is carried over from the decoded block.
- **Simulation:** no change to growth, competition, mortality, regeneration or candidate-rule maths. Habitat marks are still not hashed, not in source tokens and not read by the annual pipeline.

### Files changed (A)

- `Tools/MultiRackSitkaP1Lab/src/Core/Saves/HabitatTreesFeatureBlockCodec.cs`: new; the codec and `RequireConsistent`.
- `Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Format.cs`: the block key constant.
- `Tools/MultiRackSitkaP1Lab/src/Core/Saves/FeatureBlockRegistry.cs`: registers the codec.
- `Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Codec.cs`: writes the block only when marks exist; legality check after the block loop on decode.
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs`: v3 restore keeps the decoded marks and re-checks them; one field comment.
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/StandRecords.cs`, `MultiAreaContinuation.Commands.Habitat.cs`: comments only. They said marks were "never saved".
- `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/HabitatTreesSaveTests.cs`: new; HT-1 to HT-9.
- `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/Program.cs`: registers the new tests.

### Tests (A)

| Test | What it proves |
|---|---|
| HT-1 | Save, then a fresh `SaveV3Slots` store over the same directory (a restart), then `RestoreFromV3`. All three marks across both racks come back, and the loaded view shows them. A restored Habitat Tree still refuses Fell. Re-saving gives the same canonical block. |
| HT-2 | No mark: no block, and the bytes match a root with no stand records (also after mark then unmark). |
| HT-3 | A v3 save with no `habitatTrees` block loads with no Habitat Tree. |
| HT-4 | Crop Tree plus Habitat on the same tree: the whole load is refused and the live session is unchanged (same root object, session ID, plan-state revision, Crop and Habitat marks). Encode also refuses that state. |
| HT-5 | Unknown tree ID, a tree from the other rack, unknown area: refused, live session unchanged. |
| HT-6 | A dead (felled) tree: refused, live session unchanged. |
| HT-7 | A Habitat mark on a tree in a saved pending Fell, approved Fell, or pending Prune order: refused, live session unchanged. |
| HT-8 | Non-canonical or malformed blocks are refused. A legal rewritten block decodes, as a control. |
| HT-9 | Save v2 unchanged (see above). |

The tamper tests rewrite only the `habitatTrees` block of a valid save and re-sign the outer checksum. That way only the block's own rules can refuse the file, and `T.RefusesRule` also checks that the refusal message names the intended rule.

**Mutation proof.** I disabled each rule in `RequireConsistent` one at a time, ran the suite, then restored the file from a byte-identical copy (`cmp` confirmed):

| Rule removed | Result |
|---|---|
| unknown area | HT-5 FAIL (112/113) |
| unknown tree | HT-5 FAIL (112/113) |
| dead tree | HT-6 FAIL (112/113) |
| Crop and Habitat | HT-4 FAIL (112/113) |
| saved Fell order | HT-7 FAIL (112/113) |
| saved Prune order | HT-7 FAIL (112/113) |

For the unknown-area and unknown-tree mutations, the check was disabled with `if (false)` and warnings suppressed for that run only. The test then fails on the null that the missing check lets through, instead of on a typed refusal.

## B. Wolf-tree card wording

`Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`, Stage 1 step `mark`, first `note` paragraph only.

- Before: "…A wolf tree (the big bad wolf) is usually the first rival to remove. Look for a poor stem and a broad crown level with (●) or above (▲) its neighbours. Wolf trees are rare here. Most rivals are straight neighbours close to its size or a little smaller. Check shields and stem form, then choose the rival whose crown crowds your Crop Tree’s crown the most."
- After: "1. Read the field tags around your Rack 1 Crop Tree. Do not just take the top-ranked rival: look for a wolf tree (the big bad wolf), a coarse, aggressive rival with a poor stem and a broad crown level with (●) or above (▲) its neighbours. Wolf trees are rare here; most rivals are straight neighbours near its size. Check shields and stem form, then choose the rival whose crown crowds your Crop Tree’s crown the most."

Notes:
- No new ecological claim. "Coarse wolf" is already the game's field-tag wording (`C · coarse wolf`). The poor stem, broad crown and crowding guidance come from the existing card, and the existing `why` already says "The highest rank alone does not tell you what to cut."
- Step ids, step count, selectors and the second paragraph are unchanged. The copy says "Rack 1".
- The paragraph is 418 characters, under the 420-character dense-paragraph limit in `stage1-polish` P08. A first, longer draft failed P08, so I shortened it.
- Phrases the browser drivers look for are kept: "wolf tree", "poor stem", "broad crown", "crowds your Crop Tree’s crown the most".
- **Extra test file touched:** `tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs` pins this exact paragraph. Only its `first` constant changed, to the new copy. It is a Stage 1 tutorial unit test with an exact-text assertion for this copy, which is what the brief allows. But it is not one of the two example files named in the brief, so the reviewer should confirm it is acceptable. `stage1-polish.test.mjs` and `stages.test.mjs` needed no change.

## C. Host paths

- `Tools/MultiRackSitkaP1Lab/evidence/README.md` line 2: now "Durable evidence belongs in off-repo verification storage, not in the repository."
- `Tools/MultiRackSitkaP1Lab/.gitignore` line 13: now `# Local evidence scratch (durable evidence lives in off-repo verification storage)`.
- Nothing else changed in either file. The ignore rules are unchanged.

## D. Rack 1 rival check (read-only, nothing committed but this result)

- **Woodland:** the Scenario 1 starter recipe, built exactly as the tutorial and Core tests build it: `new ForestMakerRecipe(GeneratorId, GeneratorVersion, null, 40, 40, 2, 25, 1_800, Year0RackClearance.StarterSeed, PureSitka, 0, 0)`, then `ForestMakerGenerator.CreateSession(recipe)`. Year 0, 252 living trees (126 per rack).
- **Rack 1:** `MA-A`, the first ID of `view.Source.AreaIds` (`MA-A,MA-B`). That is the same rule the tutorial's `rackIdsOf` uses.
- **Crop Tree candidates:** `GetCropTreeCandidates()` filtered to `MA-A`, which is what the page's `api/multi/candidates` returns. **28 candidates.** This is identical to the marteloscope `IsCropCandidate` flags for `MA-A`.
- **Competitor rule:** the one behind the Tree tab's competition panel and `api/multi/competition`: `MultiAreaContinuation.Competition(fence, areaId, treeId)` → `PlayerCompetitionDiagnostics.Measure`. A competitor (rival) is every other living tree of the same rack within 8 m (the Hegyi cutoff). The panel ranks them by Hegyi contribution and shows the top five. The panel's strength label is the share of the total: Strong ≥ 10 %, Moderate ≥ 5 %, Low < 5 %.

Results:

| Measure | Min | Max | Candidates with fewer than 2 |
|---|---|---|---|
| All competitors (the rule's rival count) | 10 | 37 | **none** |
| Strong or Moderate (≥ 5 % share), extra | 2 | 10 | none |
| Strong only (≥ 10 % share), extra | 0 | 3 | 18 have 0 |

Every candidate's top-five list is full (5 entries).

Per candidate:

| Tree | All | Strong + Moderate | Strong |
|---|---|---|---|
| MA-A-0001 | 10 | 10 | 3 |
| MA-A-0005 | 20 | 6 | 1 |
| MA-A-0011 | 16 | 8 | 2 |
| MA-A-0015 | 33 | 4 | 0 |
| MA-A-0021 | 27 | 7 | 0 |
| MA-A-0024 | 36 | 4 | 0 |
| MA-A-0025 | 28 | 4 | 0 |
| MA-A-0031 | 37 | 3 | 0 |
| MA-A-0035 | 21 | 7 | 1 |
| MA-A-0042 | 28 | 4 | 0 |
| MA-A-0049 | 21 | 7 | 1 |
| MA-A-0055 | 34 | 4 | 0 |
| MA-A-0057 | 37 | 5 | 0 |
| MA-A-0059 | 20 | 6 | 2 |
| MA-A-0060 | 28 | 5 | 0 |
| MA-A-0062 | 34 | 5 | 0 |
| MA-A-0069 | 23 | 5 | 0 |
| MA-A-0072 | 35 | 2 | 0 |
| MA-A-0079 | 19 | 7 | 1 |
| MA-A-0085 | 28 | 6 | 0 |
| MA-A-0088 | 35 | 3 | 0 |
| MA-A-0090 | 22 | 5 | 1 |
| MA-A-0092 | 21 | 6 | 1 |
| MA-A-0099 | 34 | 4 | 0 |
| MA-A-0107 | 20 | 7 | 1 |
| MA-A-0110 | 19 | 8 | 0 |
| MA-A-0116 | 28 | 5 | 0 |
| MA-A-0121 | 17 | 6 | 1 |

**How to reproduce.** Make a throwaway console project outside the repo:
1. Reference `Tools/MultiRackSitkaP1Lab/src/Core/SitkaP1.Core.csproj`.
2. Set `AssemblyName` to `Phase1Save.Tests`. That name already has `InternalsVisibleTo` in Core, so the probe can call the internal API without any repo change.
3. Build the starter as above and call `ReadView()`.
4. For each `MA-A` candidate from `GetCropTreeCandidates()`, call `session.Competition(new MultiAreaFence(view.SessionId, view.Source, view.PlanStateRevision), "MA-A", treeId)`.
5. Count `Competition.Neighbours`, and the entries whose `Strength` is not `Low` or is `Strong`.

Not covered: the tutorial's own releasable-rival filter in `runner.js` `releaseExample`, which also drops shielded rivals, suppressed rivals and some rivals below the Crop Tree. That filter is JavaScript over field tags and is not the Core competitor rule, so I did not count it.

## Commands run on the final HEAD

All of these were run after the last code commit. See the final report for the HEAD SHA.

- `dotnet build MultiRackSitkaP1Lab.sln -c Release`: 0 warnings, 0 errors.
- `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`: 0 warnings, 0 errors.
- `node build/2d-gate/module-graph.mjs`: MODULE-GRAPH PASS (48 modules).
- `dotnet run --no-build -c Release --project tests/Core.Tests/SitkaP1.Core.Tests.csproj`: 529/529.
- `dotnet run -c Release --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj`: 113/113 (104 base + 9 new).
- `node tests/stage1-playtest-polish/stage1-polish.test.mjs`: 11 passed.
- `node tests/tutorial-s1-50yr/stages.test.mjs`: 24 assertion groups PASS.
- `node --test tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs`: 2 pass, 0 fail.
- The brief's privacy scan (`git grep` over `Tools/MultiRackSitkaP1Lab` for Windows user-profile paths, home and media mount paths, and the owner's name and username patterns): 0 hits.
- `git diff --check origin/integration/2d-sim...HEAD`: clean.
- `.p0ref/SitkaLab.Core.dll` SHA-256 unchanged (`9a99f781…34b3`); never rebuilt or committed.

Other node tutorial unit tests that import the Stage 1 lesson were also run after the copy change. All passed: `demo1-builder`, `playtest-fixes-20261217`, `playtest-camera-rack1-recovery`, `encyclopedia`, `playtest-ch1-ch2-fixes`, `tutorial-ch3`, `time-safety-shortcuts`, `tutorial-planting/chapter2`, `tutorial-stage1-ladder`, `wave3`, `wave4-cleanup`, `wave2-stand-inspection`, `wave4-stage1-fixes`, `unlock-parity`.

## Not verified

- **Not run in a browser or Unity.** The new card text, a page-level Save then Load of a marked woodland, and the map's Habitat halos after a load were not checked in the running page.
- **`tests/b11-playtest-fixes-20261218/stands.test.mjs` not run successfully.** It starts the UI server. Its first attempt here timed out waiting for the server URL on all 4 cases, before any assertion ran. Likely causes: the harness's default `dotnet` path does not exist on this machine, and the UI DLL had not been built yet. I did not retry: the server binds an OS-chosen port, the brief reserves three ports, and the test only reads the lesson's starter recipe, not the copy changed here. It is outside the brief's gate list.
- **Page text not checked for "session-only" wording.** If any player-facing page text says Habitat marks are lost on save, it would now be out of date for v3 woodlands. I found none in the lesson files or Core. UI C# and `store.js` only have code comments saying "session-only", and those files are outside my fence.
- **2D gate G4 not affected.** `src/Core/Phase1/**` has no edits; the full `build/2d-gate` selftest was not run.
