# Inspect Stand clarity + Floor Light & Sun Shafts — BUILD HANDOFF

- Branch: `feat/multi-2d-inspect-stand-clarity-light-v1`; base / context commit `17025bd3cf5bebcba1926284553d74c98d58a9aa`.
- Worktree: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-InspectStand-ClarityLight-20261210`.
- Scope: the live unified 2.5D stand view (`Tools/MultiRackSitkaP1Lab`), Inspect Stand only. 2D/2.5D web UI; no Unity, Blender
  or engine (`src/Core`) work.
- Independent review: **not run** (out of scope for the builder).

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

Node: `/home/jer/.local/node/bin/node` **v22.22.1**, `NODE_OPTIONS=--no-warnings`. dotnet: `/home/jer/.dotnet/dotnet`.

| # | Command | Result |
|---|---|---|
| 1 | `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **Build succeeded, 0 Warning(s), 0 Error(s)** |
| 2 | `node build/2d-gate/module-graph.mjs` | **MODULE-GRAPH PASS: 41 modules**, acyclic, all reachable from main.js, 1 module script tag (no module added; see Deviations) |
| 3 | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop <root> --check` | **NOT RUN** — see Unverified |
| 4a | `node tests/crop-turntable/turntable.test.mjs` | **crop-turntable: 48 checks PASS** (base 47) |
| 4b | `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | **inspect-stand-clarity: 22 checks PASS** |
| 5a | `node tests/view25d-slice/test-sitka-pass5.mjs` | **SITKA-PASS5 PASS: 38 assertions** |
| 5b | `node tests/view25d-slice/test-realistic-trees.mjs` | **REALISTIC-TREES PASS: 25 assertions** |
| 5c | `SKIP_DRIVE=1 NODE=/home/jer/.local/node/bin/node bash tests/view25d-slice/run-view25d-slice-linux.sh <tmp evidence dir>` | **OVERALL: PASS (27 passed, 0 failed)** |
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
3 markers, 0 tag overlaps. Screenshot kept outside the repo at `C:\Users\hp\AppData\Local\Temp\ccfis\inspect-stand-smoke.png`.
This is **not** the live app: the real page, real packed Sitka / oak / beech assets, real camera and the real inspection bar
were not exercised in a browser.

## Deviations and assumptions

- **No new helper modules.** A new module must be listed in `SitkaP1.Ui.csproj` (EmbeddedResource), `MultiRoutes.cs` (route)
  and `build/2d-gate/module-graph.mjs` (layer), all outside the fence. The in-fence mechanism is to keep everything in
  `turntable.js` (new sections 1b and 4); module count stays 41.
- **Light data only with the page's Light overlay.** `main.js` puts light cells in the frame only while its Light overlay is
  on (the Regeneration lens default). Without them the `Light Map` / `Light + Sun Shafts` buttons are disabled with a title and
  note saying so; nothing is guessed. Default mode is `Light Map` when cells are present.
- **Potential Crop / Habitat markers** use `frame.candidateHalos`, which the page fills only while its candidate filters are
  on; with the filters off those trees read as ordinary / large. Large = DBH ≥ 1.1 × the Crop Tree's (display choice only).
- **Preview Fell look.** The ticked rival keeps a very faint see-through copy over its stump instead of vanishing, because the
  existing `test-instand-inspection.mjs` (outside the editable set) asserts a ticked competitor is drawn see-through; the
  faint copy also keeps the freed crown space readable.
- **Ordinary neighbours** keep their 25 % see-through copy (the same test pins the ghost count to the near neighbours); only
  their floor mark became the bark disc.
- **Blow-up edge.** To avoid moving trees beyond the inspection, the spread is exactly 1.65× in the core (≈ 0–5 m at typical
  spacing) and eases to an edge half a tree gap past 9.5 m. Trees "in the way" are still chosen from true positions (the
  existing test pins that set).
- **Rims** are cone (conifer) or ellipse (broadleaf) silhouettes from the recorded crown radius, crown base and height, not
  the mesh outline. Strength thresholds 10 % / 5 % follow the approved preview.
- Overlay styling uses SVG presentation attributes and CSSOM only (page CSP `style-src 'self'`); the bar controls reuse the
  page's existing `crop-inspect-group` / `stand-display-btn` classes, so `styles.css` / `multi.css` were not touched.

## Unverified (stated plainly)

- **`pack-trees.py --check` was not run.** It needs the Realistic-Tree-Pilot workshop root
  (`/media/jer/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/`), which is not mounted on this
  host (the only workshop folder present is `C:\Users\hp\CCF-Asset-Workshop\Sitka-Ground-Litter-20261203`). Substitute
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
