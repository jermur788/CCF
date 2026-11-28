# Delta review: Playable Milestone 4 Part 2 repair (Jay Acorn Dispersal and 2D Windstorms)

| Item | Value |
|---|---|
| Repair under review | `feat/multi-2d-jay-windstorms-part2-v1` @ `f5bbc32fcde79625a263512b58b50d500c6622da`. I confirmed the remote branch head with `git ls-remote`. |
| Repair base | `75f781dc05543c3f61c7000eea8639c49bfcc094`. It is an ancestor of the repair head. |
| Lane base | `135b8561b595219b1b54ac547c94ea8d1f371be2` |
| `origin/integration/2d-sim` | `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5`. It already contains the pre-repair candidate `75f781dc`. It does **not** contain `f5bbc32f`. |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360`. Unchanged. |
| Repair commits | `fcd0d4f9` spec slot record, `0709cdfb` deadwood + R4 fixes, `ca236fca` tests, `4b5a22dd` Edge runner, `f5bbc32f` handoff only. All five are authored as "OpenAI Codex". |
| Reviewer | Claude Opus 5.5 (`claude-opus-5-5`), fresh independent delta reviewer. I wrote no part of the candidate or the repair. |
| Checkout | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-JayWindstorms-P2-Verify-20261128`, detached at `f5bbc32f`. Read-only. `git status --short` was empty before and after my runs. My logs are in `/tmp/jaydelta/logs/`. |
| Inputs | Previous review: `/home/jer/Development/jay-p2-independent-review.md`. Repair brief: `/home/jer/Development/ccf-jay-windstorms-part2-repair-brief-20261128.md`. The repair diff `75f781dc..f5bbc32f` (13 files, +669/−20). Edge evidence: `C:/Users/hp/AppData/Local/Temp/ccf-jay-windstorms-edge.1fGPk6nd/`. |

## 1. Gates I re-ran on this host

I used SDK `~/.dotnet/dotnet` **8.0.134** and Linux node from `vite-plus`. The P0 DLL SHA-256 is `9a99f781…34b3`, which matches anchor #8.

