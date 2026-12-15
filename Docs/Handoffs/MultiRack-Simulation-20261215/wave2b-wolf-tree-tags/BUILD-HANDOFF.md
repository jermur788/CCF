# Wave 2B Wolf Tree field tags

**The independent re-review approved Wave 2B after the bounded repair.** Both legacy suites pass. The original NEEDS CHANGES verdict and the checks that resolved it are recorded below.

| Reference | Revision |
| --- | --- |
| Feature | `feat/multi-2d-wave2b-wolf-tree-tags-and-palette-tests-20261215` |
| Approved base | `a9018ea7c48d56c1c8d33a0f5b441d29892de0ae` |
| Context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Protected remote main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Initial source and tests | `390c9a24e83a36a6c8a03a4381da32e3e0dadb3d` |
| First reviewed feature head | `cb3bece34722c39558d98f7ffcf1fcb7f95fc869` |
| First independent review report | `2d2bb564c101a73c7833f42dad3fcd4e0cb97485` |
| Tested repair | `5c89ae913700ba6d1caa22cc3ac5a14124eb53bf` |
| Wave 1 independent review | `4f52a7521ef2cf59bdd5303bdc8ba4488cd6696e` |
| Wave 1 handoff | `0768512ecad84572b2e5d1f09b0e2c9224da51dc` |

Each publication commit updates only this handoff and `routing-ledger.jsonl`. The external publication logs are `builder/publication.log` and `repair/publication.log`. All evidence references below are relative to the `MultiRack-Wave2B-20261215` verification root.

## Screen behaviour and choices

- In `Tools/MultiRackSitkaP1Lab/src/Ui/multi`, `panels/fell-draft.js` looks up both trees in the active snapshot by engine ID. `main.js` passes the same frozen display data in each top-five entry. `map/map-key.js` supplies both SVGs using the existing DOM helper and contract palette. A new module would have needed protected resource and route changes. No gate edits or dependencies were needed.
- The number and border follow `competition.topFive` order, then stem, relative crown and any shields. The strict colours are `#d94848`, `#e66c37`, `#f09336`, `#f2b84b`, `#eed268`. The packet takes precedence over the reversed last two badge colours in the local Style 1 study. Strength words and CI shares remain engine values.
- The 26 px field tag follows the Style 1 HTML, design notes, overhead and badge SVGs. A 2 px single vertical with caps represents `timberQualityClass=ClassA`. A swept curve represents ClassB. For ClassC, `defectNote` selects the wide branching wolf for `Coarse branching`, Y for `Forked stem` or loop for `Trunk cavity`. Other ClassC notes get a crossed defect stem. Absent or unknown classes get a horizontal dash labelled unrecorded. The glyphs illustrate the supplied class. No grade is inferred.
- Only finite competitor and focal `heightM` values set the display. More than 1 m above gives the upper triangle, within 1 m inclusive gives the circle, and more than 1 m below gives the down triangle. Missing readings omit that slot. No elevation, crown vigour or stand estimates enter this comparison.
- Shields use `isCropCandidate`, `isHabitatCandidate`, `area.cropTreeIds`, `area.habitatTreeIds` and `isHabitatTree`. The C outline is `#ffc23d`. H uses `#3f9b54` for candidates and `#6fbf73` for marked trees. The 1.8 px outlines have contrasting C/H letters. A retained mark replaces its matching candidate shield. The candidate switches still control the stand halos independently.
- `map/view25d/adapter.js` projects the existing badge instances into focusable buttons only in Overhead. Close labels shift vertically with a leader. The angled atlas and Stand Inspection resume outside Overhead. Buttons use the existing rank-toggle intent and the list retains native checkboxes. `multi.css` links hover and focus by rank and shows the shared draft selection. `store.js` shortens the visible retained Habitat reason while the full explanation remains available.
- The other four implementation files are the two legacy suites and the two new Wave 2B tests below. The tracked scope totals six UI files, four tests and two handoff files. No Unity, frozen baseline, tutorial, API, C#, project, geometry, surround, asset, save, ecology or package changes. No unrelated changes were present at entry.

