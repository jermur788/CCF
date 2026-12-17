# Accepted risk: fullscreen launcher window size after a rare crash sequence

Recorded by the coordinator on 2026-12-17.

**This is not an approval.** Both independent reviews ended `INTEGRATION DECISION: NEEDS CHANGES`. After the second review the owner chose to push both branches with the remaining blocker recorded as an accepted risk. Nothing has been merged or packaged.

- Feature branch `feat/ccf-unified-launcher-unified-fullscreen-20261217` at `c7dab247f2c1fe632946fa9e4f7b78a78538d004`
- Code commit `86c4c366dbc61867914d26a61f6effabcc4f6a05`
- Base `3e21549c69e2981cefd28b75fbbf6c772e3b0b15`
- First review `681abf95e0a4244a18abcad0e6168e39022c8cf3`. Its blocking finding was repaired and passed retesting.
- Second review `d1c70eb071c0ce831e0a21152d78c80ebfbe8f27`. Its blocking finding is the accepted risk below.

## The accepted risk

The launcher can return as a normal, bordered window at full monitor size, with its bottom edge behind the taskbar. The wrong size remains after the map is reopened. The reviewer reproduced it four times. It needs all of these together:

1. A walk starts from a normal window, not fullscreen.
2. During the walk, the player returns to the launcher, presses F11, then Alt+F4, and leaves the close prompt open.
3. The map server stops while that prompt is open.
4. The 3D player then exits in the background.

The finding concerns window size and position. The review reported no effect on saved games. Full steps and the suggested repair are in `UNIFIED-FULLSCREEN-REREVIEW.md`.

## Also known, not blocking

If the 3D player crashes while the close prompt is open, the prompt can ignore keys until it is clicked. The earlier build did the same.

## Roles

| Role | Model | Effort | Result |
|---|---|---|---|
| Build and repair | Claude Opus 5.5 | high | done |
| First review | GPT-6.3 Astra | high | needs changes |
| Second review, fresh agent | GPT-6.3 Astra | high | needs changes |
