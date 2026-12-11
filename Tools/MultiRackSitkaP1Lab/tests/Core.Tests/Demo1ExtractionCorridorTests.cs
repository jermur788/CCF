using System.Text;
using System.Text.Json;
using SitkaP1.Core.Corridors.Year0;
using SitkaP1.Core.Saves;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Demo 1 physical extraction racks (MULTI-2D-BUILDER-PHYSICAL-RACKS-AND-ENTRANCE-CORE-V1). A new Demo 1 rectangular recipe
/// carries the persisted ClearExtractionRackCorridors opt-in, so every shared rack boundary gets a 4.0 m Year-0 corridor
/// without stems (a gameplay and management representation of extraction racks, not an ecological claim). The corridors
/// appear in the engine read-out, the surround entrance opens onto one, and a Demo 1 recipe without the opt-in (a save made
/// before it existed) regenerates exactly its original stand.
/// </summary>
internal static class Demo1ExtractionCorridorTests
{
    private const long CorridorHalfWidthMm = 2_000;

    // Pinned on the clean base 0a051f7c (before this change) for the three Demo 1 builder starting woodlands, without the
    // opt-in. A Demo 1 recipe saved before the opt-in existed must keep these recipe bytes, hashes and stems exactly.
    private static readonly (int W, int L, int N, int Oak, int Beech, bool Edges, int Seed, int Stems, string RecipeHash, string ContentHash)[]
        BaseDemo1Pins =
    {
        (60, 80, 3, 20, 20, true, 418203, 1008, "c06781b9f9f53c794511be246872ea193f832817df0ddd703dbed6b9fc4817b6",
            "a2eaf0a0201adabcbc9619dc8e7113351f1aceda010d4eb16c06142557bb4f82"),
        (80, 80, 5, 0, 0, true, 520731, 1344, "6103054843c076a2a0182da737fc5532de61130c12d86cff8670d90572f220b0",
            "f0ce40e5172f3c33b5afbb35e8107c28d05be517561ebe7daefb3988dff3d76e"),
        (40, 40, 2, 0, 0, false, 204015, 336, "64165a6132e666c7ca007f0550f670c0c7d6964c0d54447d89d79e8896245d81",
            "f5eddc035b523c17e8eaed86f0a8b7a8731e862bcd11f6515743861be8512db8"),
    };

    private const string BaseDemo1PracticeWoodBytes =
        "{\"generatorId\":\"ccf-2d-forest-maker\",\"generatorVersion\":1,\"presetId\":null,\"widthM\":40,\"lengthM\":40,\"laneCount\":2," +
        "\"startAgeYears\":25,\"stemsPerHa\":2100,\"seed\":204015,\"speciesMix\":\"CustomSplit\",\"oakPercent\":0,\"beechPercent\":0," +
        "\"rectangularBoundaryCellOwnership\":true}";

    private static readonly JsonSerializerOptions CamelJson = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    private static ForestMakerRecipe Demo1(int w, int l, int n, bool edges = true, int seed = 20261210, int oak = 25, int beech = 15) =>
        Demo1RectangularWoodland.CreateRecipe(w, l, n, oak, beech, edges, seed);

    private static long[] OwnedBoundariesMm(int widthM, int laneCount) =>
        Enumerable.Range(1, laneCount - 1)
            .Select(i => ForestMakerGenerator.LaneBoundaryMm(widthM * 1_000L, laneCount, i, westernRackOwnsCentredCells: true))
            .ToArray();

    /// <summary>
    /// The narrowest width (30-120 m) a NEW Demo 1 woodland may have for this rack count: width / racks must be at least
    /// 14.0 m (owner decision, 11 December 2026), so 14 m per rack, never below the 30 m minimum side.
    /// </summary>
    private static int MinWidthFor(int laneCount) => Math.Max(ForestMakerBounds.MinSideM, 14 * laneCount);

    private static IEnumerable<MultiAreaTreeDefinition> AllTrees(ForestMakerResult result) =>
        result.Experiment.Areas.SelectMany(area => area.Trees);

    private static bool InAnyCorridor(long xMm, long[] centresMm) => centresMm.Any(c => Math.Abs(xMm - c) <= CorridorHalfWidthMm);