## Initial candidate verification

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

## Initial candidate browser evidence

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

## First review and bounded repair

The legacy tests now check rank colour independently of strength while preserving strength text, share thresholds, line dashes, opacity and dials. The clarity suite also had an obsolete Habitat candidate rim colour, now synced to the current `#6fbf73`. Its initial sleeve failure is in `builder/baseline-clarity.log`. The palette checks now pass.

The original palette-only scope left the 20,674-triangle single-Crown assertion unchanged. The builder and first reviewer both halted at check 24 with 23 passes, one failure and 21 checks unexecuted. The base and initial candidate share `geometry.js` blob `54dbc4f544aeafeeb32f13f01b5b880301b3daa0` (`builder/packed-base.log`). The first review in `INDEPENDENT-REVIEW.md` at the report revision above cleared the field tags, palette changes and file scope. It returned **NEEDS CHANGES** for the mandatory suite and identified two outdated shortcut expectations behind the halt.

The owner-authorized repair changed only `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` in the lab plus this handoff and the adjacent ledger. The original failure reproduced in `repair/baseline-clarity.log`. No production, asset, geometry, other test or browser change was needed. The initial candidate's two-size browser evidence above and the independent reviewer's two-size checks are retained. No browser rerun was performed for this test-only change.

- R4-1 (a) checks both Pass 7 `sitka-spruce:mature:0` Crown primitives in order (8,563 and 21,072 triangles, 29,635 total) and both geometry identities on F and A. The original (663.2, 323.3) click now lies inside the sampled rim and still selects F. Using the same 43° camera, 1.65 spread and 17 × 17 grid, the Raycaster found 57 outside pixels with more than 3 px clearance and A over 1.8 m behind F. The largest clearance was at (671, 315), 6.374 px outside, with A 2.822 m behind F. Both clicks require F first and the full depth gap. All 289 grid rays hit both crowns, with zero wrong picks against the unchanged minimum of 100 and empty mismatch list (`repair/pass7-probe.log`).
- R4-1 (b) then exposed additional Pass 7 fixture drift (`repair/clarity-first.log`). Of 4,000 unchanged seeded pointers over 50 layouts, 2,807 hit a tree, 1,110 hit multiple trees and 1,193 missed. Zero seams, subpixel exclusions, lost hits or wrong trees. Only four hit the woody Crown first, below the 50-per-primitive coverage gate. The repair pins the original first-hit counts at 4 and 2,778 and adds an 11 × 11 half-pixel grid around each exposed wood hit, omitting the already tested centre. All three trees and both Crown parts stay present. The 480 additional rays alone must give at least 50 first hits per primitive. They gave 158 and 322 with exact picker parity and no exceptions. These targeted rays do not change the random sequence or contribute to the original multi-hit or seam allowances.
- R4-1 (c) ran unchanged with 145 outside-rim and 1,128 inside-rim foreground hits, 767 bare-stem hits and zero wrong picks.
- The two adapter checks send `{ key: 'T', shiftKey: true }` for Hover → Ranked → Hover and verify plain `t` and `T` pass through to Overhead without prevention, propagation stops or tag changes. Input, textarea, editable element, editable ancestor and focused input guards now cover all three events. Canvas toggling, ranked membership, Ctrl+T and page keys remain covered.

## Repair verification

All six Node suites passed with `NODE_OPTIONS=--no-warnings`, Node v26.15.0 and SDK 8.0.133. The commands above were repeated through the unit suites. See `repair/commands.log` and `repair/versions.log`. The original explicit skips still apply.

| Check | Result | Output under `repair/` |
| --- | --- | --- |
| Inspect Stand clarity | All original 45 passed, 0 failed | inspect-stand-clarity.log |
| Stage 1 polish | 11 passed, 0 failed | stage1-polish.log |
| Wave 1 controls | 4 passed, 0 failed | controls.log |
| Wave 2A panels | 6 passed, 0 failed | panels.log |
| Wave 2 Stand Inspection | 21 passed, 0 failed | wave2-stand-inspection.log |
| Wave 2B field tags | 7 passed, 0 failed | field-tags.log |
| Release build | 0 warnings, 0 errors | build.log |
| Module graph | 46 reachable modules, acyclic, one module script | graph.log |

