# Linux: bring the map back after a 3D walk — independent review

- Commit reviewed: `ddf840086c943a78d0d1dd61d514e295428432b3`
- Base: `60f62032c5a8982cfa504b7cd52793db36bd4a30`
- Reviewer: Claude Opus 5.6. The reviewer did not write this work and changed nothing in it.

## In short

The program does what it says on an X11 desktop with fake window tools: it brings back the one browser window that
showed the map, once, and otherwise does nothing. I found no blocking problem. There are eight notes. **Note 1 needs
attention when this is connected to the playtest host**, because the suggested lines do not work if pasted as written.

Two things remain true after approval. Nothing in the repository starts this program yet, so the player sees no
change until the playtest host is edited. And nobody has seen it move a real window.

## What I ran

All tools were fakes in a temporary `PATH`. Nothing changed focus on the live desktop. Builds and tests ran in a
scratch copy of the commit, with SDK 8.0.133 pinned and checked.

| Check | Result |
|---|---|
| Changed files against the permitted list | All seven are permitted |
| Windows path: `Desktop/**`, `Core/Children.cs` and the whole `Tools/MultiRackSitkaP1Lab` folder against the base | Byte-identical. The only new thing in the shared library is a class the Windows app never calls |
| Release builds: server, launcher library, focus program, tests | 0 warnings, 0 errors |
| Launcher tests | 285 passed, 0 failed, 25.6 s |
| Builder's logs | Agree with the claims. Mutation 10 first failed to compile, then was redone and caught |
| Handoff build command, into a separate folder | Works, and the built program runs |
| Handoff host change, in a scratch copy of the playtest host with its real `walk()` and `watch()` code, a fake player and a fake server | Killed player: map back once. Terminated player: map back once. Player had moved away: left alone. A new walk started at once: accepted, and it got its own return |
| Private session address in that run's focus log and tool calls | Absent |
| Process number reused by a different program (forced in a private process space) | The program noticed and ended. It did not follow the impostor |
| Player dead but not yet collected by its parent | Noticed, program ended |
| Very long walk: 3,000 samples | Open handles did not grow (147 to 74), 63 MB of memory, map still returned |
| Several map windows, map beside a look-alike title, map moved to another workspace, sticky window, no process ID, changed title ending | The right window each time |
| Tool that ignores polite stop signals, 30 MB of junk output | Stopped or survived within the time limit |
| Two returns at the same moment | One activation |
| Wayland, XWayland and no-display combinations (five) | Correct result, no tool run |
| Real desktop, read-only listing, counts only | Real output parsed: 5 of 5 windows |
| Unity Linux player file (read, not run) | `UnityPlayer.so` contains the name `_NET_WM_PID`, which supports the handoff's assumption but does not prove it |
| Stray processes after all runs | None from this work |

My first test run stopped after 268 checks because my scratch copy lacked the built server. All 50 focus checks had
passed by then. With the server built, the full run passed. One probe also failed at first because my probes ran in
parallel and disturbed its script. It passed when run alone.

## Findings

### 1. NOTE — the suggested host lines have the wrong indentation

In the handoff, the first block is indented 8 spaces, but "straight after `self.player = subprocess.Popen(...)`" is
inside a `try:` and needs 12. Pasted as written, Python refuses the whole host file: `SyntaxError: expected 'except'
or 'finally' block`. Indented four more spaces, it compiles and works.
**Reproduce:** paste the block into a copy of the host and run `python3 -m py_compile` on it.
**When connecting it:** indent that block by four more spaces. The second block is correct.

### 2. NOTE — switching away in the last second is missed

The program looks about once a second. If the player switches to another window and the 3D view closes before the
next look, the map is still brought to the front. The handoff says "about once a second" but does not spell this out.
**Reproduce:** sample with the 3D window active, make a terminal active, close the player before another sample.
Result: `Activated`, not `MovedAway`.

### 3. NOTE — one slow tool call at the start loses the return for that walk

If `xprop` or `wmctrl` takes over 1.5 s when the walk starts, the program gives up for the whole walk
(`ToolFailed`). It is safe, but a very busy computer could cause it. One retry would help.
**Reproduce:** make the first fake `xprop` call sleep past the limit, then let later calls work.

### 4. NOTE — a similar title can be taken for the map

Any title starting with `Woodland Rack Map ` counts, including a text editor showing `Woodland Rack Map notes.txt`.
This only matters if that is the only match, or is the active window. When the player has just clicked in the map,
the map is active and was picked correctly.
**Reproduce:** list only the editor window, with a terminal active. It is remembered instead of `NoMatch`.

### 5. NOTE — a broken link in `PATH` crashes the focus program

If a `PATH` folder holds a broken link named `xprop` or `wmctrl` ahead of the real tool, the program stops with an
unhandled `FileNotFoundException` (`BrowserFocus.cs`, `FindTool`). That contradicts "a missing tool … leads to a
quiet do nothing". The walk and its save are not affected, because this is a separate process.
**Reproduce:** put a link to a file that does not exist, named `xprop`, first in `PATH`.

### 6. NOTE — a tool that exits but leaves a child behind is not fully cleaned up

If a tool finishes while something it started still holds its output, the time limit works but that child is not
stopped. The real `xprop`, `wmctrl` and `xdotool` start no children, so this needs an unusual wrapper script. The
handoff's "killed together with anything it started" holds only while the tool itself is still running.
**Reproduce:** a fake `xprop` that runs `sleep 8 &` and exits.

### 7. NOTE — process-number reuse has no permanent test

The behaviour is right (see the table), but no launcher test would fail if the start-time comparison were removed.

### 8. NOTE — the Windows compile log does not name its project

`desktop-build-final.log` shows a successful build but not which project was built. I did not repeat that build. The
unchanged Windows files are my main evidence for the Windows path.

## Not tested

- Real activation on any desktop, including whether Cinnamon accepts `wmctrl -a` or needs `xdotool`.
- The real Unity player: its window's process ID, how it closes, and full-screen behaviour.
- Real Wayland or XWayland sessions, several physical monitors, or real Firefox and Chrome windows.
- The Windows app running on Windows.
- The builder's ten mutations were checked from the logs, not run again.

The handoff's five-minute manual test covers the first two items. It should be done before anyone says the feature
works for the player.

INTEGRATION DECISION: APPROVED
