# Inspect Stand clarity + Floor Light & Sun Shafts — BUILD HANDOFF

- Branch: `feat/multi-2d-inspect-stand-clarity-light-v1`; base / context commit `17025bd3cf5bebcba1926284553d74c98d58a9aa`.
- Worktree: `$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-20261210` (`$WORKTREES` = the host's worktrees folder).
- Scope: the live unified 2.5D stand view (`Tools/MultiRackSitkaP1Lab`), Inspect Stand only. 2D/2.5D web UI; no Unity, Blender
  or engine (`src/Core`) work.
- Independent review: **not run** (out of scope for the builder).
- **Repair 1 (end of this file) supersedes** the original statements below on: light only with the page's Light overlay,
  candidate markers only with the candidate filters on, the blow-up edge, tags left out when no spot is free, the stem-band
  picking, the side-profile crown rims, `main.js` being untouched and the ledger being committed "unchanged".

## Changed files (exact)

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js` | Clarity + floor-light helpers, layer marks, SVG overlay + bar controls, badge shifter (+1168 / −43 lines with adapter) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | Minimal Inspect Stand wiring: layer options, badge shift, overlay lifecycle, hover / click / `T`, option setter, diagnostics |
| `Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs` | Preview Fell assertions on the ticked-competitor check, one new blow-up / selected-Crop-Tree check (47 → 48 checks) |
| `Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | New: 22 checks (pure helpers, layer, mounted adapter) |
| `Docs/Handoffs/MultiRack-Simulation-20261210/inspect-stand-clarity-light/BUILD-HANDOFF.md` | This file |
| `Docs/Handoffs/MultiRack-Simulation-20261210/inspect-stand-clarity-light/routing-ledger.jsonl` | Coordinator-owned; committed **unchanged** |

No forbidden path was touched (`surround.js`, `geometry.js`, dialogs, `store.js`, tutorial, `index.html`, styles, `MultiApi*.cs`,
`MultiRoutes.cs`, `src/Core`, `wwwroot`, roadmap, `Assets`, `Packages`, `ProjectSettings`, `Docs/Project`, `.p0ref`, `main.js`,
`multi.html`, `multi.css`, the csproj and the module-graph gate).

## What was built (mapped to the six requirements)

1. **Split rival coding, natural crowns.** Solid crown copies keep the stand's own materials and record colours (no tint).
   Strength comes from the engine crowding share (Strong ≥ 10 %, Moderate ≥ 5 %, Low below; no share sent → engine rank:
   1 Strong, 2–3 Moderate, 4–5 Low). Shown three ways, never colour alone: strength-tinted bare lower trunk (ground → recorded
   crown base; skipped, not invented, when no crown base is recorded); crown silhouette rim on the SVG overlay (solid 3.4 px
   Strong, dashed `8 5` 2.2 px Moderate, thin 1 px Low, all over a dark under-stroke); subtle floor line from each standing
   rival to the focal Crop Tree (dashed for Moderate). `▲ +X.Xm` callouts beside each rival's crown badge only while the Crop
   Top Wire is on (dashed gold ring at the Crop Tree's recorded height, toggle in the bar). No half-ring.
2. **Selected Crop Trees and quiet potentials.** Other selected Crop Trees inside the slice are drawn **solid** (never
   see-through) with the gold floor ring and an always-on gold ◆ crown marker; selected Crop / Habitat Trees just beyond the
   radius keep their gold / green ring and marker. Engine Crop / Habitat candidates get a muted dashed floor rim, a faint fill
   and a small hollow ◇ / ⬡ marker at 70 % opacity. Notably large neighbours (recorded DBH ≥ 1.1 × the Crop Tree's) get a pale
   dashed rim only. Ordinary neighbours get a grounded bark disc (twice the recorded stem diameter across, thin white rim)
   instead of the white crown footprint.
3. **Patch blow-up 1.65× + Preview Fell.** Inspect Stand opens at 1.65× (`True 1.0×` / `Open 1.65×` in the bar). Trees within
   the core are drawn exactly 1.65× further from the Crop Tree (directions kept); the spread eases to the drawn edge half a
   typical tree gap beyond the 9.5 m radius. Trees beyond the radius, the racks and the rest of the stand never move. Every
   moved tree keeps a faint ring at its true stem place and a thin tether. The stand's ranked badges follow their rivals and
   are put back exactly on close. Preview Fell: a left click on a rival sends the page's existing `rank-toggle` intent (the
   same path as clicking its badge); keys `1`–`5` stay the page's own Fell-draft tick (unchanged `main.js`). The renderer never
   cuts, advances time or calls the engine. A ticked rival is drawn as a stump at its drawn place, a very faint see-through
   copy (≈ 8 % middle / 30 % outline), a dashed freed-crown ring with a faint warm disc, and a `felled · light opened` pill.
4. **Ring-dial micro-pills and DBH chips.** `Hover` (default): only the tree under the pointer gets its tag, crown footprint
   pool and a readout (recorded DBH / height / crown radius / crown base, rival share and band, height difference, and the
   range of engine light-index values of the cells under its crown); preview-felled rivals keep their pill. Rival pills:
   ring dial (full / half / quarter = Strong / Moderate / Low) round the rank, then e.g. `17% · ▲ · 45cm ◇`; chips `◆ 34cm`,
   `◇ 35cm`, `⬢ 40cm`, `⬡ 35cm`, `○ Sitka 24cm`. `All (T)`: `T` (handled in the adapter's own key listener **only while the
   inspection is open**) or the `All (T)` button tags every tree in the slice. Tags are laid out greedily (nearest free spot,
   no overlap, inside the view, below the measured inspection bar and above the bottom bar); a tag with no free spot is left
   out rather than overlapped.
5. **Floor Light & Sun Shafts.** `Off` / `Light Map` / `Light + Sun Shafts` in the bar. The light map drapes the engine's
   2.5 m light cells already in the frame (`visibleAreas[].overlayCells`: engine `lightIndex`, the page's own colour and
   opacity) under the patch, moved with the blow-up so each tree stands on its own cell. Sun shafts lean towards the stand's
   own sun and stand on the six brightest engine cells (beam opacity = 0.12 × engine light index) and, brighter, over each
   preview-felled rival; the engine cells under a felled crown are outlined (opened-light cue, presentation only). No light,
   shade or transmission maths anywhere.
6. **Zero regression.** All existing suites below pass unchanged; the closing path restores the badges, removes the overlay
   SVG and every control / note it added to the bar, and releases its click listener.

## Verification (observed; run inside `Tools/MultiRackSitkaP1Lab`)

Node: `$HOME/.local/node/bin/node` **v22.22.1**, `NODE_OPTIONS=--no-warnings`. dotnet: `$HOME/.dotnet/dotnet`.

| # | Command | Result |
|---|---|---|
| 1 | `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **Build succeeded, 0 Warning(s), 0 Error(s)** |
| 2 | `node build/2d-gate/module-graph.mjs` | **MODULE-GRAPH PASS: 41 modules**, acyclic, all reachable from main.js, 1 module script tag (no module added; see Deviations) |
| 3 | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop <root> --check` | **NOT RUN** — see Unverified |
| 4a | `node tests/crop-turntable/turntable.test.mjs` | **crop-turntable: 48 checks PASS** (base 47) |
| 4b | `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | **inspect-stand-clarity: 22 checks PASS** |
| 5a | `node tests/view25d-slice/test-sitka-pass5.mjs` | **SITKA-PASS5 PASS: 38 assertions** |
| 5b | `node tests/view25d-slice/test-realistic-trees.mjs` | **REALISTIC-TREES PASS: 25 assertions** |
| 5c | `SKIP_DRIVE=1 NODE=$HOME/.local/node/bin/node bash tests/view25d-slice/run-view25d-slice-linux.sh <tmp evidence dir>` | **OVERALL: PASS (27 passed, 0 failed)** |
| 5d | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **time-safety-shortcuts: 40 passed, 0 failed** |
| 5e | `node tests/view25d-slice/test-instand-inspection.mjs` (extra) | **INSTAND-INSPECTION PASS: 84 assertions** (unchanged file) |
| 5f | `node tests/view25d-slice/test-light-overlay.mjs` / `test-competitor-badges.mjs` (extra) | **18 / 22 assertions PASS** |
| 6 | `git diff --check` | clean |
| 6 | `sha256sum src/{Core,Ui}/bin/Release/net8.0/SitkaLab.Core.dll` after the build | both `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged); `.p0ref/` untouched (git-ignored seed dir) |
| 6 | `git diff --name-only 17025bd3` + untracked | only the files in the table above |
| 6 | stray processes | the one `python3 -m http.server` (OS-assigned port) and headless Edge runs were stopped; no `msedge.exe` with the smoke profile left; protected ports :33767 / :43649 / :46593 never used |

Time-safety count: the prior handoff recorded 39; **40 was observed on this base before any edit** (same command, same
worktree at `17025bd3`, clean), so the difference is pre-existing at base and not from this change.

The new test file covers: split rival coding (strength bands, sleeves, links, natural crowns, no half-ring), strength rims
solid / dashed / thin and the wire-gated callouts, persistent gold selected Crop Trees and quiet potential / large trees and
bark discs, the 1.65× blow-up (core factor, monotone inside the radius, true beyond, true-position marks, others unmoved),
pill / chip text, Hover vs All tags, de-overlap at **1920×1080 and 1280×720** (30-tag dense patch and the layer's own trees:
0 overlapping pairs, all inside the view, below the bar and above the bottom bar), light cells passed through unchanged and
absent without the Light overlay, Off / Light Map / Light + Sun Shafts visibility, exact per-vertex colours / opacities and
shaft strengths from the brightest engine cells, Preview Fell in the layer, player copy ("racks", no "lane" / "area"), and
on the mounted adapter: click Preview Fell emits exactly one `rank-toggle` intent and leaves the frame untouched, `1`–`5` are
left to the page (and `main.js` routes them to its Fell-draft tick), the ticked rival renders as a Preview Fell with its pill,
`T` toggles tags only while inspecting (Ctrl+T, `C H Z R Q E G X Esc 2` untouched; outside the inspection `T` and the locked
keys are not taken by the renderer), the bar controls, hover readout, exact restore on close, and disabled light buttons
without the engine light cells.

### Extra evidence (clearly labelled): headless real-browser smoke

A throw-away page outside the repo (served by `python3 -m http.server 0` on an OS-assigned port, loading the worktree's
`turntable.js` and vendored Three.js) built an inspection layer with synthetic trees at 1.65× with Preview Fell and engine-style
light cells, compiled and rendered it in **headless Windows Edge with SwiftShader WebGL2**, and parsed the SVG overlay in a
real DOM: `webgl2: true`, **13 programs, 0 shader errors, `gl.getError()` 0** (covers the changed see-through ID / composite
shaders, dashed lines, RGBA vertex-colour light map and additive shafts); SVG in the SVG namespace with 3 rims, 8 tags,
3 markers, 0 tag overlaps. Screenshot kept outside the repo, in the Windows temp folder (`%TEMP%\ccfis\inspect-stand-smoke.png`).
This is **not** the live app: the real page, real packed Sitka / oak / beech assets, real camera and the real inspection bar
were not exercised in a browser.

## Deviations and assumptions

- **No new helper modules.** A new module must be listed in `SitkaP1.Ui.csproj` (EmbeddedResource), `MultiRoutes.cs` (route)
  and `build/2d-gate/module-graph.mjs` (layer), all outside the fence. The in-fence mechanism is to keep everything in
  `turntable.js` (new sections 1b and 4); module count stays 41.
- *(Superseded by Repair 1, F1.)* **Light data only with the page's Light overlay.** `main.js` puts light cells in the frame only while its Light overlay is
  on (the Regeneration lens default). Without them the `Light Map` / `Light + Sun Shafts` buttons are disabled with a title and
  note saying so; nothing is guessed. Default mode is `Light Map` when cells are present.
- *(Superseded by Repair 1, F2.)* **Potential Crop / Habitat markers** use `frame.candidateHalos`, which the page fills only while its candidate filters are
  on; with the filters off those trees read as ordinary / large. Large = DBH ≥ 1.1 × the Crop Tree's (display choice only).
- **Preview Fell look.** The ticked rival keeps a very faint see-through copy over its stump instead of vanishing, because the
  existing `test-instand-inspection.mjs` (outside the editable set) asserts a ticked competitor is drawn see-through; the
  faint copy also keeps the freed crown space readable.
- **Ordinary neighbours** keep their 25 % see-through copy (the same test pins the ghost count to the near neighbours); only
  their floor mark became the bark disc.
- *(Superseded by Repair 1, F7.)* **Blow-up edge.** To avoid moving trees beyond the inspection, the spread is exactly 1.65× in the core (≈ 0–5 m at typical
  spacing) and eases to an edge half a tree gap past 9.5 m. Trees "in the way" are still chosen from true positions (the
  existing test pins that set).
- **Rims** are cone (conifer) or ellipse (broadleaf) silhouettes from the recorded crown radius, crown base and height, not
  the mesh outline. Strength thresholds 10 % / 5 % follow the approved preview.
- Overlay styling uses SVG presentation attributes and CSSOM only (page CSP `style-src 'self'`); the bar controls reuse the
  page's existing `crop-inspect-group` / `stand-display-btn` classes, so `styles.css` / `multi.css` were not touched.

## Unverified (stated plainly)

- **`pack-trees.py --check` was not run.** It needs the Realistic-Tree-Pilot workshop root
  (`/media/$USER/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/`), which is not mounted on this
  host (the only workshop folder present is `%USERPROFILE%\CCF-Asset-Workshop\Sitka-Ground-Litter-20261203`). Substitute
  evidence: `geometry.js`, `assets/trees-provenance.json` and `surround.js` are blob-identical to base (`git hash-object` =
  base blob), and the payload / Pass 5 pin tests in the slice runner (U08 workshop payload, U27 Sitka Pass 5) pass.
- **The live app was not observed in a real browser** (no server-driven walk through of opening the inspection on real
  packed trees, real HUD bar wrapping at 1920×1080 / 1280×720, real hover / click / `T`). Only the synthetic smoke above and
  the Node tests were run.

## Residual risks

- The SVG overlay is rebuilt on every drawn frame; cheap in tests (tens of shapes, cached tag offsets) but not profiled in
  the live app.
- The four extra control groups make the inspection bar wrap at 1280 px; tags clamp below the measured bar, but the bar
  itself covers more of the view.
- Near the drawn blow-up edge an inspected neighbour can sit close to an unmoved tree just outside the radius.
- `T` is taken in the adapter's window capture listener while inspecting; if the page later gives `T` a meaning inside the
  inspection, the two would need reconciling.

## Repair 1 (fix-forward on `836685849d`; independent review at `e03f005b`: NEEDS CHANGES)

Builder: Claude Opus 5.5, a fresh instance that did not write the original candidate. Same worktree and branch. Owner decisions
applied: the file fence is widened by `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` for a minimal edit, and the name scrub is a
fix-forward commit (no history rewrite, no force push). The independent re-review has **not** been run.

### Per-finding status

| # | Status | What changed | Evidence (all observed in this worktree) |
|---|---|---|---|
| F1 Floor Light on normal entry | **Fixed** | `main.js` adds `inspectLightCells` to each rack in the frame: the same engine cells as the Light overlay, from the same `lightPaint`, whatever overlay is shown. The stand view never reads the field. `turntable.js lightCellsFor` reads it first (old frames still work through `overlayCells`). The disabled state with its reason remains only when a frame really has no cells. | Clarity test: "on normal entry (page overlay off, candidate filters off) … with the engine light cells". `lightMode` is `map`, `lightAvailable` is true and cells are drawn. "a frame with no light cells disables light" now covers only the genuine-absence case. Time-safety **I02** runs the real `main.js buildAreaFrame`: with the overlay `off`, `overlayCells` stays `[]` and `inspectLightCells` holds the engine cells. With the overlay `light`, both lists are identical. |
| F2 Potential Crop / Habitat on normal entry | **Fixed** | `main.js`: `inspectCandidatesIn(areaId)` gives each rack's entries from the **cached** engine candidate lists, ignoring the filters. `ensureCandidates()` (the existing `api/multi/candidates` read and cache, with no new endpoint) also runs while an inspection is open and is called once when the inspection opens. It re-renders when it settles. The adapter takes the stand again when those inputs change (`inspectStandInputsOf().key`), because a late list does not rebuild the stand. | Clarity test: with the filters off, one quiet potential-Crop marker and one potential-Habitat marker are drawn. "candidate lists that arrive after opening": attachments go up by exactly 1, the markers appear, and an unchanged frame does not take the stand again. Time-safety **I01**: with the filters off, `candidateHaloLists()` stays empty and `inspectCandidatesIn('r1')` returns only that rack's entries. |
| F3 Ranked selected Crop Tree | **Fixed** | Overlay items carry `selected` (◆ Crop / ⬢ Habitat) whatever the role. A ranked selected Crop Tree keeps its gold ◆ marker beside its rank badge, and its rim, ring dial and pill rank stay. The pill shows `◆` and the readout says "Selected Crop Tree". | New test "a selected Crop Tree that is also ranked 1-5 …": R1 as a selected Crop Tree has the `crop` marker at opacity 1, a Strong rim and the pill `① 17% · ▲ · 45cm ◆`. Mutation "ranked-crop-marker-dropped" fails it. |
| F4 Click/hover on the drawn crown | **Fixed** | Targets are now the crown silhouette exactly as the rim is drawn, plus the bare stem, plus a depth (normalised device z from the camera). The nearest hit to the camera wins. A Preview Fell click counts only solid trees, so a see-through neighbour never takes it. The pointer cursor uses the same rule. | New test with two overlapping broadleaf rivals and a see-through neighbour. Click points come from the test's own orthographic camera: overlap goes to the nearer crown; a point inside B1 that is 2 px from B2's stem line goes to B1; B2's crown top goes to B2; the point above B2's top hits nothing; the stem hits; empty ground hits nothing. Mounted adapter: each of the 4 rivals is clicked at a point inside **its drawn SVG rim** and outside the others, and emits exactly its own `rank-toggle`. Mutations "no-depth-order" and "no-crown-bound" fail it. |
| F5 Crown outline overhead | **Fixed** | The rim is the convex hull of the projected crown solid. Asset trees use sample points of their own drawn crown geometry through the shifted crown matrix (stretch, lean and Pass 5 shape). Procedural trees use a cone (conifer) or ellipsoid (broadleaf) from the recorded size. Solid / dashed / thin styling is kept. | New tests: overhead, the Sitka, oak and Low rims are 80 × 80 px rings (2 m radius at 20 px/m), not wedges; the side view gives the full cone (288 px) and the ellipsoid (280 px); the default 50° view falls between them. A crown stretched 1.5 × 0.75 is a 60 × 30 px outline overhead. Mutation "side-profile-only" fails them. |
| F6 Account name | **Fixed** | All absolute account paths in this file are replaced by `$WORKTREES/…`, `$HOME/…`, `/media/$USER/…`, `%TEMP%` and `%USERPROFILE%`. The coordinator-redacted `routing-ledger.jsonl` is committed exactly as it was on disk; I did not edit it. | The account-segment grep from the repair brief (added lines since `17025bd3`, matching home-directory paths, Windows user-folder paths and the account name) returns nothing; it was run before each commit (result line below). |
| F7 Blow-up edge | **Fixed** | The core is exactly 1.65× up to 0.75 × 9.5 m drawn (4.318 m true). A straight line then brings the drawn distance back to 9.5 m at the radius, and the true distance applies beyond. The mapping is continuous and always increasing; the drawn edge no longer sits outside the radius, and the light cells move by the same mapping. **Trade-off:** in the outer band (4.3–9.5 m true) stems are drawn radially *closer* than reality (× 0.458), while every stem inside the radius is still drawn further out than its true place. | The test values were worked out by hand: 2 → 3.3, 7 → 8.3542, 9 → 9.2708, 9.5 → 9.5, 10 → 10, 11 → 11 m. The review's probe (9.5 / 10 / 11 m) now draws at 9.5 / 10 / 11 m. The test checks that distances only ever increase, 0.01 m at a time to 14 m, with no jump at 4.318 m or 9.5 m. Mutation "old-edge-jump" fails it. |
| F8 Tag layout | **Fixed** | Left **and right** HUD insets are respected. The start spot is clamped into the free area. After the nearest-spot search fails, a row-grid scan over the whole free area takes over. A tag is never dropped: only when the area is genuinely full is it stacked (`crowded: true`; diagnostics `tagsCrowded`). The hover-readout box is reserved before the tags are placed. | New stress test at 1920×1080 and 1280×720: 70 stems near the bottom-left and far below the view, 15 under the side panel and 10 under the readout give 95/95 placed, none stacked, zero overlapping pairs (pairwise check written in the test), all clear of the rail, panel, bar, bottom bar and readout. An overlay check places the readout over the stems. Mutations "tags-dropped", "readout-not-reserved" and "right-inset-ignored" each fail it. |
| F9 Test independence | **Fixed** | Expectations are now independent: hand-worked blow-up values, a hand count of 44 in-patch cells, opened-light cells `5:4` and `5:5` worked out by hand, and shaft strengths recomputed in the test from the raw grid. Click and hover points come from the drawn SVG or the test's own camera. The 1–5 test no longer matches `main.js` source text; its draft comes from the adapter's own click intent. A new mounted test sends `t`/`T` aimed at `input`, `textarea`, `contenteditable` and a focused text field. Time-safety **I01** dispatches real keys `1` and `3` through real `main.js onKeyDown → onCropInspectionKey` and the Preview Fell `rank-toggle` through real `handleMapIntent`; both reach `toggleDraft`, with no lens switch, time step or command. | **Mutation proof (typing guard):** on a throwaway copy, `inspectStandKeyAction(event, false)` fails with `t in <input>: typed, not taken` (the reviewer's mutation now fails). Ignoring the focused element fails with `a focused text field keeps T too`. Full probe table below. |
| F10 API surface | **Fixed** | Removed the adapter's `setCropInspectionOption`, which had no production caller, and the diagnostics' per-target stem midpoints. The overlay object no longer exposes the `state` / `last` getters. The adapter now imports one input helper (`inspectStandInputsOf`) instead of `lightCellsFor` plus a local candidate helper. | Adapter diff for this repair: +25 / −25 lines. |

### Changed files in this repair (vs `836685849d`)

| File | Lines (+/−) |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` (**fence widening**) | **+20 / −1** (4 hunks: open-time candidate read, `inspectLightCells`, two rack fields, `inspectCandidatesIn`, one gate condition) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | +25 / −25 |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js` | +253 / −99 |
| `Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | +302 / −50 (22 → 28 checks) |
| `Tools/MultiRackSitkaP1Lab/tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | +56 / −1 (40 → 42: I01, I02; harness exports only, no existing check changed) |
| `Docs/Handoffs/MultiRack-Simulation-20261210/inspect-stand-clarity-light/BUILD-HANDOFF.md` | name scrub + this section |
| `Docs/Handoffs/MultiRack-Simulation-20261210/inspect-stand-clarity-light/routing-ledger.jsonl` | coordinator's redaction, committed as found on disk (+8 / −2), not edited by me |

The cumulative change against base `17025bd3` covers exactly the seven paths above plus `tests/crop-turntable/turntable.test.mjs`
from the original candidate (unchanged in this repair). Concurrent Demo 1 note: the `main.js` hunks are near lines 238, 546, 726,
869 and 888.

### Verification (observed after the last code edit; run inside `Tools/MultiRackSitkaP1Lab`)

Node `$HOME/.local/node/bin/node` v22.22.1 with `NODE_OPTIONS=--no-warnings`. `$HOME/.dotnet/dotnet --version` prints `8.0.134`
(`global.json` allows `latestPatch`), so the build was also run explicitly with the installed 8.0.133 MSBuild.

| Command | Result line(s) |
|---|---|
| `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.` · `0 Warning(s)` · `0 Error(s)` |
| `MSBuildSDKsPath=$HOME/.dotnet/sdk/8.0.133/Sdks $HOME/.dotnet/dotnet $HOME/.dotnet/sdk/8.0.133/MSBuild.dll src/Ui/SitkaP1.Ui.csproj -restore -t:Build -p:Configuration=Release` | `Build succeeded.` · `0 Warning(s)` · `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 48 checks PASS` |
| `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | `inspect-stand-clarity: 28 checks PASS` |
| `node tests/view25d-slice/test-sitka-pass5.mjs` | `SITKA-PASS5 PASS: 38 assertions` |
| `node tests/view25d-slice/test-realistic-trees.mjs` | `REALISTIC-TREES PASS: 25 assertions` |
| `node tests/view25d-slice/test-instand-inspection.mjs` (file unmodified) | `INSTAND-INSPECTION PASS: 84 assertions` |
| `node tests/view25d-slice/test-light-overlay.mjs` | `LIGHT-OVERLAY PASS: 18 assertions` |
| `node tests/view25d-slice/test-competitor-badges.mjs` | `COMPETITOR-BADGES PASS: 22 assertions` |
| `SKIP_DRIVE=1 NODE=$HOME/.local/node/bin/node NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <mktemp dir>` | `OVERALL: PASS (27 passed, 0 failed)` |
| `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | `time-safety-shortcuts: 42 passed, 0 failed` (40 at base and at `836685849d`, + I01 and I02) |
| extra, it loads `main.js`: `node tests/candidate-cycling/candidate-cycling.test.mjs` | `candidate-cycling: 73 passed, 0 failed` |
| extra: `node tests/view25d-slice/test-camera-controls.mjs` | `CAMERA-CONTROLS PASS: 48 assertions` |
| `sha256sum .p0ref/SitkaLab.Core.dll src/{Core,Ui}/bin/Release/net8.0/SitkaLab.Core.dll` | all three `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| `pack-trees.py --check` | **NOT RUN** (workshop manifest drive not mounted). Substitute: `geometry.js` `46e99fbf…`, `assets/trees-provenance.json` `1bbecf85…` and `surround.js` `b482ad3e…` have base blob = working-tree `git hash-object`, and `git diff --exit-code 17025bd3` on the three paths is clean. |
| `git diff --check 17025bd3` | clean |
| account-segment grep on added lines since `17025bd3` | no output |

**Mutation probes.** Each probe ran on a fresh throwaway copy under `/tmp`, outside the worktree, with one `sed` change. The clarity
test was run after each; for the two `main.js` probes the time-safety test was run instead. All 15 changes were caught (exit 1):

| Change | Caught by |
|---|---|
| typing guard → `false` (the reviewer's mutation) | `t in <input>: typed, not taken` |
| typing checks the event target only | `a focused text field keeps T too` |
| no depth ordering of hits | `hover names the see-through neighbour in front; a click (solid only) still reaches B2` |
| no crown boundary (`inCrown = true`) | `B2 where only B2 is drawn` |
| ranked selected Crop marker dropped | `its solid gold crown marker stays` |
| old edge jump (+1.5 m at the radius) | `7 m -> 8.3542 m (got 9.13…)` |
| side-profile rim only | crown-outline test (`TypeError` on the missing overhead rim) |
| no grid fallback (tags dropped) | `1920x1080: all 95 tags placed, none stacked` |
| readout not reserved | `tags kept clear of the readout` |
| right inset ignored | `1920x1080: clear of the tools rail and the side panel` |
| light cells only from `overlayCells` | `same cells with the overlay off` |
| candidates only from the page halos | `MA-R1-0019: quiet potential Crop marker` |
| no re-take when the inputs change | `taken again once, exactly` |
| `main.js`: light cells only with the Light overlay | time-safety `FAIL I02` |
| `main.js`: inspection candidates follow the filters | time-safety `FAIL I01` |

### Still unverified / residual

- **No live-browser observation in this repair.** No headless Edge smoke was run. The real page, real packed crowns, real HUD
  wrapping and text widths at 1920×1080 / 1280×720, native pointer and keyboard input, and GPU cost were not exercised. Tag
  sizes are still estimates (6.6 px per character).
- The asset crown outline uses up to about 240 sampled vertices per crown primitive. With very dense meshes the outline can sit a
  few pixels inside the outermost vertex (3 px hit slack). Procedural trees use the recorded crown size, not their mesh.
- Side effect of F2, outside the stand view: once an inspection has read the candidate lists with the filters off, the candidate
  toggle tooltips show the counts ("N Crop candidates in the woodland") instead of "Crop candidates (engine)", because the
  existing `renderCandidateTools` reads any cached list. Nothing is painted differently.
- Each render with an inspection open recomputes the inspection inputs (light cells within 9.5 m and candidate ids) to detect
  late candidate lists. This was not profiled live.
- F7 trade-off as above: radial compression in the outer band, so the stand stays continuous with the unmoved trees outside.

### Commits

- Repair 1 code, tests and this handoff: `8123b282f7ab812b9c9b8d8bb1c4f590b91c31e0` (parent `836685849d86d8e314125f0a12ff81c1248a8ca5`).
- The next commit only records that SHA in this section. Its own SHA is the feature-branch HEAD reported in the builder's
  final message, confirmed with `git ls-remote origin feat/multi-2d-inspect-stand-clarity-light-v1`.

## Repair 2 (fix-forward on `ffcbef30`; independent review round 2: NEEDS CHANGES, R2-1 only)

Scope set by the owner: fix **R2-1** (picking by hit-surface depth) only. **R2-2** (outer-band trunk overlap) is **waived by the
owner** as an accepted visual trade-off. The blow-up radial map, trunk sleeves and packed asset blocks are untouched.

### What changed

- `view25d/turntable.js` only. `adapter.js` and `main.js` are unchanged in this repair: the adapter's existing `project`
  (orthographic `camera.project`) already gives everything needed.
- Before: `nearestTreeAt` ranked the hit trees by the depth of each crown's **middle**. A small crown whose middle was nearer
  could beat a big crown whose near surface was really in front. Stem hits used the crown-middle depth too.
- Now: of the trees drawn under the pointer, the one whose **surface at the pointer** is nearest the camera wins. This is
  camera-ray geometry on the shapes already drawn. No forestry or light maths is involved.
  - `viewOf(project)` reads the orthographic (affine) projection once per overlay frame. It uses one point and a 1 m step
    along each axis, then inverts that map. `sightLineAt` turns the pointer pixel back into the camera's line of sight.
  - Crown solid (`crownShapeOf`): the same sample points the rim outlines (`crownSolidPoints`). For asset trees these are the
    drawn crown's own vertices; otherwise the cone or ellipsoid of the recorded size. The points are bounded by slabs along
    29 fixed directions (`BOUND_DIRECTIONS`: axes, diagonals, and two cone-like tilts). `enterBoundedPoints` is the standard
    slab test. The bound is exact for box crowns and within a few per cent of balls, ellipsoids and slender cones. It contains
    every sample point, so a pointer inside the drawn rim always meets it.
  - Stem solid (`stemShapeOf`): an upright cylinder of the recorded DBH from the ground to the crown base, using the same test.
  - Pointer slack: a hit in the rim's 3 px slack, or in a stem band wider than the stem, may miss the solid. Then the depth
    where the line of sight passes closest to the tree's own axis is used (`closestToAxis`).
  - Unchanged: the 2D hit rule (inside the rim plus 3 px, or on the stem band); `solidOnly` (see-through neighbours never take
    a click); stem, top and empty-ground behaviour; selected-Crop and focal handling; the tie-break on distance to the crown
    middle. Preview Fell still only emits the page's rank-toggle intent: no time advance, no engine call. Targets without a
    camera view (hand-made, or a `project` with no depth) keep the old recorded-depth rule.

### Regression tests (`tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`, 28 → 34 checks)

Every expectation comes from a **real Three.js `Raycaster`** (the vendored `vendor/three.module.min.js`) cast against actual
meshes. None comes from the picking code's own numbers.

- **(a) Reviewer case, exact.** Camera 50° from vertical. Opaque sphere A, radius 2 m, centre (0,10,0). Sphere B, radius 1 m,
  centre A + 0.5·(0,cos50°,sin50°).
  - At A's projected centre the Raycaster sees A, and both click and hover now pick A. This holds through both the asset
    `crownPoints` path and the recorded-size path. A fixture check asserts that B's middle *is* nearer, i.e. the old rule
    chose B.
  - Mirror case: with B moved 1.5 m toward the camera, B is picked.
  - A 2 px sweep of the overlap gives pick = Raycaster at every compared pixel (≥200 pixels; pixels where the two surfaces lie
    within 0.1 m are left out, since mesh facets decide there).
- **(a) Same, through a real `OrthographicCamera`.** Projected exactly as `adapter.js` does (NDC depth), with
  `Raycaster.setFromCamera`: pick = Raycaster at every compared pixel.
- **(a) Conifer cones (recorded size).** A tall cone 2 m behind a shorter cone (the tall cone's middle is nearer): pick =
  `ConeGeometry` Raycaster at every compared pixel (≥400).
- **(b) Box-shaped asset crowns (reviewer fixture).** A: centre z = 2, 4 m deep (front face z = 4). B: centre z = 3, 1 m deep
  (front face z = 3.5), poking out to the side of A.
  - Clicks inside both rims select A. B's own part still selects B. The fixture check shows B's middle is nearer.
  - From the 50° camera, pick = `BoxGeometry` Raycaster at every compared pixel.
- **(c) Crown versus stem.** A rival's bare stem drawn across another rival's crown. When the stem is in front, the stem's tree
  is picked; when the stem is behind, the crown's tree is. Checked with sphere and `CylinderGeometry` meshes.
- **(d) Earlier behaviour.** A see-through neighbour in front: hover names it, but a click goes to the solid crown behind it.
  Overlaps where centre order and surface order agree are unchanged, and hand-made targets keep the depth rule. All 28 earlier
  checks still pass unchanged, including the earlier overlap, stem, top, empty-ground and ghost cases.

**The tests catch the old behaviour.** On a throwaway copy made with `mktemp -d /tmp/r2-mutation.XXXXXXXX` (outside the
worktree), the old line `const depth = isNumber(t.depth) ? t.depth : 0;` was restored in place of
`surfaceDepthOf(...)`. The copy's `check` was wrapped to log and continue. Result: 5 FAIL, 29 PASS (the copy was then deleted):

```text
FAIL R2-1 (a): a big crown in front beats a small crown whose middle is nearer (reviewer case, checked with a real Raycaster) :: asset crownPoints: the click selects the visible foreground crown A
FAIL R2-1 (a): the same with the stand view's own projection (a real OrthographicCamera, as adapter.js projects) :: pick = Raycaster from the real camera
FAIL R2-1 (a): conifer cones (recorded size): a tall cone behind never steals the click from the shorter cone in front :: pick = Raycaster at every compared pixel
FAIL R2-1 (b): box-shaped asset crowns: the near face in front wins over the nearer box middle (real Raycaster) :: click at (1.5, 10) selects A
FAIL R2-1 (c): a stem in front of a crown takes the click; a stem behind a crown does not (real Raycaster) :: S-stem-behind: the click selects R-crown
```

(d) passes in both versions by design: it guards behaviour that must not change.

### Checks (observed, from `Tools/MultiRackSitkaP1Lab`)

Linux node `v22.22.1` with `NODE_OPTIONS=--no-warnings`. dotnet `8.0.134`, the SDK that `global.json` selects from `$HOME/.dotnet`.

| Command | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -nodeReuse:false -p:UseSharedCompilation=false` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; …` |
| `tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 48 checks PASS` |
| `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | `inspect-stand-clarity: 34 checks PASS` (was 28) |
| `tests/view25d-slice/test-sitka-pass5.mjs` | `SITKA-PASS5 PASS: 38 assertions` |
| `tests/view25d-slice/test-realistic-trees.mjs` | `REALISTIC-TREES PASS: 25 assertions` |
| `tests/view25d-slice/test-instand-inspection.mjs` (unmodified) | `INSTAND-INSPECTION PASS: 84 assertions` |
| `tests/view25d-slice/test-light-overlay.mjs` | `LIGHT-OVERLAY PASS: 18 assertions` |
| `tests/view25d-slice/test-competitor-badges.mjs` | `COMPETITOR-BADGES PASS: 22 assertions` |
| `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | `time-safety-shortcuts: 42 passed, 0 failed` |
| `tests/candidate-cycling/candidate-cycling.test.mjs` | `candidate-cycling: 73 passed, 0 failed` |
| `tests/view25d-slice/test-camera-controls.mjs` | `CAMERA-CONTROLS PASS: 48 assertions` |
| `SKIP_DRIVE=1 NODE=$HOME/.local/node/bin/node NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <mktemp dir>` | `OVERALL: PASS (27 passed, 0 failed)` |

- `.p0ref/SitkaLab.Core.dll` sha256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after
  the build. Both built `SitkaLab.Core.dll` copies match it.
- `pack-trees.py --check`: **NOT RUN** (the workshop drive is not mounted here). Substitute evidence: `geometry.js`,
  `assets/trees-provenance.json` and `surround.js` are blob-identical to base `17025bd3` (see the commit-time audit below).
- Repository-root audits at the repair commit: `git diff --check`; `git diff --name-only 17025bd3 HEAD` (fence); the
  added-line account-name grep; and test-instand-inspection blob equality. Results are in the builder's final message.

### Still unverified

- **No live browser.** Real pointer clicks on real packed crowns in the page, frame cost, and HUD/text layout were not
  observed in a browser in this repair.
- The slab bound is a close convex bound around each crown's sample points, not the leaf-card mesh itself. Gaps between leaf
  cards, and concave or asymmetric crowns, are treated as solid. In the scratch cone probe, 1 near-edge pixel in 342 differed
  from the Raycaster in one layout (surfaces more than 0.15 m apart). That layout is not in the committed tests.
- The projection is read as affine. That is exact for the stand's `OrthographicCamera`; a perspective camera would need
  per-pixel unprojection.
- `pack-trees.py --check` was not run (see above).
- **R2-2 waived by the owner:** compressed outer-band trunks can still overlap. This is unchanged and deliberate.

### Commits

- Repair 2 code, tests, ledger and this section: `e5b60d461e4d54738c06d63044876e0a7cfb942c` (parent `ffcbef3048bd314f5884746f63f0aad6ff7fdbc6`).
- The next commit only records that SHA in this section. Its own SHA is the feature-branch HEAD reported in the builder's
  final message, confirmed with `git ls-remote origin feat/multi-2d-inspect-stand-clarity-light-v1`.

## Repair 3 (fix-forward on `6d7a27d7`; independent review round 3: NEEDS CHANGES, R3-1 blocking, R3-2 should-fix)

Scope set by the owner: fix **R3-1** and **R3-2** only. **R2-2** (outer-band trunk compression) stays **waived by the owner**.
The blow-up map, trunk spacing, sleeves and packed asset blocks are untouched. `adapter.js` and `main.js` are unchanged.

### What changed (`view25d/turntable.js`)

- **The approximation is gone.** `BOUND_DIRECTIONS` and `enterBoundedPoints` (the 29-direction slab bound) are removed. The
  winner is now chosen by **exact ray intersection** along the pointer's camera line (the orthographic line from inverting
  `project`, as in Repair 2), at the depth of the actual hit:
  - **Asset and procedural crowns: the drawn triangles.** The inspection layer now keeps, per inspected tree, each crown
    primitive with the instance matrix it is drawn with (`crownMesh: [{ geometry, matrix }]` on the overlay item). For asset
    trees these are the same geometry and matrix the layer passes to its solid / ghost `InstancedMesh` (`addCrownSamples` reads
    the same pair). For stand batches named `crown:…` (procedural crowns), they are the batch geometry and the instance matrix
    copied into the layer, blow-up shift included. Trunk primitives are never included. Picking reads the geometry's own
    position and index data once (cached per geometry) and carries the line into the part's own space with the inverse
    matrix, so the triangles are tested exactly as drawn (Möller–Trumbore, either side). Alpha-cut texels of leaf cards
    count as solid, exactly as for a Three.js `Raycaster`.
  - **Sample points only, no mesh** (e.g. hand-made items with `crownPoints`, such as the reviewer's fixture): the 3D convex
    hull of the points (a small incremental hull, cached per point array). It is the one solid whose outline from every angle
    is exactly the drawn rim, because the rim is the 2D convex hull of the same points. Production items never take this path:
    the layer gives `crownMesh` whenever it gives `crownPoints`.
  - **Recorded size** (no points, no mesh): the analytic solid the rim outlines. A conifer is a cone from the crown base to the
    top (closed base); a broadleaf is an ellipsoid from crown base to top, with the crown radius across.
  - **Stems:** an exact upright cylinder of the recorded DBH, from the ground to the crown base, closed at both ends.
- **Cheap pre-filters, click / hover only.** The exact tests run only inside `nearestTreeAt` (click and hover, never per
  frame), only for trees already under the pointer on screen (rim + 3 px, or stem band), and only for runs of 32 triangles
  whose bounding ball the line passes through. Triangle data is cached per geometry or point array. The per-frame overlay
  rebuild no longer builds procedural sample shapes for picking.
- **Rule for pointer slack.** A tree the line of sight really meets wins over a tree the pointer only touches through the 3 px
  rim slack, the stem band, or a gap between leaf cards. When no tree is really met, the nearest of those by its axis depth
  wins, as before. Unchanged: see-through neighbours never take a click (`solidOnly`); stem, top and empty-ground behaviour;
  focal / selected-Crop handling; the centre tie-break; hand-made targets without a camera view keep the recorded-depth rule; a
  degenerate view (no depth, singular map) falls back to that rule. Preview Fell still only emits the page's rank-toggle intent:
  no time advance, no engine mutation, no new forestry maths (camera-ray geometry on display shapes only).
- No module was added. `turntable.js` already imported `Matrix4` from the vendored Three.js; the ray routines are plain JS.

### Regression tests (`tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`, 34 → 39 checks)

The 34 earlier checks are unchanged. The only edited earlier line is the Three.js import, which gains `TorusGeometry`. Every
new expectation comes from a real Three.js `Raycaster` cast from a real `OrthographicCamera` against actual meshes.

- **R3-1 reviewer fixture**, rounded exactly as in the review (cone A behind sphere B, 1200×900, 30 px/m), at 0, 1, 5, 10, 20
  and 50°. Paths: A points / B points, A mesh / B mesh, A points / B recorded broadleaf, A mesh / B recorded. The Raycaster
  meets B then A; the click selects B. On the 11×11 grid, pick = Raycaster at every compared pixel. For a recorded-size B,
  pixels where the two surfaces are within 2 cm are left out (facet level). B as focal and as selected Crop Tree at 50°
  (points and recorded) keeps the click.
- **R3-1 randomised sweep** (in the suite): 3 paths × 4 elevations (2, 35, 60, 78°) × 12 layouts × 60 pointers = 8,640
  queries. Crowns are sphere, ellipsoid, cone or box, with stems. Assertion: zero interior mismatches.
- **R3-1 ring crown:** through the hole of a flat torus crown the crown behind takes the click (actual triangles). A fixture
  check shows the outline hull of A's points would cover the hole.
- **R3-1 layer hand-over:** asset R1's `crownMesh` is its crown primitive (not its trunk), with a matrix equal to a drawn
  instance matrix at 1.65× (within float32 rounding). A procedural `crown:…` batch gives R3 its crown mesh; the `trunk:…` batch
  gives nothing.
- **R3-2 stems as real solids** (50° camera):
  - (1) a stem in front of another rival's crown takes the click;
  - (2) a stem behind does not, although its tree's crown middle is nearer (fixture check);
  - (3) a bare stem under no crown, in front of a taller tree's stem, selects its tree;
  - (4) a lone bare stem selects its tree.

**Mutation proofs.** Each ran on a throwaway copy made with `mktemp -d /tmp/r4-mutation.XXXXXXXX`, outside the worktree and
deleted afterwards. The copy's `check` was wrapped to log and continue; the unmutated copy gave 39 PASS, 0 FAIL.

| Mutation (copy only) | Result |
|---|---|
| (i) stem solids disabled: `stemShape: stemShapeOf(it)` → `stemShape: null` | **2 FAIL** (37 PASS): `R3-2 … :: (1) the stem in front takes the click` and `R2-1 (c)`. A soft-assert run of the R3-2 sub-cases: (1) FAIL (got R-crown), (3) FAIL (got S2-behind); (2) and (4) pass by design ((2) is caught by (ii); (4) is the lone-stem fallback). |
| (ii) old crown-centre depth comparison restored (`depth = t.depth`, every hit treated as exact) | **9 FAIL** (30 PASS): R2-1 (a)×3, (b), (c); R3-1 fixture (`deg 0, A points, B points: the click selects the visible B`), sweep (69 interior per path), ring; R3-2 `(2) a stem behind a crown never takes the click`. |
| (iii) hull-style approximation restored (the Repair 2 29-direction slab bound on the crown sample points for asset / point crowns) | **4 FAIL** (35 PASS): the **R3 fixture test** (`deg 0, A points, B points: the click selects the visible B`), sweep (6 interior on the points and mesh paths), ring, layer hand-over (shape kind). |

### Sweeps against a real Raycaster (scratch probe outside the worktree, deleted)

Own generator (LCG seed `0x52342026`). 40 two-crown layouts per elevation (1, 20, 50, 75, 88°; 88° is beyond the adapter's
camera limit), 150 pointers each: **30,000 queries per path**. Crowns: `SphereGeometry(1,24,16)`, `ConeGeometry(1,2,32)`,
`BoxGeometry(2,2,2)`, radius 1–3.4 m, half-height 2–6 m. Stems are `CylinderGeometry` (DBH 40 cm) included in the rays. Paths:
**recorded** (recorded size; boxes as points), **points** (`crownPoints`), **mesh** (`crownMesh`, the production layer path).

Classes, checked in order:

- **interior:** the ray meets both crowns more than 0.1 m apart; the pointer is more than 3 px from both rims; no stem is hit
  first; the pick names the other tree.
- **rimSlack:** the pointer is within 3 px of a rim. Split into: the ray meets nothing and the pick comes from the slack; the
  pick is null; other.
- **stemBand:** the pointer is in a stem band; same split.
- **tinyGap:** the two surfaces are 0.1 m or less apart.
- **insideDrawnRimOnly:** the ray meets nothing but the pointer is inside the drawn rim.

| Path | mismatch | **interior** | rimSlack (ray meets nothing / pick null / other) | stemBand (ray meets nothing / null / other) | tinyGap | insideDrawnRimOnly | other |
|---|---|---|---|---|---|---|---|
| recorded | 947 | **0** | 810 (797 / 0 / 13) | 87 (85 / 0 / 2) | 4 | 41 | 5 |
| points | 1109 | **0** | 1030 (1030 / 0 / 0) | 79 (79 / 0 / 0) | 0 | 0 | 0 |
| mesh | 1109 | **0** | 1030 (1030 / 0 / 0) | 79 (79 / 0 / 0) | 0 | 0 | 0 |

- **Points and mesh paths:** every remaining mismatch is intended pointer tolerance: the ray meets nothing and the pick comes
  from the 3 px rim slack or the stem band.
- **Recorded path:** the cross-tree cases are facet-level. The analytic ball or cone is the smooth shape the 24/32-segment
  truth mesh approximates. The 13 rim cases lie within about 2.8 px of a rim; the 2 band cases and 4 tinyGap cases have
  surfaces 1.8–2.2 cm apart or less.
  - The 41 "inside drawn rim only" cases (75° and 88° only): the drawn conifer rim includes the underside ring below the crown
    base, so the pointer is on the drawn outline where the cone mesh is absent.
  - The 5 "other" cases (all null picks, 88° only): the drawn recorded-size rim is an inscribed polygon. At a near-side view it
    sits more than 3 px inside the true silhouette. These are 2D hit-area limits, unchanged from before.
- Reviewer's R3 fixture grid, scratch probe: 0/121 wrong at every angle on the points and mesh paths. With A also at recorded
  size (not a reviewer variant) there are 1–3/121, all with surfaces 0.04–1.7 cm apart (facets).
- Earlier slab code at `6d7a27d7` for comparison (R3 review): 25 and 27 interior mismatches per 30,000.

### Per-click cost (scratch probe, Node, real packed assets)

The "10-rival local slice" case: the Crop Tree and 10 overlapping rivals with real **Sitka mature LOD0** crowns (10,326
triangles per tree, 9,562 of them crown), through the real `createInspectionLayer` and a 50° `OrthographicCamera`. Measured
over 961 pointer positions (69 % over a crown):

| | new exact picking | old slab code (`6d7a27d7`) |
|---|---|---|
| per click (warm), mean | **0.20 ms** | 1.85 ms |
| per click p50 / p95 / p99 / max | 0.08 / 0.64 / 0.79 / 1.69 ms | 1.16 / 6.15 / 9.43 / 14.8 ms |
| first pick (reads one crown geometry) | 0.66 ms | 0.46 ms |
| hover pair (two picks), worst | 2.6 ms | 26.8 ms |
| overlay rebuild per frame (unchanged path) | 2.3–2.8 ms | 2.5 ms |

### Checks (observed, from `Tools/MultiRackSitkaP1Lab`; Linux node `v22.22.1`, `NODE_OPTIONS=--no-warnings`)

| Command | Result |
|---|---|
| `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -nodeReuse:false -p:UseSharedCompilation=false` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; …` |
| `tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 48 checks PASS` |
| `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | `inspect-stand-clarity: 39 checks PASS` (was 34) |
| `tests/view25d-slice/test-sitka-pass5.mjs` | `SITKA-PASS5 PASS: 38 assertions` |
| `tests/view25d-slice/test-realistic-trees.mjs` | `REALISTIC-TREES PASS: 25 assertions` |
| `tests/view25d-slice/test-instand-inspection.mjs` (unmodified, blob `30db3b32…`) | `INSTAND-INSPECTION PASS: 84 assertions` |
| `tests/view25d-slice/test-light-overlay.mjs` | `LIGHT-OVERLAY PASS: 18 assertions` |
| `tests/view25d-slice/test-competitor-badges.mjs` | `COMPETITOR-BADGES PASS: 22 assertions` |
| `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | `time-safety-shortcuts: 42 passed, 0 failed` |
| `tests/candidate-cycling/candidate-cycling.test.mjs` | `candidate-cycling: 73 passed, 0 failed` |
| `tests/view25d-slice/test-camera-controls.mjs` | `CAMERA-CONTROLS PASS: 48 assertions` |
| `SKIP_DRIVE=1 NODE=$HOME/.local/node/bin/node NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <mktemp dir>` | `OVERALL: PASS (27 passed, 0 failed)` |

- `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the
  build. Both built copies match it.
- `pack-trees.py --check`: **NOT RUN** (workshop drive not mounted). Substitute: `geometry.js` `46e99fbf…`,
  `assets/trees-provenance.json` `1bbecf85…` and `surround.js` `b482ad3e…` are blob-identical to base `17025bd3`.
  `git diff --quiet 17025bd3` on geometry.js, surround.js and the whole `view25d/assets` directory exits 0.
- `git diff --check 17025bd3`: clean. The added-line account-name grep since `17025bd3` gives no output. The fence list
  (`git diff --name-only 17025bd3`) is unchanged: the same 8 paths as round 3.
- `routing-ledger.jsonl` (coordinator-owned) is committed exactly as on disk: every line parses as JSON, with no account paths.

### Still unverified

- **No live browser.** Real pointer events on the real page, real packed crowns under GPU alpha test, frame cost and HUD
  layout were not observed. Timings are Node on this host, not a browser.
- Leaf-card crowns are tested as triangles. Alpha-cut (transparent) texels count as solid, as for a Three.js `Raycaster`.
  Real gaps between cards are honoured: the crown behind takes the click.
- The asset rim (2D hit area) still uses up to 240 sampled vertices per primitive. Where the full mesh pokes a little beyond
  the sampled rim, that sliver is not clickable. This is unchanged.
- The projection is read as affine: exact for the stand's `OrthographicCamera`. A perspective camera degrades safely but is not
  picked exactly.
- `pack-trees.py --check` was not run (see above).
- **R2-2 waived by the owner:** compressed outer-band trunks can still overlap (unchanged, deliberate).

### Commits

- Repair 3 code, tests, ledger and this section: `ea2d3690c203672cc87a41fa7d78edf9abd1c0d0` (parent `6d7a27d712e1458e28bd7d6d4153e1e8a4aae643`).
- The next commit only records that SHA in this section. Its own SHA is the feature-branch HEAD reported in the builder's
  final message, confirmed with `git ls-remote origin feat/multi-2d-inspect-stand-clarity-light-v1`.

## Repair 4 (fix-forward on `22c8b8b6`; independent review round 4: NEEDS CHANGES, R4-1 blocking)

Scope set by the coordinator: fix **R4-1** only. R3-1's fixture and R3-2 were closed by round 4. **R2-2** (outer-band trunk
compression) stays **waived by the owner**: the blow-up map and trunk spacing are untouched. `adapter.js` and `main.js` are
byte-unchanged; no module, package or asset block was added or changed.

### What changed (`view25d/turntable.js`) and why

R4-1: the exact ray test only ran for trees whose pointer lay inside the drawn crown rim (+3 px) or stem band. That rim is the
2D convex hull of up to 240 sampled vertices per primitive: an **inscribed** outline, not an enclosing one. Real foreground
crown triangles project outside it, so the visible crown was never tested while a hidden rival whose own rim held the pointer
won (reviewer: 80/108 wrong on the 43° packed Sitka grid; 44 wrong-rival picks in 3,000 packed-asset queries).

- **The rim no longer gates the exact test.** `nearestTreeAt` now asks `surfaceHitOf` for every target (after `solidOnly`).
  With a camera view, the pointer's line of sight is intersected with the target's crown shape **and** stem cylinder wherever
  the pointer is on screen; the old early `continue` and the `inCrown` / `onStem` gates on the exact test are gone. So an
  exterior crown triangle over another tree's stem band is tested too.
- **Strictly conservative bound instead.** Each triangle set (drawn crown geometry, or the 3D hull of all given points) now
  carries a bounding ball built from **all** its vertices (`ballOfAll`: bounding-box centre, radius to the farthest vertex), in
  the geometry's own space. A ball is convex and holds every vertex, so it holds every triangle: a line that misses it misses
  every triangle. The line is carried into the part's own space with the current inverse matrix (as before), so the bound stays
  enclosing for any instance matrix (moved, rotated, scaled, blown up) and nothing is cached per matrix: a changed matrix or a
  new blow-up layer is honoured on the next query. The existing 32-triangle run balls are checked to be conservative the same way
  (centre of the run's box, radius to its farthest vertex); they stay.
- **Recorded size** (cone / ellipsoid) and **stems** (cylinder) are analytic exact tests; they need no prefilter, so nothing can
  reject a real hit. **Points only** (hand-made items): the 3D convex hull of all the points given, with the all-vertex ball.
- **Kept:** 3 px rim slack and the stem band as pointer tolerance, with the tree-axis depth used only when the ray meets nothing;
  a true ray hit beats a slack / band touch; see-through neighbours never take a click (`solidOnly`); stem / top / empty-ground;
  focal / selected-Crop handling; hand-made targets without a view keep the recorded-depth rule (and still need the rim / band);
  a degenerate view falls back to that rule. Picking still runs only in `nearestTreeAt` (click / hover), never per frame.
  Preview Fell still emits only the page's rank-toggle intent: no engine mutation, no time advance, no new forestry or light maths.
- **Dead code:** the old two-flag `surfaceHitOf(t, x, y, inCrown, onStem)` gate and the early `continue` are removed. The crown
  samples (`crownPoints`) remain only for the drawn rims, the axis of the slack fallback and the points-only path.

### Regression tests (`tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`, 39 → 42 checks)

The 39 earlier checks are unchanged (no earlier line edited or removed; two import lines added: `BufferAttribute`,
`BufferGeometry`, `DoubleSide`, `FrontSide` from the vendored Three.js, and `decodeTreesPayload` from `geometry.js`). The new
checks decode the **unchanged packed TREES block** (`sitka-spruce:mature:0`: two Crown primitives, 9,562 triangles; the Trunk
primitives are never handed to picking) and run it through the real `createInspectionLayer` → `inspectOverlayMarkup` →
`nearestTreeAt(..., { solidOnly: true })`. Truth is a real Three.js `Raycaster` against the layer's own crown parts (its geometry
and matrix, with each packed primitive's own sidedness) plus stem cylinders of the recorded DBH up to the crown base. Neither
side samples alpha-cut texels.

- **R4-1 (a) reviewer fixture**, exactly as in the review (F at map (0,0), A at (3.16,1.09), 22 m / 8 m / 2.85 m / 34 cm,
  blow-up 1.65 → A at scene (5.214, -1.7985), `OrthographicCamera(-20,20,15,-15,.1,500)` at (-20.84,68.51,50.42) looking at
  (0,10,0), 1200×900). Fixture checks: the Raycaster meets F then A (> 1.8 m behind); the click lies outside F's drawn rim + 3 px.
  Observed: `grid x=658..668, y=318..328: 0 wrong / 108 rays meeting both crowns; click (663.2, 323.3) -> F`.
- **R4-1 (b) packed-asset sweep** (own LCG, seed `0x5e1f4a11`): elevations 8, 25, 43, 62, 80°, random azimuth; each layout F at
  the origin plus two ranked rivals 1.5–4.5 m away, each 0.85–1.15× the packed reference and randomly turned; blow-up 1.65 and 1
  alternately; 80 pointers per layout in the rims' bounding box + 6 px. Pass 1: full model, 40 layouts = 3,200 queries. Pass 2:
  the layer offered only the Trunk and the opaque branch Crown primitive (it sits mostly inside the foliage primitive in pass 1),
  10 layouts = 800 queries. Classes for a pick ≠ Raycaster first hit, in order: **noHit** (ray meets nothing; deliberate slack,
  not compared), **seam** (the picked tree's own surface within 1 cm of the first hit along the ray), **subPixel** (a cast 0.05 px
  away sees the picked tree), **lost** (pick null), **interior** (another tree). Observed:
  `{"tested":4000,"compared":2265,"multi":919,"noHit":1735,"seam":0,"subPixel":0,"lost":0,"interior":0,"firstHitPrimitive":[103,2144]}`.
  Nothing needed excluding: 0 seam, 0 sub-pixel. Asserted: lost + interior = 0, ≥ 300 multi-tree rays, both Crown primitives
  seen first ≥ 50 times, excluded ≤ 1 %.
- **R4-1 (c) stem band:** rival S behind F at a 43° camera (four placements / azimuths); every second pixel of S's stem band
  (off S's own rim). Observed: `F crown in front 92 outside F's rim + 962 inside; bare stem 378; wrong 0`. Where F's real crown
  triangle is in front (including 92 pixels more than 3 px outside F's drawn rim) F takes the click; where S's bare stem is the
  first surface, S does.
- **(d)** all 39 earlier checks, including the R3 fixture tests, pass unchanged.

**Mutation proofs** on throwaway copies (`mktemp -d /tmp/ccf-r5.XXXXXXXX`, outside the worktree, deleted afterwards; the copy's
`check` wrapped to log and continue; assertions unchanged):

| Mutation (copy only) | Result |
|---|---|
| (i) sampled-outline prefilter restored: `turntable.js` replaced by the `22c8b8b6` version | **3 FAIL** (39 PASS): (a) `80 wrong / 108`, click → A; (b) `lost 191, interior 62`; (c) `wrong 54` |
| (i′) only the early `continue` removed, `inCrown` / `onStem` gates kept on the exact test | **3 FAIL** (39 PASS): (a) `80 wrong / 108`, click → A; (b) `lost 191, interior 62`; (c) `wrong 54` |
| (ii) whole-geometry ball shrunk by 30 % (`0.7 * radius`) | **4 FAIL** (38 PASS): (b) `lost 37, interior 33`; (c) `wrong 92`; R3-1 fixture and R3-1 sweep (49 / 51 / 6 interior). (a) still passes: its grid lies within the shrunk ball |
| (ii′) 32-triangle run balls shrunk by 30 % | **7 FAIL** (35 PASS): (a) `100 wrong / 108`, click → A; (b) `lost 91, interior 59`; (c) `wrong 59`; R2-1 (a) ×2, R3-1 fixture, R3-1 sweep |

The reviewer's standalone reproduction, run unchanged against the fixed module: `packed ray=F pick=F fullOutlinePick=F` and
`{"wrong":0,"compared":108,"fullWrong":0}` (was `pick=A`, `wrong 80`).

### Safety probes (scratch, deleted)

Real packed layer with an ordinary neighbour G: perspective, no-depth, zero-depth, singular and NaN projections give finite
markup and no exception (picks F / A / null only). G is never picked by a click (0 of 30,000 grid points) while hover still
names it (836).

### Per-click cost (scratch probe, Node on this host, not a browser)

11 trees (Crop Tree, 5 ranked rivals, 5 ordinary neighbours) with real **Sitka mature LOD0** crowns (9,562 crown triangles
each), production layer at 1.65×, 50° `OrthographicCamera`, 31×31 grid over the rims' box + 20 px (961 positions, misses
included), warm-up pass first. Same harness for both versions; Repair 4 three runs (the last after the final edit), Repair 3 two:

| | Repair 4 | Repair 3 code (`22c8b8b6`) |
|---|---|---|
| click (`solidOnly`), mean | **0.047–0.064 ms** | 0.038 ms |
| click p50 / p95 / max | 0.020–0.026 / 0.144–0.212 / 0.46–2.44 ms | 0.006–0.007 / 0.134–0.141 / 0.91–1.18 ms |
| hover pair (two picks), mean / max | 0.13–0.18 / 0.85–4.2 ms | 0.11 / 2.7–4.0 ms |
| first pick (reads both crown geometries once) | 27–34 ms | 17.5 ms |

The Repair 3 section reported 0.20 ms mean on its own (different) 11-tree harness; the round-4 reviewer measured 0.129 ms. In
this harness the conservative test costs about 0.02 ms more per click, because every solid tree's ball is now checked. The first
pick per session reads and caches the two crown geometries (one time, about 27–34 ms in Node).

### Checks (observed after the last code edit, from `Tools/MultiRackSitkaP1Lab`; Linux node `v22.22.1`, `NODE_OPTIONS=--no-warnings`)

| Command | Result |
|---|---|
| `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -nodeReuse:false -p:UseSharedCompilation=false` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; …` |
| `tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 48 checks PASS` |
| `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | `inspect-stand-clarity: 42 checks PASS` (was 39) |
| `tests/view25d-slice/test-sitka-pass5.mjs` | `SITKA-PASS5 PASS: 38 assertions` |
| `tests/view25d-slice/test-realistic-trees.mjs` | `REALISTIC-TREES PASS: 25 assertions` |
| `tests/view25d-slice/test-instand-inspection.mjs` (unmodified, blob `30db3b32…`) | `INSTAND-INSPECTION PASS: 84 assertions` |
| `tests/view25d-slice/test-light-overlay.mjs` | `LIGHT-OVERLAY PASS: 18 assertions` |
| `tests/view25d-slice/test-competitor-badges.mjs` | `COMPETITOR-BADGES PASS: 22 assertions` |
| `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | `time-safety-shortcuts: 42 passed, 0 failed` |
| `tests/candidate-cycling/candidate-cycling.test.mjs` | `candidate-cycling: 73 passed, 0 failed` |
| `tests/view25d-slice/test-camera-controls.mjs` | `CAMERA-CONTROLS PASS: 48 assertions` |
| `SKIP_DRIVE=1 NODE=$HOME/.local/node/bin/node NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <mktemp dir>` | `OVERALL: PASS (27 passed, 0 failed)` |

- `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the
  build; both built copies match it.
- `pack-trees.py --check`: **NOT RUN** (workshop drive not mounted). Substitute: `geometry.js` `46e99fbf…`,
  `assets/trees-provenance.json` `1bbecf85…` and `surround.js` `b482ad3e…` are blob-identical to base `17025bd3`;
  `git diff --quiet 17025bd3` on geometry.js, surround.js and the whole `view25d/assets` directory exits 0.
- `git diff --check 17025bd3`: clean. The task packet's added-line account-name grep since `17025bd3` gives no output. The fence
  list (`git diff --name-only 17025bd3`) is the same 8 paths as round 4. No process left running.
- `routing-ledger.jsonl` (coordinator-owned, 42 lines) is committed exactly as on disk: every line parses as JSON, no account paths.

### Still unverified

- **No live browser.** Real pointer events on the real page, GPU alpha-test visibility of leaf cards, frame cost and HUD layout
  were not observed. Timings are Node on this host.
- Alpha-cut texels count as solid for picking, as for a Three.js `Raycaster` (unchanged).
- The 2D rim (drawn outline and its 3 px slack) still uses the sampled vertices. Where the real crown pokes beyond it, the pointer
  now selects that crown through the exact test; a pointer on empty sky just outside a real crown but within 3 px of the sampled
  rim still gets the slack touch (unchanged tolerance).
- The projection is read as affine: exact for the stand's `OrthographicCamera`; a perspective camera degrades safely.
- `pack-trees.py --check` was not run (see above).
- **R2-2 waived by the owner:** compressed outer-band trunks can still overlap (unchanged, deliberate).

### Commits

- Repair 4 code, tests, ledger and this section: `8054a46e96557a906576711e379095d0677c908c` (parent `22c8b8b60bb6c4a85d21594c060f3bc154015b1b`).
- The next commit only records that SHA in this section. Its own SHA is the feature-branch HEAD reported in the builder's
  final message, confirmed with `git ls-remote origin feat/multi-2d-inspect-stand-clarity-light-v1`.
