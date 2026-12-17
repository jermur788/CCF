# Independent G2 review of the fullscreen repair

Reviewed `feat/ccf-unified-launcher-unified-fullscreen-20261217` at `c7dab247f2c1fe632946fa9e4f7b78a78538d004` on 2026-12-17. Code commit `86c4c366dbc61867914d26a61f6effabcc4f6a05`. Context and original base `3e21549c69e2981cefd28b75fbbf6c772e3b0b15`.

The two original findings passed their direct retests. One combination of map failure, an open prompt and a background player exit still breaks clean window restoration. This decision covers the whole change, relying on the first independent review at `d0a11cbaa628943347f4d3237d3d8bb90ef765c2` for untouched areas.

## BLOCKING — A normal window can return at monitor size underneath the taskbar

`Tools/CcfUnifiedLauncher/Desktop/Home.xaml.cs` lines 104–118 and 51–62, with server loss at 207–230 and the close prompt at 255–260.

1. Start Scenario 1, select a rack and press F11 to get a normal window. Record its bounds. Click **Walk This Rack in 3D**.
2. Switch to the launcher. Press F11 once to enter fullscreen, then Alt+F4. Leave the Yes/No box in front.
3. Stop the test map server. Wait for **Reopen the map** behind the confirmation. End the background player without activating it. I reproduced this with both a normal window close message and a killed player.
4. Choose No with Alt+N, then press Enter to reopen the map. Check the normal window bounds before and after retry.

I never moved or resized this window. Windows still reported a saved normal rectangle of (120,24)–(1800,984) just before player exit. On return it reported a **normal, bordered, 1920×1080** window at (0,0) instead of 1680×960. Its visible frame ended at y=1071 on a work area ending at y=1008. Hit testing at (950,1040) found the taskbar. The lower portion of the window was behind it. The wrong placement persisted after No and after the map reopened. Retry itself had focus and worked.

This happened on three background close runs and one kill. The original size survived with the prompt alone, server loss alone, and when I brought the player forward to close it with Alt+F4. The last case changes which window is active at exit. Testing only foreground exits misses the failure.

The exit callback restores the mode flags and relies on the native restore rectangle surviving the style change. Preserve the valid normal placement through that transition when a modal owner is disabled. Retest the sequence above, including the actual rectangle after retry, while continuing to honour deliberate moves during a walk. Keep the prompt active and the recovery or replacement session intact.

## NOTE — Stacked crash and close dialogs can leave focus on the disabled owner

`Tools/CcfUnifiedLauncher/Desktop/Home.xaml.cs` lines 96–101, 234–239 and 255–260.

With a live map, open a walk, switch to the launcher, press F11 and Alt+F4, then kill the player behind the question. Press Enter on the unexpected-exit notice. The remaining confirmation ignored Alt+N. Windows reported the disabled launcher as foreground. Reactivating the confirmation made Alt+N work, and the map was focused and unlocked. The supplied before/after stacked-dialog evidence shows the same behaviour in the earlier build. This is a recoverable, existing focus issue. Consider returning focus to any remaining modal dialog before focusing the content.

## Independent checks

- The sparse review checkout was clean at `8f2e4f8034b6281ee1b1a0f6b1778b1ae48db7f7`. Only the first report differed from the reviewed HEAD. The repair changed only `Desktop/Home.xaml.cs` and the implementation handoff. All 12 feature paths were in the allowed directories. Both diffs passed `git diff --check`.
- I inspected the repair, its interaction with child exit, walk registration, cancellation and view replacement, the first report, the handoff and relevant scripts and logs. Only a started player invokes the mode callback. Busy requests keep the active registration protected. Closing skips the callback.
- I ran a private copy of the supplied Windows launcher, B08 map server and browser with the supplied stand-in player. Launcher SHA-256 was `ba04b6e5c3cce8052c13da008a0540f55e9730951853a27788819813197aa988`. I used real mouse and keyboard input, Windows window and focus queries, UI Automation and WebView inspection on one 1920×1080 display at 150%. I posted a duplicate rack request from the page and used background close messages or process termination where keeping the prompt active mattered.
- Startup covered the monitor without borders. One F11 during a walk restored fullscreen, normal and maximised modes with their original bounds in ordinary returns. This included minimising before a normal return and before killing a player launched from maximised. The maximised visible frame matched the 1920×1008 work area. Win+Down restored borders during a walk. Holding F11 from just before close through exit in each mode left the correct final frame and subsequent F11 toggles worked.
- The rack unlocked, the page regained focus and a second walk started immediately. A duplicate after F11 kept one player and its helper, the opening dialog and the original return mode. A missing player left the mode unchanged and the rack unlocked. A single busy notice or close confirmation retained keyboard input across a normal player exit. Alt+F4 then Yes mid-walk exited with code 0 and no remaining test processes.
- In all three modes, stopping the server behind Alt+F4 left the question active after Escape. Enter chose No, focus landed on the visible enabled retry button, and Enter reopened one focused map with one server. Server loss did not take foreground from the active player. A replacement map kept its server ID and page address across player exit. A separate foreground text window kept foreground during background exits with and without a mode change.
- The supplied prompt log passes the retry checks before a script tries to click the walk button without returning to a rack after reopening. The separate server log resumes coverage. Neither covers the blocking combination above. My own focus helper initially lacked a process method, and one later scenario setup timed out waiting for a player. I reran the affected cases separately and used only completed trials for findings.
- I backed up both player data trees excluding WebView cache, restored the changed preferences and verified the original four file paths, SHA-256 hashes and modification times, plus the registry comparison. No existing save was overwritten or deleted. I removed the scratch copy and verified no test processes remained.

I did not rebuild or repeat the 139 Windows checks, the complete failure or smoke suites, Linux checks, real Unity player, packaging, other displays or other scaling settings. The build and long-suite results are supplied evidence. No implementation changes, push or integration.

INTEGRATION DECISION: NEEDS CHANGES
NEEDS CHANGES
