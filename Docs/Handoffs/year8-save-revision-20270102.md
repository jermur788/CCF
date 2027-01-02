# Scenario 1 Year 8 save revision

Base `0b49097d8`. The real HTTP replay starts the guided recipe, sends marks through the bridge, extends from Rack 1 to Rack 2, approves and executes twice, and skips to Years 4 and 8. No Unity player was used.

| Command | Base increment | Fixed increment |
| --- | ---: | ---: |
| Bridge marks in Years 0 and 4 | 9, 2 | 9, 2 |
| Rack 2 Habitat Tree | 1 | 1 |
| Extend Treatment in Years 0 and 4 | 8, 2 | 8, 2 |
| Four Year 0 prune orders | 1 | 4 |
| Each approval and execution | 1 | 1 |
| Each skip without cancelled work or lost marks | 0 | 0 |

Both saves failed at 27. The minimum of 28 covers ten retained Crop Trees, ten fells, four prunes and four plan transitions. The two habitat marks explain why only one missing revision surfaced. Omitting pruning saved at 26. Both fixed saves reload at 30 with identical payloads and feature blocks. Both valid pre-fix files at 29, made with an extra mark and unmark, also round-trip.

The reported 14 versus 133 remains unexplained. This starter has no initial Crop Trees. Each costs a revision and a batch can prune only marked trees. The five-year interval prevents a second lift of the same tree at Year 4. Revision 14 cannot conceal 119 extra prunes in these two cycles.

Core still publishes once and counts each new order. Three queued prunes move 6 to 9, ten move 10 to 20, and a one-step understatement fails validation. Quote costs, time, save format and validator are unchanged. Extraction racks, rack returns, Quick-Mark and draft discard already count individual changes. Bridge and Extend Treatment call individual commands, as do planting, clearing and mark edits. Salvage changes one choice. Approval, execution and cancellation count once per plan.

The bridge inventory missed checkpoint save, load and recovery. Adding all three gave 859 checks. The base continuity driver stalled after 84 checks because the Approve order count moved to the accessible label. The driver now checks that exact count there. The headless Stand Map golden path and bridge replay cover different choices. Evidence is under `~/ccf-scratch/shift-2d-20270102-evidence/task1/`. Independent review and integration remain with the coordinator.
