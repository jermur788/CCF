# Independent review of the unified fullscreen launcher

G2 acceptance review of `feat/ccf-unified-launcher-unified-fullscreen-20261217` on 2026-12-17.

- Reviewed HEAD `d0a11cbaa628943347f4d3237d3d8bb90ef765c2`
- Base and packet context `3e21549c69e2981cefd28b75fbbf6c772e3b0b15`
- Code `953c27a8a27101ade14ddaa4bd972523ce2db84f`. The final commit adds only the implementation handoff.

## BLOCKING — F11 during a walk changes the mode restored on exit

`Tools/CcfUnifiedLauncher/Desktop/Home.xaml.cs` lines 45, 52–59, 66, 76–83 and 98–104.

1. In fullscreen, use Scenario 1's **Walk This Rack in 3D**. While the player is open, switch focus to the launcher, press F11 once, return to the player and close it.
2. I observed fullscreen at 1920×1080 before launch and a bordered 1680×960 window on return. The map regained focus and the walk unlocked.
3. I repeated from that window, switched to fullscreen during the walk, minimised the launcher and closed the player. It came back fullscreen. In both directions it kept the last mode used during the walk. Requirement 3 calls for the mode from before launch.

`LaunchWalkAsync` captures the session only. F11 and window state changes overwrite `restoreState`, and `ReturnToMap` uses that value only when minimised. Capture the original display mode and window placement for the accepted walk and restore them on exit. Keep the existing protection for replacement sessions. Retest both directions, including a maximised window, minimisation and an unexpected player exit. Verify that a busy request cannot replace the original state.

## NOTE — Retry can need Tab after a close prompt

`Tools/CcfUnifiedLauncher/Desktop/Home.xaml.cs` lines 209–216 and 231–234. Open Alt+F4 confirmation on a live map, stop its server, wait for the failure screen and dismiss the prompt with Escape. I saw the correct message and button, but focus was on the window. Enter did nothing. Tab then Enter reopened one focused map with one server. Consider focusing the visible retry button when the modal prompt returns.

## Assessment of the supplied failures and checks

- In `part2.log`, the two failed assertions belong to one `dieloading` run. The browser and server callbacks at `Desktop/Home.xaml.cs` lines 186–198 can report failure in either order. The first message still warned about edits and offered focused retry. The second assertion expected a close confirmation one second after retry. The log shows no prompt and zero survivors, without enough evidence to establish whether a replacement server was still alive then. A retry against the same dying fixture can itself fail before close. I accept this recovery behaviour. In my own server loss during loading, the progress-loss message and focused retry appeared, and I could retry and close cleanly.
- I reviewed the full diff, handoff, four logs, screenshots, scripts and stand-in evidence. The Windows argument checks compare the complete list. The smoke script checks a real map target, stand-in arguments, running descendants, the close marker and process disappearance. It posts directly without registering a walk, so it cannot establish unlock or return mode. The supplied native walkthrough covers ordinary returns and minimisation but changes mode twice before closing in its F11-during-walk case. A single toggle exposes the blocker.
- The registration lookup, active-ID protection and cancellation endpoint remain intact. Failure removes the old view. Browser loss can retain the server for reconnect. The zoom calculation caps at 1 on sufficiently large viewports. I found no additional blocking issue in these paths.

## Independent checks

- Clean sparse review branch at the requested HEAD. All 12 changed files were inside the allowed paths. `git diff --check` passed. I found no personal name or host path in the resulting changed files or commit messages.
- SDK 8.0.134, Release, `-m:1`, external build outputs. Desktop and Tests each built with zero warnings and errors. All 139 Windows address, parser and argument checks passed.
- Native Windows session on one 1920×1080 display at 150% using a temporary copy of the supplied launcher, browser and B08 server with a fresh stand-in player. Direct fullscreen entry covered the monitor without a caption. The active Stage 1 Step 2 card measured 498 pixels of content in 498 available with zero scrollbar width. At minimum window size it measured 523 in 523 with no page overflow. Repeated F11 keydowns before release toggled once. Win+Down restored borders. Maximised → fullscreen → maximised worked. F11 during retry worked.
- Scenario 1 and a new three-rack custom woodland both launched through the map button with the session bridge URL, rack 0 and `--observe-only`. I simulated the earned builder unlock in memory for the menu click only, then used Randomise and Create Woodland. A duplicate request showed a busy notice with one player. Alt+F4 dismissed the notice and the original walk stayed registered until player close. Closing unlocked and focused the map. Bad rack, extra field, wrong bridge and wrong field case started no player. A string false and invalid kind kept observe-only and omitted the kind.
- I stopped only review-owned servers, retried and confirmed Alt+F4 during startup. The launcher exited with code 0 and no review processes remained. Both player-data locations were backed up before launch, excluding WebView cache. I restored preferences and verified paths, SHA-256 hashes and modification times against both original manifests. Existing saves were untouched.
- I did not rerun the real Unity player, the full failure suite, `smoke.ps1`, Linux-only tests or packaging. Real-player and smoke results are supplied evidence. I did not test multiple displays, other scaling settings, larger physical screens or denied settings writes. No source changes, push, merge or packaging.

INTEGRATION DECISION: NEEDS CHANGES
NEEDS CHANGES
