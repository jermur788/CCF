# IMPLEMENTATION HANDOFF — Tutorial Chapter 3: Timber, Costs & Woodland Habitat

**Lane:** `tutorial-ch3` · **Task id:** `multi-2d-tutorial-ch3-timber-habitat-v1` · **Decision id:** `tch3-20261207-d1`
**Builder:** Claude Opus 5.5 (effort `medium`) · **Date:** 2026-12-07
**Branch:** `feat/multi-2d-tutorial-ch3-timber-habitat-v1` · **Base:** `1260a798` (origin/integration/2d-sim) + coordinator packet `e793fae9`
**Worktree:** `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialCh3-20261207`
**Status:** built and gated locally; pushed to the feature branch only. **Not merged. Not independently reviewed. Not browser-verified.**

## 1. What changed and why

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/03-timber-habitat.js` | Replaced the outline stub with the written six-step chapter (`availability: 'available'`, `chapterLabel: 'Chapter 3'`, Chapter 1's starter, `lenses`, six steps). Data only; imports nothing; filename unchanged. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js` | Comment only: a two-line note above the existing `LESSON_03` import saying Chapter 3 is now written and that startability comes from `availability` + steps (no separate status field). No import, order or code change. |
| `Tools/MultiRackSitkaP1Lab/tests/tutorial-ch3/chapter3.test.mjs` | New plain-Node suite (18 assertion groups) modelled on `tests/tutorial-planting/chapter2.test.mjs`. |
| `Docs/Handoffs/MultiRack-Simulation-20261207/tutorial-ch3/IMPLEMENTATION-HANDOFF.md` | This file. `TASK-PACKET-BUILDER.md` and `routing-ledger.jsonl` were not touched. |

### Lesson content

- **Starter (D2):** Chapter 1's exact recipe, `economyEnabled: true` (the test asserts deep equality with `CHAPTER1.starter`).
- **Lenses:** `['woodland', 'trees', 'regeneration', 'harvesting', 'habitat']`. Regeneration kept visible for continuity with Chapter 2 (the packet's preferred option). No `simplify` flag.
- **Completion:** no `completion` block. The runner supports `completion` only with a real `nextLessonId` button; Chapter 4 is still an outline, so the chapter ends on the runner's default "Lesson complete" text.
- **Steps (ids, kinds, prompts — all ≤ 55 characters):**
  1. `stand-economics` — read — "Inspect your starting budget and available hours." — showMe `{ pane: 'plan' }`
  2. `three-destinations` — read — "Select a competitor and inspect its destination." — showMe `{ pane: 'plan', lens: 'harvesting' }` (see §5, deviation 1)
  3. `habitat-and-deadwood` — read — "Switch to Habitat and identify an ecological stem." — showMe `{ lens: 'habitat' }`
  4. `propose-release` — action — "Mark a thinning that covers contractor costs." — check `all[woodlandIsStarter, cropTreeCountAtLeast{min:3}, pendingFellPresent]`
  5. `review-quote` — action — "Review the financial quote and approve the plan." — check `all[woodlandIsStarter, quoteShown, planApproved]`
  6. `execute-and-review` — action — "Execute, advance to the review year, open History." — check `all[woodlandIsStarter, fellExecutedSinceBaseline, yearReachedReviewTarget, historyOpened]`, `baselineFrom: 'propose-release'`, `progress: { kind: 'planExecution', params: { minimum: 15 } }`
- Every step carries the packet's headline as `title`, plus `note`, `how`, `why`.

### Engine facts the copy relies on (checked in source, not assumed)

- €12,000 opening cash — `src/Core/MultiArea/Economy/EconomyModels.cs` `DefaultOpeningCashCents = 1_200_000L`.
- 40 landowner hours a year — same file, `DefaultAnnualLandownerAllowanceMinutes = 2_400` ("40.0 h/year").
- €2,500 minimum per executed felling Work Plan — same file, `MinimumHarvestJobCents = 250_000L`.
- Same contractor job, rate and floor for all three destinations — `Economy/Dispositions/FellingDisposition.cs` ("Every disposition is felled and handled by the same grouped contractor job at the engine-derived stage rate and the same single €2,500 floor") and `MultiAreaContinuation.Commands.Economy.cs` ("The contractor cost is the same for all three").
- On-screen labels `Sell & Extract`, `Keep for Own Use`, `Leave as Deadwood` — `panels/work-plan.js` `DISPOSITION_OPTIONS`; Work Plan row text "Left on site as fallen deadwood" — `work-plan.js` `fellDispositionRow`. A new Fell order defaults to Sell & Extract (`stemDispositionInfo` fallback).
- Harvesting = key 4, Habitat = key 5 — `store.js` lens table.
- Habitat Tree rules (exempt from felling and pruning, not also a Crop Tree, competitors not thinned) — reused from Chapter 1's owner-approved copy.

The copy never claims a modelled biodiversity or habitat score (it says explicitly that there is none), labels the 15–20% basal-area band as teaching guidance, and says felling is never free. "Dead and dying wood supports insects, fungi and nesting birds" is the general ecological statement the packet supplied; no further ecological facts were added. I deliberately did **not** use the packet's "no haulage" wording for Keep for Own Use, because I could not confirm it in the engine; the copy says only that it keeps the engine-graded timber and brings no cash.

## 2. Owner decisions as applied

- **D1 — steps 1–3 are reads with no check.** Applied: `stand-economics`, `three-destinations` and `habitat-and-deadwood` are `kind: 'read'` with no `check` key; the suite asserts the absence. **The dispatch's requirement that the lens, the Fell destination and the Habitat Tree be engine-checked is NOT met**: no check in `checks.js` reads the active lens, a Fell order's disposition or a Habitat designation, and `checks.js` is outside the fence. These steps advance on Continue only, so a player can skip them without doing anything.
- **D2 — Chapter 1's starter recipe.** Applied verbatim with Money on. Starting Chapter 3 replaces the current woodland (the runner's existing discard confirmation covers this).

