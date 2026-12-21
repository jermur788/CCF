# Independent Qualification Review (R3) — Track 2 Lane C Design 1 (Racks Field Frame & Field Notes)

- **Date:** 2026-12-21
- **Reviewer route:** `antigravity/gemini-4-neon/medium` (fresh independent read-only review, standard speed)
- **Reviewed candidate commit:** `4cd74a077e0d85ac28f7acc62dbb826274dcf191` on `feat/unity-track2-lane-c-marking-ui-design1-20261221`
- **Parent commit (prior R2 candidate):** `a21d58a55de169d74178b4b8cd5304aa925b9fcd` (prior qualification review `b0ae272269276b07cb6a7ce5355c913139c00587`)
- **Approved base:** `ef96a2c73bba1230242a4f276edf7cad7eee3cf7`
- **Review branch:** `review/unity-track2-lane-c-marking-ui-design1-20261221` (parent `b0ae272269276b07cb6a7ce5355c913139c00587`)
- **Execution policy:** Strictly read-only review; reviewer did not run Unity, NUnit, broader matrix runs, or timing runs.
- **Evidence inspected directly (read-only):** `git diff a21d58a5..4cd74a07`, `design1-r3/REPORT.md`, `design1-r3/evidence.sha256` (`sha256sum -c`: all `OK`), `design1-r3/repair.diff`, `design1-r3/commit.txt`, `design1-r3/changed-scripts.txt`, `design1-r3/nunit.log`, `design1-r3/import.log`, `design1-r3/import.status`, `design1-r3/import-warnings.txt`, `design1-r3/import-warnings.diff`, `design1-r3/export.log`, `design1-r3/export.status`, `design1-r3/export-warnings.txt`, `design1-r3/export-warnings.diff`, `design1-r3/final.status`, `design1-r3/progress.txt`, `design1-r3/summary.txt`, `design1-r3/shortFar/Player.log`, `design1-r3/shortFar/bridge.jsonl`, `design1-r3/shortFar/cursor.txt`, `design1-r3/shortFar/initial-draft.json`, `design1-r3/shortFar/final-draft.json`, `design1-r3/shortFar/exit`, `design1-r3/routing-ledger.jsonl`, and direct visual comparison of `design1-r3/shortFar/refusal.png` (and `aim-test.png`) against `design1-r2/shortFar/refusal.png`.

> **Executive Summary:** The 2-file display-only repair in `4cd74a077e0d85ac28f7acc62dbb826274dcf191` (`14 insertions(+), 1 deletion(-)`) **cleanly closes `R2-B1`** without touching eligibility, refusal logic, or any other subsystem. Below `0.8 m`, `RackStand.FormatHeight` floors to hundredths and caps at `0.79` (`F2` invariant); at or above `0.8 m`, existing `F1` invariant formatting is preserved. Mono NUnit passes `31/31` (`0` failed, `0` skipped) including exact boundary cases (`0.78 -> 0.78`, `0.796 -> 0.79`, `0.80 -> 0.8`). Unity `6000.6.0f1` fresh import and StandaloneLinux64 export both exit `0` with `0` C# errors, `0` warnings in changed scripts, and byte-for-byte warning and status parity with R2. Direct visual and log inspection of `shortFar` confirms `"DBH 12.0 cm · Height 0.78 m · Below 0.8 m"` alongside `"Too short for paint clear of the soil (under 0.8 m)."` with `0` proposals, `0` exceptions, clean unlock, and exit `0`. All unaffected R2 passes remain valid and are explicitly carried forward below; `1080p` engine timing (`timeShadowHD`) remains unmeasured and explicitly excluded; physical human input, real Management server bridge, and Windows combined E2E remain explicitly deferred. Verdict: `APPROVE`.

---

## 1. Delta & Seam Audit (`a21d58a5..4cd74a07`)

| Check | Status | Direct Verification |
|---|---|---|
| Commit lineage & parent | PASS | Verified local feature commit `4cd74a077e0d85ac28f7acc62dbb826274dcf191`, exact parent `a21d58a55de169d74178b4b8cd5304aa925b9fcd`, and approved merge-base `ef96a2c73bba1230242a4f276edf7cad7eee3cf7`. |
| Allowed files only | PASS | `git diff --stat a21d58a5..4cd74a07`: only `Assets/ForestPrototype/Bridge/RackStand.cs` (`+6/-1`) and `Assets/ForestPrototype/Editor/RackHudTests.cs` (`+8/-0`). `design1-r3/repair.diff` is byte-identical to `git diff a21d58a5..4cd74a07`. |
| Height formatting contract | PASS | `RackStand.FormatHeight(float heightM)` checks `heightM < RackPaintMarks.MinimumMarkableStem` (`0.8f`): below `0.8 m`, computes `Mathf.Min(0.79f, Mathf.Floor(heightM * 100f) / 100f)` formatted `F2` invariant (preventing float-rounding back up to `0.80`); at or above `0.8 m`, retains existing `F1` invariant formatting. |
| Zero eligibility/refusal or other changes | PASS | `RackStand.Blocked`, `RackPaintMarks.MinimumMarkableStem` (`0.8f`), the `· Below 0.8 m` suffix guard, DBH formatting, refusal copy, HUD layout, USS, scenes, prefabs, and all other scripts are untouched. |
| Evidence integrity (`evidence.sha256`) | PASS | Verified `sha256sum -c evidence.sha256` inside `design1-r3`: all entries `OK`, exit `0`. |

---

## 2. R3 Direct Verification Matrix

