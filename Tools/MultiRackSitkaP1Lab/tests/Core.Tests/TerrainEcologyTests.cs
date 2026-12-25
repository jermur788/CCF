using System.Reflection;
using System.Text;
using System.Text.Json;
using SitkaP1.Core;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2;
using SitkaP1.Core.SpeciesWave2.ScotsPine;
using SitkaP1.Core.Terrain;
using Cwb = SitkaP1.Core.CustomWoodlandBuilder.CustomWoodlandBuilder;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Terrain ecology V1 (specs/multi-2d-terrain-ecology-v1): the ground shape shifts soil moisture, wind exposure, ground light
/// and rack access in a hilly woodland started with it, and nothing at all on flat or display-only ground.
/// </summary>
internal static class TerrainEcologyTests
{
    private static MultiAreaFence Fence(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        return new(v.SessionId, v.Source, v.PlanStateRevision);
    }

    // 60 x 80 m, three racks, storms on: small enough to run many years.
    private static readonly ForestMakerRecipe Base = ForestMakerPresets.SitkaEdgeBroadleaves064 with
    {
        PresetId = null, WidthM = 60, LengthM = 80, LaneCount = 3, StartAgeYears = 30, StemsPerHa = 700, Seed = 20261,
        JayWindstorms = new JayWindstormsOptions(true, true, OuterEdge.East, StormModelVersion.WindthrowV1),
    };

    private static ForestMakerRecipe OnGround(TerrainPreset preset, TerrainEcologyVersion ecology = TerrainEcologyVersion.V1) =>
        Base with { Terrain = new WoodlandTerrainChoice(preset, Base.Seed, ecology) };

    private static MultiAreaContinuation Session(ForestMakerRecipe recipe, SiteMoistureSetting? moisture = null, bool economy = false) =>
        ForestMakerGenerator.CreateSession(recipe, economy ? MultiAreaModelSelection.Phase2WithEconomy : null, siteMoisture: moisture).Session;

    private static readonly SiteMoistureSetting Fresh = SiteMoistureSetting.Whole(SiteMoistureClass.FreshMoistMineral);

