# Scenario 1 paintings and tutorial fixes

Base `c47252560`. Local branch only. Lab paths below are relative to `Tools/MultiRackSitkaP1Lab`. Screenshots are in `~/ccf-scratch/2d-s1-paintings-proof-20261229/`.

1. **Paintings** · `5a40d440b` replaces the three WebPs in place with the approved bytes (3,922,640 / 3,849,462 / 3,623,896 bytes). Page 0 is unchanged. The existing parallel preload uses `?v=20261229`, converts each response to a data URL and reuses page 1 on the menu. The explicit embedded resources, WebP routes, no-store headers and CSP already support this. No response size cap intervened. No live introduction uses the older tutorial PNGs. Page 3 is the Scenario 1 briefing after the menu. See `intro-1.png`, `intro-2.png`, `intro-3.png`. The captions and controls were legible without changing the scrim.
2. **Competitors** · `03ea7625b` adds `competitor-icons` at 8 of 15, before `rack1-framework`. Earlier release guidance preceded the four-stage rewrite. The current Tree panel shows stem shape, crown height relative to the selected tree (circle within ±1 m, triangles beyond that when both heights are known) and conditional Crop or Habitat shields for candidates or marked trees. The card opens a marked tree if needed and highlights the list once on entry. See `stage1-competitors.png` and `stage1-shields.png` (R1-118 has a shielded rival). Browser progress uses step IDs. Migration skips inserted reads already passed, preserving the active card. The welcome already named the Stand Map. No obsolete map wording turned up in UI or Core, including split strings, and Stage 2 has no T prompt. Step 7 now names the Stand Map directly in `stage1-step7.png`.
3. **R1-124** · `19350543d` adds only a probe and filter. No change to Core or spacing. See `rack1-pocket.png` with Crop Candidates on.
4. **Planting** · The refusal branch appends the existing `PLANTING_LIGHT_GUIDE` for both spacing refusals. `stage3-refusal.png` shows an actual Year 8 `PlantTooCloseToAdult` refusal, nothing queued, and the same advice on the card and Plant panel. The driver uses an isolated year-skip save and browser lesson progress.

## Rack 1 evidence

Starter seed 20261130, 40 × 40 m, two racks, age 25, 1,800 stems/ha. The table covers **every living stem within 7 m of R1-124**. Opening marks were Crop 99, Habitat 122 and pending Fell 93. Adding Crops 15 and 4 gave identical local results. All IDs below are R1 numbers. X, Z and distances are metres, rounded to two decimals. Cover is the nearest Crop mark or suggestion, including self. The last column gives distance to the nearest marked Crop (99 in every row). Habitat marks do not set a Crop lock.

| ID | X | Z | DBH cm | Form / crown | Fresh result | Fresh cover | Marked result | Marked cover | To 99 |
|---|---:|---:|---:|---|---|---|---|---|---:|
|104|11.43|32.32|20.40|A subdominant|fallback|88 · 5.06|locked|99 · 5.14|5.14|
|108|13.77|34.55|18.00|A subdominant|weaker than 110|110 · 2.32|weaker than 110|110 · 2.32|7.92|
|109|9.04|34.65|12.40|B suppressed|suppressed|116 · 1.93|suppressed|99 · 3.85|3.85|
|110|16.08|34.66|23.60|A dominant|suggested|110 · 0.00|suggested|110 · 0.00|10.16|
|112|11.18|34.78|19.30|A co-dominant|fallback|116 · 3.32|fallback|110 · 4.91|5.65|
|113|11.05|36.22|17.80|A subdominant|weaker than 124|116 · 2.77|weaker than 124|110 · 5.27|6.40|
|114|5.83|36.24|19.00|A co-dominant|weaker than 121|116 · 2.47|locked|121 · 2.60|4.33|
|116|8.29|36.43|20.40|A co-dominant|suggested|116 · 0.00|locked|121 · 3.39|4.91|
|118|13.89|36.75|17.30|A subdominant|weaker than 110|110 · 3.03|weaker than 110|110 · 3.03|8.99|
|119|16.04|37.07|15.20|A subdominant|weaker than 110|110 · 2.41|weaker than 110|110 · 2.41|11.01|
|121|5.90|38.83|23.80|A dominant|suggested|121 · 0.00|suggested|121 · 0.00|6.91|
|122|16.49|38.87|21.20|C co-dominant|habitat structure|110 · 4.23|Habitat Tree|110 · 4.23|12.32|
|123|13.95|38.88|20.00|A co-dominant|fallback|110 · 4.72|fallback|110 · 4.72|10.33|
|124|11.73|39.00|22.20|A co-dominant|fallback|116 · 4.29|fallback|121 · 5.83|8.91|
|125|8.78|39.09|19.60|A co-dominant|weaker than 121|116 · 2.71|weaker than 121|121 · 2.90|7.57|

