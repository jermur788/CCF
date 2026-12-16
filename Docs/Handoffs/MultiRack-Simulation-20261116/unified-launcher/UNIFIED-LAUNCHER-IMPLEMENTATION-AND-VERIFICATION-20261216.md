# CCF Windows launcher implementation and verification · 16 December 2026

**Updated after review.** The first independent review returned NEEDS CHANGES on `8e66c292`. The findings, the fixes and the new evidence are in `UNIFIED-LAUNCHER-REVIEW-AND-REPAIR-20261216.md`. Package figures and test counts in this file describe the repaired source.

**Blocked for a Windows management playtest.** The unchanged server deliberately refuses Windows. In `src/Ui/Program.cs`, startup calls `PlayerWorkPlanAdapter.Open`, then `AnnualEngine.Open`, `FixtureAccess.ReadDerived` and `NoFollowRead.RequireSupportedPlatform`. The latter requires Linux x64. Expect `REFUSED PlatformUnverifiable` and exit 2 before a listener opens. Both `Phase1SaveSlots` and `SaveV3Slots` also enforce platform restrictions. The launcher translates the refusal into a plain explanation and leaves the walk available. The Linux tests exercised that message with a substitute process. Actual Windows behaviour remains unverified. The owner needs to decide how to support safe fixture access and both save stores. Replace the whole Server folder with an approved compatible publish when available. No bypass or changes to protected code.

**No rack bridge.** No Unity argument reader, server bridge or lock, or map control was found. A search for the argument, bridge routes and rack-opening text across the fetched remote tips covered 135 distinct Assets trees and 205 distinct lab UI trees. The launcher can supply one `--ccf-bridge-url=<url>` argument for a local URL, hide and lock management during that walk and release the lock on exit. Only independent walks are offered. The option spelling is provisional until the receiver exists. No protocol, shared save, live rack transfer or server-side lock is implied.

**Private review package only.** No Windows Unity build was supplied. The ZIP includes an empty UnityPlayer directory. Both choices need their respective payloads before the full experience can be accepted.

## Scope and status

- Primary implementation on `feat/ccf-unified-windows-launcher-20261216`. Base and working context were live `origin/integration/2d-sim` at `927a5863589d37faa4ec0e7bf9e98c03d1811f65`. The packet supplied the file ownership. The checkout began clean. The remote branch name was free.
- First implementation head `63871fa6e3d8ac200b4e5f1beb59940adaab6ebd`, launcher code repaired in `398e0497fbed655eee8896838ea1552d939deb06`, smoke script repaired again in `b33efbe4f77f061e43e4e5125160a16d2d238cd6`. Later commits change documents only. To identify its commit run `git log -1 --format=%H -- Docs/Handoffs/MultiRack-Simulation-20261116/unified-launcher/`.
- Implemented on the task branch, ready for independent source review. No integration, Windows verification, Unity build, acceptance or public release. The older milestone's Unity candidate gate remains with the owner.
- All source is under `Tools/CcfUnifiedLauncher/`. Core holds the net8.0 process lifecycle, paired announcement parser, origin checks, lock and preference persistence. Desktop holds the WPF window, manifest, WebView2 host and Windows lifetime calls. Tests contains the console runner and Node storage test. The remaining files are build settings, ignore rules, README, test, packaging and PowerShell scripts. This handoff and the review record beside it are the only changes outside that directory.
- No changes to tracked lab files, Unity assets or metadata, coordination, simulation rules, save formats, frozen references, project packages or settings. Only Microsoft.Web.WebView2 1.0.2792.45 was added to the new desktop project. No test packages.

## Behaviour and design

