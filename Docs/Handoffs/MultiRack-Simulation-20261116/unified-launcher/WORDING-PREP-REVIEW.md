# Independent review: Windows launcher wording and Friday packaging

- Reviewed head: `69ca60f73ccf100ac2fca465cced5f46dff3dbef`
- Base: `23da02214da56efc5811097da5a9a9d7f484e439` (also the merge base)
- Reviewer: Claude Opus 5.5, separate from the builder. Nothing under review was changed.
- Date: 17 December 2026

## Result

No blocking findings. The settled copy is exact, process behaviour is unchanged, the smoke script still matches the launcher, and the handoff's statements hold against the code. Finding 1 should be read before Friday's package is built.

**Nothing was seen on screen.** The launcher is WPF and cannot run on the Linux review machine. Layout and accessibility conclusions come from reading the XAML and from calculation.

## Findings

None of these blocks approval.

### 1. Medium: the handoff does not say which source tree gives a working map on Windows

`package.sh` bundles whatever server is in the tree it runs from. In this tree that server always refuses to open its files on Windows, so "Manage the Woodland" would show the refusal message. The handoff mentions only "map startup or refusal" in its list of Windows checks.

- **To reproduce:** at this head, `Tools/MultiRackSitkaP1Lab/src/Core/NoFollowRead.cs:40` refuses every platform except Linux x64. The launcher then shows "This version of the map can't safely open its files on Windows."
- Windows file support is on `origin/stage/ccf-unified-windows-preview-20261216`, whose record reports a passing native test. That branch does not contain the bridge revision `c4037233593d55aa5e7e3cb8085492ca507648e4`.
- `origin/integration/2d-sim` is the reverse: it has the bridge but not Windows file support.
- A trial merge of this head with the staging branch conflicts only in the launcher's `README.txt`. This branch's version suits either server.
- **Suggested action:** package from a tree that includes the Windows file support, and note that in the packaging instructions.

Not blocking: the handoff says nothing false, the launcher reports the refusal calmly, and the combination is a packaging decision outside this change.

### 2. Owner decision: the 3D helper promises something Unity does not do yet

The helper says "Press Esc (or F10) anytime to pause, view controls, or return." In `Assets`, F10 toggles the pause menu after the startup screen. Esc never opens it. Esc cancels rack work, planting or inspection, closes panels, or frees the mouse. Unity also still has its own title screen and teaching.

The copy is settled and the handoff records this honestly. Either Friday's player must support it or the helper must change.

### 3. Low: keyboard focus is hard to see on the main button

The focused border changes from `#95D5AE` to `#FFD478`, a contrast change of only 1.20:1. The main button's border is bright either way, so a colour-blind player may not be able to tell whether it has focus. On the second button the change is 2.83:1. A thicker or double focus border would fix both.

### 4. Low: the status line may be cut off at extreme scaling

The window's minimum height is 390 units. A 1920×1080 screen at 250% scaling leaves about 384 above the taskbar, and at 300% about 320. The minimum is unchanged, but the status and "Reopen the map" now sit at the bottom edge, where clipping would occur. Common sizes and scales are not affected.

### 5. Low: two failure messages are slightly imprecise

- If the server starts but announces itself in an unexpected form, the launcher says "The map took too long to open." In a stand-in run this appeared after 6 seconds, including the stop. The same path existed before.
- A refusal caused by the saved-games folder now says only "Check that you can access the game files." The old text also mentioned access to saved games.

### 6. Note: linked-walk support is described, not stated outright

The readiness section gives the facts but no plain yes or no. The accurate reading is:

- **Tier 2, separate walk:** supported by the launcher, given a player build at `UnityPlayer/CCF.exe`.
- **Tier 3, linked walk from the map:** not supported today. Only the launcher's argument and button lock exist.

Tier 3 still needs small launcher changes: a map action, a message handler and a call to `LaunchWalkAsync`. The handoff says so and does not claim otherwise. It omits one server rule: every bridge POST from Unity needs a JSON content type and an exact `Origin` header.

### 7. Note, already present before this change

`AutomationProperties.LiveSetting` alone does not make WPF announce a text change. The code does not raise the matching event, so a screen reader may stay silent when the status changes. Include this in the Windows screen-reader check.

## What was checked

**Scope and privacy.** Eight files changed, all inside the two permitted folders. `package.sh`, the tests and older handoffs are unchanged. The added lines contain no personal names, account names or host paths. `git diff --check` is clean.

**Copy.** Title, subtitle, both actions and both helpers match the settled text character for character, each appearing once. Management comes first in reading order, Tab order and initial focus. No old product name or "lane" wording remains on screen. The remaining uses are protocol.

**Behaviour.** In the three code folders, the C# diff contains only message text, titles and the initial focus target. Process, job, port, token, preference and bridge-lock logic is untouched.

**Smoke script.** Window title, close-dialog title, refusal text and all four control names were extracted and matched against the source. The script is plain ASCII.

**Messages.** Every path that sets a status or title was read. All five exit outcomes were also run through the real `Children` class with stand-in servers. Apart from finding 5, each message is true where it appears. The check for "The 3D woodland opens" still matches its message, so it is cleared when the walk ends.

**Launch arguments.** A stand-in player received exactly one argument, `--ccf-bridge-url=` plus the unchanged bridge address, when the install path contained spaces. A separate walk received none.

**Layout by calculation.** Font widths were estimated with Open Sans in place of Segoe UI and Georgia.

| Space | Outcome |
| --- | --- |
| 570×390 window | Content scrolls. Either button fits whole, even with a three-line status or the reopen button. |
| 1920×1080 at 100% | Everything fits. |
| 1366×768 at 125%, 1920×1080 at 200% | Fits with a one-line status. Can scroll slightly with longer ones. |

The status and reopen button are measured before the scrolling area, so they keep their space. Changing `MenuView` from a scroll viewer to a grid does not affect the code, which uses only its visibility.

**Styles and contrast.** Hover, focus, pressed and disabled triggers still override the main button's colours, and disabled wins last.

| Text | Contrast |
| --- | --- |
| Title on page | 14.80:1 |
| Subtitle and saved-games note | 10.88:1 |
| Status | 12.59:1 |
| Main button, normal and hover | 7.12:1 and 5.82:1 |
| Second button | 12.85:1 |
| Disabled button | 6.73:1 |

**Accessibility bindings.** Both helper bindings point to names in the same window scope. Button names match their visible labels.

**README.** No sentence depends on whether the server can open its files on Windows. It does not promise that the map will open. The save location matches the launcher and server code.

**Handoff.** Folder layout, required player files, `P0_SEED` behaviour, working folder and command lines match `package.sh` and `Children.cs`. All cited commits exist and are described correctly. The bridge address matches that server revision and passes the launcher's checks. No reader for the argument exists in `Assets` here, or on the bridge, staging, integration or main branches.

## Not verified

- Anything rendered, or any run on Windows, including this version of `smoke.ps1`. PowerShell was not available.
- Scroll bars at fractional scaling, real focus visuals, and screen-reader speech.
- Packaging, Unity, browser suites and a live linked walk, all outside this review.
- The Release builds and 71 launcher tests were not repeated. The builder and coordinator both reported them passing on this head.

INTEGRATION DECISION: APPROVE
