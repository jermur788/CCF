# Wave 2B Independent Re-Review — Wolf Tree Style 1 Field Tags & Legacy Palette Tests

INTEGRATION DECISION: APPROVED

## 1. Re-Review Scope, References, and Provenance

| Item | Verified Value |
| --- | --- |
| Review branch | `review/multi-2d-wave2b-wolf-tree-tags-and-palette-tests-20261215` |
| Reviewed feature branch | `feat/multi-2d-wave2b-wolf-tree-tags-and-palette-tests-20261215` |
| Accepted feature HEAD (exact pinned target) | `8287db4503a2fcfeacaeb2710891ddfaac2619a2` |
| Tested repair code commit | `5c89ae913700ba6d1caa22cc3ac5a14124eb53bf` |
| Prior published independent review | `2d2bb564c101a73c7833f42dad3fcd4e0cb97485` (returned `NEEDS CHANGES` against `cb3bece34722c39558d98f7ffcf1fcb7f95fc869`) |
| Approved base & live `origin/integration/2d-sim` | `a9018ea7c48d56c1c8d33a0f5b441d29892de0ae` |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Pinned `.p0ref/SitkaLab.Core.dll` | Mode `0444`, untracked (`git ls-files '.p0ref/*'` empty), SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged inode, size, and mtime across Release build; never rebuilt) |
| External re-reviewer log directory | `MultiRack-Wave2B-20261215/rereviewer` (`versions.log`, `build.log`, `graph.log`, `inspect-stand-clarity.log`, `stage1-polish.log`, `controls.log`, `panels.log`, `wave2-stand-inspection.log`, `field-tags.log`, `dll-before.log`, `dll-after.log`, `scope-repair.log`, `scope-total.log`, `tree-invariance.log`) |
| Re-reviewer route identity & effort | Gemini 4 Neon, Medium effort (self-reported from active harness metadata; independent host-side execution receipt: `UNKNOWN` from inside this runtime — coordinator to reconcile) |
| Distinct re-reviewer thread ID | `49824f96-9d4d-4666-bb2b-bdc90e61c02b` (distinct from coordinator `a6713afe-2fb7-4503-89ea-faa604e4c529`, initial builder `01a27992-b8e5-7fd2-982c-5fe1f4e7fff4`, first reviewer `31b14c88-563c-4e6a-9cf9-d62be45fca77`, and repair builder `01a279ae-6c5c-77c1-b3ef-15ef3448a3ba`) |

Worktree isolation was verified before running any check: this re-review executed in a newly provisioned separate T3 worktree pinned at `8287db4503a2fcfeacaeb2710891ddfaac2619a2` on its unique local temporary branch, with read-only treatment of all code, tests, assets, and feature files.

## 2. Re-Review Verdict Summary

The single bounded repair (`5c89ae913700ba6d1caa22cc3ac5a14124eb53bf` + handoff `8287db4503a2fcfeacaeb2710891ddfaac2619a2`) resolves every finding from the first independent review (`2d2bb564c101a73c7833f42dad3fcd4e0cb97485`) without weakening any assertion or modifying any production code, asset, geometry, or browser test.

All **94/94** unit checks across all six Node suites (including all **45/45** checks in `inspect-stand-clarity.test.mjs`), the Release `.NET 8.0.133` build (`0 Warning(s), 0 Error(s)`), and the module graph gate (`46 modules, acyclic, all reachable from main.js, 1 module script tag`) pass cleanly. Production UI and Wave 2B browser test trees are cryptographically byte-identical to `cb3bece34722c39558d98f7ffcf1fcb7f95fc869`, carrying forward the first independent review's **10/10** per-viewport Chromium checks at `1920x1080` and `1280x720`.

## 3. Bounded Repair Diff & Tree-Invariance Audit

Repair diff (`cb3bece34722c39558d98f7ffcf1fcb7f95fc869..8287db4503a2fcfeacaeb2710891ddfaac2619a2`) modifies **exactly 3 files** (`+105 / -38`, `git diff --check` clean):

1. `Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` (`5c89ae913700ba6d1caa22cc3ac5a14124eb53bf`)
2. `Docs/Handoffs/MultiRack-Simulation-20261215/wave2b-wolf-tree-tags/BUILD-HANDOFF.md` (`8287db4503a2fcfeacaeb2710891ddfaac2619a2`)
3. `Docs/Handoffs/MultiRack-Simulation-20261215/wave2b-wolf-tree-tags/routing-ledger.jsonl` (`8287db4503a2fcfeacaeb2710891ddfaac2619a2`)

