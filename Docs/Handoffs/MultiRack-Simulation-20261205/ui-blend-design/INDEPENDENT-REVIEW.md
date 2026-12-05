# Independent review of UI Redesign Slice 1

**Reviewer** CCF Agent, Codex GPT-6.2 Sol (`gpt-6.2-sol`), high reasoning effort, T3 Code. Independent, cross-family review with no implementation role.

**Date** 5 December 2026
**Base** `5660315cc0a77783fc8b4e22e9f13b7fa111ed36` (`origin/integration/2d-sim`)
**Candidate** `6c36d7b3a7e7489f9ede0e742246cf8fb37a0f6c` (`origin/feat/multi-2d-ui-visual-foundation-v1`)
**Review branch** `review/multi-2d-ui-visual-foundation-v1`

I reviewed the exact Git blobs and the base-to-candidate diff in the designated clean worktree, checked the live GitHub heads, and ran the packet's three gates. I also ran the existing static intro contract and exercised the Release build in isolated Edge profiles at 1920×1080 and 1280×720. For the geometry and intro-style comparisons, I substituted the base stylesheet and original two select options in the running page through DevTools. That comparison holds the woodland and browser constant. The browser probes used scratch fixtures.

## Findings

### BLOCKER

- **The workspace heading rule changes the approved opening introduction.** The new global `h4` font declaration overrides the Figtree inherited from the intro's `.scr` on page 3. The more specific `.pv .plan3 h4` rule sets size and weight and leaves the family to the cascade. At both viewports I reached page 3 with Next → Next and confirmed that *Initial state*, *Key idea* and *Target state* computed to Newsreader. Substituting the base stylesheet returned all three to Figtree. Begin received focus and opened the workspace. The packet requires preservation of the startup presentation. **Required repair.** Exclude the intro from the workspace `h4` family rule or preserve the intro's local family explicitly in the allowed stylesheet. Recheck the three computed families on page 3 and the workspace heading face. [Workspace rule](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L92) · [Intro cascade](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css#L20) · [Intro headings](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html#L1497)

### MAJOR

- **The default scheme makes the portion of the teaching spacing ring outside the woodland effectively disappear.** The ring is an unclipped, 1.5 px dashed stroke at 55% opacity. From the declared colours, its fully covered pixels measure approximately 1.02:1 to 1.11:1 against the three Mist & Ink surround stops, versus 4.22:1 over the old multi-rack exterior. The woodland portion still measures about 4.05:1. The guided lesson asks the player to use the ring to space Crop Trees, and selecting a tree within 10 m of the exterior lets the ring cross it. This disclosed limitation is release-blocking for the new default. **Required repair.** Give the ring a dark casing in Mist & Ink, preserving its gold cue, 10 m geometry and pointer behaviour. Verify a selected tree near a rack's exterior edge at normal zoom and one zoom step in. [Ring styling](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L1098) · [Unclipped layer](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html#L529) · [Renderer](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js#L1690) · [Tutorial instruction](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js#L106)

### MINOR

- **Intrinsic control sizes change with the new options and font metrics.** With the same Charcoal woodland in Edge, the status pill widened from 552.92 to 568.98 CSS px at 1920×1080 and from 477.67 to 492.92 CSS px at 1280×720, growing leftward. The select widened from 81.19 to 88.19 px at both sizes. Switching only to the base stylesheet with all four choices still present made the select 91.19 px, which isolates the effect of fonts from options. The lens bar grew from 444.28 to 446.95 px and Advance Year moved about 2 px left. The map and inspector bounding boxes matched at both tested sizes, with inspector widths of 320 and 290 px. The diff preserves explicit layout declarations, all 539 authored ID attributes in order, and tutorial target sources. I treat the measured control movement as a consequence of the requested typography and menu options. The suite's structural layout check cannot establish rendered geometry. [Body and control font rules](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L87) · [Auto-width select](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L1208) · [Options](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html#L627) · [Layout assertions](../../../../Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs#L370)

### NIT

- The CSS comment still calls dark-graphite the default. Its `:root` values remain the CSS baseline, while the shipped HTML and storage fallback select Mist & Ink. [CSS comment](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L18) · [App default](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js#L829)

## Scope checks

- **File fence.** `git diff --name-status 5660315c..6c36d7b3` returned exactly seven allowed paths. `git diff --numstat` classified every change as text. No generated output, Unity metadata, forbidden path or unrelated work appeared. The Markdown handoff is 49,460 bytes, decodes as UTF-8, and uses LF. I compared the Git blob and worktree copy directly with the original `HANDOFF-OVERALL-MANAGER.md` in the design archive. All three are byte-identical with SHA-256 `5f9b8cef916ebca6127315214e2dc3d83234562250c62b40bcb84de71646d364`. [Design handoff](DESIGN-HANDOFF.md)
- **Themes, persistence and fallback.** Direct extraction from both Git blobs matched all 886 bytes of the original `:root` block and all 252 bytes of the Spruce block. The shared new block matches the ten specified panel/text values in handoff §4.2, and the new schemes inherit existing semantic accent and status values. HTML and `store.js` agree on `mist-ink` and on option order. Valid values round-trip via `ccf-theme`. An unknown ID, missing key or unavailable storage falls back to Mist & Ink. A storage setter failure leaves the current document on the requested valid scheme. Edge applied and persisted all four choices and restored saved Charcoal after a full reload in the geometry probe. [Theme declarations](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L3) · [Theme boot and storage](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js#L825) · [Handoff values](DESIGN-HANDOFF.md#42-the-ten-panel-and-text-values)
- **Surround and contrast.** The pane and fullscreen panel use background tokens, and the grassland rectangle is transparent in Mist & Ink and Ink so the CSS gradients reach the SVG exterior. The old radial, dark multi-rack fill, slate floor and ruler/rack colours match the base declarations for Charcoal and Spruce. The default's rack and ruler text both use deep green against pale backing. The specified cream/dark-green pair measures 12.54:1, and the ink text against the darkest mist stop measures 8.14:1. Ink supplies its own dark gradient and light ruler text. Dark foreground overlays such as the scale and minimap chrome still have their pill backing. The 2.5D renderer has its own dark canvas background and lies outside this CSS surround check. [Map defaults and overrides](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L47) · [Map layer rules](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L887) · [Ruler and rack labels](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L1275) · [2.5D background](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L846)
- **Offline fonts.** Intro and workspace share one cached promise for three local requests. Each face is loaded from `response.arrayBuffer()` through `FontFace` and registered with `document.fonts.add`. Both bootstrap calls are nonblocking, failures settle to the existing fallback stacks, and the unchanged server routes and CSP continue to serve the bundled WOFF2 assets. There are no new CSS font URLs or remote dependencies. Edge reported both Newsreader faces and Figtree loaded. The availability and family split work in the workspace. The intro cascade finding above applies independently of loader correctness. [Font loader](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.js#L38) · [Page boot](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L2383)
- **Tests and the `--faint` exemption.** The suite adds real module tests for theme boot, persistence, invalid values and unavailable storage, exact CSS and menu assertions, and fetch/registration/cache/failure tests using fake browser objects. The contrast suite still asserts all base pairings and uses 4.5:1 for 58 of the 60 total pairs. It prints `--faint` on `--panel-3` at 3.86:1 for Mist & Ink and Ink, and still asserts that pair for Charcoal and Spruce. I separately checked the visible faint text consumers. Plan metric notes and unavailable readings sit on `--panel`, timeline labels sit on `--panel-2`, and disabled controls fall back to `--panel` or a darker rank-button surface. I found no active text using the exempt pair. The exemption is honest and bounded to the current uses, with 4.64:1 the minimum asserted ratio. Storage tests throw on access to `localStorage`, which exercises the shared try/catch and leaves quota failure on `setItem` untested. The contrast and layout assertions provide CSS/token coverage. They miss the rendered startup cascade and the tutorial ring's pastel-surround contrast. [Storage tests](../../../../Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs#L85) · [Contrast calculation](../../../../Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs#L319) · [Faint text consumers](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L1411)

## Disclosed residual risks

| Item | Disposition |
| --- | --- |
| Flat woodland floor in Mist & Ink and Ink | Non-blocking visual trade-off. The dark floor provides separation from mist, and the two old schemes retain the slate pattern. [Floor tokens](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L60) |
| No soft woodland shadow | Non-blocking visual deferment. The fill and outlines carry the boundary independently of the shadow. [Floor and outline tokens](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L62) |
| No spacing-ring casing | Release-blocking in Mist & Ink. See the major finding and repair above. |
| Active rack's zoom-scaled drop shadow | Non-blocking on current evidence. The blur is in SVG user units and the core stroke stays non-scaling, so the apparent casing thickness can vary with zoom. The extremes were assessed by source, with no full zoom sweep. [Casing](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L66) · [Boundary styling](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L889) |
| First-paint flash for saved dark schemes | Non-blocking timing risk. Static markup starts on Mist & Ink. The existing module boot then applies `ccf-theme`, and the introduction covers the workspace after it opens. The browser confirmed the final saved theme after reload. The duration or visibility of an earlier paint was not measured. [HTML first paint](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html#L2) · [Module application](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js#L848) |

## Gate matrix

| Gate | Command | Exact observed result |
| --- | --- | --- |
| Candidate file fence | `git diff --name-status 5660315c..6c36d7b3` and `git diff --numstat 5660315c..6c36d7b3` | Exit 0. Seven allowed paths, one addition and six modifications. |
| Whitespace | `git diff --check 5660315c..6c36d7b3` | Exit 0, no output. |
| Release build | `/home/jer/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath=/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-VisualFoundation-20261205/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | Exit 0. `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` / `Time Elapsed 00:00:12.45`. |
| Module graph | `/home/jer/.local/bin/node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | Exit 0. Exact line below. |
| Theme suite | `'/mnt/c/Program Files/nodejs/node.exe' tests/theme/theme.test.mjs` from the Windows scratch mirror below | Exit 0. `minimum asserted ratio: 4.64   (* = exempt, not asserted)` / `PASS 24 checks`. |
| Supplemental intro contract | `/home/jer/.local/bin/node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs` | Exit 0. `INTRO-CONTRACT-SUMMARY checks=127 failed=0`. |
| Supplemental candidate-only Edge checks | From the Windows Node executable, streamed the coordinator's `drive-ui.mjs` with screenshot writes disabled and request diagnostics added, using `--input-type=module - --url <local multi URL> --width <width> --height <height> --tag review`. The isolated Release process was launched with a copied `p1d-30m-sitka-adult-v1.sitkap1fx.json` fixture and `--multi-experiment=ma-1`. | Exit 0 at each size. `SUMMARY review 1920x1080: 16 passed, 0 failed` and `SUMMARY review 1280x720: 16 passed, 0 failed`. The additional DevTools stylesheet comparison above reported `net::ERR_CACHE_MISS` after stylesheet substitution. The clean candidate-only rerun had zero logged console or network errors at both sizes. |

The build used `UseArtifactsOutput=true` and set `ArtifactsPath` and `DOTNET_CLI_HOME` under a temporary `/tmp/ccf-ui-review-build.*` directory to keep generated files out of the review worktree. The Windows suite path was absent at preflight. I created it fresh and used the packet's copy and execution steps.

```bash
ccf_review_theme=/mnt/c/Users/hp/AppData/Local/Temp/opencode/ccf-ui-review
mkdir "$ccf_review_theme"
mkdir -p "$ccf_review_theme/src/Ui" "$ccf_review_theme/tests"
cp -r Tools/MultiRackSitkaP1Lab/src/Ui/multi "$ccf_review_theme/src/Ui/"
cp -r Tools/MultiRackSitkaP1Lab/tests/theme "$ccf_review_theme/tests/"
cd "$ccf_review_theme"
'/mnt/c/Program Files/nodejs/node.exe' tests/theme/theme.test.mjs
```

```text
MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/adapter.js, store.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/persistence.js, tutorial/runner.js, main.js]
```

The ring visibility assessment uses source geometry and calculated alpha-composited contrast. A rendered edge-tree/zoom sweep, first-paint timing, 2.5D and broader simulation or Unity qualification remain unverified. Dashboard publication was outside the review branch handoff.

INTEGRATION DECISION: NEEDS CHANGES
