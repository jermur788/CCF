# Extend Treatment (Sample-Rack Treatment Extrapolation Part 2) + Scenario 1 Replica + Roadmap v1.58: implementation handoff

```text
IMPLEMENTATION HANDOFF
Task:     Wire the Part 1 extrapolation engine into /multi as "Extend Treatment"; Scenario 1 Replica builder card;
          authoritative N-1 extraction-rack pass-through; Strategic Roadmap v1.58 (single writer)
Attempt:  att-et-p2-build-1 (decision dec-et-p2-build-1)
Worker:   claudeAgent / claude-opus-5-5 / effort high (primary builder, no subagents)
Branch:   feat/multi-2d-extend-treatment-p2-and-s1-replica-20261212-v1
Base:     f28c384f115590fc11203ad94a64d2552446646f (origin/integration/2d-sim tip)
Lane:     <worktrees>/CCF-Multi-2D-ExtendTreatment-P2-20261212 (the prepared feature worktree; no other checkout edited)
Unity:    NOT RUN (2D simulator lane). Blender: NOT RUN.
Merge:    nothing merged; no PR opened; origin/main and origin/integration/2d-sim untouched.
Ready for review: Yes (see the "Unverified" list).
```

## Scope delivered

| # | Deliverable | Where |
|---|---|---|
| 1 | **Scenario 1 Replica** card in the Demo 1 Woodland Builder: the exact Scenario 1 starter stand (40 × 40 m, 2 racks, Age 25, pure Sitka spruce, seed 20261130, 252 living trees, central cleared extraction rack) in free play, no tutorial | `MultiApi.Demo1Builder.cs`, `MultiApi.Woodland.cs`, `dialogs/woodland.js`, `store.js`, `main.js` |
| 2 | Authoritative multi-rack corridor pass-through: the stand's full cleared extraction-rack list goes into the Part 1 engine, so nothing is proposed inside any of the N − 1 extraction racks | `Extrapolation/ExtrapolationSessionAdapter.cs`, `MultiApi.ExtendTreatment.cs` |
| 3a | Read-only **Preview** endpoint `POST api/multi/extend-treatment/preview` | `MultiApi.ExtendTreatment.cs`, `MultiRoutes.cs` |
| 3b | Atomic **Accept into Work Plan** endpoint `POST api/multi/extend-treatment/accept` | `MultiApi.ExtendTreatment.cs` |
| 4 | On-screen controls (Work Plan tab) and distinct read-only 2.5D highlights | `multi.html`, `multi.css`, `panels/work-plan.js`, `commands.js`, `main.js`, `map/view25d/geometry.js`, `map/view25d/adapter.js` |
| 5 | Strategic Roadmap v1.58 (v1.56, v1.57, v1.58 recorded) | `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` |

All forestry decisions and figures stay in the C# engine (comparability, Crop / Habitat Tree choice, competitor removals,
the 40% basal-area safeguard, percentages, residual basal area). JavaScript only shows, highlights and sends.

## Design decisions and trade-offs

### Endpoint shapes

