# Wave 4 Stage 1 playtest follow-up fixes

**Built and verified by the builder. Awaiting independent review and the single-integrator combine. Not merged.**

| Reference | Value |
| --- | --- |
| Feature | `feat/multi-2d-wave4-stage1-playtest-fixes-20261215` |
| Tested source, tests and roadmap (code commit) | `6a83c56d0f3f7c13aa0b95a93b1e9d6382a19832` |
| Base (= `origin/integration/2d-sim` at start) | `d5156f3bccb1daebf1aafeb669f362434c41122c` |

The final feature SHA is in the external push readback (`publication.log`), so this handoff does not need a self-referential commit ID.

## What players see

Stage 1 now has **12 steps**. After keeping a Habitat Tree, the player stays in Overhead and finishes Rack 1 (Step 8). There is no Stand Inspection visit and no "Return to Overhead" detour. Stand Inspection is still available in free play (I, middle click or Inspect in the stand).

1. **Control icons.** Step 1 draws `+` and `−` and the four arrow keys as the same 20 px cut-corner key icons as W A S D. A free-standing `+` or `−`/`-` in any lesson copy becomes a key icon. `Shift + 3`, ranges like `5–7` and hyphenated words do not. Every Stage 1 step was audited in the browser: zero broken or undecorated icons, and arrows, `+`, `−`, T, Q, E, Tab, C, 1–5 and Spacebar all appear.
2. **Rack tab and boundary.** On Step 4 the next-action cue sits on the **Rack** tab, not the Tree tab. Opening the Rack tab draws a gold band along the active rack's own border. Switching racks (Q / E, the selector or the minimap) shows the band for about 2.5 s on the new rack.
3. **Candidate switches.** The Rack tab no longer has Crop or Habitat Candidates buttons. The Overlays switches are mutually exclusive: turning one on turns the other off. G still cycles off → Crop → Habitat → off. Step 4 and Habitat copy says so.
4. **Field tags.** Step 6 says "Read the field tags" with no internal style label. It adds a compact key drawn with the map's own tag artwork:
   - a sample tag;
   - the rank colours 1–5 (Red → Orange → Yellow, strongest to weakest);
   - stem form by timber class (A straight, B sweep, C coarse wolf, forked, cavity or other defect);
   - crown above, level or below;
   - the Crop and Habitat candidate shields.
5. **Map field tags.** Overhead tags are one fixed compact size (20 px high, 44.6 px wide for a two-glyph tag) at every zoom level, centred on their own tree. They are no longer pushed away from crowded neighbours, so they never drift. At far zoom-out they overlap, and rank 1 is drawn on top.
6. **Fast rhythm (owner-approved Option 1).** Finish Rack 1 shows four numbered rows once in Stage 1, with "Fast rhythm · Go back with Shift+Tab" above them:
   - Step to next candidate — Tab;
   - Retain as Crop Tree — C or Right-click;
   - Pick rivals to fell — one 1–5 pill;
   - Add rivals to draft Work Plan — Spacebar.

   The action is on the left and the key badges are right-aligned. "Show me how" adds no second list.
