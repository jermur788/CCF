# Independent review: weekend bug fixes and trust-table privacy scrub (Multi 2D)

- **Commit reviewed:** `bf97c047628cc40b7890a9f7de50862403191a07` on `feat/multi-2d-weekend-bugfix-privacy-20261219`.
- **Range:** `cfbb8279..bf97c047`, 6 commits, 21 files. The merge-base with `origin/integration/2d-sim` is `cfbb8279b7fe5c06a49f9843a3f281de670a550f`, as briefed.
- **Reviewer:** independent. I did not write this code and changed nothing in it. This file is the only change on the review branch.
- **Environment:**
  - Linux (Fedora), .NET SDK 8.0.134 (`global.json` 8.0.133 with `latestPatch`), Node 22.22.1 with `NODE_OPTIONS=--no-warnings`.
  - Chromium 159 at `/usr/bin/chromium-browser`, headless.
  - Every server and browser ran on its own ephemeral port. None of 33767, 43649, 46593 or 34567 was used or touched.
- **Pinned seed:** `.p0ref/SitkaLab.Core.dll` was copied from another local checkout, not rebuilt. SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, as required. It is gitignored, and nothing under `.p0ref` is in the diff.

Paths below are relative to `Tools/MultiRackSitkaP1Lab` unless shown otherwise.

## Verdict in brief

Each of the six items is fixed at its root cause in the game. No driver threshold, selector, hit test or size gate was weakened. The new payload encodings are lossless on every real reply I captured. I found no blocking issue. The notes below are latent edge cases, coverage gaps and record-keeping.

## Findings

### NOTE 1: Nested numeric row tables are not decoded

**Severity:** NOTE. Latent; not reachable with today's payload shapes.

**What happens.** `MultiLaneTableCompaction.Encode` turns any array of at least 8 numeric rows into a `{"$rows":1,…}` object.
- If a parent array of at least 8 such arrays, or a dictionary of at least 8 such values, is encoded, `TryTable` turns the parent into a `$t` column table whose rows are those `$rows` objects.
- The dictionary path guards only against `$t` records (`!record.ContainsKey("$t")`), not `$rows`.
- `expandColumnTables` (`src/Ui/multi/api.js`) rebuilds each table row with `Object.fromEntries` and expands only the row's member values, never the rebuilt row itself.
- The page therefore receives raw `{$rows, $n, $len, $data}` objects. The decoder does not refuse them.
- The same pattern already existed on base for an array of at least 8 `$t` tables.

**Reachability today: none.**
- I scanned all 18 captured base replies for numeric-row arrays. They occur only at `stage4.areas[].groundCompact` and `ecology.cellsCompact`.
- Both are object members, so they become table cells or plain members, and both decode correctly.
- No container whose every value is a numeric-row array exists in today's payloads.

**Reproduction.**
1. Take any plain lane reply.
2. Add `view.probe = [8 × (20 rows of [i, 5.25, 5.25, 5.25, 5.25, 5.25, 5.25, 5.25, 5.25, 1])]`.
3. Run it through the built `MultiLaneTableCompaction.Compact` (reflection harness).
4. Decode with `expandCompactLanePayload`.
5. `view.probe` comes back as 8 `{$rows:1,…}` objects, not 8 row arrays. A dictionary of 8 such keys fails the same way.
6. An array of 8 objects that each hold such a row array as a member decodes correctly.

**Suggested fix (later):** either of these.
- Treat `$rows` like `$t` in both `TryTable` call sites, so a row table never becomes a table row.
- Or have the decoder run `expandColumnTables` over each rebuilt row once more.

### NOTE 2: Whole-number step runs can lose precision near 2^53

**Severity:** NOTE. Theoretical.

**What happens.**
- The decoder rebuilds values as `start + step * k`. When `step * k` exceeds 2^53 the product is rounded, even though `start`, `step` and every true value are safe integers.
- The validation (`Number.isSafeInteger(start + step*(count-1))`) passes on the rounded value.

