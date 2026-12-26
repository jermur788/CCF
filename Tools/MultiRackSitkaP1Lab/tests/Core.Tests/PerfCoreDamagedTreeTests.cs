using System.Globalization;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.Saves;
using SitkaP1.Core.Terrain;

namespace SitkaP1.Core.Tests;

/// <summary>
/// The speedups must give the original answer, or the original failure, for a damaged but loadable woodland as well. Every
/// result here is compared with a reference kept in this file or in <see cref="PerfCoreEngineTests"/>: a brute-force scan
/// for light, ground and competition, and the original storm step (prepare everything, validate, only then roll).
/// </summary>
internal static class PerfCoreDamagedTreeTests
{
    // Seed 42 has a calm year 1 and seed 311 a storm in year 1 (the occurrence roll depends on seed and year only).
    private const int CalmSeed = 42, StormSeed = 311;

    private static readonly (string Name, Func<AnnualTree, float, AnnualTree> Set)[] Fields =
    {
        ("X", (t, v) => t with { XM = v }),
        ("Z", (t, v) => t with { ZM = v }),
        ("Crown", (t, v) => t with { CrownRadiusM = v }),
        ("Height", (t, v) => t with { HeightM = v }),
        ("Dbh", (t, v) => t with { DbhCm = v }),
    };

    // Values a checksummed save can carry. -2.5 makes the shade reach exactly zero and -10 makes it negative; -5368709120 m is
    // the 2.5 m cell index int.MinValue, whose lower neighbour does not exist.
    private static readonly float[] SavedValues =
    {
        0f, -1f, -2.5f, -10f, float.Epsilon, 1e-20f, 1e6f, 1e10f, -1e10f, -5_368_709_120f, float.MaxValue, -float.MaxValue,
    };

    private static readonly float[] NonFiniteValues = { float.NaN, float.PositiveInfinity, float.NegativeInfinity };

    /// <summary>A small two-rack stand plus everything needed to run its storm step directly.</summary>
    private sealed class Stand
    {
        internal readonly MultiAreaContinuation Session;
        internal readonly MultiAreaSessionView View;
        internal readonly MultiAreaRoot Root;

        internal Stand()
        {
            Session = NewSession(CalmSeed);
            View = Session.ReadView();
            var root = (MultiAreaRoot)PerfCoreEngineTests.RootField.GetValue(Session)!;
            // A few openings, so the storm contexts and the calm-year decay both have something to work on.
            var near = root.Areas[0].State.Trees[0];
            var cell = WindstormStep.CellAt(near.XM, near.ZM, 2.5);
            Root = root with
            {
                JayWindstorms = root.JayWindstorms! with
                {
                    RecentOpenings = new Dictionary<WindOpeningCell, float>
                    {
                        [cell] = 1.25f, [new(cell.Column + 1, cell.Row)] = 0.4f, [new(3, 9)] = float.Epsilon, [new(0, 0)] = 2f,
                    },
                },
            };
        }

        internal Stage5AreaInput[] Inputs(IReadOnlyList<IReadOnlyList<AnnualTree>> rosters) =>
            View.Areas.Select((a, i) => new Stage5AreaInput(a.AreaId, a.SimulationSeed, a.Polygon, a.AreaHa, rosters[i])).ToArray();

        internal YearInProgress Year(MultiAreaRoot root, int seed, WoodlandTerrainEcology? terrain) =>
            new(root, false, Session.SelectedCrownModel, Stage4Options.Default,
                View.Areas.Select(a => new AnnualAreaSpec(a.AreaId, a.SimulationSeed, a.AreaHa)).ToArray(), Inputs, null,
                Session.ReadSiteMoisture(), (ulong)seed, Session.SenescenceModel, terrain);
    }

    private static MultiAreaContinuation NewSession(int seed) => ForestMakerGenerator.CreateSession(
        PerfCoreEngineTests.StormRecipe(racks: 2, widthM: 40, lengthM: 40, seed, ForestMakerSpeciesMix.PureSitka, stemsPerHa: 900)
            with { StartAgeYears = 45 }, MultiAreaModelSelection.Phase2WithEconomy).Session;

    private static MultiAreaRoot Edit(MultiAreaRoot root, int area, int tree, Func<AnnualTree, AnnualTree> edit)
    {
        var areas = root.Areas.ToArray();
        var trees = areas[area].State.Trees.ToArray();
        trees[tree] = edit(trees[tree]);
        areas[area] = areas[area] with { State = areas[area].State with { Trees = Array.AsReadOnly(trees) } };
        return root with { Areas = Array.AsReadOnly(areas) };
    }

