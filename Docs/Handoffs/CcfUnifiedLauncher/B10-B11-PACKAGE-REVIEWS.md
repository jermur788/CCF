# Independent reviews: B10 and B11 Windows packages

Both packages were approved on 2026-12-18. Each review was a fresh, read-only GPT-6.3 Astra thread at high effort, on the priority tier. The host reported `gpt-6.3-astra` as the model that actually ran. Both packages were assembled by Claude Opus 5.5 at high effort, in fast mode.

| Package | ZIP SHA-256 | Source | Packaging handoff | Verdict |
|---|---|---|---|---|
| B10 `CCF-Simulator-20261218-B10-Windows-x64.zip` | `705ad14f41865b7d6f60e2f0cdab44979001ecc7d6e244f826ffd67031ae5564` | `991c48c5` + unchanged B09 game (`26deb8e0…`) | `f170812e`, `B10-PACKAGE.md` on `stage/ccf-unified-windows-b10-20261218` | **APPROVED** |
| B11 `CCF-Simulator-20261218-B11-Windows-x64.zip` | `54b7e2a663cb472eba8772487448161a5c40f3b3543f370aa46f88afd583f0e1` | `991c48c5` + cherry-pick `33c432b5` of bridge `0f81f858` + Unity player `3daea92` (`cfc58628…`) | `c1644af1`, `B11-PACKAGE.md` on `stage/ccf-unified-windows-b11-20261218` | **APPROVED** |

The reports are recorded below as returned, with one change: local file links are removed. Each reviewer's scratch scripts and logs lived outside the repository and are not kept.

**Not verified by either review:** native Windows (WPF, WebView2, fullscreen, the desktop Quit handling) and the Windows Unity player. B11's planted saplings were checked as data reaching the 3D walk, not as drawn in 3D.

## Post-submission follow-ups (owner, 2026-12-18)

These are the two non-blocking B11 notes, deferred until after the current submission:

1. **Session identifier in walk data.** The rack snapshot's `fence.sessionId` carries the existing session identifier. It isn't a secret, and both the B09 and `3daea92` players require it. Review whether the walk can use a narrower fence token.
2. **No separate cap on saplings sent to the server.** `MultiApi.UnityBridge.cs` `PlantedSaplings`: the spatial buffer is capped at 40 m, and Core's spacing limits density, but there is no explicit sapling count or response-size ceiling. The Unity client has an 8 MiB response limit. Add a cap, and stress-test very dense planting.

---

## B10 package review: APPROVED

**G2 package acceptance passed. No blocking findings.**

Reviewed `CCF-Simulator-20261218-B10-Windows-x64.zip`.

**SHA-256** `705ad14f41865b7d6f60e2f0cdab44979001ecc7d6e244f826ffd67031ae5564`

Source commit `991c48c56ce7b5174975f84bb4b1d6adeddc43f8`, confirmed against GitHub. Packaging handoff `f170812eeae873816b341e713e1f459af0c05808`.

### Independent verification

