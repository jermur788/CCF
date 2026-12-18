# B13 Windows package: independent review

> **Renamed B13 → B14 by the owner after approval (2026-12-18).** The package is now `CCF-Simulator-20261218-B14-Windows-x64.zip` in the B14 build folder. Its bytes and SHA-256 (`a94b82fac56c226cc3ddeb31d1294d0ee26fe23a9c47816536660a1986a604fd`) are unchanged. The text below is as built and reviewed, under the B13 name.

Reviewed on Linux on 2026-12-18 by a fresh reviewer from a different model family from the builder. This was a review only. The package, the B13 build folder, the stage commit and all product files were left unchanged. Nothing was pushed, merged, tagged, uploaded or written to an external drive.

**Result: no blocking findings.** The package matches its source and inputs. An independent rebuild reproduced all 500 files byte for byte. The B11 playtest fixes are present in the shipped server and work when it runs.

## What was reviewed

| Item | Value |
|---|---|
| ZIP | `CCF-Simulator-20261218-B13-Windows-x64.zip` in the B13 build folder |
| SHA-256 | `a94b82fac56c226cc3ddeb31d1294d0ee26fe23a9c47816536660a1986a604fd` |
| Size / entries | 803,421,316 bytes, 553 entries, 500 files |
| Source | `4a8786bad1482feb60e3abf364122dad0ccfc4a5`, equal to fetched `origin/integration/2d-sim` |
| Stage commit | `d1807af77bb11f58c57f272109218d9fd0bb43af`, local branch `stage/ccf-unified-windows-b13-20261218`. Its only change on top of the source is `B13-PACKAGE.md`. |
| Game input | `CCF-S1-20261217-B10-3daea92-Windows-x64.zip`, `cfc5862892570f0e2f0fc213767c8f6f7dadc8d0ef595a35208f4867dee9d4df` |
| Comparison | B11 `CCF-Simulator-20261218-B11-Windows-x64.zip`, `54b7e2a663cb472eba8772487448161a5c40f3b3543f370aa46f88afd583f0e1` |
| Review branch | `review/ccf-unified-windows-b13-package-20261218`. This report is its only change on top of `d1807af7`. |

All work was done in a private review scratch folder. Package inputs were read or copied from their original locations and never modified there.

## Results by check

| # | Check | Result |
|---|---|---|
| 1 | ZIP identity | PASS. `sha256sum -c` on the sidecar is OK. Size is 803,421,316 bytes, with 553 entries, 500 files and 553 unique names. The B11 and game ZIP hashes match the brief and their sidecars. |
| 2 | Independent rebuild | PASS. **All 500 files are byte-identical** to the B13 ZIP; see below. |
| 3 | UnityPlayer | PASS. All 157 files are byte-identical to the 3daea92 game ZIP and to B11, with none missing or extra. |
| 4 | Changes from B11 outside UnityPlayer | PASS. No files were added or removed. Exactly four binaries changed, and each change is explained by the source diff and build stamp; see below. |
| 5 | Forbidden contents, PE kinds, privacy | PASS. Only the accepted TrustTables URL exception and the guard's five built-in Unity source exceptions were found. |
| 6 | Fixes in the shipped bits | PASS. Checked with the packaged server DLLs, the served page and Chromium. |
| 7 | Rack 2 `TaskCanceledException` | **Environment limit, not a product defect** (note N1). The real Unity Player sequence was not reproduced. |
| 8 | Protected folders | PASS. B06–B11 and Incoming are unchanged; see below. |
| 9 | Handoff accuracy | PASS. All checked statements are accurate, including the limits. Notes N2 and N3 add detail. |

### 2. Independent rebuild

Setup:

- Made a fresh local clone of the repository, set its origin URL to the same public remote, and checked out `4a8786ba` (detached, clean).
- Used a `DOTNET_ROOT` exposing only SDK 8.0.133 and a private `TMPDIR` and `DOTNET_CLI_HOME`.
- Used the B08 publish targets, copied and checked with `cmp` against the original.
- Set `SatelliteResourceLanguages=en`, `UseSharedCompilation=false`, `MSBUILDDISABLENODEREUSE=1`, unset `ZIP`, and pointed `P0_SEED` at the pinned P0 seed, which has SHA-256 `9a99f781…34b3`.

The game ZIP was extracted into an empty folder: 157 files, no symlinks.