`POST api/multi/extend-treatment/preview`
- Request: `{ fence, sourceRackId, targetRackIds? }`. `targetRackIds` is optional; by default every other management
  rack (the session's areas; extraction racks are never areas) is a target.
- 200: `{ fence, previewKey, year, source: { rackId, rackLabel, window, windowText, cropTreeCount, habitatTreeCount,
  removedTreeCount, competitorRemovalCount, thinningRemovalCount, removedBasalAreaPercent, tendencyText,
  sampleAboveSafeguard }, targets: [{ rackId, rackLabel, classification (Comparable | PartiallyComparable | NotComparable),
  classificationLabel, warnings[], reasons[], cropTreeIds[], habitatTreeIds[], removals[{ treeId, kind, releasesCropTreeId }],
  projectedBasalAreaRemovalPercent, residualBasalAreaM2PerHa, preCutBasalAreaM2PerHa, safeguardTrimmed,
  manualCropMarksKept, manualHabitatMarksKept, existingOrdersKept, extractionRackTreesKept, trimmedRemovalCount, summary }],
  proposedCropTreeCount, proposedHabitatTreeCount, proposedRemovalCount, extractionRackCount, note }`.
- 409 `{ fence, refusal: { code, message } }`: stale fence (`Player*`), unknown rack, and provisional rule **I-1**
  (`ExtendTreatmentNoSourceTreatment`: *"Rack 1 has no felling this year to copy. Mark trees to fell in Rack 1 (or fell
  them this year), then preview again. Nothing changed."*).
- Engine findings are already plain English; species IDs and soil-moisture enum names are replaced with player words
  (`PlainFinding`). Copy uses "rack" / "extraction rack" only.

`POST api/multi/extend-treatment/accept`
- Request: `{ fence, sourceRackId, targetRackIds?, previewKey }`; runs through the existing `MultiCommandAsync` (host lock,
  survey-inspection guard, the standard command payload).
- Refusals (409, nothing changed): `ExtendTreatmentPreviewStale`, `ExtendTreatmentNoSourceTreatment`,
  `ExtendTreatmentNothingToAdd`, `ExtendTreatmentPlanApproved` (fellings cannot be added to an approved plan),
  `ExtendTreatmentOverCap`, `ExtendTreatmentNotApplied`.

### State isolation (preview)
The preview takes the host lock, checks the fence, and reads the session only through
`ExtrapolationSessionAdapter.FromSession` (session read methods only). The engine is a pure function. Nothing is stored
server-side; a preview is an ephemeral read. **Proof:** the API test compares the full `api/multi/view` payload (view +
Stage 4 read-out, byte for byte) before and after every preview (I-1 refusal, before felling, after same-year execution,
2/3/5/8-rack stands). The Edge test repeats this in the browser.

### Atomicity and stale-preview rejection (accept)
1. Under the host lock: fence check (stale → `ExtendTreatmentPreviewStale`).
2. The engine runs again on the current state. `previewKey` is a SHA-256 fingerprint (32 hex chars) of the session ID,
   plan-state revision, ecological year, annual and work revisions, the sample rack, every target's classification and
   every proposed tree ID in order. A different key is refused as stale. The adapter's own revision check (including
   SessionId, Part 1 Repair 2) still guards the read.
3. Every step is checked before the first change: an approved plan blocks fellings; each target's projected removal must
   be ≤ 40% of basal area; no proposed tree may already carry a Crop / Habitat mark or an order (never overwrite).
4. The changes are made with the session's own commands (`MarkCrop`, `MarkHabitat`, `AddPending` with a plain reason
   such as *"Extend Treatment from Rack 1: competitor removed to release a proposed Crop Tree"*). Nothing is approved or
   executed.
5. If a command still refuses, the commands already made are undone in reverse order with their exact inverses
   (`UnmarkCrop`, `UnmarkHabitat`, `RemovePending`), so marks and orders end as before.
   **Trade-off:** Core has no multi-command transaction, and Core outside `Extrapolation/**` is fenced. So rollback is
   compensating, and the plan-state revision moves forward on a rollback (the page then simply re-reads). Step 3 makes
   a mid-sequence refusal unreachable in practice, so no live test exercises this path (listed under Unverified).

### Corridor pass-through (the only Core change)
`ExtrapolationSessionAdapter.FromSession` / `FromView` take an optional `IReadOnlyList<MultiAreaExtractionCorridor>
extractionCorridors`. Every stem inside any listed strip (edges included) is flagged `InExtractionCorridor`, which Part 1
already protects. The API passes `ExtractionCorridorReadouts.For(session.GenesisRecipe.Recipe)`, the same Core function
that fills `stage4.extractionCorridors` (N racks → N − 1). Null or empty keeps the Part 1 input byte-identical (test
ETP2-03). The Part 1 provisional rules, including I-1, are unchanged (ETP2-04). The Scenario 1 starter publishes no Demo 1
read-out, and its central strip still protects through the Part 1 Year-0 layout path. Demo 1 corridors start tree-free,
so ETP2-02 proves protection with synthetic strips placed on trees the unprotected run proposed.