    private static string Bits(float value) => F32.Bits(value).ToString("x8", CultureInfo.InvariantCulture);
    private static string Bits(double value) => BitConverter.DoubleToInt64Bits(value).ToString("x16", CultureInfo.InvariantCulture);

    /// <summary>The outcome as text: the value, or the exception's type, refusal code and full message.</summary>
    private static string Outcome(Func<string> run)
    {
        try { return run(); }
        catch (P1Refusal e) { return "P1Refusal|" + e.Code + "|" + e.Message; }
        catch (Exception e) { return e.GetType().Name + "|" + e.Message; }
    }

    // ------------------------------------------------------------------------------------------------ the storm step

    /// <summary>
    /// The original order of the storm step: light for every cell, a context for every tree, validation, and only then the
    /// occurrence roll. The light comes from the brute-force kernel, not from the canopy grid.
    /// </summary>
    private static (StormTreeInput[] Contexts, StormResult Result) OriginalStorm(YearInProgress progress)
    {
        var state = progress.JayWindstorms!;
        var stage5 = progress.Start.Stage5!;
        var inputs = progress.BuildStage5Inputs(progress.WorkingAreas.Select(area => area.State.Trees).ToArray());
        var contexts = OriginalContexts(stage5, inputs, state.RecentOpenings, progress.TerrainEcology);
        return (contexts, StormAdapter.Resolve(new StormRequest(state.Options.StormModel, progress.Year + 1,
            unchecked((int)progress.WoodlandSeed), contexts, state.LastResolvedStormYear)
            { TerrainSiteHazard = progress.TerrainEcology is not null }));
    }

    private static StormTreeInput[] OriginalContexts(MultiAreaStage5State stage5, Stage5AreaInput[] inputs,
        IReadOnlyDictionary<WindOpeningCell, float> openings, WoodlandTerrainEcology? terrain)
    {
        // ModelLight supplies the cells and its own refusals in order; each light value is then recomputed by brute force.
        var cells = Phase2Annual.ModelLight(inputs, stage5.Options.GridCellM).Values.SelectMany(list => list).ToArray();
        var woodland = CrownModel.Woodland(inputs.SelectMany(area => area.Trees));
        var brute = cells.Select(cell => cell with
        {
            LightIndex = PerfCoreEngineTests.BruteLightAt(cell.CentreXM, cell.CentreZM, woodland, null, null).Light,
        });
        return WindstormStep.BuildContexts(stage5, inputs, openings, brute, terrain);
    }

    private static string Describe(int? resolvedYear, IReadOnlyDictionary<WindOpeningCell, float> openings, IEnumerable<string> victims,
        int storms) =>
        $"resolved={resolvedYear} storms={storms} victims={string.Join(",", victims)} openings=" + string.Join(";", openings
            .OrderBy(p => p.Key.Row).ThenBy(p => p.Key.Column).Select(p => $"{p.Key.Column},{p.Key.Row}={Bits(p.Value)}"));

    private static string OriginalStep(YearInProgress progress)
    {
        var state = progress.JayWindstorms!;
        var (_, result) = OriginalStorm(progress);
        if (result.Refusal is { } refusal) throw new P1Refusal(refusal.Code.ToString(), refusal.Detail);
        var openings = new Dictionary<WindOpeningCell, float>(state.RecentOpenings);
        var victims = result.Victims.Select(v => v.TreeId).ToHashSet(StringComparer.Ordinal);
        foreach (var tree in progress.WorkingAreas.SelectMany(area => area.State.Trees).Where(tree => victims.Contains(tree.TreeId)))
        {
            var cell = WindstormStep.CellAt(tree.XM, tree.ZM, progress.Start.Stage5!.Options.GridCellM);
            openings[cell] = MathF.Min(2f, openings.GetValueOrDefault(cell) + 1f);
        }
        float decay = MathF.Pow(0.5f, 1f / 3f);
        var decayed = openings.Select(p => (p.Key, Value: p.Value * decay)).Where(p => p.Value >= float.Epsilon)
            .ToDictionary(p => p.Key, p => p.Value);
        return Describe(progress.Year + 1, decayed, victims.Order(StringComparer.Ordinal), state.Storms.Count + (result.Event is null ? 0 : 1));
    }