Total base-to-HEAD scope (`a9018ea7c48d56c1c8d33a0f5b441d29892de0ae..8287db4503a2fcfeacaeb2710891ddfaac2619a2`) remains strictly the same **12 files** (6 UI files, 4 test files, 2 handoff files), with `git diff --check` clean.

**Production & browser test byte invariance (`cb3bece34722c39558d98f7ffcf1fcb7f95fc869` vs `8287db4503a2fcfeacaeb2710891ddfaac2619a2`):**
- `Tools/MultiRackSitkaP1Lab/src` tree SHA: `2284bac476beb1dc5c89d6a3efb59bfec7fb6866` (identical)
- `Tools/MultiRackSitkaP1Lab/tests/wave2b-wolf-tree-tags` tree SHA: `5fb59a2717fe70d5b2197a32ba5df1c074504500` (identical)
- Because zero production UI, C#, asset, or browser-driver bytes changed, the first independent review's full Chromium verification (`10/10` at `1920x1080` and `10/10` at `1280x720`, zero console/page/load errors, zero horizontal overflow, colour and greyscale native-size inspection) carries forward directly without gap.

## 4. Assertion-Strength Audit of `inspect-stand-clarity.test.mjs`

1. **`R4-1 (a)` Pass 7 topology, witness, rim clearance, and grid parity — PASS**
   - Verifies both Pass 7 `sitka-spruce:mature:0` Crown primitives in exact order and triangle counts: `[['Crown', 8563], ['Crown', 21072]]`, total `29,635` (`8,563 + 21,072 = 29,635`), and asserts both `F` and `A` receive `crownMesh.length === 2` with exact per-part `geometry` identity.
   - Retains the original `(663.2, 323.3)` foreground/depth assertion (`F` first, `A` > 1.8 m behind, `nearestTreeAt === 'F'`) and adds the Pass 7 outside-rim witness `(671, 315)` with the same foreground/depth check plus `!insidePolygon(tF.hull, 671, 315) && R4.rimGap(tF.hull, 671, 315) > 3` (observed rim gap `6.374 px`).
   - Retains the full 17×17 grid (`x = 655..671, y = 315..331`) requiring `compared >= 100` and `wrong === []` (observed `0 wrong / 289 rays meeting both crowns`).
2. **`R4-1 (b)` 4,000 original seeded rays + 480 supplemental rays — PASS**
   - Preserves the exact original seeded 50-layout × 80-pointer sweep (`seed = 0x5e1f4a11`, `counts.tested === 4000`, `counts.multi >= 300`, `counts.seam + counts.subPixel <= counts.compared * 0.01`, `failures === []`). The supplemental rays consume zero RNG calls and zero seam/sub-pixel allowance.
   - Pins Pass 7 first-hit counts in the original sweep (`firstHitPrimitive = [4, 2778]`), then casts an 11×11 half-pixel grid (`dx, dy ∈ [-2.5..2.5]` step `0.5`, excluding centre) around each of the 4 exposed woody Crown hits (`120 × 4 = 480` supplemental rays), asserting exact Raycaster parity (`nearestTreeAt === first.id`) on every hit and `nearbyFirst.every((n) => n >= 50)` (observed `nearbyTested: 480`, `nearbyFirst: [158, 322]`, `0` wrong picks).
   - Full observed telemetry: `{"tested":4000,"compared":2807,"multi":1110,"noHit":1193,"seam":0,"subPixel":0,"lost":0,"interior":0,"firstHitPrimitive":[4,2778],"nearbyTested":480,"nearbyFirst":[158,322]}`.
3. **`R4-1 (c)` foreground crown over rival stem band & bare stem — PASS (unchanged)**
   - Unmodified check executed and passed: `145` outside-rim + `1,128` inside-rim foreground crown hits, `767` bare-stem hits, `0` wrong picks.