| Gate | Result |
|---|---|
| `dotnet build MultiRackSitkaP1Lab.sln` | exit 0, 0 warnings / 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj` | exit 0, 0 W / 0 E |
| NaturalProcesses test project build | exit 0, 0 W / 0 E |
| `SitkaP1.NaturalProcesses.Tests` | **51/51** (salvage 12/12, storm 13/13). Both new tests pass: `R4-01 invalid stock is refused before enumerating additions` and `R4-02 ExposureBands rejects a null tree sequence`. |
| `SitkaP1.Core.Tests` | **332/332**, 0 FAIL lines. All 6 `JW-P2-*` cases pass, including the new `JW-P2-02: Fell for use and Sell salvage share one contractor minimum`. |
| Frozen anchors | All 9 `sha256` values from `build/2d-gate/frozen-anchors.json` appear verbatim in my Core log or the P0 hash: **9/9**. I did not run the G3 Python script. |
| `Phase1Save.Tests` | **66/66** on the first run. That includes the 6 new tamper cases, `golden` (pinned v2 SHA-256) and NB1c. The handoff says its own first run was 65/66, with NB1c failing. That matches the known NB1c flake. My run did not hit it. |
| `node build/2d-gate/module-graph.mjs` | PASS: 17 modules, acyclic, 1 module script tag |
| `tests/ui-smoke-multiarea.sh` | **OVERALL: PASS (377 passed, 0 failed)**. Z03 and Z04 passed. No server bound 33767, 43649 or 46593. |
| Trial merge `git merge-tree --write-tree origin/integration/2d-sim f5bbc32f` | Clean (tree `f2027d13…`). No overlap: nothing changed on integration since `75f781dc` touches the 13 repair paths. |

**Not re-run by me:** the Edge runner, the full `build/2d-gate.sh` and its self-test, the G3 script, Unity, and the P0 rebuild. I inspected the Edge evidence instead (section 4).

## 2. Resolution of the previous findings

| Finding | Verdict | Basis |
|---|---|---|
| **F-1** (blocking): pipeline slot record | **PASS** | See below. |
| **F-2**: extracted logs counted as current deadwood | **PASS** | See below. |
| **F-3**: R4-01 / R4-02 | **PASS** | See below. |
| **F-4**: tamper tests | **PASS** | See below. |
| **F-5**: mixed Fell + salvage minimum | **PASS** | See below. |
| **F-6**: opening decay asymmetry | Dispositioned (recorded) | `spec.md:145` and handoff Deviations. No behaviour change, as the brief required. |
| **F-7**: fallen-log orientation | Dispositioned **and rendered-verified** | `spec.md:148`. The Edge measurement is in section 4. |
| **F-8**: two death counts | Dispositioned (recorded) | `spec.md:145` and handoff Deviations. |
| **F-9**: Edge gate | **PASS on evidence inspection** (not re-run by me) | Section 4. |

### F-1: pipeline slot record (PASS)

`specs/multi-2d-jay-windstorms-v1/spec.md:144` contains everything the brief asked for:
- the verbatim `Steps` array;
- removal of `ReservedPhase3DisturbanceStep`, with `WindstormStep` realising the slot at index 0;
- authority cited as S0 §6.2 and frozen-contracts item 5;
- storm deadwood written in `WindstormStep`, with `DeadwoodStep` skipping windthrow;
- confirmation that StormModel 0 makes no read or draw.

I checked that the array matches the code (`AnnualPipeline.cs` is unchanged from `75f781dc`). The handoff has a new "Deviations from frozen contracts" section that records the review outcome and this repair.

The brief allowed the `s0a-move-table.json` refresh to be skipped with a reason. The repair skipped it, and the reason holds. `move-proof.py:157-173` checks `expectedSteps` and also requires every `reservedNoOpSteps` class to exist as an empty `Run`. Editing `expectedSteps` alone would therefore still fail on the removed class. The table is `gateEnforce: false`.

### F-2: current deadwood (PASS)

The fix is in two readers:
- `MultiAreaHistoryQuery.cs:857-858`: `BuildCurrentComparison` skips IDs in `JayWindstorms.ExtractedDeadwoodIds`.
- `ScotsPineReadout.cs:78-79`: the pine deadwood count does the same.

Both use null-safe `?.…== true` / `!= true` checks, so behaviour with the feature off is unchanged. Historical totals still include the extracted stems: JW-P2-02 asserts the storm `FallenStems` count is equal before and after extraction. The same test checks that the current count drops by exactly 2 and the volume drops by exactly the extracted volume (to 1e-6).

I grepped every remaining `Stage4.Deadwood` reader in `src/`:
- `MultiAreaUiReadout.cs:140` reads the already-filtered `MultiAreaStage4View`.
- The codecs (`JayWindstormsFeatureBlockCodec.cs:69`, `SaveV3Codec.cs:271`, `ScotsPineFeatureBlockCodec.cs`) legitimately need the full record.
- `WindthrowWork.cs:12` is a lookup, guarded by `RequireAvailable`.

No other reader of current deadwood was missed. The Scots pine path is not covered by a test (nit N-2).

### F-3: R4-01 and R4-02 (PASS)

The repair brief explicitly authorised editing `src/Core/NaturalProcesses/**` ("this is now authorised"), so changing the frozen engine is in scope.

- **R4-01**, `SalvageAccounting.cs:76-89`: the `addedCopy` snapshot now runs after the existing-stock loop. A throwing additions iterator can no longer mask the `DeadwoodAlreadyExtracted` or `DuplicateDeadwoodId` refusals. The new test drives both refusals with an iterator that throws on enumeration and on indexing. It asserts that the stock comes back unchanged and in order, and that valid stock does reach the additions. The rest of the method is unchanged.
- **R4-02**, `StormAdapter.cs:51-56`: `ArgumentNullException.ThrowIfNull(trees)` was added before the snapshot, with a dedicated test. The only live caller (`MultiAreaContinuation.cs:544`) is unaffected.
- The Part 1 hygiene test JW-T63 still passes, so no forbidden API was added.

### F-4: tamper tests (PASS)

`JayWindstormsSaveTests.cs` adds six tamper cases, one per requested scenario. Each builds a real windthrow plus left-felled-stem fixture and edits the canonical block. Then it:
- reseals the SHA-256 checksum, so the edit reaches semantic validation rather than failing the checksum;
- loads through the real `SaveV3Slots` and `RestoreFromV3` path;
- asserts the exact refusal code and a rule substring;
- asserts that nothing is restored and the slot bytes are unchanged.

The tests cannot pass vacuously:
- `Mut.ReplaceFirst` throws when its anchor is missing (`TestSupport.cs:122-126`).
- A refusal with a different code would fail `T.Refuses`.

The expected codes match the codec paths I listed in the previous review: `UnknownKey`, `SaveNotCanonical`, `SaveInconsistent` ×3 and `SaveRequiredBlockMissing`.

### F-5: mixed Fell + salvage minimum (PASS)

The new `JW-P2-02` Core test builds one plan with a Fell (Keep) and a windthrow Sell. It asserts:
- `TotalExternalCostCents == 250_000` and `TotalHarvestContractorCostCents == 250_000`;
- `MinimumJobAdjustmentCents > 0`;
- exactly 2 disposition lines;
- Keep has 0 revenue and Sell has 0 retained timber;
- all retained volume comes from the Fell and all revenue from the salvage.

## 3. Delta code inspection: other notes

- The `spec.md:148` amendment adds the `rotate(bearing - 90)`, north-at-map-up convention. The renderer is unchanged in the delta (`src/Ui/**` is not touched).
- `Program.cs:851` only passes `NewSlotDir` into `Register`. No existing save test is weakened.
- The tip commit `f5bbc32f` touches only the handoff. The handoff names `4b5a22dd` as the verified repair head, and that is consistent.

## 4. Edge evidence: `run.log` and screenshots

**What the runner and driver actually do.** I read `run-jay-windstorms-edge.sh` and `drive-jay-windstorms-edge.mjs` in full.

- **It really is Edge.** Windows `node.exe` launches `msedge.exe --headless=new --remote-debugging-port=0` with a temporary profile. The driver asserts that `/json/version` contains `Edg/`, and the log shows `Edg/158.0.0.0` in all four phases.
- **Real process restart.** Each viewport runs a `save` phase and then a `load` phase, each with a **fresh UI server process** sharing one `XDG_DATA_HOME`. The server logs show different ports, and the save phase prints "Saved games remain in their slot files". So the Save v3 reload genuinely crosses a process restart.
- **Required checks.** The driver covers the packet's list:
  - Woodland toggles: defaults OFF, Nearby disabled until Jay is on, Nearby defaults to West, the choice of East reaches committed state.
  - The storm and mast commit under the 524,288 B soft target.
  - Exactly one grouped alert each for the storm and the mast.
  - Regeneration, Harvesting and Habitat live readouts visible in the side pane.
  - Fallen-stem orientation against a known bearing.
  - A History card with exactly the Windstorm and Oak mast rows.
  - Salvage defaults to Leave; approval leaves the stem in place; Keep extracts it once.
  - The slot is listed as v3; reload is deep-equal for natural state, deadwood and retained timber; orientation survives reload.
  - ≤3 workspace columns with `scrollWidth ≤ width`.
  - Zero console errors, exceptions, log errors and HTTP responses ≥400.
  - Edge exits with code 0, and the server exits 0 on SIGINT with empty stderr.
- **Orientation is a real rendered check.** `screenBearing` comes from the `<use>` element's `getScreenCTM()` (`atan2(b,a) + 90°`). That includes every ancestor transform, so a flipped v-axis would fail the check.
- **Cleanup.**
  - The bash `trap` kills the server and removes the scratch directory (fixture copy, XDG saves).
  - The driver removes the Edge profile in `finally`.
  - Evidence and `TMPDIR` are refused if they are inside the repo.
  - My `git status` check after the smoke run shows the checkout clean. I did not run the Edge runner myself.

**What the evidence shows.**
- `run.log`: **54/54** (27 at 1920×1080, 27 at 1280×720), 0 FAIL, Edge 158.
- All four `*-browser-errors.json` files are `[]`.
- Grouped payload: 267,594 B at both sizes.
- Both sizes have **2** workspace columns and no overflow.
- `orientation.json` at both sizes: glyph `DW-WINDTHROW-1-MA-A-0019`, F32 bearing `129.3061`, transform `rotate(39.3061 …)`, screen bearing `129.306099°` against the expected `129.306107°`.
- I viewed `1280x720-save-habitat.png`: the logs run NW→SE, which is consistent with "blew towards 129°". The alert reads "Windstorm · Year 1 — 12 fallen stems · wind blew towards 129°."
- I viewed `1920x1080-load-history.png`: after reload, History shows the "Windstorms and oak mast" card with exactly two rows. Retained timber is 1.066 m³, cash €9,500 and Year 1 Salvage is recorded.

**Edge verdict:** PASS on evidence I inspected but did not re-run.

## 5. Fence

- All 13 repair paths are inside the lane's prefixes: `src/Core/MultiArea/`, `src/Core/NaturalProcesses/` (authorised by the brief), `tests/Core.Tests/`, `tests/Core/NaturalProcesses/`, `tests/Phase1.Save.Tests/`, `tests/jay-windstorms-part2-ui/`, `specs/multi-2d-jay-windstorms-v1/` and the jay-windstorms handoff folder.
- No path under `Assets`, `Packages`, `ProjectSettings`, `Docs/Project`, `src/Core/Phase1`, `src/Ui/wwwroot` or `maplibre` changed.
- No added line mentions birch or alder.
- These trees are byte-identical at `135b8561`, `75f781dc`, `f5bbc32f` and `71cfb473`:
  - `src/Core/Phase1` (`fe970e3f78362310821156de0d34bea990387aee`);
  - `src/Ui/wwwroot` (`dabdbd7f…`);
  - `Docs/Project` (`bf93a2b0…`);
  - `Assets` (`824a1394…`).
- `origin/main` is still `bdeb6a32…`.

## 6. New findings on the delta

**Blocking:** none.

**Nits and observations (non-blocking):**

- **N-1 (observation): the Edge fixture shows no non-zero jay delivery.**
  - Where: `drive-jay-windstorms-edge.mjs:188`.
  - Evidence: the seed 172 Year 1 mast is "2 local diverted · 0 local delivered · 0 nearby delivered · 3 exported". The Regeneration check only matches the "East edge" setting text. Non-zero delivery is covered by the Core tests, not by the browser run.
  - Remedy (optional): a later browser vector with a delivered packet.
- **N-2 (nit): no test for the Scots pine exclusion.**
  - Where: `ScotsPineReadout.cs:78-79`.
  - Evidence: the fixture uses Sitka plus edge broadleaves. The History half of F-2 is tested.
  - Remedy: one assertion with a pine-containing fixture if one is cheap.
- **N-3 (nit): the browser error capture misses failed requests.**
  - Where: `drive-jay-windstorms-edge.mjs:43-46`.
  - Evidence: only `Network.responseReceived` with status ≥400 is captured. `Network.loadingFailed` (aborted or connection-failed requests) is not. The page would almost certainly surface such failures elsewhere.
  - Remedy: also record `Network.loadingFailed`.
- **N-4 (nit): the Edge runner does not enforce the port fence itself.**
  - Where: `run-jay-windstorms-edge.sh:50`.
  - Evidence: the UI server binds an ephemeral port without the fence. The handoff says the passing run used an external `LD_PRELOAD` port filter, which is not part of the committed runner. The risk is roughly 3 in 28,000 per launch.
  - Remedy: document the requirement in the script header, or retry when the printed port is fenced.
- **N-5 (nit): `ResealV3` may duplicate an existing helper.**
  - Where: `JayWindstormsSaveTests.cs` `ResealV3` versus `TestSupport.Reseal` / `EditAndReseal`.
  - Evidence: `ResealV3` sits next to the existing helpers and may duplicate them. I did not check whether the existing helper supports the v3 envelope.
  - Remedy: reuse the existing helper if it is v3-compatible.
- **N-6 (record consistency):** The integration merge `71cfb473` cites "review 3be6fb76 APPROVE WITH NITS". The review I was given for `75f781dc` returned NEEDS CHANGES. The coordinator should make sure `active-tasks` and the handoffs record both reviews and this repair as a follow-up merge.

## 7. Integration note

`integration/2d-sim` already contains the pre-repair candidate `75f781dc` through `71cfb473`. So this verdict is about whether `75f781dc..f5bbc32f` is **safe as a follow-up merge on top of that**.

It is:
- the trial merge is clean;
- no integration path overlaps the repair;
- the runtime changes are limited to two read-only readout filters and two defensive engine-API fixes that live wiring does not reach;
- the rest is tests, an additive Edge runner and documentation.

After the merge, a single integrator should merge `--no-ff` into `integration/2d-sim` only (never `main`) and re-run on the merge commit:
- the solution build;
- the NaturalProcesses (51), Core (332 + 9 anchors) and Phase1Save (66) suites;
- `module-graph.mjs`;
- `ui-smoke-multiarea.sh` (377).

**NOT TESTED by this reviewer:** re-running the Edge runner (evidence inspected only), the full 2D gate and self-test, the G3 script, Unity and the P0 rebuild.

DELTA DECISION: APPROVED FOR INTEGRATION
