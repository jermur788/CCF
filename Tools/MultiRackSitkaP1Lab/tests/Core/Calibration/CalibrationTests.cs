using System.Globalization;
using System.Text.RegularExpressions;
using SitkaP1.Core.Calibration;
using SitkaP1.Core.Extrapolation;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Calibration.Tests;

/// <summary>
/// The Calibration Workbench diagnostic layer against the live production rules. Every expected value here is computed
/// independently through the same production calls the live game makes, never through the workbench itself.
/// </summary>
internal static class CalibrationTests
{
    private const string R1_78 = "MA-A-0078", R1_85 = "MA-A-0085";

    // The live start, built independently: the tutorial's 'custom' post (site moisture NeutralLegacy) and the Replica (none).
    private static MultiAreaContinuation LiveTutorialStart() => ForestMakerGenerator.CreateSession(
        ScenarioOneStand.ForFreshStart(new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
            40, 40, 2, 25, 1800, Year0RackClearance.StarterSeed, ForestMakerRecipe.ParseSpeciesMix("PureSitka"), 0, 0).RequireValid()),
        MultiAreaModelSelection.Phase2, economy: null, siteMoisture: SiteMoistureSetting.Whole(SiteMoistureClass.NeutralLegacy)).Session;

    // What the live /multi page shows (MultiApi.View.cs / MultiApi.Habitat.cs DisplayCandidates).
    private static MarteloscopeStandAssessment LiveCandidates(MultiAreaSessionView view) =>
        CropCandidateDisplay.Filter(view, MarteloscopeRules.Assess(MultiAreaContinuation.MarteloscopeInputsOf(view)));

    // What the live Extend preview computes (MultiApi.ExtendTreatment.cs RunExtendEngine).
    private static ExtrapolationResult LiveExtend(MultiAreaContinuation session) =>
        ExtrapolationEngine.Build(ExtrapolationSessionAdapter.FromSession(session, "MA-A", new[] { "MA-B" },
            extractionCorridors: ExtractionCorridorReadouts.For(session.GenesisRecipe?.Recipe) ?? Array.Empty<MultiAreaExtractionCorridor>()));

    internal static void Register()
    {
        T.Add("Stand: scenario1-two-rack has 246 living stems and matches the live Scenario 1 start tree for tree", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            var mine = wb.Session.ReadView();
            var live = LiveTutorialStart().ReadView();
            T.Eq(246, mine.Areas.Sum(a => a.Trees.Count(t => t.IsLiving)), "living stems");
            T.Eq("MA-A,MA-B", string.Join(",", mine.Areas.Select(a => a.AreaId)), "racks");
            T.Eq(123, mine.Areas[0].Trees.Count, "rack 1 stems");
            T.Eq(123, mine.Areas[1].Trees.Count, "rack 2 stems");
            T.Eq(live.Experiment.ManifestContentHash, mine.Experiment.ManifestContentHash, "manifest hash");
            for (int a = 0; a < 2; a++)
            {
                var mt = mine.Areas[a].Trees;
                var lt = live.Areas[a].Trees;
                T.Eq(lt.Count, mt.Count, "tree count " + a);
                for (int i = 0; i < mt.Count; i++)
                {
                    T.Eq(lt[i].TreeId, mt[i].TreeId, "ID");
                    T.True(lt[i].XM == mt[i].XM && lt[i].ZM == mt[i].ZM, "position of " + mt[i].TreeId);
                    T.True(lt[i].DbhCm == mt[i].DbhCm && lt[i].HeightM == mt[i].HeightM && lt[i].CrownRadiusM == mt[i].CrownRadiusM,
                        "size of " + mt[i].TreeId);
                    T.Eq(lt[i].AgeYears, mt[i].AgeYears, "age");
                }
            }
            T.Eq(string.Join(";", live.StartingForms!.OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => p.Key + "=" + p.Value)),
                string.Join(";", mine.StartingForms!.OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => p.Key + "=" + p.Value)), "forms");
            // The genesis the existing Scenario 1 stand test pins (tests/Core.Tests/ScenarioOneStandTests.cs).
            var (g, _) = ForestMakerGenerator.CreateSession(ScenarioOneCalibrationStand.Recipe());
            T.Eq("43432de608f893c18e31a5b2d91b4c1a73e03df98db30600105dc2cb6002d192", g.ContentHash, "genesis hash");
            T.Eq(ScenarioOneCalibrationStand.Title, wb.Descriptor.Title, "title");
            T.True(wb.Descriptor.Title.Contains("246 living stems", StringComparison.Ordinal), "title states the real count");
        });

        T.Add("Stand: the recipe equals the tutorial lesson STARTER in 01-reading-releasing.js", () =>
        {
            string js = File.ReadAllText(Path.Combine(LabRoot(), "src/Ui/multi/tutorial/lessons/01-reading-releasing.js"));
            var starter = Regex.Match(js, @"const STARTER = Object\.freeze\(\{(?<body>[^}]*)\}\);").Groups["body"].Value;
            int Num(string key) => int.Parse(Regex.Match(starter, key + @":\s*(\d+)").Groups[1].Value, CultureInfo.InvariantCulture);
            var r = ScenarioOneCalibrationStand.Recipe();
            T.Eq(Num("widthM"), r.WidthM, "width");
            T.Eq(Num("lengthM"), r.LengthM, "length");
            T.Eq(Num("laneCount"), r.LaneCount, "racks");
            T.Eq(Num("startAgeYears"), r.StartAgeYears, "age");
            T.Eq(Num("stemsPerHa"), r.StemsPerHa, "stocking");
            T.Eq(Num("seed"), r.Seed, "seed");
            T.True(starter.Contains("speciesMix: 'PureSitka'", StringComparison.Ordinal) && r.SpeciesMix == ForestMakerSpeciesMix.PureSitka, "pure Sitka");
            T.True(starter.Contains("economyEnabled: false", StringComparison.Ordinal), "Money off");
        });

        T.Add("Verdicts: every living stem's explained Crop/Habitat verdict equals production, fresh and after several marks", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            var habitatTree = wb.Current.Raw.Trees.First(r => r.AreaId == "MA-B" && DefectNotes.IsHabitatStructure(r.DefectNote)).TreeId;
            var steps = new CalibrationMutation?[]
            {
                null,
                new(CalibrationMutationKind.Crop, "R1-85"),
                new(CalibrationMutationKind.PendingFell, "R1-84"),
                new(CalibrationMutationKind.Habitat, habitatTree),
                new(CalibrationMutationKind.Crop, "R2-38"),
                new(CalibrationMutationKind.Habitat, "R1-78"),
                new(CalibrationMutationKind.Clear, "R1-85"),
                new(CalibrationMutationKind.Crop, "R1-92"),
            };
            int checkedStems = 0;
            foreach (var step in steps)
            {
                if (step is not null) wb.EvaluateWithDelta(step);
                var view = wb.Session.ReadView();
                var live = LiveCandidates(view);
                var habitatRoute = wb.Session.ReadMarteloscope(); // the /multi candidates route's own read
                foreach (var row in live.Trees)
                {
                    var e = wb.ExplainTree(row.TreeId);
                    T.Eq(row.IsCropCandidate, e.ProductionCropCandidate, "production crop flag " + row.TreeId);
                    T.Eq(row.IsCropCandidate, e.ExplainedCropCandidate, "explained crop verdict " + row.TreeId);
                    T.Eq(row.IsHabitatCandidate, e.ProductionHabitatCandidate, "production habitat flag " + row.TreeId);
                    T.Eq(row.IsHabitatCandidate, e.ExplainedHabitatCandidate, "explained habitat verdict " + row.TreeId);
                    T.Eq(habitatRoute.Find(row.TreeId)!.IsCropCandidate, row.IsCropCandidate, "two production reads agree " + row.TreeId);
                    T.True(e.CropGates[^1].Key == "verdict" && e.HabitatGates[^1].Key == "verdict", "verdict line last");
                    checkedStems++;
                }
                T.Eq(live.LivingCount, live.Trees.Count, "every living stem checked");
            }
            T.Eq(246 * steps.Length, checkedStems, "stems x states");
        });

        T.Add("R1-78 vs R1-85 (fresh stand): neither is a Crop candidate; the DBH cut decides between them", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            var live = LiveCandidates(wb.Session.ReadView());
            T.True(!live.Find(R1_78)!.IsCropCandidate && !live.Find(R1_85)!.IsCropCandidate, "neither is a live candidate");
            var c = wb.CompareTrees("R1-78", "R1-85");
            T.Eq(R1_78, c.A.Facts.TreeId, "R1-78 resolves to MA-A-0078");
            T.Eq(R1_85, c.B.Facts.TreeId, "R1-85 resolves to MA-A-0085");
            T.Eq("2.33", c.DistanceM.ToString("0.00", CultureInfo.InvariantCulture), "distance");
            T.Eq(20.1f, (float)Math.Round(c.A.Facts.DbhCm, 1), "R1-78 DBH");
            T.Eq(23.2f, (float)Math.Round(c.B.Facts.DbhCm, 1), "R1-85 DBH");
            T.Eq(22.8f, live.CropCandidateMinDbhCm, "cut");
            T.Eq(128, c.A.Facts.DbhRank, "R1-78 rank");
            T.Eq(42, c.B.Facts.DbhRank, "R1-85 rank");
            T.Eq(null, c.Crop.WinnerTreeId, "no winner");
            T.Eq("dbh", c.Crop.DecidingKey, "deciding gate");
            T.Eq(GateOutcome.Fail, c.A.CropGates.Single(g => g.Key == "base").Outcome, "R1-78 fails the base rule");
            T.Eq(GateOutcome.Pass, c.B.CropGates.Single(g => g.Key == "base").Outcome, "R1-85 passes the base rule");
            var pocket = c.B.CropGates.Single(g => g.Key == "pocket");
            T.True(pocket.Outcome == GateOutcome.Fail && pocket.Detail.Contains("R1-92", StringComparison.Ordinal) &&
                pocket.Detail.Contains("Co-dominant", StringComparison.Ordinal), "R1-85 dropped from R1-92's pocket on vigour");
            var production = MarteloscopeRules.AssessWithCropSelection(MultiAreaContinuation.MarteloscopeInputsOf(wb.Session.ReadView())).CropSelection;
            var p = production.Pockets.Single(x => x.DroppedIds.Contains(R1_85));
            T.Eq("MA-A-0092", p.LeaderId, "production pocket leader");
            T.True(!production.BaseEligibleIds.Contains(R1_78) && production.BaseEligibleIds.Contains(R1_85), "production base set");
        });

        T.Add("Marking R1-85 as Crop: the true delta (R1-79, R1-88, R1-92 leave on spacing; R1-78 was never a candidate)", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            var session = wb.Session;
            var before = LiveCandidates(session.ReadView()).CropCandidates.Select(r => r.TreeId).ToHashSet(StringComparer.Ordinal);
            var d = wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, "R1-85"));
            var after = LiveCandidates(session.ReadView()).CropCandidates.Select(r => r.TreeId).ToHashSet(StringComparer.Ordinal);
            string Ids(string set, string change) => string.Join(",", d.Entries.Where(e => e.Set == set && e.Change == change)
                .Select(e => e.TreeId).Order(StringComparer.Ordinal));
            T.Eq(string.Join(",", after.Except(before).Order(StringComparer.Ordinal)), Ids("Crop candidates", "entered"), "entered = live diff");
            T.Eq(string.Join(",", before.Except(after).Order(StringComparer.Ordinal)), Ids("Crop candidates", "left"), "left = live diff");
            T.Eq("MA-A-0082,MA-A-0085", Ids("Crop candidates", "entered"), "entered");
            T.Eq("MA-A-0079,MA-A-0088,MA-A-0092", Ids("Crop candidates", "left"), "left");
            T.True(d.Entries.Where(e => e.Change == "left").All(e => e.Reason.StartsWith("Inside the 5.5 m spacing floor of retained Crop Tree R1-85", StringComparison.Ordinal)),
                "every leaver names R1-85's floor first");
            T.True(d.Entries.All(e => e.TreeId != R1_78), "R1-78 is not in the delta");
            T.Eq(56, d.CropCandidatesBefore, "before");
            T.Eq(55, d.CropCandidatesAfter, "after");
            var e78 = wb.ExplainTree("R1-78");
            var floor = e78.CropGates.Single(g => g.Key == "floor");
            T.True(floor.Outcome == GateOutcome.Fail && floor.Detail.Contains("R1-85 (2.3 m away)", StringComparison.Ordinal), "R1-78 now also inside R1-85's floor");
            var c = wb.CompareTrees("R1-78", "R1-85");
            T.Eq(R1_85, c.Crop.WinnerTreeId, "R1-85 wins after the mark");
            T.Eq("floor", c.Crop.DecidingKey, "spacing floor decides");
        });

        T.Add("Extend: the explanation matches the live Extrapolation output before and after a sample treatment", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            var x0 = wb.ExplainExtendTreatment();
            T.Eq(ExtrapolationStatus.NoCurrentYearTreatment, LiveExtend(wb.Session).Status, "live: no treatment");
            T.Eq("No current-year treatment", x0.Status, "explained: no treatment");
            wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, "R1-85"));
            wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, "R1-25"));
            var d = wb.EvaluateWithDelta(new(CalibrationMutationKind.PendingFell, "R1-84"));
            wb.EvaluateWithDelta(new(CalibrationMutationKind.PendingFell, "R1-24"));
            var live = LiveExtend(wb.Session);
            var x = wb.ExplainExtendTreatment();
            T.Eq(ExtrapolationStatus.Ready, live.Status, "live ready");
            T.Eq("Ready", x.Status, "explained ready");
            var p = live.Targets.Single().Proposal!;
            string Kind(string k) => string.Join(",", x.Proposals.Where(l => l.Kind == k).Select(l => l.TreeId));
            T.Eq(string.Join(",", p.CropTrees.Select(c => c.TreeId)), Kind("Crop"), "crop proposals");
            T.Eq(string.Join(",", p.HabitatTrees.Select(c => c.TreeId)), Kind("Habitat"), "habitat proposals");
            T.Eq(string.Join(",", p.Removals.Select(c => c.TreeId)), Kind("Removal"), "removals");
            T.Eq(string.Join(",", p.Skipped.Select(c => c.TreeId)), Kind("Skipped"), "skipped");
            var profile = live.Profile!;
            string Row(string metric) => x.Pattern.Single(r => r.Metric == metric).Source;
            T.True(Row("Crop Trees kept").StartsWith(profile.CropTreeCount.ToString(CultureInfo.InvariantCulture) + " ", StringComparison.Ordinal), "crop count");
            T.True(Row("Mean Crop Tree spacing").StartsWith(profile.MeanCropSpacingM.ToString("0.0", CultureInfo.InvariantCulture), StringComparison.Ordinal), "spacing");
            T.True(Row("Release radius").StartsWith(profile.ReleaseRadiusM.ToString("0.0", CultureInfo.InvariantCulture), StringComparison.Ordinal), "release radius");
            T.True(Row("Competitors removed").StartsWith(profile.CompetitorRemovalCount.ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal), "competitors");
            T.True(Row("Removed basal-area share").StartsWith((profile.RemovedBasalAreaShare * 100).ToString("0.0", CultureInfo.InvariantCulture), StringComparison.Ordinal), "BA share");
            T.True(x.Comparability.StartsWith(live.Targets.Single().Comparability.Classification switch
            {
                ComparabilityClass.Comparable => "Comparable",
                ComparabilityClass.PartiallyComparable => "Partially",
                _ => "Not",
            }, StringComparison.Ordinal), "comparability");
            T.True(d.ExtendStatusBefore == "No current-year treatment" && d.ExtendStatusAfter == "Ready", "delta reports the status change");
            T.True(d.Entries.Any(e => e.Set == "Extend proposal" && e.Change == "entered"), "delta lists new proposals");
            foreach (var line in x.Proposals) T.True(line.Reason.Length > 20, "every proposal line has a reason");
        });

        T.Add("Catch-up: marks, felling and years done straight on the session (the game page) are reported once each", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            var c = wb.Session;
            MultiAreaFence Fence() { var v = c.ReadView(); return new(v.SessionId, v.Source, v.PlanStateRevision); }
            T.True(wb.CatchUp() is null, "nothing to report on a fresh stand");
            c.MarkCrop(Fence(), "MA-A", R1_85);
            T.Eq("Marked R1-85 as a Crop Tree", wb.CatchUp()!.Action, "mark");
            T.True(wb.CatchUp() is null, "the mark is reported once");
            var e = wb.ExplainTree(R1_85);
            var five = PlayerCompetitionDiagnostics.Measure(MultiAreaProjection.Of(c.ReadView(), c.ReadView().Areas[0]), R1_85).TopFive;
            T.Eq(string.Join(",", five.Select(x => x.TreeId)), string.Join(",", e.TopCompetitors.Select(x => x.TreeId)), "the game's numbered five");
            T.True(e.TopCompetitors.All(x => x.IsBigger == x.DbhCm > e.Facts.DbhCm), "bigger flag");
            c.AddPending(Fence(), "MA-A", five[0].TreeId, "test");
            wb.CatchUp();
            var v = c.Approve(Fence()).View;
            T.True(c.Execute(Fence(), v.Approved!.PlanId, v.Approved.ExecutionKey).RefusalCode is null, "felled");
            T.True(wb.CatchUp()!.Action.StartsWith("Felled R1-", StringComparison.Ordinal), "felling");
            T.Eq(245, wb.Snapshot().LivingCount, "one stem fewer");
            for (int y = 0; y < 4; y++) c.Advance(Fence(), consentToCancelWork: true);
            T.True(wb.CatchUp()!.Action.StartsWith("Moved on 4 years to Year 4", StringComparison.Ordinal), "years");
            var live = LiveCandidates(c.ReadView());
            T.Eq(live.Trees.Count(r => r.IsCropCandidate), wb.Snapshot().CropCandidateCount, "Year 4 candidates equal the live game's");
        });

        T.Add("Isolation: two workbenches never share a session; Reset rebuilds the fresh stand", () =>
        {
            var a = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            var b = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            T.True(!ReferenceEquals(a.Session, b.Session), "different session objects");
            T.True(a.Session.ReadView().SessionId != b.Session.ReadView().SessionId, "different session IDs");
            a.EvaluateWithDelta(new(CalibrationMutationKind.Crop, "R1-85"));
            T.Eq(0, b.Session.ReadView().Areas.Sum(x => x.CropTreeIds.Count), "b untouched");
            T.Eq(1, a.Session.ReadView().Areas.Sum(x => x.CropTreeIds.Count), "a marked");
            var fresh = a.Current.CropCandidateIds;
            var d = a.EvaluateWithDelta(new(CalibrationMutationKind.Reset, null));
            T.Eq(0, a.Session.ReadView().Areas.Sum(x => x.CropTreeIds.Count), "reset clears marks");
            T.Eq(string.Join(",", b.Current.CropCandidateIds), string.Join(",", a.Current.CropCandidateIds), "reset = fresh");
            T.True(d.Action.StartsWith("Reset Stand", StringComparison.Ordinal), "reset action");
            T.True(fresh.Count != a.Current.CropCandidateIds.Count || !fresh.SequenceEqual(a.Current.CropCandidateIds), "reset changed the set back");
        });

        T.Add("Refusals: the engine's own guards apply; nothing changes on a refusal", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            wb.EvaluateWithDelta(new(CalibrationMutationKind.PendingFell, "R1-84"));
            int revision = wb.Session.ReadView().PlanStateRevision;
            T.Refuses("CropAlreadyPlannedForFell", () => wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, "R1-84")));
            T.Refuses("CalibrationNothingToClear", () => wb.EvaluateWithDelta(new(CalibrationMutationKind.Clear, "R1-85")));
            T.Refuses("CalibrationUnknownTree", () => wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, "R9-999")));
            T.Refuses("CalibrationUnknownTree", () => wb.ExplainTree("not-a-tree"));
            T.Refuses("CalibrationCompareSame", () => wb.CompareTrees("R1-78", "MA-A-0078"));
            T.Eq(revision, wb.Session.ReadView().PlanStateRevision, "nothing changed");
            var d = wb.EvaluateWithDelta(new(CalibrationMutationKind.Clear, "R1-84"));
            T.True(d.Action.Contains("pending Fell", StringComparison.Ordinal), "clear removes the Fell order");
        });

        T.Add("Catalog: pluggable descriptors; a second stand works with no workbench change", () =>
        {
            var catalog = CalibrationStandCatalog.Default();
            T.Eq(2, catalog.Stands.Count, "phase 2 registers two stands");
            T.Eq(ScenarioOneCalibrationStand.Id, catalog.Stands[0].Id, "id");
            T.Eq(ScenarioTwoCalibrationStand.Id, catalog.Stands[1].Id, "second stand id");
            T.Eq(null, catalog.Find("nope"), "unknown");
            T.Refuses("CalibrationStandDuplicate", () => _ = new CalibrationStandCatalog(new[] { ScenarioOneCalibrationStand.Descriptor, ScenarioOneCalibrationStand.Descriptor }));
            var other = new CalibrationStandDescriptor("test-ma1", "MA-1 test stand", "Built-in MA-1", () =>
            {
                var experiment = MultiAreaGenerator.Generate();
                return new CalibrationStandBuild(new MultiAreaContinuation(experiment, MultiAreaModelSelection.Phase2), null,
                    Array.Empty<MultiAreaExtractionCorridor>(), experiment);
            });
            var two = new CalibrationStandCatalog(new[] { ScenarioOneCalibrationStand.Descriptor, other });
            var wb = CalibrationWorkbench.Load(two.Find("test-ma1")!);
            var live = LiveCandidates(wb.Session.ReadView());
            foreach (var row in live.Trees.Take(60))
                T.Eq(row.IsCropCandidate, wb.ExplainTree(row.TreeId).ExplainedCropCandidate, "other stand verdict " + row.TreeId);
            T.True(wb.Snapshot().Trees.Count == live.LivingCount, "snapshot covers every living tree");
        });

        T.Add("Labels and snapshot: R1-78 <-> MA-A-0078; rings come from production; the extraction rack strip is drawn", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            T.Eq("MA-A-0078", wb.Current.Resolve("r1-78"), "label resolves");
            T.Eq("R2-38", wb.Current.Label("MA-B-0038"), "label of rack 2");
            var snap = wb.Snapshot();
            var live = LiveCandidates(wb.Session.ReadView());
            T.Eq(246, snap.LivingCount, "living");
            T.Eq(live.CropCandidates.Count, snap.Trees.Count(t => t.CropCandidate), "crop rings");
            T.Eq(live.HabitatCandidates.Count, snap.Trees.Count(t => t.HabitatCandidate), "habitat rings");
            T.Eq(1, snap.ExtractionRacks.Count, "one cleared extraction rack");
            T.Eq("18.0-22.0", snap.ExtractionRacks[0].WestXM.ToString("0.0", CultureInfo.InvariantCulture) + "-" +
                snap.ExtractionRacks[0].EastXM.ToString("0.0", CultureInfo.InvariantCulture), "strip X = 18-22 m");
            T.True(snap.Trees.All(t => t.CrownRadiusM > 0), "real crown radii");
        });

        T.Add("Diagnostics: stronger-neighbour map and competitor links agree with production reads", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);
            var sel = wb.Current.CropSelection;
            T.True(sel.StrongerNeighbourIds.Count > 0, "some stems have a stronger neighbour");
            foreach (var (weak, strong) in sel.StrongerNeighbourIds)
            {
                T.True(!sel.IsCandidate(weak), "a stem with a stronger neighbour is never a candidate: " + weak);
                var s = wb.Current.CropStem(strong);
                T.True(s.Quality == TimberQualityClass.ClassA && s.Vigor is CrownVigor.Dominant or CrownVigor.CoDominant, "neighbour is clean and vigorous");
                T.True(wb.Current.Distance(weak, strong) <= CropCandidateSpacingCalibration.LocalRadiusM, "within the local radius");
            }
            var view = wb.Session.ReadView();
            var e = wb.ExplainTree("R1-78");
            foreach (var link in e.CompetitorOf)
            {
                var report = PlayerCompetitionDiagnostics.Measure(MultiAreaProjection.Of(view, view.Areas[0]), link.CropTreeId);
                var n = report.Neighbours.Single(x => x.TreeId == R1_78);
                T.Eq(n.SharePercent, link.SharePercent, "share");
                T.Eq(n.Strength, link.Strength, "strength");
            }
        });
    }

    private static string LabRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "MultiRackSitkaP1Lab.sln"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("lab root not found");
    }
}