    private static string EngineStep(YearInProgress progress)
    {
        WindstormStep.Instance.Run(progress);
        var state = progress.JayWindstorms!;
        return Describe(state.LastResolvedStormYear, state.RecentOpenings, progress.WorkingAreas.SelectMany(area => area.State.Trees)
            .Where(tree => tree.Death?.Cause == StormAdapter.WindthrowCause).Select(tree => tree.TreeId).Order(StringComparer.Ordinal),
            state.Storms.Count);
    }

    private static string WithDraws(Func<string> run)
    {
        var draws = new List<string>();
        NaturalProcessRandom.DrawLog = draws;
        try { return Outcome(run) + " draws=" + draws.Count + ":" + string.Join(",", draws); }
        finally { NaturalProcessRandom.DrawLog = null; }
    }

    /// <summary>One storm step against the original order: same state or same failure, and the same draws. Returns the outcome.</summary>
    private static string CheckStep(Stand stand, MultiAreaRoot root, int seed, WoodlandTerrainEcology? terrain, string what)
    {
        string expected = WithDraws(() => OriginalStep(stand.Year(root, seed, terrain)));
        T.Eq(expected, WithDraws(() => EngineStep(stand.Year(root, seed, terrain))), what + $" storm step, seed {seed}");
        return expected;
    }

    private static MultiAreaRoot WithGrid(MultiAreaRoot root, double gridM) =>
        root with { Stage5 = root.Stage5! with { Options = root.Stage5.Options with { GridCellM = gridM } } };

    // ------------------------------------------------------------------------------------------------ light, ground, competition

    private static void CheckReadouts(Stand stand, MultiAreaRoot root, double gridM, string what)
    {
        var rosters = root.Areas.Select(area => area.State.Trees).ToArray();
        var areas = stand.View.Areas.Select((a, i) => new CanopyArea(a.AreaId, SimpleLanePolygon.ToCanopy(a.Polygon), a.AreaHa, rosters[i])).ToArray();
        var owner = root.Areas.SelectMany(a => a.State.Trees.Select(t => (t.TreeId, a.AreaId)))
            .ToDictionary(p => p.TreeId, p => p.AreaId, StringComparer.Ordinal);
        var woodland = CrownModel.Woodland(rosters.SelectMany(list => list));

        // Light, contributors and per-cell crown cover: every cell of every rack.
        var fields = CanopyLightEvaluator.LightFields(areas, gridM);
        for (int a = 0; a < areas.Length; a++)
        {
            var cells = fields[a].Cells;
            var report = new CanopyAreaReport(areas[a].AreaId, 0.0, new CanopyStandDiagnostics(0, 0.0, 0.0), null!, fields[a]);
            var ground = MultiAreaUiReadouts.GroundOf(stand.View.Areas[a], report, woodland);
            T.Eq(cells.Count, ground.Count, what + " ground cell count");
            for (int i = 0; i < cells.Count; i++)
            {
                var cell = cells[i];
                var (light, cross, contributors) = PerfCoreEngineTests.BruteLightAt(cell.CentreXM, cell.CentreZM, woodland, owner, areas[a].AreaId);
                if (Bits(light) != Bits(cell.LightIndex) || cross != cell.CrossBorderTrees || !contributors.SequenceEqual(ground[i].ContributingTreeIds))
                    throw new Exception($"{what} light at ({cell.Column},{cell.Row}): expected {light} from {contributors.Count} trees, " +
                        $"{cross} cross-border, got {cell.LightIndex} from {ground[i].ContributingTreeIds.Count}, {cell.CrossBorderTrees}");
                double covered = CanopyLightEvaluator.CellCover(areas[a].Polygon, woodland, cell.Column, cell.Row, gridM).CoveredM2;
                double fraction = cell.ClippedAreaM2 > 0 ? Math.Min(1.0, covered / cell.ClippedAreaM2) : 0.0;
                T.Eq(Bits(fraction), Bits(ground[i].GeometricCoveredFraction), what + $" cover at ({cell.Column},{cell.Row})");
            }
        }

        // Competition: every tree, by the grid and by the single-tree path.
        var grid = new CompetitionSpatialGrid(woodland);
        int[] scratch = Array.Empty<int>();
        foreach (var tree in woodland)
        {
            var (ci, neighbours) = PerfCoreEngineTests.BruteCompetition(tree, woodland);
            int cross = woodland.Count(other => other.TreeId != tree.TreeId && owner[other.TreeId] != owner[tree.TreeId] &&
                Distance(tree, other) <= 8f);
            var byGrid = grid.Competition(tree, ref scratch);
            var single = CompetitionSpatialGrid.CompetitionSingleTarget(tree, rosters.SelectMany(list => list));
            var crossed = grid.CompetitionWithCrossBorder(tree, owner, ref scratch);
            if (Bits(ci) != Bits(byGrid.Ci) || Bits(ci) != Bits(single.Ci) || Bits(ci) != Bits(crossed.Ci) ||
                neighbours != byGrid.Neighbours || neighbours != single.Neighbours || neighbours != crossed.Neighbours || cross != crossed.CrossBorder)
                throw new Exception($"{what} competition of {tree.TreeId}: expected {ci} from {neighbours} ({cross} cross-border), " +
                    $"got grid {byGrid}, single {single}, cross-border {crossed}");
        }
    }

