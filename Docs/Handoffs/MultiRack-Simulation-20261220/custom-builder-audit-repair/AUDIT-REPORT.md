# Custom Woodland Builder — End-to-End Audit (Phase 1)

- Task: Custom Woodland Builder End-to-End Audit, Repair & Browser Harness Hardening
- Role: Builder (write role) — Claude Opus 5.5, effort high, fast mode
- Branch: `feat/multi-2d-custom-builder-audit-repair-20261220`
- Audited commit: `04d98d117fdd85c71f767c7abbb0830246081281` (= `origin/integration/2d-sim`; contains `1cffa9d9` and the Save v3 fix `2e0747db`)
- Date: 2026-12-20
- Scope of this report: audit only. No product file was changed before this report was committed. The only working-tree
  change at commit time is the opt-in fuzz probe used for item 3 (`tests/Core.Tests/BuilderSeatFuzz.cs` and its
  `--builder-seat-fuzz` switch in `tests/Core.Tests/Program.cs`); the default Core test run is unchanged.

## Environment (what was actually used)

| Tool | Version / setting |
|---|---|
| .NET SDK | 8.0.134 (`global.json` 8.0.133, `rollForward: latestPatch`) |
| Node | v22.22.1, `NODE_OPTIONS=--no-warnings` |
| Browser | system Chromium (`/usr/bin/chromium-browser`), headless, `CCF_ANGLE=gl` (ANGLE on the host GL driver) |
| P0 reference DLL | `.p0ref/SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (copied read-only, not committed) |
| Servers | every run used a fresh `sitkap1-ui` (Release) on a random free port, its own scratch fixture copy and its own `XDG_DATA_HOME`; protected ports 33767, 43649, 46593 were never used |

Not available / not used: Windows, WebView2, the native desktop launcher, Unity. Nothing below claims behaviour in those.

## Base gates re-run on 04d98d11

All commands run inside `Tools/MultiRackSitkaP1Lab`.

| Gate | Command | Result |
|---|---|---|
| Release build (solution) | `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors |
| Release build (UI) | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | PASS (48 modules, acyclic, 1 module script tag) |
| Earlier builder audit suite | `CHROMIUM=/usr/bin/chromium-browser CCF_ANGLE=gl node tests/woodland-builder-audit-20261218/browser.mjs 1920x1080` | 86/86 checks PASS |
| same | `... browser.mjs 1280x720` | 86/86 checks PASS |
| Hover / UI controls driver | `tests/view25d-management-graphics/drive-ui-controls.mjs` against a fresh Release server, `--viewport 1280x720` | 39 passed, 0 failed (UC-11c PASS, UC-07i PASS) |
| same | `--viewport 1920x1080` | 39 passed, 0 failed (UC-11c PASS, UC-07i PASS) |
| Core.Tests | `dotnet build tests/Core.Tests -c Release` then `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | 529/529 passed, 0 failed (80 s) |

No base failure was observed in any gate above. UC-11c and UC-07i did not fail on this host in either viewport; the
harness fixes A and B are hardening for intermittent stalls/flakes, not repairs of a reproduced failure here.

## Audit items

Verdict legend: **OK** — works as specified; **DEFECT** — reproduced wrong behaviour; **NOT TESTABLE** — could not be
exercised with the tools available (reason given).

### 1. Six-species custom mixes — engine counts and 2.5D rendering

**What was run**

- API probe (scratch, not committed; its checks are carried into the new suite): fresh server; for each mix —
  default 50/20/10/10/5/5, near-equal 17/17/17/17/16/16, and 100 % of each of the six species — `POST
  api/multi/woodland/preview` then `POST api/multi/woodland/new` (60 × 70 m, 4 racks), both with and without cleared
  racks. Engine species were read from the creation reply's `ecology.speciesByTreeId` (a tree with no entry is Sitka
  spruce, exactly as `store.js speciesOf()` reads it), and compared with the preview's per-lane species counts and with
  the requested mix.
- Browser: the earlier builder audit suite (`tests/woodland-builder-audit-20261218/browser.mjs`) at both viewports,
  which creates each species alone and two six-species mixes through the real builder UI and reads the 2.5D
  diagnostics; and screenshots of the six-species stands (5 and 8 racks, angled and overhead).

**Observed**

- 16/16 API cases: engine species counts equal the preview counts exactly, the total equals `livingStems`, and every
  species is within 3 percentage points of its mix share (example, default mix, uncleared: 315 Sitka, 126 oak, 63 beech,
  63 Scots pine, 32 birch, 31 alder of 630).
- 2.5D: Sitka spruce, sessile oak, European beech and Scots pine draw their packed asset models (`renderPath: "asset"`);
  downy birch and common alder draw the procedural fallback crowns (`renderPath: "procedural"`). No species is left
  `hidden` once the stand is shown. Screenshots show all six species readable.

**Verdict: OK.** Birch and alder have no packed art (`ASSET_SPECIES` in `src/Ui/multi/map/view25d/geometry.js:2036`
lists only the four asset species); their procedural fallback is the current design, not a defect.

### 2. Stand switching — bare-ground flash

**What was run**

A frame sampler (scratch probe, carried into the new suite) installed on the live page records, on every
`requestAnimationFrame`: the loading veil state (`.view25d-veil` absent / covering / fading with its computed opacity),
whether the canvas is visible at any of nine sample points (`document.elementFromPoint`), the adapter's `renderCount`,
`counts` and per-species `renderPath`, a 32 × 18 colour signature of the WebGL canvas and a 240 × 135 thumbnail.
Each switch is compared with the last visible frame before it and with the settled frame after it; an uncovered frame
that matches neither (mean absolute RGB difference > 6) is "odd" — a frame showing something other than the old or the
new stand, which is what a bare-ground frame looks like. (The probe recorded the per-species `renderPath` but did not
tabulate uncovered `hidden` frames separately; the Phase 2 suite counts them as a second, independent signal.)

Sequence (one page, real builder UI and Starting Menu clicks): custom oak → custom Scots pine (pine pack loads lazily)
→ custom oak → custom Sitka (Sitka pack loads lazily) → custom birch → Scenario 1 → custom beech, then the same five
switches twice more (19 switches per run).

| Run | Switches | Uncovered frames analysed | Odd frames |
|---|---|---|---|
| 1280 × 720 | 19 | 1 839 | 0 |
| 1920 × 1080, CPU throttled 4× (`Emulation.setCPUThrottlingRate`) | 19 | 1 851 | 0 |

**Correction found in Phase 2.** The suite's negative control (veil removed by the test, Scots pine pack held back) showed
that this probe's pixel rule could not see a real flash: a 45 × 50 m stand drawn with its pine hidden differs from the
settled pine stand by a whole-canvas mean of only 3.2, below the threshold of 6. The table above is therefore not
evidence on its own. The evidence for this item is the Phase 2 suite (`tests/custom-woodland-builder-e2e/`), which uses
two detectors that both catch the forced flash in the control: (a) uncovered frames in which the adapter reports any
species `hidden` (control: 59 at 1280 × 720, 56 at 1920 × 1080) and (b) a per-cell rule, more than 12 of 576 signature
cells differing by summed |ΔRGB| > 60 from both the stand before and the settled stand (control: 34–36 cells per frame).
On the real page both report 0 across the six switches at each viewport (results in BUILD-HANDOFF.md). The 4×-throttled
run was not repeated with the new rule.

Veil timings measured from the same timelines (first switch that needs a lazy pack; every later switch draws in the
same frame as the session change, with no veil):

| Switch | Veil covering | Fade | Run |
|---|---|---|---|
| first Scots pine stand | 267 ms | 217 ms | unthrottled |
| first Sitka stand | 900 ms | 217 ms | unthrottled |
| first Scots pine stand | 816 ms | 217 ms | 4× throttle |
| first Sitka stand | 2 650 ms | 217 ms | 4× throttle |

**Observed cause analysis (code read)** — `src/Ui/multi/map/view25d/adapter.js`:

- `render()` (≈ line 2836) starts each missing pack with `loadInBackground()`, which adds it to
  `assets.pendingPacks` synchronously (≈ line 2458) before its first `await`. In the same call `render()` sees a
  pending `pine` / `sitka-spruce` / `sitkaforms` pack and calls `showVeil()` (≈ line 2857) *before* the frame is
  rebuilt and drawn, so the frame in which those trees are `hidden` is always under the opaque veil.
- When the pack is installed, `loadInBackground()` re-renders; `render()` then calls `revealWhenDrawn()`, which waits
  for a WebGL fence on that drawn frame before fading the veil (≈ line 2353). The veil therefore never fades over a
  frame without those trees.
- The packs stay cached for the page (`installed`, `packs.js` `buffers`), so later switches need no veil at all.
- Not covered by the veil, by design: `deadwood` and `regen` (stumps/logs and planted/young trees briefly use their
  invisible pick proxies while their packs load). That is not bare ground: every living stem of the stand is drawn.

**Verdict: OK — no bare-ground flash reproduced** (0 uncovered `hidden` frames and 0 odd frames in the suite's
six switches at each of two viewports, with the Scots pine pack held back 900 ms; detectors proven by the negative
control — see the correction above). The only switch artefact is the dark "Preparing woodland…" veil on the *first* switch
to a stand needing the Scots pine or Sitka pack (≈ 0.27 s + 0.22 s fade for pine on this host). Whether those packs
should be preloaded in the background after the first stand is drawn (removing even that veil, at the cost of extra
memory, decode and GPU upload work during play) is a rendering/performance trade-off for the owner; it is listed as a
deferred proposal, not changed here. Not verified: Windows WebView2 / the desktop launcher.

### 3. "cannot seat tree" refusals

The refusal is thrown by `ForestMakerGenerator.Seat` (`src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs:458`).

**What was run** — a deterministic opt-in fuzz (`tests/Core.Tests/BuilderSeatFuzz.cs`), each case seeded by its index:
template (Rectangle, L-shape, tapered wedge, angled stream edge), dimensions 30–120 m, optional corner chamfers,
2–8 racks, stocking 500–3 000 (a third of draws 2 500–3 000, a third 500–950), 1–6 species with random shares (all six
listed, zeros allowed, as the form sends them), all four moisture patterns, 0–200 edge seed trees (a third of draws),
start age 10–60, seed 1–100 000 000 and cleared racks on/off. Only recipes that pass the same Core validation as the
server (`CustomWoodlandBuilder.Validate`, `Build`, `ForestMakerRecipe.RequireValid`) are generated.

```
dotnet build tests/Core.Tests -c Release
dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll --builder-seat-fuzz 2000 0
dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll --builder-seat-fuzz 40000 10000
BUILDER_FUZZ_RESOLUTION=10 dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll --builder-seat-fuzz 40000 100000
```

| Run | Valid recipes generated | Refused |
|---|---|---|
| cases 0–1 999, 0.5 m steps | 1 725 | 0 |
| cases 10 000–49 999, 0.5 m steps | 34 218 | 0 |
| cases 100 000–139 999, 0.1 m steps | 34 283 | 0 |
| **total on 04d98d11** | **70 226** | **0** |

Negative control (proves the probe detects the defect): the ring search added by `1e596e84` ("Seat rounded boundary
trees deterministically", merged in `300d6796`) was removed temporarily in the working tree, Core.Tests rebuilt and the
probe re-run (`--builder-seat-fuzz 3000 0`): **204 of 2 578 valid recipes refused** with `CustomWoodlandInvalid: MA-x
cannot seat tree N strictly inside its clipped lane without a duplicate position`, and the existing
`--builder-audit` seating tests failed (2 of 2). The file was then restored byte-for-byte from a copy and
`git diff -- src` was empty.

Examples refused by the pre-fix code (all valid builder input):

| Case | Recipe |
|---|---|
| 2942 | Rectangle 47 × 75.5 m, 6 racks, 2 500 stems/ha, 94 edge seed trees, age 46, seed 62 861 598, uniform moisture, oak 46 / birch 30 / alder 24 (cleared racks requested, but a 75.5 m depth is not eligible, so generated uncleared) |
| 2963 | Rectangle 108 × 119 m, 6 racks, 1 750 stems/ha, age 48, seed 14 446 565, stream corridor, cleared racks, Sitka 15 / oak 24 / beech 28 / pine 3 / birch 12 / alder 18 |
| 2976 | Rectangle 116 × 99 m, 5 racks, 650 stems/ha, 127 edge seed trees, age 22, seed 97 006 370, uniform, uncleared, Sitka 7 / oak 53 / birch 40 |

Root cause (historical, already repaired on the base): rounding a builder tree position to whole millimetres can put it
exactly on, or just outside, an edge of its clipped lane polygon where stepping east never re-enters the polygon; the
original `Seat` only tried 64 eastward millimetre steps. `1e596e84` added the nearest-ring search (`ForestMakerGenerator.cs`
lines 445–455), which preserves every previously successful seat.

**Verdict: OK on 04d98d11 — not reproducible.** No Core change is needed. Phase 2 pins these recipes as regression tests
(Core and browser) so the refusal cannot return unnoticed.

### 4. Money, rack layouts, extraction racks, gate, hedgerow bank and hawthorn

**What was run**

- API probe: 10 plot/rack combinations × Money on/off, stocking 2 500 stems/ha, cleared racks requested —
  45 × 30 / 2, 48 × 42 / 3, 64 × 56 / 4, 80 × 70 / 5, 96 × 84 / 6, 100 × 98 / 7, 40 × 112 / 8, 30 × 120 / 6, 120 × 30 / 2,
  and 120 × 120 / 8 (refused by the 3 000-tree safety cap, as designed).
- Earlier builder audit suite (both viewports): 2, 3, 5 and 8 racks through the UI, Money switched on and off from the
  Starting Menu, cleared racks, gate alignment, bank wrap at both ends of every rack, grounded banks, hawthorn.
- Browser shape probe (scratch, 1280 × 720): Rectangle 30 × 30 / 2, 120 × 45 / 3, 50 × 110 / 7, 80 × 60 / 5 with SW/NE
  chamfers; L-shape 90 × 80 (arm 45 × 35) / 4; tapered wedge 90→40 × 70 / 5; angled stream edge 70 × 60 slant 15 / 3 and
  100 × 100 slant −20 with NW chamfer / 6. Per stand: perimeter hedge line and Earth-and-Stone bank runs from
  `deriveSurroundLayout`, distance from every outer boundary vertex to the hedge and bank polylines, bank/hedge points
  inside the stand, `hedgerowBanks.groundContact`, hawthorn count, overhead screenshots.

**Observed**

- API: 18/18 creatable cases OK — racks = requested, every rack has trees, `racks − 1` cleared 4 m corridors along
  each shared rack edge, the gateway on the west edge (`outwardDirection: West`, centre X 0) at a corridor, Money
  as chosen. 120 × 120 / 8 at 2 500 stems/ha correctly refused (`3 600 living trees … above the 3 000 living-tree
  safety cap`).
- Shapes: one perimeter loop for every shape; the hedge line passes within 2.8–5.8 m of every outer boundary vertex;
  no hedge or bank point inside the stand; banks drawn with `floatMaxM 0` and `buryMaxM` ≤ 0.10 m (skirt 0.12 m);
  46–58 hawthorn per stand; page fits at 1280 × 720. On the 120 × 45 m rectangle the bank passes 7.0 m from the east
  end of the second rack boundary, and on the L-shape 7.6 m from the inner (concave) corner: both are by design —
  `deriveHedgerowBanks` (`src/Ui/multi/map/view25d/surround.js:1382-1440`) routes the bank through each hedgerow
  standard tree and drops the crossing legs at a concave corner. Screenshots confirm a continuous hedge and bank.

**Verdict: OK.** Cosmetic note already parked by the owner (N-1, west approach road crossing the neighbouring arable
field) is still visible and stays parked.

### 5. Return to the builder, Stand Inspection, Extend Treatment, Quick-Mark, Soil Moisture, Save v3 restart

**What was run**

- Earlier builder audit suite (both viewports), with `?unlock=builder`: on 3- and 5-rack six-species stands — return to
  the builder with and without the desktop WebView bridge attached, return from an 8-rack stand, Soil Moisture
  hide/show, Walk-this-rack handoff, right-click Crop mark, Quick-Mark stage, Extend Treatment into other racks,
  approve/execute, Save and Load in the same server.
- API probe: 64 × 70 m, 4 racks, cleared, Money on, six-species default mix; one fell executed; Save to slot
  `restart-4`; server stopped (SIGINT) and a new server started on the same `XDG_DATA_HOME`; slot listed
  (`schemaVersion 3`, `status valid`, `canLoad true`) and loaded.
- Code read: `STAND_INSPECTION_ENABLED` in `src/Ui/multi/store.js:247`; the tutorial unlock key
  `ccf.multi.demo1.builder-unlock.v1 = scenario-1-complete` (`store.js:1314-1328`).

**Observed**

- All return-to-builder, Soil Moisture, Quick-Mark, Extend Treatment, Money quote and Save/Load checks PASS at both
  viewports.
- Save v3 → restart → Load: recipe (including surround anchors and extraction corridors), cash (951 042 cents), the
  felled tree (`MA-B-0004`) and every tree's species restored exactly.
- Stand Inspection: `STAND_INSPECTION_ENABLED = false` hides the Inspect control on every stand (not only custom
  stands); `#crop-inspect-open` stays hidden after a tree is selected on a custom stand. This is the owner decision of
  2026-12-18 ("decide with the mixed-age port") and was left unchanged.