    private static (long X, long Y, int Age, long Dbh, long Height, string Species)[] StemTuples(ForestMakerResult result) =>
        AllTrees(result)
            .Select(t => (t.XMm, t.YMm, t.AgeYears, t.DbhMm, t.HeightMm,
                result.Options.GenesisSpecies.TryGetValue(t.TreeId, out string? species) ? species : "sitka"))
            .OrderBy(s => s.YMm).ThenBy(s => s.XMm)
            .ToArray();

    /// <summary>
    /// Independent restatement of the entrance rule: the central corridor when there is an odd number of corridors (even rack
    /// count), otherwise the western of the two inner corridors (odd rack count), i.e. corridors[(count - 1) / 2].
    /// </summary>
    private static int ExpectedEntranceCorridor(long[] centresMm) =>
        centresMm.Length % 2 == 1 ? centresMm.Length / 2 : centresMm.Length / 2 - 1;

    private static MultiAreaUiReadout ReadoutOf(MultiAreaContinuation session) => session.ReadUiSnapshot().Readout;

    private static (SaveV3Decoded Decoded, MultiAreaContinuation Restored, string? Refusal) SaveAndRestore(MultiAreaContinuation session)
    {
        var view = session.ReadView();
        var (_, bytes) = session.CaptureSaveBytes(new MultiAreaFence(view.SessionId, view.Source, view.PlanStateRevision),
            "Demo 1 extraction corridors", 1);
        var decoded = SaveV3Codec.Decode(bytes);
        var (restored, _, load) = MultiAreaContinuation.RestoreFromV3(decoded);
        return (decoded, restored, load.RefusalCode);
    }