    private static float Distance(AnnualTree a, AnnualTree b)
    {
        float dx = a.XM - b.XM, dz = a.ZM - b.ZM;
        return (float)Math.Sqrt(dx * dx + dz * dz);
    }

    /// <summary>The player's wind exposure counts, read through the session, against the original contexts.</summary>
    private static void CheckExposure(Stand stand, MultiAreaRoot root, string what)
    {
        var session = NewSession(CalmSeed);
        PerfCoreEngineTests.RootField.SetValue(session, root);
        string expected = Outcome(() =>
        {
            // The composite read evaluates the whole canopy before it reaches the exposure, so a canopy refusal comes first.
            _ = session.ReadCanopyLight(CanopyLightEvaluator.DefaultLightCellM);
            var contexts = OriginalContexts(root.Stage5!, stand.Inputs(root.Areas.Select(a => a.State.Trees).ToArray()),
                root.JayWindstorms!.RecentOpenings, null);
            var bands = StormAdapter.ExposureBands(contexts).ToLookup(tree => tree.Band);
            return $"{bands[StormExposureBand.Stable].Count()}/{bands[StormExposureBand.Watch].Count()}/{bands[StormExposureBand.Exposed].Count()}";
        });
        for (int read = 1; read <= 2; read++) // the second read must not turn a failure into a cached answer
            T.Eq(expected, Outcome(() =>
            {
                var exposure = session.ReadCompositeUiSnapshot().Readout.JayWindstorms!.Exposure!;
                return $"{exposure.Stable}/{exposure.Watch}/{exposure.Exposed}";
            }), what + $" wind exposure, read {read}");
    }

    private static IEnumerable<(string What, Func<AnnualTree, AnnualTree> Edit)> Singles(IEnumerable<float> values) =>
        from field in Fields
        from value in values
        select (Invariant(field.Name, value), (Func<AnnualTree, AnnualTree>)(tree => field.Set(tree, value)));

    private static string Invariant(string name, float value) => name + "=" + value.ToString("R", CultureInfo.InvariantCulture);