- The tutorial-unlock route (unlock earned by finishing Scenario 1, no `?unlock=builder`) had no automated coverage on
  the base; it is exercised in Phase 2 by seeding the exact value Scenario 1 completion writes. Completing the whole of
  Scenario 1 in the browser to earn it was not run (long tutorial; outside this audit's time box).

**Verdict: OK** (Stand Inspection: deferred by owner decision; tutorial-earned unlock: covered in Phase 2 by the
seeded storage value).

## Summary

| Item | Verdict | Defect? |
|---|---|---|
| 1 Six-species counts and rendering | OK | no |
| 2 Stand-switch bare-ground flash | OK — not reproduced (0 in 6 switches × 2 viewports, pine held 900 ms; detectors proven by a control) | no; preloading proposal deferred to owner |
| 3 "cannot seat tree" | OK on base — repaired earlier by `1e596e84`; 0 refusals in 70 226 valid recipes; pre-fix code refuses 204 / 2 578 | no (regression tests added in Phase 2, `4e1ac454`) |
| 4 Money / racks / gate / bank / hawthorn | OK | no |
| 5 Return to builder, controls, Save v3 restart | OK; Stand Inspection hidden by owner decision | no |

No product defect was reproduced on 04d98d11 within the fence. Phase 2 therefore consists of: harness fix A
(bounded CDP evaluate), harness fix B (UC-11c waits for rendered frames), the new Custom Woodland Builder E2E suite
(with negative controls proving its key checks fail against the bugs they guard), and Core regression tests pinning
the previously refused recipes.
