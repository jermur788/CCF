# Welcome card painting fix

Local branch `feat/unity-3d-welcome-paint-fix-20270101` starts at `cca0554eee699f67b1ed61631039c7e1a173ba77`. Code and player use `3bd2b7b523917f3bab217c9f6d182cc4c62cc77e`. Review, integration and owner acceptance remain open.

`RackStand` ignores can commands, wheel input and paint gestures while the welcome card is open, including the frame that dismisses it. `RackWalkHud` disables the selectors through that frame so a held press cannot click on release. No number keys select cans. The tablet has no independent paint path. No wording changes.

## Reproduction and verification

- The earlier player at `4db2a34` has the same Assets, Packages and ProjectSettings as the base. C then left-click marked R1-68 and Enter skipped to its rival card. The regression test failed at `2392f1c69` with a Crop Tree. It queues real Input System events through UpdateHud, supplying focus and cursor lock because batch EditMode lacks a focused game window.
- Unity 6000.6.0f1 compiled with zero errors. All three assemblies matched the previous 272 normalized warnings exactly. EditMode passed 520/520 in the same 12 classes, including both new Enter cases in `RackFirstWalkTests.WelcomeIgnoresPaintUntilTheFrameAfterEnter`. Full PlayMode passed 20/20. XML comparison found no missing or skipped cases. Restored only the known OakBarkMossy material diff after matching it byte for byte.
- Fresh Scenario 1 through the Stand Map bridge, Linux x64 at 1280 × 720 on private nested displays. C then left-click left all 246 trees unmarked and no can selected. Enter showed “Keep R1-99 for timber”. Walking to R1-99, E, C and left-click marked only R1-99. Also checked H, X, both wheel directions, right-click, HUD cycling, tablet, pause/resume and all three buttons. Holding a button through Enter selected nothing. A new click and scroll worked. Two interrupted captures were repeated successfully. Both complete runs exited 0 and all player logs had zero exceptions.
- No separate native free walk, planting, later-stage, launcher, persistence, other resolution or Windows run. Same-frame key combinations were tested in EditMode.

## Local delivery

Under `~/ccf-scratch/welcome-paint-fix-20270101/` see `logs/red5/`, `logs/final/`, `logs/audit-tests`, `logs/check-player` and `logs/package-after`. Screenshots and snapshots are in `evidence/check-720-paint/` (especially `2-clicked.png`, `3-after-enter.png`, `7-painted.png`) and `evidence/check-720-controls/`.

`build/CCF-S1-20270101-L01-3bd2b7b-Linux-x64/` passed the standard Linux builder checks. All six required art files matched despite the existing overall art-pack checksum difference. All 187 manifest entries matched after play. Whole-package SHA-256 stayed `5537b659e8598d6ea8e08f42f8d762d1da8a5eb3ad4c83871d260ed4309a8367`.
