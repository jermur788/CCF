# Launcher walk options

The management page can send exactly `{ type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex }` or add both `observeOnly` (JSON boolean) and `walkKind` (exactly `"intro"` or `"rack"`). Either option reserves the message for walk validation. Invalid requests are ignored and never saved as preferences. Source, session URL, plain nonnegative Int32 index, exact names and unique keys remain required. Registration, release, duplicate handling and recovery are unchanged.

The player receives these separate arguments in order. Legacy walks get only the first two. Opening-screen walks get none.

1. `--ccf-bridge-url=<session-root>api/unity-bridge/`
2. `--ccf-bridge-rack=<rackIndex>`
3. `--ccf-bridge-observe-only=true` or `--ccf-bridge-observe-only=false`
4. `--ccf-bridge-walk-kind=intro` or `--ccf-bridge-walk-kind=rack`

Unity does not yet read the last two arguments. **Marking is still enabled in 3D.**

## Linux verification

- Base `3e21549c69e2981cefd28b75fbbf6c772e3b0b15` passed 144 checks. The first run stopped after 124 because the relative storage script requires the launcher working directory. Running there fixed it.
- Tests `e2bbb8a6a072e679b9f6721fa1013ad761f91a49` failed as expected on the old parser after 50 passes at the first valid five-field intro request.
- Code `6df0e9dc952e7a94838bb8295dd34158e3f89b2e` passed 172 checks including fake-player arguments and child cleanup. Base and code each built Desktop and Tests separately in Release with SDK 8.0.133, zero warnings and errors.

From `Tools/CcfUnifiedLauncher`, run `dotnet build Desktop -c Release`, `dotnet build Tests -c Release`, then `dotnet Tests/bin/Release/net8.0/Tests.dll "$inputs/server-63341ccb" "$inputs/fixtures"` with inputs and SDK from `UnifiedLauncher-Tier3Hook-20261217`. Evidence is in `UnifiedLauncher-ObserveMessage-20261217/builder`.

## Pending native checks

On Windows with WebView2, launch intro and rack walks from the map, inspect the player arguments and selected rack, then check standalone launch, overlay, return and keyboard focus. Repeat duplicate, missing build, forced exit, server recovery and launcher shutdown checks from the Tier 3 handoff. Verify marking restrictions after Unity implements the options. Windows, WebView2, Unity, packaging, smoke.ps1 and 2D suites were skipped.
