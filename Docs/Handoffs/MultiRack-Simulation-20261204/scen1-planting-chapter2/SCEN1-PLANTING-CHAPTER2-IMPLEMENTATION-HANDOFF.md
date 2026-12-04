# Scenario 1 — Oak & Beech Planting and Regeneration Chapter 2 — Implementation Handoff

Task: Scenario 1 planting audit + Chapter 2 — Bringing On the Next Generation
Worker: DeepSeek V4.1 Flash (OpenCode / T3 Code)
Role: Primary (implementation + targeted tests)
Branch: `feat/multi-2d-scen1-planting-chapter2-v1`
Base: `cc6be7ad099b348eb5a38972ebb5eb6b229f9727` (`origin/integration/2d-sim`)
Context commit: `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` (computed from the base for the canonical context set; the packet did not state one)
Source commits: `b02011344260cf75dc128e15582e8b14a1796260` (Chapter 2 source and tests), `cabf5c3b` (registered-module fix)
HEAD: `cabf5c3b` at time of writing; this documentation update follows
Worktree: `C:/Users/hp/.t3/worktrees/CCF-HP/scen1-planting-chapter2` (isolated; the primary checkout was not used)
Task class: PACKET ONLY (bounded tutorial content plus two read-only checks)

## What was asked

1. Audit that Scenario 1's starter woodland exposes the Regeneration lens **Plant** tool for **Sessile oak** and
   **European beech**, including the **8-year tree shelter** and optional **~1 m² Spot Clear** toggles, through the existing
   Work Plan `Pending → Approve → Execute` flow.
2. Implement Chapter 2 — Bringing On the Next Generation as seven concise steps in the modular 2D tutorial.

## Audit result — planting is already exposed; no Core or UI change was needed

All of the following was inspected read-only at the base commit. **`src/Core/**` was not edited.**

| Requirement | Verified at base | Evidence |
|---|---|---|
| Scenario 1 starter woodland runs the Phase 2 species model | Yes. Both the built-in and Forest Maker session builders choose `Phase2` / `Phase2WithEconomy`; the tutorial starter is created through the same Forest Maker `woodland/new` path. | `src/Ui/MultiSessionHost.cs:98`, `src/Ui/MultiSessionHost.cs:125` |
| Regeneration lens offers Plant and Spot Clear | Yes. `tools: ['tree', 'cell', 'plant', 'spot']`, default overlay Light. The lens always opens on `tree` (safe inspection); `setLens` resets `mapMode = 'tree'` and clears any plant/spot draft. | `src/Ui/multi/store.js:48-56`; `src/Ui/multi/modes/interactive.js` `setLens` |
| Species offered | Yes. Sessile oak (default) and European beech; Scots pine / birch / alder are hidden and disabled unless the woodland carries their Part 2 ecology. | `src/Ui/multi/multi.html:733-740` |
| Shelter and spot-clear toggles | Yes. `Add 8-year shelter` and `Spot-clear ~1 m² (0.564 m ring preview)` are queued in order Plant → Shelter → SpotClear. | `src/Ui/multi/multi.html:744-745`; `src/Ui/multi/commands.js` `onPlantQueue` |
| Work Plan gate | Yes. The plan lists pending planting/spot/shelter orders and the quote; Approve and Execute remain separate. | `src/Ui/multi/panels/work-plan.js:491-546` |
| Icon safety | Yes. `#ccf-spot-clear` is a cleared circular patch with no seedling inside; planted saplings use their own `ccf-sapling-oak` / `ccf-sapling-beech` symbols. | `src/Ui/multi/multi.html:300`, `:307`, `:421-422` |
| C# preset flag blocking oak/beech planting | **None found.** No `src/Core/**` change was required, so the packet's stop condition was not triggered. | — |

The one real blocker was in the tutorial layer, not Core: the tutorial simplification CSS hides the Regeneration lens
button and the Plant / Spot Clear tool buttons whenever they are not already active (`multi.css:1020-1031`). The lesson
therefore **declares no `simplify` flag**, so Chapter 2 keeps those controls visible without editing `multi.css` (which is
forbidden by the packet).

## What changed

- `src/Ui/multi/tutorial/lessons/02-next-generation.js` — the seven-step Chapter 2 lesson (replaces the old outline stub):
  1. `regen-lens` (read) — switch lens; lenses change what you see, not the woodland.
  2. `inspect-gap` (read) — read light, bramble/bracken and seedlings; oak prefers brighter gaps, beech tolerates more shade.
  3. `choose-planting` (action) — Plant tool, oak/beech, optional 8-year shelter and ~1 m² spot clear; add to the Work Plan.
  4. `review-plant-plan` (action) — Work Plan, quote, approve, execute.
  5. `advance-regen` (action) — advance a review cycle (~4–5 years) with the existing time controls.
  6. `inspect-young-trees` (read) — survival, growth, shelter state, browsing and undergrowth competition; honest note that
     broadleaves establish slowly under spruce and unprotected saplings face heavy deer browsing.
  7. `chapter2-complete` (read) — continue managing, or choose another chapter from the Learn list.
  All prompts are ≤ 55 characters and match the packet wording; no step grades a single "correct" planting spot. The
  lesson deliberately declares **no `starter`** recipe, so starting it never replaces the player's current woodland or
  Chapter 1 work.