    internal static void Register()
    {
        T.Add("DXC-01 corridors: every rack count 2-8 leaves zero living stems in N-1 corridors of 3.5-4.0 m on the rack boundaries", () =>
        {
            int checkedStands = 0;
            for (int n = ForestMakerBounds.MinLanes; n <= ForestMakerBounds.MaxLanes; n++)
            foreach (int w in new[] { MinWidthFor(n), 77, 120 }.Where(w => w >= MinWidthFor(n)).Distinct())
            foreach (int l in new[] { 30, 64, 119 })
            foreach (bool edges in new[] { false, true })
            foreach (int seed in new[] { 20261210, 7 })
            {
                string where = $"{w} x {l} m, {n} racks, edges {edges}, seed {seed}";
                var recipe = Demo1(w, l, n, edges, seed);
                T.True(recipe.ClearExtractionRackCorridors, where + ": a new Demo 1 recipe carries the opt-in");
                var layout = Year0RackClearance.LayoutFor(recipe)!;
                long[] boundaries = OwnedBoundariesMm(w, n);

                T.Eq(n - 1, layout.Records.Count, where + ": corridor count is racks - 1");
                for (int i = 0; i < layout.Records.Count; i++)
                {
                    var geometry = layout.Records[i].Geometry;
                    T.True(geometry.WidthM >= 3.5 && geometry.WidthM <= 4.0, where + ": corridor width in [3.5, 4.0] m");
                    T.Eq(boundaries[i] / 1_000.0, geometry.Centreline[0].X, where + $": corridor {i} centre is rack boundary {i + 1}");
                    T.Eq(boundaries[i] / 1_000.0, geometry.Centreline[1].X, where + $": corridor {i} runs north-south");
                    T.Eq(0.0, geometry.Centreline[0].Z, where + ": corridor starts on the south edge");
                    T.Eq((double)l, geometry.Centreline[1].Z, where + ": corridor ends on the north edge");
                }

                var generated = ForestMakerGenerator.Generate(recipe);
                T.Eq(0, AllTrees(generated).Count(t => InAnyCorridor(t.XMm, boundaries)), where + ": no living stem in any corridor");
                T.True(generated.Experiment.Areas.All(area => area.Trees.Count > 0), where + ": every rack keeps trees");
                T.Eq(generated.TotalStems, AllTrees(generated).Count(), where + ": total is the living count");
                T.Eq(edges ? 8 : 0, AllTrees(generated).Count(t => t.AgeYears == ForestMakerBounds.EdgeBroadleafAgeYears),
                    where + ": mature edge broadleaves stand outside the corridors and are all kept");

                // Clearing only drops stems: the rest are exactly the stems of the same recipe without the opt-in.
                var control = ForestMakerGenerator.Generate(recipe with { ClearExtractionRackCorridors = false });
                var expected = StemTuples(control).Where(s => !InAnyCorridor(s.X, boundaries)).ToArray();
                var actual = StemTuples(generated);
                T.True(StemTuples(control).Length > actual.Length, where + ": the control has stems in the corridors");
                T.True(expected.SequenceEqual(actual), where + ": kept stems are unmoved, unresized and not re-selected");
                checkedStands++;
            }
            T.True(checkedStands > 150, "the sweep covered every rack count");
        });

        T.Add("DXC-02 corridors: Demo 1 recipes under 14.0 m per rack are refused, new or saved (with or without corridors)", () =>
        {
            static ForestMakerRecipe Persisted(int width, int n, bool corridors) =>
                new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
                    width, 40, n, Demo1RectangularWoodland.StartAgeYears, Demo1RectangularWoodland.StemsPerHa, 3,
                    ForestMakerSpeciesMix.CustomSplit, 25, 15)
                { RectangularBoundaryCellOwnership = true, ClearExtractionRackCorridors = corridors };

            for (int n = 3; n <= ForestMakerBounds.MaxLanes; n++)
            {
                int min = MinWidthFor(n);
                T.True(min > ForestMakerBounds.MinSideM, n + " racks: some widths are too narrow");
                T.Refuses("ForestMakerRackCorridorsTooNarrow", () => Demo1(min - 1, 40, n));
                T.Eq(n - 1, Year0RackClearance.MaxValidRacks(min - 1), (min - 1) + " m: the rack cap is one fewer");
                T.Eq(n, Year0RackClearance.MaxValidRacks(min), min + " m: the rack cap is " + n);
                foreach (bool corridors in new[] { true, false })
                {
                    // A save made under the earlier 7.0 m floor (corridors) or before the corridor opt-in (no corridors) is
                    // refused by the validator and by the canonical decoder the Save v3 genesis block uses.
                    var narrow = Persisted(min - 1, n, corridors);
                    T.Refuses("ForestMakerRackCorridorsTooNarrow", () => narrow.RequireValid());
                    T.Refuses("ForestMakerRackCorridorsTooNarrow", () => ForestMakerRecipe.Decode(narrow.CanonicalBytes()));
                    T.Refuses("ForestMakerRackCorridorsTooNarrow", () => ForestMakerGenerator.Generate(narrow));
                    // At exactly 14.0 m per rack the persisted recipe validates and round trips.
                    var atLimit = Persisted(min, n, corridors).RequireValid();
                    T.Eq(atLimit, ForestMakerRecipe.Decode(atLimit.CanonicalBytes()), n + " racks at " + min + " m: round trip");
                    if (corridors)
                        T.Eq(n - 1, Year0RackClearance.LayoutFor(atLimit)!.Records.Count, n + " racks: N - 1 corridors");
                }
                Demo1(min, 40, n);
            }
            // The rule is Demo 1 only: a rectangular CustomSplit recipe without the Demo 1 marker keeps its old behaviour, even
            // with 5.0 m racks (40 m / 8, on the legacy grid).
            var nonDemo1 = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
                40, 40, 8, Demo1RectangularWoodland.StartAgeYears, Demo1RectangularWoodland.StemsPerHa, 3,
                ForestMakerSpeciesMix.CustomSplit, 25, 15).RequireValid();
            T.Eq(nonDemo1.TotalStems(), ForestMakerGenerator.Generate(nonDemo1).TotalStems, "non-Demo 1 40 m / 8 still generates");
            T.Eq(ForestMakerBounds.MinSideM, MinWidthFor(2), "2 racks: every width is wide enough");
        });

        T.Add("DXC-03 corridors: one rack has no corridor, and a Demo 1 rack count of 1 is still refused", () =>
        {
            T.Eq(0, Year0RackClearance.Demo1CorridorCentresMm(40_000, 1).Length, "no interior boundary");
            T.Eq(0, Year0RackClearance.BuildDemo1Layout(40, 40, 1).Records.Count, "single-rack layout has no corridor");
            T.Refuses("ForestMakerLaneCountOutOfRange", () => Demo1(40, 40, 1));
            T.True(Year0RackClearance.LayoutFor(Demo1(40, 40, 2) with { ClearExtractionRackCorridors = false }) is null,
                "no layout without the opt-in");
            T.True(ExtractionCorridorReadouts.For(null) is null, "no recipe, no corridors");
        });

        T.Add("DXC-04 entrance: the gateway centre is the chosen corridor's centre line for odd, even and tie corridor counts", () =>
        {
            // (width, racks, expected corridor): 2 racks = 1 corridor; 4 and 8 racks = 3 and 7 corridors (the central one);
            // 3, 5 and 7 racks = 2, 4 and 6 corridors: corridors[(count - 1) / 2], the western inner corridor, also where
            // millimetre flooring leaves the eastern one 1 mm nearer the centre line (61 m / 3, 99 m / 7). Index only, no rounding.
            foreach (var (w, n, expectedIndex) in new[] { (40, 2, 0), (90, 4, 1), (60, 3, 0), (61, 3, 0), (80, 5, 1), (120, 8, 3), (99, 7, 2) })
            {
                long[] centres = OwnedBoundariesMm(w, n);
                T.Eq(expectedIndex, ExpectedEntranceCorridor(centres), $"{w} m / {n}: restated rule");
                T.Eq(expectedIndex, RectangularSurroundAnchors.EntranceCorridorIndex(centres), $"{w} m / {n}: engine rule");
            }
            T.True(RectangularSurroundAnchors.EntranceCorridorIndex(Array.Empty<long>()) is null, "no corridors, no corridor entrance");

            for (int n = ForestMakerBounds.MinLanes; n <= ForestMakerBounds.MaxLanes; n++)
            foreach (int w in new[] { MinWidthFor(n), 61, 80, 120 }.Where(w => w >= MinWidthFor(n)).Distinct())
            {
                string where = $"{w} m / {n} racks";
                var recipe = Demo1(w, 64, n);
                var anchors = RectangularSurroundAnchors.CreateForRecipe(recipe);
                var layout = Year0RackClearance.LayoutFor(recipe)!;
                long[] centres = OwnedBoundariesMm(w, n);
                int corridor = ExpectedEntranceCorridor(centres);
                var gate = anchors.MainEntrance;

                T.True(anchors.EntranceOnExtractionCorridor, where + ": the entrance opens onto a corridor");
                T.Eq((int?)corridor, gate.CorridorIndex, where + ": entrance corridor");
                T.Eq(corridor, gate.RackIndex, where + ": rack index is the corridor's western rack");
                T.Eq(layout.Records[corridor].Geometry.Centreline[0].X, gate.Centre.X, where + ": gateway centre X is the corridor centre line");
                T.Eq(0.0, gate.Centre.Y, where + ": gateway on the south edge");
                T.Eq(RectangularSurroundAnchors.DefaultGatewayWidthMetres, gate.WidthMetres, where + ": default gateway width");
                T.True(gate.WidthMetres <= layout.Records[corridor].Geometry.WidthM, where + ": gateway fits within the corridor");

                // The incoming track runs north along the corridor inside the gateway span and meets no standing tree.
                var generated = ForestMakerGenerator.Generate(recipe);
                double west = gate.Centre.X - gate.WidthMetres / 2, east = gate.Centre.X + gate.WidthMetres / 2;
                T.Eq(0, AllTrees(generated).Count(t => t.XMm / 1_000.0 >= west && t.XMm / 1_000.0 <= east),
                    where + ": no stem inside the gateway span along the corridor");

                // Rack ends, outlines and setback are the same as the original surround; only the entrance moved.
                var original = RectangularSurroundAnchors.Create(w, 64, n);
                T.True(original.RackEndAlignmentPoints.SequenceEqual(anchors.RackEndAlignmentPoints), where + ": rack ends unchanged");
                T.True(original.HedgerowSetbackOutline.SequenceEqual(anchors.HedgerowSetbackOutline), where + ": hedge outline unchanged");
                T.True(!original.Equals(anchors), where + ": a corridor entrance is a different surround");
            }
        });

        T.Add("DXC-05 entrance: refusal codes and gateway limits are kept; recipes without the opt-in keep the rack-centre entrance", () =>
        {
            var recipe = Demo1(60, 80, 3);
            T.Refuses("RectangularSurroundGatewayWidthOutOfRange", () => RectangularSurroundAnchors.CreateForRecipe(recipe, gatewayWidthMetres: 4.001));
            T.Refuses("RectangularSurroundGatewayWidthOutOfRange", () => RectangularSurroundAnchors.CreateForRecipe(recipe, gatewayWidthMetres: 0));
            T.Refuses("RectangularSurroundGatewayWidthOutOfRange", () => RectangularSurroundAnchors.CreateForRecipe(recipe, gatewayWidthMetres: double.NaN));
            T.Refuses("RectangularSurroundSetbackOutOfRange", () => RectangularSurroundAnchors.CreateForRecipe(recipe, setbackMetres: 0));
            T.Refuses("RectangularSurroundSetbackOutOfRange", () => RectangularSurroundAnchors.CreateForRecipe(recipe, setbackMetres: 30.01));
            var narrowGate = RectangularSurroundAnchors.CreateForRecipe(recipe, setbackMetres: 3.5, gatewayWidthMetres: 3.5);
            T.Eq(3.5, narrowGate.MainEntrance.WidthMetres, "a narrower gateway is accepted");
            T.Eq(3.5, narrowGate.SetbackMetres, "custom setback");

            var legacy = recipe with { ClearExtractionRackCorridors = false };
            var legacyAnchors = RectangularSurroundAnchors.CreateForRecipe(legacy);
            var original = RectangularSurroundAnchors.Create(60, 80, 3);
            T.Eq(original, legacyAnchors, "no opt-in: the same surround as the original factory");
            T.Eq(original.MainEntrance, legacyAnchors.MainEntrance, "no opt-in: the same rack-centre entrance");
            T.True(legacyAnchors.MainEntrance.CorridorIndex is null && !legacyAnchors.EntranceOnExtractionCorridor, "no corridor entrance");
            T.Eq(original.RackEndAlignmentPoints[original.MainEntrance.RackIndex].South, original.MainEntrance.Centre,
                "the original factory still centres the entrance on a rack");
        });

        T.Add("DXC-06 readout: the snapshot carries the corridors exactly as the engine geometry, in camelCase stand metres", () =>
        {
            var (generated, session) = Demo1RectangularWoodland.CreateSession(60, 80, 3, 20, 20, true, 418203);
            var layout = Year0RackClearance.LayoutFor(generated.Recipe)!;
            var corridors = ReadoutOf(session).ExtractionCorridors;
            T.True(corridors is not null, "the read-out has corridors");
            T.Eq(2, corridors!.Count, "two corridors for three racks");
            for (int i = 0; i < corridors.Count; i++)
            {
                var geometry = layout.Records[i].Geometry;
                var c = corridors[i];
                T.Eq(i, c.CorridorIndex, "index");
                T.Eq(layout.Records[i].Id, c.CorridorId, "corridor id");
                T.Eq("MA-" + (char)('A' + i), c.WestAreaId, "western rack");
                T.Eq("MA-" + (char)('A' + i + 1), c.EastAreaId, "eastern rack");
                T.Eq(geometry.Centreline[0].X, c.CentreXM, "centre X");
                T.Eq(geometry.Centreline[0].X - geometry.HalfWidthM, c.WestXM, "west edge");
                T.Eq(geometry.Centreline[0].X + geometry.HalfWidthM, c.EastXM, "east edge");
                T.Eq(0.0, c.SouthZM, "south end");
                T.Eq(80.0, c.NorthZM, "north end");
                T.Eq(4.0, c.WidthM, "width");
            }
            T.Eq(20.0, corridors[0].CentreXM, "corridor 0 on the 20 m boundary");
            T.Eq(40.0, corridors[1].CentreXM, "corridor 1 on the 40 m boundary");

            string json = JsonSerializer.Serialize(ReadoutOf(session), CamelJson);
            T.True(json.Contains("\"extractionCorridors\":[{\"corridorIndex\":0,\"corridorId\":\"" + layout.Records[0].Id +
                "\",\"westAreaId\":\"MA-A\",\"eastAreaId\":\"MA-B\",\"centreXM\":20,\"westXM\":18,\"eastXM\":22,\"southZM\":0,\"northZM\":80,\"widthM\":4}",
                StringComparison.Ordinal), "camelCase payload field: " + json[Math.Max(0, json.IndexOf("extractionCorridors", StringComparison.Ordinal) - 2)..][..Math.Min(260, json.Length - Math.Max(0, json.IndexOf("extractionCorridors", StringComparison.Ordinal) - 2))]);

            var composite = session.ReadCompositeUiSnapshot().Readout.ExtractionCorridors;
            T.True(composite is not null && composite.SequenceEqual(corridors), "the composite snapshot carries the same corridors");
            var view = session.ReadView();
            var paired = session.ReadUiReadout(view.Source, view.PlanStateRevision)!.ExtractionCorridors;
            T.True(paired is not null && paired.SequenceEqual(corridors), "the paired read-out carries the same corridors");
        });

        T.Add("DXC-07 readout: the field is absent for stands without Demo 1 corridors", () =>
        {
            var legacyRecipe = Demo1(60, 80, 3) with { ClearExtractionRackCorridors = false };
            var (_, legacy) = ForestMakerGenerator.CreateSession(legacyRecipe, models: MultiAreaModelSelection.Phase2);
            var (_, starter) = ForestMakerGenerator.CreateSession(new ForestMakerRecipe(ForestMakerBounds.GeneratorId,
                ForestMakerBounds.GeneratorVersion, null, 40, 40, 2, 25, 1_800, Year0RackClearance.StarterSeed,
                ForestMakerSpeciesMix.PureSitka, 0, 0));
            var (_, preset) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064);
            foreach (var (name, session) in new[] { ("legacy Demo 1", legacy), ("Scenario 1 starter", starter), ("preset", preset) })
            {
                var readout = ReadoutOf(session);
                T.True(readout.ExtractionCorridors is null, name + ": no corridors in the read-out");
                T.True(!JsonSerializer.Serialize(readout, CamelJson).Contains("extractionCorridors", StringComparison.Ordinal),
                    name + ": the field is omitted from the payload");
                T.True(session.ReadCompositeUiSnapshot().Readout.ExtractionCorridors is null, name + ": composite has none");
            }
        });

        T.Add("DXC-08 compatibility: Demo 1 recipes without the opt-in keep their pre-change bytes, hashes and stems", () =>
        {
            T.Eq(BaseDemo1PracticeWoodBytes, Encoding.UTF8.GetString((Demo1RectangularWoodland.CreateRecipe(40, 40, 2, 0, 0, false, 204015)
                with { ClearExtractionRackCorridors = false }).CanonicalBytes()), "legacy canonical bytes are the base bytes");
            foreach (var pin in BaseDemo1Pins)
            {
                string where = $"{pin.W} x {pin.L} m / {pin.N}";
                var current = Demo1RectangularWoodland.CreateRecipe(pin.W, pin.L, pin.N, pin.Oak, pin.Beech, pin.Edges, pin.Seed);
                var legacy = current with { ClearExtractionRackCorridors = false };
                T.True(!Encoding.UTF8.GetString(legacy.CanonicalBytes()).Contains("clearExtractionRackCorridors", StringComparison.Ordinal),
                    where + ": legacy bytes have no corridor key");
                T.Eq(pin.RecipeHash, legacy.RecipeHash(), where + ": legacy recipe hash");
                var generated = ForestMakerGenerator.Generate(legacy);
                T.Eq(pin.ContentHash, generated.ContentHash, where + ": legacy content hash");
                T.Eq(pin.Stems, generated.TotalStems, where + ": legacy nominal stem count");
                T.Eq(legacy, ForestMakerRecipe.Decode(legacy.CanonicalBytes()), where + ": legacy bytes still decode without the opt-in");

                var cleared = ForestMakerGenerator.Generate(current);
                T.True(cleared.TotalStems < pin.Stems, where + ": the opted-in stand has fewer stems");
                T.True(current.RecipeHash() != pin.RecipeHash, where + ": the opted-in recipe has its own hash");
            }
        });

        T.Add("DXC-09 compatibility: the opt-in is append-only, canonical, and only valid on a Demo 1 rectangular recipe", () =>
        {
            var recipe = Demo1(60, 80, 3);
            string text = Encoding.UTF8.GetString(recipe.CanonicalBytes());
            T.True(text.EndsWith(",\"rectangularBoundaryCellOwnership\":true,\"clearExtractionRackCorridors\":true}", StringComparison.Ordinal),
                "the key is appended last: " + text);
            T.Eq(recipe, ForestMakerRecipe.Decode(recipe.CanonicalBytes()), "round trip");
            T.True(ForestMakerRecipe.Decode(recipe.CanonicalBytes()).ClearExtractionRackCorridors, "decoded flag is true");
            string falseText = text.Replace("\"clearExtractionRackCorridors\":true", "\"clearExtractionRackCorridors\":false", StringComparison.Ordinal);
            T.Refuses("ForestMakerRecipeNotCanonical", () => ForestMakerRecipe.Decode(Encoding.UTF8.GetBytes(falseText)));
            string stringText = text.Replace("\"clearExtractionRackCorridors\":true", "\"clearExtractionRackCorridors\":\"true\"", StringComparison.Ordinal);
            T.Refuses("SchemaInvalid", () => ForestMakerRecipe.Decode(StrictJson.Parse(Encoding.UTF8.GetBytes(stringText))));

            T.Refuses("ForestMakerRackClearanceInvalid", () => (recipe with { RectangularBoundaryCellOwnership = false }).RequireValid());
            T.Refuses("ForestMakerRackClearanceInvalid", () => (ForestMakerPresets.PureSitka064 with { ClearExtractionRackCorridors = true }).RequireValid());
            var starter = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null, 40, 40, 2, 25,
                1_800, Year0RackClearance.StarterSeed, ForestMakerSpeciesMix.PureSitka, 0, 0);
            T.Refuses("ForestMakerRackClearanceInvalid", () => (starter with { ClearExtractionRackCorridors = true }).RequireValid());
            string withoutOwnership = text.Replace(",\"rectangularBoundaryCellOwnership\":true", "", StringComparison.Ordinal);
            T.Refuses("ForestMakerRackClearanceInvalid", () => ForestMakerRecipe.Decode(Encoding.UTF8.GetBytes(withoutOwnership)));
        });

        T.Add("DXC-10 compatibility: the Scenario 1 starter still has 252 living trees and its frozen hashes", () =>
        {
            var starter = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null, 40, 40, 2, 25,
                1_800, Year0RackClearance.StarterSeed, ForestMakerSpeciesMix.PureSitka, 0, 0);
            var (generated, _) = ForestMakerGenerator.CreateSession(starter);
            T.Eq(252, generated.TotalStems, "starter living count");
            T.True(!generated.Recipe.ClearExtractionRackCorridors, "the starter does not use the Demo 1 opt-in");
            T.Eq("a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2", generated.ContentHash, "flagged starter content hash");
            T.Eq(288, ForestMakerGenerator.Generate(starter).TotalStems, "legacy 288-tree starter genesis");
        });

        T.Add("DXC-11 saves: a corridor stand round-trips with its opt-in; a pre-opt-in Demo 1 save restores its original stand", () =>
        {
            var (generated, session) = Demo1RectangularWoodland.CreateSession(80, 80, 5, 0, 0, true, 520731);
            var (decoded, restored, refusal) = SaveAndRestore(session);
            T.True(refusal is null, "corridor save restores, got " + refusal);
            T.True(decoded.GenesisRecipe!.Recipe.ClearExtractionRackCorridors, "the saved recipe carries the opt-in");
            T.Eq(generated.TotalStems, restored.ReadView().Areas.Sum(a => a.Trees.Count), "restored living count");
            T.True(ReadoutOf(restored).ExtractionCorridors!.SequenceEqual(ReadoutOf(session).ExtractionCorridors!), "restored corridors");
            T.Eq(RectangularSurroundAnchors.CreateForRecipe(generated.Recipe).MainEntrance,
                RectangularSurroundAnchors.CreateForRecipe(decoded.GenesisRecipe.Recipe).MainEntrance, "restored entrance");

            // A Demo 1 save made before the opt-in existed: its recipe has no key, so it regenerates the full stand.
            var legacyRecipe = Demo1(80, 80, 5, edges: true, seed: 520731, oak: 0, beech: 0) with { ClearExtractionRackCorridors = false };
            var (legacyGenerated, legacySession) = ForestMakerGenerator.CreateSession(legacyRecipe, models: MultiAreaModelSelection.Phase2);
            T.Eq(1_344, legacyGenerated.TotalStems, "pre-opt-in stand keeps its nominal 1344 stems");
            var (legacyDecoded, legacyRestored, legacyRefusal) = SaveAndRestore(legacySession);
            T.True(legacyRefusal is null, "pre-opt-in save restores, got " + legacyRefusal);
            T.True(!legacyDecoded.GenesisRecipe!.Recipe.ClearExtractionRackCorridors, "no corridors gained on load");
            T.Eq(1_344, legacyRestored.ReadView().Areas.Sum(a => a.Trees.Count), "restored pre-opt-in living count");
            T.True(ReadoutOf(legacyRestored).ExtractionCorridors is null, "restored pre-opt-in read-out has no corridors");
        });

        T.Add("DXC-12 geometry owner: explicit centreline offsets are validated and the regular placement is unchanged", () =>
        {
            var boundary = SitkaP1.Core.Corridors.CorridorBoundaryPolygon.TryCreate(new[]
            {
                new SitkaP1.Core.Corridors.CorridorPoint2D(0, 0), new SitkaP1.Core.Corridors.CorridorPoint2D(40, 0),
                new SitkaP1.Core.Corridors.CorridorPoint2D(40, 40), new SitkaP1.Core.Corridors.CorridorPoint2D(0, 40),
            }).Boundary;
            var regular = new Year0RackLayoutRequest { Boundary = boundary, WidthM = 4.0, SpacingM = 20.0, EdgeOffsetM = 20.0 };
            var explicitOne = regular with { CentrelineOffsetsM = new[] { 20.0 } };
            var a = Year0RackLayoutGenerator.Generate(regular);
            var b = Year0RackLayoutGenerator.Generate(explicitOne);
            T.Eq(1, b.Records.Count, "one explicit rack");
            T.Eq(a.Records[0].Geometry.Centreline[0], b.Records[0].Geometry.Centreline[0], "same south end as the regular rack");
            T.Eq(a.Records[0].Geometry.Centreline[1], b.Records[0].Geometry.Centreline[1], "same north end as the regular rack");
            T.Eq(a.ExcludedGroundM2, b.ExcludedGroundM2, "same excluded ground");
            T.Eq(Year0LayoutError.CentrelineOffsetsInvalid,
                Year0RackLayoutGenerator.Generate(regular with { CentrelineOffsetsM = new[] { double.NaN } }).Error, "NaN offset");
            T.Eq(Year0LayoutError.CentrelineOffsetsInvalid,
                Year0RackLayoutGenerator.Generate(regular with { CentrelineOffsetsM = new[] { -1.0 } }).Error, "negative offset");
            T.Eq(Year0LayoutError.SpacingBelowWidth,
                Year0RackLayoutGenerator.Generate(regular with { CentrelineOffsetsM = new[] { 10.0, 13.9 } }).Error, "overlapping racks");
            T.Eq(Year0LayoutError.SpacingBelowWidth,
                Year0RackLayoutGenerator.Generate(regular with { CentrelineOffsetsM = new[] { 13.0, 10.0 } }).Error, "descending racks");
            T.Eq(3, Year0RackLayoutGenerator.Generate(regular with { CentrelineOffsetsM = new[] { 10.0, 14.0, 30.0, 45.0 } }).Records.Count,
                "offsets beyond the boundary give no rack");
        });

        T.Add("DXC-13 extrapolation: a Demo 1 corridor session feeds the extrapolation input without refusal", () =>
        {
            var (_, session) = Demo1RectangularWoodland.CreateSession(60, 80, 3, 20, 20, true, 418203);
            var input = SitkaP1.Core.Extrapolation.ExtrapolationSessionAdapter.FromSession(session, "MA-A", new[] { "MA-B", "MA-C" });
            T.True(input is not null, "input built");
        });
    }
}