**Reproduction.** An object column with `v = [-9007199254740991, -9007199254740991+s, -9007199254740991+2s, 2, …]`, where `s = 3002399751580331`. The encoder emits `{"a":[-9007199254740991, 3002399751580331, 4, …]}`, and the fourth value decodes as `1`, not `2`, with no error.

**Reachability:** none in practice. Real integer columns are small counts, years, string indexes and paint orders.

**Suggested fix (later):** either of these.
- Decode by repeated addition. Each partial sum is a true value, so it stays within ±(2^53−1) and is exact.
- Or have the encoder require `|step| * (count−1) <= 2^53−1`.

### NOTE 3: The 512 KiB soft target is still exceeded once history accumulates

**Severity:** NOTE. A coverage gap, not a regression.

**What I measured.** All-racks lane reads, base `cfbb8279` vs this branch, same seed:

| Case | Base | Branch |
|---|---|---|
| 8 racks, 100 × 100 m, 2,900/ha mixed, **after 4 years** | 2,049,654 B (plain) | **690,933 B** (tables) |
| 6 racks, 120 × 120 m, 2,000/ha mixed, **after 2 years** | 2,106,126 B (plain) | **681,685 B** (tables) |

- Both replies are still over the soft target, though about 3× smaller than base.
- Nothing is dropped. History and the prune log are still trimmed only against the Forest Maker budget (about 2.5 MiB), and both replies decode to exactly the base frame.
- The payload driver measures year-0 woodlands only. That is unchanged from base, so its gate was not weakened.

**Suggestion:** add one or two advanced-year cases to `measure-all-racks-payload.mjs` so the gate covers a played woodland.

### NOTE 4: The B4 veil release reads flags that could, in principle, be stale

**Severity:** NOTE. Found by reading only; not reproduced.

**What could happen.**
- `starterNeedsPlayer()` is true while `ui.starterWaitExpired || ui.starterTransportLost` and not `ui.starterLoading`.
- Both flags are reset only when `createStarterQuietly` runs.
- `beginScenarioOne` skips that call when the untouched starter woodland is already open ("nothing to create").
- So if a starter wait expired, the player never pressed Create, the start-up read later brought the starter back, and the player then chose Begin Scenario 1, the veil would drop on its first 250 ms tick.
- The 2D map would show before the opening walk. That matches base behaviour before the veil existed, and is harmless.

**Suggestion:** clear both flags once a woodland read lands.

### NOTE 5: The ground-litter provenance path remains, and the handoff overstates the cost of removing it

**Severity:** NOTE. Pre-existing; an owner decision was already requested.

**What remains.** `src/Ui/multi/map/view25d/assets/ground-provenance.json:164` and `pack-ground.py:407` still hold a Windows workstation export path. The handoff escalates it to the owner, which is a reasonable call.

**Correction to the handoff.** The handoff says the block is "embedded in, and hashed into, the packed asset payloads", so scrubbing it means repacking. I found otherwise.
- The path string is **not** in `geometry.js`.
- It lives only in the provenance JSON and in its generator.
- `pack-trees.py` (`OTHER_BLOCKS`) and `test-mg-units.mjs` GR-U01 use that JSON as the pin source for the GROUND block's SHA, not for the path.
- Scrubbing it would be a coordinated edit of the JSON, the generator and possibly `--check`, not a repack.

This is information for the owner's decision, not a defect in this branch.

### NOTE 6: Small record-keeping points

Severity for each: NOTE.

- **WSL edge-script defaults.** The four `run-*-edge.sh` defaults now use `/mnt/c/Users/$USER/...`. On WSL the Linux `$USER` need not match the Windows profile name, so the default evidence directory may not exist. These are developer-only defaults and the first argument overrides them.
- **Raw lane reads in a test helper.** `tests/shared/species-browser.mjs` reads lane replies without decoding them. A Forest Maker single-rack read over 512 KiB would now arrive as tables. I did not check which drivers use this helper with such woodlands. All drivers I ran passed.
- **Commit identity.** Commit *message bodies* in `cfbb8279..bf97c047` are clean. The author/committer metadata is the repository's own Git identity, which the branch does not control.
- **Software-GL timeouts (environment).** `wave2b-wolf-tree-tags/drive-wave2b.mjs` under its default `--use-angle=swiftshader` times out at "marked" (25 s) on this machine.
  - This happens on the branch **and** on base `cfbb8279`, both at 1280×720 and run alone. The failure screenshot shows the tree marked.
  - It passes 10/10 + 10/10 with `CCF_ANGLE=gl`, the same backend the builder used.
  - Separately, the Stage 1 driver under software GL took over 30 minutes for two viewports (82 PASS, 0 FAIL when the job was stopped). With `CCF_ANGLE=gl` it took 33 s per viewport.