```bash
bash Tools/CcfUnifiedLauncher/package.sh "<extracted 3daea92 folder>"
```

The build exited 0 with no warnings. It reported PE32+ x64 GUI `CCFSimulator.exe`, DLL `Browser/WebView2Loader.dll` and console `Server/sitkap1-ui.exe`, and the packaged P0 pin was OK.

The rebuilt ZIP's own hash differs, because ZIP timestamps differ. Comparing the uncompressed members gave 500 against 500, identical names and **0 differing files**:

| File | SHA-256 (B13 = rebuild) |
|---|---|
| `CCFSimulator.exe` | `627650cad4772de23caa6cf730a59d483ef3379181d514858ec818b9d92ab288` |
| `Server/sitkap1-ui.dll` | `272619bb06fa2f2152cc0eda4de5e290d6b6cb1732fa64b46f0a408751995822` |
| `Server/SitkaP1.Core.dll` | `c811295ca94a2d08c00b9bd643ff872b3c73db777317ee02cbe967c8d677ff15` |
| `Server/sitkap1-ui.exe` | `5603b3d2c0fe8ea64b418c219fff4e0afcdcecc03b784d71f291348a5036e027` |
| `Server/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (pin) |

Restore selected 8.0.33 for the NETCore, WindowsDesktop and AspNetCore win-x64 runtime packs, and WebView2 1.0.2792.45, as the handoff says. This can be seen in the `Notices/` folder names.

### 4. The four binaries changed from B11

`git diff 33c432b5 4a8786ba` changes only `src/Ui`: server C#, `multi/` web files, tests and documents. Nothing changed under `src/Core` or `Tools/CcfUnifiedLauncher`.

| File | B11 → B13 | Explanation |
|---|---|---|
| `Server/sitkap1-ui.dll` | 86,146,560 → 86,155,264 bytes | Contains the new server code: the `stumps` field in the rack snapshot, Working Mixed Forest display candidates and the review gate. It also embeds the web files. All 113 files selected by the 103 `EmbeddedResource` patterns in `SitkaP1.Ui.csproj` occur **verbatim** inside the packaged DLL. |
| `Server/sitkap1-ui.exe` | 151,552 bytes, unchanged size | After normalising the build stamp from `4a8786ba…` to `33c432b5…` (one UTF-16 occurrence), **0 bytes differ**. |
| `Server/SitkaP1.Core.dll` | 3,081,216 bytes, unchanged size | Stamp normalised (one UTF-8 and one UTF-16 occurrence), then **20 bytes differ**. This is consistent with the header timestamp field and module ID of a deterministic rebuild with a new source ID. |
| `CCFSimulator.exe` | 145,973,712 bytes, unchanged size | Stamp normalised (two UTF-8 and three UTF-16 occurrences), then **71 bytes differ**. This is consistent with the same fields in the embedded copies plus the bundle ID. |

The ZIP entry order differs from B11 at one position (note N3). The set of 553 names is identical.

### 5. Forbidden contents, PE kinds and privacy

**PE kinds** (independent header parser): 410 PE files.

- 255 are PE32+ AMD64: 27 native and 228 mixed or ReadyToRun managed.
- 155 are PE32 IL-only AnyCPU, with no `32BITREQUIRED` or `32BITPREFERRED` flag.
- No other kinds, and no `.dll` or `.exe` without a PE header.

**Contents:**

- No symlinks, unsafe paths, duplicate names, PDBs, saves, preferences, logs, DontShip, `libonigwrap.dll`, `.p0ref`, launcher `output/`, satellite culture folders, or Razor Pages files or dependency entries.
- The only names containing "test" are the expected Unity test-framework licence notices under `UnityPlayer/Notices/`.
- The top level has exactly `Browser`, `CCFSimulator.exe`, `Notices`, `README.txt`, `Server` and `UnityPlayer`.
- The ZIP comment is empty. Every entry carries only the standard Info-ZIP timestamp and numeric UID/GID extra fields, and no entry comments.

**Privacy.** The guard was the unmodified `36a51031:Tools/Build/S1B/private_ids.py`. Its search terms were:

- the Unity IDs from `ProjectSettings.asset`;
- `local_terms()`: account names from git config and the remote owner, the OS user and the Unity licence IDs;
- the home, repository, worktree, scratch and asset folder paths;
- `CCF Agent`, `agent@ccf.local`, `ccf.local`, `noreply@anthropic.com`, `Co-Authored-By`, the owner's email address and its domain, and `.t3/worktrees`.

The guard checks UTF-8, both UTF-16 byte orders and percent-encoded paths.

- **Without masking:** the only hit is one account term in `Server/SitkaP1.Core.dll`.
- **Masking the two exact public URLs from `TrustTables.cs`:** this covers two UTF-16 occurrences and leaves **0 hits** across all 500 files and every member name.
- **Built-in exceptions:** the guard printed its five Unity source exceptions, two in `UnityPlayer.dll` and three in `included-assets.txt`.
- **Extra case-insensitive raw sweep** for name fragments, mail domains and host-path fragments: the only matches were `ProtoNegoStatus`/`ProtoNegoExt` in .NET's `System.Net.Security.dll` and its bundled copy, which are false positives.

### 6. The fixes, checked against the shipped bits

**Runtime used:** a private copy of the .NET 8.0.33 runtime with `Microsoft.AspNetCore.Mvc.RazorPages.dll` and its deps entry removed, to match the packaged server.

**Host folder:**

- The three application DLLs were extracted from the B13 ZIP: `sitkap1-ui.dll`, `SitkaP1.Core.dll` and the pinned `SitkaLab.Core.dll`, whose hashes are listed above.
- The framework-dependent Linux `deps.json` and `runtimeconfig.json` came from a Release build of the same commit.
- The packaged fixtures are byte-identical to the source fixtures.

**Settings:** Chromium 159 (`/usr/bin/chromium-browser`) with `CCF_ANGLE=gl`.

```bash
UI_DLL=<host folder>/sitkap1-ui.dll DOTNET=<private 8.0.33>/dotnet node --test tests/b11-playtest-fixes-20261218/*.test.mjs
```

**9 passed, 0 failed.** Tests 7–9 ran against the packaged server:

- **7:** the starter guide example `MA-A-0099` is 26.2 cm against a 24.8 cm maximum among its neighbours.
- **8:** Working Mixed Forest has **94 proposals**. Proposals and map flags agree across all 3 racks, and no proposal has a larger neighbour.
- **9:** the Year 4 walk snapshot has exactly one harvested stump record in Rack 1, `inBuffer=false`, with matching position, DBH and `fellYear` 0, and the same record in Rack 2 with `inBuffer=true`. The retained crop tree stays standing, and there is no phantom standing stem.

Tests 1–6 are source-level checks. They import the JS from `src/Ui/multi`, so see note N2.

```bash
UI_DLL=<host folder>/sitkap1-ui.dll ... node tests/b11-playtest-fixes-20261218/drive.mjs
```

**7/7 checkpoints passed**, at 1280 × 720 with WebGL on and no page problems. This drives the page the packaged DLL serves:

- **Opening:** exactly one visible `.title0`, identical to the intro title. The veil label and the walk heading both read "Opening the woodland in 3D…". The progress bar is visible, and the title does not overlap the walk dialog.
- **Starter example** is on screen.
- **Tab and Shift+Tab** cycle marked Crop Trees when no candidates remain, at Years 4 and 12.
- **Extend** works with manual tending at Years 8 and 12. The second review's prompt matched "third thinning".
- **Stage 4** stays locked at Years 8 and 11 and starts at 12.

The source diff confirms the old Rack 1 wording is gone from the shipped page. Before the fix, `walk.js` set `'Opening Rack ' + (index + 1)` for every walk, including the intro, and that text is replaced by `openingTitle()`. Neither "Loading rack one", "Loading rack 1" nor "loading rack one" occurs in the packaged DLL in UTF-8 or UTF-16. "Opening the woodland in 3D" occurs twice, once from `main.js` and once from `walk.js`.

**Independent `UnityBridge.Tests`.** This ran in the review clone, as a Linux Release build of the same commit: **809 checks passed**, with zero build warnings or errors. It covers the new harvested stump after execution, the stump respecting a 0 m buffer, and the snapshot key order with `stumps` appended last.

**3daea92 compatibility, from source only.** The 3daea92 Player reads the rack snapshot with keyed `JObject` access and has no exact-key-set check. It does not mention `stumps` anywhere under `Assets/ForestPrototype/Bridge`, so it ignores the field, as the handoff says. This was not run on Windows.

### 7. Rack 2 `TaskCanceledException`

What the builder's evidence shows:

- The player log for the failed Rack 2 walk has `CCF_BRIDGE_STOP TaskCanceledException` followed by `CCF_BRIDGE_NOTICE`.
- The recording proxy completed only the first `GET walk` (200, 107 ms). The `POST lock` never completed.
- The stand-in Player was L22 (`36a51031`). The swap space on this machine was full at the time.

Why it is not a product defect:

- **Where the timeout comes from.** The Player's `HttpClient` has `Timeout = 5 s`. A request that takes longer is cancelled and raises `TaskCanceledException`.
- **The shipped game handles it the same way.** `RackSession.cs` is identical in L22 and 3daea92; between them only `RackGround`, `RackSaplings` and `RackStand` changed. In both, `Walk()` catches the exception, logs only the exception type, sets "The connection to Management was lost. Check that it is running and reopen the woodland." and shows the bridge notice. Credentials are never printed. If the lease was never acquired, the Player has nothing to unlock.
- **B13 did not touch the failing route.** The `lock` route (`ChangeLeaseAsync`) is a short `SyncLock` section with a small JSON reply. In B13, `MultiApi.UnityBridge.cs` changed only to add `stumps` to `rack-snapshot`, so the lock path is the same as B11's. `DisplayCandidates` runs only in Working Mixed Forest, not in the tutorial woodland where the failure happened.

**Measurement.** The packaged server ran with a live WebGL page at 1600 × 900. A script emulated the 3daea92 Player's exact request sequence with the Player's 5 s timeout and the page's real `Origin`: `GET walk`, `POST lock {}`, `GET walk`, `GET rack-snapshot?rack=N&bufferM=25`, a 1.5 s wait, then lease renewal and `unlock`.

- It ran for the intro walk and then 3 rounds of Rack 1 and Rack 2 walks started from the page.
- **All 49 requests returned 200. The slowest took 32 ms, against the 5,000 ms limit, and no lock took more than 17 ms.**
- The page reported "Returned from 3D walk" after every walk, with no page problems. About 2.4–2.7 GB of memory was available throughout.

**Verdict:** an environment limit. The timeout needs the Player, Chromium with WebGL and the server to stall together under swap exhaustion. It is not caused by B13 and is not specific to B13. It is handled cleanly on the Player side.

**Not observed:** after a mid-lock Player failure, the builder's harness timed out and tore down the run, so the page's own recovery was not seen. By design, the page offers Cancel and, after 20 s, "has not opened yet… cancel and try again". The B11-line Cancel and Player-close paths were exercised successfully in the builder's complete run.

### 8. Protected folders

I took a snapshot of B06–B11 and Incoming at the start and end of the review: SHA-256, size and modification time for every file, plus directory entries. The snapshot script is a copy of the builder's.

- 30 files. The start and end snapshots are identical. Both equal the builder's recorded "before" and "after" snapshots, which are themselves identical. The only difference is locale sort order, which disappears after a C-locale sort.
- All 16 `.sha256` sidecars under the build and Incoming folders verify, including superseded copies and B13.
- The B13 folder still holds exactly the ZIP and sidecar, with unchanged size and modification time.

### 9. Handoff accuracy

All of these were confirmed:

- the input hashes, the ancestry of `aee7c5e5`, `b6b46b6f`, `46b10d4b`, `9d69b0ea` and `33c432b5` from `4a8786ba`, and the runtime pack and WebView2 versions;
- the sizes and counts, the folder layout, the PE counts, the four-binary change and the 71/20/0 byte differences;
- the game identity: `build-identity.json` and `package-manifest.json` name `CCF-S1-20261217-B10-3daea92`, git `3daea920…`, Unity 6000.6.0f1, Windows-x64 and Minimal stripping;
- 143 images in `included-assets.txt`, one of them HDR, with `CcfOpeningTitle.png` as the only splash image and no `CcfSplashBackground` anywhere.

The limits are stated accurately. The Unity splash-title change and visible 3D stumps are not in this package, because 3daea92 has no stump reader and no new title code. Only the Management side of item 1 and the server-side stump data are delivered.

## Findings

No blocking findings.

- **N1 — note (environment): Rack 2 bridge timeout under memory pressure.** See section 7.
  - **To reproduce:** run L22 or 3daea92, Chromium with WebGL and the server on a machine with swap exhausted, then open a second rack walk. Expected: `CCF_BRIDGE_STOP TaskCanceledException` and the "connection to Management was lost" notice.
  - **Without memory pressure:** the bridge requests take 1–32 ms.
  - **Suggested follow-up, not required:** a native Windows run should include walking Rack 2 after Rack 1, with the WebGL map on.
- **N2 — note (test coverage and record-keeping): source-level tests.** `b11-playtest-fixes-20261218` tests 1–6 (Tab, Extend, Stage 3 gate, title source) import JS from `src/Ui/multi` rather than the served page. If they were the only evidence, they could pass while the shipped DLL was stale.
  - **For B13 this is covered:** all 113 embedded web files are byte-identical inside the packaged DLL, the independent rebuild matches, and `drive.mjs` passes against the packaged server.
  - **For future handoffs:** cite `drive.mjs`, or an embedded-resource comparison, as the evidence that the shipped bits contain the fixes.
- **N3 — note (cosmetic): ZIP entry order.** The order differs from B11 at entry 5 (`Server/sitkap1-ui.deps.json` against `Server/sitkap1-ui.dll`), because `zip -r` follows filesystem order. The names and file contents are unaffected.
- **N4 — note (performance, outside package scope): Working Mixed Forest candidate check.** `DisplayCandidates` compares every living tree with every other (O(N²)), only in Working Mixed Forest, on candidate and view reads.
  - **At the current scale (720 trees):** the whole 9-test suite, including the Working Mixed Forest stand, finished in 4.5 s.
  - **Larger custom woodlands** were not measured.
- **N5 — note (known, already recorded): walk-rack assertion.** The known `walk-rack/walk.test.mjs` text assertion, "no new marks staged", came before this package and is listed in the handoff. It was not rerun.

## Commands run (summary)

```text
git fetch origin; git checkout -b review/ccf-unified-windows-b13-package-20261218 d1807af7        -> HEAD d1807af7
git rev-parse origin/integration/2d-sim                                                           -> 4a8786ba…
git diff --stat 4a8786ba d1807af7                                                                 -> 1 file (B13-PACKAGE.md)
git diff --stat 33c432b5 4a8786ba                                                                 -> src/Ui, tests, docs only
sha256sum -c <B13 sidecar>; sha256sum -c <every .sha256 under Builds and Incoming>               -> all OK
python3 -I cmpzip.py <B13> <B11> <3daea92>          -> 157/157 UnityPlayer identical to both; 4 changed; 0 added/removed
bash snap.sh (start and end)                        -> 30 files identical to each other and to the builder's before/after
bash Tools/CcfUnifiedLauncher/package.sh <3daea92>  -> exit 0, no warnings
python3 -I cmp2.py <B13> <rebuild>                  -> 500/500 identical
stamp-normalised byte compare vs B11                -> exe 0, Core 20, launcher 71
embedded-resource check                             -> 113/113 source web files verbatim in packaged sitkap1-ui.dll
python3 -I scan.py (private_ids.py @36a51031 + extra terms) -> 0 hits after masking the 2 TrustTables URLs
PE/CLR header parse                                  -> 255 PE32+ x64, 155 IL-only AnyCPU, 0 other
node --test tests/b11-playtest-fixes-20261218/*.test.mjs (packaged DLLs)  -> 9 pass, 0 fail
node tests/b11-playtest-fixes-20261218/drive.mjs (packaged DLLs, WebGL)   -> 7/7 PASS, no page problems
dotnet build + run tests/UnityBridge.Tests -c Release (review clone)       -> 0 warnings, 809 checks PASS
bridge-timing.mjs (packaged DLLs, WebGL page, Player request sequence)     -> 49/49 200, max 32 ms
```

All processes started by the review (server, Chromium, node) exited, and none were left running. Large extractions were removed from the review scratch folder.

## Not tested

- Native Windows: WPF, WebView2, preference bootstrap, fullscreen, desktop Quit and the 3daea92 Windows Player.
- Any real Unity Player run: neither L22 nor 3daea92 was run. The full seven-walk Linux end-to-end and the WebGL seven-walk run were not repeated. Section 7 used an emulated Player request sequence instead.
- Launcher `test.sh` (211), `WindowsFile.Tests`, `playtest-fixes-20261217` and `walk-rack` were not rerun.
- Manual map clicks and the full planting form workflow.

PACKAGE DECISION: APPROVE