    internal static void Register()
    {
        T.Add("perf-core damaged trees: every bad value of every tree field gives the original light, ground, competition, exposure and storm step", () =>
        {
            var stand = new Stand();
            // Hillside ground, so the terrain hazard step of the original order runs too.
            var heights = Enumerable.Range(0, 25 * 25).Select(i => 40.0 * Math.Sin(i % 25 / 5.0) + 25.0 * Math.Cos(i / 25 / 4.0)).ToArray();
            var terrain = new WoodlandTerrainEcology(TerrainElevationGrid.Create(0, 0, 2.5, 25, 25, heights));
            var outcomes = new List<string>();

            foreach (var (what, edit) in Singles(SavedValues.Concat(NonFiniteValues)).Prepend(("undamaged", tree => tree)))
            {
                var root = Edit(stand.Root, 0, 3, edit);
                foreach (double gridM in new[] { 2.5, 5.0 })
                {
                    CheckReadouts(stand, root, gridM, $"{what} grid {gridM}");
                    foreach (int seed in new[] { CalmSeed, StormSeed })
                    {
                        outcomes.Add(CheckStep(stand, WithGrid(root, gridM), seed, null, $"{what} grid {gridM}"));
                        CheckStep(stand, WithGrid(root, gridM), seed, terrain, $"{what} grid {gridM} hillside");
                    }
                }
                CheckExposure(stand, root, what);
            }
            // The matrix is only worth something if it really reaches each kind of outcome.
            T.True(outcomes[0].Contains(" draws=1:", StringComparison.Ordinal), "the undamaged calm year makes one draw");
            T.True(outcomes[1].Contains("storms=1", StringComparison.Ordinal), "the undamaged storm year has its storm");
            T.True(outcomes.Any(o => o.StartsWith("InvalidOperationException|", StringComparison.Ordinal)), "an unsafe cell throws");
            T.True(outcomes.Any(o => o.StartsWith("P1Refusal|InvalidTreeInput|", StringComparison.Ordinal)), "an invalid tree refuses");
        });

        T.Add("perf-core damaged trees: every pair of bad values, on one tree and across two trees", () =>
        {
            var stand = new Stand();
            int checkedPairs = 0;
            for (int f = 0; f < Fields.Length; f++)
                for (int g = f; g < Fields.Length; g++)
                    foreach (float v in SavedValues)
                        foreach (float w in SavedValues)
                        {
                            var (first, second) = (Fields[f], Fields[g]);
                            string what = Invariant(first.Name, v) + " and " + Invariant(second.Name, w);
                            // Same tree, then two trees in different racks (the later tree must never report first).
                            var together = Edit(stand.Root, 0, 3, tree => second.Set(first.Set(tree, v), w));
                            var apart = Edit(Edit(stand.Root, 0, 3, tree => first.Set(tree, v)), 1, 5, tree => second.Set(tree, w));
                            if (f != g) CheckStep(stand, together, CalmSeed, null, what + " on one tree");
                            CheckStep(stand, apart, CalmSeed, null, what + " on two trees");
                            // Light and competition are checked on every eighth pair, alternating the grid size; the values are all covered singly above.
                            if (checkedPairs % 8 == 0) CheckReadouts(stand, together, checkedPairs % 16 == 0 ? 2.5 : 5.0, what + " on one tree");
                            if (checkedPairs % 8 == 3) CheckReadouts(stand, apart, checkedPairs % 16 == 3 ? 2.5 : 5.0, what + " on two trees");
                            checkedPairs++;
                        }
            T.Eq(15 * SavedValues.Length * SavedValues.Length, checkedPairs, "every pair was checked");
        });

        T.Add("perf-core damaged saves: a 1e10 m crown still shades the first cell, and a tree at 1e10 m still stops the year with no draw", () =>
        {
            static MultiAreaContinuation Reload(int seed, Func<AnnualTree, AnnualTree> edit)
            {
                var session = NewSession(seed);
                var root = (MultiAreaRoot)PerfCoreEngineTests.RootField.GetValue(session)!;
                T.Eq("MA-A-0001", root.Areas[0].State.Trees[0].TreeId, "the edited tree");
                PerfCoreEngineTests.RootField.SetValue(session, Edit(root, 0, 0, edit));
                var saved = session.CaptureSaveBytes(PerfCoreEngineTests.Fence(session), "damaged", 1);
                return MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(saved.Bytes)).Session;
            }

            var crown = Reload(54, tree => tree with { CrownRadiusM = 1e10f }).ReadCompositeUiSnapshot().Readout.Areas;
            T.Eq(0f, crown[0].Ground[0].LightIndex, "a crown wider than the woodland leaves the first cell dark");
            foreach (var cell in crown.SelectMany(area => area.Ground))
                T.True(cell.ContributingTreeIds.Contains("MA-A-0001"), $"the wide crown shades cell ({cell.Column},{cell.Row})");

            foreach (var edit in new Func<AnnualTree, AnnualTree>[]
                     { tree => tree with { XM = 1e10f }, tree => tree with { XM = 1e10f, DbhCm = 0f } })
            {
                var far = Reload(CalmSeed, edit);
                T.Eq("InvalidOperationException|Sequence contains no elements draws=0:",
                    WithDraws(() => { far.Advance(PerfCoreEngineTests.Fence(far), false); return "advanced"; }), "a tree at 1e10 m");
            }

            // A save cannot carry NaN or infinity at all.
            foreach (float value in NonFiniteValues)
                T.Refuses("SaveInconsistent", () => Reload(CalmSeed, tree => tree with { XM = value }));
        });

