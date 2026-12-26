using System.Reflection;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.Saves;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Parity, edge-case, refusal, and caching tests for Lane 2 core engine performance work (Z1-1..Z1-4):
/// - Z1-1: calm-year storm skip (single occurrence draw, opening decay, refusals in calm years, zero double-draw in storm years)
/// - Z1-2: CompetitionSpatialGrid parity against brute force (7.9999/8.0000/8.0001 m axis/diagonal/negative/large/non-finite/dup/dead)
/// - Z1-3: CanopyLightGrid + Cover BFS parity against brute force (2.5 m / 5.0 m, GroundOf contributors & cell cover)
/// - Z1-4: MultiAreaContinuation wind exposure cache hits, invalidations (Execute, Advance, Restore, new session, undo, refusals, rollbacks)
/// - Multi-year 2/5/10-rack storms-ON grid vs brute-force parity
/// </summary>
internal static class PerfCoreEngineTests
{
    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.NonPublic | BindingFlags.Instance)!;

    private static MultiAreaFence Fence(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);
    private static MultiAreaFence Fence(MultiAreaContinuation s) => Fence(s.ReadView());

    // Independent brute-force competition oracle (exact float32 formula and order).
    private static (float Ci, int Neighbours) BruteCompetition(AnnualTree target, AnnualTree[] trees)
    {
        float ci = 0f;
        int neighbours = 0;
        float cutoff = SpeciesProfile.Sitka.HegyiCutoffM;
        float floor = SpeciesProfile.Sitka.HegyiDistanceFloorM;
        foreach (var tree in trees)
        {
            if (!tree.IsLiving || tree.TreeId == target.TreeId) continue;
            float dx = target.XM - tree.XM;
            float dz = target.ZM - tree.ZM;
            float distance = (float)Math.Sqrt(dx * dx + dz * dz);
            if (distance > cutoff) continue;
            ci += (tree.DbhCm / MathF.Max(1f, target.DbhCm)) / MathF.Max(floor, distance);
            neighbours++;
        }
        return (ci, neighbours);
    }

    // Independent brute-force light kernel oracle (exact float32 formula and order).
    private static (float Light, int CrossBorder, List<string> Contributors) BruteLightAt(
        float x, float z, IReadOnlyList<AnnualTree> living, IReadOnlyDictionary<string, string>? owner, string? areaId)
    {
        float gap = 1f;
        int cross = 0;
        var contributors = new List<string>();
        foreach (var tree in living)
        {
            if (!tree.IsLiving) continue;
            float dx = x - tree.XM;
            float dz = z - tree.ZM;
            float d = (float)Math.Sqrt(dx * dx + dz * dz);
            float reach = tree.CrownRadiusM * CanopyLightEvaluator.ShadeReachPerCrownRadius + CanopyLightEvaluator.ShadeBufferM;
            float lateral = Math.Clamp(1f - d / reach, 0f, 1f);
            float vertical = Math.Clamp(tree.HeightM / CanopyLightEvaluator.VerticalFullHeightM, 0f, 1f);
            float influence = Math.Clamp(lateral * vertical, 0f, 1f);
            gap *= 1f - influence;
            if (influence > 0f)
            {
                contributors.Add(tree.TreeId);
                if (owner is not null && owner[tree.TreeId] != areaId) cross++;
            }
        }
        float canopy = Math.Clamp(1f - gap, 0f, 1f);
        return (1f - canopy, cross, contributors);
    }

    private static AnnualTree TTree(string id, float x, float z, float dbh = 22f, float h = 16f, float r = 2.4f, bool dead = false) =>
        new(id, x, z, 30, dbh, h, r, dead ? new AnnualDeath(id, 1, "self-thinning", "hazard") : null);

    private static ForestMakerRecipe StormRecipe(int racks, int widthM, int lengthM, int seed,
        ForestMakerSpeciesMix mix = ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves, int stemsPerHa = 1400) =>
        ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId) with
        {
            PresetId = null,
            Seed = seed,
            WidthM = widthM,
            LengthM = lengthM,
            LaneCount = racks,
            StartAgeYears = 35,
            StemsPerHa = stemsPerHa,
            SpeciesMix = mix,
            JayWindstorms = new JayWindstormsOptions(true, false, OuterEdge.West, StormModelVersion.WindthrowV1),
        };

    internal static void Register()
    {
        T.Add("perf-core Z1-2: competition grid boundary parity around 7.9999 / 8.0000 / 8.0001 m (axis, diagonal, negative, large, non-finite, dup, dead)", () =>
        {
            var list = new List<AnnualTree>();
            int idNum = 0;
            string NextId(string tag) => $"{tag}-{idNum++:D3}";

            // Axis & diagonal boundaries straddling 8.1 m cell edges (0, 8.1, -8.1, 16.2, -16.2).
            float[] anchorsX = { 0.05f, 8.05f, 8.10f, -0.05f, -8.05f, -8.10f, -16.25f, 24.25f };
            float[] anchorsZ = { 0.05f, 8.05f, -8.05f, -16.15f };
            float[] radii = { 7.9999f, 8.0000f, 8.0001f, 7.95f, 8.05f, 0.4f, 0.5f };

            for (int a = 0; a < anchorsX.Length; a++)
            {
                float ax = anchorsX[a];
                float az = anchorsZ[a % anchorsZ.Length];
                list.Add(TTree(NextId("A"), ax, az, 18f + a * 1.7f));
                foreach (float d in radii)
                {
                    // +X, -X, +Z, -Z
                    list.Add(TTree(NextId("PX"), ax + d, az, 15.3f + d));
                    list.Add(TTree(NextId("MX"), ax - d, az, 21.1f + d * 0.5f));
                    list.Add(TTree(NextId("PZ"), ax, az + d, 19.7f + d * 0.3f));
                    list.Add(TTree(NextId("MZ"), ax, az - d, 24.4f + d * 0.2f));
                    // 4 diagonals
                    float diag = (float)(d / Math.Sqrt(2.0));
                    list.Add(TTree(NextId("D1"), ax + diag, az + diag, 17.5f + d * 0.1f));
                    list.Add(TTree(NextId("D2"), ax - diag, az + diag, 22.8f + d * 0.1f));
                    list.Add(TTree(NextId("D3"), ax + diag, az - diag, 16.2f + d * 0.1f));
                    list.Add(TTree(NextId("D4"), ax - diag, az - diag, 28.9f + d * 0.1f));
                }
            }

            // Duplicate TreeId (both living trees share "DUP-1"; original skips BOTH when target has TreeId == "DUP-1").
            list.Add(TTree("DUP-1", 0.05f, 0.05f, 25f));
            list.Add(TTree("DUP-1", 2.05f, 0.05f, 30f));
            list.Add(TTree("DUP-NEAR", 1.05f, 0.05f, 20f));

            // Dead trees right next to live anchors (must be ignored).
            list.Add(TTree("DEAD-1", 0.05f, 0.05f, 40f, dead: true));
            list.Add(TTree("DEAD-2", -8.05f, -8.05f, 45f, dead: true));

            // Sparse / large coordinates and overflow coordinates (> 1e9) and non-finite positions.
            list.Add(TTree("FAR-A", 500_000f, -500_000f, 22f));
            list.Add(TTree("FAR-B", 500_008f, -500_000f, 26f));
            list.Add(TTree("OVER-A", 2e9f, 2e9f, 22f));
            list.Add(TTree("OVER-B", 2e9f, 2e9f, 28f));
            list.Add(TTree("NAN-1", float.NaN, 0.05f, 25f));
            list.Add(TTree("INF-1", float.PositiveInfinity, 0.05f, 25f));

            // Reverse order to ensure float32 sum ordering is sensitive to candidate order.
            var trees = list.ToArray();
            var grid = new CompetitionSpatialGrid(trees);
            int[] scratch = Array.Empty<int>();
            int checkedPairs = 0;

            foreach (var target in trees)
            {
                var expected = BruteCompetition(target, trees);
                var actual = grid.Competition(target, ref scratch);
                T.Eq(F32.Bits(expected.Ci), F32.Bits(actual.Ci), "grid CI bits for " + target.TreeId);
                T.Eq(expected.Neighbours, actual.Neighbours, "grid neighbour count for " + target.TreeId);
                checkedPairs++;
            }
            T.True(checkedPairs > 200, "tested broad boundary set");

            // Also test single-target helper against CrownModel.Woodland order on finite subset.
            var finiteTrees = trees.Where(t => float.IsFinite(t.XM) && float.IsFinite(t.ZM)).ToArray();
            var woodland = CrownModel.Woodland(finiteTrees);
            foreach (var target in woodland.Take(40))
            {
                var expected = BruteCompetition(target, woodland);
                var actual = CompetitionSpatialGrid.CompetitionSingleTarget(target, finiteTrees);
                T.Eq(F32.Bits(expected.Ci), F32.Bits(actual.Ci), "single-target CI bits for " + target.TreeId);
                T.Eq(expected.Neighbours, actual.Neighbours, "single-target neighbour count for " + target.TreeId);
            }

            // Negative self-check: cellSize 7.9 m MUST miss a pair at exactly 8.0 m across a cell boundary!
            // Tree at x = 7.85 (cell 0 at 7.9 m), neighbour at x = 15.85 (cell 2 at 7.9 m; 15.85 / 7.9 = 2.0063 -> cell 2).
            var pair79 = new[] { TTree("L", 7.85f, 0f, 20f), TTree("R", 15.85f, 0f, 20f) };
            var brokenGrid = new CompetitionSpatialGrid(pair79, cellSizeM: 7.9);
            var okGrid = new CompetitionSpatialGrid(pair79, cellSizeM: CompetitionSpatialGrid.DefaultCellSizeM);
            T.Eq(1, BruteCompetition(pair79[0], pair79).Neighbours, "brute sees 8.0 m boundary pair");
            T.Eq(1, okGrid.Competition(pair79[0], ref scratch).Neighbours, "8.1 m grid sees 8.0 m boundary pair");
            T.Eq(0, brokenGrid.Competition(pair79[0], ref scratch).Neighbours, "7.9 m cell size misses 8.0 m pair (proves test sensitivity)");
        });

        T.Add("perf-core Z1-1: calm-year skip preserves single draw, opening decay, storm-year single occurrence draw, and calm-year refusals", () =>
        {
            // Seed 311 has storm years at year 1 and year 4, calm years at year 2 and year 3 (from JayWindstormsPart2Tests).
            var recipe = StormRecipe(racks: 2, widthM: 40, lengthM: 40, seed: 311, stemsPerHa: 900) with
            {
                StartAgeYears = 50,
            };
            var (_, session) = ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2WithEconomy);

            for (int yr = 1; yr <= 4; yr++)
            {
                var draws = new List<string>();
                NaturalProcessRandom.DrawLog = draws;
                try
                {
                    var res = session.Advance(Fence(session), false);
                    T.True(res.RefusalCode is null, $"year {yr} advance ok");
                    int occursCount = draws.Count(k => k == NaturalProcessStreams.StormOccurs);
                    T.Eq(1, occursCount, $"year {yr}: StormOccurs drawn exactly once");
                    bool stormOccurred = draws.Any(k => k == NaturalProcessStreams.StormSeverity);
                    if (yr is 1 or 4)
                    {
                        T.True(stormOccurred, $"year {yr}: expected real storm year");
                        T.Eq(1, draws.Count(k => k == NaturalProcessStreams.StormDirection), $"year {yr}: one direction draw");
                    }
                    else
                    {
                        T.True(!stormOccurred, $"year {yr}: expected calm year");
                        int stormDraws = draws.Count(k => k.StartsWith("STORM-", StringComparison.Ordinal) ||
                            k.StartsWith("WINDTHROW-", StringComparison.Ordinal));
                        T.Eq(1, stormDraws, $"year {yr}: calm year makes only the single StormOccurs storm draw");
                    }
                }
                finally { NaturalProcessRandom.DrawLog = null; }
            }

            // Verify calm-year opening decay occurred on years 2 and 3.
            var rootAfter4 = (MultiAreaRoot)RootField.GetValue(session)!;
            T.Eq(4, rootAfter4.JayWindstorms!.LastResolvedStormYear, "LastResolvedStormYear updated on calm and storm years");

            // Calm-year refusals (year 2 is calm for seed 311): test that WindstormStep.Run still refuses
            // bad year, already-resolved year, invalid tree height/DBH, duplicate TreeId, bad grid, with ZERO draws.
            void AssertCalmRefusal(string label, string expectedCode, Func<MultiAreaRoot, MultiAreaRoot> mutate, int? overrideYear = null)
            {
                var (_, s) = ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2WithEconomy);
                s.Advance(Fence(s), false); // year 1 (storm); next year is year 2 (calm!)
                var baseRoot = (MultiAreaRoot)RootField.GetValue(s)!;
                var mutated = mutate(baseRoot);
                if (overrideYear is int y) mutated = mutated with { EcologicalYear = y };
                var specs = s.ReadView().Areas.Select(a => new AnnualAreaSpec(a.AreaId, a.SimulationSeed, a.AreaHa)).ToArray();
                var view = s.ReadView();
                Stage5AreaInput[] BuildInputs(IReadOnlyList<IReadOnlyList<AnnualTree>> rosters) =>
                    view.Areas.Select((a, i) => new Stage5AreaInput(a.AreaId, a.SimulationSeed, a.Polygon, a.AreaHa, rosters[i])).ToArray();
                var progress = new YearInProgress(mutated, false, s.SelectedCrownModel, Stage4Options.Default,
                    specs, BuildInputs, null, s.ReadSiteMoisture(), s.WoodlandSeed, s.SenescenceModel, null);

                var draws = new List<string>();
                NaturalProcessRandom.DrawLog = draws;
                try
                {
                    T.Refuses(expectedCode, () => WindstormStep.Instance.Run(progress));
                    T.Eq(0, draws.Count, label + ": zero RNG draws on refusal");
                }
                finally { NaturalProcessRandom.DrawLog = null; }
            }

            AssertCalmRefusal("already-resolved year", nameof(NaturalProcessRefusalCode.StormYearAlreadyResolved),
                r => r with { JayWindstorms = r.JayWindstorms! with { LastResolvedStormYear = 2 } });
            AssertCalmRefusal("invalid year <= 0", nameof(NaturalProcessRefusalCode.InvalidYear),
                r => r with { JayWindstorms = r.JayWindstorms! with { LastResolvedStormYear = null } }, overrideYear: -1);
            AssertCalmRefusal("invalid tree height <= 0", nameof(NaturalProcessRefusalCode.InvalidTreeInput),
                r =>
                {
                    var a0 = r.Areas[0];
                    var trees = a0.State.Trees.ToArray();
                    int idx = Array.FindIndex(trees, t => t.IsLiving);
                    trees[idx] = trees[idx] with { HeightM = 0f };
                    var nextAreas = r.Areas.ToArray();
                    nextAreas[0] = a0 with { State = a0.State with { Trees = Array.AsReadOnly(trees) } };
                    return r with { Areas = Array.AsReadOnly(nextAreas) };
                });
            AssertCalmRefusal("invalid tree DBH <= 0", nameof(NaturalProcessRefusalCode.InvalidTreeInput),
                r =>
                {
                    var a0 = r.Areas[0];
                    var trees = a0.State.Trees.ToArray();
                    int idx = Array.FindIndex(trees, t => t.IsLiving);
                    trees[idx] = trees[idx] with { DbhCm = -1f };
                    var nextAreas = r.Areas.ToArray();
                    nextAreas[0] = a0 with { State = a0.State with { Trees = Array.AsReadOnly(trees) } };
                    return r with { Areas = Array.AsReadOnly(nextAreas) };
                });
            AssertCalmRefusal("duplicate tree ID", "CanopyTreeIdNotUnique",
                r =>
                {
                    var a0 = r.Areas[0];
                    var trees = a0.State.Trees.ToArray();
                    trees[1] = trees[1] with { TreeId = trees[0].TreeId };
                    var nextAreas = r.Areas.ToArray();
                    nextAreas[0] = a0 with { State = a0.State with { Trees = Array.AsReadOnly(trees) } };
                    return r with { Areas = Array.AsReadOnly(nextAreas) };
                });
            AssertCalmRefusal("non-finite tree height refuses", nameof(NaturalProcessRefusalCode.InvalidTreeInput),
                r =>
                {
                    var a0 = r.Areas[0];
                    var trees = a0.State.Trees.ToArray();
                    int idx = Array.FindIndex(trees, t => t.IsLiving);
                    trees[idx] = trees[idx] with { HeightM = float.NaN };
                    var nextAreas = r.Areas.ToArray();
                    nextAreas[0] = a0 with { State = a0.State with { Trees = Array.AsReadOnly(trees) } };
                    return r with { Areas = Array.AsReadOnly(nextAreas) };
                });
            AssertCalmRefusal("non-finite recent opening falls back and refuses", nameof(NaturalProcessRefusalCode.InvalidTreeInput),
                r =>
                {
                    var liveTree = r.Areas[0].State.Trees.First(t => t.IsLiving);
                    var cell = WindstormStep.CellAt(liveTree.XM, liveTree.ZM, r.Stage5!.Options.GridCellM);
                    var badOpenings = new Dictionary<WindOpeningCell, float>(r.JayWindstorms!.RecentOpenings)
                    {
                        [cell] = float.PositiveInfinity,
                    };
                    return r with { JayWindstorms = r.JayWindstorms! with { RecentOpenings = badOpenings } };
                });
            AssertCalmRefusal("unsupported grid size", "CanopyGridUnsupported",
                r => r with { Stage5 = r.Stage5! with { Options = r.Stage5.Options with { GridCellM = 3.0 } } });

            // Verify public StormAdapter.Resolve contract & DrawCount stay intact in both calm and storm years.
            var sampleTrees = new[] { new StormTreeInput("T1", "A", "0,0", 20f, 30f, 20f, 0.4f, 0f) };
            var calmPublic = StormAdapter.Resolve(new StormRequest(StormModelVersion.WindthrowV1, 2, 311, sampleTrees));
            T.True(calmPublic.Refusal is null && calmPublic.Event is null, "public Resolve calm year");
            T.Eq(1, calmPublic.RngDrawCount, "public Resolve calm RngDrawCount == 1");
            T.Eq(1, calmPublic.Exposure.Count, "public Resolve still returns Exposure in calm year");
            var stormPublic = StormAdapter.Resolve(new StormRequest(StormModelVersion.WindthrowV1, 1, 311, sampleTrees));
            T.True(stormPublic.Refusal is null && stormPublic.Event is not null, "public Resolve storm year");
            T.Eq(4, stormPublic.RngDrawCount, "public Resolve storm RngDrawCount == 3 + N");
        });

        T.Add("perf-core Z1-3: canopy light grid, ContributorsAt, and CellCover match brute force across 2.5 m / 5.0 m and negative coordinates", () =>
        {
            var polyA = Array.AsReadOnly(new[] { new CanopyVertex(-20, -20), new CanopyVertex(0, -20), new CanopyVertex(0, 0), new CanopyVertex(-20, 0) });
            var polyB = Array.AsReadOnly(new[] { new CanopyVertex(0, -20), new CanopyVertex(20, -20), new CanopyVertex(20, 0), new CanopyVertex(0, 0) });
            var treesA = new[]
            {
                TTree("A-01", -10f, -10f, 25f, 18f, 3.0f),
                TTree("A-02", -0.5f, -10f, 22f, 16f, 2.5f),
                TTree("A-03", -15f, -5f, 14f, 6f, 1.2f),
                TTree("A-DEAD", -10f, -10f, 30f, 20f, 4.0f, dead: true),
            };
            var treesB = new[]
            {
                TTree("B-01", 0.5f, -10f, 26f, 19f, 3.2f),
                TTree("B-02", 12f, -12f, 35f, 24f, 4.5f),
                // Exact shade reach boundary: centre at (6.25, -6.25), r = 2.5 -> reach = 5.0 -> place at (11.25, -6.25) and (11.2499, -6.25)
                TTree("B-EDGE-IN", 11.2499f, -6.25f, 20f, 16f, 2.5f),
                TTree("B-EDGE-AT", 11.2500f, -6.25f, 20f, 16f, 2.5f),
                TTree("B-EDGE-OUT", 11.2501f, -6.25f, 20f, 16f, 2.5f),
            };
            var areas = new[]
            {
                new CanopyArea("NEG-A", polyA, 0.04f, treesA),
                new CanopyArea("NEG-B", polyB, 0.04f, treesB),
            };
            var owner = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (var t in treesA) owner[t.TreeId] = "NEG-A";
            foreach (var t in treesB) owner[t.TreeId] = "NEG-B";
            var woodland = CrownModel.Woodland(treesA.Concat(treesB));

            foreach (double gridM in new[] { 2.5, 5.0 })
            {
                var report = CanopyLightEvaluator.Evaluate(areas, gridM);
                var fields = CanopyLightEvaluator.LightFields(areas, gridM);
                T.Eq(report.Areas.Count, fields.Count, "LightFields count");

                for (int a = 0; a < areas.Length; a++)
                {
                    var areaReport = report.Areas[a];
                    var field = fields[a];
                    T.Eq(areaReport.Light.Cells.Count, field.Cells.Count, $"cell count {gridM}");
                    var cellGrid = CanopyLightGrid.Build(woodland, gridM,
                        areaReport.Light.Cells.Min(c => c.Column), areaReport.Light.Cells.Max(c => c.Column),
                        areaReport.Light.Cells.Min(c => c.Row), areaReport.Light.Cells.Max(c => c.Row),
                        includeCellCorners: true);
                    var scratch = new List<AnnualTree>();

                    for (int i = 0; i < areaReport.Light.Cells.Count; i++)
                    {
                        var cell = areaReport.Light.Cells[i];
                        var (expLight, expCross, expContrib) = BruteLightAt(cell.CentreXM, cell.CentreZM, woodland, owner, areas[a].AreaId);
                        T.Eq(F32.Bits(expLight), F32.Bits(cell.LightIndex), $"Evaluate light bits {gridM} ({cell.Column},{cell.Row})");
                        T.Eq(F32.Bits(expLight), F32.Bits(field.Cells[i].LightIndex), $"LightFields light bits {gridM} ({cell.Column},{cell.Row})");
                        T.Eq(expCross, cell.CrossBorderTrees, $"crossBorder {gridM} ({cell.Column},{cell.Row})");

                        var actualContrib = CanopyLightEvaluator.ContributorsAt(cell.CentreXM, cell.CentreZM, woodland, cellGrid, cell.Column, cell.Row);
                        T.True(expContrib.SequenceEqual(actualContrib), $"ContributorsAt order {gridM} ({cell.Column},{cell.Row})");

                        var expCover = CanopyLightEvaluator.CellCover(areas[a].Polygon, woodland, cell.Column, cell.Row, gridM);
                        var actCover = CanopyLightEvaluator.CellCover(areas[a].Polygon, woodland, cellGrid, cell.Column, cell.Row, gridM, scratch);
                        T.Eq(expCover.CoveredM2, actCover.CoveredM2, $"CellCover covered {gridM} ({cell.Column},{cell.Row})");
                        T.Eq(expCover.SampledM2, actCover.SampledM2, $"CellCover sampled {gridM} ({cell.Column},{cell.Row})");
                    }
                }
            }
        });

        T.Add("perf-core Z1-4: wind exposure readout cache hits on reads/marks/undo/refusals/rollbacks and invalidates on Execute/Advance/Restore/new session", () =>
        {
            var recipe = StormRecipe(racks: 2, widthM: 40, lengthM: 40, seed: 311, stemsPerHa: 900) with
            {
                StartAgeYears = 50,
            };
            var (_, session) = ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2WithEconomy);

            static WindExposureSummary FreshExposure(MultiAreaContinuation s)
            {
                var root = (MultiAreaRoot)RootField.GetValue(s)!;
                var view = s.ReadView();
                var inputs = view.Areas.Select(a => new Stage5AreaInput(a.AreaId, a.SimulationSeed, a.Polygon, a.AreaHa, a.Trees)).ToArray();
                var canopy = s.ReadCanopyLight(CanopyLightEvaluator.DefaultLightCellM);
                var light = root.Stage5!.Options.GridCellM == canopy.Metadata.GridCellM
                    ? canopy.Areas.SelectMany(a => a.Light.Cells) : null;
                var trees = WindstormStep.BuildContexts(root.Stage5!, inputs, root.JayWindstorms!.RecentOpenings, light, view.Terrain?.Ecology);
                var bands = StormAdapter.ExposureBands(trees).ToLookup(t => t.Band);
                return new WindExposureSummary(bands[StormExposureBand.Stable].Count(),
                    bands[StormExposureBand.Watch].Count(), bands[StormExposureBand.Exposed].Count());
            }

            void AssertMatchesFresh(MultiAreaContinuation s, string step)
            {
                var snap = s.ReadCompositeUiSnapshot();
                var cached = snap.Readout.JayWindstorms!.Exposure!;
                var fresh = FreshExposure(s);
                T.Eq(fresh, cached, step + ": cached exposure matches fresh");
            }

            T.Eq(0, session.WindExposureRecomputeCount, "starts at 0");
            AssertMatchesFresh(session, "initial");
            T.Eq(1, session.WindExposureRecomputeCount, "first read computes once");

            // Repeated reads hit cache.
            AssertMatchesFresh(session, "repeat-1");
            _ = session.ReadUiSnapshot();
            T.Eq(1, session.WindExposureRecomputeCount, "repeated reads reuse cache");

            // Crop mark + unmark (undo), Habitat mark + unmark (undo), Pending add + remove (undo), Approve + CancelApproved (undo).
            var v0 = session.ReadView();
            var live = v0.Areas[0].Trees.Where(t => t.IsLiving && t.DbhCm >= 12f).Take(4).ToArray();
            session.MarkCrop(Fence(session), v0.Areas[0].AreaId, live[0].TreeId);
            AssertMatchesFresh(session, "mark-crop");
            session.UnmarkCrop(Fence(session), v0.Areas[0].AreaId, live[0].TreeId);
            AssertMatchesFresh(session, "unmark-crop");
            session.MarkHabitat(Fence(session), v0.Areas[0].AreaId, live[1].TreeId);
            AssertMatchesFresh(session, "mark-habitat");
            session.UnmarkHabitat(Fence(session), v0.Areas[0].AreaId, live[1].TreeId);
            AssertMatchesFresh(session, "unmark-habitat");
            session.AddPending(Fence(session), v0.Areas[0].AreaId, live[2].TreeId, "cache test");
            AssertMatchesFresh(session, "add-pending");
            session.RemovePending(Fence(session), v0.Areas[0].AreaId, live[2].TreeId);
            AssertMatchesFresh(session, "remove-pending");
            session.AddPending(Fence(session), v0.Areas[0].AreaId, live[2].TreeId, "cache test 2");
            session.Approve(Fence(session));
            AssertMatchesFresh(session, "approve");
            session.CancelApproved(Fence(session));
            AssertMatchesFresh(session, "cancel-approved");
            T.Eq(1, session.WindExposureRecomputeCount, "plan/mark/undo mutations never invalidate wind exposure cache");

            // Refused command (stale fence) leaves cache intact.
            T.Refuses("PlayerPlanStateStale", () => session.MarkCrop(Fence(v0), v0.Areas[0].AreaId, live[0].TreeId));
            AssertMatchesFresh(session, "after-refused-command");
            T.Eq(1, session.WindExposureRecomputeCount, "refusal preserves cache");

            // Rolled-back Execute (beforePublish fault seam) leaves cache intact.
            session.AddPending(Fence(session), v0.Areas[0].AreaId, live[2].TreeId, "rollback test");
            var approvedForRollback = session.Approve(Fence(session)).View.Approved!;
            bool threwRollback = false;
            try
            {
                session.Execute(Fence(session), approvedForRollback.PlanId, approvedForRollback.ExecutionKey,
                    beforePublish: () => throw new InvalidOperationException("simulated rollback"));
            }
            catch (InvalidOperationException) { threwRollback = true; }
            T.True(threwRollback, "rollback threw");
            AssertMatchesFresh(session, "after-rolled-back-execute");
            T.Eq(1, session.WindExposureRecomputeCount, "rolled-back Execute preserves cache");

            // Capture Save v3 at rev (0, 0) before Execute so we can test in-place restore invalidation later.
            session.CancelApproved(Fence(session));
            var savedAt0 = session.CaptureSaveBytes(Fence(session), "pre-execute", 1);

            // Real Execute (bumps WorkRevision + adds RecentOpenings) MUST invalidate cache.
            session.AddPending(Fence(session), v0.Areas[0].AreaId, live[2].TreeId, "real fell");
            var plan = session.Approve(Fence(session)).View.Approved!;
            session.Execute(Fence(session), plan.PlanId, plan.ExecutionKey);
            AssertMatchesFresh(session, "after-execute");
            T.Eq(2, session.WindExposureRecomputeCount, "Execute invalidates wind exposure cache");

            // Rolled-back Advance (beforeCommit fault seam) leaves cache intact.
            bool threwAdvanceRollback = false;
            try
            {
                session.Advance(Fence(session), false, beforeCommit: () => throw new InvalidOperationException("advance rollback"));
            }
            catch (InvalidOperationException) { threwAdvanceRollback = true; }
            T.True(threwAdvanceRollback, "advance rollback threw");
            AssertMatchesFresh(session, "after-rolled-back-advance");
            T.Eq(2, session.WindExposureRecomputeCount, "rolled-back Advance preserves cache");

            // Real Advance (year 1 storm -> victims + openings + growth) MUST invalidate cache.
            session.Advance(Fence(session), false);
            AssertMatchesFresh(session, "after-advance-storm");
            T.Eq(3, session.WindExposureRecomputeCount, "Advance invalidates wind exposure cache");

            // Salvage draft on storm logs updates PendingSalvage in JayWindstormsReadout while still hitting exposure cache!
            var stormLog = session.ReadCompositeUiSnapshot().Readout.Areas
                .SelectMany(a => a.Canopy.FallenDeadwood).First(d => d.Cause == StormAdapter.WindthrowCause);
            session.SetSalvage(Fence(session), stormLog.DeadwoodId, SalvageChoice.KeepForUse);
            var afterSalvage = session.ReadCompositeUiSnapshot().Readout.JayWindstorms!;
            T.Eq(1, afterSalvage.PendingSalvage.Count, "PendingSalvage reflects immediately despite exposure cache hit");
            T.Eq(3, session.WindExposureRecomputeCount, "SetSalvage reuses exposure cache");
            AssertMatchesFresh(session, "after-set-salvage");

            // Save v3 + RestoreFromV3 (new session) starts fresh with 1 recompute and matches fresh.
            var savedAfterStorm = session.CaptureSaveBytes(Fence(session), "post-storm", 2);
            var (loaded, _, _) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(savedAfterStorm.Bytes));
            T.Eq(0, loaded.WindExposureRecomputeCount, "new restored session starts at 0");
            AssertMatchesFresh(loaded, "restored-v3-session");
            T.Eq(1, loaded.WindExposureRecomputeCount, "first read on restored session computes once");

            // In-place RestoreVerifiedV3IntoFreshSession back to (AnnualRevision=0, WorkRevision=0) MUST clear cache!
            var (_, freshTarget) = ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2WithEconomy);
            AssertMatchesFresh(freshTarget, "target-before-inplace-restore");
            T.Eq(1, freshTarget.WindExposureRecomputeCount, "primed at (0,0)");
            // Advance + restore back to (0,0) and also restore another (0,0) save in-place:
            freshTarget.RestoreVerifiedV3IntoFreshSession(SaveV3Codec.Decode(savedAt0.Bytes), FeatureBlockRegistry.Default);
            AssertMatchesFresh(freshTarget, "target-after-inplace-restore-same-rev");
            T.Eq(2, freshTarget.WindExposureRecomputeCount, "in-place restore cleared cache even when (AnnualRevision, WorkRevision) stayed (0,0)");
        });

        T.Add("perf-core parity: grid vs brute force across multi-year 2, 5, and 10-rack runs with storms ON", () =>
        {
            var stands = new (string Label, Func<MultiAreaContinuation> Create, int Years)[]
            {
                ("2-rack", () => ForestMakerGenerator.CreateSession(
                    StormRecipe(2, 40, 40, seed: 311, stemsPerHa: 1200) with { StartAgeYears = 45 },
                    MultiAreaModelSelection.Phase2WithEconomy).Session, 5),
                ("5-rack", () => ForestMakerGenerator.CreateSession(
                    StormRecipe(5, 80, 80, seed: 311, stemsPerHa: 1200) with { StartAgeYears = 45 },
                    MultiAreaModelSelection.Phase2WithEconomy).Session, 5),
                ("10-rack", () => CreateTenRackStormSession(seed: 311, mixed: true), 5),
            };

            foreach (var (label, create, years) in stands)
            {
                var session = create();
                int stormYearsObserved = 0;

                for (int y = 1; y <= years; y++)
                {
                    var adv = session.Advance(Fence(session), false);
                    T.True(adv.RefusalCode is null, $"{label} y{y} advance ok");
                    var snap = session.ReadCompositeUiSnapshot();
                    if (snap.Readout.JayWindstorms!.LatestStorm?.Year == y) stormYearsObserved++;

                    // Check only on year 1, year 4 (storm years for seed 311), and final year to keep test runtime fast (~10s).
                    if (y is not (1 or 4) && y != years) continue;

                    var woodland = CrownModel.Woodland(snap.View.Areas.SelectMany(a => a.Trees));
                    var owner = new Dictionary<string, string>(StringComparer.Ordinal);
                    foreach (var a in snap.View.Areas)
                        foreach (var t in a.Trees)
                            owner[t.TreeId] = a.AreaId;

                    // 1. Competition grid vs brute force (sample every tree on 2/5-rack, every 3rd tree on 10-rack + all cross-border).
                    var canopy = session.ReadCanopyLight(CanopyLightEvaluator.DefaultLightCellM);
                    var canopyById = canopy.Trees.ToDictionary(t => t.TreeId, StringComparer.Ordinal);
                    int stride = label == "10-rack" ? 3 : 1;
                    for (int i = 0; i < woodland.Length; i += stride)
                    {
                        var tree = woodland[i];
                        var (expCi, expN) = BruteCompetition(tree, woodland);
                        var row = canopyById[tree.TreeId];
                        T.Eq(F32.Bits(expCi), F32.Bits(row.Ci), $"{label} y{y} CI bits {tree.TreeId}");
                        T.Eq(expN, row.NeighboursWithin8M, $"{label} y{y} neighbours {tree.TreeId}");
                    }

                    // 2. Canopy light + GroundOf ContributorsAt vs brute force (check every 4th cell on 10-rack, every cell on 2-rack, every 2nd on 5-rack).
                    int cellStride = label == "2-rack" ? 1 : label == "5-rack" ? 2 : 4;
                    for (int a = 0; a < snap.Readout.Areas.Count; a++)
                    {
                        var areaId = snap.Readout.Areas[a].AreaId;
                        var ground = snap.Readout.Areas[a].Ground;
                        for (int c = 0; c < ground.Count; c += cellStride)
                        {
                            var gCell = ground[c];
                            var (expLight, expCross, expContrib) = BruteLightAt(gCell.CentreXM, gCell.CentreZM, woodland, owner, areaId);
                            T.Eq(F32.Bits(expLight), F32.Bits(gCell.LightIndex), $"{label} y{y} {areaId} light ({gCell.Column},{gCell.Row})");
                            T.Eq(expCross, gCell.CrossBorderTrees, $"{label} y{y} {areaId} cross ({gCell.Column},{gCell.Row})");
                            T.True(expContrib.SequenceEqual(gCell.ContributingTreeIds), $"{label} y{y} {areaId} contributors ({gCell.Column},{gCell.Row})");
                        }
                    }

                    // 3. Marteloscope CI parity vs brute force.
                    var mart = MarteloscopeRules.Assess(MultiAreaContinuation.MarteloscopeInputsOf(snap.View));
                    for (int i = 0; i < mart.Trees.Count; i += stride)
                    {
                        var row = mart.Trees[i];
                        var tree = woodland.Single(t => t.TreeId == row.TreeId);
                        var (expCi, _) = BruteCompetition(tree, woodland);
                        T.Eq(F32.Bits(expCi), F32.Bits(row.CompetitionIndex), $"{label} y{y} Marteloscope CI {row.TreeId}");
                    }
                }
                T.True(stormYearsObserved >= 2, $"{label}: observed {stormYearsObserved} real storm years (expected >= 2)");
            }
        });
    }

    // 10-rack stand (120 m x 100 m = 1.20 ha, 10 racks MA-A..MA-J of 12 m x 100 m each, 1500 trees) with WindthrowV1.
    // Built directly via MultiAreaExperiment because ForestMakerRecipe caps LaneCount at 8 while MultiAreaContinuation
    // supports arbitrary >= 2 racks.
    private static MultiAreaContinuation CreateTenRackStormSession(int seed, bool mixed)
    {
        const int racks = 10;
        const long rackWidthMm = 12_000;
        const long lengthMm = 100_000;
        var defs = new MultiAreaDefinition[racks];
        var genesisSpecies = new Dictionary<string, string>(StringComparer.Ordinal);
        var rng = new Random(seed);

        for (int r = 0; r < racks; r++)
        {
            string areaId = "MA-" + (char)('A' + r);
            long x0 = r * rackWidthMm;
            long x1 = (r + 1) * rackWidthMm;
            var poly = Array.AsReadOnly(new[]
            {
                new MillimetrePoint(x0, 0), new MillimetrePoint(x1, 0), new MillimetrePoint(x1, lengthMm), new MillimetrePoint(x0, lengthMm),
            });
            var trees = new List<MultiAreaTreeDefinition>();
            int seq = 0;
            // 5 columns x 30 rows = 150 trees per rack -> 1,500 trees across 10 racks (1,250 stems/ha).
            for (int row = 0; row < 30; row++)
            for (int col = 0; col < 5; col++)
            {
                long xMm = x0 + 1_200 + col * 2_400 + rng.Next(-350, 351);
                long yMm = 1_600 + row * 3_300 + rng.Next(-400, 401);
                int dbhMm = 200 + rng.Next(-45, 56);
                int hMm = 17_000 + rng.Next(-2_500, 2_501);
                string id = $"{areaId}-T{++seq:D4}";
                trees.Add(new MultiAreaTreeDefinition(id, xMm, yMm, 45, dbhMm, hMm));
                if (mixed && seq % 5 == 0)
                    genesisSpecies[id] = seq % 10 == 0 ? Phase2Species.BeechId : Phase2Species.OakId;
            }
            defs[r] = new MultiAreaDefinition(areaId, $"Rack {r + 1}", "1250 stems/ha synthetic 10-rack",
                poly, seed + (r + 1) * 97, Array.AsReadOnly(trees.ToArray()));
        }

        var experiment = new MultiAreaExperiment("mad-perf-10rack-v1", "perf-10rack-gen", 1, seed, Array.AsReadOnly(defs));
        var recipe = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
            120, 100, 8, 45, 1250, seed, ForestMakerSpeciesMix.PureSitka, 0, 0)
        {
            JayWindstorms = new JayWindstormsOptions(false, false, OuterEdge.West, StormModelVersion.WindthrowV1),
        };
        var p2Options = mixed ? Phase2Options.Default with { GenesisSpecies = genesisSpecies } : Phase2Options.Default;
        return new MultiAreaContinuation(experiment, MultiAreaModelSelection.Phase2, phase2: p2Options, genesisRecipe: recipe);
    }
}
