# 2D Polish Sweep (2026-12-20): builder handoff

- **Role:** Primary Builder (write role), Claude Opus 5.5, effort high, fast mode on.
- **Branch:** `feat/multi-2d-polish-sweep-20261220`, local only. Not pushed, merged, rebased or tagged, and no PR.
- **Base:** `origin/integration/2d-sim` = `02c216702dbe790448923e3175a1f4c7c76c9d98` (checked after `git fetch origin`).
- **Final code commit:** `355973b1824ab80ecd17c32affe4b1c3660a5cfa`. The commit that adds this handoff is docs only.
- **Read-only build input:** `.p0ref/SitkaLab.Core.dll`, untracked and read-only, SHA-256
  `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Unchanged and never committed.
- **Unity, Blender and Windows:** not used and not verified (this is a 2D lab task).

## Commits

| Commit | Item | Summary |
|---|---|---|
| `d1e35608` | 1 | Approve button names the real rack count (one helper, three call sites, node test) |
| `6085aa3d` | 2 | Idle-time preload of the Scots pine and Sitka 2.5D packs; E2E pine hold adapted; node and real-GPU tests |
| `6d2176ff` | 3 | N1 Restore-backup guard for a newer build's built-in save; N3 slot-list tests; stale "Save v2" wording |
| `355973b1` | 4 | Real-GPU Money switch / Re-read timing script (measurement only) |
| this commit | docs | `BUILD-HANDOFF.md`, `GPU-PAUSE-DIAGNOSTIC.md`, `routing-ledger.jsonl` |

All paths below are under `Tools/MultiRackSitkaP1Lab/` unless they start with `Docs/`.

## Item 1: approve-button wording that follows the rack count

**Verified finding:** the label comes from Core's `MultiAreaLabels.MultiApprove`, "Approve whole two-area Work Plan — 0 trees
felled". It is shown through `label('MultiApprove')`, which runs `rackText()` and so shows "two-rack". It was used in three
places: the button (`panels/work-plan.js`), the busy text and the "Done:" announcement (`commands.js`). Core was not edited.

**Change:** a new helper `approvePlanLabel()` in `src/Ui/multi/dom.js` reads the rack count with `allAreas()`. That is the
stand overview, or the live view when there is no overview. The helper keeps Core's text after the rack phrase:

- exactly 2 racks: unchanged, "Approve whole two-rack Work Plan — 0 trees felled". Scenario 1 and existing tests are
  unaffected.
- 1 rack: "Approve whole Work Plan — 0 trees felled".
- N ≥ 3 racks: "Approve whole N-rack Work Plan — 0 trees felled", for example "Approve whole 5-rack Work Plan".
- no rack data yet: Core's text as before (empty until labels load).

The button still appends " · N orders". All three call sites now use the helper.

**Files:** `src/Ui/multi/dom.js`, `src/Ui/multi/panels/work-plan.js`, `src/Ui/multi/commands.js`.
**Test:** `tests/polish-sweep-20261220/approve-label.test.mjs`, a plain node test using the real `store.js` and `dom.js`. It
checks 2, 1, 3, 5 racks, the live-view fallback (4 racks), labels not loaded yet, no "areas/lanes/corridors" in the text,
and that all three call sites use the helper.

**Other Core labels that also assume two racks:** noted only, not changed.

- `MultiExecute` "Execute approved two-area plan", shown as "two-rack" on every stand: the Execute busy text and
  announcement (`commands.js`).
- `MultiConsentCancel` "Cancel ALL unexecuted work in both areas and advance one year": the consent button
  (`commands.js`), on every stand.
- `MultiAdvanceYear` "(both areas)": already replaced by "all racks" text on larger stands for the visible subtitle
  (`main.js`), but still used as the Advance busy text (`commands.js`).
- `MultiOnePlan`: already handled ("One Work Plan covers all racks" on stands with 3 or more racks).

## Item 2: Scots pine and Sitka spruce 2.5D preloading

**Before:** the adapter loaded a species pack only when a stand drew that species. Switching from a stand without Sitka or
pine to one with them showed the loading veil while the pack loaded (no bare ground). Measured on the real GPU (Intel UHD
Graphics 630, 1280x720, two runs on a build without preloading): switch to Scots pine **478 / 472 ms** of veil; switch to
Sitka spruce **888 / 870 ms**.

**Change** (`src/Ui/multi/map/view25d/adapter.js` only; no `geometry*.js` payloads touched):

- When a reveal finishes (the veil fades), the adapter waits 3 s and then, in `requestIdleCallback`, loads the `pine`,
  `sitka-spruce` and `sitkaforms` packs that are not installed yet. They load one at a time through the existing
  `loadInBackground` path (the same fetch, decode, texture upload and install code as an on-demand load).
- A preloaded pack is not in the current stand, so it never veils, hides or redraws the shown stand. `addPack` only adds and
  keeps existing GPU objects.
- Each pack is tried once per mount; a failure falls back to the normal on-demand load. It never competes with a first load,
  a covered species switch, or the same pack loading for the stand; if one is running, it tries again 3 s later.
- `destroy()` cancels a scheduled preload. Preloaded textures belong to the same asset kit and are released with it.
- Hosts without `requestIdleCallback` (offline tools, fake test hosts) keep the old on-demand behaviour. Because of this, the
  existing node adapter tests are unchanged.

**After (evidence):**

- Real GPU (`tests/polish-sweep-20261220/veil-switch-measure.mjs --assert-preload`), Starting Menu → custom oak → custom
  Scots pine → custom Sitka → custom oak → custom Scots pine, with 8 s on each stand. The pine and Sitka switches show **0
  veils**, fetch **no** pack, and every switch has **0 bare-ground frames**. Final GPU object counts are the same as without
  preloading (95 geometries, 76 textures at 1280x720), so no extra GPU objects. PASS at 1280x720 and 1920x1080 on
  `355973b1`.
- Node (`tests/polish-sweep-20261220/view25d-preload.test.mjs`, real adapter, fake WebGL, real pack bytes), 19 assertions:
  nothing is requested before the reveal; pine → sitka-spruce → sitkaforms load one at a time; the oak stand is not redrawn
  or veiled; a later Sitka + pine switch shows no veil, makes no request and hides nothing; `destroy()` releases each of the
  14 preloaded textures exactly once; `destroy()` cancels a queued preload; there is no preload without
  `requestIdleCallback`.
- Custom-builder E2E per-switch sampler (development run on the same adapter code). At 1920x1080 the Sitka switch shows 0
  veil frames; it was the second lazily loaded switch before this change. At 1280x720 the Sitka switch still showed 14
  covered veil frames, because the E2E holds the pine pack until the pine switch, which delays the Sitka preload behind it.
  Zero frames with a hidden species shown anywhere.

**E2E adaptation (gate file `tests/custom-woodland-builder-e2e/e2e.mjs`):** the CWB-02 "held Scots pine covered by the veil"
check and the five negative controls depend on a pending pine load at the switch. With preloading, the page can request pine
before the switch. So `holdPinePack` now holds every pine request until `arm()` is called, just after the pine stand is
created, and then releases it 900 ms later. In the controls, the hold now starts before the control oak stand (previously
after it). A switch during an unfinished preload therefore really waits for pine, the same as the old lazy load, and all
controls still detect the flash: hidden pine shown in 64–65 frames, bare-ground run 64–65, held ≥ 1, at 1920x1080. The
checks themselves are unchanged and the count is still 132.

**Not run:** `tests/startup-perf/veil.mjs` needs Playwright, which is not installed here. Its 'switch' mode asserts no
`pine.bin` fetch right after the first veil detaches, and a second veil for an injected pine frame. With the 3 s delay and its
own fetch hold, it is expected to still pass, but this is unverified.

## Item 3: Save v3 deferred tidy-ups

### Stale "Save v2" wording (titles, messages and comments only; no assertion logic changed)

`Phase2Support.MixedSession()` uses experiment `mad-ma1-mixed-v1`. That is **not** a known built-in stand: the real one is
`mad-ma1-mixed-demo-v1`. So that fixture still saves frozen v2 as a recipe-less test woodland, while real built-in stands
now save v3. These texts called it a built-in v2 stand and are fixed:

- `tests/Core.Tests/BrowseFormDamageTests.cs`: BFD-06d title and its schema message now say "recipe-less test woodland (not
  a known built-in stand)".
- `tests/Core.Tests/PlantingSpotLightTests.cs`: the `CanonicalSave` message says the same.
- `tests/Core.Tests/BirchAlderPart2Tests.cs`: comment "A built-in stand (Save v2)" becomes "(no Forest Maker recipe)", because
  MA-1 now saves v3.
- `tests/Phase1.Save.Tests/HabitatTreesSaveTests.cs`: the HT-9 title now says "an old-format built-in Save v2 file". The
  test builds v2 bytes explicitly.

The comments at `src/Ui/MultiApi.Saves.cs` lines 12 ("Phase 1 Save v2 & Phase 2A-2 Save v3"), 16 and 185 are accurate and
were left unchanged.

### N3: built-in v3 slot listed "incompatible"

- `tests/Phase1.Save.Tests/BuiltInHabitatSaveV3Tests.cs` **BIV3-11**. This runner references Core only, so it reaches the slot
  list the way the other save tests do. It makes the same slot-store calls in the same order as `ReadMultiSavesAsync`
  (`Inspect`, then `Load`, then `RequireBuiltInV3Loadable`). The list's status rule (`IsIdentityRefusal`, the built-in branch,
  `canLoad = status == "valid"`) is read from `src/Ui/MultiApi.Saves.cs`, so a change on either side fails the test.
  - An MA-1 v3 slot is **valid** with MA-1 (Money Off) open.
  - It is **incompatible** with MA-1-MIXED (`SaveBuiltInStandMismatch`), with a Forest Maker woodland
    (`SaveBuiltInStandMismatch`), with MA-1 Money On (`SaveEconomyRequiresV3`), and with MA-1 Stage 5 models
    (`SaveModelMismatch`).
  - It is valid again with MA-1, so the slot is never changed.
- The real route is also tested end to end (next section): through `api/multi/saves` the slot is listed incompatible with
  `canLoad=false` and `recoverable=false` with MA-1, with a Forest Maker preset, and with MA-1-MIXED Money On open.

### N1: Restore backup on a slot whose built-in stand is unknown to this build

**Finding:** the list set `recoverable = !primaryVerifies && backupLoadable`. A primary that names a built-in stand this
build does not have fails `Inspect` with `SaveBuiltInStandUnknown`. It is listed "incompatible", which means not damaged, but
it was still offered **Restore backup**, and `RecoverFromBackup` (Core) would overwrite it with the older backup. This build
can reach that path when it meets a newer build's built-in save. The new test fails at exactly that check when the guard is
removed.

**Guard** (`src/Ui/MultiApi.Saves.cs` only; no save format, v2 header or Core change):

- the list no longer offers Restore backup when the primary's refusal is `SaveBuiltInStandUnknown`;
- `api/multi/saves/recover` refuses that case with `SlotPrimaryIncompatible` (HTTP 409, nothing written). The check runs
  under `multiHost.SyncLock`, which Save also holds, so the primary cannot change between the check and the restore.
- Damaged primaries (any other refusal) are still offered and restored exactly as before.
- `dialogs/saves.js` already shows the button only when `recoverable` is true and shows any refusal message, so it needed no
  change.

**Why it is data-safe:** refusing keeps both files on disk. The one cost is a primary whose `standId` text itself got
corrupted into an unknown key while the JSON stayed valid; it can no longer be restored through the page (the backup file
is still there). The builtInStand block is decoded before the outer checksum, so this build cannot tell that case apart
without re-reading the file in the UI layer.

**Test:** `tests/UnityBridge.Tests/SaveSlotGuardTests.cs`, which uses the existing in-process `PlayerApi` harness and real
routes (`Harness.cs` gains a `SlotDirectory` property; `Program.cs` runs the new test). It checks:

- an unknown-stand primary, correctly re-signed, is listed incompatible with `SaveBuiltInStandUnknown`, not loadable, backup
  loadable, and **not recoverable**;
- recover returns `SlotPrimaryIncompatible` and leaves the primary byte-for-byte unchanged;
- control: a truncated primary is listed corrupt, is recoverable, and is restored to the backup bytes, then valid;
- the N3 route cases listed above.

**Not fixable here:** older builds, such as the B14 package, read a new built-in v3 save as corrupt (`SaveBlockUnknown`) and
offer Restore backup over it. That is shipped code. Keeping save folders separate between builds remains the mitigation.

## Item 4: real-GPU Money switch and Re-read pause

Full report: `Docs/Handoffs/MultiRack-Simulation-20261220/2d-polish-sweep/GPU-PAUSE-DIAGNOSTIC.md`. Script:
`tests/polish-sweep-20261220/gpu-money-reread-measure.mjs`. Real GPU: ANGLE on Intel UHD Graphics 630, 1920x1080,
5 repetitions, on `355973b1`. Values are min / median / max in ms.

| Stand | Step | Wall clock | Server | Page |
|---|---|---|---|---|
| MA-1-MIXED (2 racks) | Money On | 74.4 / 81.9 / 96.9 | 34.1 / 36.5 / 43.9 | 40.3 / 44.6 / 53.0 |
| | Money Off | 74.2 / 97.6 / 109.3 | 33.6 / 42.3 / 45.8 | 40.6 / 60.5 / 67.0 |
| | Re-read | 59.9 / 102.3 / 144.1 | 14.5 / 31.9 / 33.9 | 45.4 / 68.5 / 129.3 |
| Custom mixed (5 racks, 649 stems) | Money On | 288.7 / 293.7 / 313.5 | 194.7 / 210.0 / 228.0 | 83.7 / 85.2 / 94.0 |
| | Money Off | 276.3 / 287.8 / 306.3 | 197.6 / 202.2 / 221.3 | 76.7 / 85.0 / 93.6 |
| | Re-read | 158.9 / 176.4 / 208.3 | 98.6 / 104.4 / 142.6 | 55.0 / 65.7 / 72.8 |

An earlier development run on the five-rack stand gave medians of 301.9, 303.4 and 190.5 ms, so the Money switch sits right
at the 300 ms line. **Cause:** about 70% is server work. `economy/session` takes about 110 ms and returns 1.1 MB; then the
fenced overview (about 9 ms) and lanes read (about 80–85 ms) run one after the other by design. The page's share is about
85 ms, mostly one 50–60 ms task that applies the frame and rebuilds the 2.5D stand. **Decision: no code change.** The pause is
at most at the threshold, and it is rooted in server work, not in a small, clear UI-layer cause. A possible server/API
follow-up (a slim `economy/session` reply when the page re-reads lanes) is logged in the diagnostic.

## Verification on the final code commit `355973b1`

Run one at a time from `Tools/MultiRackSitkaP1Lab`, with
`NODE_OPTIONS=--no-warnings CCF_ANGLE=gl CHROMIUM=/usr/bin/chromium-browser DOTNET=$(command -v dotnet)` and .NET SDK 8.0.134.

| Check | Command | Result |
|---|---|---|
| Solution build | `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors |
| UI build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | MODULE-GRAPH PASS, 48 modules, acyclic, 1 module script tag |
| Phase 1 Save | `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release && dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --no-build` | **124/124** (baseline 123 + BIV3-11) |
| Unity bridge (in-process routes) | `dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release && timeout 300s dotnet run --project tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release --no-build` | PASS, 809 checks (includes "save slot guard: 37 checks") |
| Core.Tests (Core test files edited) | `dotnet run --project tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release` | **532/532**, pinned anchor tests pass (run on the work tree committed as `6d2176ff`; Core and Core.Tests are unchanged after it) |
| Approve label | `node tests/polish-sweep-20261220/approve-label.test.mjs` | 8 passed, 0 failed |
| Preload (node) | `timeout 120s node tests/polish-sweep-20261220/view25d-preload.test.mjs` | VIEW25D-PRELOAD PASS, 19 assertions |
| Custom-builder E2E | `timeout 180s node tests/custom-woodland-builder-e2e/e2e.mjs 1920x1080` and `1280x720` | **132/132** each |
| Hover suite (UC-11c + UC-07i), MA-1-MIXED | the coordinator's `withFreshServer` + `drive-ui-controls.mjs` command, at 1920x1080 and 1280x720 | **39/39** each |
| Veil switch (real GPU) | `timeout 180s node tests/polish-sweep-20261220/veil-switch-measure.mjs 1280x720 --assert-preload` (and 1920x1080) | VEIL-SWITCH PASS each |
| GPU timing | see item 4 | measured (numbers above) |