### Scenario 1 Replica
- Server: `ScenarioOneReplicaRecipe()` builds exactly the recipe the tutorial posts for its starter (lesson `STARTER` on
  the `custom` choice). It refuses unless Core's `Year0RackClearance.AppliesTo` says it is the Scenario 1 starter. The
  session comes from the same `MultiSessionHost.BuildForestMaker` → `ForestMakerGenerator.CreateSession` path, so the trees
  are identical (API test: the same 252 tree IDs, positions, DBH and heights as the guided starter). Money, soil
  moisture, jays, storms and deadwood stay off. The host badge becomes "Scenario 1 Replica · <starter badge>"
  (presentation only, not saved).
- Options carry it as `options.demo1.scenarioOneReplica` (not in `presets`), so the three builder presets and their
  existing tests are unchanged. Preview `{ scenarioOneReplica: true }` returns Core's own stand: a real session, built and
  read once, cached, never published. The preview includes the starter's strip for the plan drawing.
- Page: choosing the card locks the size, rack, mix, edge and seed controls and shows a free-play note. Create posts
  `choice: 'scenario-1-replica'`. The page pins the created session ID (`state.scenarioOneReplicaSessionId`), so the
  status bar says "Scenario 1 Replica", not "Tutorial woodland". The guided tutorial flow and `tutorial/**` are untouched.

### Visibility and tutorial-hidden detection
`extendTreatmentAvailable()` requires: a drawn woodland, at least 2 racks, no survey inspection, and the guided tutorial
not active. `guidedTutorialActive()` is true when either:
- the tutorial dock is running (`#tutorial-dock[data-tutorial-active="true"]`, set by `main.js syncTutorialDock` from the
  rendered step card), or
- a lesson is stored as active (`tutorial/persistence.js load().activeLessonId`, the same signal `time-history.js`
  already uses) **and** the open woodland is the tutorial's own starter (`state.scenarioOneWoodland`) **and** it is not
  the replica session.

When the dock starts running, any open preview is dropped.

### 2.5D highlights and shared materials
`main.js buildMapFrame` adds `extendPreview: { crop, habitat, removal }` (lists of `{ areaId, treeId }`) to the frozen map
frame only while a current preview is open. `map/contract.js` is fenced, so the field is added after `createMapFrame`.
Without a preview the frame is exactly the contract's frame.
- `geometry.js` draws one instanced overhead batch per kind on the shared `unitCandidateRing` geometry, using three shared
  primitive materials created once with the mount (`extendCropRingTop` cyan `#2fd3e6`, `extendHabitatRingTop` violet
  `#b47cff`, `extendRemovalRingTop` coral `#ff5c4d`). None of these colours is used by any mark, Work Plan or candidate.
  The rings are wider than the mark rings.
- `adapter.js` adds the preview to the scene cache key and reports `sceneMaterials` (distinct scene materials) and
  `programs` in its diagnostics.
- Measured in Edge: scene materials 32 → 34 with a preview (≤ +3), back to 32 after Dismiss; shader programs unchanged at
  24 → 24. A preview is stale once the woodland changes (`rootKey`), so highlights and Accept disappear until Preview again.