        T.Add("perf-core storm refusals: type, code, exact detail and order with several faults at once, all with zero draws", () =>
        {
            var stand = new Stand();
            var root = stand.Root;
            string id3 = root.Areas[0].State.Trees[3].TreeId, id7 = root.Areas[0].State.Trees[7].TreeId, idB = root.Areas[1].State.Trees[2].TreeId;

            Func<MultiAreaRoot, MultiAreaRoot> badGrid = r => WithGrid(r, 3.0);
            Func<MultiAreaRoot, MultiAreaRoot> duplicate = r => Edit(r, 1, 2, tree => tree with { TreeId = id3 });
            Func<MultiAreaRoot, MultiAreaRoot> far = r => Edit(r, 1, 4, tree => tree with { ZM = 1e10f });
            Func<MultiAreaRoot, MultiAreaRoot> badYear = r => r with { EcologicalYear = -1 };
            Func<MultiAreaRoot, MultiAreaRoot> resolved = r => r with { JayWindstorms = r.JayWindstorms! with { LastResolvedStormYear = r.EcologicalYear + 1 } };
            Func<MultiAreaRoot, MultiAreaRoot> badOpening = r => r with
            {
                JayWindstorms = r.JayWindstorms! with { RecentOpenings = new Dictionary<WindOpeningCell, float>
                    { [WindstormStep.CellAt(r.Areas[0].State.Trees[3].XM, r.Areas[0].State.Trees[3].ZM, 2.5)] = float.PositiveInfinity } },
            };
            Func<MultiAreaRoot, MultiAreaRoot> noDbh3 = r => Edit(r, 0, 3, tree => tree with { DbhCm = 0f });
            Func<MultiAreaRoot, MultiAreaRoot> noHeight7 = r => Edit(r, 0, 7, tree => tree with { HeightM = -1f });
            Func<MultiAreaRoot, MultiAreaRoot> noDbhB = r => Edit(r, 1, 2, tree => tree with { DbhCm = float.NaN });
            Func<MultiAreaRoot, MultiAreaRoot> blankId = r => Edit(r, 0, 3, tree => tree with { TreeId = " " });

            const string Grid = "P1Refusal|CanopyGridUnsupported|the light grid is 2.5 m (default) or 5.0 m (Unity parity) only";
            string duplicateId = "P1Refusal|CanopyTreeIdNotUnique|tree IDs must be unique across the woodland: " + id3;
            const string Empty = "InvalidOperationException|Sequence contains no elements";
            const string Year = "P1Refusal|InvalidYear|year must be 1 or later";
            const string Resolved = "P1Refusal|StormYearAlreadyResolved|a storm has already been resolved for this year or a later one";
            const string Invalid = "P1Refusal|InvalidTreeInput|invalid storm input for tree ";

            var cases = new (string What, string Expected, Func<MultiAreaRoot, MultiAreaRoot>[] Faults)[]
            {
                ("unsupported grid", Grid, new[] { badGrid }),
                ("duplicate tree ID", duplicateId, new[] { duplicate }),
                ("far tree", Empty, new[] { far }),
                ("year below 1", Year, new[] { badYear }),
                ("year already resolved", Resolved, new[] { resolved }),
                ("infinite opening", Invalid, new[] { badOpening }),
                ("zero diameter", Invalid + id3, new[] { noDbh3 }),
                ("negative height", Invalid + id7, new[] { noHeight7 }),
                ("NaN diameter", Invalid + idB, new[] { noDbhB }),
                ("blank tree ID", Invalid + " ", new[] { blankId }),
                // Several at once: each fault hides every later one.
                ("every fault", Grid, new[] { noDbh3, noHeight7, resolved, far, duplicate, badGrid }),
                ("all but the grid", duplicateId, new[] { noDbh3, noHeight7, resolved, far, duplicate }),
                ("far tree, resolved year and bad trees", Empty, new[] { noDbh3, noHeight7, resolved, far }),
                ("bad year and bad trees", Year, new[] { noDbh3, noDbhB, badYear }),
                ("bad year also resolved", Year, new[] { badYear, resolved, noHeight7 }),
                ("resolved year and bad trees", Resolved, new[] { noDbh3, noHeight7, resolved }),
                ("three bad trees", Invalid + id3, new[] { noDbhB, noHeight7, noDbh3 }),
                ("two bad trees", Invalid + id7, new[] { noDbhB, noHeight7 }),
            };
            foreach (var (what, expected, faults) in cases)
            {
                var damaged = faults.Aggregate(root, (r, fault) => fault(r));
                foreach (int seed in new[] { CalmSeed, StormSeed })
                {
                    string outcome = CheckStep(stand, damaged, seed, null, what);
                    if (what == "infinite opening")
                        T.True(outcome.StartsWith(expected, StringComparison.Ordinal) && outcome.EndsWith(" draws=0:", StringComparison.Ordinal), what + ": " + outcome);
                    else
                        T.Eq(expected + " draws=0:", outcome, what);
                }
            }
        });
    }
}