| Gate Area | Status | Direct Independent Verification |
|---|---|---|
| **Mono NUnit (`>= 31/31`, `0` skipped)** | **PASS** | `design1-r3/nunit.log`: `Assembly-CSharp` `0` errors (`266` distinct warnings), `Assembly-CSharp-Editor` `0` errors (`6` distinct warnings); `31/31` NUnit leaves passed (`0` failed, `0` skipped), including `DisplayHeightKeepsShortStemsBelowTheMarkingThreshold`: `(0.78f, "0.78")`, `(0.796f, "0.79")`, `(0.8f, "0.8")`. |
| **Unity `6000.6.0f1` Import, Linux Export, Warning & Status Parity** | **PASS** | `import.log` and `export.log` confirm Unity `6000.6.0f1 (f7f8ed4d1e24)`, both exiting `0` (`progress.txt`: `import rc=0`, `export rc=0`) with `0` `error CS` hits and one Linux export (`build/CCF.x86_64`). `import-warnings.diff` and `export-warnings.diff` are `0` bytes; `import-warnings.txt` (`272` distinct) and `export-warnings.txt` (`206` distinct) are byte-identical to `design1-r2`. Zero warnings on `RackStand.cs` or `RackHudTests.cs`. `import.status` (`.vscode/settings.json`) and `export.status` (`.vscode/settings.json`, `DefaultVolumeProfile.asset`, `PC_RPAsset.asset`, `UniversalRenderPipelineGlobalSettings.asset`, `GraphicsSettings.asset`) match `design1-r2` exactly; `final.status` is empty (clean git after restoring generated edits). |
| **Visual Comparison (`shortFar/refusal.png` R3 vs R2)** | **PASS** | Directly inspected both `design1-r3/shortFar/refusal.png` (plus `aim-test.png`) and `design1-r2/shortFar/refusal.png` at high resolution. R2 displayed `"DBH 12.0 cm · Height 0.8 m · Below 0.8 m"` contradicting `"Too short for paint clear of the soil (under 0.8 m)."`. R3 displays `"DBH 12.0 cm · Height 0.78 m · Below 0.8 m"` alongside `"Too short for paint clear of the soil (under 0.8 m)."` with full legibility and no layout or visual regressions. |
| **Runtime Logs & Bridge (`shortFar/Player.log`, `bridge.jsonl`)** | **PASS** | `Player.log`: Unity `6000.6.0f1`, Intel UHD 630 Vulkan `1280x720`, `CCF_RACK_SAMPLE n=1 sitka-spruce position=(10.000, 0.000, 23.500) height=0.78 dbh=12 radius=0.3`, `0` exceptions, `0` GPU readback errors, normal Input System shutdown (`ShutdownInProgress` -> `Shutdown`). (Expected silent emulated FMOD output on headless private display; audio out of scope.) `bridge.jsonl`: `GET walk` -> `POST lock` -> `GET walk` -> `GET rack-snapshot?rack=0&bufferM=25` -> `POST unlock {locked: false}`, `0` proposals, `initial-draft.json` and `final-draft.json` both `{}`. `cursor.txt`: `after exit free True`; `exit`: `0`. |
| **R2-B1 Closure** | **CLOSED** | The `0.8 m` vs `Below 0.8 m` display contradiction is resolved in source, unit-tested at `0.78`, `0.796`, and `0.80`, and verified in the rendered Linux Player capture and logs. |

---

## 3. Unaffected R2 Passes Carried Forward

Because `a21d58a5..4cd74a07` alters only display string formatting for stems `< 0.8 m` in `RackStand.FormatHeight` (plus its unit test), all prior passing R2 gates from `INDEPENDENT-REVIEW-QUAL-R2.md` (`b0ae272269276b07cb6a7ce5355c913139c00587`) remain valid and unaffected:

- **Shadow & Sun `720p`/`1080p` visuals (`shadow720`, `sun720`, `shadowFull`, `sunFull`):** `Q-B1` Fell recovery wording, `Q-NB1` bottom-hint `·` separators, and `NB-1` `Complete` top-band fit at `1280x720` and `1920x1080` — **PASS (carried from R2)**.
- **Reticle, layout, contrast (`224/224 >= 4.5:1`), Map A Original legend, and rack-browsing isolation** — **PASS (carried from R2)**.
- **Existing mark entry & sweep (`entryCrop`, `entryHabitat`, `entryFell`, `sweep`)** — **PASS (carried from R2)**.
- **Visual bark paint heights (`2 / 1.5 / 2 m`) & repeat/deselect (`repeat`)** — **PASS (carried from R2)**.
- **Observe-only & intro read-only walks (`observeWalk`, `intro`)** — **PASS (carried from R2)**.
- **Buffer & standing-dead refusals (`buffer`, `dead`)** — **PASS (carried from R2)**.
- **Empty post-lock GET race (`race`)** — **PASS (carried from R2)**.
- **`Esc` -> `Return to Management` clean unlock & draft preservation (`shadow720`)** — **PASS (carried from R2)**.
- **Four named Sitka forms (`r1-99`, `r1-93`, `r1-122`, `r2-13`) and mixed species / six stumps (`mixed`)** — **PASS (carried from R2)**.
- **Exceptions, normal shutdown, and bridge invariants across all 30 completed R2 runs** — **PASS (carried from R2)**.
- **Desktop UHD 630 `720p` active engine frame times (`timeShadow`, `timeSun`)** — **INFO (carried from R2; desktop-only, not comparable to laptop baselines)**.

---

## 4. Explicit Exclusions & Deferred Scope

- **`1080p` engine timing (`timeShadowHD`):** Remains **unmeasured and explicitly excluded** from the R3 gate (halted in R2 on `R2-B1`; not re-run in R3 by design).
- **Explicitly deferred (out of Lane C Linux qualification gate):** Physical human keyboard/mouse look and movement, real Management server bridge integration, and Windows combined E2E (`CCFSimulator.exe` + Edge + Unity).

---

INTEGRATION DECISION: APPROVE
