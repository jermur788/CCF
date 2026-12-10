# Inspect Stand clarity and Floor Light independent review

- Reviewer — OpenAI Codex, `gpt-6.2-sol`, high reasoning effort, through T3 Code. I did not implement the feature.
- Reviewed feature — `836685849d86d8e314125f0a12ff81c1248a8ca5`, fetched from `feat/multi-2d-inspect-stand-clarity-light-v1` and tested detached.
- Base — `17025bd3cf5bebcba1926284553d74c98d58a9aa`, the feature commit's only parent and the base of this review branch.
- Source references below use the reviewed commit's line numbers. `view25d/` refers to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/`. Other JavaScript paths are relative to `src/Ui/multi/` unless prefixed with `tests/`.

## Findings

1. **Blocking — Floor Light needs a separate overlay enabled before entry.** `view25d/adapter.js:1329`, `view25d/turntable.js:2856`, `main.js:502`, `main.js:190`, `store.js:27`. Open Inspect Stand from Woodland with the default overlay. Two of the three Floor Light controls are disabled and the page's overlay controls are inert inside the inspection. The live frame only includes painted light cells when the page overlay is already Light. The last new adapter test explicitly expects this disabled state. The supplied grid works when present and refusing to fabricate values is correct. The acceptance requirement still calls for three usable modes in Inspect Stand. This requires an authorised way to expose the existing cells independently of the page's display choice, or an explicit acceptance change.
2. **Blocking — Default candidate visibility loses both potential roles.** `view25d/adapter.js:1378`, `view25d/turntable.js:469`, `main.js:851`, `store.js:456`. Inspect with the default candidate filters off. The payload adapters supply empty candidate lists, even when cached engine candidates exist. Potential Crop and Habitat trees then get the ordinary or large styling. The direct role test supplies both sets explicitly and the mounted fixture supplies one Crop candidate. Quiet display treatment when data is present works, but the specified distinction is absent on normal entry. Supplying the existing engine list and exposing an overlay choice are separate page concerns.
3. **Blocking — A ranked selected Crop Tree loses its gold crown marker.** `view25d/turntable.js:469`, `view25d/turntable.js:2456`, `view25d/turntable.js:2741`, `src/Core/PlayerCompetitionDiagnostics.cs:41`. Select two nearby Crop Trees and inspect one while the other is in its top five. The engine considers every other living tree within reach, including retained Crop Trees. The layer hard-codes those entries as rivals and stores no separate selected-Crop marker flag. A synthetic exact-code run returned `ranked selected Crop role=rival markers=["focus"]`. The ranked Crop Tree keeps a gold floor ring through `baseRingRoleOf`, but loses its gold crown diamond. The floor ring can be covered in the dense view and inspection marks fade in with progress. Preserve the selected identity alongside the rival rank.
4. **Blocking — Clicking a rival crown can tick a different rival in the Fell draft.** `view25d/adapter.js:1451`, `view25d/turntable.js:677`, `view25d/turntable.js:2724`, `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs:550`. Picking searches a fixed-width band around each projected stem through its full height, then chooses the smallest normalised distance. It has no crown boundary, vertical silhouette constraint or scene depth. At 20 px/m a synthetic broadleaf rank-1 crown point at `(675,330)` returned `r2` even though rank 2's plotted top was `(700,335)`. The adapter uses that result to emit the rank-2 draft intent. The current click test clicks the hit algorithm's own reported stem midpoint. Use a target consistent with the drawn rival and cover competing silhouettes in the regression test.
5. **Blocking — Crown outlines collapse in the supported overhead camera.** `view25d/turntable.js:2594`, `view25d/turntable.js:2727`. In an overhead view the projected crown top and base have the same screen position. A Sitka fixture emitted `M785.2 360 L829.2 360 Q785.2 375.4 741.2 360 Z`, a shallow wedge with 88 px width instead of a crown outline from above. The broadleaf ellipse similarly falls to a fixed 4 px vertical radius. The path uses a vertical side profile for all viewing angles and ignores asymmetric Pass 5 forms. The synthetic SVG style checks verify widths and dashes but cannot establish a silhouette. This leaves an explicit non-colour cue misleading at a camera angle the unchanged inspection suite supports.
6. **Blocking — Host account identifier in the committed handoff material.** `BUILD-HANDOFF.md:4`, `BUILD-HANDOFF.md:66`, `BUILD-HANDOFF.md:139`, `routing-ledger.jsonl:2`. Added handoff commands, workshop paths and the coordinator ledger contain the owner's account-name segment in absolute paths. A count of added lines containing the account segment between slashes returned seven across the two documents. The task prohibits the owner's personal name throughout the candidate, including docs. Use account-independent references and route any ledger redaction through its owner. No personal-name match was found in the added UI copy or feature commit message. Added player-facing extraction-corridor copy uses “racks.”
7. **Should-fix — Radial expansion can move stems across or onto unmoved neighbours at the slice edge.** `view25d/turntable.js:505`, `view25d/turntable.js:515`, `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs:188`. With a 9.5 m radius and 3 m display spacing, collinear stems at 9.50, 10.00 and 11.00 m draw at 11, 10 and 11 m respectively. The in-slice mapping is monotone, but the jump to true distance outside the radius permits reversal and exact overlap across the boundary. The unchanged rack geometry and true-position marks are useful. The exact-code point probe refutes the claim that the taper avoids overlap with unmoved trees. The test stops its monotonicity check at the boundary and asserts the discontinuity.
8. **Should-fix — The tag layout de-overlaps its own boxes but can hide labels or place them behind other UI.** `view25d/adapter.js:1419`, `view25d/turntable.js:638`, `view25d/turntable.js:2753`, `view25d/turntable.js:2786`. The layout ignores horizontal HUD insets, drops any tags beyond its finite search and draws the hover readout above tags without reserving that rectangle. After camera zoom or pan pushes many anchors well below the visible view, displaced tags bunch at the clamp. A deterministic stress case with 35 screen anchors near the bottom-left and below a 720 px viewport showed only 5 tags, with zero overlapping pairs. At 1920×1080 with the same anchors all 35 were placed. The checked-in centred layout fixtures place all 30 at both dimensions, so they establish that fixture's geometry. They do not measure text boxes, HUD wrapping or actual map bounds in the browser.
9. **Should-fix — The new integration assertions leave gaps and include checks derived from their own output.** `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs:200`, `:371`, `:550`, `:566`, `:583`. The edge “close” bound derives its expected bound from the same computed outer radius, and the opened-light count is compared with the same helper the layer uses. The key test matches source text for digits, then manually supplies the resulting frame. It never dispatches into the page path. No new test sends `T` targeted at an input, textarea or editable node. The effective mutations below show the tests exercise the spread value and outside-inspection key behaviour. A real hit fixture, independent cell expectations and a mounted editable-target event would close specific gaps.
10. **Should-fix — The fence explains the missing module, but the patch still has unnecessary renderer surface.** `view25d/adapter.js:1822`, `view25d/adapter.js:2437`, `view25d/turntable.js:1682`. The candidate adds 197 adapter lines and 1,129 turntable lines. The adapter exposes an option setter with no production caller and exports detailed inspection diagnostics alongside camera projection, DOM wiring, click routing and state. No surround or lens-bar implementation changed. Keeping code in existing modules is acceptable given the route and embedded-resource registration constraints. Reduce the exposed API and keep the drawing and state paths small enough to maintain without external module changes.

