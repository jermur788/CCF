# Independent review: no hidden painting behind the welcome card

Reviewed: base `cca0554eee699f67b1ed61631039c7e1a173ba77`, code `3bd2b7b523917f3bab217c9f6d182cc4c62cc77e`, tip `c2d59b4f329233b9ba4b99a5d6f369e22287931b` (adds only HANDOFF.md; Assets, Packages and ProjectSettings are identical to the code commit).

## Results

- **Scope:** three files under `Assets/ForestPrototype/` and the handoff. No wording changes, personal names or absolute host paths. All three commits carry `Executed-By`.
- **Compile:** Unity reported 0 errors. Separate compiles of base and code each gave the same 272 normalised warnings, so 0 new.
- **Tests, my own run at the tip:** EditMode 520/520 in the 12 affected classes, PlayMode 20/20, none skipped. The builder's raw result files show the same counts for the code commit.
- **Base behaviour:** the builder's raw result at `2392f1c69` (test present, guards absent) fails because C then left-click leaves a Crop Tree. I read that result. The first break below reproduces the same failure.
- **Player:** whole-package SHA-256 `5537b659e8598d6ea8e08f42f8d762d1da8a5eb3ad4c83871d260ed4309a8367` before and after play. File sizes and times also unchanged.

### Can the new test pass when the fix is broken?

It queues real Input System keyboard and mouse events through `RackStand.UpdateHud`. Focus and cursor lock are supplied by the test. I overlaid a broken `RackStand.cs` that only the test process could see; the worktree was never edited. Both test cases failed for every break:

| Break | Failure seen |
|---|---|
| Paint guard removed | Crop Tree marked behind the card |
| Scroll guard removed | Blue can selected |
| Can button command guard removed | Blue can selected |
| Card dismissed before input is read | Enter frame skips to the rival step, or selects the white can |

### Delivered player

Private nested display, private settings and saves, real Stand Map bridge, real X11 key and mouse events. Marks were read back from the bridge.

| Run | Result |
|---|---|
| Fresh Scenario 1, 1280x720 | Every check passed |
| Fresh Scenario 1, 1920x1080 | Every check passed |
| Press held on a can button through Enter, 1280x720 | Nothing selected on release; a fresh click then worked |
| Scenario 1 with R1-99 already marked, so no welcome card | C, scroll, can button, paint and right-click clear worked |
| Free walk | Same controls worked |

All five exited 0 with 0 exceptions in `Player.log`.

## Requirements

| Requirement | Result |
|---|---|
| C, H, X, scroll and number keys choose no can | Met. Number keys have no can binding |
| Left spray and right clear do nothing | Met, 0 marks |
| On-screen can buttons with the V cursor | Met. They are also greyed out |
| Tablet open then closed; pause and resume | Met. Card stays, nothing carries over |
| Enter shows the R1-99 card, not a later one | Met at both sizes |
| Nothing from the card or Enter frame acts later | Met: held mouse in the player, same-frame Enter plus click, scroll and H in EditMode |
| C, scroll and painting work at once afterwards | Met. Only R1-99 was marked |
| Walks without the card and free walks unchanged | Met |
| No wording changes | Met |
| 0 errors, 0 new warnings | Met |

## Findings

No blocking findings.

1. **Note: the HUD guard has no automated test.** The new test uses a stand-in screen, so it cannot notice removal of the `selectors.SetEnabled` line in `RackWalkHud.cs`. To check by hand: with the card open press V, hold the mouse on a can button, press Enter, release. The delivered player behaves correctly.

## Not tested

Planting, later stages, Windows, the launcher, save and reload, and window switching with the card open. I did not repeat HUD mode cycling; the builder's player run covers it. I did not run the old player.

## Evidence

Screenshots are in `~/ccf-scratch/welcome-paint-fix-20270101-review/shots/`, especially `720-card-02-after-keys.png`, `720-card-08-after-enter.png`, `720-card-11-painted.png` and the matching `1080-card-*` files. Logs and raw results are in `logs/` beside them, player logs in `evidence/`. The warm worktree is clean on its feature branch.

APPROVED
