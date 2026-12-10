# Independent review R4 — in-stand Crop Tree inspection (owner follow-up 8)

Reviewer: independent read-only review sub-agent (no code edits; this file is the only write).
Date: 2026-12-10.

## Scope

- Branch `feat/multi-2d-instand-crop-flyin-v1`, diff `8a4c12d7..6ec6a314` (one commit, `6ec6a314714ba64fcd6128254c2658635fb79ceb`, "tick competitors in the inspection; role-coloured floor rings; slimmer candidate halos").
- Baseline `8a4c12d7` was approved in `INDEPENDENT-REVIEW-R3.md`.
- Context read: `BUILD-HANDOFF.md` section "Owner follow-up 8".
- Reviewed in a clean detached WSL worktree at `6ec6a314`. Paths below are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/` unless stated.

## Requirement-by-requirement verdict

| # | Requirement | Verdict | Evidence |
|---|---|---|---|
| 1 | Keys 1-5 tick/untick competitors while inspecting, using the same path as outside; ticked trees see-through with ring/badge kept; untick restores; inspection stays open | **Met** | `main.js:436-440` (inspection key layer, chords refused) → shared `tickCompetitorByKey` `main.js:2684-2696` → `toggleCompetitorRank`. The outside path `main.js:3114` keeps the lens fallback: returns false only when there are no competitors, which is the same behaviour as before. `onKeyDown` sends every key to the inspection layer first and returns (`main.js:3007-3009`), so a key can't toggle twice. A draft change changes `sceneCacheKey` (`map/view25d/adapter.js:536`) → rebuild → detach/attach. The attach reads `proposedIds` from `lastFrame.draftIds` (`adapter.js:1305`). `inspectionTreeSets` moves ticked competitors to ghost (`map/view25d/turntable.js:377-383`). The ring role is still `competitor`+rank because `ringContext` comes from `model.competitors` (`turntable.js:1695-1699`). Badges are kept by the fader. Real browser: K6/K7 PASS (key 1 → solid 6→5, ghost 15→16, phase `open`; key 1 again → restored). |
| 2 | Only 25 % remains; Subtle/Medium/Firm buttons gone | **Met** | `turntable.js:38-41` (`GHOST_OPACITY = { subtle: 0.25 }`), `GHOST_EDGE.edgeOpacity` reduced to match. Buttons removed from `multi.html` (old 751-756) and from `main.js` (constant, wiring, setter). No stale references: grep finds `crop-inspect-ghost` only in the negative test assertion. |
| 3 | Usual mouse controls in the 2.5D stand view; open/close never moves the camera; no jump after Whole trees / Floor close-up or on close | **Met** | `adapter.js:1498` only overrides pan/buttons when `!ins.keepCamera`. `clampControlsTarget` `adapter.js:411-418` now applies the pan limits while inspecting in the stand view, but keeps the aim height (`keepHeight`), and skips while flying or when opened from 2D. On close, `settleTargetOnGround` (`adapter.js:1583`) slides the aim along the line of sight. In the browser run, camera and target moved by the same vector (10.9, 14.1, 4.6) with zoom/polar/azimuth unchanged; with an orthographic camera that leaves the picture unchanged. K1/K5 PASS. U25 asserts controls are unchanged (`tests/view25d-slice/test-instand-inspection.mjs:231-235`) and the camera unmoved on open. |
| 4 | Stem peek | **Met (asset-model trees); limited on the procedural fallback — see F1** | Trunk-only scene `turntable.js:1390-1402` shares the ID material and instance buffer. `trunkRT` is rendered at `turntable.js:1653`. Composite `turntable.js:1189-1197` tints only when the trunk ID belongs to the centre crown's own tree (`sameTree`). Faded entries keep the trunk copy's count/visibility in sync (the faded-entry update, `turntable.js` ~1787). |
| 5 | In-the-way trees subtly fainter | **Met** | Faded (in-the-way) ID copies use `isFar=true` → ID alpha 0.75 (`turntable.js:912`, `:1445`). Ghosts (near neighbours, ticked competitors) use 1.0. `farOf` `turntable.js:996` (0.75 in UNORM8 = 191/255 ≈ 0.749, inside the 0.5–0.9 window; the ID material uses `NoBlending`, so the alpha is stored exactly). Factors are 0.8 interior / 0.9 edge (`turntable.js:44`), i.e. 25 % → 20 %: a subtle difference. Trunk and crown outer contours use the contour tree's own far flag (`:1137`, `:1159`). |
| 6 | Offscreen pass capped at pixel ratio 1.5 | **Met** | `turntable.js:1633-1636`: `rtScale = min(1, 1.5/dpr)`, applied to all three RTs. `uTexelCss` stays in UV units, so the one-CSS-pixel outline width is kept. The test asserts scale 0.75 and RT width 600/900 at dpr 2. |
| 7 | Role-coloured floor rings via pluggable resolver; gold/green/white; read-only flags | **Met** | `BASE_RING_STYLES` / `baseRingRoleOf` / `baseRingStyleOf` `turntable.js:54-77`. Colours are exactly `#f5d57a`, `#6fbf73`/`#3f9b54`, `#ffffff`. Precedence is crop > habitat > competitor > ordinary. The `options.ringRoleOf` plug-in is at `:1695`. `treeRecord` copies `item.isCrop` / `item.isHabitat` read-only. Both flags exist on frame items (used by `map/view25d/geometry.js:6294`, `panels/inspector.js:120`). |
| 8 | Rings reach ≥ ~3 trees beyond the see-through ring | **Met** | `typicalSpacingOf` (median nearest-neighbour gap near the Crop Tree, clamped 1.5–6 m) and `ringReachM = 9.5 + 3 × spacing` (`turntable.js:184-200`, `:328-331`). This is display geometry only, with no forestry maths. U25 shows `outerRings > 0` on the real fixture. |
| 9 | Thinner Crop Candidate rings in the regular overview | **Met** | `CANDIDATE_HALO_RINGS = [0.87, 0.97, 1.04, 1.12]` (band 0.25 vs 0.50, same outer edge), `geometry.js:1010`. `unitHaloThin` `:1771` is used only for `mg-candidate-crop-halo` (`:7161`). The Crop Tree halo and the habitat-candidate halo are unchanged. Disposal: `unitHaloThin` sits in the shared `geometries` object, which is disposed by the existing loop at `geometry.js:1934`. |
| 10 | Fences | **Met** | See fence check below. |