## Files changed (`git diff --name-only f28c384f..HEAD`)

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Extrapolation/ExtrapolationSessionAdapter.cs` | optional `extractionCorridors` pass-through (only Core change) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.ExtendTreatment.cs` | new: preview / accept endpoints |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs` | replica recipe, session, preview, options card |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Woodland.cs` | replica preview flag and `scenario-1-replica` choice |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` | registers the two routes |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/{store.js,main.js,commands.js,multi.html,multi.css}` | panel state, wiring, Accept, markup, styles |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js` | Extend Treatment panel, visibility rule, highlight lists |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js` | Scenario 1 Replica card |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/{geometry.js,adapter.js}` | preview rings, cache key, diagnostics |
| `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/{ExtrapolationCorridorPassThroughTests.cs,Program.cs}` | ETP2-01..04 |
| `Tools/MultiRackSitkaP1Lab/tests/extend-treatment/{extend-treatment-api.mjs,test-extend-preview-rings.mjs,edge-extend-treatment.mjs}` | new tests |
| `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` | v1.58 |
| `Docs/Handoffs/MultiRack-Simulation-20261212/extend-treatment-p2/{IMPLEMENTATION-HANDOFF.md,routing-ledger.jsonl}` | this handoff |

No new module (the csproj embeds each page module explicitly and `build/2d-gate/module-graph.mjs` lists layers, and both
are outside the fence). No new package, dependency or LFS. No save schema change. `intro/**` and `tutorial/**` untouched.

## Verification (all run by this worker on this host, from `Tools/MultiRackSitkaP1Lab` inside WSL unless noted)

SDK: `/usr/bin/dotnet` on this host has only SDK 10.0.115, so `~/.dotnet/dotnet` was used. `global.json` pins 8.0.133 with
`rollForward: latestPatch`, which resolves to **8.0.134**. Node: `~/.local/node/bin/node` v22 with
`NODE_OPTIONS=--no-warnings`.

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build MultiRackSitkaP1Lab.sln -c Release -p:UseSharedCompilation=false` | **PASS** Build succeeded, **0 Warning(s), 0 Error(s)** (SDK 8.0.134) |
| 2 | `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | **PASS 480/480** (before: 476/476, first run in this lane, after only the backward-compatible adapter parameter and before any new test; after: +4 new ETP2-01..04, all PASS) |
| 3 | `node build/2d-gate/module-graph.mjs` | **PASS** 41 modules, acyclic, all reachable from main.js, 1 module script tag |
| 4a | `node tests/extend-treatment/extend-treatment-api.mjs` (live Release server it starts and stops) | **PASS 70/70** |
| 4b | `node tests/extend-treatment/test-extend-preview-rings.mjs` | **PASS 17/17** (material set 19 without a preview, 22 with: exactly +3 shared ring materials; none disposed by builds) |
| 4c | Edge + CDP: `node tests/extend-treatment/edge-extend-treatment.mjs <url>/multi <shots> 1920x1080` (Windows node, run from a temp copy because Windows node cannot load ESM over the WSL UNC path; server started fresh per viewport) | **PASS 47/47** (final run on the code at `145087b7`); scene materials 32 → 34 with a preview, back to 32 after Dismiss; programs 24 → 24; page 1920/1920, panel 398/398 px wide (no horizontal scroll); 0 console / CSP errors; 0 HTTP 404 / 5xx |
| 4d | the same at `1280x720` | **PASS 47/47** (same run); scene materials 32 → 34, programs 24 → 24; page 1280/1280, panel 318/318 px (no horizontal scroll); 0 console / CSP errors; 0 HTTP 404 / 5xx |
| 4e | regression: `tests/view25d-slice/test-scene-material-reuse.mjs` (Wave 2 shared-material reuse) | **PASS 17/17** |
| 4f | regression: `tests/demo1-builder/demo1-builder.test.mjs` / `demo1-api-contract.mjs` | **PASS 47/47** / **PASS 72/72** |
| 4g | regression: `tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` / `tests/view25d-slice/test-instand-inspection.mjs` | **PASS 18/18** / **PASS 88/88** |
| 4h | `tests/view25d-management-graphics/test-mg-units.mjs` | 111/115: the same 4 failures as at base f28c384f (GR-U01, asset crowns above H, SP-U14, UC-U10), pre-existing and unrelated |
| 5 | `git diff --name-only f28c384f115590fc11203ad94a64d2552446646f..HEAD` | every path inside the allowed list (table above) |
| 5b | Roadmap preservation (`git diff --stat` + line-by-line check against base) | 132 → 141 lines; 11 insertions, 2 deletions (the version line and the extrapolation status row, both intentional); every other base line present verbatim; LF only |

What the targeted checks cover:
- **API (4a):**
  - the replica card and preview: 252 trees, 2 racks, strip x 18–22 m;
  - the replica stand equals the guided starter (252 IDs, positions, DBH, heights), with Money-on refused;
  - I-1 refusal, unknown rack, stale fence;
  - preview Rack 1 → Rack 2 before felling and after same-year execution (both Comparable with proposals); state
    byte-identical after every preview; Dismiss (no request) leaves the state untouched;
  - stale key and stale fence refused on Accept; Accept adds exactly the proposed removals as Pending Fell orders, applies
    the Crop / Habitat marks, keeps manual Rack 2 marks and existing orders, approves and executes nothing; replaying the
    same preview is refused;
  - 2-, 3-, 5- and 8-rack stands: N − 1 targets and N − 1 engine extraction racks, no proposed tree inside any extraction
    rack; multi-target Accept on the 5- and 8-rack stands;
  - player copy free of "lane" / "area" / [E] / [C].
- **Edge (4c/4d), per viewport:**
  - guided Scenario 1 running → Extend Treatment hidden;
  - replica card locked with a free-play note; created replica has no tutorial step card, is named "Scenario 1 Replica"
    with 252 trees, and offers Extend Treatment;
  - preview → one ring per proposed tree; scene materials +2 for a Crop + felling preview (≤ +3); programs unchanged;
  - Dismiss → rings gone, material count restored, state byte-identical;
  - Accept → Pending fellings in Rack 2, nothing approved, rings cleared;
  - 5-Rack Sitka Plantation and 3-Rack Mixed Showcase previews: every other rack covered, no proposal inside an
    extraction rack;
  - no horizontal scroll on the page or in the panel; zero console errors, exceptions, CSP violations, 404s or 5xx.

## Evidence
Screenshots are kept outside the repository, in the worker's temporary evidence folder. Per viewport:
- `extend-p-preview-overhead`, `extend-p-preview-fit`, `extend-p-panel`;
- `extend-m-sitka-plantation-5`;
- at 1920×1080 also `extend-g-guided-hidden`, `extend-r-builder-replica`, `extend-a-accepted` and
  `extend-m-mixed-showcase-3`.

What they show: cyan Crop Tree and coral felling rings on Rack 2 beside the hand-marked Rack 1 sample; the panel with the
sample line, the per-rack "Comparable" cards and the colour key; on the 5-rack stand, proposals on Racks 1, 3, 4 and 5
from a Rack 2 sample; the builder with the full-width Scenario 1 Replica card, locked controls and the one-strip plan.

## Known limitations
- The replica name is pinned to its session. After a page reload, or after saving and loading it, the stand shows as the
  ordinary Scenario 1 starter ("Tutorial woodland"), because its recipe *is* the starter recipe and the badge is not saved.
- Highlights are drawn on the racks in the current 2.5D frame (the focused rack and its neighbours, `store.js
  visibleLaneIds`); other racks show their rings when the player focuses them. The panel always lists every target rack.
- An approved Work Plan blocks Accept when the proposal contains fellings (the engine's own Pending-order rule). The
  panel says so and disables Accept.
- Accept rollback is compensating (see above).
- The 4 `test-mg-units.mjs` failures (GR-U01, asset crowns above H, SP-U14, UC-U10) are pre-existing: identical when the
  same test runs on the base tree (`git archive f28c384f`).

## Unverified
- The Accept compensation path (a session command refusing mid-sequence) is not exercised by any live test: the up-front
  checks make it unreachable from the API.
- Unity, Blender: not run (not part of this lane).
- Skipped per packet: `Phase1Save.Tests`, `Demo1Rectangular.Tests`, `build/2d-gate/selftest.sh`, full `2d-gate.sh`.
- Not covered in the browser: the 8-rack Edge run (the API covers 8 racks); Extend Treatment with Money on (Woodland
  Builder stands are Money off; Forest Maker preset stands with Money on were not tested); a paused-but-stored lesson on
  the guided starter (hidden by rule; only the running-dock case was browser-tested); real mouse or keyboard input
  (buttons were driven by DOM click).
- Ecology: no new ecological claim. The engine's thresholds stay Part 1 gameplay calibration (`ExtrapolationCalibration`).
