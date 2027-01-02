# Task 1 review: Year 8 save revision and bridge checkpoint routes

Reviewed commit: `00c65643f06f47c67a8229104c4cc6e83ab177de`. Base: `0b49097d8e5391c0c8d6a8650af459515c7aa24b`.
Independent review on a different model family from the builder. Headless only; no Unity player was run.

## Result in short

Batch pruning added one revision for a whole batch, while the save check counts every prune order. The fix adds one per order. Both save routes now work at Year 8 and both files reload. The save check itself is unchanged. I found no other path that leaves the revision too low.

**The owner's exact figures (14 against 133) are still not reproduced or explained.** See "The owner's numbers".

## Checks

| # | Item | How verified | Result |
| --- | --- | --- | --- |
| 1 | Revision fix is correct | Read the diff and every command that changes the plan; random tests below | PASS |
| 2 | Save check not weakened | No diff in `src/Core/Phase1`, `src/Core/Saves` or `src/Ui` | PASS |
| 3 | Too-low revisions still refused | 248 probes on random states, at the exact minimum and one below. Every minimum accepted, every one-below refused | PASS |
| 4 | Changed Core tests are honest | Read. `n > 1` is stricter than `n > 0`; `+3` and `+n` are exact; a stale-fence refusal and a one-below refusal were added. Builder's 661/661 log inspected, not fully rerun | PASS |
| 5 | Changed save-continuity driver is honest | Read, then rerun at 1280: 94/94. A scratch copy expecting 17 orders instead of 16 failed at that line after 84 checks. The 1920 run was inspected in the builder's log only | PASS |
| 6 | Save current forest at Year 8 | My own replay through the real server: bridge marks, Extend Treatment, batch prune (14, then 4), approve, execute, skips to Years 4 and 8 | VERIFIED (real path), revision 92 |
| 7 | Save Current Stand as My Stage 3 Checkpoint at Year 8 | Same replay, checkpoint endpoint | VERIFIED (real path), revision 92 |
| 8 | Both files reload | Each loaded after starting a new woodland. Revision, areas, events and annual history identical | VERIFIED (real path) |
| 9 | Same sequence fails on the base | Same script on a base build: both routes refused, "76 is at least 89" | VERIFIED (real path) |
| 10 | Builder's new endpoint test detects the bug | Run on both builds: passes on the fix; fails on the base with "27 is at least 28" | PASS |
| 11 | Three checkpoint routes are real endpoints | Registered in `MultiRoutes.cs`; save, load and recover all called by the endpoint test | VERIFIED (real path) |
| 12 | Bridge route list | `-- --bridge` rerun: 859 checks, 47 guarded write routes. The builder's base log fails naming exactly these three routes | PASS |
| 13 | Other causes of a low revision | Random tests and code reading below | None found |
| 14 | Files inside the allowed set | One Core file, four test files, one handoff note | PASS |

Items 6 to 9 used the real endpoints, not clicks. The browser driver in item 5 uses the real Stand Map controls, with the 3D player simulated.

## Random tests

**In-process engine test.** Saves after every successful command. It also checks that no command raises the minimum by more than it raises the revision, so an undercount shows even when spare revisions would hide it.

| Woodland | Money | Seeds | Commands | Saves | Loads | Largest batch | SaveInconsistent |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Scenario 1 starter, 2 racks | off | 1000-1010 | 3,707 | 2,839 | 126 | 49 | 0 |
| Scenario 1 starter, 2 racks | off | 3000-3005 | 1,592 | 1,244 | 48 | 33 | 0 |
| Scenario 1 starter, 2 racks | on | 2000-2011 | 3,939 | 2,841 | 132 | 32 | 0 |
| 0.64 ha preset, 5 racks, storms on | on | 1000-1002 | 1,082 | 875 | 24 | 113 | 0 |
| 0.64 ha preset, 5 racks | off | 2000-2002 | 725 | 599 | 16 | 43 | 0 |
| Scenario 2 hillside, storms on | on | 1000-1003 | 1,406 | 992 | 37 | 28 | 0 |
| Woodland Builder, 4 racks | off | 2000-2001 | 580 | 481 | 17 | 21 | 0 |
| **Total** | | | **13,031** | **9,871** | **400** | | **0** |

Runs are time-limited, so the last seed of each is partial. The same test on the base gave 11 refusals in about 25 seconds per woodland (7, 1 and 3). Every undercount it listed was a batch prune.

**Real server test.** Eight runs of 45 to 55 seconds on separate free ports, saving after each action that changed the woodland. Some actions send several commands.

| Woodland | Money | Seed | Commands | Accepted | Saves | SaveInconsistent |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Scenario 1 starter | off | 101 | 239 | 175 | 115 | 0 |
| Scenario 1 starter | on | 102 | 141 | 111 | 75 | 0 |
| 5 racks, storms on | on | 103 | 84 | 64 | 39 | 0 |
| Scenario 2 hillside | on | 104 | 103 | 80 | 55 | 0 |
| 5 racks | off | 105 | 67 | 48 | 29 | 0 |
| Scenario 1 Replica | off | 106 | 154 | 120 | 84 | 0 |
| Scenario 1 starter from Year 8 | off at start | 201 | 117 | 86 | 65 | 0 |
| Scenario 1 starter from Year 8 | off at start | 202 | 132 | 92 | 68 | 0 |
| **Total** | | | **1,037** | **776** | **530** | **0** |

Seeds 201 and 202 also made 18 checkpoint saves and 10 checkpoint loads and switched the Money session once each. Seed 101 on the base was refused at command 10 (6 against 9), straight after a batch prune.

**Covered by successful commands:** Crop and Habitat marks on and off, fell, prune, batch prune, clear, plant, shelter, spot clear, removals, Quick-Mark, Extend Treatment, bridge marks and planting, extraction rack stage and returns, felling destinations, work executors, discard, approve, cancel, execute, one-year advance with consent, single and two-cycle skips, save, load, checkpoint save and load, new woodland.

**Not covered by a successful command:** windthrow salvage, survey inspection load and exit, built-in MA-1 woodlands, other species presets, hand-drawn custom woodlands and the Unity player. By reading only, each salvage change adds one revision and the save check does not count salvage orders separately.

## Session, load and checkpoint paths

By reading, supported by 400 in-process loads and the server loads: every load restores the saved revision together with the history it counts. Turning a saved approval back into a draft never raises the minimum above the revision. A new woodland starts both at zero. Checkpoint load uses the same restore code. None of these can carry one woodland's history with another's revision.

## The owner's numbers

Batch pruning on the base cannot produce 14 against 133. It can prune only marked Crop Trees, and each mark costs a revision. With 14 revisions in total, the shortfall stays far below 119. No command on the base or the fix gave those figures.

One historical lead, not tested: before `01570e2a6` (2026-12-18), Quick-Mark added one revision for a whole selection. A build from that period could show a large gap. Nothing shows that the owner used one. The build version and the save folder from that session would settle it.

## Findings

No blocking findings.

1. **Note, open question.** The owner's 14 against 133 is unexplained. Tell the owner that a real cause of this message is fixed, but that their exact session was not reproduced. If it returns, record the build and the steps.
2. **Note, coverage.** The suite has no general test that every command raises the revision by at least as much as the minimum. Batch prune, Quick-Mark and extraction racks each needed the same rule separately, so one shared test would protect future batch commands.

APPROVED