| Check | Result |
|---|---|
| Archive integrity | All three ZIP hashes matched their recorded values. B10 has 553 entries and 500 files. |
| B09 comparison | Identical entry names. Exactly five changed files, all expected. |
| UnityPlayer | All 157 files byte-identical to the B09 game ZIP. |
| Frozen P0 | `SitkaLab.Core.dll` matches `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |
| Launcher internals | All 232 embedded bundle entries compared. Only `Launcher.dll` and `CCFSimulator.dll` changed; both contain the approved commit identifier and the expected Quit implementation. |
| Server | All 107 embedded browser assets, fetched over HTTP, matched their source files byte for byte. The changed server behaviour was confirmed at runtime. |
| PE architecture | 255 x64 and 155 IL-only files, with no 32-bit requirement or preference. The launcher bundle also passed separately, with 142 x64 and 88 IL-only binaries. |
| Forbidden files | No prohibited files, symlinks, satellite culture folders, Razor Pages or test leftovers. Unity test-framework licence notices are unchanged. |
| Privacy | Only the two accepted public GitHub URLs and five built-in Unity source references. Zero hits after masking those exact URLs. |

The five changed entries were:

- `CCFSimulator.exe`
- `README.txt`
- `Server/sitkap1-ui.dll`
- `Server/sitkap1-ui.exe`
- `Server/SitkaP1.Core.dll`

The README matches the approved source exactly. The server executable differs only in its embedded commit version. Core differs only in its commit version, PE timestamp and module GUID. These changes agree with the source diff.

### Runtime verification

Headless Chromium at 1280×720, against the packaged server assemblies and the packaged fixture, with an isolated data folder.

| Behaviour | Observed |
|---|---|
| Opening title | "The" starts 3.83 pixels from the horizontal position of the C in Continuous, within the 6.4-pixel tolerance. |
| Plain-browser Quit | Hidden on both the Starting Menu and Settings. |
| Fresh scenario | No premature Restart option. |
| Scenario 1 briefing | The correct uniform, even-aged plantation wording; neither prohibited phrase appeared. |
| Skip to Review | Year 4 reached. Both the server response and the page reported unsaved progress. |
| Restart Scenario 1 | Appeared after the skip, with Cancel focused. Cancel kept Year 4. Confirming returned to Year 0, Stage 1, Step 1, with no unsaved progress. |
| Browser and shutdown | Zero browser errors. The server exited normally. No save files were created. |

### Findings

**NOTE: `tests/walk-rack/walk.test.mjs`**
- **Reproduction:** run `node --test tests/walk-rack/walk.test.mjs` at both `e563786a` and `991c48c5`.
- **Expected:** `Returned from 3D walk — no new marks staged`.
- **Actual:** `Returned from 3D walk`.
- **Assessment:** one pass and one failure on both revisions, reproduced independently. This is an existing mismatch between the source and the test, and does not block B10 packaging.

**NOTE: `Server/sitkap1-ui.runtimeconfig.json`**
- **Reproduction:** run `dotnet CCFSimulator/Server/sitkap1-ui.dll CCFSimulator/Server/fixtures/derived` on Linux.
- **Expected:** the Windows self-contained runtime requires Windows.
- **Actual:** on Linux it exits with code 131, because `libhostpolicy.so` isn't in the Windows package.
- **Assessment:** an expected platform limitation. The unchanged packaged application DLLs ran successfully with a scratch framework-dependent configuration pinned to Linux .NET 8.0.33.

### Commands and methods

```bash
sha256sum *.zip
git diff --stat e563786a..991c48c5
git archive 991c48c5 Tools/MultiRackSitkaP1Lab/src/Ui
python3 check.py
python3 privacy.py
python3 more.py
CHROMIUM=/usr/bin/chromium-browser python3 runtime.py browser
node --test tests/walk-rack/walk.test.mjs
```

The disposable Python checks:
- compared SHA-256 manifests;
- parsed PE and CLR headers;
- unpacked the launcher bundle;
- scanned for private identifiers and encoded paths;
- fetched the embedded assets over HTTP.

The server was restricted to a loopback port, and none of the three excluded ports was used.

### Remaining limitations

Not verified:
- Windows-native running, WPF, WebView2 and fullscreen;
- the desktop app's Quit handling;
- the Windows Unity player.

The builder's long test suites, its Linux 3D walkthrough and a full rebuild of the package were not repeated.

The repository stayed clean, scratch copies were removed, and no build artifacts were modified.

APPROVED

---

## B11 package review: APPROVED

**No blocking findings.** The package matches its claimed composition, and the planted-saplings bridge works with the packaged application DLLs.

### Package identity

| ZIP | Verified SHA-256 |
|---|---|
| B11 combined | `54b7e2a663cb472eba8772487448161a5c40f3b3543f370aa46f88afd583f0e1` |
| B10 combined | `705ad14f41865b7d6f60e2f0cdab44979001ecc7d6e244f826ffd67031ae5564` |
| 3daea92 Unity player | `cfc5862892570f0e2f0fc213767c8f6f7dadc8d0ef595a35208f4867dee9d4df` |

### Verification results

| Check | Result |
|---|---|
| Structure | PASS. Same entry names as B10: 553 entries and 500 files. |
| Unity player | PASS. All 157 files byte-identical to 3daea92. Compared with B10, 138 unchanged and 19 replaced. All 156 manifest-listed hashes and sizes verified. |
| Unused painting | PASS. No `CcfSplashBackground`; the asset inventory lists 143 images. |
| Source composition | PASS. Correct parent commits, an identical cherry-pick patch and changed lines, and an empty Core diff. |
| Browser resources | PASS. All 107 embedded browser resources match the source byte for byte. |
| Frozen reference | PASS. `SitkaLab.Core.dll` matches `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |
| Executable architecture | PASS. 255 x64 and 155 IL-only binaries, with no 32-bit requirement or preference. |
| Forbidden contents | PASS. No symlinks, debug symbols, saves, preferences, test payloads, Razor Pages or satellite folders. Unity test-framework licence notices are present, as expected. |
| Privacy | PASS. Only the two approved public source URLs and five approved Unity source references; no other hits after masking those URLs. Build identity and manifest checked. |
| Earlier builds | PASS. All 11 ZIP checksum sidecars across B06–B11 and the incoming player verified, including superseded copies. |

### Independent rebuild

The reviewer exported the source with `git archive` and published the launcher and server again, using SDK 8.0.133 and cached 8.0.33 Windows runtime packs. The resulting binaries matched B11 **byte for byte**.

| Binary | Reproduced SHA-256 |
|---|---|
| `CCFSimulator.exe` | `5ff4503cdb48c149e9f664c9d56c2490a424770fe92efed42729508307f9edc6` |
| `Server/sitkap1-ui.dll` | `ec67bb66e0a978fdfc6b92dfec47d667f7ceb829e4c3a6705fa100c994052387` |
| `Server/SitkaP1.Core.dll` | `0214f8578cc73ebd68c903b2e4a90df56decccae6f5099876a40261f9e6a18a6` |

