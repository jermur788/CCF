# Task 3 review: second-beech pin, Overlays, planting label, version label

Commit reviewed: `1125f3da38667e6e13856cbd3da765aeb0ebcd13`
Base: `6525504e99b14c849d888cc2d3aeabdc5e1431d3`

Independent read-only review. No product or test file was changed. The browser results below come from the reviewer's own scripts, using real clicks in headless Chromium at 1280x720 and 1920x1080 unless a row says otherwise. Page state was read to check results and never written.

## One-by-one

| Item | Result | Evidence |
| --- | --- | --- |
| 1a. Beech 1's square no longer advances the step | PASS | Order pending, approved and executed: the card stays on `pin-beech`. |
| 1b. Clear hint | PASS | "That square already has a tree planned or planted. Pick a second, empty square in dappled shade." When the plan is approved it also names Work Plan and Edit plan. |
| 1c. A good second square advances | PASS | Another square, the touching neighbour (7,5), a rack 2 square, and an empty square after execution all advance. |
| 1d. Different point in the same square | PASS | Beech planted 1.0 m off centre on both axes, pin at the centre: still held. |
| 1e. Another species | PASS | A planned or planted Sessile oak also holds the step. |
| 1f. Moving back, clearing, reload | PASS | Moving the pin back returns to the hint. Clearing returns to the ordinary text. Reload drops the pin, as before, and resumes at the ordinary step. |
| 1g. Removing beech 1 | PASS | With no beech left: `choose-planting`. With beech 2 under the pin: the hint shows. |
| 1h. Nobody gets stuck | PASS | Played on from the executed case to two living beech, Year 12 and Stage 4. The no-3D route passed in the supplied driver. |
| 1i. Square identity against the engine | PASS | All 256 engine cells (128 per rack) map to the same column and row as the JS calculation. Both use floor(x / cell size) and floor(z / cell size), as in `Phase2Annual.Locator`. |
| 2a. Overlays switches visible and clickable | PASS | Both switches were unclipped, topmost and toggled in Stages 1, 3 and 4 and a paused lesson (free play) at both sizes. Stage 2 was checked at 1280 only. |
| 2b. Taller box covers a needed control | PASS | No overlap with the lesson card, side panel, lens bar, map tools, Walk button or Advance. It covers some ground squares while open. Its close button works. |
| 3. Young-tree label | PASS | Shows "Planted" and "Year 9" in the sapling panel. |
| 4a. Short version label | PASS | `v0.9` on the opening page and the loading screen. Measured on the opening page: no overlap, and the loading block does not move when the label is added. |
| 4b. No long build string visible in `Tools/` | PASS | None in the Stand Map page or launcher source. Remaining matches are build scripts, their documents and tests, not screens. |
| 4c. Unity handoff accurate | PASS | The three display lines (148, 118, 142), log line 45 and verification lines 517 and 823 all match the source. It says Unity is unchanged and untested. No commit claims otherwise. |
| Scope | PASS | Eight files, all in `src/Ui` or `tests` of the lab. No Stage 1 or 2 card prose changed. No forestry maths added in JS, only a grid lookup. |
| Names or host paths | PASS | None in the diff or commit messages. |
| Real route | PASS | Everything is reachable through ordinary controls. |

## Gates run on this commit

| Gate | Result |
| --- | --- |
| Release build of `MultiRackSitkaP1Lab.sln`, SDK 8.0.133 | 0 warnings, 0 errors |
| `module-graph.mjs` | PASS, 63 modules |
| `golden.mjs` | PASS, Year 8 |
| `stage3-two-beech.mjs` at 1280, and also at 1920 | PASS, 0 console or page errors |

## Do the new checks fail on the old behaviour?

Yes. A scratch copy of the two-beech driver was run with only the matching base UI file or files served in place of the new ones.

| Base behaviour restored | Result |
| --- | --- |
| Pin check and hint | Fails: step is `plant-beech` |
| Overlays height | Fails: Crop switch clipped at 1280, Habitat switch clipped at 1920 |
| Planting label | Fails: "for Year 9" |
| Version label | Fails: label absent |

The edited `stages.test.mjs` fixture is not weakened. It now needs a planned tree and a pin in the next square.

## Findings

No blocking findings.

**NOTE 1. Two beech can still share one square through the Stand Map's Plant tool.** Queue a beech 1 m to one side of a square's centre, then another 1 m to the other side. The engine accepts both (minimum spacing is 0.5 m) and the lesson moves to the review step. This was already so at the base, is valid in the engine, and is outside the pin requirement. A later lesson change could ask for two different squares.

**NOTE 2. The glow points at "Clear pin" while the hint asks for another square.** With the occupied square selected, the highlighted button is Clear pin. Pressing it is harmless and returns to the ordinary instructions.

**NOTE 3. One unexplained intermittent failure in the new Overlays check.** In one of ten runs that reached it, `aria-pressed` read `false` straight after a switch was clicked. That run had only the old planting label restored, which does not touch the switches. Six instrumented repeats and every other run passed, so the cause is unknown. It gives a false failure, not a false pass. If it returns, record which switch failed and whether the panel was closing.

## Not verified

- Unity, the native launcher window and a real 3D walk. The supplied driver stands in for the desktop host and uses the real bridge API.
- The Stage 2 Overlays box at 1920. The removed CSS rule applied only to Stage 3.
- Label overlap on the loading screen itself was not measured. Its label was seen visible there and it shares the opening page's layout.
- Free play was checked by pausing the lesson, not with a Woodland Builder stand.
- The saves, bridge and 31 node tests were accepted from the supplied results and not repeated.

APPROVED
