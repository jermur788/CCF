# Linux: bring the map back after a 3D walk — handoff

Track C, 2026-12-23. Branch `feat/linux-3d-exit-tab-focus-20261223`, based on `60f62032`.
Builder: Claude Opus 5.5. Not pushed. Not reviewed yet.

## In short

When the Linux 3D player closes, a new small program, `ccf-browser-focus`, brings back the exact browser
window that shows the Woodland Rack Map. It works on X11 desktops (such as Cinnamon). Everywhere else it
does nothing, safely. It never opens a URL or a tab and never sees the session's private address.

**Nothing calls it yet.** The Linux playtest host (`~/ccf-playtest-20261223/host/playtest_host.py`, outside the
repository) has to start it. The lines to add are below. Live activation on a real desktop has **not** been tested.

## How it works today (before this change)

- **Windows:** the desktop app (`Tools/CcfUnifiedLauncher/Desktop`) hides its own window when the walk starts and
  calls `Show()` and `Activate()` when the player exits (`Home.xaml.cs`, `ReturnToMap`). The map is inside that
  window, so focus comes back by itself. This change does not touch it.
- **Linux:** there is no Linux desktop app in the repository. The throwaway playtest host starts the 2D server,
  relays `/multi` to an ordinary browser (Firefox), and adds a small script to the page. When the page asks for a
  walk, the script posts the request to the host, and the host starts the Linux player with an argument list.
  When the player exits, a host thread releases the walk on the server. Nobody touches window focus, so the
  desktop chooses what comes to the front. That can be a terminal or another window rather than the map.

## What changed

| File | What |
|---|---|
| `Tools/CcfUnifiedLauncher/Core/BrowserFocus.cs` | New. Finds, follows and activates the map's browser window (X11 only). |
| `Tools/CcfUnifiedLauncher/LinuxFocus/Program.cs`, `LinuxFocus.csproj` | New. The entry point: `ccf-browser-focus --player-pid <pid>`. |
| `Tools/CcfUnifiedLauncher/Tests/FocusChecks.cs` | New. 50 checks with fake tools. |
| `Tools/CcfUnifiedLauncher/Tests/Program.cs`, `Tests.csproj` | Run the new checks. Reference the new project so its program is built for the tests. |

`Children.cs`, the Windows desktop app, the server, the bridge (`MultiApi.UnityBridge.cs`) and the page are unchanged.

### What the program does

1. **At the start of the walk** it reads which window is active (`xprop -root _NET_ACTIVE_WINDOW`) and lists the
   windows with their process IDs and titles (`wmctrl -lp`). It looks for titles that are exactly
   `Woodland Rack Map` or start with `Woodland Rack Map ` (the browser adds its own name after the page title,
   for example `Woodland Rack Map — Synthetic MA-1 (all Sitka) — Mozilla Firefox`).
   - The player has just clicked **Walk This Rack in 3D**, so the active window is the exact one. It remembers that
     window's ID and process ID.
   - If the active window is not a map window (for example the 3D window was quicker), it accepts a single map
     window. With several and none active it refuses to guess (`Ambiguous`). With none it gives up (`NoMatch`).
2. **During the walk**, about once a second, it notes whether the player has switched to an unrelated window while
   the 3D window was still open. Then it leaves their focus alone when the walk ends (`MovedAway`).
3. **When the player process ends**, whether by a normal exit or a crash, it waits 0.3 s for the desktop to settle.
   Then it checks the remembered window still exists, still belongs to the same process and still shows the map
   title. If the map is already active it does nothing (`AlreadyActive`). Otherwise it runs
   `wmctrl -i -a <window id>` once. That switches to the map's workspace, restores it if minimised and raises it.
   If the desktop does not confirm this and `xdotool` is installed, it tries `xdotool windowactivate <id>` once.
4. It prints one line, for example `browser focus: Activated`, and exits with 0. That is a result name, never a
   title, address or window list. Bad arguments exit with 2.

Safety rules in the code:

- Every tool gets an argument list, never a shell. Tools are looked up only in absolute `PATH` folders.
- Each tool call has a 1.5 s limit. A hung tool is killed together with anything it started.
- A missing tool, a failure, odd output, no display, Wayland or XWayland all lead to a quiet "do nothing".
- It runs once per walk. A second return does nothing (`AlreadyDone`).
- A window list with repeated IDs is refused (a title with a line break could otherwise imitate the map window).
- On Windows and macOS the class does nothing and runs no tool. The program prints `NotLinux` there.
- The program only knows the player's process ID. The capability URL is never in its arguments, output or tool calls.

## Who calls it

Nothing yet: the repository has no Linux host. The playtest host must start it **right after** it starts the
player, and wait for it **after** the walk is released. Suggested change to `playtest_host.py` (not made, because
that file is outside the repository and this task):

```python
FOCUS = ROOT / 'focus' / 'ccf-browser-focus.dll'   # built from Tools/CcfUnifiedLauncher/LinuxFocus

# in Host.walk(), straight after self.player = subprocess.Popen(...):
        self.focus = None
        if FOCUS.exists():
            try:
                self.focus = subprocess.Popen(['dotnet', str(FOCUS), '--player-pid', str(self.player.pid)],
                                              stdin=subprocess.DEVNULL, stdout=open(LOGS / 'focus.log', 'a'),
                                              stderr=subprocess.STDOUT)
            except OSError:
                self.focus = None

# at the very end of Host.watch(), after self.slot.release():
        if self.focus:
            try: self.focus.wait(15)
            except subprocess.TimeoutExpired: self.focus.kill(); self.focus.wait()
```

Build the program into that folder. Run the build from a folder whose `global.json` pins SDK 8.0.133 (this laptop
also has SDK 10, which `Tools/CcfUnifiedLauncher` would otherwise pick):

