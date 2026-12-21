using System.Text.Json;
using SitkaP1.Core;
using SitkaP1.Core.Extrapolation;
using SitkaP1.Core.SpeciesWave2;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Sample-Rack Treatment Extrapolation, Part 1 (pure engine). The Scenario 1 starter stand (40 x 40 m, 2 racks, pure Sitka,
/// age 25, 1800 stems/ha, seed 20261130) is the first test bed: Rack 1 (MA-A) is the sample, Rack 2 (MA-B) the target.
/// The sample treatment below is chosen by fixed test rules from the session's own trees, never by the engine under test.
/// </summary>
internal static class ExtrapolationTests
{
    private const string Rack1 = "MA-A";
    private const string Rack2 = "MA-B";
    private const string SampleReason = "Rack 1 sample release";

    private static readonly JsonSerializerOptions Json = new();

    // The exact Scenario 1 tutorial starter recipe (01-reading-releasing.js); CreateSession opts it into the cleared rack strip.
    private static ForestMakerRecipe Starter() => new(
        GeneratorId: ForestMakerBounds.GeneratorId,
        GeneratorVersion: ForestMakerBounds.GeneratorVersion,
        PresetId: null,
        WidthM: 40,
        LengthM: 40,
        LaneCount: 2,
        StartAgeYears: 25,
        StemsPerHa: 1_800,
        Seed: 20261130,
        SpeciesMix: ForestMakerSpeciesMix.PureSitka,
        OakPercent: 0,
        BeechPercent: 0);

    private static MultiAreaContinuation StarterSession() => ForestMakerGenerator.CreateSession(Starter()).Session;

    private static string Ser<TV>(TV value) => JsonSerializer.Serialize(value, Json);

    private static ExtrapolationResult Run(MultiAreaContinuation session, params string[] targets) =>
        ExtrapolationEngine.Build(ExtrapolationSessionAdapter.FromSession(session, Rack1, targets.Length == 0 ? new[] { Rack2 } : targets));

    /// <summary>
    /// Test-only sample treatment in one rack: <paramref name="crops"/> Crop Trees picked greedily by DBH (then TreeId) at
    /// least 8 m apart; for each, its <paramref name="competitorsPerCrop"/> strongest neighbours (DBH / distance) within 4 m
    /// go on the Work Plan as pending Fells; with <paramref name="habitat"/>, the remaining tree farthest from every Crop Tree
    /// is marked as a Habitat Tree. Returns the Crop Tree IDs and the pending IDs.
    /// </summary>
    private static (string[] Crops, string[] Pending) MarkSample(MultiAreaContinuation c, string areaId, int crops,
        int competitorsPerCrop, bool habitat)
    {
        var v = c.ReadView();
        var trees = v.Areas.Single(a => a.AreaId == areaId).Trees.Where(t => t.IsLiving).ToArray();
        var cropList = new List<AnnualTree>();
        foreach (var t in trees.OrderByDescending(t => t.DbhCm).ThenBy(t => t.TreeId, StringComparer.Ordinal))
        {
            if (cropList.Count == crops) break;
            if (cropList.All(o => Dist(o, t) >= 8.0)) cropList.Add(t);
        }
        foreach (var crop in cropList) v = c.MarkCrop(Fence(v), areaId, crop.TreeId).View;
        var pending = new List<string>();
        foreach (var crop in cropList)
        {
            var rivals = trees.Where(t => cropList.All(o => o.TreeId != t.TreeId) && !pending.Contains(t.TreeId))
                .Select(t => (Tree: t, D: Dist(crop, t))).Where(e => e.D > 0 && e.D <= 4.0)
                .OrderByDescending(e => e.Tree.DbhCm / e.D).ThenBy(e => e.Tree.TreeId, StringComparer.Ordinal)
                .Take(competitorsPerCrop).ToArray();
            foreach (var (tree, _) in rivals)
            {
                v = c.AddPending(Fence(v), areaId, tree.TreeId, SampleReason).View;
                pending.Add(tree.TreeId);
            }
        }
        if (habitat)
        {
            var h = trees.Where(t => cropList.All(o => o.TreeId != t.TreeId) && !pending.Contains(t.TreeId))
                .OrderByDescending(t => cropList.Min(o => Dist(o, t))).ThenBy(t => t.TreeId, StringComparer.Ordinal).First();
            c.MarkHabitat(Fence(v), areaId, h.TreeId);
        }
        return (cropList.Select(t => t.TreeId).ToArray(), pending.ToArray());
    }

    private static double Dist(AnnualTree a, AnnualTree b) =>
        Math.Sqrt((a.XM - b.XM) * (double)(a.XM - b.XM) + (a.ZM - b.ZM) * (double)(a.ZM - b.ZM));

    /// <summary>Every invariant a proposal must keep, whatever the fixture.</summary>
    private static void RequireSafeProposal(ExtrapolationProposal p, ExtrapolationAreaSnapshot target, SampleTreatmentProfile profile)
    {
        var byId = target.Stems.ToDictionary(s => s.TreeId, StringComparer.Ordinal);
        var ids = p.CropTrees.Select(x => x.TreeId).Concat(p.HabitatTrees.Select(x => x.TreeId))
            .Concat(p.Removals.Select(x => x.TreeId)).ToArray();
        T.Eq(ids.Length, ids.Distinct(StringComparer.Ordinal).Count(), "no tree is proposed twice");
        foreach (var id in ids)
        {
            T.True(byId.TryGetValue(id, out var stem), id + " is a stem of the target rack");
            T.True(stem!.State == ExtrapolationStemState.Living && stem.PruneOrder == ExtrapolationPruneOrder.None &&
                    !stem.IsCropMark && !stem.IsHabitatMark && !stem.InExtractionCorridor,
                id + " was free (living, no Fell or Prune order, unmarked, outside corridors)");
        }
        T.True(p.Protected.All(x => !ids.Contains(x.TreeId, StringComparer.Ordinal)), "no protected stem is proposed");
        T.True(p.Summary.ProjectedBasalAreaRemovalShare <= ExtrapolationCalibration.BasalAreaRemovalCap + 1e-12,
            "projected basal-area removal never exceeds the 40% safeguard");
        T.True(p.Summary.ProjectedBasalAreaRemovalShare <= p.Summary.RemovalCeilingShare + 1e-12, "projection within the ceiling");
        T.True(target.Stems.Count(s => s.State == ExtrapolationStemState.Living) - p.Removals.Count >= 1, "never clearfells");
        T.True(p.Removals.Select((r, i) => r.Priority == i).All(ok => ok), "removal priorities are contiguous selection order");
        foreach (var r in p.Removals.Where(r => r.Kind == RemovalKind.CompetitorRelease))
            T.True(r.DistanceM is double d && d <= profile.ReleaseRadiusM, r.TreeId + " lies inside the release radius");
        double min = profile.MeanCropSpacingM * ExtrapolationCalibration.CropSpacingMinimumFactor;
        var cropStems = target.Stems.Where(s => s.IsCropMark && s.IsStanding)
            .Concat(p.CropTrees.Select(x => byId[x.TreeId])).ToArray();
        for (int i = 0; i < cropStems.Length; i++)
            for (int j = i + 1; j < cropStems.Length; j++)
                T.True(RackMeasures.Distance(cropStems[i], cropStems[j]) >= min, "Crop Trees keep the sample spacing");
    }

    internal static void Register()
    {
        T.Add("extrapolation: Scenario 1 before felling — Rack 1 sample gives deterministic, safe Rack 2 proposals", () =>
        {
            var c = StarterSession();
            var (crops, pending) = MarkSample(c, Rack1, crops: 4, competitorsPerCrop: 2, habitat: true);
            T.Eq(4, crops.Length, "four sample Crop Trees");
            T.Eq(8, pending.Length, "eight sample competitors");
            var rootBefore = Root(c);
            var input = ExtrapolationSessionAdapter.FromSession(c, Rack1, new[] { Rack2 });
            var result = ExtrapolationEngine.Build(input);
            T.True(ReferenceEquals(rootBefore, Root(c)), "reading and extrapolating never changes the session root");

            T.Eq(ExtrapolationStatus.Ready, result.Status, "a current-year sample exists");
            var profile = result.Profile!;
            T.Eq(SampleTreatmentWindow.BeforeFelling, profile.Window, "read before felling");
            T.Eq(126, profile.PreCut.PreCutStemCount, "Rack 1 pre-cut stand is the whole living rack");
            T.Eq(4, profile.CropTreeCount, "Crop Trees read");
            T.Eq(1, profile.HabitatTreeCount, "Habitat Tree read");
            T.Eq(8, profile.CompetitorRemovalCount, "every pending Fell is a competitor within 8 m of a Crop Tree");
            T.Eq(0, profile.GeneralRemovalCount, "no general removals in this sample");
            T.Eq(2.0, profile.MeanCompetitorsRemovedPerCrop, "two competitors per Crop Tree");
            T.True(profile.ReleaseRadiusM > 0 && profile.ReleaseRadiusM <= 4.0, "release radius read from the sample (<= 4 m)");
            T.True(profile.MeanCropSpacingM >= 8.0, "sample Crop Trees are at least 8 m apart");
            T.Eq(ThinningTendency.Crown, profile.Tendency, "strongest rivals removed: B < 1 (crown thinning)");
            T.True(profile.BRatio < 1.0, "B-ratio below 1");
            T.True(!profile.SourceExceededCap && profile.TargetBasalAreaRemovalShare < 0.40, "sample stays under 40%");

            var target = result.Targets.Single();
            T.Eq(Rack2, target.Comparability.TargetAreaId, "Rack 2 assessed");
            T.Eq(ComparabilityClass.Comparable, target.Comparability.Classification,
                "Rack 2 is comparable: " + string.Join("; ", target.Comparability.Warnings.Concat(target.Comparability.Reasons).Select(f => f.Message)));
            var p = target.Proposal!;
            T.Eq(4, p.CropTrees.Count, "four proposed Crop Trees (50/ha x 0.08 ha)");
            T.Eq(0, p.HabitatTrees.Count, "no eligible structure on the legacy starter");
            T.Eq(1, p.Summary.HabitatShortfall, "legacy shortfall");
            T.Eq(8, p.Removals.Count, "eight competitor releases");
            T.True(p.Removals.All(r => r.Kind == RemovalKind.CompetitorRelease), "all removals release a proposed Crop Tree");
            T.True(p.Removals.GroupBy(r => r.ReleasedCropTreeId).All(g => g.Count() == 2), "two competitors per proposed Crop Tree");
            T.True(p.Summary.ProjectedBasalAreaRemovalShare > 0 && !p.Summary.BasalAreaCapBound, "within the cap; cap did not bind");
            T.Eq(0, p.Protected.Count, "Rack 2 has nothing marked or scheduled");
            RequireSafeProposal(p, input.AreaOf(Rack2), profile);
            T.Eq(Ser(result), Ser(Run(c)), "a repeated run is identical");
        });

        T.Add("extrapolation: Scenario 1 after same-year felling — reconstructed pre-cut sample matches the before-felling one", () =>
        {
            var c = StarterSession();
            MarkSample(c, Rack1, crops: 4, competitorsPerCrop: 2, habitat: true);
            var before = Run(c);
            var executed = Phase2Support.ApproveAndExecute(c);
            T.True(executed.Execution is not null && executed.View.Source.EcologicalYear == 0, "Rack 1 work executed in Year 0");
            T.Eq(118, executed.View.Areas.Single(a => a.AreaId == Rack1).Trees.Count(t => t.IsLiving), "eight Rack 1 stems felled");

            var after = Run(c);
            T.Eq(ExtrapolationStatus.Ready, after.Status, "same-year fellings are a current-year treatment");
            T.Eq(SampleTreatmentWindow.AfterFelling, after.Profile!.Window, "read after felling");
            T.Eq(126, after.Profile.PreCut.PreCutStemCount, "pre-cut stand reconstructed (118 living + 8 felled)");
            T.Eq(Ser(before.Profile! with { Window = SampleTreatmentWindow.AfterFelling }), Ser(after.Profile),
                "the reconstructed pre-cut profile equals the before-felling profile");
            T.Eq(ComparabilityClass.Comparable, after.Targets.Single().Comparability.Classification, "Rack 2 still comparable");
            T.Eq(Ser(before.Targets), Ser(after.Targets), "Rack 2 proposals are the same before and after Rack 1 is felled");
        });

        T.Add("extrapolation: year advance — Year 0 cuts are not extrapolated in Year 1", () =>
        {
            var c = StarterSession();
            var (crops, _) = MarkSample(c, Rack1, crops: 4, competitorsPerCrop: 2, habitat: false);
            Phase2Support.ApproveAndExecute(c);
            var v = c.ReadView();
            c.Advance(Fence(v), consentToCancelWork: false);
            v = c.ReadView();
            T.Eq(1, v.Source.EcologicalYear, "now Year 1");
            T.Eq(crops.Length, v.Areas.Single(a => a.AreaId == Rack1).CropTreeIds.Count, "Crop marks persist into Year 1");

            var result = Run(c);
            T.Eq(ExtrapolationStatus.NoCurrentYearTreatment, result.Status, "no current-year treatment in Year 1");
            T.Eq("No current-year treatment in source rack to extrapolate", result.StatusMessage, "explicit status message");
            T.True(result.Profile is null && result.Targets.Count == 0, "no profile, no target, no proposal (no fall-back to Year 0)");
            T.Eq(1, result.EcologicalYear, "reported for Year 1");
        });

        T.Add("extrapolation: only a previous year's executed Fell in this rack enables existing Crop Tree releases", () =>
        {
            var c = StarterSession();
            ExtrapolationAreaSnapshot Rack(string id) =>
                ExtrapolationSessionAdapter.FromSession(c, Rack1, new[] { Rack2 }).AreaOf(id);
            T.True(!Rack(Rack2).HasEarlierFell, "genesis extraction clearance is not thinning");
            var v = c.ReadView();
            var cut = v.Areas.Single(a => a.AreaId == Rack1).Trees.First(t => t.IsLiving);
            c.AddPending(Fence(v), Rack1, cut.TreeId, SampleReason);
            Phase2Support.ApproveAndExecute(c);
            T.True(!Rack(Rack1).HasEarlierFell, "same-year execution does not count");
            c.Advance(Fence(c.ReadView()), consentToCancelWork: false);
            T.True(Rack(Rack1).HasEarlierFell && !Rack(Rack2).HasEarlierFell, "only the executed rack has history");
            T.Eq(0, c.ReadView().Areas.Single(a => a.AreaId == Rack1).Trees.Single(t => t.TreeId == cut.TreeId)
                .Death!.EcologicalYear, "the felled stem retains its year");

            MarkSample(c, Rack1, crops: 1, competitorsPerCrop: 2, habitat: false);
            MarkSample(c, Rack2, crops: 1, competitorsPerCrop: 0, habitat: false);
            v = c.ReadView();
            var target = v.Areas.Single(a => a.AreaId == Rack2);
            var victim = target.Trees.First(t => t.IsLiving && !target.CropTreeIds.Contains(t.TreeId));
            foreach (string cause in new[] { LifeStates.DensitySuppression, NaturalProcesses.StormAdapter.WindthrowCause })
            {
                var loss = victim with { Death = new AnnualDeath(victim.TreeId, 0, cause, "hazard") };
                var damaged = target with { Trees = target.Trees.Select(t => t == victim ? loss : t).ToArray() };
                var view = v with { Areas = v.Areas.Select(a => a.AreaId == Rack2 ? damaged : a).ToArray() };
                var input = ExtrapolationSessionAdapter.FromView(view, c.ReadStage4View(), c.ReadPhase2View().TreeSpecies,
                    c.ReadSiteMoisture(), null, null, Rack1, new[] { Rack2 });
                T.True(!input.AreaOf(Rack2).HasEarlierFell, cause + " alone is not thinning");
                var result = ExtrapolationEngine.Build(input);
                T.Eq(2, result.Profile!.CompetitorRemovalCount, "sample has rivals");
                T.Eq(0, result.Targets.Single().Proposal!.Removals.Count, "first thinning leaves the manual Crop Tree alone");
            }
        });

        T.Add("extrapolation: later releases and general cuts share this year's budget without stacking on repeat", () =>
        {
            // Two centres 4 m apart. Stem 02 is in both 2 m circles. The sample takes four rivals and two distant stems.
            double[] x = { 0, 4, 2, 1, 3, 5, -0.5, 4.5, 3.5, -1.5 };
            ExtrapolationAreaSnapshot Rack(string id, ExtrapolationStemState state)
            {
                var stems = Enumerable.Range(0, 30).Select(i => new ExtrapolationStem(id + i.ToString("D2"),
                    i < x.Length ? x[i] : 2 * i, 0, 20, 15, Phase2Species.SitkaId, SiteMoistureClass.NeutralLegacy,
                    i is 2 or 10 ? state : ExtrapolationStemState.Living, i is 0 or 1, i == 6, i == 7)
                {
                    PruneOrder = i == 8 ? ExtrapolationPruneOrder.Pending : ExtrapolationPruneOrder.None,
                }).ToArray();
                return new ExtrapolationAreaSnapshot(id, 0.03, stems) { HasEarlierFell = true };
            }
            var sample = Rack("S", ExtrapolationStemState.PendingFell);
            ExtrapolationResult Preview(ExtrapolationAreaSnapshot target, bool heavy = false)
            {
                var source = sample with { Stems = sample.Stems.Select((stem, i) =>
                    i is 3 or 4 or 5 or 11 || (heavy && i >= 12)
                        ? stem with { State = ExtrapolationStemState.PendingFell } : stem).ToArray() };
                return ExtrapolationEngine.Build(new ExtrapolationInput(5, "S", new[] { "T" }, new[] { source, target }));
            }

            foreach (var state in new[] { ExtrapolationStemState.PendingFell, ExtrapolationStemState.ApprovedFell,
                         ExtrapolationStemState.FelledThisYear })
            {
                var target = Rack("T", state);
                var result = Preview(target);
                var p = result.Targets.Single().Proposal!;
                RequireSafeProposal(p, target, result.Profile!);
                T.Eq(0, p.CropTrees.Count + p.HabitatTrees.Count, "existing marks kept");
                T.Eq(1, p.Removals.Count(r => r.ReleasedCropTreeId == "T00"), state + " shared cut credited to first centre");
                T.Eq(2, p.Removals.Count(r => r.ReleasedCropTreeId == "T01"), "second centre still needs two");
                T.Eq(1, p.Removals.Count(r => r.Kind == RemovalKind.GeneralThinning), "one general cut outstanding");
                T.True(Math.Abs(p.Summary.ProjectedBasalAreaRemovalShare - 6.0 / 30) < 1e-12, "counts all six cuts");
                var staged = target with { Stems = target.Stems.Select(stem => p.Removals.Any(r => r.TreeId == stem.TreeId)
                    ? stem with { State = state } : stem).ToArray() };
                T.Eq(0, Preview(staged).Targets.Single().Proposal!.Removals.Count, "both quotas met on repeat");

                var heavy = Preview(target, heavy: true);
                var limited = heavy.Targets.Single().Proposal!;
                RequireSafeProposal(limited, target, heavy.Profile!);
                T.True(limited.Summary.BasalAreaCapBound && limited.Removals.Count <= 10,
                    state + " two existing cuts leave room for at most ten more under 40%");
            }
        });

        T.Add("extrapolation: Sitka sample pointed at a mixed-broadleaf rack is Not Comparable with zero cuts", () =>
        {
            var (experiment, options, _) = MultiAreaDemoExperiments.CreateMixedDemo();
            var c = Phase2Support.Phase2Session(experiment, null, options);
            MarkSample(c, Rack1, crops: 2, competitorsPerCrop: 2, habitat: false);
            var rootBefore = Root(c);
            var result = Run(c);
            T.True(ReferenceEquals(rootBefore, Root(c)), "session unchanged");
            T.Eq(ExtrapolationStatus.Ready, result.Status, "the Sitka sample exists");
            T.True(result.Profile!.PreCut.ConiferBasalAreaShare == 1.0, "sample rack is pure Sitka");
            var target = result.Targets.Single();
            T.Eq(ComparabilityClass.NotComparable, target.Comparability.Classification, "mixed broadleaf target refused");
            T.True(target.Comparability.TargetPreCut.ConiferBasalAreaShare < 0.5, "target is broadleaf-dominated");
            T.True(target.Comparability.Reasons.Any(r => r.Code == "SpeciesGroupMismatch" && r.Message.Contains("broadleaf", StringComparison.Ordinal)),
                "plain-English species reason");
            T.True(target.Proposal is null, "no proposal");
            T.Eq(0, target.ProposedCutCount, "zero proposed cuts");
        });

        T.Add("extrapolation: any number of racks — density, moisture and ordering verdicts from a neutral input", () =>
        {
            // Five synthetic 20 x 20 m Sitka racks. The sample and three targets are 2 m grids (2,500 stems/ha); one target is a
            // 4 m grid (625 stems/ha). Moisture: sample FreshMoistMineral; damp is one class wetter; wet is two classes wetter.
            static ExtrapolationAreaSnapshot Rack(string id, double gridM, SiteMoistureClass moisture, Func<int, ExtrapolationStemState>? state = null,
                Func<int, bool>? crop = null)
            {
                var stems = new List<ExtrapolationStem>();
                int i = 0;
                for (double z = gridM / 2; z < 20; z += gridM)
                    for (double x = gridM / 2; x < 20; x += gridM, i++)
                        stems.Add(new ExtrapolationStem(id + "-" + i.ToString("D3"), x, z, 18 + (i * 7 % 11), 15, Phase2Species.SitkaId,
                            moisture, state?.Invoke(i) ?? ExtrapolationStemState.Living, crop?.Invoke(i) ?? false, false, false));
                return new ExtrapolationAreaSnapshot(id, 0.04, stems.OrderBy(s => s.TreeId, StringComparer.Ordinal).ToArray());
            }
            // Sample: Crop Trees at stems 22 and 77 (about 14 m apart); their strongest close neighbours are pending Fells.
            var sample = Rack("S", 2, SiteMoistureClass.FreshMoistMineral,
                state: i => i is 21 or 23 or 12 or 76 or 78 or 67 ? ExtrapolationStemState.PendingFell : ExtrapolationStemState.Living,
                crop: i => i is 22 or 77);
            var input = new ExtrapolationInput(3, "S", new[] { "T-wet", "T-same", "T-damp", "T-sparse" }, new[]
            {
                sample,
                Rack("T-same", 2, SiteMoistureClass.FreshMoistMineral),
                Rack("T-damp", 2, SiteMoistureClass.SeasonallyWetAerated),
                Rack("T-wet", 2, SiteMoistureClass.WetMovingAlluvial),
                Rack("T-sparse", 4, SiteMoistureClass.FreshMoistMineral),
            });
            var result = ExtrapolationEngine.Build(input);
            T.Eq("T-damp,T-same,T-sparse,T-wet", string.Join(",", result.Targets.Select(t => t.Comparability.TargetAreaId)),
                "targets reported in ordinal order whatever order they were requested in");
            var byId = result.Targets.ToDictionary(t => t.Comparability.TargetAreaId);
            T.Eq(ComparabilityClass.Comparable, byId["T-same"].Comparability.Classification, "identical rack comparable");
            T.True(byId["T-same"].ProposedCutCount > 0, "comparable rack gets proposed cuts");
            T.Eq(ComparabilityClass.PartiallyComparable, byId["T-damp"].Comparability.Classification, "one moisture class apart: partial");
            T.Eq("MoistureDiffers", byId["T-damp"].Comparability.Warnings.Single().Code, "exactly one stated warning");
            T.Eq("MoistureDiffers", byId["T-damp"].Proposal!.CarriedWarnings.Single().Code, "the proposal carries that warning");
            T.Eq(ComparabilityClass.NotComparable, byId["T-wet"].Comparability.Classification, "two classes apart: not comparable");
            T.Eq("MoistureMajorMismatch", byId["T-wet"].Comparability.Reasons.Single().Code, "major wet/dry mismatch reason");
            T.Eq(ComparabilityClass.NotComparable, byId["T-sparse"].Comparability.Classification, "a quarter of the stocking: not comparable");
            T.Eq("StockingTooDifferent", byId["T-sparse"].Comparability.Reasons.Single().Code, "stocking reason");
            T.Eq(0, byId["T-wet"].ProposedCutCount + byId["T-sparse"].ProposedCutCount, "Not Comparable racks get zero cuts");
            foreach (var t in result.Targets.Where(t => t.Proposal is not null))
                RequireSafeProposal(t.Proposal!, input.AreaOf(t.Comparability.TargetAreaId), result.Profile!);
            var reordered = input with { TargetAreaIds = new[] { "T-sparse", "T-damp", "T-same", "T-wet" }, Areas = input.Areas.Reverse().ToArray() };
            T.Eq(Ser(result), Ser(ExtrapolationEngine.Build(reordered)), "request order never changes the result");
        });

        T.Add("extrapolation: a stem in two Crop Trees' release neighbourhoods is proposed once", () =>
        {
            // Two 20 x 20 m racks with the same 2 m grid. Every stem is 20 cm except stems 22 and 24 (30 cm, 4 m apart) and
            // stem 23 between them (25 cm). The sample marks 22 and 24 as Crop Trees and fells 23, 12 and 14, so in the
            // identical target both proposed Crop Trees rank stem 23 as their strongest rival.
            static ExtrapolationAreaSnapshot Rack(string id, bool sample)
            {
                var stems = new List<ExtrapolationStem>();
                for (int i = 0; i < 100; i++)
                {
                    double dbh = i is 22 or 24 ? 30 : i == 23 ? 25 : 20;
                    var state = sample && i is 23 or 12 or 14 ? ExtrapolationStemState.PendingFell : ExtrapolationStemState.Living;
                    stems.Add(new ExtrapolationStem(id + "-" + i.ToString("D3"), 1 + 2 * (i % 10), 1 + 2 * (i / 10), dbh, 15,
                        Phase2Species.SitkaId, SiteMoistureClass.NeutralLegacy, sample ? state : ExtrapolationStemState.Living,
                        sample && i is 22 or 24, false, false));
                }
                return new ExtrapolationAreaSnapshot(id, 0.04, stems);
            }
            var input = new ExtrapolationInput(0, "S", new[] { "T" }, new[] { Rack("S", true), Rack("T", false) });
            var result = ExtrapolationEngine.Build(input);
            T.Eq(1.5, result.Profile!.MeanCompetitorsRemovedPerCrop, "three competitors for two Crop Trees");
            var p = result.Targets.Single().Proposal!;
            T.Eq("T-022,T-024", string.Join(",", p.CropTrees.Select(x => x.TreeId)), "both large stems proposed as Crop Trees");
            T.Eq(1, p.Summary.DeduplicatedNeighbourCount, "the shared rival was met twice and counted once");
            T.Eq(1, p.Removals.Count(r => r.TreeId == "T-023"), "the shared rival is proposed once");
            T.Eq("T-022", p.Removals.Single(r => r.TreeId == "T-023").ReleasedCropTreeId, "credited to the first Crop Tree");
            T.Eq(3, p.Removals.Count, "the second Crop Tree takes its next rival instead (total = round(2 x 1.5))");
            RequireSafeProposal(p, input.AreaOf("T"), result.Profile);
        });

        T.Add("extrapolation: manual Rack 2 marks and orders are protected; runs are bit-identical", () =>
        {
            // Pending variant: the player's own Crop, Habitat and pending Fell in Rack 2 are chosen where the engine would
            // otherwise act (the largest Rack 2 tree and its strongest neighbours).
            var c = StarterSession();
            MarkSample(c, Rack1, crops: 4, competitorsPerCrop: 2, habitat: true);
            var v = c.ReadView();
            var rack2 = v.Areas.Single(a => a.AreaId == Rack2).Trees.Where(t => t.IsLiving).ToArray();
            var playerCrop = rack2.OrderByDescending(t => t.DbhCm).ThenBy(t => t.TreeId, StringComparer.Ordinal).First();
            var near = rack2.Where(t => t.TreeId != playerCrop.TreeId)
                .OrderByDescending(t => t.DbhCm / Dist(playerCrop, t)).ThenBy(t => t.TreeId, StringComparer.Ordinal).Take(2).ToArray();
            v = c.MarkCrop(Fence(v), Rack2, playerCrop.TreeId).View;
            v = c.MarkHabitat(Fence(v), Rack2, near[0].TreeId).View;
            v = c.AddPending(Fence(v), Rack2, near[1].TreeId, "player's own Rack 2 choice").View;

            var rootBefore = Root(c);
            var first = Run(c);
            var second = Run(c);
            var third = Run(c);
            T.True(ReferenceEquals(rootBefore, Root(c)), "three runs never change the session");
            T.Eq(Ser(first), Ser(second), "second run bit-identical");
            T.Eq(Ser(first), Ser(third), "third run bit-identical");

            var target = first.Targets.Single();
            T.Eq(ComparabilityClass.PartiallyComparable, target.Comparability.Classification, "already-treated target is partial");
            T.Eq("TargetAlreadyTreated", target.Comparability.Warnings.Single().Code, "the one stated warning");
            var p = target.Proposal!;
            T.Eq("PlayerCropMark,PlayerHabitatMark,PendingFell",
                string.Join(",", new[] { playerCrop.TreeId, near[0].TreeId, near[1].TreeId }
                    .Select(id => p.Protected.Single(x => x.TreeId == id).Reason)), "each manual choice protected with its reason");
            T.Eq(3, p.CropTrees.Count, "the player's Crop Tree counts toward the four, so three are proposed");
            var input = ExtrapolationSessionAdapter.FromSession(c, Rack1, new[] { Rack2 });
            RequireSafeProposal(p, input.AreaOf(Rack2), first.Profile!);
            var view = c.ReadView();
            T.Eq(1, view.Areas.Single(a => a.AreaId == Rack2).CropTreeIds.Count, "Rack 2 Crop marks untouched");
            T.Eq(1, view.Areas.Single(a => a.AreaId == Rack2).HabitatTreeIds.Count, "Rack 2 Habitat marks untouched");
            T.Eq(9, view.Pending.Count, "Work Plan untouched (8 sample + 1 player order); nothing auto-approved");
            T.True(view.Approved is null, "nothing approved");

            // Approved variant: approving the plan turns the player's Rack 2 order into an approved Fell; still protected.
            var approved = c.Approve(Fence(view)).View;
            var afterApprove = Run(c);
            T.Eq(SampleTreatmentWindow.BeforeFelling, afterApprove.Profile!.Window, "approved sample orders are still before felling");
            T.Eq(Ser(first.Profile), Ser(afterApprove.Profile), "approving changes nothing in the sample profile");
            var pa = afterApprove.Targets.Single().Proposal!;
            T.Eq(ProtectedReason.ApprovedFell, pa.Protected.Single(x => x.TreeId == near[1].TreeId).Reason, "approved Fell protected");
            T.Eq(Ser(p.Removals), Ser(pa.Removals), "same proposed removals while the order is approved");
            T.True(approved.Approved!.Orders.Count == 9 && c.ReadView().Approved!.Orders.Count == 9, "approved plan untouched");
        });

        T.Add("extrapolation: pending and approved Prune orders protect their stems and never count as removals", () =>
        {
            foreach (bool approve in new[] { false, true })
            {
                string variant = approve ? "approved: " : "pending: ";
                var c = ForestMakerGenerator.CreateSession(ScenarioOneStand.ForFreshStart(Starter())).Session;
                MarkSample(c, Rack1, crops: 4, competitorsPerCrop: 2, habitat: true);
                // Prune the stems the engine would otherwise propose as a competitor removal and as a Habitat Tree.
                var baseline = Run(c).Targets.Single().Proposal!;
                string pruneFell = baseline.Removals[0].TreeId;
                string pruneHabitat = baseline.HabitatTrees.Single().TreeId;
                var v = c.ReadView();
                v = c.AddScheduledPrune(Fence(v), Rack2, pruneFell).View;
                v = c.AddScheduledPrune(Fence(v), Rack2, pruneHabitat).View;
                if (approve) v = c.Approve(Fence(v)).View;
                var s4 = c.ReadStage4View();
                T.Eq(approve ? 0 : 2, s4.PendingPrunes.Count, variant + "pending Prune orders");
                T.Eq(approve ? 2 : 0, s4.ApprovedPrunes.Count, variant + "approved Prune orders");

                var rootBefore = Root(c);
                var input = ExtrapolationSessionAdapter.FromSession(c, Rack1, new[] { Rack2 });
                var result = ExtrapolationEngine.Build(input);
                T.True(ReferenceEquals(rootBefore, Root(c)), variant + "session unchanged");
                var target = result.Targets.Single();
                T.Eq(ComparabilityClass.Comparable, target.Comparability.Classification, variant + "a Prune is not a treatment warning");
                var p = target.Proposal!;
                var reason = approve ? ProtectedReason.ApprovedPrune : ProtectedReason.PendingPrune;
                T.Eq(reason, p.Protected.Single(x => x.TreeId == pruneFell).Reason, variant + "pruned would-be removal protected");
                T.Eq(reason, p.Protected.Single(x => x.TreeId == pruneHabitat).Reason, variant + "pruned would-be Habitat Tree protected");
                var proposed = p.CropTrees.Select(x => x.TreeId).Concat(p.HabitatTrees.Select(x => x.TreeId))
                    .Concat(p.Removals.Select(x => x.TreeId)).ToArray();
                T.True(!proposed.Contains(pruneFell) && !proposed.Contains(pruneHabitat), variant + "no proposal on a pruned stem");
                T.Eq(0.0, p.Summary.AlreadyScheduledBasalAreaM2PerHa, variant + "Prune orders are not removals in the 40% cap");
                RequireSafeProposal(p, input.AreaOf(Rack2), result.Profile!);

                if (approve)
                {
                    var plan = c.ReadView().Approved!;
                    T.True(proposed.All(id => plan.Orders.All(o => o.TreeId != id) && s4.ApprovedPrunes.All(o => o.TreeId != id)),
                        variant + "no proposal names a stem of the approved plan");
                }
                else
                {
                    // Staging the whole proposal through the session's own commands hits none of its guards (no duplicate
                    // Work Plan order, no Habitat-on-Prune, no Crop-on-Fell refusal).
                    foreach (var h in p.HabitatTrees) v = c.MarkHabitat(Fence(v), Rack2, h.TreeId).View;
                    foreach (var k in p.CropTrees) v = c.MarkCrop(Fence(v), Rack2, k.TreeId).View;
                    foreach (var r in p.Removals) v = c.AddPending(Fence(v), Rack2, r.TreeId, "staged extrapolation proposal").View;
                    T.Eq(8 + p.Removals.Count, v.Pending.Count, variant + "every proposed removal staged once");
                }
            }
        });

        T.Add("extrapolation: a Stage 4 (Prune) snapshot from another session is refused even with a matching Source and revision", () =>
        {
            // Two starter sessions with the same sample; only session B has a Prune order in Rack 2.
            var a = StarterSession();
            var b = StarterSession();
            MarkSample(a, Rack1, crops: 4, competitorsPerCrop: 2, habitat: true);
            MarkSample(b, Rack1, crops: 4, competitorsPerCrop: 2, habitat: true);
            string pruned = Run(b).Targets.Single().Proposal!.Removals[0].TreeId;
            var vb = b.ReadView();
            b.AddScheduledPrune(Fence(vb), Rack2, pruned);

            var viewA = a.ReadView();
            var stage4A = a.ReadStage4View();
            var stage4B = b.ReadStage4View();
            T.True(stage4B.PendingPrunes.Any(o => o.TreeId == pruned) && stage4A.PendingPrunes.Count == 0, "only B has the Prune order");
            T.True(stage4B.SessionId != viewA.SessionId, "different sessions");
            // Force B's snapshot to carry A's Source and plan-state revision: only its SessionId (and its Prune orders) differ.
            var forged = stage4B with { Source = viewA.Source, PlanStateRevision = viewA.PlanStateRevision };
            var species = a.ReadPhase2View().TreeSpecies;
            T.Refuses("ExtrapolationSourceMoved", () => ExtrapolationSessionAdapter.FromView(viewA, forged, species,
                a.ReadSiteMoisture(), null, null, Rack1, new[] { Rack2 }));
            // Control: A's own Stage 4 snapshot is accepted, so the refusal above is the SessionId check alone.
            var own = ExtrapolationSessionAdapter.FromView(viewA, stage4A, species, a.ReadSiteMoisture(), null, null, Rack1, new[] { Rack2 });
            T.Eq(Ser(ExtrapolationEngine.Build(ExtrapolationSessionAdapter.FromSession(a, Rack1, new[] { Rack2 }))),
                Ser(ExtrapolationEngine.Build(own)), "A's own snapshot reads exactly what FromSession reads");
            T.True(a.ReadView().PlanStateRevision == viewA.PlanStateRevision && a.ReadView().Source == viewA.Source, "session A unchanged");
        });

        T.Add("extrapolation: a caller-supplied planned corridor protects the living stems inside it", () =>
        {
            var c = StarterSession();
            MarkSample(c, Rack1, crops: 4, competitorsPerCrop: 2, habitat: true);
            // A north-south 4 m corridor straight through the first Crop Tree the engine proposes without it.
            var baseline = Run(c);
            var firstCrop = c.ReadView().Areas.Single(a => a.AreaId == Rack2).Trees
                .Single(t => t.TreeId == baseline.Targets.Single().Proposal!.CropTrees[0].TreeId);
            var geometry = SitkaP1.Core.Corridors.CorridorGeometry.TryCreate(new[]
            {
                new SitkaP1.Core.Corridors.CorridorPoint2D(firstCrop.XM, 0), new SitkaP1.Core.Corridors.CorridorPoint2D(firstCrop.XM, 40),
            }, 4.0).Geometry!;
            SitkaP1.Core.Corridors.CorridorRecord Corridor(SitkaP1.Core.Corridors.CorridorStatus status) =>
                SitkaP1.Core.Corridors.CorridorRecord.TryCreate("ER-001", SitkaP1.Core.Corridors.CorridorKind.ExtractionRack, status,
                    geometry, 0, status == SitkaP1.Core.Corridors.CorridorStatus.Planned ? 0 : null).Record!;
            var planned = new[] { Corridor(SitkaP1.Core.Corridors.CorridorStatus.Planned) };

            var input = ExtrapolationSessionAdapter.FromSession(c, Rack1, new[] { Rack2 }, planned);
            var inside = input.AreaOf(Rack2).Stems
                .Where(s => geometry.ContainsPoint(new SitkaP1.Core.Corridors.CorridorPoint2D(s.XM, s.ZM)))
                .Select(s => s.TreeId).ToArray();
            T.True(inside.Length >= 5, "the corridor holds living Rack 2 stems (" + inside.Length + ")");
            T.True(input.AreaOf(Rack2).Stems.All(s => s.InExtractionCorridor == inside.Contains(s.TreeId)),
                "exactly the stems inside the corridor are flagged");
            var result = ExtrapolationEngine.Build(input);
            var p = result.Targets.Single().Proposal!;
            var proposed = p.CropTrees.Select(x => x.TreeId).Concat(p.HabitatTrees.Select(x => x.TreeId))
                .Concat(p.Removals.Select(x => x.TreeId)).ToArray();
            T.True(proposed.All(id => !inside.Contains(id)), "zero proposals (and zero cuts) inside the corridor");
            T.True(inside.All(id => p.Protected.Single(x => x.TreeId == id).Reason == ProtectedReason.ExtractionCorridor),
                "every corridor stem is protected as ExtractionCorridor");
            T.True(inside.Contains(firstCrop.TreeId), "without the corridor the engine would have used a stem inside it");
            RequireSafeProposal(p, input.AreaOf(Rack2), result.Profile!);

            // The same geometry through FromView (as Part 2 will call it) protects the same stems and gives the same result.
            var fromView = ExtrapolationSessionAdapter.FromView(c.ReadView(), c.ReadStage4View(), c.ReadPhase2View().TreeSpecies,
                c.ReadSiteMoisture(), null, planned, Rack1, new[] { Rack2 });
            T.True(fromView.AreaOf(Rack2).Stems.Where(s => inside.Contains(s.TreeId)).All(s => s.InExtractionCorridor),
                "FromView protects the corridor stems");
            T.Eq(Ser(result), Ser(ExtrapolationEngine.Build(fromView)), "FromView and FromSession agree");

            // A Cancelled corridor is no longer a corridor.
            var cancelled = ExtrapolationSessionAdapter.FromSession(c, Rack1, new[] { Rack2 },
                new[] { Corridor(SitkaP1.Core.Corridors.CorridorStatus.Cancelled) });
            T.True(cancelled.AreaOf(Rack2).Stems.All(s => !s.InExtractionCorridor), "a Cancelled corridor protects nothing");
            T.Eq(Ser(baseline), Ser(ExtrapolationEngine.Build(cancelled)), "and leaves the proposal as without a corridor");
        });

        T.Add("extrapolation: B just below 1 is crown thinning (largest rival first); just above 1 is thinning from below", () =>
        {
            // Two identical 20 x 20 m Sitka racks on a 2 m grid (stem i at x = 1 + 2(i mod 10), z = 1 + 2(i div 10)). Stems are
            // 20 cm except: 44 (the Crop Tree, 30 cm); its four 2 m neighbours 34 (26 cm), 45 (22), 54 (18), 43 (14); and the
            // diagonal neighbour 35 (20.3 cm). The quadratic mean DBH is about 20.15 cm, so felling the 20.3 cm stem 35 gives
            // B just below 1 and felling a 20 cm diagonal neighbour (33) gives B just above 1: both inside the old ±0.05 band.
            static ExtrapolationAreaSnapshot Rack(string id, int? felled)
            {
                var stems = new List<ExtrapolationStem>();
                for (int i = 0; i < 100; i++)
                {
                    double dbh = i switch { 44 => 30, 34 => 26, 45 => 22, 54 => 18, 43 => 14, 35 => 20.3, _ => 20 };
                    stems.Add(new ExtrapolationStem(id + "-" + i.ToString("D3"), 1 + 2 * (i % 10), 1 + 2 * (i / 10), dbh, 15,
                        Phase2Species.SitkaId, SiteMoistureClass.NeutralLegacy,
                        felled == i ? ExtrapolationStemState.PendingFell : ExtrapolationStemState.Living,
                        felled is not null && i == 44, false, false));
                }
                return new ExtrapolationAreaSnapshot(id, 0.04, stems);
            }
            ExtrapolationResult For(int felled) =>
                ExtrapolationEngine.Build(new ExtrapolationInput(0, "S", new[] { "T" }, new[] { Rack("S", felled), Rack("T", null) }));

            var crown = For(35);
            T.True(crown.Profile!.BRatio < 1.0 && crown.Profile.BRatio > 0.95, "B just below 1 (" + crown.Profile.BRatio + ")");
            T.Eq(ThinningTendency.Crown, crown.Profile.Tendency, "B < 1 is crown thinning");
            var crownRemoval = crown.Targets.Single().Proposal!.Removals.Single();
            T.Eq("T-034", crownRemoval.TreeId, "crown thinning releases the Crop Tree from its largest rival (26 cm)");

            var below = For(33);
            T.True(below.Profile!.BRatio > 1.0 && below.Profile.BRatio < 1.05, "B just above 1 (" + below.Profile.BRatio + ")");
            T.Eq(ThinningTendency.Below, below.Profile.Tendency, "B > 1 is thinning from below");
            var belowRemoval = below.Targets.Single().Proposal!.Removals.Single();
            T.Eq("T-043", belowRemoval.TreeId, "thinning from below removes the smallest neighbour (14 cm)");
            T.Eq("T-044", crownRemoval.ReleasedCropTreeId, "both release the proposed Crop Tree");
            T.Eq("T-044", belowRemoval.ReleasedCropTreeId, "both release the proposed Crop Tree");
        });

        T.Add("extrapolation: the 40% basal-area safeguard binds and is reported", () =>
        {
            // A heavy Rack 1 sample: every stem at or above the median DBH goes on the Work Plan (no Crop Trees).
            var c = StarterSession();
            var v = c.ReadView();
            var rack1 = v.Areas.Single(a => a.AreaId == Rack1).Trees.Where(t => t.IsLiving)
                .OrderByDescending(t => t.DbhCm).ThenBy(t => t.TreeId, StringComparer.Ordinal).Take(63).ToArray();
            foreach (var t in rack1) v = c.AddPending(Fence(v), Rack1, t.TreeId, "heavy sample").View;
            var result = Run(c);
            var profile = result.Profile!;
            T.True(profile.RemovedBasalAreaShare > 0.40 && profile.SourceExceededCap, "the sample itself removed more than 40%");
            T.Eq(0.40, profile.TargetBasalAreaRemovalShare, "the target share is capped at 40%");
            T.Eq(ThinningTendency.Crown, profile.Tendency, "largest stems removed: crown tendency");
            var target = result.Targets.Single();
            var p = target.Proposal!;
            T.True(p.Summary.BasalAreaCapBound, "the cap bound");
            T.True(p.Summary.CapReducedRemovalCount > 0 && p.Skipped.All(s => s.Reason == SkippedReason.BasalAreaCap),
                "reduction reported with the cap reason");
            T.Eq(0.40, p.Summary.RemovalCeilingShare, "ceiling is the 40% safeguard");
            T.True(p.Summary.ProjectedBasalAreaRemovalShare <= 0.40, "projection within 40%");
            var input = ExtrapolationSessionAdapter.FromSession(c, Rack1, new[] { Rack2 });
            var stems = input.AreaOf(Rack2).Stems.ToDictionary(s => s.TreeId, StringComparer.Ordinal);
            double preCut = stems.Values.Sum(s => s.BasalAreaM2);
            double lastDropped = stems[p.Skipped[^1].TreeId].BasalAreaM2;
            T.True((p.Removals.Sum(r => r.BasalAreaM2) + lastDropped) / preCut > 0.40,
                "the reduction is minimal: restoring the last dropped removal would breach 40%");
            RequireSafeProposal(p, input.AreaOf(Rack2), profile);
        });
    }
}
