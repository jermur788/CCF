# Windows launcher rack walks

Implemented locally on `feat/ccf-unified-launcher-tier3-hook-20261217`. Ready for review. Publication and integration remain with the coordinator.

- Base `69ca60f73ccf100ac2fca465cced5f46dff3dbef`
- Context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`
- Code and tests `35b2c6a92cbd36f053ad329edad2ed7510943fce`

## Contract

After registering the walk, the session’s management page posts exactly `{ type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex }`. Core checks the source, keys, types and plain zero-based Int32 index. The URL must match `http://127.0.0.1:<port>/s/<token>/api/unity-bridge/` exactly. The launcher derives it from the session and starts `UnityPlayer/CCF.exe` with two separate arguments, `--ccf-bridge-url=<url>` and `--ccf-bridge-rack=<rackIndex>`. The opening-screen walk still takes no arguments.

The page keeps its overlay and cancel button. One player can run at a time, even after page cancellation. A linked exit restores the launcher and focuses the map unless recovery has taken over. Missing builds, start failures and duplicate requests get visible notices.

Core begins `GET walk` alongside launch. After failure or any exit it rechecks the matching rack and remembered GUID. Only a still-current `opening` or `walking` registration gets `POST walk/cancel` with JSON `{"walkId":"<guid>"}` and the session origin in `Origin`. Unity alone has the private lease ID required for `unlock`. A duplicate preserves the running ID and releases a distinct new registration. A clean `returned` state survives.

Requests have a one-second timeout, no proxy and no redirects. A missing or ambiguous ID means no guessed cancellation. Use the page’s cancel control if registration remains open. On older servers without these routes, a held lease expires 60 seconds after the last heartbeat.

## Linux evidence

At the code commit above, SDK 8.0.133 Release builds of Desktop and Tests each had zero warnings and errors. All 144 checks passed with the supplied older server, fixtures, fake player and loopback listener. Disabling URL validation, active-walk release and duplicate protection separately produced three expected failures. Restored all three before the passing run. Scope and whitespace checks passed. Evidence folder `UnifiedLauncher-Tier3Hook-20261217/builder`.

## Native Windows checks still required

1. Tab between choices at normal and high DPI. The primary gold border doubles from 3 to 6 without moving text. Calculated contrast is 5.26:1 on the button and 11.99:1 on the window. Check hover, press and disabled states.
2. Start a standalone walk. Check the map remains usable. Launch a linked walk separately and verify the selected rack, overlay, Back, Alt+Home and return through Manage.
3. Test missing and broken builds, a repeat request and cancel followed by another request while Unity remains open. Expect visible guidance and no second player.
4. Exit normally and force-stop Unity with the launcher minimised or maximised. Check foreground, keyboard focus, retained window size and returned or cancelled state. Stop the server first to check recovery. Close the launcher mid-walk and check both children exit.

Windows, WebView2, Unity, browser suites, packaging and the combined live walk were not run. Integration needs the parallel page and server changes and a Unity player that reads both arguments and acquires, renews and releases its lease. No lab, Unity, package or save-format changes here.
