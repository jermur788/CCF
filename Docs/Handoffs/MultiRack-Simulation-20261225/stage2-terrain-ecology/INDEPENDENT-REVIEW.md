# Independent review of terrain ecology V1

Reviewed 059c4f47daeec63f2c4183addf8e8fd7bc2b0eb4 against 374232c54519220694cef5a5a32677eb6c6ea45c. Last code commit ff3fc78b1442505baa1bb08fcb42fc1f9f69da84. Independent thread, same model family. Lab paths below start at Tools/MultiRackSitkaP1Lab.

## BLOCKING B1 — TE-09 accepts a hill advertised as flat

`tests/Core.Tests/TerrainEcologyTests.cs:313-350`, `src/Core/MultiArea/TerrainElevationBridge.cs:42`, `specs/multi-2d-terrain-ecology-v1/spec.md:167` (AC-5).

In a disposable copy change only the hilly constructor argument from `IsFlat: false` to `IsFlat: true`. Narrow the Program.cs --terrain name filter to `terrain TE-09`, build Core.Tests and run its DLL with --terrain. Expected TE-09 to fail because section 7 instructs a client to use zero height everywhere. Actual **1/1 passed**. The test reads the array unconditionally. It checks the exact flat string and hilly keys but never checks the hilly discriminator, contract or version values. Its display-only comparison uses the same producer twice. The shipped constructor currently returns false correctly.

Assert all three values independently on the hilly object before reading heights. Make the reconstruction obey the flat shortcut. Re-run the mutation and require failure. Also consider checking the containing stand in both real projections. TE-09 serializes only the Core object, so it cannot detect removal of the API member at `src/Ui/MultiApi.UnityBridge.cs:218`.

## NOTE N1 — Partial edge cells disagree with the moisture area

`src/Core/MultiArea/ScotsPine/SiteMoistureSetting.cs:164-166,256-261`.

Create a Core session from SitkaEdgeBroadleaves064 with PresetId null, width 60, length 81, three racks, age 30, 700 stems/ha, seed 981, new ValleyAndRidge with seed 981, Phase2WithEconomy and whole FreshMoistMineral. Compare the union of ReadView area MoistureCells with ReadSiteMoisture().ZoneAreas(). Expected both to cover exactly 4,860 square metres. Actual 768 squares end at Z 80, leaving 60 square metres unrepresented, while ZoneAreas totals 4,860. Repeat at length 82 and the 792 squares reach 82.5. The centre test drops or overhangs partial cells. Clip the visible footprint and retain intersecting edge cells when supporting arbitrary rectangles. This is a Core reproduction. Demo 1 disallows non-neutral moisture, the custom builder uses its own grid and the planned 60 by 80 stand divides evenly.

## NOTE N2 — State the storm exception precisely

`Docs/Project/decision-log.md:96`, `specs/multi-2d-terrain-ecology-v1/spec.md:93`, `src/Core/NaturalProcesses/StormVulnerability.cs:38`, `src/Core/NaturalProcesses/StormAdapter.cs:109-113`.

Compare identical living trees at positive severity with site factors 1 and 1.35 and the terrain flag enabled. Then send factor 1 without the flag. Expected the specification to distinguish annual storm occurrence from conditional tree failure. Actual text says probabilities are unchanged and an undeclared request is refused. Conditional tree failure changes with the multiplier and the unflagged neutral request remains valid. Occurrence, severity sampling and draw order retain their rules.

The persisted terrain block v2 with ecologyModel 1 separates this calibration from legacy play and satisfies the requested terrain effect technically. D-050 explicitly requires separate approval for a persisted profile as an alternative to StormModel 2. Record that approval for this specific combination before calling it canonical. The owner requested exposure, and this review grants no decision-log waiver.

## NOTE N3 — Machine advice sounds categorical

`src/Core/MultiArea/WoodlandTerrainEcology.cs:134`. Evaluate RackAccess(30, 0, 80) on a 2.5 m grid with height 0.60 times Z. Expected a calibrated specialist-access warning without a prescription. Actual text rules out ordinary machines and says a cable, winch or similar system is needed despite the later ground-shape caveat. Prefer wording that specialist equipment may be needed. No price is charged. The new advice uses extraction rack terminology and I found no clearfelling offer or grading of cuts.

## Evidence and limits

- Verified HEAD, clean starting status, live coordination fetch, LF Core sources, allowed diff paths and git diff --check. P0 SHA-256 matched 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3. Used external git archives, .NET 8.0.134 on Windows, one process at a time, `dotnet build -c Release -m:1 -p:UseSharedCompilation=false` and direct DLL runs. Restored the temporary mutation. No product edits.
- Independent save probe used the N1 recipe at 60 by 80 with jays, nearby oak to the east and WindthrowV1 enabled, across flat and all four hill choices. Base wrote year-two saves. Both builds loaded and captured them immediately and after each of four advances. All five matched byte for byte over payload and all feature blocks including terrain, normalizing session IDs and excluding envelope header and checksum. Each build also matched its own uninterrupted session through year six. Verified year increments. Inspected the session-local surface cache keyed by the full terrain choice and fixed session outlines. No saved derived grid or extra random draws found.
- Direct DecodeChoice probes refused version 3, v2 missing model, v1 with model, model 4294967297 and null model. Inspected the canonical and version gates. No slot I/O, crash or recovery injection.
- Seed 543, 200 grids with 2 to 19 nodes per axis at offset (-23.75, 87.6), including level, opposite slopes, valleys and tied random heights up to plus or minus 20,000 m. Verified receiver termination, area conservation at outlets, repeated receiver and wetness equality, finite ratios, cell lookup, NaN refusal and south versus north light. Inspected pit filling, exposure signs, moisture shifts, annual growth and light wiring.
- Twelve 120 m offset two-polygon RollingHills surfaces, seeds 1 through 12, origin (-30.25, 11.125). All 49 by 49 nodes matched rounded engine samples in row order and each serialized block was under 24,000 bytes. Combined 158 ms and 12,302,496 calling-thread allocated bytes. TE-12 style 120 by 120 m L shape with four racks took 536 ms and 16,845,016 allocated bytes for setup including flat control and hilly view. Grid, class areas and map cells matched after a year and reload. Single observations, no peak-memory claim.
- At X 30 on N1's 60 by 80 variant, dry and stagnant bog both gave Slow, 72.5 m gathering, 14% advisory and net -191257 cents. Assessing and queuing preserved serialized terrain, moisture cells and areas. Did not execute a cut. The web rack route is Scenario 2 only, with sloping Scenario 2 deferred.
- Checked the [FAO article](https://www.fao.org/4/k1100E/k1100e02.htm) for the transferred 20 and 40 percent figures and the [wetness reference](https://en.wikipedia.org/wiki/Topographic_wetness_index) for slope, contributing area and flat-ground limits. The spec separates these from local gameplay calibration.
- Inspected both bridge paths through their common stand projection. No live HTTP, browser, Unity, Linux, long suite reruns, fresh frozen-anchor runs or independent complete random trace. The supplied Windows baseline comparison remains separate evidence. The blocking result is the reproduced false pass above.

INTEGRATION DECISION: NEEDS CHANGES
