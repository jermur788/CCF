# Windows launcher wording and Friday packaging

See [the rack-walk handoff](TIER3-HOOK-HANDOFF.md) for the current linked arguments and behaviour. The readiness notes below describe the earlier build.

Base `23da02214da56efc5811097da5a9a9d7f484e439` · implementation `4505d7fc6c47c6dc9e7405b6667f0516dc27f615` · context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`.

The management simulator owns the tutorial, map and menus. The dark launcher puts management first in reading order, Tab order and initial focus. Both choices wrap and scroll above the status text. Each exposes its label and helper to UI Automation. Updated dialogs, recovery text, README and smoke title lookups. Process handling, preferences, protocol, locks and saves are unchanged.

## Opening screen

**The Continuous Cover Forester**

Manage an Irish woodland across decades, then walk the stand at eye level in 3D.

**Recommended first**
**Manage the Woodland**
Start the guided Scenario 1 tutorial, inspect racks, plan selective thinnings, and advance decades.

**Walk the Stand in 3D**
Explore the upgraded 3D Sitka, oak, and beech woodland at eye level with light tree marking. Press Esc (or F10) anytime to pause, view controls, or return.

The walk and the map have separate saved games.

Startup shows “Opening the woodland map…”. Navigation uses “Back to woodland choices” (Alt+Home) and recovery uses “Reopen the map”.

## Friday package and launch contract

From `Tools/CcfUnifiedLauncher` on Linux with SDK 8.0.133, Python 3 and zip, use `P0_SEED="<approved frozen reference directory>" ./package.sh "<unpacked Windows player directory>"`. When the lab’s `.p0ref` is absent, set `P0_SEED` explicitly. Its built-in default is machine specific. The approved directory must contain `SitkaLab.Core.dll`, `SitkaLab.Core.dll.sha256` and `provenance.txt`. Omitting the player argument leaves `UnityPlayer` empty.

`output/CCFSimulator.zip` contains the same tree as the unpacked output below. Keep the entire server publish and player build together.

```text
output/CCFSimulator/
  CCFSimulator.exe
  README.txt
  Browser/WebView2Loader.dll
  Notices/
  Server/
    sitkap1-ui.exe
    SitkaLab.Core.dll
    fixtures/derived/
    ... remaining published server files
  UnityPlayer/
    CCF.exe
    UnityPlayer.dll
    CCF_Data/
    Notices/
    package-manifest.json
    ... remaining player files
```

Here `<root>` is the absolute unpacked CCFSimulator directory. Both children run in `%LOCALAPPDATA%\CCFSimulator`. The launcher also sets the server’s `XDG_DATA_HOME` to that directory.

| Process | Command line |
| --- | --- |
| Launcher | `"<root>\CCFSimulator.exe"` |
| Server | `"<root>\Server\sitkap1-ui.exe" "<root>\Server\fixtures\derived"` |
| Independent walk | `"<root>\UnityPlayer\CCF.exe"` |
| Linked walk | `"<root>\UnityPlayer\CCF.exe" --ccf-bridge-url=<url>` |

## Readiness by inspection

- **Tier 2** — Home calls `LaunchWalkAsync(null)` for a separate walk. In the current standalone player, F10 toggles pause after startup. Esc can cancel rack work, planting or inspection, or release the mouse. Unity still has its own title, map and teaching controls. Friday’s player must support the promised pause, controls and return behaviour and align with the single tutorial, or the helper must change.
- **Tier 3** — `Home.LaunchWalkAsync(Uri?)` and `Children.WalkAsync(Uri?)` already pass a URL and disable management until exit. Only tests supply a URL. The host accepts “home” or preferences from the map. Add a map action and a specific message handler for the validated page. Have the host derive the URL from the active session root and call `LaunchWalkAsync`.
- The separate server revision `c4037233593d55aa5e7e3cb8085492ca507648e4` defines `<url>` as `http://127.0.0.1:<port>/s/<token>/api/unity-bridge/`. This passes the HTTP, loopback host and empty user-info checks. No receiver for the argument was found in `Assets`. A linked walk also needs that server API and a Unity client to acquire, renew and release its lease. The launcher’s button lock alone does not do this.

## Evidence and limits

Linux SDK 8.0.133 Release builds of Desktop and Tests each reported 0 warnings and 0 errors. All 71 launcher checks passed using a temporary copy of the prebuilt base server and fixtures. Scope, whitespace, path, account, protected port and static UI string checks passed. Ready for review on the task branch.

Nothing was rendered or run on Windows. PowerShell was unavailable, so smoke.ps1 was read only. Packaging, Unity, browser suites and a live linked walk were not run. On Windows check 570×390 and high DPI, Tab focus, scrolling, disabled contrast, screen reader help, missing player guidance, map startup or refusal, and both close paths.