## Item-by-item assessment

### A: Trust-table privacy scrub

- **References.** Eight hosted links in `src/Core/TrustTables.cs` became `"<path>@<branch>"`. Both cited documents exist at those paths on the cited branches:
  - `origin/review/multi-p1-661-four-record-trust-evidence-20261116-v1` at `36130fbc`;
  - `origin/docs/multi-p1-641-661-manager-acceptance-and-662-dispatch-20261117-v1` at `b2c50d70`.
- **Test constants.** The constants in `tests/Core.Tests/Program.cs` changed the same way.
- **New test assertions.** The test now pins both digests and asserts that every cited reference starts with `Docs/Handoffs/` and contains no `://`.
- **Digests.** I reproduced both with the Release CLI:

  | Digest | Value |
  |---|---|
  | `originalTrustTableDigest` | `06dfa004…9f99132` |
  | `derivedCatalogDigest` | `39be896f…a69aea8` |

- **Where the digests are used.** Only in the CLI printout and that test. Neither old digest appears anywhere else, and no save or frozen baseline uses them.
- **Frozen baselines.** Spot-checked and unchanged:

  | Suite | Result | Pinned value |
  |---|---|---|
  | Corridors | 75/75 | fingerprint `0fa9079a1b5ec936` |
  | LandscapeFeatures | 39/39 | digest `57689b8a…7966e570b` |

- **No simulation change.** No simulation math changed. The only change under `src/Core` is the strings in `TrustTables.cs`.

### B1: Step 2 card at 1280×720

- **Fix.** One `@media (max-height: 780px)` block tightens only the tutorial dock's vertical spacing. The card width and the max-height formula are unchanged.
- **Driver.** `drive-stage1-polish.mjs` R1 at 1280×720 gives `scrollH 528 / clientH 528`, scrolls by 0, card bottom 633. The driver is unchanged.

### B2: Competitors 4 and 5 at 720p

- **Fix.** Display-only CSS inside the existing fullscreen `min-width: 1024px and max-height: 820px` and `max-height: 820px` blocks. Nothing is hidden. Competitor-row tick boxes stay at least 28 px and Add at least 34 px.
- **Stage 1 R7.** All five ranks are visible: 446–476, 477–507, 509–538, 540–569, 571–600.
- **wave2b.** Passes 10/10 at both sizes. In my 1280×720 failure screenshot the "Remove Crop designation · Designate as Habitat Tree" links sit on one line.

### B3: 2.5D hover after camera moves

- **Fix.** The T snap now takes its hold, and sets `animating`, before it re-centres. `followCameraMoveWithHover()` and `reapplyHoverSoon()` handle every other camera move. `reapplyHoverSoon()` is guarded against drags, inspections, snaps, modes other than Select Tree, and covered canvas pixels. The ZOOM and SET commands and the scene rebuild now call it.
- **UC-11c.** Passes at both sizes; the driver is unchanged.
- **My still-pointer probe** (headless, CDP input, 3-rack mixed woodland). Correct at both sizes after each of: `=` zoom, `-` zoom, D pan, M, M again, R, and selection by label. The pill named the tree now under the pointer each time; after `=` that was a different tree.
- **T.** The pill keeps its held crown while the pixel shows ground, which is the documented UC-11c behaviour.

### B4: Retry after the 30 s starter wait

