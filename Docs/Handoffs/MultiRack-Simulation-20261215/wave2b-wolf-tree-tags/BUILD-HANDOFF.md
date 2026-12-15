# Wave 2B Wolf Tree field tags

**Implemented on the feature branch. One legacy suite remains red.** Independent review, owner acceptance and integration are pending. The builder held exclusive code, test and handoff custody for this attempt only.

| Reference | Revision |
| --- | --- |
| Feature | `feat/multi-2d-wave2b-wolf-tree-tags-and-palette-tests-20261215` |
| Clean base and remote integration/2d-sim | `a9018ea7c48d56c1c8d33a0f5b441d29892de0ae` |
| Context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Protected remote main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Tested source and tests | `390c9a24e83a36a6c8a03a4381da32e3e0dadb3d` |
| Wave 1 independent review | `4f52a7521ef2cf59bdd5303bdc8ba4488cd6696e` |
| Wave 1 handoff | `0768512ecad84572b2e5d1f09b0e2c9224da51dc` |

The publication commit adds only this handoff and `routing-ledger.jsonl`. Its full SHA and remote readback are recorded outside the commit in `builder/publication.log`. All evidence references below are relative to the `MultiRack-Wave2B-20261215` verification root.

## Screen behaviour and choices

- In `Tools/MultiRackSitkaP1Lab/src/Ui/multi`, `panels/fell-draft.js` looks up both trees in the active snapshot by engine ID. `main.js` passes the same frozen display data in each top-five entry. `map/map-key.js` supplies both SVGs using the existing DOM helper and contract palette. A new module would have needed protected resource and route changes. No gate edits or dependencies were needed.
- The number and border follow `competition.topFive` order, then stem, relative crown and any shields. The strict colours are `#d94848`, `#e66c37`, `#f09336`, `#f2b84b`, `#eed268`. The packet takes precedence over the reversed last two badge colours in the local Style 1 study. Strength words and CI shares remain engine values.
- The 26 px field tag follows the Style 1 HTML, design notes, overhead and badge SVGs. A 2 px single vertical with caps represents `timberQualityClass=ClassA`. A swept curve represents ClassB. For ClassC, `defectNote` selects the wide branching wolf for `Coarse branching`, Y for `Forked stem` or loop for `Trunk cavity`. Other ClassC notes get a crossed defect stem. Absent or unknown classes get a horizontal dash labelled unrecorded. The glyphs illustrate the supplied class. No grade is inferred.
- Only finite competitor and focal `heightM` values set the display. More than 1 m above gives the upper triangle, within 1 m inclusive gives the circle, and more than 1 m below gives the down triangle. Missing readings omit that slot. No elevation, crown vigour or stand estimates enter this comparison.
- Shields use `isCropCandidate`, `isHabitatCandidate`, `area.cropTreeIds`, `area.habitatTreeIds` and `isHabitatTree`. The C outline is `#ffc23d`. H uses `#3f9b54` for candidates and `#6fbf73` for marked trees. The 1.8 px outlines have contrasting C/H letters. A retained mark replaces its matching candidate shield. The candidate switches still control the stand halos independently.
- `map/view25d/adapter.js` projects the existing badge instances into focusable buttons only in Overhead. Close labels shift vertically with a leader. The angled atlas and Stand Inspection resume outside Overhead. Buttons use the existing rank-toggle intent and the list retains native checkboxes. `multi.css` links hover and focus by rank and shows the shared draft selection. `store.js` shortens the visible retained Habitat reason while the full explanation remains available.
- The other four implementation files are the two legacy suites and the two new Wave 2B tests below. The tracked scope totals six UI files, four tests and two handoff files. No Unity, frozen baseline, tutorial, API, C#, project, geometry, surround, asset, save, ecology or package changes. No unrelated changes were present at entry.

## Verification

Run the following commands from `Tools/MultiRackSitkaP1Lab`. Set `E` to the external builder evidence directory. The environment used .NET SDK 8.0.133 from local global.json, Linux Node v26.15.0 and headless Chromium 156.0.8078.79. Commands are independent so the legacy failure does not suppress later checks.

```sh
export NODE_OPTIONS=--no-warnings
dotnet --version
node --version
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/stage1-playtest-polish/stage1-polish.test.mjs
node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs
node tests/wave1-controls-colours-workplan/controls.test.mjs
node tests/wave2a-panels/panels.test.mjs
node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs
node tests/wave2b-wolf-tree-tags/field-tags.test.mjs
CCF_ANGLE=gl node tests/wave2b-wolf-tree-tags/drive-wave2b.mjs "$E/browser-final" 1920x1080 1280x720
CCF_ANGLE=gl node tests/wave2a-panels/drive-wave2a.mjs "$E/panels-browser" 1280x720 1920x1080
stat -c '%a' .p0ref/SitkaLab.Core.dll
sha256sum .p0ref/SitkaLab.Core.dll
git ls-files '.p0ref/*'
git diff --name-only a9018ea7c48d56c1c8d33a0f5b441d29892de0ae HEAD
git diff --check a9018ea7c48d56c1c8d33a0f5b441d29892de0ae HEAD
git ls-remote origin refs/heads/integration/2d-sim refs/heads/main
```