## 3. Gate results (real output)

Node gates were run from `Z:\home\jer\Development\CCF-HP-Worktrees\CCF-Multi-2D-TutorialCh3-20261207\Tools\MultiRackSitkaP1Lab` after `cmd /c "net use Z: \\wsl.localhost\Ubuntu /persistent:no"`.

1. `wsl.exe -d Ubuntu -- bash -lc 'cd ~/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialCh3-20261207/Tools/MultiRackSitkaP1Lab && ~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release'`
   ```
   Build succeeded.
       0 Warning(s)
       0 Error(s)
   ```
2. `node build/2d-gate/module-graph.mjs` → `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` (exit 0)
3. `node tests/intro-three-page/check-intro-contract.mjs` → `INTRO-CONTRACT-SUMMARY checks=128 failed=0` (exit 0)
4. `node tests/tutorial-planting/chapter2.test.mjs` → `52 tutorial-planting assertions PASS` (exit 0)
5. `node tests/tutorial-ch3/chapter3.test.mjs` → `PASS chapter3: 18 assertion groups` (exit 0)
6. `node tests/encyclopedia/encyclopedia.test.mjs` → `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` (exit 0; Node's usual localStorage ExperimentalWarning on stderr)
7. `node tests/theme/theme.test.mjs` → `PASS 27 checks` (exit 0)
8. Hygiene: `git diff --check` exit 0; `sha256sum .p0ref/SitkaLab.Core.dll` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged); `git status --porcelain` before commit showed only the three fence paths above; `git ls-remote origin refs/heads/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched).

Skipped per packet: browser screenshot matrices, Edge suites, Core.Tests, `selftest.sh`, Unity.

### What the new suite covers

Lesson contract (id, schema, availability, title/blurb/intro, six ids in order, kinds); starter equals Chapter 1's; no `simplify`; lenses include harvesting and habitat; prompts ≤ 55; note/how/why present; no `SPEC-`/`TUT-`/`§`/URLs; no biodiversity-score claim (any "biodiversity/habitat/ecological score|points|rating|value" sentence must be a negation); real destination labels and the shared job/rate/floor; €12,000 / 40 hours / €2,500; 15–20% labelled as guidance; steps 1–3 have no check; steps 4–6 checkable, starter-bound and using only allowed ids; the step 4/5/6 specs evaluated through the real `evaluateCheck` on synthetic snapshots (positive and negative cases, including Money off, another woodland, unbound starter check, latched `quoteShown`, revision not moved, execution that felled nothing, before/at/after review year, History closed); registration (`lessonById`, `isStartable`, exactly once, immediately after Chapter 2, curriculum import, served by `MultiRoutes.cs` and embedded by `SitkaP1.Ui.csproj`, module imports nothing).

The suite mirrors the runner's private `bindCheck` (which injects `lesson.starter` into `woodlandIsStarter`) because it is not exported; if the runner's binding changes, the mirror must follow.

## 4. Honest gaps

- **Steps 1–3 are not engine-checked** (D1). Lens choice, destination choice and Habitat designation are taught but never verified.
- **Net cash is not gated.** Step 4's prompt says "covers contractor costs", but no check reads net cash; a plan that loses money still completes steps 4 and 5. The copy says the quote shows whether the plan pays and asks the player to read net cash before approving.
- **The 15–20% band is not gated** at step 5. Step 6 shows the existing `planExecution` progress (15% minimum display) but its check does not include `thinningReductionReached`, per the packet's check list.
- **The dispatch's `status: 'planned'` curriculum attribute does not exist** in this codebase. Startability is `availability === 'available'` plus a non-empty `steps` array; registration was completed by the lesson module itself. No parallel status system was invented.
- **Step 6 reads the review year from step 4's baseline** (`baselineFrom: 'propose-release'`, as the packet specified). The runner fills `reviewTargetYear` lazily only into the *current* step's own baseline, so step 4's baseline must receive it while step 4 is active. `api.js` sets `state.reviewPreview` from every overview payload, so this should happen within step 4's first frames, but it was not observed in a running page. If it ever stays null, step 6's year check fails closed (it cannot complete) rather than passing wrongly.
- **Leave as Deadwood availability.** The engine refuses Leave as Deadwood on a session without Stage 4 deadwood tracking. I did not confirm in a running page that the starter woodland has it; the copy offers the option without hedging.

## 5. Deviations from the packet (please review)

1. **Step 2 `showMe` is `{ pane: 'plan', lens: 'harvesting' }`, not `{ pane: 'tree' }`.** In the real UI the three destination buttons are on each Fell row in the Work Plan (`work-plan.js` `fellDispositionRow`), not in the Tree panel. The Tree panel's "Leave as fallen deadwood" option (`inspector.js`) belongs to the windthrow-salvage control, not to felling destinations, so the copy does not attribute that wording to the Tree panel. The runner's `onShowMeHow` supports `lens` and `pane` together.
2. **Keep for Own Use: "no haulage" omitted** (not confirmed in the engine; see §1).
3. Step 4 `showMe` is `{ pane: 'tree', focusId: 'crop-button' }` and steps 4–6 reuse Chapter 1's `explainId`s (`crop-tree`, `work-plan-gate`); step 5 uses `spotlight: 'workplan'`. All already exist and are used by Chapter 1.

## 6. What remains unverified

- No browser run, no rendered playthrough, no screenshot: the card text, lens bar limit, Show me how targets and starter creation have not been seen on screen.
- No engine-backed run of steps 4–6: checks were exercised only on synthetic snapshots.
- Copy length/layout on the Learn card and top bar not visually checked.
- No independent review yet (the reviewer owns the review branch).
