# Scenario 1 · Woodland Map · final repair re-review

27 December 2026. Reviewer: Claude Opus 5.6, medium, standard speed. Read-only for the product.

| Item | Value |
| --- | --- |
| Reviewed feature | `feat/multi-2d-s1-unified-and-fixes-20261227` at `e520b3b5e3d8844eaf56c75f8ec50ce4686693c8` |
| Earlier review | `6bf620726e18216b6eb9f35ee6caebef48c394bd`, NEEDS CHANGES on `4a99d4a875cd4133941de73152d7f36b315bb4bb` |
| Base | `integration/2d-sim` at `6e384710b52ad6c2fbfb4bd8a9439b51290304a3` |
| Context | `3049c4cbc3661005c29057d7b54c136ed4a8d854` |

## Result

The repair fixes F1, F3, P1 and the main save and load route in F2. No blocker remains. One moderate gap remains: a woodland saved through the Woodland Builder's **Save, Then Create** button still loses its earlier readings. It needs a small follow-up and does not justify holding this branch.

| Finding | Result |
| --- | --- |
| F1 · Refused actions show nothing | Fixed |
| F2 · Save and load removes Then vs. Now | Fixed for Saved Woodlands and a fresh process. R1 below remains |
| F3 · Replay can drop an earned unlock | Fixed |
| P1 · Cancellation punctuation, 720p traits | Fixed |

## Remaining finding

### R1 · Moderate, not blocking · Save, Then Create does not keep the lesson readings

**Repro.** 1280 × 720. Reach Year 4 in Stage 2 and mark one new Crop Tree, so there is unsaved progress. Open the Starting Menu, then Woodland Builder. Create a woodland and choose Save, Then Create. Load the new `before-builder-…` save and choose Continue Scenario 1. Select R1-99 and open History. Then mark another suggested Crop Tree.

- **Expected.** The same behaviour as a woodland saved through Saved Woodlands.
- **Actual.** R1-99 and R1-15 say “No earlier reading for this tree”. History says “This comparison belongs to another woodland”, which is untrue. The follow-up limit restarts, so a second new Crop Tree is accepted (5 to 6 marks).
- **Impact.** That save loses the Stage 2 comparison and its one-tree limit. The woodland, progress and other saves are safe, and the player can finish. An ordinary save of the same stand still showed its readings afterwards.
- **Why it does not block.** The player must leave an unfinished Scenario 1 for the builder with unsaved work. The builder is open that early only because `DEMO1_BUILDER_TESTING_UNLOCK` is on. No incorrect figures are shown.
- **Where.** `onDemo1SaveThenCreate` in `dialogs/woodland.js` calls the save route but not `hooks.lessonSaved`, which `onSave` in `dialogs/saves.js` does. Calling it with the view and the returned save should be enough. Add this route to the browser test.

## What I rechecked

**F1.** At both sizes, I clicked Advance Year on the first card, with approved work at Year 0, and during Stage 2. I also tried a second new Crop Tree. Each showed a notice on the map with a usable next step, matching the announcement. The year and plan did not change and no dialog opened. Approved work asks the player to execute or cancel. Draft work asks them to approve and execute, or clear it. The Year 4 card now gives the approved-work advice too. For draft work, Skip, the menu increment and a confirmation overtaken by new work, I relied on source, the implementer's assertions and selected captures.

**F2.** At both sizes, all four Crop Trees kept their diameter and crown readings after a real save and load. R1-99 stayed at 26.20 → 28.09 cm and 2.036 → 2.099 m. The session identity changed, as intended.

- **History and selection.** History keeps the Crop Tree captured in the first thinning, here R1-99. Selecting R1-15 changed only the Tree panel. The two panels may correctly show different trees, including after marks return as a batch.
- **Rollback.** I loaded a Year 0 save made before R1-15 was marked, then grew that stand to Year 4. R1-99 kept its valid reading. R1-15 correctly had none, although its reading from the other timeline was still stored.
- **Limit.** A second new Crop Tree was refused after load.
- **Fresh process and replaced save.** The implementer's launcher run restarts the server with a new private view and keeps R1-99 in both panels. A replaced slot at the same seed and year shows no borrowed readings. I inspected these tests and the fresh-process capture but did not rerun them.
- **Source.** A link needs the exact slot, checksum, year, experiment and manifest. Engine commands still use the current session.

**F3.** My earlier replay probe, unchanged, now finds the earned unlock at the menu before Replay and again after progress is cleared. The implementer's checks also cover both keys. An incomplete course with only the old Stage 4 completed earns nothing.

**P1.** The source and the implementer's live assertion confirm the full stop. The 720p captures keep “Crown” and its class together.

**Collateral.** I found no regression. The 720p and 1080p captures keep the five competitors, actions and measurements visible, with one line per order. The notice does not cover the guide or Tree panel. The repair changes 14 files, all inside the allowed paths. Core, Unity files, packages and dependencies are untouched.

## Evidence

My runs used the exact commit's existing Release build, fresh disposable servers and temporary profiles:

- `recheck.mjs`: passed at 1280 × 720 and 1920 × 1080 with no page or console errors.
- `rollback.mjs` and `builder.mjs`: completed at 1280 × 720 with no page or console errors. The second reproduces R1.
- The previous `replay.mjs`: unlock kept.
- Two targeted JavaScript test files: 56 passed, 0 failed. The module graph passed with 55 modules.
- All 191 supplied checksums matched. `git diff --check` was clean. The read-only reference DLL still has SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

Some early probe runs stopped on mistakes in my script: a wrong button selector, a save list read too early, and no unsaved change before opening the builder. Their logs are kept and named accordingly. None was a product failure.

Evidence is in Files CCF under `Verification/s1-unified-20261227/review-2d-recheck`, with `SHA256SUMS`. For R1, start with `1280-builder-04-builder-save-resumed.png` and `builder.log`.

I relied on the recorded results for this commit: Release UI and launcher builds with 0 warnings and errors, 138 JavaScript passes, ten old progress checkpoints, 618 browser and launcher checks, and 160 screenshots. I inspected five of those screenshots.

## Limits

- No native Unity player or Windows WebView ran. On-foot visuals and input remain for integration.
- I did not replay Stages 3 and 4. The repair changes shared time and save code there, and I relied on the implementer's complete routes.
- Older saves made before this repair have no link, so they cannot show verified earlier readings. The handoff states this.
- This was a review of the repair, not a second full audit.

INTEGRATION DECISION: APPROVED