| Check | Result | Output under `builder/` |
| --- | --- | --- |
| Release build | 0 warnings, 0 errors | build.log |
| Module graph | 46 reachable modules, acyclic, one module script | graph.log |
| Stage 1 polish | 11 passed, 0 failed | stage1-polish.log |
| Inspect Stand clarity | 23 passed, 1 failed, halted at R4-1 (a) | inspect-stand-clarity.log |
| Wave 1 controls | 4 passed, 0 failed | controls.log |
| Wave 2A panels | 6 passed, 0 failed | panels.log |
| Wave 2 Stand Inspection | 21 passed, 0 failed | wave2-stand-inspection.log |
| Wave 2B unit checks | 7 passed, 0 failed | field-tags.log |
| Wave 2B browser | 10 passed at each size, 0 failed | browser-final.log and browser-final/ |
| Additional Wave 2A browser regression | 12 passed at each size, 0 failed | panels-browser.log and panels-browser/ |
| Scope and remote | Source list, final path audit and readback | scope-source.log, scope-final.log, publication.log |

The ignored, untracked reference stayed read-only (0444) with SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No reference rebuild. Explicit skips were Core.Tests, Phase1Save.Tests, selftest.sh, the full 2d-gate.sh, pack-trees.py and Unity.

## Browser evidence

Both 1920×1080 (380 px inspector) and 1280×720 (320 px) used a fresh Scenario 1 Replica in free play and the T key. The 14.4 m Crop Tree MA-A-0123 had the following live rivals on both surfaces.

| Rank | Tree | Height in m | Stem | Crown |
| --- | --- | ---: | --- | --- |
| 1 | MA-A-0124 | 15.764 | Straight | Upper |
| 2 | MA-A-0122 | 15.144 | Coarse branching | Level |
| 3 | MA-A-0118 | 12.726 | Straight | Below |
| 4 | MA-A-0119 | 11.424 | Straight | Below |
| 5 | MA-A-0110 | 16.632 | Straight | Upper |

The driver checked SVG order, exact ramp, geometry, visibility, non-overlap, row fit and matched tree IDs. Rank 2 was a Habitat Candidate. Retaining ranks 1 and 2 as Crop and Habitat showed C and H and blocked their draft toggles. Rack 2 reference MA-B-0124 showed the Crop Candidate MA-B-0115 at rank 5. All five number keys toggled on and off. Map and row clicks reflected the same draft without changing reference or adding pending orders.

Under `builder/browser-final/`, each viewport prefix has `tags`, `retained`, `crop-candidate` and matching `-grey` PNGs, `hover-1`, `hover-3`, `focus-4`, `focus-5`, `map-selected`, `row-selected`, `rack`, `extend` and `review`. Native-size greyscale inspection distinguished the single and coarse stems, circle, both triangles and shield letters. The fork, cavity, unrecorded and missing-height cases are covered by unit tests. No player recognition study or other browser engine was tested.

The separate Wave 2A driver covered two and five racks, real preview totals, Accept to Draft, manual marks and the post-cut recovery chart. Both drivers reported zero horizontal page overflow and empty events arrays at both sizes. All final ephemeral servers stopped cleanly on SIGINT with empty stderr. Development runs caught crowded short rows, blocked-reason overflow and clipped share bars. An early driver waited for preview targets before a sample existed. It now checks the idle Extend source, with actual proposals covered separately.

## Remaining gate and routing

The legacy tests now check rank colour independently of strength while preserving strength text, share thresholds, line dashes, opacity and dials. The clarity suite also had an obsolete Habitat candidate rim colour, now synced to the current `#6fbf73`. Its initial sleeve failure is in `builder/baseline-clarity.log`. The palette checks now pass.

**R4-1 (a) still fails** at the unchanged 20,674-triangle single-crown fixture assertion. The base and tested `geometry.js` share blob `54dbc4f544aeafeeb32f13f01b5b880301b3daa0`. Reading `decodeTreesPayload().models['sitka-spruce:mature:0'].primitives` returned a trunk and two Crown primitives of 8,563 and 21,072 triangles, totalling 29,635 crown triangles (`builder/packed-base.log`). Remaining checks after this assertion did not run. Replacing the fixture or altering its geometry assertions exceeds the palette-only remit. The coordinator should route this discrepancy separately before treating the full suite as green.

Attempt `CCF-MULTI-2D-WAVE2B-20261215:builder:01` is recorded in the adjacent tracked ledger. Requested, selected and resolved were Codex gpt-6.3-astra high per the coordinator dispatch. The active runtime reported the same execution route. The independent running T3 receipt (`builder/t3-running.json`) identified the configured model and run, with no executed-model field yet. Final independent confirmation and reviewer reconciliation remain with the coordinator.