- A per-desktop-session mutex rejects duplicate launchers. Before any child starts, the launcher assigns itself to an unnamed Windows job with kill-on-close and keeps its non-inheritable handle open until process teardown. Children inherit job membership at creation. If setup fails, launch stops. Normal close asks before discarding either session, disposes the view, asks the player window to close and sends Ctrl+C to the server's private hidden console. Each child has four seconds before a tree kill. Job teardown covers crashes and remaining descendants.
- The only walk target is `UnityPlayer/CCF.exe`, as required by `Tools/Build/S1B/build_windows.py`. The launcher prevents a second walk. A non-zero exit produces a notice. A zero exit is treated as normal.
- Management starts on demand. The server chooses port and token. Both adjacent stdout lines have to agree on the exact loopback address, allowed port, lowercase 64-digit hex capability and page. The launcher discards output and uses fixed error messages. It keeps the same server and view when returning to the choices. Unexpected server death discards the old view and offers a fresh session with an unsaved-progress warning.
- WebView2 uses a private profile under `%LOCALAPPDATA%\CCFSimulator\WebView`. Only the exact map document and its fragments may navigate. Network resources must be below the matching capability path. Embedded data images and encoded lane query values are supported. New windows, external protocols, frames, downloads, browser shortcuts, developer tools, drops and default context menus are disabled. The host provides Alt+Home and a persistent Back button. It fits the map's 1280 × 720 CSS viewport into the remaining window. Verify legibility on hardware.
- The page reads localStorage before it becomes interactive. A document-created script restores seven named keys only in the top-level map, then captures successful storage changes, removals and resets. The host checks message source and keys before replacing `preferences.json` in the same user folder. Tutorial, unlock, theme, two view settings and two encyclopaedia choices cross port changes. The tutorial dock choice does not: the page keeps it in sessionStorage, for one visit only. Missing or malformed snapshots fall back safely. A crash before a message is processed may lose the latest change. New page keys or different storage methods will need review.
- Both child working directories are the per-user folder. The server also gets that absolute path as XDG_DATA_HOME, placing saves in `ccf-multi-2d-saves`. Unity retains its own save behaviour. The app does not open a public URL or require an internet connection. Native WebView2 networking and machine policy still require inspection.

## Reproduction and Linux evidence

Linux x64 with local SDK 8.0.134, Windows runtime packs 8.0.34, Python 3.15.2, Node 22.22.1 and zip. Run as an ordinary user from the repository root. Supply the approved seed via P0_SEED if its location differs. Packaging also copies and checks the seed when .p0ref is absent.

```bash
export DOTNET_ROOT="$HOME/.dotnet" PATH="$HOME/.dotnet:$PATH"
export P0_SEED=/home/jer/Development/CCF-Recovery-20261205/p0ref-seed
cd Tools/CcfUnifiedLauncher
lab=../MultiRackSitkaP1Lab
# First checkout only. Leave existing references in place and verify before use.
mkdir "$lab/.p0ref" && cp "$P0_SEED"/{SitkaLab.Core.dll,SitkaLab.Core.dll.sha256,provenance.txt} "$lab/.p0ref/"
sha256sum "$lab/.p0ref/SitkaLab.Core.dll"
cut -d' ' -f1 "$lab/.p0ref/SitkaLab.Core.dll.sha256"
grep '^dllSha256=' "$lab/.p0ref/provenance.txt"
grep '<P0CoreExpectedSha256>' "$lab/src/Core/SitkaP1.Core.csproj"
./test.sh
dotnet build Desktop -c Release -r win-x64 --self-contained true -warnaserror
dotnet clean Desktop -r win-x64 -c Release -v:q
dotnet restore "$lab/src/Ui" -r win-x64
dotnet clean "$lab/src/Ui" -r win-x64 -c Release -v:q
./package.sh
unzip -tq output/CCFSimulator.zip
file output/CCFSimulator/{CCFSimulator.exe,Browser/WebView2Loader.dll,Server/sitkap1-ui.exe}
diff -r "$lab/fixtures/derived" output/CCFSimulator/Server/fixtures/derived
sha256sum output/CCFSimulator.zip
```