- **Fix.** `starterNeedsPlayer()` plus one early return in `settleOpeningVeil()` lowers the veil, clears the inert state and focuses `#tutorial-create-starter`. That id exists, set in `runner.js` `starterButton`.
- **Slow-boot driver at 1280×720.**
  - The button is shown, on top and enabled.
  - The recovery click while the read is still held gives 0 POSTs, then exactly 1 after release. No second create appears within 2 s.
  - Cumulative audit: errors 0, CSP 0, 404/5xx 0, other 4xx 0.
- **My screenshot** after the timeout shows no veil, the card, and a focused "Create the starter woodland". After recovery, Stage 1 Step 1 shows over the 2-rack starter.

### B5: All-racks payload

- **Server change.** In `MultiApi.Stand.cs`, every recipe woodland switches to the tables when its plain reply is over the unscaled 512 KiB target. The trimming budget is unchanged, so no Forest Maker read loses history or prune log. The `SOFT_TARGET_BYTES` gate in the driver is unchanged.
- **Driver edit.** The `measure-all-racks-payload.mjs` edit only fixes the living-count reporting. The pass/fail expression `ln.bytes <= SOFT_TARGET_BYTES` is untouched.
- **New decoder tests.** `compact-frame.test.mjs` adds two checks and changes no existing one: WBP-C1 (decode) and WBP-C2 (13 malformed descriptors refused without mutation).
- **Losslessness, checked independently.**
  1. I built base `cfbb8279` (lab-only export) and this branch in Release.
  2. I captured all-racks, three-rack and one-rack lane replies for 6 woodlands from each: the driver's 3 cases, plus 8 racks at year 4, a small 3-rack woodland, and 6 racks 120 × 120 m at year 2.
  3. Every branch reply decoded with the page's own `expandCompactLanePayload` equals the base reply, and is byte-identical as JSON text after masking the session id. **18/18.**
  4. Plain replies (all one-rack reads and the small woodland) are byte-for-byte the same sizes as base.
- **Malformed input.** The decoder refuses descriptors that are not in threes, fractional, out of range or the wrong length. It also refuses row-table version, length and value errors (compact-frame 253 passed, 0 failed, 1 skipped). Exceptions: NOTE 1 and NOTE 2.
- **Other readers.**
  - In the page: `api.js` (frame composer and re-read), `commands.js` (two sites) and `tutorial/runner.js` `readRackEvidence`. All call `expandCompactLanePayload` when `tablesCompacted` is set.
  - The Unity bridge only lists `api/multi/stand` as a read-only POST and uses its own `rack-snapshot` route. No Unity C# under `Assets/` reads lane replies.
  - Save and load does not read lane replies.
  - The launcher test only checks resource admission of the URL.
- **In the product.** In headless Chromium with ANGLE GL at 1920×1080 and 1280×720, a dense Forest Maker woodland (8 racks, 100 × 100 m, 2,900/ha mixed):
  - one all-racks lane read of 447,772 B (tables), 8 racks, **2,900** living trees decoded, which equals the overview's count;
  - Stage 4 ground present for all 8 racks, and the 2.5D canvas drawn;
  - Advance Year through the page's own button lands Year 1 with 2,526 living and the grouped mortality notice;
  - zero console errors, exceptions, CSP violations or 404/5xx.

## Scope and privacy checks

- **Changed files.** All are within the permission: `src/Core/TrustTables.cs` (strings only), `src/Ui/MultiApi.Stand.cs`, `src/Ui/MultiLaneTableCompaction.cs`, `src/Ui/multi/**`, `tests/**` and the build handoff.
  - The changes under `src/Ui/multi/**` include two docstring-only edits to the asset `pack-*.py` scripts.
  - Nothing changed under `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `src/Ui/wwwroot/` or `.p0ref`.
- **Diff hygiene.** No inline `style="` was added under `src/Ui/multi`, and `git diff --check cfbb8279..bf97c047` is clean.
- **Privacy grep** over `src/**`, `tests/**`, the build handoff, added diff lines and the commit messages. I searched for:
  - account handles and personal email;
  - `github.com/<account>`;
  - home paths: `/home/<user>`, `/mnt/c/Users/<name>`, `C:\Users\…`.

  **Findings:**
  - No hits in added lines or commit message bodies.
  - Remaining hits, all expected or already flagged:
    - the OFL font licence copyright lines and the three.js `provenance.json` repository link (expected third-party);
    - the ground-litter provenance path (NOTE 5);
    - commit author metadata (NOTE 6).