    // The whole saved simulation state: the payload and every block except terrain, without the per-session ID.
    private static string StateOf(MultiAreaContinuation c)
    {
        string json = Encoding.UTF8.GetString(c.CaptureSaveBytes(Fence(c), "state", 1).Bytes);
        json = json[json.IndexOf(",\"payload\":", StringComparison.Ordinal)..json.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal)];
        int start = json.IndexOf(",\"terrain\":{", StringComparison.Ordinal);
        if (start >= 0) json = json[..start] + json[(json.IndexOf("}}", start, StringComparison.Ordinal) + 2)..];
        return json.Replace(c.ReadView().SessionId, "session", StringComparison.Ordinal);
    }

    // Two states are the same text; the first difference is named, because the whole text is far too long to print.
    private static void SameState(string expected, string actual, string what)
    {
        if (string.Equals(expected, actual, StringComparison.Ordinal)) return;
        int at = expected.Zip(actual).TakeWhile(p => p.First == p.Second).Count();
        string Near(string s) => s[Math.Max(0, at - 120)..Math.Min(s.Length, at + 60)];
        throw new Exception(what + ": first difference at " + at + ": expected ..." + Near(expected) + "... got ..." + Near(actual));
    }

    // Real years, one at a time, and proof that they happened.
    private static void Years(MultiAreaContinuation c, int count)
    {
        int target = c.ReadView().Source.EcologicalYear + count;
        for (int i = 0; i < count; i++) c.Advance(Fence(c), true);
        T.Eq(target, c.ReadView().Source.EcologicalYear, "years really passed");
    }

    private static T Private<T>(MultiAreaContinuation c, string field) =>
        (T)typeof(MultiAreaContinuation).GetField(field, BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(c)!;

    private static WoodlandTerrainEcology Ground(int cols, int rows, Func<double, double, double> height)
    {
        var h = new double[cols * rows];
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) h[r * cols + c] = height(c * 2.5, r * 2.5);
        return new WoodlandTerrainEcology(TerrainElevationGrid.Create(0, 0, 2.5, cols, rows, h));
    }

    // The header a client reads before any height. The expected values are written out here, not taken from the producer.
    private static void HeaderIs(bool flat, JsonElement grid, string what)
    {
        T.Eq("ccf-elevation-grid", grid.GetProperty("contract").GetString()!, what + ": contract");
        T.Eq(1, grid.GetProperty("version").GetInt32(), what + ": version");
        T.Eq(flat, grid.GetProperty("isFlat").GetBoolean(), what + ": isFlat");
    }

    // A client written from spec section 7 alone: refuse an unknown contract or version, obey the flat shortcut, otherwise
    // interpolate between nodes and use the nearest edge outside the grid.
    private static double ClientHeight(JsonElement grid, double x, double z)
    {
        if (grid.GetProperty("contract").GetString() != "ccf-elevation-grid" || grid.GetProperty("version").GetInt32() != 1)
            throw new Exception("a client refuses this block");
        if (grid.GetProperty("isFlat").GetBoolean()) return 0.0;
        int cols = grid.GetProperty("cols").GetInt32(), rows = grid.GetProperty("rows").GetInt32();
        double size = grid.GetProperty("cellSizeM").GetDouble();
        double u = Math.Clamp((x - grid.GetProperty("originXM").GetDouble()) / size, 0, cols - 1);
        double v = Math.Clamp((z - grid.GetProperty("originZM").GetDouble()) / size, 0, rows - 1);
        int c = Math.Min((int)u, cols - 2), r = Math.Min((int)v, rows - 2);
        double fu = u - c, fv = v - r;
        var heights = grid.GetProperty("heightsM");
        double Node(int col, int row) => heights[row * cols + col].GetDouble();
        return (Node(c, r) * (1 - fu) + Node(c + 1, r) * fu) * (1 - fv) + (Node(c, r + 1) * (1 - fu) + Node(c + 1, r + 1) * fu) * fv;
    }

    internal static void Register()
    {
        T.Add("terrain TE-01: a display-only woodland simulates exactly as flat ground for ten stormy years", () =>
        {
            foreach (var preset in new[] { TerrainPreset.RollingHills, TerrainPreset.ValleyAndRidge })
            {
                var flat = Session(Base, Fresh, economy: true);
                var hilly = Session(OnGround(preset, TerrainEcologyVersion.DisplayOnly), Fresh, economy: true);
                T.True(hilly.ReadView().Terrain is { Ecology: null }, "no terrain ecology " + preset);
                T.True(hilly.ReadView().Areas.All(a => a.MoistureCells is null), "no moisture cells " + preset);
                T.True(!hilly.ReadSiteMoisture().IsShapedByTerrain, "moisture not shaped " + preset);
                T.True(hilly.AssessExtractionRack(Fence(hilly), 30).Access is null, "no rack access advice " + preset);
                Years(flat, 10);
                Years(hilly, 10);
                SameState(StateOf(flat), StateOf(hilly), "saved state after ten years " + preset);
            }
        });

        T.Add("terrain TE-02: level ground through the terrain-ecology path gives the identical year, draw for draw", () =>
        {
            var session = Session(Base, Fresh);
            var level = new WoodlandTerrainEcology(TerrainElevationGrid.CreateFlat(60, 80));
            for (int year = 0; year < 5; year++)
            {
                var (without, drawsWithout) = OneYear(session, null);
                var (with, drawsWith) = OneYear(session, level);
                T.True(without.Length > 10_000, "a real year was described");
                SameState(without, with, "year " + year);
                T.True(drawsWithout.Count > 0, "natural draws were made");
                T.Eq(string.Join("|", drawsWithout), string.Join("|", drawsWith), "draw order " + year);
                session.Advance(Fence(session), true);
            }
            foreach (float light in new[] { 0f, 0.137f, 0.5f, 1f })
                T.Eq(BitConverter.SingleToInt32Bits(light), BitConverter.SingleToInt32Bits(level.GroundLightAt(light, 12, 34)), "light bits");
            T.Eq(1f, level.StormSiteHazardAt(12, 34), "storm factor");
            T.Eq(1f, level.GrowthFactorAt(12, 34), "growth factor");
        });

        T.Add("terrain TE-03: the ground moves moisture by at most one step and never makes, drains or colours in what it cannot know", () =>
        {
            var scale = new[] { SiteMoistureClass.DryFreeDraining, SiteMoistureClass.FreshMoistMineral, SiteMoistureClass.SeasonallyWetAerated, SiteMoistureClass.WetMovingAlluvial };
            foreach (var water in Enum.GetValues<TerrainWaterPosition>())
            {
                T.Eq(SiteMoistureClass.NeutralLegacy, WoodlandTerrainEcology.Shift(SiteMoistureClass.NeutralLegacy, water), "neutral stays neutral");
                T.Eq(SiteMoistureClass.StagnantPoorBog, WoodlandTerrainEcology.Shift(SiteMoistureClass.StagnantPoorBog, water), "bog stays bog");
                for (int i = 0; i < scale.Length; i++)
                {
                    int moved = Array.IndexOf(scale, WoodlandTerrainEcology.Shift(scale[i], water)) - i;
                    T.True(water switch
                    {
                        TerrainWaterPosition.Typical => moved == 0,
                        TerrainWaterPosition.Shedding => moved == (i == 0 ? 0 : -1),
                        _ => moved == (i < 2 ? 1 : 0), // gathering stops at seasonally wet
                    }, water + " on " + scale[i] + " moved " + moved);
                }
            }
        });

        T.Add("terrain TE-04: on a fresh site ridges read dry and the valley floor seasonally wet; map cells, areas and trees agree", () =>
        {
            var c = Session(OnGround(TerrainPreset.ValleyAndRidge), Fresh);
            var view = c.ReadView();
            var field = c.ReadSiteMoisture();
            var ground = view.Terrain!.Ecology!;
            var cells = view.Areas.SelectMany(a => a.MoistureCells!).ToArray();
            T.Eq(ground.Analysis.Count, cells.Length, "every ground cell in exactly one rack");
            foreach (var cell in cells)
            {
                double x = cell.XM + 1.25, z = cell.ZM + 1.25;
                var water = ground.Analysis.WaterPosition(ground.Analysis.CellAt(x, z));
                var expected = water switch
                {
                    TerrainWaterPosition.Shedding => SiteMoistureClass.DryFreeDraining,
                    TerrainWaterPosition.Gathering => SiteMoistureClass.SeasonallyWetAerated,
                    _ => SiteMoistureClass.FreshMoistMineral,
                };
                T.Eq(expected.ToString(), cell.MoistureClass, "cell class");
                T.Eq(expected, field.At(x, z), "class at the cell centre");
                T.Eq(expected, field.At(x + 1.2, z - 1.2), "same class across the cell");
            }
            T.Eq(3, cells.Select(x => x.MoistureClass).Distinct().Count(), "dry ridge, fresh slope and wet floor");
            var areas = field.ZoneAreas();
            T.Eq(4800m, areas.Sum(a => a.AreaM2), "areas add up to the stand");
            foreach (var area in areas)
                T.Eq(cells.Count(x => x.MoistureClass == area.Moisture.ToString()) * 6.25m, area.AreaM2, "area of " + area.Moisture);
            T.Eq(Fresh, field.Setting, "the player's own choice is untouched");
            T.Eq("Fresh moist mineral, shaped by the ground", SiteMoistureLabels.WholeStandLabel(field), "label");
            T.True(SiteMoistureLabels.EvidenceFor(field).Contains("[Calibration]", StringComparison.Ordinal), "evidence says calibration");

            var neutral = Session(OnGround(TerrainPreset.ValleyAndRidge));
            T.True(neutral.ReadSiteMoisture().IsNeutral && !neutral.ReadSiteMoisture().IsShapedByTerrain, "neutral stays neutral");
            T.True(neutral.ReadView().Areas.All(a => a.MoistureCells is null), "and draws no moisture");
        });

        T.Add("terrain TE-05: exposed trees grow less in the first year; sheltered and typical trees grow exactly as before", () =>
        {
            // Neutral moisture, so exposure is the only thing left that can act on adult growth. Storms off.
            var recipe = Base with { JayWindstorms = null };
            var flat = Session(recipe);
            var hilly = Session(recipe with { Terrain = OnGround(TerrainPreset.ValleyAndRidge).Terrain });
            var ground = hilly.ReadView().Terrain!.Ecology!;
            flat.Advance(Fence(flat), true);
            hilly.Advance(Fence(hilly), true);
            int slower = 0, same = 0;
            foreach (var (f, h) in flat.ReadView().Areas.SelectMany(a => a.Trees).Zip(hilly.ReadView().Areas.SelectMany(a => a.Trees)))
            {
                T.Eq(f.TreeId, h.TreeId, "same trees");
                if (!f.IsLiving || !h.IsLiving) continue;
                if (ground.ExposureAt(h.XM, h.ZM) > 0.3) { T.True(h.DbhCm < f.DbhCm && h.HeightM <= f.HeightM, "exposed " + h.TreeId); slower++; }
                else if (ground.ExposureAt(h.XM, h.ZM) <= 0) { T.True(h.DbhCm == f.DbhCm && h.HeightM == f.HeightM, "sheltered " + h.TreeId); same++; }
            }
            T.True(slower > 20 && same > 20, slower + " exposed and " + same + " sheltered trees compared");
        });

        T.Add("terrain TE-06: exposure raises storm risk on ridges, lowers it in hollows, and changes no storm draw", () =>
        {
            var ridge = Ground(25, 33, (x, z) => -Math.Abs(x - 30) * 0.4);
            T.True(ridge.StormSiteHazardAt(30, 40) > 1.2f && ridge.StormSiteHazardAt(30, 40) <= 1.35f, "crest " + ridge.StormSiteHazardAt(30, 40));
            var valley = Ground(25, 33, (x, z) => Math.Abs(x - 30) * 0.4);
            T.True(valley.StormSiteHazardAt(30, 40) < 0.85f && valley.StormSiteHazardAt(30, 40) >= 0.75f, "floor " + valley.StormSiteHazardAt(30, 40));
            T.Eq(1f, valley.GrowthFactorAt(30, 40), "shelter gives no growth bonus");

            var flat = Session(Base);
            var hilly = Session(OnGround(TerrainPreset.ValleyAndRidge));
            List<string> Draws(MultiAreaContinuation c)
            {
                var log = new List<string>();
                NaturalProcessRandom.DrawLog = log;
                try { c.Advance(Fence(c), true); } finally { NaturalProcessRandom.DrawLog = null; }
                return log;
            }
            T.Eq(string.Join("|", Draws(flat)), string.Join("|", Draws(hilly)), "same draws, same order in the first year");
        });

        T.Add("terrain TE-06b: the storm model takes terrain factors only when told to, keeps every draw, and never shuffles victims", () =>
        {
            var neutral = Enumerable.Range(0, 80).Select(i => new StormTreeInput("T" + i.ToString("000"), "L", "C", 18f + i % 9, 20f + i % 13, 26f, 0.4f, 0f)).ToArray();
            StormRequest At(int year, IReadOnlyList<StormTreeInput> trees, bool terrain) =>
                new(StormModelVersion.WindthrowV1, year, 311, trees) { TerrainSiteHazard = terrain };
            StormTreeInput[] With(float hazard) => neutral.Select(t => t with { SiteHazard = hazard }).ToArray();
            string Victims(StormResult r) => string.Join(",", r.Victims.Select(v => v.TreeId));
            int storms = 0, more = 0, fewer = 0;
            for (int year = 1; year <= 1000; year++)
            {
                var plain = StormAdapter.Resolve(At(year, neutral, false));
                var level = StormAdapter.Resolve(At(year, neutral, true));
                var exposed = StormAdapter.Resolve(At(year, With(1.35f), true));
                var sheltered = StormAdapter.Resolve(At(year, With(0.75f), true));
                T.Eq(Victims(plain), Victims(level), "level ground, year " + year);
                foreach (var other in new[] { level, exposed, sheltered })
                {
                    T.Eq(plain.Event, other.Event, "same storm, year " + year);
                    T.Eq(plain.RngDrawCount, other.RngDrawCount, "same draws, year " + year);
                }
                if (plain.Event is not null) storms++;
                var ids = plain.Victims.Select(v => v.TreeId).ToHashSet();
                T.True(ids.IsSubsetOf(exposed.Victims.Select(v => v.TreeId)), "exposed ground loses at least the same trees, year " + year);
                T.True(sheltered.Victims.All(v => ids.Contains(v.TreeId)), "sheltered ground loses no other tree, year " + year);
                more += exposed.Victims.Count - ids.Count;
                fewer += ids.Count - sheltered.Victims.Count;
            }
            T.True(storms > 5 && more > 0 && fewer > 0, storms + " storms, " + more + " more, " + fewer + " fewer");
            T.Eq(NaturalProcessRefusalCode.StormSiteHazardNotNeutral, StormAdapter.Resolve(At(5, With(1.2f), false)).Refusal!.Code, "still refused without terrain");
            foreach (float bad in new[] { 0.49f, 2.01f, -1f, float.NaN, float.PositiveInfinity })
                T.Eq(NaturalProcessRefusalCode.StormSiteHazardNotNeutral, StormAdapter.Resolve(At(5, With(bad), true)).Refusal!.Code, "out of range " + bad);
        });

        T.Add("terrain TE-07: the way a slope faces changes the light seedlings get, not the canopy light map", () =>
        {
            var south = Ground(25, 33, (x, z) => z * 0.3);
            var north = Ground(25, 33, (x, z) => -z * 0.3);
            T.True(south.GroundLightAt(0.5f, 30, 40) > 0.5f, "south-facing ground is lighter");
            T.True(north.GroundLightAt(0.5f, 30, 40) < 0.5f, "north-facing ground is darker");
            T.Eq(1f, south.GroundLightAt(1f, 30, 40), "never above full light");
            T.Eq(0f, south.GroundLightAt(0f, 30, 40), "no light under a closed canopy anywhere");

            var c = Session(OnGround(TerrainPreset.ValleyAndRidge));
            var ground = c.ReadView().Terrain!.Ecology!;
            c.Advance(Fence(c), true);
            var canopy = c.ReadCanopyLight();
            var cells = c.ReadStage5View().Areas;
            int changed = 0;
            for (int a = 0; a < cells.Count; a++)
                for (int i = 0; i < cells[a].Cells.Count; i++)
                {
                    var light = canopy.Areas[a].Light.Cells[i];
                    T.Eq(ground.GroundLightAt(light.LightIndex, light.CentreXM, light.CentreZM), cells[a].Cells[i].Light, "regeneration light " + a + "/" + i);
                    if (cells[a].Cells[i].Light != light.LightIndex) changed++;
                }
            T.True(changed > 100, changed + " cells were adjusted");
        });

        T.Add("terrain TE-08: rack access depends on slope and gathered water, never on soil moisture, and changes no price", () =>
        {
            var moistures = SpeciesMoistureTable.MoistureClasses.Select(m => (SiteMoistureSetting?)SiteMoistureSetting.Whole(m)).ToArray();
            foreach (var preset in new[] { TerrainPreset.GentleSlope, TerrainPreset.ValleyAndRidge, TerrainPreset.SteepMountainSide })
            {
                var priced = Session(OnGround(preset, TerrainEcologyVersion.DisplayOnly), economy: true);
                var plain = priced.AssessExtractionRack(Fence(priced), 30);
                ExtractionRackAccess? first = null;
                foreach (var moisture in moistures)
                {
                    var c = Session(OnGround(preset), moisture, economy: true);
                    string before = StateOf(c);
                    var cut = c.AssessExtractionRack(Fence(c), 30);
                    first ??= cut.Access!;
                    T.Eq(first, cut.Access!, "same advice whatever the soil " + preset + " " + moisture!.WholeClass);
                    T.Eq(plain.Quote.NetCashDeltaCents, cut.Quote.NetCashDeltaCents, "same price " + preset);
                    T.True(plain.Orders.Select(o => o.TreeId).SequenceEqual(cut.Orders.Select(o => o.TreeId)), "same trees " + preset);
                    SameState(before, StateOf(c), "asking changes nothing, soil moisture included");
                }
                T.True(Math.Abs(first!.GoodM + first.SlowM + first.DifficultM + first.SpecialistOnlyM - 80) <= 0.2, "classes cover the rack");
                T.True(first.Advice.Contains("extraction rack", StringComparison.Ordinal) && !first.Advice.Contains("trail", StringComparison.OrdinalIgnoreCase), "wording");
                T.True(first.Advice.Contains("ground shape only", StringComparison.Ordinal), "says what it is based on");
            }

            // Straight up a steep slope, then the same rack with water gathering on it.
            var gentle = Ground(25, 33, (x, z) => z * 0.10).RackAccess(30, 0, 80);
            T.Eq("Good", gentle.Class, "gentle");
            T.Eq(0, gentle.EstimatedExtraExtractionCostPercent, "no extra cost");
            var slow = Ground(25, 33, (x, z) => z * 0.30).RackAccess(30, 0, 80);
            T.Eq("Slow", slow.Class, "steeper");
            T.Eq(15, slow.EstimatedExtraExtractionCostPercent, "all slow");
            T.True(slow.Advice.Contains("does not include this", StringComparison.Ordinal), "says the Work Plan leaves it out");
            var steep = Ground(25, 33, (x, z) => z * 0.60).RackAccess(30, 0, 80);
            T.Eq("SpecialistOnly", steep.Class, "beyond ordinary machines");
            T.True(steep.EstimatedExtraExtractionCostPercent is null, "no invented price");
            T.True(steep.Label.Contains("may be needed", StringComparison.Ordinal) && steep.Advice.Contains("may be needed", StringComparison.Ordinal) &&
                !steep.Advice.Contains("cannot", StringComparison.Ordinal), "a caution, not a verdict on ordinary machines: " + steep.Advice);
            var wet = Ground(25, 33, (x, z) => Math.Abs(x - 30) * 0.3 + z * 0.01);
            var floor = wet.RackAccess(31.25, 0, 80);
            var side = Ground(25, 33, (x, z) => z * 0.01).RackAccess(31.25, 0, 80);
            T.True(floor.GatheringWaterM > 0 && side.GatheringWaterM == 0, "the valley floor is wet, the plain slope is not");
        });

        T.Add("terrain TE-09: the bridge contract: exact flat shortcut, member names, order, units, size and a client-side rebuild", () =>
        {
            string flat = JsonSerializer.Serialize(TerrainElevationBridge.For(Session(Base).ReadView().Terrain));
            T.Eq("{\"contract\":\"ccf-elevation-grid\",\"version\":1,\"isFlat\":true}", flat, "flat shortcut");
            using var flatJson = JsonDocument.Parse(flat);
            HeaderIs(true, flatJson.RootElement, "flat ground");
            T.Eq(0.0, ClientHeight(flatJson.RootElement, 30, 40), "flat ground is 0 m to a client");

            var surface = Session(OnGround(TerrainPreset.RollingHills)).ReadView().Terrain!;
            using var json = JsonDocument.Parse(JsonSerializer.Serialize(TerrainElevationBridge.For(surface)));
            var root = json.RootElement;
            HeaderIs(false, root, "rolling hills");
            T.Eq("contract,version,isFlat,originXM,originZM,cellSizeM,cols,rows,heightsM",
                string.Join(",", root.EnumerateObject().Select(p => p.Name)), "members in order");
            int cols = root.GetProperty("cols").GetInt32(), rows = root.GetProperty("rows").GetInt32();
            double x0 = root.GetProperty("originXM").GetDouble(), z0 = root.GetProperty("originZM").GetDouble(), size = root.GetProperty("cellSizeM").GetDouble();
            double[] h = root.GetProperty("heightsM").EnumerateArray().Select(v => v.GetDouble()).ToArray();
            T.Eq(cols * rows, h.Length, "one height per node");
            T.Eq((25, 33, 2.5), (cols, rows, size), "60 x 80 m on 2.5 m cells");
            T.True(cols * rows != rows * rows, "not square, so a swapped axis would show");
            for (int r = 0; r < rows; r++)
                for (int c = 0; c < cols; c++)
                    T.Eq(surface.SampleM(x0 + c * size, z0 + r * size), h[r * cols + c], "row-major, row 0 south: node " + c + "," + r);

            // What a Unity client does: rebuild any height from the payload alone, within a millimetre of the engine.
            foreach (var tree in Session(Base).ReadView().Areas.SelectMany(a => a.Trees))
            {
                double y = ClientHeight(root, tree.XM, tree.ZM);
                T.True(Math.Abs(y - surface.SampleM(tree.XM, tree.ZM)) <= 0.0011, "rebuilt height at " + tree.TreeId);
            }

            // Display-only hills are the same shape in 3D, and the biggest Forest Maker block stays small.
            T.Eq(root.GetRawText(), JsonSerializer.Serialize(TerrainElevationBridge.For(
                Session(OnGround(TerrainPreset.RollingHills, TerrainEcologyVersion.DisplayOnly)).ReadView().Terrain)), "display-only hills");
            var square = new[] { new MultiAreaVertex(0, 0), new MultiAreaVertex(120, 0), new MultiAreaVertex(120, 120), new MultiAreaVertex(0, 120) };
            string biggest = JsonSerializer.Serialize(TerrainElevationBridge.For(WoodlandTerrainSurface.Build(
                new WoodlandTerrainChoice(TerrainPreset.SteepMountainSide, 1), new IReadOnlyList<MultiAreaVertex>[] { square })));
            T.True(biggest.Length < 24_000, "120 x 120 m block is " + biggest.Length + " bytes");
        });

        T.Add("terrain TE-10: Scenario 2's dry strip and moist slope work on an east-falling hillside", () =>
        {
            // The planned Stage 3 ground: a crest along the west edge, falling 7 m to a sheltered east side.
            var bounds = new StandBounds(0, 0, 60, 80);
            var ground = Ground(25, 33, (x, z) => 7.0 * (1.0 - x / 60.0));
            var field = new SiteMoistureField(SiteMoistureSetting.DryRidgeQuarterMoistSlope, bounds, null, ground);
            for (double z = 2; z < 80; z += 6)
            {
                for (double x = 1; x < 15; x += 3) T.Eq(SiteMoistureClass.DryFreeDraining, field.At(x, z), "dry strip " + x);
                for (double x = 16; x < 60; x += 3) T.Eq(SiteMoistureClass.FreshMoistMineral, field.At(x, z), "moist slope " + x);
                T.True(ground.ExposureAt(3, z) > 0.25, "the crest is exposed");
                T.True(ground.ExposureAt(57, z) < -0.25, "the lower slope is sheltered");
            }

            // The real Scenario 2 recipe also runs, saves and loads on hilly ground through the ordinary seam.
            var recipe = ForestMakerPresets.ByPresetId(WorkingMixedForestPreset.PresetId) with
            {
                Terrain = new WoodlandTerrainChoice(TerrainPreset.GentleSlope, 1, TerrainEcologyVersion.V1),
            };
            var c = ForestMakerGenerator.CreateSession(recipe).Session;
            T.True(c.ReadSiteMoisture().IsShapedByTerrain, "Scenario 2 moisture is shaped by its ground");
            Years(c, 2);
            var (loaded, _, result) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(c.CaptureSaveBytes(Fence(c), "s2", 1).Bytes));
            T.True(result.RefusalCode is null, "restored: " + result.RefusalCode);
            SameState(StateOf(c), StateOf(loaded), "same state");
        });

        T.Add("terrain TE-11: hilly woodlands are deterministic, and a save in the middle continues exactly", () =>
        {
            foreach (var preset in WoodlandTerrainChoice.Presets.Where(p => p != TerrainPreset.Flat))
            {
                var a = Session(OnGround(preset), Fresh, economy: true);
                var b = Session(OnGround(preset), Fresh, economy: true);
                Years(a, 6);
                Years(b, 3);
                var (loaded, _, result) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(b.CaptureSaveBytes(Fence(b), "mid", 1).Bytes));
                T.True(result.RefusalCode is null, "restored " + preset + ": " + result.RefusalCode);
                Years(b, 3);
                Years(loaded, 3);
                SameState(StateOf(a), StateOf(b), "two runs " + preset);
                SameState(StateOf(a), StateOf(loaded), "saved in the middle " + preset);
                var flat = Session(Base, Fresh, economy: true);
                Years(flat, 6);
                T.True(StateOf(flat) != StateOf(a), "and the ground really changes the woodland " + preset);
            }
        });

        T.Add("terrain TE-12: a custom woodland's painted 2.5 m cells are shifted cell by cell and its caution stays", () =>
        {
            var custom = new CustomWoodlandRecipe(WoodlandShapeSpec.LShape(100.0, 100.0, armWidthM: 40.0, armDepthM: 30.0), 4,
                MoisturePatternSpec.WetHollowBogPocket(10.0), Array.Empty<MoisturePaintOverride>(), DeerBrowsePreset.Standard,
                Array.AsReadOnly(new[] { new SpeciesMixEntry(SpeciesMoistureTable.SitkaSpruce, 60.0), new SpeciesMixEntry(SpeciesMoistureTable.SessileOak, 40.0),
                    new SpeciesMixEntry(SpeciesMoistureTable.EuropeanBeech, 0.0), new SpeciesMixEntry(SpeciesMoistureTable.ScotsPine, 0.0),
                    new SpeciesMixEntry(SpeciesMoistureTable.DownyBirch, 0.0), new SpeciesMixEntry(SpeciesMoistureTable.CommonAlder, 0.0) }),
                25, 900, 8, 20261128UL);
            var build = Cwb.Build(custom);
            var plainRecipe = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
                (int)Math.Ceiling(build.Boundary.WidthM), (int)Math.Ceiling(build.Boundary.LengthM), custom.LaneCount, custom.StartAgeYears,
                custom.StockingStemsPerHectare, unchecked((int)custom.Seed), ForestMakerSpeciesMix.CustomWoodland, 0, 0) { CustomWoodland = custom };
            var plain = ForestMakerGenerator.CreateSession(plainRecipe).Session;
            var hilly = ForestMakerGenerator.CreateSession(plainRecipe with
            {
                Terrain = new WoodlandTerrainChoice(TerrainPreset.ValleyAndRidge, 3, TerrainEcologyVersion.V1),
            }).Session;
            var ground = hilly.ReadView().Terrain!.Ecology!;
            var field = hilly.ReadSiteMoisture();
            var painted = plain.ReadView().Areas.SelectMany(a => a.MoistureCells!).ToArray();
            var shaped = hilly.ReadView().Areas.SelectMany(a => a.MoistureCells!).ToArray();
            T.Eq(painted.Length, shaped.Length, "same cells");
            int moved = 0;
            for (int i = 0; i < painted.Length; i++)
            {
                double x = painted[i].XM + painted[i].SizeM / 2, z = painted[i].ZM + painted[i].SizeM / 2;
                var expected = ground.MoistureAt(Enum.Parse<SiteMoistureClass>(painted[i].MoistureClass), x, z);
                T.Eq(expected.ToString(), shaped[i].MoistureClass, "cell " + i);
                T.Eq(expected, field.At(x, z), "class at cell " + i);
                if (painted[i].MoistureClass != shaped[i].MoistureClass) moved++;
            }
            T.True(moved > 20, moved + " cells moved");
            T.Eq(plain.ReadSiteMoisture().ZoneAreas().Sum(a => a.AreaM2), field.ZoneAreas().Sum(a => a.AreaM2), "same total area");
            T.Eq(SiteMoistureLabels.HabitatCaution(plain.ReadSiteMoisture()), SiteMoistureLabels.HabitatCaution(field), "bog caution kept");
            T.Eq(painted.Count(c => c.MoistureClass == "StagnantPoorBog"), shaped.Count(c => c.MoistureClass == "StagnantPoorBog"), "no bog made or lost");
            hilly.Advance(Fence(hilly), true);
        });

        T.Add("terrain TE-13: each rule version has its own truthful note", () =>
        {
            T.True(WoodlandTerrainChoice.NoteFor(TerrainEcologyVersion.DisplayOnly).Contains("only how the ground looks", StringComparison.Ordinal), "display-only");
            string note = WoodlandTerrainChoice.NoteFor(TerrainEcologyVersion.V1);
            foreach (string part in new[] { "drains drier", "gather moisture", "slows growth", "storm risk", "seedlings", "extraction racks", "not surveyed" })
                T.True(note.Contains(part, StringComparison.Ordinal), "V1 note mentions: " + part);
            T.True(!note.Contains("only how the ground looks", StringComparison.Ordinal), "V1 note does not claim to be display-only");
            T.Refuses("TerrainInvalid", () => WoodlandTerrainChoice.NoteFor((TerrainEcologyVersion)9));
        });
    }

    /// <summary>
    /// One annual step over the session's committed root with the given terrain ecology (or none), described as text, plus its
    /// natural-process draws in order. Nothing is published.
    /// </summary>
    private static (string Result, List<string> Draws) OneYear(MultiAreaContinuation c, WoodlandTerrainEcology? terrain)
    {
        var root = Private<MultiAreaRoot>(c, "root");
        var areas = root.Areas.Select((area, i) =>
        {
            var view = c.ReadView().Areas[i];
            return new AnnualAreaSpec(area.AreaId, view.SimulationSeed, view.AreaHa);
        }).ToArray();
        var inputs = typeof(MultiAreaContinuation).GetMethod("Stage5Inputs", BindingFlags.Instance | BindingFlags.NonPublic)!
            .CreateDelegate<Func<IReadOnlyList<IReadOnlyList<AnnualTree>>, Stage5AreaInput[]>>(c);
        var field = new SiteMoistureField(root.SiteMoisture!, new StandBounds(0, 0, 60, 80), null, terrain);
        var year = new YearInProgress(root, false, Private<CrownModelVersion>(c, "crownModel"), Private<Stage4Options>(c, "stage4Options"),
            areas, inputs, null, field, c.WoodlandSeed, terrainEcology: terrain);
        var draws = new List<string>();
        NaturalProcessRandom.DrawLog = draws;
        try { foreach (var step in AnnualPipeline.Steps) step.Run(year); }
        finally { NaturalProcessRandom.DrawLog = null; }
        string Text(object? value) => JsonSerializer.Serialize(value);
        return (string.Join("\n", Text(year.NextAreas), Text(year.Reports), Text(year.Records), Text(year.Deadwood), Text(year.NextStage5),
            Text(year.NextPhase2), Text(year.YearRecord), Text(year.JayWindstorms!.Storms),
            Text(year.JayWindstorms.RecentOpenings.Select(o => new { o.Key.Column, o.Key.Row, o.Value }))), draws);
    }
}
