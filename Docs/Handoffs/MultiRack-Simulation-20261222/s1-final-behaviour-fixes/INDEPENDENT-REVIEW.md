# Wave 1 independent review

Reviewed `feat/multi-2d-s1-final-behaviour-fixes-20261222` at `597871da7a5b84985a3f5d8b2c2dfcbbfde0b263` against `1f5ede769b5aac1eb7f69f2217bfecd1bb01cb40` on `origin/integration/2d-sim`. Reviewer was Codex GPT-6.3-astra with medium effort in a separate worktree. This covers G2 behaviour and G3 test integrity. Integration and owner acceptance remain separate.

No blocking findings. All eight changed files are in scope. Both target tests are byte-for-byte unchanged. I found no personal names, email addresses or home paths in the added lines. Whitespace checks passed. The ignored read-only P0 DLL retained SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Independent runs

From `Tools/MultiRackSitkaP1Lab` with .NET 8.0.133 and headless Chromium on Linux, I ran the following on the reviewed commit.

| Check | Result |
| --- | --- |
| Release builds for UI and save-continuity LauncherHost | Both passed with 0 warnings and 0 errors |
| Module graph | 48 modules, reachable and acyclic |
| Wave 2 stand inspection | 21 passed including S2 |
| Wave 3 Stage 1 tutorial | 7 passed including the History regression, 1 skipped for the supplied SVG originals |
| History progress, 50-year stages and encyclopedia | 6 tests, 24 stage checks and 30 encyclopedia checks passed |
| Final behaviour driver at 1280 × 720 | 49 passed, 0 failed |
| Flow A at 1920 and 1280 with browser and bridge | 4 passed, 0 failed |

I used additional in-memory Playwright probes against the Release server without editing tracked tests. On both Rack 1 cards I repeated right-click and keyboard marks, removed both designations through the Tree panel, and restored Habitat with H. New Crop marks left pending orders unchanged. Repeats kept marks and revision stable. The eight Rack 1 rivals were drafted separately. At Execute, all 16 felled IDs matched the planned IDs across both racks and none was retained.

On `draft-review` all eight toggle checks passed. For free play I used the Scenario 1 replica with the session-only builder unlock. All eight toggle checks and the browser error check passed. Each pair of C, H or corresponding right-clicks changed the designation then restored it without changing pending orders. The extended guided run passed 63 checks before an extra attempt to open the replica on the still-locked Stage 2 profile timed out. The separate unlocked run above covered that path. I stopped the remaining Node process after its browser and server had closed. No review server remains.

The launcher driver reopens a private view with stored preferences. Desktop ManagementView cancels navigation reloads. I also ran actual browser reloads in a plain context seeded once with unfinished progress. History remained pending after reload. Continue without ever opening the drawer moved to `growthResponse`, which survived another reload. Reopening the launcher view and restarting the server then loading the woodland worked on both sides of Continue. Older entries at `advance1`, at `growthResponse` and after Stage 1 completion landed correctly. Two additional browser cases with null or obsolete active IDs plus duplicate and non-string completed IDs recovered to unfinished History. All 16 Node combinations of old/current IDs, clean/noisy lists and four progression points passed load, migration and repeat migration.

## Test integrity

The stages test still enumerates every read card and evaluates every action. Moving History to the read list accounts for the change from 25 actions to 24. The test now pins the card between its neighbours and excludes the drawer check. Flow A still requires the comparison data, correct years and progression. It also checks the tip and waits for Continue before expecting the next card. The continuity diff only exports two helpers. No existing check was weakened relative to the approved behaviour.

The new driver checks real marks and stored completion independently of the messages and visible cards. It records a failure before repairing a missing mark. A toggle regression changes the mark or revision, and premature advancement fails the open-card and saved-progress checks. I did not repeat the builder’s base comparison.

## Non-blocking findings

1. **Note — shortcuts wording.** Open the shortcuts guide on either Rack 1 marking card and read the Right-click row. It says C and H always toggle. Repeat either key on a retained tree and the mark correctly stays. Mention the two exceptions and direct players to the Tree tab for removal. The repeat announcement already gives that advice to screen-reader users.
2. **Note — execution check wording.** In `drive-final-behaviour.mjs`, substitute another unretained tree for a planned rival in the observed list while keeping its length. The count and exclusion check would still pass. It covers the required protection of retained trees. Comparing sorted ID lists would also support the stronger claim about exactly which rivals were felled. My independent comparison passed.
3. **Note — inconsistent manual data.** Give `migrateLessonEntry` an unfinished entry with `historyOpen` both active and already completed and `growthResponse` still outstanding. It leaves History active. I found no normal writer of this contradiction. Continue records completion and selects the next step before persisting a single snapshot. This synthetic input does not justify blocking the change.

## Limits

I did not run native Windows WebView2, the actual Unity walk, packaged builds, the full Node sweep or the full save-continuity suite. The opening walk used bridge requests and a simulated player. Save and Load used the same profile. Tutorial progress is held in preferences, so these checks do not establish portability of that progress with a slot alone.

APPROVED