Repository checks on the final HEAD: `git diff --check 02c21670..HEAD` is clean; `git diff --name-only 02c21670..HEAD` lists
only fence paths; the privacy scan of the diff and the commit messages found no personal names and no home or account paths;
the `.p0ref` hash is unchanged; no server or browser started by this work is left running.

Pre-existing, unrelated failures (not in the acceptance set) behave the same on the untouched base `02c21670`:
`tests/view25d-slice/test-scots-pine-adapter-readiness.mjs` ("staggered: all required images parked…") and
`tests/view25d-slice/test-camera-controls.mjs` (`document.elementFromPoint is not a function` in its fake DOM).

## Parked items

1. `src/Ui/MultiApi.Woodland.cs` line 201: the comment "built-in MA-1 stands (Save v2) take no moisture class" is stale.
   Built-in stands now save v3. The file is outside this fence, so it was not changed.
2. Other two-rack Core labels on larger stands (`MultiExecute`, `MultiConsentCancel`, `MultiAdvanceYear` busy text): see
   item 1.
3. Preloading covers only Scots pine and Sitka, as asked. The custom-builder E2E still shows a short covered veil for
   `beechforms` on "custom beech after Scenario 1" (6 frames). Preloading `oakforms` / `beechforms` the same way is a
   possible follow-up.
4. The listing still marks other "too new for this build" primaries as corrupt and offers Restore backup over them: an
   unknown future feature block (`SaveBlockUnknown`), a newer block version (`SaveBlockVersionUnsupported`), and a future
   schema (`SaveSchemaUnsupported`). Telling these apart from damage safely needs a byte-level checksum check before block
   decoding (Core) or a confined re-read in the UI. That was left for an owner decision.
5. A slim `economy/session` reply for stands with 3 or more racks (server/API), from item 4.
6. `tests/startup-perf/veil.mjs` (Playwright) was not run here; see item 2.

## Not verified

- Unity, Blender, Windows packaging and the Windows save path were not run. The N1 guard sits in shared route code, but
  Windows was not tested.
- `tests/startup-perf/*` (needs Playwright), `selftest.sh` and `2d-gate.sh` were skipped, as the task packet allows.
- GPU timings come from one machine (Intel UHD Graphics 630, Mesa) and vary by run (see the two five-rack runs).