7. **Overhead (T).** Overhead keeps the exact zoom, tilts straight down and pans to centre the selected tree, or the woodland centre if none is selected.
8. **Tab.** While the map workspace is active, Tab / Shift+Tab always step through the active candidates (or the rack's Crop Trees), from anywhere: map, page, tutorial card or side panel. Focus goes back to the map. Normal Tab is kept in modal dialogs, the Starting Menu, Encyclopedia and History drawer, and text fields and selects.
9. **Extend.** The card no longer has an "Open Extend Treatment" button. The cue is on the right-hand **Extend** tab. The tutorial card stays on screen with three numbered instructions. The source sample defaults to Rack 1 for every stand. Opening Extend or changing the source reads the engine's proposal at once. Graphic target cards appear without a Preview click: Crop / Habitat / To fell tiles, a basal-area-removed bar and now → left m²/ha. Preview returns only as "Try again" after a refusal. Every display label reads **Mean DBH**, and no "Quadratic" text is left in the page.
10. **Execute.** After Approve, Execute carries out the plan at once. The second "Confirm felling" dialog is gone. Execute joins the time controls a held Enter/Space can never repeat.
11. **Final step.** "Why does this matter?" explains the Recovery Line (before cut → low point → now; flat = still recovering, near pre-cut = crowns closing). It explains Mean DBH gain (+cm), including that removing smaller stems nudges the mean up at the cut. It explains crown-space opening and stems removed as the guide to another light thinning or more growing seasons.

No forestry or simulation maths, save format, package, dependency or engine change. The bar width only draws the engine's own removal percentage, and every figure on the cards is the engine's.

## Coordinator amendment (item 7)

The owner-approved **Option 1 — Numbered Action Rows** layout was implemented as amended mid-lane. The read-only references were used and not copied into the repository:

| Reference file | SHA-256 |
| --- | --- |
| `fast-rhythm-shortcuts-preview.html` | `58206f3d6b691e2bd9e618643d66e12f8a0ee904409de0174f1066cfe76a68dd` |
| `design-notes.md` | `60ba9e860e2d1f98e9293e7795dc729ddf1086cbb53626578fe0ded10961e93c` |

Both values were re-read with `sha256sum` before use. Styling is in `multi.css` classes, and the block has zero inline `style` attributes (browser-asserted). Card widths measured 400 px at 1920×1080 and 300 px at 1280×720.

## Scope

All lab paths are relative to `Tools/MultiRackSitkaP1Lab`.

- **UI under `src/Ui/multi/`:**
  - `main.js`: cues, rack highlight, strict Tab, direct Execute and Rack-tab switches removed.
  - `store.js`: exclusive switches; `execute-confirm` dropped from the lock lists.
  - `candidate-cycling.js`: `mapWorkspaceOwnsTab`.
  - `commands.js`: `executeApprovedPlan` replaces the dialog pair.
  - `api.js` and `dialogs/execute-confirm.js`: null-safe dialog references.
  - `map/map-key.js`: `STEM_PATHS` exported.
  - `map/view25d/adapter.js`: rack highlight, compact anchored tags, zoom-keeping Overhead.
  - `panels/work-plan.js`: Extend availability in the lesson, Rack 1 default, auto-preview, graphic cards, Mean DBH, Rack toggles removed.
  - `multi.html`: Rack switches and execute dialog removed; Try again; execute note.
  - `multi.css`.
  - `tutorial/curriculum.js`: `+`/`−`/arrow icons, `controlIcon`, 1–5 pill.
  - `tutorial/runner.js`: rhythm and field-tag key templates; Extend no longer pauses the lesson.
  - `tutorial/lessons/01-reading-releasing.js`.
- **Tests changed because expectations legitimately changed:**
  - `tutorial-s1-50yr/stages.test.mjs`: 24 action steps, no middle-click step, runner fixtures start at Finish Rack 1.
  - `tutorial-stage1-ladder/ladder.test.mjs`: no inspection step; migration lands on Finish Rack 1.
  - `stage1-playtest-polish/stage1-polish.test.mjs`: 12-step order, rhythm data.
  - `tutorial-planting/chapter2.test.mjs`: titled steps, rhythm data.
  - `wave2-stand-inspection/wave2-stand-inspection.test.mjs`: T1 and T3 now assert removal; S2 retain-only right click on Finish Rack 1.
  - `wave2a-panels/panels.test.mjs` and `candidate-cycling/candidate-cycling.test.mjs` s1: exclusive switches.
  - `wave3-stage1-tutorial/wave3.test.mjs`: 12 cards, 32 shared control icons (27 − Extend Treatment + six new keys).
  - `time-safety-shortcuts/time-safety-shortcuts.test.mjs`: C01/C02/C03 for direct Execute, stub names. T01/T02 were already failing on the base and now pin the Wave 4 rows.
  - `view25d-management-graphics/test-mg-units.mjs` UC-U09: zoom-keeping snap. It was already failing on the base.
- **New tests:** `tests/wave4-stage1-fixes/wave4.test.mjs` (10 unit checks, one per item) and `tests/wave4-stage1-fixes/drive-wave4.mjs` (headless Chromium, full Stage 1 journey per viewport, reusing the shared tutorial harness the ladder driver uses).
- **Roadmap:** `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` bumped to v1.74 with a Wave 4 entry.
- **Guardrails:** no `Assets/`, 3D baseline, `origin/main`, `.p0ref` or unrelated paths. Entry was clean.

## Reproduction and evidence

Run from the lab with SDK 8.0.133, Node v26.15.0 and Chromium 156.0.8078.79 (`versions.log`). `E` is the external `MultiRack-Wave4-20261215/builder` folder.

```sh
export NODE_OPTIONS=--no-warnings
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/tutorial-s1-50yr/stages.test.mjs
node tests/tutorial-stage1-ladder/ladder.test.mjs
node tests/stage1-playtest-polish/stage1-polish.test.mjs
node tests/tutorial-planting/chapter2.test.mjs
node tests/wave1-controls-colours-workplan/controls.test.mjs
node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs
node tests/wave2a-panels/panels.test.mjs
node tests/wave2b-wolf-tree-tags/field-tags.test.mjs
node tests/wave3-stage1-tutorial/wave3.test.mjs
node tests/playtest-camera-rack1-recovery/playtest-fixes.test.mjs
node tests/wave4-stage1-fixes/wave4.test.mjs
node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs
node tests/candidate-cycling/candidate-cycling.test.mjs
node tests/view25d-management-graphics/test-mg-units.mjs
CCF_ANGLE=gl node tests/wave4-stage1-fixes/drive-wave4.mjs "$E/verified" 1920x1080 1280x720
stat -c '%a' .p0ref/SitkaLab.Core.dll && sha256sum .p0ref/SitkaLab.Core.dll && git ls-files '.p0ref/*'
```

| Check | Result | Log |
| --- | --- | --- |
| Release build | 0 warnings, 0 errors | build.log |
| Module graph | 46 modules, acyclic, one module script | graph.log |
| Tutorial 50 years | 24 groups passed | stages.log |
| Stage 1 ladder | 8 passed | ladder.log |
| Stage 1 polish | 11 passed | stage1-polish.log |
| Tutorial planting | 52 passed | chapter2.log |
| Wave 1 controls | 4 passed | controls.log |
| Wave 2 Stand Inspection | 21 passed | wave2-stand-inspection.log |
| Wave 2A panels | 6 passed | panels.log |
| Wave 2B field tags | 7 passed | field-tags.log |
| Wave 3 | 7 passed, 1 skipped (original-SVG comparison; the Wave 1 preview folder was not found on this host) | wave3.log |
| Camera and Rack 1 regressions | 3 passed | playtest-fixes.log |
| **Wave 4 unit** | **10 passed** | wave4.log |
| Time safety and shortcuts | 60 passed (base had 58 passed, 2 failed: T01/T02) | time-safety-shortcuts.log, time-safety-shortcuts-base-d5156f3b.log |
| Candidate cycling | 81 passed | candidate-cycling.log |
| Management graphics units | 111 passed, 4 failed. All 4 (GR-U01, asset crowns, SP-U14, UC-U10) fail identically on the untouched base, which had 5 failures; UC-U09 now passes. | mg-units.log, mg-units-base-d5156f3b.log |
| **Chromium 1920×1080** | **9 checks passed, 0 failed** | verified.log |
| **Chromium 1280×720** | **9 checks passed, 0 failed** | verified.log |
| Syntax and scope | 24 JS files `node --check`, `git diff --check` clean, no `Assets/` or `.p0ref` | scope-source.log |
| Reference DLL | untracked, 0444, SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | (command output above) |

The browser driver asserts, at each viewport:

1. Step 1 `+`, `−` and arrow cut-corner icons, with zero broken or undecorated icons on every Stage 1 step, and 12 steps.
2. Rack (not Tree) tab cued. Gold boundary on Rack 1, then Rack 2 after E, then Rack 1 after Q. No Rack-tab switches. Overlays Crop/Habitat exclusive.
3. No "style one" on Step 6, and the tag key renders. Map tags measured at five zoom levels (1.25, 1.563, 1.953, 0.8, 0.64): every tag 20 px high, constant width, at most 0.02 px off its anchor.
4. Stand Inspection absent, Finish Rack 1 is Step 8 of 12. T kept zoom 1.25 → 1.25 and centred the selected tree within 5 cm. Tab from the "Show me how" button stepped trees and left focus on the map. Shift+Tab stepped back. Tab from the tree-search field moved focus normally.
5. Extend tab cued, card visible, source Rack 1, graphic cards with three tiles and a bar before any click, "Mean DBH" present, no "quadratic" in the body text.
6. Approve → Execute executed once (work revision +1) with no `dialog[open]` and no execute dialog in the page.
7. Option 1 rows (order, badges, one 1–5 pill, no separate digit badges, right-aligned one-line key groups, no inline styles, no overflow), still one block with "Show me how" open. The final "Why" text covers all three points. Zero page or console errors, no horizontal overflow, and the server stopped cleanly on SIGINT with empty stderr.

Screenshots are in `verified/`, prefixed by viewport:

| Suffix | Shows |
| --- | --- |
| `1-step1-icons` | Step 1 key icons |
| `2a-rack-tab-cue`, `2b-rack1-boundary`, `2c-rack2-boundary`, `2d-overlays-exclusive` | Rack tab cue, boundary highlight, exclusive switches |
| `4b-tab-guard` | Tab from the tutorial card |
| `3a-step6-tag-key`, `3b`/`3c`/`3d-tags-zoom-*` | Step 6 key and map tags at several zooms |
| `7a-fast-rhythm`, `7b-fast-rhythm-how-open` | Option 1 rows, with Show me how closed and open |
| `10a-extend-cue`, `10b-extend-target-cards` | Extend cue and graphic target cards |
| `6a-approved` | Approved plan before Execute |
| `11-final-why` | Final step explanation |
| `12-complete` | Stage 1 complete |

Development runs `dev1`–`dev5` are kept separately. They caught an empty basal-area bar (the `svg()` helper takes text, not children) and the old "exact-ID confirmation" note, both fixed before the final run.

## Not tested

- **Older browser drivers not run.** They encode the pre-Wave 4 flow and are expected to fail:
  - `tutorial-stage1-ladder/drive-stage1-ladder.mjs` and `wave3-stage1-tutorial/drive-wave3.mjs` (inspection visit, `#tutorial-extend`, `#execute-confirm`);
  - `wave2a-panels/drive-wave2a.mjs` (`#rack-crop`);
  - about 20 older drivers that click `#execute-confirm`.

  The Wave 4 driver supersedes them for Stage 1. Updating or retiring them is a follow-up.
- **Not exercised:**
  - Money-on free-play Execute in a browser. The dialog used to show a frozen financial settlement summary, and the Work Plan metrics still show cost, income and net.
  - Extend's Rack 1 default on 3–8 rack stands in a browser (unit-checked only).
  - Other browser engines and screen readers.
  - Unity; the full `2d-gate.sh`; Core.Tests.

## Open owner decisions and residual risks

1. **Strict Tab guard.** As specified, Tab no longer moves keyboard focus through the tutorial card or side panel while the map workspace is active. Mouse users are unaffected. Keyboard-only players lose Tab navigation to those buttons outside dialogs and text fields. A later escape key (for example F6) may be wanted.
2. **Direct Execute is global.** It applies to free play as well as the tutorial. Approve is now the only confirmation before trees are felled.
3. **Tag overlap.** Map field tags never move off their tree, so they overlap at far zoom-out, with rank 1 on top.
4. **"Stem form (A–D)".** The engine records timber classes A–C only, so the key shows A, B and the four existing Class C glyphs. No Class D was invented.
5. **Retained unused code.** The runner keeps its generic Stand Inspection hold and ring-legend support, unused by any lesson now. `encyclopedia/links.js` keeps an `01-reading-releasing/inspect` topic key. Both are harmless and were left for a later tidy.

## Builder provenance

| Role | Provider / model | Basis |
| --- | --- | --- |
| Builder (sole writer, no subagents) | Claude Code, `claude-opus-5-5` | Active runtime self-report; dispatched by the Wave 4 coordinator thread with the external `BUILDER-BRIEF.md` |

The coordinator owns the external routing ledger (`MultiRack-Wave4-20261215/routing-ledger.jsonl`). This handoff does not alter it. Executed effort is not independently reported by the host.