- **Player-facing copy.** No player-facing copy changed except CSS. "Racks" wording is unaffected.

## Checks I ran

| Check | Sizes | Result |
|---|---|---|
| Release build of `src/Ui/SitkaP1.Ui.csproj` and `MultiRackSitkaP1Lab.sln` (branch); `src/Ui` Release (base export) | n/a | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | n/a | PASS, 48 modules, acyclic |
| `stage1-playtest-polish/drive-stage1-polish.mjs` (`CCF_ANGLE=gl`) | 1920×1080 | **PASS 49/0** |
| same | 1280×720 | **PASS 49/0** (R1 and R7 as above) |
| same under software GL (stopped at the 30-min job limit) | 1920×1080 + part of 1280×720 | 82 PASS, 0 FAIL when stopped |
| `wave2b-wolf-tree-tags/drive-wave2b.mjs` (`CCF_ANGLE=gl`) | both | **PASS 10/10 + 10/10** |
| same under its default software GL | 1280×720 | FAIL "Timeout waiting for marked" on **both** branch and base (environment; NOTE 6) |
| `view25d-management-graphics/drive-ui-controls.mjs` (`CCF_ANGLE=gl`) | 1920×1080 | **PASS 39/0** (UC-11, UC-11b, UC-11c) |
| same | 1280×720 | **PASS 39/0** |
| `tutorial-playtest-polish/drive-tutorial-polish.mjs --phase slowboot` | 1920×1080 | **PASS 1/1** |
| same | 1280×720 | **PASS 1/1**; audit errors 0, CSP 0, 404/5xx 0, other 4xx 0 |
| `wave2-stand-inspection/measure-all-racks-payload.mjs` | API | **PASS 3 of 3**: 385.9 / 436.8 / 337.4 KiB; living 2940 / 2900 / 2923 |
| `custom-woodland-ui/compact-frame.test.mjs` | n/a | 253 passed, 0 failed, 1 skipped (C20 matrix captures absent) |
| Lossless comparison, base vs branch, page decoder | 18 replies | **18/18 identical** |
| Encoder/decoder probes (reflection on the built encoder) | 6 shapes | 3 decode correctly (records holding row arrays, mixed-length rows, empty rows); 3 reproduce NOTE 1 (array, dictionary) and NOTE 2 |
| Still-pointer hover probe | both | 7/7 move cases correct; T holds by design |
| Dense Forest Maker woodland in the page, then Advance Year | both | as in B5; 0 problems |
| CLI `verify-derived` / `inspect-original` digests | n/a | match the pinned values |
| Corridors / LandscapeFeatures determinism | n/a | 75/75, fingerprint `0fa9079a1b5ec936`; 39/39, digest `57689b8a…7966e570b` |

The first UC-controls run at both sizes ended in `UC-ERR` because I had not created its `--out` directory. That was my setup error. The rerun with the directory present is the result shown.

## Not verified

- **Core.Tests 529/529, Phase1 Save 104/104, UnityBridge 809, and the other frozen suites** (beyond Corridors and LandscapeFeatures). I did not rerun these; the coordinator is rerunning the Release builds, module graph and Core.Tests.
- **Platforms and hardware.** Windows, the WebView2 desktop host, real GPU and real mouse were not tested. All browser checks were headless Chromium with CDP input.
- **The opening 3D walk after a slow-boot recovery** in the desktop host (the B4 trade-off).
- **The standalone `tests/*/*.test.mjs` set**, except `compact-frame.test.mjs`.
- **Every driver the builder listed beyond the five briefed** (tutorial-flow, part1, ladder, wave2a, crown-ui, custom-woodland and so on). I did not rerun those.

INTEGRATION DECISION: APPROVE