## Findings (ranked)

No blocking or major findings.

- **F1 — Minor — the stem peek never shows for procedural (stand-batch) see-through trees.** `turntable.js:1532-1537` gives each stand batch its own ID range: trunk and crown are separate source meshes. So a procedural tree's trunk ID never equals its crown ID, and the `sameTree(tId, idC)` test at `turntable.js:1191` always fails for those trees. Failure scenario: a see-through tree drawn from the procedural fallback (no asset model for that species/variant, or assets not yet loaded) shows no faint trunk inside its crown. Asset-model trees (`turntable.js:1486-1491`, one ID base per tree shared by all primitives) work as intended. This is the default look in the fixture run. The per-tree ID split for procedural batches existed before this commit. The new feature simply inherits it. Suggested follow-up: allocate procedural ID bases per tree id (lookup → shared code), or note the limitation in the handoff.
- **F2 — Minor (test quality) — the keyboard path has no committed automated test.** U25 proves the tick/untick redraw by calling `a.render({ ...frame, draftIds })` directly (`test-instand-inspection.mjs:375-388`). Nothing committed exercises `onCropInspectionKey` → `tickCompetitorByKey` → `toggleCompetitorRank`, or the outside-inspection lens fallback after the refactor. Coverage comes only from the uncommitted throwaway Edge driver (K6/K7). Failure scenario: a later change that reorders `onCropInspectionKey` (for example, the camera-key mapping catching digits) would pass every committed gate. I reviewed the refactor by reading it: it is behaviour-equivalent outside the inspection. I also ran the driver: K6/K7 PASS.
- **F3 — Minor (test quality) — the clamp change and the shader behaviour are only proven indirectly.** No test pans during an inspection to show the pan limit applies without height snapping (`adapter.js:417-418`). The far fade and stem peek are asserted only by uniform values and `fragmentShader.includes('uTrunkTex'/'farOf')`, not by rendered output. GLSL validity is shown by the real-browser run (WebGL error state clean, console clean). The camera no-jump is covered by K1/K5 and the U25 open checks.
- **F4 — Nit — a nearer see-through trunk hides the peek.** `trunkRT` has its own depth buffer. Where another see-through tree's trunk lies in front of a tree's own trunk on screen, the nearer trunk's ID wins and the peek is lost for those pixels. This is cosmetic and rare.