All four pin checks and the published DLL matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The P0 builder was never run. Restoring for win-x64 before server clean is necessary after the Linux build changes its restore targets. An initial clean without that restore failed NETSDK1047. An early trial also exposed a missing loose WebView2 loader. Packaging now explicitly copies the x64 loader and checks its DLL flag and actual PE subsystem.

- **71/71 checks passed** with `./test.sh`. The parser rejects hostile hosts, tokens, ports and mismatched lines. A Node VM exercised the injected script with simulated storage, including another origin, frame, different path, removal and clear. The platform refusal test included a synthetic secret and checked the message for leakage.
- The real Linux server ran from a copy with write bits removed and a failed write probe. GET /multi returned 200 with the expected module. A real fenced named save returned 200, appeared under the supplied user directory and survived termination and restart with a fresh session. The fake player tested ordinary exit, duplicate prevention, bridge argument, lock, ignored interrupt, timed kill and unexpected exit. Closing with both children active left zero owned processes. No existing server was signalled.
- Negative control in a disposable archive of launcher Core, Tests and Directory.Build.props only. Changing the finally assignment from `ManagementLocked = false` to `ManagementLocked = bridge != null` made the runner fail the lock-release check immediately after the timed kill. The checkout retained the working version.
- Clean Release cross-publish of both projects with warnings as errors produced **0 warnings and 0 errors**. PE32+ x86-64 GUI launcher, x64 WebView2 loader DLL and x64 console server confirmed. The server includes coreclr, hostfxr, Kestrel, the embedded page and matching derived fixtures. ZIP integrity and recursive fixture comparison passed. No source or PDBs in the package.
- Ignored local `Tools/CcfUnifiedLauncher/output/CCFSimulator/` contains 344 files, 379,351,453 bytes by du -sb. The root contains CCFSimulator.exe, README.txt, Browser, Notices, Server and UnityPlayer. `Tools/CcfUnifiedLauncher/output/CCFSimulator.zip` is 192,775,826 bytes (183.85 MiB), SHA-256 `632ef9cf829b0975ca8007787bcf77c7287200e734c47b054f9d271587d82ff4`. No binaries or archives in Git. For a supplied build use `./package.sh "/absolute/path/to/unpacked/build-containing-CCF.exe"`. The reviewer exercised this optional path with a stand-in build, not a real one.
- Notices include runtime pack notices and licences, WebView2 terms, three.js MIT, Figtree and Newsreader OFL, woodland data attribution and map asset notes. Preserve the full Unity tester package including its notices. Public asset rights and release licensing remain owner gates.
- The executable is unsigned. SmartScreen or Smart App Control may warn or block launch. Record the result without disabling protections. The private runtime needs a writable user profile and temporary extraction space. Windows policy, nested jobs, console delivery, WebView2 version, high DPI and Unity behaviour remain native risks.

From the repo root, the first command below must print nothing and both Git checks must exit zero. The implementation passed the fence and the tracked lab diff was empty.

```bash
base=927a5863589d37faa4ec0e7bf9e98c03d1811f65
git diff --name-only "$base" HEAD | grep -vE '^(Tools/CcfUnifiedLauncher/|Docs/Handoffs/MultiRack-Simulation-20261116/unified-launcher/)' || true
git diff --exit-code "$base" HEAD -- Tools/MultiRackSitkaP1Lab Assets Docs/Project/coordination
git diff --check "$base" HEAD
```

## Native Windows checklist · all outstanding

No Windows, Wine, Windows PowerShell 5.1, Unity, browser runtime or rendered player verification occurred here. Record Windows version, GPU, resolution, scale, build IDs, runtime version, observations and failures. Do not include capability URLs in evidence.

### First run the standalone Unity ZIP

