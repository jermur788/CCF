# Playtest tutorial polish (Lane C): handoff

**Status:** independently approved, not combined. The owner decides when to combine.

- Feature branch: `feat/multi-2d-playtest-tutorial-polish-20261217`
- Final commit: `f0b8ca059039cfa524544a381718bacf19e6ab1e`
- Base: `4e9f838d7fa9c87baae062227ccb6517e4b80547` (`integration/2d-sim`)
- Review branch (documents only): `review/multi-2d-playtest-tutorial-polish-20261217`

## What changed

Five files, all under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/`: `checks.js`, `curriculum.js`, `runner.js`, `lessons/01-reading-releasing.js` and `lessons/02-next-generation.js`.

- **Stage 1 (13 steps):** Rack 1 is described as already active, and selecting a tree opens the Tree tab. The wolf tree is explained in plain words. The Habitat Tree step names H and the button, and highlights the button. A new optional pruning step sits between Extend Treatment and approval. The Year 4 step highlights only the small arrow beside Advance Year.
- **Stage 2 (5 steps):** opens with a growth check on one or two Crop Trees and explains why the candidate switches start off. They are reset on every rack when Stage 2 starts or resumes on its first card. The second thinning explains the candidate guide. The top-right Work Plan button is not highlighted while marking remains.
- **Stage 3 (8 steps):** opens with the History check-in. "Cell" became planting patch or ground square, except in the on-screen button name Inspect Cell. The Select Tree icon is highlighted for the young-tree inspection.
- **Saved progress:** older saves keep their completed steps and release starting point.

For steps where `main.js` would highlight a different control, the runner gives the card a presentation ID such as `guided-crop` in `data-tutorial-step`. The real step ID is in `data-tutorial-step-id`. Browser test scripts that wait for the old value on those steps need the new attribute.

## Checks on the final commit

| Check | Result |
|---|---|
| Release build, SDK 8.0.133 | 0 warnings, 0 errors |
| `module-graph.mjs` | PASS, 48 modules, 1 script tag |
| Step counts, IDs, wording and 28 saved-progress cases | PASS |
| Stage 2 switch cases and later-step resume, real Chromium | PASS (builder and reviewer separately) |
| Whitespace, file scope, pinned DLL SHA-256, protected ports | PASS |

The full highlight journeys, with and without pruning, passed in real Chromium on `071b8643`. The final commit changes only the Stage 2 switch reset.

## Known failing tests: owner decision

Nine Node test files passed on the base and fail here because they expect the old wording, step order or highlight code. The owner chose to update them in one pass after the playtest lanes are combined. Copies with only those expectations updated all pass.

`playtest-ch1-ch2-fixes/fixes`, `stage1-playtest-polish/stage1-polish`, `tutorial-planting/chapter2`, `tutorial-s1-50yr/stages`, `wave3-stage1-tutorial/wave3`, `wave4-stage1-fixes/wave4`, `encyclopedia/encyclopedia`, `time-safety-shortcuts/time-safety-shortcuts`, `wave2-stand-inspection/wave2-stand-inspection`

## Parked

- **Already in the base (N5):** Edit plan after approval can leave Stage 1's "Review, Approve & Execute" waiting. Marking and executing another Rack 1 rival is the expected way out. Parked by the owner.
- **Already in the base, by code reading:** opening Stage 2 before finishing Stage 1 can skip the second-thinning cards, because Stage 1's thinning counts towards Stage 2.
- **Small notes N3, N4 and N6** are described in the review files.

## Combining

`integration/2d-sim` had moved to `89915b14483461dfb07e6963afe0bee3b9a05324` when this was published. Trial merges with it, and with `feat/multi-2d-playtest-panels-controls-20261217`, had no conflicts. The combined result has not been built or played. After combining, check the Year 4 step and the Extend step, where the lanes meet on screen.

## Not tested

Full play through Stages 4 and 5, woodland save and load mid-step, a real screen reader, other browsers, Core.Tests, Phase1Save.Tests, the self-test, the full gate and Unity.

## Models

Build and both repairs: GPT-6.3 Astra, high. Three separate read-only reviews: Claude Opus 5.5, high. The first two reviews returned NEEDS CHANGES on earlier commits. `INDEPENDENT-REVIEW.md` is the decision on the final commit.

## INTEGRATION DECISION

Quoted from `INDEPENDENT-REVIEW.md`, for `f0b8ca059039cfa524544a381718bacf19e6ab1e`:

> Both remaining B1 routes are closed and no new problem was found.
>
> APPROVED
