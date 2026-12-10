# Independent review — Demo 1 Woodland Builder and Unified Woodland View

**Feature reviewed** · `3317682f98b87ad9e850347301e564c99af42ab4`

**Comparison base** · `17025bd3cf5bebcba1926284553d74c98d58a9aa`

**Review branch** · `review/multi-2d-demo1-builder-unified-woodland-v1`

**Provenance** · Codex GPT-6.2 Sol, high reasoning effort, in a fresh T3 Code review thread. I had no implementation role. I fetched the feature branch, checked out its exact tip in the delegated worktree, then built and tested the committed code in WSL Ubuntu. I used Windows Edge headless with CDP for browser probes. The builder handoff served as a list of claims to verify.

INTEGRATION DECISION: NEEDS CHANGES

## Findings

Paths below are relative to the repository root.

1. **Major · Replay reopens Stage 5 and keeps the advanced woodland.** After I used the real **Finish Scenario 1** button from seeded final-step progress, the Starting Menu offered **Replay Scenario 1**. Clicking it kept the session ID and ecological Year 2, and the active lesson was still `s1-05-fifty-year-woodland`. The replay branch deletes the records before resolving the target, so the still-active Stage 5 qualifies as unfinished. Independently, the starter helper returns on a matching recipe even when called from Replay. The recipe check ignores the current year. Resolve Replay explicitly to Stage 1 and use the fresh-starter path with the existing unsaved-work guard. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:1139`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js:55`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:995`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js:257`.

2. **Major · Demo 1 still exposes a live monetary quote.** I created Preset 1 with Money off and opened the Work Plan. **Quote** and **Quote and impact** remained visible. **Prune All Eligible Crop Trees** displayed “contractor €0.00 (€3.00 per tree at €45.00/h)” from the live batch-prune quote. The main economy quote panel was hidden, but batch pruning rendered currency and rate fields under its Stage 4 model gate without a Demo 1 scope check. Scope the quote and monetary fields while preserving the forestry actions and their later-scenario presentation. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1036`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1046`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:240`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:267`.

3. **Major · Create stays enabled against a stale preview.** In Edge, I changed Preset 1 to 120 × 120 m. The inputs immediately showed the new values while the summary still read “60 × 80 m · 0.48 ha · 3 racks · 1,008 trees · Age 25” and Create remained enabled. It disabled only when the server returned 3,024 trees. The debounce keeps the previous preview and increments the sequence only when the next request starts, allowing an older in-flight response to win during that window. Submit checks the old preview and posts the new form. Core still enforces the cap. Invalidate the preview and disable Create on the input change, and enable creation only when the matching request succeeds. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js:860`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js:874`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js:888`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js:949`.

4. **Major · Four new CSS values bypass the existing theme tokens.** The adapter converts 2.5D palette integers to hex CSS values and sets them inline on the root. The builder and Map Key read those overrides ahead of their existing-token fallbacks. Edge computed the same hedge stroke, `rgb(93, 118, 72)`, and path fill, `rgb(143, 142, 136)`, in all four themes. The values come from established renderer colours and the checked CSS and markup source contain no literal colours. The packet also requires new styling to use **existing tokens from multi.css**, so the CSSOM bridge violates that rule. The supplied colour test explicitly allowlists the four new variables. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:243`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:2333`, `Tools/MultiRackSitkaP1Lab/tests/demo1-builder/demo1-builder.test.mjs:485`.

5. **Minor · A supported narrow layout loses its plan hedge as well as the gateway.** The API returned no anchors for 30 m width and eight racks because the default 4 m gateway does not fit. The browser plan gates the entire hedge on those anchors even though its note only explains the missing gateway. The stand renderer takes its legacy entrance fallback for the same recipe. Core already accepts a gateway width parameter. The four named qualification footprints have valid authoritative anchors. `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs:111`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js:1189`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:741`.

6. **Minor · The builder can display the engine's “laneCount” field name.** The number box accepts typing an out-of-range value, the preview returns the Core refusal, and the builder displays that message verbatim. An entered rack count of 9 follows the source path to “laneCount 9 is outside [2, 8]”. The normal preset, plan and summary copy uses “racks”. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js:874`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js:895`, `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs:68`.

## Observed checks

Toolchain · .NET SDK 8.0.134, native Linux Node 22.22.1, Windows Node 26.13.1 for the CDP client, Microsoft Edge 158.0.0.0. The Edge device metrics were 1280 × 720 and 1920 × 1080 in CSS pixels. I supplied the loopback Origin header. Responsive layout and quote visibility used the committed flag. The lock and completion probes overrode only the boolean in the HTTP response for `store.js` and left the checkout and app binary intact.

