# Independent Qualification Review (R2) — Track 2 Lane C Design 1 (Racks Field Frame & Field Notes)

- **Date:** 2026-12-21
- **Reviewer route:** `antigravity/gemini-4-neon/medium` (fresh independent read-only review, standard speed)
- **Reviewed candidate commit:** `a21d58a55de169d74178b4b8cd5304aa925b9fcd` on `feat/unity-track2-lane-c-marking-ui-design1-20261221`
- **Prior reviewed commit:** `b03d3aada38869844a57e7ae06d529b5e2a0b8d0` (prior qualification review `cb3569a6dfce2336f8a72152c72f5116e194b886`)
- **Approved base:** `ef96a2c73bba1230242a4f276edf7cad7eee3cf7`
- **Review branch:** `review/unity-track2-lane-c-marking-ui-design1-20261221` (parent `cb3569a6dfce2336f8a72152c72f5116e194b886`)
- **Evidence inspected directly (read-only):** `design1-r2/REPORT.md`, `evidence.sha256` (all checksums verified `OK`), `nunit.log`, `import.status`, `import-warnings.txt`, `import-warnings.diff`, `export.status`, `export-warnings.txt`, `export-warnings.diff`, `changed-scripts.txt`, `final.status`, `summary.txt`, `analysis-diagnostics.txt`, `runs.json`, `contrast.json`, `layout.json`, `routing-ledger.jsonl`, `Player.log` / `bridge.jsonl` / `cursor.txt` / `initial-draft.json` / `final-draft.json` / `window.json` / `snapshot.json` across the session directories, and direct visual inspection of the new PNG captures across `shadow720`, `sun720`, `shadowFull`, `sunFull`, `repeat`, `entryCrop`, `entryHabitat`, `entryFell`, `sweep`, `observeWalk`, `intro`, `buffer`, `dead`, `race`, `shortFar`, `r1-99`, `r1-93`, `r1-122`, `r2-13`, and `mixed`.

> **Executive Summary:** The surgical 3-file repair in `a21d58a55de169d74178b4b8cd5304aa925b9fcd` strictly respects the authorized seams and **closes both prior R1 findings** (`Q-B1` duplicated Fell recovery wording and `Q-NB1` collapsed bottom-hint spacing) as well as the `Complete` top-band fit (`NB-1`), with `28/28` Mono NUnit tests passing, clean Unity `6000.6.0f1` import/export warning parity, `224/224` contrast samples `>= 4.5:1`, and broad native racks qualification passing across Shadow/Sun `720p`/`1080p`, bark paint heights, rack-browsing isolation, existing-mark entry/sweep, observe-only/intro, buffer/dead refusals, post-lock empty GET race, `Esc -> Return to Management`, four named Sitka forms, and mixed species/six stumps. However, the qualification runner properly **stopped on a newly surfaced product defect (`R2-B1`)** in existing pre-repair code (`RackStand.cs:375-378`): a `0.78 m` stem displays `"Height 0.8 m · Below 0.8 m"` alongside `"Too short for paint clear of the soil (under 0.8 m)."` Because the R2 packet mandates stopping on any new defect with no further product edits — leaving `R2-B1` open and `1080p` engine timing (`timeShadowHD`) incomplete — the verdict is `NEEDS CHANGES`.

---

## 1. Repair Diff & Seam Audit (`b03d3aada..a21d58a5`)

| Check | Status | Direct Verification |
|---|---|---|
| Exact candidate commit | PASS | Verified `a21d58a55de169d74178b4b8cd5304aa925b9fcd` via `git show` and `git diff b03d3aada38869844a57e7ae06d529b5e2a0b8d0..a21d58a55de169d74178b4b8cd5304aa925b9fcd` (`3 files changed, 27 insertions(+), 4 deletions(-)`). |
| Allowed seams only | PASS | Only the authorized seams were modified: (1) `Assets/ForestPrototype/Bridge/RackStand.cs` (`Label` changed from `static` to `internal static`, mapping unchanged); (2) `Assets/ForestPrototype/Bridge/RackWalkHud.cs` (`RecoveryText` helper for `RackPage.Correct`, middle-dot separators in bottom `controls.text`, and opt-in `CCF_LOG_WALK_FRAMES=1` `Time.unscaledDeltaTime` log gated on `!s.Free && s.Page != RackPage.Inspect && Application.isFocused && Cursor.lockState == CursorLockMode.Locked`); (3) `Assets/ForestPrototype/Editor/RackHudTests.cs` (`RecoveryNamesTheMarkOnce` asserting exact `PendingFell`, `CropTree`, and `HabitatTree` recovery sentences). |
| No unrelated or unauthorized edits | PASS | Zero changes to top-band counters, USS, scenes, prefabs, settings, or other scripts. |
| Evidence checksums (`evidence.sha256`) | PASS | Verified `sha256sum -c evidence.sha256`: `ALL OK` (`0` mismatches). |