## Acceptance

| Requirement | Status | Independent evidence |
| --- | --- | --- |
| 1. Natural rival crowns, tinted lower trunks, non-colour strength rims, ground links and wire-gated overtopping | Partially | Existing materials retained, trails and sleeves are display-only, and the tested rim styles and callout toggling work. The crown outline misrepresents the silhouette overhead. Finding 5. |
| 2. Selected Crop Trees stay gold; quiet potential and large neighbours; Bark Discs | Partially | Unranked selected Crop Trees get gold markers and the fixture demonstrates real bark-disc geometry. Ranked selected trees lose the crown marker and the default candidate lists are empty. Findings 2 and 3. |
| 3. 1.65× spread, true-position cues and safe click/digit Preview Fell | Partially | Exact core factor, original-position marks, fixed racks and stump/freed-space state verified. Edge taper can overlap an unmoved neighbour, and a crown click can tick the wrong rank. Draft safety is verified by source trace. Findings 4 and 7. |
| 4. Hover and All (T), pills/DBH chips, persistent preview tags and collision handling at both resolutions | Partially | Defaults, key scope, chips and fixture positions pass. Greedy placement can omit tags, and actual HUD and text layout at 1920×1080 and 1280×720 were not tested. Findings 8 and 9. |
| 5. Three Floor Light modes with the existing engine grid | Partially | Grid RGBA and shafts from supplied light values pass. Two modes are disabled on normal entry without the page Light overlay. Finding 1. |
| 6. Normal view, Pass 5, picking, camera and locked shortcuts | Partially | Packed asset bytes and offline normal-view, camera, picking and shortcut regressions pass. Native browser behaviour was not tested. Inspect Stand precision picking and overhead drawing have gaps. Findings 4 and 5. |
| Engine/state boundary and presentation-only arithmetic | Met | No new forestry, sunlight or transmission computation. The 5/10 share buckets match existing engine buckets. JS uses display transforms, size thresholds, existing light-index sorting/ranges and visual opacity. `rank-toggle` goes through `main.js:2568` and `panels/fell-draft.js:236` to an in-memory draft update and redraw. No queue, execute, persist or time-advance call is added. |
| Scope, file fence, names and copy | Partially | The six paths fit the explicit allowlist, including the handoff folder. The coordinator ledger is a new tracked file relative to base, so the build handoff's “unchanged” claim cannot be verified through that diff. Inspection copy says “racks.” The committed document paths breach the name constraint. Finding 6. |