“Fallback” means below the 22.80 cm base cut but eligible for gap filling. The 5.5 m lock removes 116 after marking 99. R1-124 stays outside the lock and already has cover within 7 m. The final run (122–126) has five stems, below the eight needed to trigger the extra rack pass, so its 8 m mark clearance never decides this case. All 15 stems lie in the first half (Z ≥ 20). The browser showed rings on 110 and 121. This is expected coverage under the current gameplay rules.

## Verification

Final source `cb1c060c8bedf151aab373a482968fbd4f779408`, from the lab with SDK 8.0.133 and Node 24.22.1.

- `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` passed, 0 warnings and 0 errors.
- `node build/2d-gate/module-graph.mjs` passed, 63 modules reachable with no cycles.
- `timeout 180s node tests/s1-paintings-20261229/drive.mjs` passed with headless Chromium build 1223 and ANGLE gl at 1920×1080. All eight captures reviewed. The script verified the three HTTP 200 WebPs, matching approved, fetched and displayed SHA-256 values, 2560×1440 natural dimensions, no console or CSP errors and no text or button overflow. Fetch times were 225, 231 and 256 ms. Five copied Stage 1 progress records migrated in place and remained stable on a second migration. The expected planting refusal was the only allowed HTTP 409.
- Diagnostic `dotnet run -c Release --project tests/Core.Tests -- --s1-pocket` passed 1/1 against `5a40d440b` with the probe subsequently committed as `19350543d`. Reversed input produced identical candidate IDs, with the marked exclusion intact. No final Core gate was required because `src/Core` did not change.
- Skipped the full suites, playthroughs, Scenario 2 and Unity as directed. The browser and disposable servers shut down.

### Existing tests updated, not run

- `tests/encyclopedia/encyclopedia.test.mjs`
- `tests/extend-treatment/rack-overview.test.mjs`
- `tests/intro-scen1-order/drive-intro-scen1-order.mjs`
- `tests/intro-three-page/check-intro-contract.mjs`
- `tests/intro-three-page/run-intro-three-page.mjs`
- `tests/map-welcome-intro/drive-map-welcome.mjs`
- `tests/map-welcome-intro/map-welcome.test.mjs`
- `tests/playtest-overhaul-20261228/drive.mjs`
- `tests/playtest-r3-20261223/drive.mjs`
- `tests/playtest-r3-20261223/unit.test.mjs`
- `tests/s1-final-behaviour/drive-final-behaviour.mjs`
- `tests/s1-save-continuity/drive-save-continuity.mjs`
- `tests/s1-tutorial-pacing-20261225/drive-pacing.mjs`
- `tests/s1-tutorial-reshuffle-20261225/drive-reshuffle.mjs`
- `tests/s1-tutorial-reshuffle-20261225/reshuffle.test.mjs`
- `tests/stage1-playtest-polish/stage1-polish.test.mjs`
- `tests/walk-rack/drive-flow-a.mjs`
- `tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs`
- `tests/wave3-stage1-tutorial/wave3.test.mjs`
- `tests/wave4-stage1-fixes/wave4.test.mjs`