Exactly four non-Unity files changed compared with B10. With the commit stamp normalised, the server executable has zero differing bytes, Core 20 and the launcher 68, consistent with the reported build identifiers.

An ordinary publish includes Razor Pages. Removing it, and its dependency entry, is the only difference between an ordinary server publish and B11's packaged server files.

### Live bridge verification

Run with the packaged application DLLs and fixture under Linux .NET 8.0.33, using a scratch framework-dependent configuration. Headless Chromium loaded the real `/multi` page. The browser and server ran in an isolated network namespace, and no protected ports were used. The page's own planting, approval and execution commands were used in the Scenario One tutorial woodland.

| Observation | Result |
|---|---|
| Initial rack snapshot | 252 trees, empty `plantedSaplings` |
| Approved but unexecuted planting | Empty `plantedSaplings` |
| Executed sheltered oak | `PJ0001`, `SessileOak`, (5, 3.5), 0.6 m, both shelter flags true |
| Executed unsheltered beech | `PJ0002`, `EuropeanBeech`, (10.5, 4), 0.6 m, both shelter flags false |
| Neighbouring rack, zero buffer | Neither sapling |
| Neighbouring rack, 25 m buffer | Both saplings |
| Requested 200 m buffer | Clamped to 40 m |

The returned entries matched the `api/multi/view` ecology and shelter records. The bridge also matched Core across ten year advances in both the tutorial woodland and the standard MA-1 woodland. The test plants stopped being active before their shelters expired, so this run did not exercise an expired shelter.

The bridge:
- keeps the previous field order;
- filters out inactive juveniles;
- restricts species to the supported oak and beech;
- uses the existing spatial buffer calculation.

The 3daea92 reader accepts a missing or empty array, and the earlier B09 reader ignores the new property.

### Findings

**NOTE: `MultiApi.UnityBridge.cs`, existing `fence.sessionId`**
- **Reproduction:** fetch `api/unity-bridge/rack-snapshot?rack=0` and inspect `fence`.
- **Expected:** no new session credentials or private data through the sapling extension.
- **Actual:** the existing non-secret session identifier remains in the concurrency fence, and both B09 and 3daea92 require it. The new sapling entries contain exactly the seven intended fields. No launch capability, lease ID, walk ID, execution key or session URL was found. This is compatible with the existing protocol.

**NOTE: `MultiApi.UnityBridge.cs`, response size**
- **Reproduction:** inspect `PlantedSaplings`, `RackSnapshotAsync` and `WriteJsonAsync`, then request a 200 m buffer.
- **Expected:** a bounded projection of eligible juveniles.
- **Actual:** spatial buffering is capped at 40 m, and planting is subject to Core's spacing and woodland constraints. The tutorial response was about 70.6 KB. There is no separate sapling count or server-side response size limit for this route; the Unity client has an 8 MiB response limit. Behaviour under extreme density is unverified, and no failure was observed.

### Commands and methods

```bash
sha256sum -c <each-zip-sidecar>
sha256sum <B11-zip> <B10-zip> <3daea92-zip>

git archive c1644af1 <reviewed-source-paths>
git diff --exit-code 991c48c5 c1644af1 -- Tools/MultiRackSitkaP1Lab/src/Core
git show --format= 33c432b5 | git patch-id --stable
git show --format= 0f81f858 | git patch-id --stable

dotnet publish <project> -c Release -r win-x64 --self-contained true \
  -p:DebugType=None \
  -p:SourceRevisionId=33c432b5fe2492e4669ca0ec7d8e79dc2056d592 \
  --source <offline-scratch-feed>

dotnet Server/sitkap1-ui.dll Server/fixtures/derived
CHROMIUM=/usr/bin/chromium-browser node test.mjs
```

Both patch IDs were `10d3e783bf001fb806cf2df1f28c0d30b9a6fa4c`.

Scratch Python checks:
- compared ZIP entries and binary contents;
- parsed PE and CLR flags;
- validated the Unity manifest;
- ran the privacy guard from `36a51031`, with extra identity and percent-encoding checks.

A scratch .NET reflection check compared every embedded browser resource with its source.

### Verification limits

- **Not run:** Windows-native running, WPF, WebView2 and fullscreen, and the 3daea92 player actually drawing the saplings.
- **Planting:** used the page's command functions with supplied coordinates. Map clicks were not exercised.
- **Not repeated:** the builder's long test suites. The known rack UI test failure is outside this package review.
- **Earlier builds:** historical ZIP contents match their recorded checksums, but their modification times can't be confirmed from checksums alone.

No repository changes, commits, pushes, merges or external writes were made, and scratch storage was removed.

APPROVED