- [ ] On a Windows x64 laptop with no Unity Editor, extract the authorised standalone tester ZIP into a fresh folder. Keep the whole directory together. Double-click CCF.exe and record any Windows protection or launch warning.
- [ ] At 1280 × 720 and the laptop's native resolution, inspect title, prompts and menus for crisp readable text. Repeat with higher Windows scaling. Navigate with mouse, Tab, arrows, Enter and Escape. Walk, look around and interact.
- [ ] Press F10 to open the session menu. Resume, make a visible change, save and quit cleanly. Confirm CCF.exe exits. Relaunch and load the save. Verify the change persists.
- [ ] Walk and turn through dense woodland, open menus and continue playing. Record frame rate, any stalls and whether motion stays smooth. Quit and check Task Manager for leftover player or crash-handler processes.

### Then run the combined folder

- [ ] Extract the launcher ZIP to a different clean folder without an installed .NET runtime. Double-click CCFSimulator.exe before adding Unity. Check the two equal choices, missing-player explanation, keyboard focus, readable layout and no terminal or address bar. Try a second launch and confirm a single instance. Close.
- [ ] Copy the entire tested standalone folder's contents directly into UnityPlayer so UnityPlayer\CCF.exe, UnityPlayer.dll, CCF_Data and Notices are together. Start the launcher again by double-click. Choose Walk. Use Alt+Tab to return, verify a second walk is unavailable, quit the walk normally and check for a quiet return.
- [ ] Choose Manage on the current server. Expect a plain explanation of the Windows file limitation. Immediately launch Walk again. End only this test player in Task Manager and check for an unexpected-exit notice and enabled choices.
- [ ] With a walk open, close the launcher. Choose No and verify the walk survives. Repeat and choose Yes. Check all owned processes exit. Repeat from a read-only install and compare the folder before and after.
- [ ] With the launcher closed, run the following command in Windows PowerShell 5.1 from the checkout root, substituting the unpacked path. The script stages a temporary copy with a windowed stand-in and grandchild, tries management, kills the launcher alone, then confirms graceful closing on a second run. Require two PASS lines and no surviving descendants. It does not qualify Unity. Windows blocks scripts by default, so the command allows this one run only and changes no setting.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Tools\CcfUnifiedLauncher\smoke.ps1 -Folder "C:\CCF Test\CCFSimulator"
```

### Repeat with an approved Windows-capable server

- [ ] In another fresh copy replace Server as a unit. Disconnect from the internet. Choose Manage. Verify the map opens inside the same window and no terminal, address bar or external browser appears. Check the missing WebView2 Runtime explanation on a suitable test machine and confirm Walk still works.
- [ ] Use Tab, F6, letters, dialogs and the skip link. Check visible focus and legibility at 1280 × 720 and high DPI. Test Ctrl+R, F5, Alt+Left, F12, right-click, drops and external links. Verify no reload, external navigation, downloads or developer tools. Check network activity for unintended outbound requests.
- [ ] Start an unsaved plan. Use Back, launch an independent walk and return using Alt+Tab and Manage. Check the same plan remains. Repeat via Alt+Home. Confirm there is no rack-linked control.
- [ ] Change theme, brightness and contrast, progress through the tutorial and earn the Builder unlock. Save a named game. Close with confirmation, reopen and check settings, unlock, tutorial and load. Inspect %LOCALAPPDATA%\CCFSimulator. With the app closed, move preferences.json aside, try a damaged copy, then restore the original. Check management can still open.
- [ ] End only this launcher's sitkap1-ui.exe in Task Manager. Check the unsaved-progress warning, restart action, new session and named save recovery. Try cancelling close from the choices with a hidden map.
- [ ] With WebView2 missing, choose Manage, install the runtime, choose Manage again and close. The second server should also stop promptly, not after a four-second wait.
- [ ] Repeat normal close and forced termination with both views active. Verify graceful server console interruption and player window close where possible, timeout fallback otherwise, and no surviving owned server, Unity, crash-handler or WebView2 processes. Repeat the smoke script and record results.