| Check | Result | Observed |
| --- | --- | --- |
| Release build | PASS | 0 warnings, 0 errors |
| Module graph | PASS | 41 modules, acyclic, all reachable, 1 module script tag |
| `pack-trees.py --workshop … --check` | NOT TESTED | Attempted with the recorded workshop path. The path was absent and neither recorded input location held the pinned manifest |
| Packed asset byte comparison | PASS | Empty base-to-feature diff for `geometry.js` and `assets/`. Per-file SHA-256 comparison summarized below |
| `demo1-builder.test.mjs` | PASS | 22/22 |
| `demo1-api-contract.mjs` | PASS | 45/45, fresh Release server on OS-assigned port 39697. Preset totals 1,008 / 1,344 / 336. Near cap 2,520 and over cap 3,024. The four required footprints passed all 8 gateway/overlap assertions |
| Shortcuts, disposition undo and runtime guard | PASS | 40/40 |
| Candidate cycling | PASS | 73/73 |
| Scenario 1 stages | PASS | 20 assertion groups |
| Intro contract | PASS | 142/142 |
| Encyclopedia | PASS | 29/29 |
| Theme | PASS | 26/26 |
| Turntable | PASS | 47/47 |
| Realistic trees | PASS | 25/25 |
| Sitka Pass 5 | PASS | 38/38 |
| 2.5D slice runner with `SKIP_DRIVE=1` | PASS | 27/27 suites. Surround layout 150, surround isolation 41, hedge entrance 26, hedgerow foundation 205 assertions |
| Woodland picker, feature and base | FAIL | 12/13 on each. Identical A5 mismatch. Actual “Refused: test refusal text” versus expected “Refused (TestRefusal): test refusal text”. The base ran from a clean Git archive |
| Roadmap v1.53 | PASS | 118 → 124 lines, all 4 section headings preserved. Version, three preset records, Option 1, testing flag, four combined rows and one Change Log row verified |
| Feature whitespace and write fence | PASS | Clean `git diff --check`, 30 changed paths and 0 outside the allowlist |
| Frozen P0 reference | PASS | The pinned DLL was copied into the worktree and had the same required SHA-256 before build and after testing |
| Edge layout, normal builder | PASS | 8/8 viewport/theme combinations. At 1280 × 720 the dialog client/scroll dimensions were 1238 × 686. At 1920 × 1080 they were 1238 × 818. Both page sizes equalled their viewports and Create fit. The dialog background matched the active `--panel` |
| Edge layout, unsaved choice | PASS | 1/1 at 1280 × 720. Dialog client and scroll height both 686 px, Create inside the dialog |
| Edge unsaved work | PASS | 3/3 choices. Keep Working preserved the session and unsaved state, Replace Without Saving changed the session, Save Then Create made a listed `before-builder-*` slot and created the requested woodland. Initial focus was Keep Working |
| Edge default unlock flag and adaptive menu | PASS | The committed true flag opened the default builder in fresh browser storage. The false override locked a fresh profile and opened the explanation. Seeded in-progress storage showed Continue, Stage 3 of 5 |
| Edge acquisition and persistence | PASS | From seeded prior steps, clicking the actual **Finish Scenario 1** control wrote the unlock. The false-flag profile retained it after reload and Replay |
| Edge Replay | FAIL | Active lesson and advanced session stayed on Stage 5 and Year 2 |
| Edge Woodland lens UI | PASS | Woodland and Regeneration only. Retained Habitat Tree entry present. Undergrowth overlay survived switches in both directions |
| Edge Demo 1 quote scope | FAIL | Visible Work Plan quote labels and engine-quoted contractor costs with Money off |
| Edge cap guard | FAIL | Create stayed enabled between the over-cap input and the fresh preview. It disabled at 3,024 once the preview settled |
| Existing theme tokens only | FAIL | Four root CSSOM values supplied by the renderer bypass the live theme token definitions |
| Review-owned servers and browsers | PASS | Scratch lab servers stopped and all dedicated Edge profiles closed. Ports 33767, 43649 and 46593 were left alone |

## Fence audit

- The feature range contains 30 changed paths, including the builder handoff commit. The code commit range contains 29. All paths are under the allowed UI, tests, roadmap or handoff locations. The range leaves Core, wwwroot, Unity assets and settings, project authority files and the frozen reference untouched.
- `geometry.js` SHA-256 on both commits is `3d792edbaa0cb262fd7ccdb5d194416323fde00c9c08897e29e5e0b3029b4f24`. The two path-ordered lists of individual SHA-256 values for the 21 `assets/` blobs also match, with a SHA-256 of `ab07552dc6bb4e86cc1cb9ae704ff7c88b3ff897c63978a07c3d7ff791e03fcc` for the list. Git reported no path differences in either location. These checks substitute for regenerating from the unavailable workshop.
- The copied `.p0ref/SitkaLab.Core.dll` SHA-256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after. The review adds this file only. The preflight fetch confirmed `origin/integration/2d-sim` at `17025bd3cf5bebcba1926284553d74c98d58a9aa` and `origin/main` at `bdeb6a324acaf4129c10fb0846faac8b64974360`.

## Source review and limits

- The server supplies the tree counts, area and rack polygons. JavaScript normalizes user inputs, balances the percentage controls and transforms metres into SVG drawing coordinates. The anchored 2.5D path takes its footprint and gateway position from engine data, adds a presentation margin to the hedge and makes the gravel path the engine gateway width. The guided starter keeps the legacy entrance because the starter recipe uses its existing shared corridor. A close-up 2.5D entrance inspection at each size and partial-rack rendering were **NOT TESTED**.
- The retired Trees lens is gone. The Scenario 1 step now points at the Tree tab. The remaining `trees-lens` ID keeps a link to the renamed **Reading a Tree** topic. The config tests cover all four later-scenario lenses and Shift+2 routes to Regeneration in Demo 1. The source and regression suites cover rival keys and candidate cycling. Native WebGL tree picking, Crop/Habitat marking via the rendered map, and the full four-lens Scenario 2+ browser flow were **NOT TESTED**. The unchanged 41-module graph matches the embedded-resource fence.
- Browser storage was seeded to reach the final read step. The actual finish action and unlock latch were exercised. An unseeded five-stage playthrough was **NOT TESTED**. The narrow-layout risk and replay failure above are based on the engine response and the observed menu transition, respectively.
- Explicitly skipped · legacy REV-B3/REV-B4 CDP drivers, `selftest.sh`, full `2d-gate.sh`, Core.Tests, Phase1Save.Tests and Unity. Dashboard synchronization was **NOT TESTED**. The branch report is the packet's authorized coordination record.
