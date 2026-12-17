# Independent review: Windows launcher rack walks

- Reviewed candidate `3e21549c69e2981cefd28b75fbbf6c772e3b0b15`, code `35b2c6a92cbd36f053ad329edad2ed7510943fce`, base `69ca60f73ccf100ac2fca465cced5f46dff3dbef`.
- The reviewer did not write the change and altered nothing under review. Probes ran on a copy outside the repository. Its Core files matched the candidate by hash.
- Result: no blocking findings, six notes.

## Findings

No blocking findings. Paths are relative to `Tools/CcfUnifiedLauncher/` unless stated.

**N1 · Note · `Core/WalkRegistration.cs:21` · The walk ID is looked up only once.**
Reproduce: register a walk, pause the real server for 1.3 seconds as the launch message arrives, resume it, let the player take the lock, then kill the player. The launcher never learned the walk ID, so the walk stays `walking` and locked until the page's cancel button is used or the lease expires after 60 seconds. If the player never locked, the registration stays `opening` until it is cancelled. The page's cancel worked in both cases, so the player is not stuck. Unlikely in practice: the slowest of 300 idle reads took 2 ms against a one-second limit.
Outcome wanted: retry the lookup briefly during the launch, but never adopt an ID first seen at exit.

**N2 · Note · `Core/Children.cs:35-44` · The player starts without waiting for an `opening` registration.**
The parallel lane's contract, step 3, asks the launcher to require `opening` and the matching rack first. The launcher starts Unity alongside the lookup. Reproduce: register, cancel, then send the message. The player still starts.
Outcome wanted: the Unity client must do contract step 4, which is to check for `opening` before locking, check the same walk ID afterwards, and otherwise release and exit. If it does not, it can take an unregistered lock that the launcher cannot release. The builder handoff lists reading the arguments and handling the lease, but not this check. Treat it as a required integration check for the Unity lane.

**N3 · Note · `Desktop/Home.xaml:54-55` · The focus outline may move things by one device pixel at some Windows scales.**
WPF rounds border widths to whole device pixels but does not round padding. By calculation there is no shift at 100% or 200%. At 150% the button grows by about 1 device pixel in height and its text moves by about half a pixel. At 125% and 175% the height differs by about half a pixel. Calculated, not observed.
Outcome wanted: look at 150% during the Windows check. If it shows, draw the wider outline as an overlay so it takes no part in layout.

**N4 · Note · `Core/WalkRegistration.cs:52` · One safety branch has no check.**
Removing `protectedId == null && running.rack.Index == rack.Index` still gives 144/144. That branch stops a repeated message from releasing the running player's lease when its ID is unknown. It works: the real-server probe confirmed it.
Outcome wanted: add a repeated-message check after a stalled first lookup.

**N5 · Note · `Desktop/Home.xaml.cs:48-49` · A standalone walk does not restore a minimised launcher when it exits.**
Only linked walks restore the window. A standalone exit calls `Activate()`, and only while the opening screen is showing, as at base. The handoff correctly says "a linked exit".
Outcome wanted: confirm that this is intended.

**N6 · Note · `Desktop/Home.xaml.cs:35` · The catch-all around launching was removed.**
Expected start failures are now returned as results, and no input was found that throws. An unforeseen exception from the opening-screen button would now reach an `async void` handler and could close the app, where base showed a message.
Outcome wanted: consider restoring a final catch that shows the "couldn't open" text.

## Verified message and command-line contract

- The message must come from the exact active session page. A `#fragment` is allowed.
- It must be an object with exactly three entries: `type` equal to `ccf-walk-rack-3d`, `bridgeUrl` and `rackIndex`.
- `bridgeUrl` must equal `http://127.0.0.1:<port>/s/<token>/api/unity-bridge/` for the active session.
- `rackIndex` must be a plain, non-negative Int32. The launcher does not check it against the number of racks. The server does that at registration.
- Anything else is ignored and is never saved as a preference.
- Unity receives two separate arguments, `--ccf-bridge-url=<url>` and `--ccf-bridge-rack=<rackIndex>`. The launcher builds the URL from its own session, not from the message. The opening-screen walk passes none.
- Release is `GET walk`, then `POST walk/cancel` with `{"walkId":"<guid>"}` and the session `Origin`. It is sent only if the remembered ID is still current and `opening` or `walking`.

## Checks run

| Check | Result |
|---|---|
| Scope, whitespace, private text, commit messages | PASS. Only the two permitted folders differ. No package changes. |
| Release builds of Desktop and Tests, SDK 8.0.133 | PASS. 0 warnings, 0 errors. |
| Supplied checks, older server | PASS. 144/144, and 144/144 in each of six simultaneous runs. |
| Supplied checks, parallel lane's server at `bead48f4` | PASS. 144/144, and 144/144 in eight repeat runs. |
| Message fuzzing, 400,000 altered messages plus targeted cases | PASS. Nothing invalid was accepted. One exception, from raw malformed UTF-16, which the page is not expected to produce. |
| Reviewer mutations, 22 | 20 caught. One survivor is harmless because a second condition covers negative numbers. The other is N4. |
| Probes with a fake player and the parallel lane's real server | PASS. 23/23, plus 5/5 for edge cases. |
| Focus outline contrast, recalculated | 5.26:1 on the button, 4.30:1 hovered, 10.57:1 pressed, 11.99:1 on the window. The handoff's two figures are correct. |

The real-server probes covered:

- A missing player releases the registration. A crash, or exit 0 without unlock, frees the lease, and the map accepts edits again.
- A clean return stays `returned`. A registration made before the old player quits survives its exit.
- Forty repeated messages during a walk left one player and its lease intact.
- Cancelling on the page and walking the same rack again while the player is open refuses the launch and releases only the new registration. The old player's later crash leaves a newer registration alone.
- A standalone walk blocks a linked one, releases its registration and has no arguments.
- Twenty-five random orders of launch, cancel, re-register and kill gave no wrong outcome.
- A real 60-second expiry followed by a new walk, then a late exit, behaved correctly.
- A server paused at exit delayed recovery by one second. The lease then stayed held, as designed.
- The server was killed during a walk, then the map was restarted with the old player still open. There was still only one player.
- Closing during a walk left neither the player nor the server running.

## Read and compiled only

- **Threading.** Page messages are copied, then handled in order on the window's own thread, outside the WebView2 event. Notices therefore do not block that event. Tutorial and preference saving keeps its order and page check. Malformed messages no longer raise a false "couldn't save" warning.
- **Recovery.** A linked exit checks the original session and the current browser before showing the map. It leaves the browser-failure and server-failure screens alone. Back, Alt+Home, closing and reopening keep their base behaviour. Manage now stays available during a linked walk, as decided.
- **Focus style.** WPF applies the derived style's triggers after the base style's, so the new gold wins over the base focus colour. Hover and pressed backgrounds still apply with the outline. A disabled button keeps the disabled style.

## Handoff accuracy

Accurate on the contract, the check count, the three builder mutations, the contrast figures and the untested items. N1 is covered in general terms. N2 should be added to the Unity integration list.

## Not tested

Windows was NOT TESTED. That covers WPF rendering and display scaling, WebView2 messaging, foreground and focus behaviour, minimise and restore, message boxes, assistive technology and Job Object cleanup. Also not tested: the real Unity player, the real page with the launcher, packaging, the smoke script, lab builds and browser suites. The handoff's native Windows checks are still required before release.

INTEGRATION DECISION: APPROVE