The untracked reference DLL retained mode 0444 and the SHA-256 above, with unchanged inode, size and modification time across the build (`repair/dll-before.log`, `repair/dll-after.log`). No reference rebuild. The three-path audit and whitespace checks are in `repair/scope.log`.

## Routing

The external routing ledger reconciled the initial builder's requested, selected and resolved route as Codex `gpt-6.3-astra` high. The host confirmed execution of `gpt-6.3-astra`. Independently confirmed executed effort remains UNKNOWN. The first reviewer requested, selected and resolved `antigravity/gemini-4-neon` medium. The coordinator's independent T3 read confirmed host execution ID `gemini-4-neon-medium`. The tracked repair record links the first review's task thread and report to the reviewed candidate. Repair attempt `CCF-MULTI-2D-WAVE2B-20261215:repair:01` used the dispatched Codex `gpt-6.3-astra` high route. Independent confirmation of repair execution remains pending at handoff.


## Independent re-review and provenance reconciliation

The published independent review at `1533ae2989f82d9452997d2c17b790af68309651` approved the exact feature head `8287db4503a2fcfeacaeb2710891ddfaac2619a2` after the single repair. The initial review at `2d2bb564c101a73c7833f42dad3fcd4e0cb97485` retains its earlier NEEDS CHANGES verdict.

`INTEGRATION DECISION: APPROVED`

The reviewer independently reproduced the release build with zero warnings and errors, the 46-module acyclic graph with one module script, and 94/94 unit checks including both legacy suites. The production source and Wave 2B browser driver are byte-identical across the repair, so the first independent review’s 10/10 Chromium checks at each viewport still apply. The release build, graph, six unit suites and scope audit are repeated in the clean integration lane. Evidence for the integration publication is recorded under `integration/` in the durable Wave 2B verification root.

| Role and thread ID | Requested | Selected | Resolved | Executed |
| --- | --- | --- | --- | --- |
| Coordinator and integrator `a6713afe-2fb7-4503-89ea-faa604e4c529` | `codex/gpt-6.2-sol` (medium) | `codex/gpt-6.2-sol` (medium) | `codex/gpt-6.2-sol` (medium) | `codex/gpt-6.2-sol` (medium) |
| Builder `01a27992-b8e5-7fd2-982c-5fe1f4e7fff4` | `codex/gpt-6.3-astra` (high) | `codex/gpt-6.3-astra` (high) | `codex/gpt-6.3-astra` (high) | `codex/gpt-6.3-astra` (UNKNOWN) |
| First reviewer `31b14c88-563c-4e6a-9cf9-d62be45fca77` | `antigravity/gemini-4-neon` (medium) | `antigravity/gemini-4-neon` (medium) | `antigravity/gemini-4-neon` (medium) | `antigravity/gemini-4-neon` (medium) |
| Repair builder `01a279ae-6c5c-77c1-b3ef-15ef3448a3ba` | `codex/gpt-6.3-astra` (high) | `codex/gpt-6.3-astra` (high) | `codex/gpt-6.3-astra` (high) | `codex/gpt-6.3-astra` (UNKNOWN) |
| Re-reviewer `49824f96-9d4d-4666-bb2b-bdc90e61c02b` | `antigravity/gemini-4-neon` (medium) | `antigravity/gemini-4-neon` (medium) | `antigravity/gemini-4-neon` (medium) | `antigravity/gemini-4-neon` (medium) |

The T3 host confirmed both Astra executions as `gpt-6.3-astra`. It exposed the resolved high effort and no independent execution-time effort field. T3 confirmed both Gemini executions as `gemini-4-neon-medium`. The adjacent ledger maps provider runtime thread IDs to their distinct T3 task thread IDs.