4. **Adapter `Shift+T`, plain `t`/`T`, and editable-field coverage — PASS**
   - Confirms plain `t` and `T` (no `shiftKey`) are not prevented/stopped and leave `tagMode === 'hover'` (left to Overhead).
   - Confirms `{ key: 'T', shiftKey: true }` toggles `hover → ranked → hover` with `prevented && stopped`, exact ranked membership (Crop Tree + competitors only, `tagsShown <= 6`, `tagsCrowded === 0`), `Ctrl+t` not prevented, and page keys (`c, h, z, r, q, e, g, x, Escape, 2`) not prevented.
   - Confirms all three events (`t`, `T`, `Shift+T`) in `<input>`, `<textarea>`, `isContentEditable` `<div>`, child `<span>` inside `contenteditable="true"`, and `<div>` while `<input>` is `document.activeElement` are neither prevented nor stopped and never toggle `tagMode`, while `Shift+T` on `<canvas>` toggles cleanly.

## 5. Independent Re-Review Verification Matrix

Environment: Linux, `.NET SDK 8.0.133` (from `Tools/MultiRackSitkaP1Lab/global.json`), Node `v26.15.0`, `NODE_OPTIONS=--no-warnings`. Explicitly skipped per instructions: `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, `pack-trees.py`, Unity. No protected ports (`33767`, `43649`, `46593`) were used.

| Command (from `Tools/MultiRackSitkaP1Lab`) | Exit | Exact Result |
| --- | ---: | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | 0 | **PASS** — 0 Warning(s), 0 Error(s) |
| `node build/2d-gate/module-graph.mjs` | 0 | **PASS** — 46 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | 0 | **PASS** — 45 passed, 0 failed (`45 checks PASS`) |
| `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | 0 | **PASS** — 11 passed, 0 failed |
| `node tests/wave1-controls-colours-workplan/controls.test.mjs` | 0 | **PASS** — 4 passed, 0 failed |
| `node tests/wave2a-panels/panels.test.mjs` | 0 | **PASS** — 6 passed, 0 failed |
| `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 0 | **PASS** — 21 passed, 0 failed |
| `node tests/wave2b-wolf-tree-tags/field-tags.test.mjs` | 0 | **PASS** — 7 passed, 0 failed |
| Chromium browser suite (`drive-wave2b.mjs`, `1920x1080` & `1280x720`) | 0 | **CARRIED FORWARD (PASS)** — 10/10 per viewport from `2d2bb564c101a73c7833f42dad3fcd4e0cb97485` (proven byte-identical `src/` and `tests/wave2b-wolf-tree-tags/` trees) |

---

## Historical Record — Initial Independent Review (`2d2bb564c101a73c7833f42dad3fcd4e0cb97485`)

The complete original first independent review against initial candidate `cb3bece34722c39558d98f7ffcf1fcb7f95fc869` is preserved verbatim below for auditability:

> # Wave 2B Independent Review — Wolf Tree Style 1 Field Tags & Legacy Palette Tests
>
> INTEGRATION DECISION: NEEDS CHANGES
>
> ## 1. Review Scope, References, and Provenance
>
> | Item | Verified Value |
> | --- | --- |
> | Review branch | `review/multi-2d-wave2b-wolf-tree-tags-and-palette-tests-20261215` |
> | Reviewed feature branch | `feat/multi-2d-wave2b-wolf-tree-tags-and-palette-tests-20261215` |
> | Reviewed feature HEAD (exact pinned target) | `cb3bece34722c39558d98f7ffcf1fcb7f95fc869` |
> | Tested source/test commit | `390c9a24e83a36a6c8a03a4381da32e3e0dadb3d` |
> | Approved base & live `origin/integration/2d-sim` | `a9018ea7c48d56c1c8d33a0f5b441d29892de0ae` |
> | Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
> | Wave 1 independent review reference | `4f52a7521ef2cf59bdd5303bdc8ba4488cd6696e` (linked by `0768512ecad84572b2e5d1f09b0e2c9224da51dc`) |
> | Pinned `.p0ref/SitkaLab.Core.dll` | Mode `0444`, untracked, SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (copied read-only, never rebuilt) |
> | External reviewer evidence directory | `MultiRack-Wave2B-20261215/reviewer` (32 generated files: 16 per viewport including colour, greyscale, hover, focus, selection, and Wave 2A panel captures) |
> | Reviewer route identity & effort | Gemini 4 Neon, Medium effort (self-reported from active harness metadata; independently observed limit: no host-side API/billing execution receipt is accessible inside the reviewer runtime) |
> | Separate reviewer thread ID | `31b14c88-563c-4e6a-9cf9-d62be45fca77` (distinct from coordinator `a6713afe-2fb7-4503-89ea-faa604e4c529` and builder `01a27992-b8e5-7fd2-982c-5fe1f4e7fff4`) |
>
> Worktree isolation was verified before running any check: this review ran in a clean separate T3 worktree checked out onto a dedicated local review branch at `cb3bece34722c39558d98f7ffcf1fcb7f95fc869`, with zero edits to candidate UI, tests, assets, or builder/coordinator checkouts.
>
> ## 2. Verdict Summary
>
> The **Wave 2B Wolf Tree Style 1 Field tags** implementation and its **palette updates** to the two legacy suites are clean, strictly within the file fence, visually verified at both `1920x1080` (380 px inspector) and `1280x720` (320 px inspector) in colour and greyscale, and pass every new and Wave 1/2A/2B check with zero defects.
>
> However, one mandatory gate — `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` — **fails** (23 passed, 1 failed, halted at check #24 `R4-1 (a)`, leaving 21 downstream checks unexecuted). Because every mandatory gate must pass for approval, the decision is **NEEDS CHANGES** pending bounded reconciliation of the pre-existing stale assertions in `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` (detailed in Section 5).
>
> ## 3. Strict Feature Fence & Diff Audit
>
> Base-to-feature diff (`a9018ea7c48d56c1c8d33a0f5b441d29892de0ae..cb3bece34722c39558d98f7ffcf1fcb7f95fc869`) touches **12 files** (`+656 / -25`), `git diff --check` is clean:
>
> - **UI (6 files, all inside fence):**
>   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` (`+3 / -2`)
>   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/map-key.js` (`+62 / -0`)
>   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` (`+69 / -0`)
>   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` (`+53 / -2`)
>   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js` (`+13 / -8`)
>   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` (`+1 / -0`)
> - **Tests (4 files, scoped checks only):**
>   - `Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` (`+9 / -5`)
>   - `Tools/MultiRackSitkaP1Lab/tests/stage1-playtest-polish/stage1-polish.test.mjs` (`+6 / -9`)
>   - `Tools/MultiRackSitkaP1Lab/tests/wave2b-wolf-tree-tags/drive-wave2b.mjs` (`+258 / -0`, new)
>   - `Tools/MultiRackSitkaP1Lab/tests/wave2b-wolf-tree-tags/field-tags.test.mjs` (`+87 / -0`, new)
> - **Handoff (2 files, designated directory only):**
>   - `Docs/Handoffs/MultiRack-Simulation-20261215/wave2b-wolf-tree-tags/BUILD-HANDOFF.md` (`+93 / -0`, new)
>   - `Docs/Handoffs/MultiRack-Simulation-20261215/wave2b-wolf-tree-tags/routing-ledger.jsonl` (`+1 / -0`, new)
>
> Verified **zero edits** to: `src/Core/**`, C#, `.csproj`/wwwroot, `map/view25d/geometry.js`, `map/view25d/surround.js`, `build/2d-gate/module-graph.mjs` (no new UI module added), `tutorial/**`, Unity `Assets/Packages/ProjectSettings`, `Docs/Project/**`, roadmap, pinned `.p0ref`, or protected remote refs (`origin/main`, `origin/integration/2d-sim`).
>
> ## 4. Design & Functional Audit (Wolf Tree Style 1 Field Tags)
>
> Audited against the read-only design preview (`wave1-icons-and-wolftrees-preview.html`, `design-notes.md`, `svg/wolf-1-overhead.svg`, `svg/wolf-1-badge-1..5.svg`) and task requirements:
>
> 1. **Exact component order & shared source (`map/map-key.js`, `panels/fell-draft.js`, `main.js`, `map/view25d/adapter.js`) — PASS**
>    - Both Overhead map tags and 1–5 Competitors rows consume the same `competitorTag()` / `fieldTagData()` / `fieldTag()` pipeline in `competition.topFive` order: **rank tile → stem SVG cue → relative crown glyph → immediately adjacent C/H shield(s)**.
>    - Stem cue reads only `timberQualityClass` (`ClassA` straight, `ClassB` sweep, `ClassC` + `defectNote` for `Coarse branching` / `Forked stem` / `Trunk cavity` / generic defect) and falls back to neutral horizontal dash (`unrecorded`) when absent/unknown.
>    - Relative crown glyph uses strictly finite `tree.heightM` and `focal.heightM`: `> +1.0 m` (`upper` ▲), `±1.0 m` inclusive (`level` ●), `< -1.0 m` (`below` ▼), omitted cleanly when either height is missing/non-numeric while preserving shields.
>    - Shields use `#ffc23d` for Crop (`C`), `#3f9b54` for Habitat Candidate (`H`), and `#6fbf73` for retained Habitat Tree (`H`), with retained marks replacing matching candidate shields.
> 2. **Exact rank ramp & Mist & Ink presentation — PASS**
>    - Exact `#d94848`, `#e66c37`, `#f09336`, `#f2b84b`, `#eed268` border and rank tile fill verified in code, unit tests, and live browser DOM readback. Screen/UI-only; rack/extraction rack language preserved (`store.js` adds short blocked label `Retained Habitat` while keeping full explanation).
> 3. **Bidirectional highlight, click/keyboard drafts, and Wave 2A continuity — PASS**
>    - `#workspace:has([data-rank="N"]:is(:hover, :focus-within)) [data-rank="N"]` links hover and keyboard focus bidirectionally between Overhead map buttons and Competitors rows (`#eef3e6` 2 px outline).
>    - Map tag clicks, row/checkbox clicks, and `1`–`5` number keys toggle the shared Fell draft without changing the reference tree or queuing pending orders; retained Crop/Habitat rivals remain protected.
>    - Outside Overhead (or in Stand Inspection), `placeFieldTags()` removes `.field-tags` and restores `competitor-badges` visibility.
>    - Wave 2A Rack, Extend Treatment, and Review Snapshot panels remain intact with zero horizontal overflow.
> 4. **Native-size visual & greyscale inspection (`1920x1080` and `1280x720`) — PASS**
>    - Direct inspection of native-size PNGs (`tags`, `tags-grey`, `retained`, `retained-grey`, `crop-candidate`, `crop-candidate-grey`, `hover-1`, `map-selected`, `rack`, `extend`, `review`) confirms crisp 26 px tag geometry, zero overlap, zero horizontal overflow, and unmistakable shape differentiation in greyscale (straight vs coarse branching stem, ▲/●/▼ crown glyphs, `C`/`H` shields) at both 380 px (`1920x1080`) and 320 px (`1280x720`) inspector widths.
> 5. **Legacy palette test updates — PASS (non-palette coverage preserved)**
>    - `tests/stage1-playtest-polish/stage1-polish.test.mjs` (`P10`) now asserts `COMPETITOR_COLOURS` across `contract.js`, `turntable.js`, `fell-draft.js`, and `multi.css`, while preserving strength text words, `strengthClass()` mapping, and `PlayerCompetitionDiagnostics.cs` share-band thresholds (`< 5.0` Low, `< 10.0` Moderate, else Strong), plus all other 10 checks (`P01`–`P09`, `P11`).
>    - `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` (lines 160–229) now asserts rank-tinted sleeves/rings/legend against `COMPETITOR_COLOURS` and `#6fbf73` Habitat candidate rim, while preserving link dashes/opacities, ring dials, crown-base sleeve height (`7 m`), and solid unfilled candidate rim assertions.
>
> ## 5. Independent Reproduction & Legacy Failure Root-Cause Analysis
>
> Environment: Linux, .NET SDK `8.0.133`, Node `v26.15.0`, `NODE_OPTIONS=--no-warnings`, Chromium `156.0.8078.79`. Skipped per instructions: `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, `pack-trees.py`, Unity. No protected ports (`33767`, `43649`, `46593`) were used.
>
> | Command (from `Tools/MultiRackSitkaP1Lab`) | Exit | Exact Result |
> | --- | ---: | --- |
> | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | 0 | **PASS** — 0 Warning(s), 0 Error(s) |
> | `node build/2d-gate/module-graph.mjs` | 0 | **PASS** — 46 modules, acyclic, all reachable from `main.js`, 1 module script tag |
> | `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | 0 | **PASS** — 11 passed, 0 failed |
> | `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | 1 | **FAIL** — 23 passed, 1 failed, halted at check #24 `R4-1 (a)` (`29635 !== 20674`), 21 checks unexecuted (45 total `check`/`checkAsync` blocks) |
> | `node tests/wave1-controls-colours-workplan/controls.test.mjs` | 0 | **PASS** — 4 passed, 0 failed |
> | `node tests/wave2a-panels/panels.test.mjs` | 0 | **PASS** — 6 passed, 0 failed |
> | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 0 | **PASS** — 21 passed, 0 failed |
> | `node tests/wave2b-wolf-tree-tags/field-tags.test.mjs` | 0 | **PASS** — 7 passed, 0 failed |
> | `CCF_ANGLE=gl node tests/wave2b-wolf-tree-tags/drive-wave2b.mjs <reviewer-evidence-dir> 1920x1080 1280x720` | 0 | **PASS** — 10/10 at `1920x1080`, 10/10 at `1280x720`; zero console/page/load errors, zero horizontal overflow, both ephemeral servers stopped cleanly on SIGINT with empty stderr |
>
> ### Root Cause of `inspect-stand-clarity.test.mjs` Failure (Pre-existing in Base, Not Introduced by Wave 2B)
>
> 1. **Primary halt (`R4-1 (a)`, lines 1034 & 1039) — Pre-existing in base `a9018ea7c48d56c1c8d33a0f5b441d29892de0ae`:**
>    - Base `a9018ea7` and candidate `cb3bece3` share the identical `src/Ui/multi/map/view25d/geometry.js` blob (`54dbc4f544aeafeeb32f13f01b5b880301b3daa0`), which was last modified in base ancestor `44087ecfe71e92de22ec48fc89141b5210ebad79` (*"Draw sessile oak Pass 5 and Sitka spruce Pass 7 with continuous stem joints"*).
>    - Sitka Pass 7 replaced the earlier single-primitive 20,674-triangle `sitka-spruce:mature:0` Crown with two Crown primitives (`8,563 + 21,072 = 29,635` triangles).
>    - `inspect-stand-clarity.test.mjs` still asserts `R4.crownTriangles === 20674` (line 1034) and `F.crownMesh.length === 1 && A.crownMesh.length === 1` (line 1039), halting immediately at check #24 before running the remaining 21 checks.
> 2. **Secondary pre-existing drift uncovered behind the halt (lines 1648–1678) — Pre-existing from Wave 1:**
>    - Static inspection of the 21 unexecuted checks shows two adapter shortcut checks (`adapter: T toggles Hover / Ranked tags...` at lines 1648–1659 and `adapter: T typed into an input...` at lines 1661–1678) still send plain `t` / `T` without `shiftKey: true` and assert `tagMode` toggles.
>    - Wave 1 (`controls.test.mjs`, independently approved in `4f52a752`) intentionally moved Stand Inspection tag toggle to `Shift+T` so plain `T` remains Overhead. Once `R4-1 (a)` is unblocked, those two checks will also fail unless reconciled with Wave 1.
>
> ### Bounded Alternative (Preserves Full Coverage, Respects Explicit File Fence)
>
> Both pre-existing test drifts can be resolved strictly inside `Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` (**zero changes** to `geometry.js`, `adapter.js`, `turntable.js`, or packed assets) without weakening any assertion:
>
> 1. **Re-pin `R4-1 (a)` (lines 1034–1068) to the live Sitka Pass 7 packed model:**
>    - Update the fixture guards to `R4.crownPrimitives.length === 2`, `R4.crownTriangles === 29635`, and `F.crownMesh.length === 2 && A.crownMesh.length === 2`.
>    - Keep the exact 43° `(F, A)` blow-up `1.65` Raycaster parity checks (`compared >= 100`, `wrong === []`, `rimGap > 3`, `R4-1 (b)` 4,000 randomised pointers, and `R4-1 (c)` stem-band scan); if Pass 7's crown contour moves the single `(663.2, 323.3)` witness point, derive the foreground-outside-rim witness point deterministically from the Pass 7 Raycaster hits on the same `(F, A)` camera rather than relaxing `rimGap > 3` or `wrong === []`.
> 2. **Sync the two adapter `T` checks (lines 1648–1678) to Wave 1's accepted `Shift+T` contract:**
>    - Trigger tag toggling with `{ key: 'T', shiftKey: true }`, add an explicit assertion that plain `t` (no `shiftKey`) is **not** prevented/intercepted (preserving Overhead `T`), and keep every editable-field guard (`input`, `textarea`, `contenteditable`, focused text field) and non-intercepted key assertion intact.
> 3. **Re-run `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`** and confirm all **45/45 checks PASS** alongside the rest of the Wave 2B verification matrix.
>
> *(Scope dependency note: the original Wave 2B builder brief restricted legacy edits to palette assertions only. Authorizing this bounded test-only reconciliation in `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` — either in a bounded Wave 2B repair or a preceding test-reconciliation commit — requires no production code or asset changes and stays inside `tests/**`.)*