The 1.1× large-neighbour cutoff is acceptable as a display threshold over recorded DBH. Retaining faint tree ghosts over preview stumps and the existing 25% ordinary-neighbour ghosts is acceptable as continuity with the existing inspection checks, provided the bark discs and the freed space remain readable. The unchanged `1`–`5` Fell-draft path is appropriate. The renderer's click path safely routes through the same page handler but needs accurate targeting. The spread taper is reasonable in principle once it meets the fixed edge without the discontinuity in finding 7.

Close and destroy both reach the overlay disposer, which removes the SVG, controls and delegated click listener. Detach restores badge matrices and releases tracked layer resources. The unchanged 84-assertion lifecycle suite and new mounted adapter checks exercise restoration. No leak was identified by those checks or source review. Native GPU resource retention and per-frame SVG cost were not measured.

## Verification at the feature SHA

Commands ran in WSL. The home-directory and account variables in the commands stand for the explicitly selected Linux paths. Commands in the table ran from `Tools/MultiRackSitkaP1Lab`. Node was Linux `v22.22.1` with `NODE_OPTIONS=--no-warnings`.

```bash
git fetch origin feat/multi-2d-inspect-stand-clarity-light-v1
git checkout --detach 836685849d86d8e314125f0a12ff81c1248a8ca5
git rev-parse HEAD
git diff 17025bd3 836685849d
export NODE_OPTIONS=--no-warnings
node_bin="$HOME/.local/node/bin/node"
dotnet_bin="$HOME/.dotnet/dotnet"
```