- `src/Ui/multi/tutorial/curriculum.js` — keeps registering the chapter under its new `lessonId` and imports the
  registered module path. Adds one chrome string, `progressPlantWaiting`.
  **Serving constraint:** the UI server embeds and serves tutorial modules from an explicit list in
  `src/Ui/MultiRoutes.cs` and `src/Ui/SitkaP1.Ui.csproj`. A brand-new file
  `02-bringing-on-next-generation.js` would import cleanly in Node but 404 in a browser unless those two C# files change.
  Those files are outside this packet's allowed writable paths, so the written lesson replaces the already-registered
  `02-next-generation.js` module instead. The lesson identity remains `02-bringing-on-next-generation`.
- `src/Ui/multi/tutorial/checks.js` — two new read-only checks plus baseline/progress support:
  - `broadleafPlantQueued`: a pending or approved `Plant` order for `sessile-oak` or `beech` exists.
  - `plantingCompletedSinceBaseline`: the work revision advanced, no planting order is still pending/approved, and a living
    broadleaf sapling exists whose ID was not present when the step began. A removed order leaves no new sapling and fails.
  - `captureBaseline` now records `plantedIds`; `progressFigures` supports `plantExecution`.
- `src/Ui/multi/tutorial/runner.js` — passes `state.ecology` into the read-only snapshot and renders the
  `plantExecution` progress line with the planting-specific wording.
- `tests/tutorial-planting/chapter2.test.mjs` — new targeted suite.

No Core, C#, asset, scene, `multi.css`, `multi.html`, `dialogs/woodland.js`, `01-reading-releasing.js` or `view25d/**`
file was modified.

## Verification actually run

Command (from `Tools/MultiRackSitkaP1Lab`):

```text
node tests/tutorial-planting/chapter2.test.mjs
```

Result: **14 assertions PASS**. The suite covers lesson identity/schema, the exact seven step IDs and order, every prompt
≤ 55 characters, complete plain-language copy with no internal tags/citations, no "correct spot" grading, no starter and
no simplify flag, single registration and startability, and the check IDs the action steps use. It also exercises both new
checks against positive and negative synthetic engine snapshots (missing ecology, wrong species, only shelter/spot orders,
pending or approved still open, stale work revision, pre-existing sapling ID, dead sapling), `captureBaseline`, and the
`plantExecution` progress figures. Structural assertions confirm the runner passes `ecology`, the curriculum imports the
registered module, and both the route table and the embedded-resource list serve that module.

Also run: `node --check` on the new lesson, `checks.js`, `curriculum.js` and `runner.js` (all clean). The shared
`tests/shared/tutorial-opening.mjs` helper was executed without error (it is a helper, not an assertion suite).

**Not run:** the Node UI server, a real browser playthrough, screenshots, or any C#/Unity gate. This is a Tier 1
source/content verification only.

## Manual browser verification steps (NOT RUN)

1. From `Tools/MultiRackSitkaP1Lab`, build/run the 2D UI as usual and open `/multi`.
2. Start or load the Scenario 1 tutorial woodland (the two-rack pure Sitka starter), then open **Learn** and start
   **Chapter 2: Bringing On the Next Generation**.
3. Step 1: confirm the Regeneration lens is reachable and selecting it leaves **Select Tree** active (no automatic Plant).
4. Step 2: confirm Light Guide / Undergrowth and **Inspect Cell** show light, bramble/bracken and browse data.
5. Step 3: confirm **Plant** is visible under the Regeneration lens, that Sessile oak and European beech are the offered
   broadleaves, and that the shelter and spot-clear checkboxes are available. Queue an oak or beech point and confirm the
   step advances; queue only a shelter/spot order and confirm it does not.
6. Step 4: confirm the Work Plan lists the planting, shelter and spot-clear lines with a quote; approve and execute and
   confirm the step advances, a sapling appears, and the spot clear shows a seedling-free circle.
7. Step 5: advance to the engine's suggested review year and confirm the step advances.
8. Step 6–7: inspect the sapling (shelter active/expired, browse record), then complete the chapter with Continue and
   confirm no error appears and the Learn list still offers other chapters.
9. Repeat step 3–4 once with a sheltered oak and once with an unprotected beech to confirm both complete the chapter.

Expected observable behaviour: the chapter can only pass step 3 with a queued oak/beech Plant order, and step 4 only after
that work is executed (no pending/approved planting orders and a new living sapling). Shelter and spot clear are optional
throughout.

## Known limitations / decisions

- The final step uses the standard **Continue** button and the Learn list below it for "choose another chapter"; no
  bespoke two-button chooser was added, because that would change shared tutorial chrome beyond the seven-step data schema.
- The chapter reuses the registered `02-next-generation.js` module path rather than adding the packet's proposed new
  filename, because the UI server only serves explicitly registered tutorial modules and the route table is outside the
  allowed writable paths. The lessonId still names the new chapter.
- No rendered runtime evidence was produced in this session.

## Unrelated work preserved

The primary checkout `\\wsl.localhost\Ubuntu\home\jer\Development\CCF-HP` was already on `main` with unrelated untracked
root-level files; it was left untouched. All work happened in the isolated worktree above. No stash, reset or clean was run.

## Worker assessment

Ready for review: Yes (source/content). Runtime/browser qualification remains open.
Recommended next step: independent review of the lesson copy and the two new check semantics, then a Tier 1/Tier 2 browser
playthrough of the nine steps above on the exact HEAD.