```sh
dotnet build <repo>/Tools/CcfUnifiedLauncher/LinuxFocus -c Release -o ~/ccf-playtest-20261223/focus
```

A future C# Linux host can use the class directly instead: `RememberAsync()` before the player starts,
`FollowAsync(...)` while it runs (or `SampleAsync` + `ReturnAsync`), or `WatchAsync(...)` for the whole job.

## Support table

| Desktop session | Map tab visible in its window | Map tab moved to the background during the walk |
|---|---|---|
| **X11** (Cinnamon, Xfce, MATE, GNOME on Xorg, KDE on X11) | Brings that exact window back (`Activated`), or does nothing if it is already in front. | Nothing happens (`TitleChanged`): X11 only sees the visible tab's title, so it can't tell the window still holds the map. |
| **XWayland** (Wayland session, `DISPLAY` also set) | Nothing (`XWayland`). Native Wayland browsers are invisible to X11 tools, and activation is unreliable. | Nothing. |
| **Wayland** | Nothing (`Wayland`). Compositors refuse activation from other programs by design. | Nothing. |
| No display (SSH, console) | Nothing (`NoDisplay`). | Nothing. |
| **Windows** | Unchanged: the desktop app's own `Show()`/`Activate()`. The new class is inert. | Unchanged. |

Other honest limits:

- **Another browser profile or window:** that works the same as any window, as long as the map is its visible tab
  when the walk starts. Two windows both showing the map: the active one wins. If neither is active, nothing happens.
- **If the 3D window doesn't report its process ID** (`_NET_WM_PID`), the program can't tell that the player
  switched away during the walk. Then it always brings the map back (unless the map is already in front).
  I expect the Unity player to set this, but it is **not verified**: Unity was not run.
- **The page title is a contract.** If `multi.html` `<title>` or `main.js` `titlePrefix` stops being
  `Woodland Rack Map`, a test fails (`focus: page title still matches`).
- **Wayland notification:** not implemented. Nothing happens on Wayland.

## Checks run (final commit)

SDK 8.0.133 was pinned through a scratch `global.json`. The commands are the same as `Tools/CcfUnifiedLauncher/test.sh`.
Evidence is in `CCF/Verification/20261223-TrackC-LinuxFocus/` on the Files drive (not in Git).

| Check | Result |
|---|---|
| Clean Release build (Core, LinuxFocus, Tests) | 0 warnings, 0 errors |
| Launcher tests | **285 passed** (base 235 + 50 new), 0 failed |
| Mutation runs: remove one behaviour, rebuild, run | **10/10 caught**: moved-away guard, once-only, hung-tool kill, Wayland detection, title re-check, Windows inert, ambiguity rule, helper waits for the player, window identity, xdotool fallback |
| Windows Desktop project (`win-x64`, warnings as errors, using the unpacked SDK folder kept for earlier launcher work) | Compiles, 0 warnings, 0 errors. Not run on Windows. |
| Real `xprop`/`wmctrl` output on this X11 desktop (read-only, counts only) | Both formats parse. |
| Bridge tests | Not run: the bridge was not changed. |

The new checks cover: exact arguments for every tool call; X11 success; normal exit and crash; once only;
the map already active; moved away (and back); several matches; no match; awkward titles (quotes, `$(…)`,
backticks, a look-alike, non-ASCII) with no shell run; repeated IDs; tab changed; window closed; reused window
ID; tool missing; tool hangs (both tools, with a child process); tool fails; odd output; hung sample during the
walk; tool removed mid-walk; activation failed or refused; the xdotool fallback; Wayland; XWayland; no display;
the Windows branch; the real program through `dotnet` (bad arguments, player already gone, a full crashed walk);
no private address or title in calls or output; no stray process afterwards.

## Not tested

- **Live activation on a real desktop.** No virtual display is installed, and running activation on the owner's
  screen would steal focus. All activation checks use fake tools.
- Whether Cinnamon (Muffin) accepts `wmctrl -a`, or needs the `xdotool` fallback.
- The real Unity player (window process ID, close timing). Unity was not run.
- The playtest host change above. The host was not modified or run.
- Wayland and XWayland sessions on real hardware. Chrome or Chromium titles (the rule should match
  `Woodland Rack Map - Google Chrome`, which a unit check covers).

## Manual test for the owner (X11, about 5 minutes)

Quick test without the host change:

1. Build the program (command above, any output folder).
2. Open the map in Firefox so its tab shows **Woodland Rack Map**.
3. In a terminal: `sleep 15 & dotnet <folder>/ccf-browser-focus.dll --player-pid $!`
4. Leave the terminal in front. After about 15 s the Firefox map window should come to the front. The terminal
   prints `browser focus: Activated`. No new tab opens.

With the host change in place:

1. Start a walk with **Walk This Rack in 3D**. Leave with **Return to Management**. The map window should come to
   the front. `logs/focus.log` shows `Activated` or `AlreadyActive`.
2. Start a walk, then Alt+Tab to a terminal and run `kill <player PID>` (the host prints it). The terminal keeps
   focus. The log shows `MovedAway`.
3. Start a walk and crash the player from another terminal with `kill -9 <player PID>` without leaving the 3D
   window. The map should come back (`Activated`).
4. During a walk, Alt+Tab to Firefox, switch to another tab, go back to the 3D window and quit. Nothing should be
   raised (`TitleChanged`).
5. After each walk, `pgrep -f ccf-browser-focus` prints nothing and Firefox has the same number of tabs.

If step 1 shows `NotConfirmed`, the desktop ignored both requests (wmctrl, then xdotool). Please report it.
If step 2 brings the map back anyway, the 3D window probably doesn't report its process ID (see the limits above).