| Command | Observed result lines |
| --- | --- |
| `"$dotnet_bin" build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.` · `0 Warning(s)` · `0 Error(s)` |
| `MSBuildSDKsPath="$HOME/.dotnet/sdk/8.0.133/Sdks" "$dotnet_bin" "$HOME/.dotnet/sdk/8.0.133/MSBuild.dll" src/Ui/SitkaP1.Ui.csproj -restore -t:Rebuild -p:Configuration=Release -nologo -clp:Summary` | `Build succeeded.` · `0 Warning(s)` · `0 Error(s)` |
| `"$node_bin" build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag` (full line below) |
| `"$node_bin" tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 48 checks PASS` |
| `"$node_bin" tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | `inspect-stand-clarity: 22 checks PASS` |
| `"$node_bin" tests/view25d-slice/test-sitka-pass5.mjs` | `SITKA-PASS5 PASS: 38 assertions` |
| `"$node_bin" tests/view25d-slice/test-realistic-trees.mjs` | `REALISTIC-TREES PASS: 25 assertions` |
| `"$node_bin" tests/view25d-slice/test-instand-inspection.mjs` | `INSTAND-INSPECTION PASS: 84 assertions` |
| `"$node_bin" tests/view25d-slice/test-light-overlay.mjs` | `LIGHT-OVERLAY PASS: 18 assertions` |
| `"$node_bin" tests/view25d-slice/test-competitor-badges.mjs` | `COMPETITOR-BADGES PASS: 22 assertions` |
| `SKIP_DRIVE=1 NODE="$node_bin" NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh "$evidence_dir"` with `evidence_dir=$(mktemp -d /tmp/ccf-inspect-review-slice.XXXXXXXX)` | `OVERALL: PASS (27 passed, 0 failed)` |
| `"$node_bin" tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | `time-safety-shortcuts: 40 passed, 0 failed` |
| `sha256sum .p0ref/SitkaLab.Core.dll src/{Core,Ui}/bin/Release/net8.0/SitkaLab.Core.dll` | All three files `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, matching the pre-build seed |

```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/contract.js, map/minimap.js, map/map-key.js, map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/turntable.js, map/view25d/adapter.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
```

The ordinary build used SDK `8.0.134` because `global.json` allows `latestPatch`. The second build invoked the installed `8.0.133` MSBuild and compiler explicitly.

**Pack check — NOT RUN to completion.** Invoked the checker using the instructed workshop root.

```bash
workshop="/media/$USER/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/"
python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop "$workshop" --check
```

It exited 1 with `PACK-TREES FAIL: no location holds the pinned bytes of exports/asset-manifest.json (pinned 6258d2343527b00760ec6cb7fc0134d982d4cc652b7db0d8d8a8a55df0061290); tried exports/asset-manifest.json (missing); archive/oak-pilot-20261203/exports/asset-manifest.json.backup (missing)`. The named workshop directory did not exist. As substitute evidence, at repository root I ran `git diff --exit-code 17025bd3 836685849d --` for the three paths below, comparing `git rev-parse "$ref:$path"` at both Git refs and `git hash-object "$path"` in the detached worktree. All three values matched for each path. This includes the packed blocks verbatim. U08 and U27 also passed independently.

| Path under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/` | Matching blob |
| --- | --- |
| `geometry.js` | `46e99fbfd488ee439e15bebd528095e5a67e9e6f` |
| `assets/trees-provenance.json` | `1bbecf8528166c8a07120b59e963d3e87aea013d` |
| `surround.js` | `b482ad3e0c6c4e724b9830491a14aac0b64158d7` |

`git diff --check 17025bd3 836685849d` exited 0 with no output. `git diff --name-only 17025bd3 836685849d` returned `BUILD-HANDOFF.md`, `routing-ledger.jsonl`, `view25d/adapter.js`, `view25d/turntable.js`, `tests/crop-turntable/turntable.test.mjs` and `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`, under the allowed directories. Before returning to the review branch, `git diff --exit-code HEAD` and `git status --porcelain=v1 --untracked-files=all` were clean and each altered feature file's `git hash-object --no-filters` matched its HEAD blob.

## Mutation probes

Each probe used a fresh source copy from `git archive HEAD` of `Tools/MultiRackSitkaP1Lab/src/Ui/multi` and its new inspection test directory in a temporary directory outside the review worktree. I ran `"$node_bin" tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` after each isolated change and removed the copy at the end.

| Isolated change | Observation |
| --- | --- |
| Replace `open: 1.65` in the patch constant with `open: 1.3` | Exit 1. `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` The expected 1.65 default caught it. |
| Consume lowercase `t` in the normal stand key handler, before the existing key map | Exit 1. `AssertionError [ERR_ASSERTION]: t not taken by the renderer outside the inspection`. |
| Pass `false` for typing to `inspectStandKeyAction` in the Inspect Stand listener | Exit 0. `inspect-stand-clarity: 22 checks PASS`. The live guard exists in the candidate. The mutated result shows the test lacks an editable-target case. |

## Unverified

Live browser behaviour, actual HUD wrapping and tag text at both requested viewport sizes, native camera/pointer/keyboard interaction, rendering of the real packed crowns in Inspect Stand, and GPU memory were not exercised. The source and synthetic checks above establish specific defects independently of those browser gaps. The workshop manifest was unavailable for pack regeneration. I skipped the excluded legacy drivers, broader suites and Unity. I started no app server or browser and did not open any of the protected ports.

INTEGRATION DECISION: NEEDS CHANGES