---

## 2. Independent R2 Qualification Grading Matrix

| Gate Area | Status | Direct Independent Verification |
|---|---|---|
| **Mono NUnit (`>= 26/26`)** | **PASS** | `nunit.log`: `Assembly-CSharp` `0` errors (`266` distinct warnings), `Assembly-CSharp-Editor` `0` errors (`6` distinct warnings), `28/28` NUnit leaves passed (`0` failed, `0` skipped), including all 3 exact `RecoveryNamesTheMarkOnce` cases for `PendingFell`, `CropTree`, and `HabitatTree`. |
| **Unity `6000.6.0f1` Import, Export, Warning Parity & Clean Git** | **PASS** | Import and StandaloneLinux64 development export both exited `0` with `0` C# errors. `import-warnings.diff` and `export-warnings.diff` are both `0` bytes (`272` import / `206` export distinct warnings, byte-for-byte parity with prior run; `0` hits across all 13 scripts in `changed-scripts.txt`). `final.status` is empty (clean git after reverting Unity's 5 generated settings edits captured in `import.status` / `export.status`). Existing non-blocking diagnostics: 276 pre-existing LOD naming lines, licensing token message, and two internal Data Store block-free diagnostics (size deltas 43 and 44). |
| **Shadow & Sun `720p`/`1080p` Visuals (`shadow720`, `sun720`, `shadowFull`, `sunFull`)** | **PASS** | Visually verified `ready.png`, `fell.png` (`X`), and `left-fell.png` (left-click) across all four sets. Both `X` and left-click render `"Rack 1 · Tree 68 is marked to Fell. Aim at it and right-click to clear it first."` with unchanged `"Marked to Fell"` badge (`Q-B1` closed). Bottom hints show clean `·` separators (`Left spray Fell · Right clear` / `Tab Free cursor · E Inspect · Esc Menu`). `Complete` top band (`Crop Trees 1/1 Habitat Trees 1/1 Competitors 2/2 Esc Return to Management`) fits at both `1280x720` and `1920x1080` without clipping or overlap (`NB-1` closed). |
| **Reticle, Layout, Contrast (`>= 4.5:1`), Map A Original Legend & Rack Browsing Isolation** | **PASS** | `layout.json`: reticle centered within `0.5 px` on both axes (`639.5, 359.5` at `720p`; `960.5, 540.5` at `1080p`); Map A Original visual bounds `188x529 px` (`720p`) and `246x713 px` (`1080p`) with north `N`, `5 m` scale bar, original 3-symbol legend, and `< Rack 1 of 2 >`; Shadow vs Sun ground mean luma `~60.1` vs `~116.6` (`720p`) and `~60.0` vs `~116.7` (`1080p`). `contrast.json`: `224/224` sampled text regions passed `>= 4.5:1` (`0` failures; min `10.966:1`, max `16.990:1`). `shadow720` rack browsing (`rack2.png`, `browsing-fell.png`, `returned.png`): Rack 2 stays `Crop 1 / Habitat 0 / Fell 0` with `In Rack 1` footer while Rack 1 updates and only `MA-A-0068` is proposed. |
| **Existing Mark Entry & Sweep (`entryCrop`, `entryHabitat`, `entryFell`, `sweep`)** | **PASS** | Verified visually and via logs: aiming at pre-existing Crop, Habitat, or Fell marks on entry never advances step 1 and never claims them as the step-2 example; `X` over Crop/Habitat produces `CropTreeRetained` / `HabitatTreeRetained` notices (`entryCrop/refused.png`, `entryHabitat/refused.png`) with drafts preserved; `sweep/how-unmarked.png` selects unmarked `Rack 1 · Tree 68` only (`0` proposals). |
| **Visual Bark Paint Heights (`2 / 1.5 / 2 m`) & Repeat/Deselect (`repeat`)** | **PASS** | Visually verified `repeat/crop.png`, `repeat/habitat.png`, `repeat/fell.png`, `repeat/deselected.png`: H/H, C/C, X/X apply and clear (`6` proposals, `draft_matches=True`); white triangles sit visibly lower on the trunk (~1.5 m) than the blue ring (~2 m) and orange slashes (~2 m), matching `RackPaintMarks` intent (visual check only; no world-space ruler); Habitat recovery reads `"is marked as a Habitat Tree"`; turning away and pressing `X` puts the spray can away with `0` extra proposals; `WM_DELETE_WINDOW` exits `0`. |
| **Observe-Only & Intro (`observeWalk`, `intro`)** | **PASS** | Visually verified `observeWalk/attempted.png` and `intro/attempted.png`: `"Rack 1 · View only"`, zero marking controls, zero reticle, zero Field Notes, `0` proposals; read-only map, `Tab`, `E`, and `Esc` remain available. |
| **Buffer, Dead & Short-Stem Refusals (`buffer`, `dead`, `shortFar`)** | **FAIL (`R2-B1`)** | `buffer/refusal.png` (`"In the 25 m buffer. Only trees in your rack can be marked."`) and `dead/refusal.png` (`"Standing dead. Choose a living tree."`) pass with `0` proposals. `shortFar/refusal.png` enforces the refusal with `0` proposals, **but exposes the contradictory height wording defect (`R2-B1`)**. (`short` and `shortAim` did not acquire the 0.68 m stem and are inconclusive.) |
| **Empty Post-Lock GET Race (`race`)** | **PASS** | `race/bridge.jsonl` confirms `GET walk` -> `POST lock` -> `GET walk {}` -> `POST unlock {locked: false}` with `0` snapshot/proposal calls. `race/Player.log` logs caught `CCF_BRIDGE_STOP FormatException` + `CCF_BRIDGE_NOTICE` (no unhandled exception trace). `race/notice.png` displays `"Return to Management / This walk is no longer available. Start it again from Management."`; `race/cursor.txt` confirms unlocked pointer at notice and after exit (`exit=0`). |
| **`Esc` -> `Return to Management` Exit (`shadow720`)** | **PASS** | `shadow720/paused.png`, `cursor.txt` (`active free True`, `after exit free True`), `bridge.jsonl` (`POST unlock {locked: false}`), and `final-draft.json` confirm unlocked cursor, clean exit `0`, and intact draft (`MA-A-0001`, `MA-A-0002`, `MA-A-0003`, `MA-B-0011`, plus final `MA-A-0068: PendingFell`). |
| **Four Named Sitka Forms (`r1-99`, `r1-93`, `r1-122`, `r2-13`)** | **PASS** | Verified logs and PNGs: `r1-99` (`CropInterior=1`, straight bole), `r1-93` & `r1-122` (`Wolf=1` each, distinct low spreading crowns), `r2-13` (`Forked=1`, visible fork on Rack 2). Each accepted `CropTree` then `ClearMark` cleanly with stable geometry (`draft_matches=True`, `exit=0`). |
| **Mixed Species & Six Stumps (`mixed`)** | **PASS** | `mixed/stumps.png` and `mixed/Player.log` confirm Sitka, European beech, and Sessile oak forms (`CCF_RACK_SITKA_FORMS`, `CCF_RACK_BROADLEAF_FORMS`) and `CCF_BRIDGE_STUMPS count=6 buffer=0 fallback=0 mossy=3` (3 fresh, 3 mossy, zero fallback). |
| **`Player.log` Exceptions, Shutdown & Bridge Logs** | **PASS** | Across all 30 completed mock runs in `summary.txt` / `runs.json`: exit `0`, normal Input System shutdown, `0` unhandled exceptions, `0` GPU readback errors, `1` confirmed unlock, and `draft_matches=True`. |
| **Desktop-Only Active Engine Frame Times (`timeShadow`, `timeSun`)** | **PARTIAL / INFO** | Independently recomputed contiguous `CCF_WALK_FRAME` (`Time.unscaledDeltaTime`) samples excluding menus, captures, inspection, and free cursor: `timeShadow` (`1280x720`, frames `94..247`, `n=154`, contiguous `True`) median **`104.071 ms`**, nearest-rank p95 **`106.470 ms`** (max `208.019 ms`, min `6.260 ms`); `timeSun` (`1280x720`, frames `95..256`, `n=162`, contiguous `True`) median **`99.336 ms`**, p95 **`100.946 ms`** (max `198.305 ms`, min `5.722 ms`). Desktop UHD 630 only; not comparable to laptop baselines; no performance regression verdict. **`1080p` timing (`timeShadowHD`) was stopped before gesture 1 upon hitting `R2-B1`.** |
| **Deferred Scope (Explicitly Out of R2 Gate)** | **DEFERRED** | Physical human keyboard/mouse look and movement, real Management server bridge, and Windows combined E2E (`CCFSimulator.exe` + Edge + Unity) remain explicitly deferred by packet. |