## Gate results (run by the reviewer, WSL Ubuntu, Linux node `~/.local/node/bin/node`)

`.p0ref` copied from the named worktree (read-only):
```
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
```
1. `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`
```
Build succeeded.
    0 Warning(s)
    0 Error(s)
```
2. `node build/2d-gate/module-graph.mjs`
```
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[...]
```
3a. `node tests/crop-turntable/turntable.test.mjs`
```
crop-turntable: 47 checks PASS
```
3b. `SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh /tmp/r4-evidence`
```
PASS U24 test-camera-controls.mjs (CAMERA-CONTROLS PASS: 48 assertions)
PASS U25 test-instand-inspection.mjs (INSTAND-INSPECTION PASS: 81 assertions)
OVERALL: PASS (25 passed, 0 failed)
```
4. `git diff --check 8a4c12d7 6ec6a314` → clean (no output).

Optional real browser (headless Edge, SwiftShader, throwaway driver `drive.mjs`, server on a fresh copy of `fixtures/derived`, stopped afterwards):
```
PASS K1 opening in 2.5D does not move the camera at all (position, zoom, tilt and side unchanged)
PASS K6 key 1 while inspecting ticks competitor 1: it turns see-through, the inspection stays open  {"before":[6,15],"after":[5,16]}
PASS K7 key 1 again unticks it
PASS K5 closing does not move the camera either (zoom and angle as the player left them)
PASS B4 20 cycles: GPU geometries and textures flat from cycle 1 to cycle 20 (no per-cycle leak)
PASS B9 WebGL error state clean
PASS Z console: no errors, warnings, 4xx/5xx  []
SUMMARY 19/19 PASS
```
Protected ports 33767 / 43649 / 46593 free before and after. Skipped as instructed: full 2d-gate.sh, Core.Tests, Phase1Save.Tests, selftest.sh, Unity.

## Fence check

`git diff --name-only 8a4c12d7 6ec6a314`:
```
Docs/Handoffs/MultiRack-Simulation-20261208/instand-crop-flyin/BUILD-HANDOFF.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs
Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-instand-inspection.mjs
```
- Nothing in `src/Core/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**` or `.p0ref`, and `origin/main` was not touched.
- The legacy 2D renderer (`map/renderer-svg.js`) and its tests are unchanged.
- `main.js` / `multi.html` edits are small and owner-requested (key routing, button removal, hint/key text).
- `multi.html`: exactly one `<script type="module">`, no other `<script>`, zero inline `style=`.
- No forestry maths in JS: the ring reach is a display-geometry median gap, and roles come from existing frame flags.
- No owner personal name in the diff.
- Resource lifecycle:
  - Trunk scene cleared on close (`turntable.js:1330`).
  - Trunk peek meshes and `trunkRT` are tracked, so they are released once.
  - Shared ID materials are tracked only once, by their ID mesh.
  - The 20-cycle tests (unit + U25 + browser B4) show no leaks and an exact restore.

INTEGRATION DECISION: APPROVE