---

## 3. Detailed Findings

### R2-B1 — Short-Stem HUD Contradicts Its Own `0.8 m` Threshold (`Height 0.8 m · Below 0.8 m`)
- **Severity:** MINOR–MODERATE UX/copy contradiction; **BLOCKING FOR R2** under the packet's stop-on-any-new-defect rule (which also halted the run before `1080p` engine timing completed).
- **Scope:** Pre-existing Lane C defect in `Assets/ForestPrototype/Bridge/RackStand.cs:375-378` (present in `b03d3aad`, **not** introduced by `a21d58a5`, and outside R2's authorized 3-file repair seams).
- **Root cause verified directly in source (`git show a21d58a5:Assets/ForestPrototype/Bridge/RackStand.cs`):**
  - Line 376 formats height to one decimal place: `FormattableString.Invariant($"DBH {tree.dbh:F1} cm · Height {tree.height:F1} m")`
  - Line 378 compares unrounded height against `RackPaintMarks.MinimumMarkableStem` (`0.8f`): `else if (tree != null && tree.height < RackPaintMarks.MinimumMarkableStem) detail += " · Below 0.8 m";`
  - For any stem with `0.75 m <= height < 0.80 m`, `F1` rounds the displayed height to `0.8 m` while the threshold guard marks it `Below 0.8 m` and refuses paint as `(under 0.8 m)`.
- **Independent reproduction verified in evidence:**
  1. `shortFar/snapshot.json` and `shortFar/Player.log` (`CCF_RACK_SAMPLE n=1 sitka-spruce position=(10.000, 0.000, 23.500) height=0.78 dbh=12 radius=0.3`).
  2. `shortFar/aim-test.png` and `shortFar/refusal.png`: bottom-left metadata displays verbatim `"DBH 12.0 cm · Height 0.8 m · Below 0.8 m"` while the centered notice displays `"Too short for paint clear of the soil (under 0.8 m)."`
  3. `shortFar/bridge.jsonl` and `shortFar/exit` confirm `0` proposals, `1` unlock, and exit `0` — the refusal logic itself works correctly; only the formatted display contradicts the threshold.
- **Recommended bounded repair (for next authorized packet):** Format sub-1 m heights (or heights `< 0.8 m`) with two decimal places (`F2`, e.g. `Height 0.78 m · Below 0.8 m`), or round down sub-threshold heights, and add a unit test in `RackHudTests.cs` covering `0.78 m` and `0.795 m`.

### R2-NB1 — Incomplete Checks, Retries & Excluded Capture Runs (Recorded Honestly)
- **Severity:** INFORMATIONAL / PARTIAL COVERAGE (tied to `R2-B1` early stop)
- **Incomplete due to `R2-B1` stop:**
  - `timeShadowHD` (`1920x1080` engine frame timing) was stopped prior to the first gesture (`0` proposals, exit `0`, cursor unlocked) when `R2-B1` was discovered; no `1080p` engine timing summary exists.
- **Retries / superseded runs documented in evidence:**
  - `fullscreen-attempt/`: stalled before any HTTP request on the unmanaged virtual display (cleanly terminated with `SIGTERM`, exit `0`); superseded by windowed runs.
  - `shadow1080/`, `sun1080/`, `shadeHD/`, `sunHD/`: excluded from visual grading because full-display `XGetImage` repeated stale pixels; superseded by `shadowFull/` and `sunFull/` on the `2048x1152` virtual desktop.
  - `observe/`: exited from the welcome screen before testing input; superseded by `observeWalk/`.
  - `short/`, `shortAim/`: failed to acquire the `0.68 m` stem (inconclusive); superseded by `shortFar/`.
  - `interrupted/`: first `r1-93` attempt exited with shell status `143` (cause unknown, no clean shutdown); superseded by clean `r1-93/`.
- **Explicitly deferred (not R2 blockers):** Physical human look/movement, real Management server run, and Windows combined `CCFSimulator.exe` + Edge + Unity run.

---

INTEGRATION DECISION: NEEDS CHANGES
