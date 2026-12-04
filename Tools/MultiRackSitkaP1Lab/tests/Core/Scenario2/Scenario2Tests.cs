using System.Text;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2;
using static SitkaP1.Core.Scenario2.Tests.Phase2Fingerprint;
using static SitkaP1.Core.Scenario2.Tests.Stage5Fingerprint;
using static SitkaP1.Core.Scenario2.Tests.Support;

namespace SitkaP1.Core.Scenario2.Tests;

/// <summary>
/// Scenario 2 — Working Mixed Forest, Part 1 (engine preset and pocket generator). Pure .NET; no UI, no 2.5D, no Unity.
/// Standalone runner (tests/Core/Scenario2); moved out of SitkaP1.Core.Tests so that project keeps its base composition.
/// </summary>
internal static class Scenario2Tests
{
    // Pinned once from the first build of working-mixed-forest-v1 (branch feat/multi-2d-scenario2-mixed-forest-core-20261202-v1).
    // Any change to the preset, the pocket layout or the generator moves these and must be a deliberate, reviewed re-pin.
    internal const string PinnedRecipeHash = "a51cf10c690eb92005c3fe3268ea6d79d5d6f2aace19b8201da274494b5e7d12";
    internal const string PinnedContentHash = "7819503be15e8e62dcd273e717c7fca206f0b2b39d9e7bf919ef38564873fa7d";
    internal const string PinnedThirtyYearFingerprint = "cd20e2b7b3b0210434f2d651d522f929de275f10713defd68773336a2e133c22";

    // Recipe and manifest content hashes of every pre-existing preset, captured from the base build (19a35db0) before any
    // Scenario 2 change. Scenario 2 must leave all of them byte-identical.
    private static readonly (string PresetId, string RecipeHash, string ContentHash)[] BasePresetHashes =
    {
        ("fm-064-sitka-edge-broadleaves-v1",
            "f68d3e73b3742d0015145790cbeaa07555dac610ae78f684b422f2a480eb6e33",
            "d79fabccf3a9447666c436a08c04895c58934fde19c5b5aaf072103612ae4fde"),
        ("fm-064-pure-sitka-v1",
            "73d184de61477246b8799dd28a415f468fefc2bb7f7b3438d4432dae13df0e22",
            "de0eb3f63d13423336348d3cd4f398b9c4f6ce23d77578e902c25960265a5945"),
        ("fm-064-scots-pine-sitka-two-zone-v1",
            "d5ca4539595097a84c9d085f680e335a92a1187d3bda3e6daaddbc3ec23a39c1",
            "cbcceee6f1b69524e3143f8557541d9f956140ae0617b451f4841da3a42dc9b7"),
        ("fm-064-wet-valley-birch-alder-v1",
            "858488ef5e008be786f920f38f35ffeb3319a29ec7cf8b305fcdba9cdfbca190",
            "e059344ab1780960bd63cb752bcaf0fd539953c7f45c36e7e67b0bd08500a071"),
    };

    private const int TotalStems = 720;
    private const double DryBoundaryM = 15.0;
    private static readonly string[] Species = { Phase2Species.SitkaId, ScotsPineLive.SpeciesId, Phase2Species.OakId, Phase2Species.BeechId };

    // Target share (percent) for each species; the allowed band is +/- 3 percentage points of 720 stems.
    private static readonly IReadOnlyDictionary<string, int> TargetPercent = new Dictionary<string, int>(StringComparer.Ordinal)
    {
        [Phase2Species.SitkaId] = 50,
        [ScotsPineLive.SpeciesId] = 20,
        [Phase2Species.OakId] = 15,
        [Phase2Species.BeechId] = 15,
    };

    private static MultiAreaFence Fence(MultiAreaContinuation c)
    {
        var view = c.ReadView();
        return new MultiAreaFence(view.SessionId, view.Source, view.PlanStateRevision);
    }

    private static void Advance(MultiAreaContinuation c) => c.Advance(Fence(c), consentToCancelWork: true);

    /// <summary>Reads one pinned hash literal (<c>internal const string Name = "...";</c>) from tests/Core.Tests/ForestMakerTests.cs.</summary>
    private static string CoreTestsPin(string name)
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "MultiRackSitkaP1Lab.sln"))) dir = dir.Parent;
        if (dir is null) throw new Exception("P1 root (MultiRackSitkaP1Lab.sln) not found above " + AppContext.BaseDirectory);
        string source = File.ReadAllText(Path.Combine(dir.FullName, "tests", "Core.Tests", "ForestMakerTests.cs"));
        var match = System.Text.RegularExpressions.Regex.Match(source,
            "internal const string " + name + @" = ""([0-9a-f]{64})"";");
        if (!match.Success) throw new Exception(name + " not found in tests/Core.Tests/ForestMakerTests.cs");
        return match.Groups[1].Value;
    }

    /// <summary>
    /// The Save v3 bytes CaptureSaveBytes would write for this session if the clock read <paramref name="savedUtc"/>: the same
    /// CaptureSave + SaveV3Codec.Encode calls (default registry), with only the header's savedUtc replaced. Test-only; the
    /// shared save code is unchanged. Single-threaded tests, so reading the root outside the session lock is safe.
    /// </summary>
    private static byte[] PinnedClockSaveBytes(MultiAreaContinuation c, string savedUtc)
    {
        var inner = c.CaptureSave(Fence(c), "Scenario 2 year 4", 1);
        return SaveV3Codec.Encode(inner with { Header = inner.Header with { SavedUtc = savedUtc } }, Root(c));
    }

    /// <summary>The genesis species of every generated stem, from the generator's own pine list and Oak/Beech map.</summary>
    private static WorkingMixedForestClustering.Stem[] Stems(ForestMakerResult generated)
    {
        var pine = new HashSet<string>(generated.ScotsPineTreeIds ?? Array.Empty<string>(), StringComparer.Ordinal);
        return generated.Experiment.Areas.SelectMany(area => area.Trees).Select(tree => new WorkingMixedForestClustering.Stem(
            tree.XMm, tree.YMm,
            pine.Contains(tree.TreeId) ? ScotsPineLive.SpeciesId
                : generated.Options.GenesisSpecies.TryGetValue(tree.TreeId, out var broadleaf) ? broadleaf
                : Phase2Species.SitkaId)).ToArray();
    }

    private static string StateFingerprint(MultiAreaContinuation session)
    {
        var w = new Fingerprint();
        var view = session.ReadView();
        w.Text("year " + Root(session).EcologicalYear);
        foreach (var area in view.Areas)
        {
            w.Text(area.AreaId + "|" + area.Trees.Count);
            w.Trees(area.Trees);
        }
        WriteStage4(w, session.ReadStage4View());
        Write(w, session.ReadStage5View());
        WritePhase2(w, Phase2Of(session));
        var root = Root(session);
        w.Text("site " + root.SiteMoisture);
        w.Text("pine recruits " + (root.ScotsPine?.Recruits.Count ?? -1));
        w.Text(root.Economy is { } economy
            ? $"economy {economy.CashBalanceCents}|{economy.Ledger.Count}|{economy.YearEndSummaries.Count}|{economy.Settlements.Count}"
            : "economy off");
        w.Text(root.DeadwoodLifecycle is { } deadwood
            ? $"deadwood {deadwood.Model}|{deadwood.Active.Count}|{deadwood.Completed.Count}"
            : "deadwood off");
        w.Text("jay mast years " + (root.JayWindstorms?.JayMastYears.Count ?? -1));
        return w.Hash();
    }

    // The two 30-year runs are shared by the determinism and stability tests (each run is ~2 s).
    private sealed record ThirtyYearRun(string Fingerprint, MultiAreaContinuation Session, ForestMakerResult Generated);

    private static readonly Lazy<ThirtyYearRun> RunA = new(RunThirtyYears);
    private static readonly Lazy<ThirtyYearRun> RunB = new(RunThirtyYears);

    private static ThirtyYearRun RunThirtyYears()
    {
        var (generated, session) = WorkingMixedForestPreset.CreateSession();
        for (int year = 0; year < 30; year++) Advance(session);
        return new ThirtyYearRun(StateFingerprint(session), session, generated);
    }

    internal static void Register()
    {
        T.Add("S2-01 determinism: two generations and two 30-year runs are byte-identical and match the pins", () =>
        {
            var a = ForestMakerGenerator.Generate(WorkingMixedForestPreset.Recipe);
            var b = ForestMakerGenerator.Generate(WorkingMixedForestPreset.Recipe with { });
            T.Eq(a.RecipeHash, b.RecipeHash, "recipe hash repeats");
            T.Eq(a.ContentHash, b.ContentHash, "content hash repeats");
            T.True(a.Experiment.ManifestFileBytes().AsSpan().SequenceEqual(b.Experiment.ManifestFileBytes()), "manifest bytes repeat");
            T.True(WorkingMixedForestPreset.Recipe.CanonicalBytes().AsSpan()
                .SequenceEqual(ForestMakerRecipe.Decode(WorkingMixedForestPreset.Recipe.CanonicalBytes()).CanonicalBytes()), "canonical recipe round-trips");
            Console.WriteLine($"  S2-01 {WorkingMixedForestPreset.PresetId} recipeHash {a.RecipeHash} contentHash {a.ContentHash}");
            T.Eq(PinnedRecipeHash, a.RecipeHash, "pinned recipe hash");
            T.Eq(PinnedContentHash, a.ContentHash, "pinned content hash");

            var laneSeeds = a.Experiment.Areas.Select(area => area.SimulationSeed).ToArray();
            T.Eq(3, laneSeeds.Distinct().Count(), "unique per-lane simulation seeds");
            T.True(laneSeeds.All(seed => seed != WorkingMixedForestPreset.Seed), "lane seeds differ from the recipe seed");

            T.Eq(RunA.Value.Fingerprint, RunB.Value.Fingerprint, "two 30-year runs end with the same fingerprint");
            Console.WriteLine($"  S2-01 30-year fingerprint {RunA.Value.Fingerprint}");
            T.Eq(PinnedThirtyYearFingerprint, RunA.Value.Fingerprint, "pinned 30-year fingerprint");
        });

        T.Add("S2-02 geometry: three 20 x 80 m racks, 0.48 ha, preset identity and 720 stems", () =>
        {
            var generated = ForestMakerGenerator.Generate(WorkingMixedForestPreset.Recipe);
            var areas = generated.Experiment.Areas;
            T.Eq(3, areas.Count, "three racks");
            T.True(areas.Select(area => area.AreaId).SequenceEqual(new[] { "MA-A", "MA-B", "MA-C" }), "rack ids MA-A..MA-C");
            for (int i = 0; i < areas.Count; i++)
            {
                var xs = areas[i].PolygonMm.Select(p => p.XMm).ToArray();
                var ys = areas[i].PolygonMm.Select(p => p.YMm).ToArray();
                T.Eq(20_000L, xs.Max() - xs.Min(), areas[i].AreaId + " width mm");
                T.Eq(80_000L, ys.Max() - ys.Min(), areas[i].AreaId + " length mm");
                T.Eq(i * 20_000L, xs.Min(), areas[i].AreaId + " shares its west edge with the previous rack");
                T.Eq(2L * 1_600_000_000L, areas[i].TwiceAreaMm2, areas[i].AreaId + " is exactly 1,600 m2");
            }
            long twiceTotal = areas.Sum(area => area.TwiceAreaMm2);
            T.Eq(2L * 4_800_000_000L, twiceTotal, "stand is exactly 4,800 m2 = 0.48 ha");
            T.True(Math.Abs(generated.TotalAreaHa - 0.48) < 1e-6, "total area 0.48 ha");

            T.Eq(WorkingMixedForestPreset.PresetId, generated.Recipe.PresetId, "preset id");
            T.Eq("working-mixed-forest-v1", WorkingMixedForestPreset.PresetId, "preset id literal");
            T.Eq("Scenario 2 — Working Mixed Forest", WorkingMixedForestPreset.Title, "display title");
            T.Eq("mad-fm-working-mixed-forest-v1", generated.Experiment.ExperimentId, "experiment id");
            T.Eq(WorkingMixedForestPreset.Badge, generated.Experiment.BadgeOverride, "badge");
            T.True(WorkingMixedForestPreset.Badge.StartsWith(WorkingMixedForestPreset.Title, StringComparison.Ordinal), "badge names the scenario");
            T.Eq(WorkingMixedForestPreset.Recipe, ForestMakerPresets.ByPresetId(WorkingMixedForestPreset.PresetId), "preset lookup");
            T.True(!ForestMakerPresets.All.Contains(WorkingMixedForestPreset.Recipe), "not yet offered in the New Woodland list");
            T.Eq(TotalStems, generated.TotalStems, "720 stems");
            T.Eq(TotalStems, areas.Sum(area => area.Trees.Count), "720 generated trees");
            T.True(generated.Lanes.All(lane => lane.TotalStems == 240), "240 stems in each rack");
            T.True(areas.SelectMany(area => area.Trees).All(tree => tree.AgeYears == 30), "every stem is age 30");

            // The mix is never a custom recipe, and the preset cannot be edited.
            T.Refuses("ForestMakerSpeciesMixInvalid", () => (WorkingMixedForestPreset.Recipe with { PresetId = null }).RequireValid());
            T.Refuses("ForestMakerPresetMismatch", () => (WorkingMixedForestPreset.Recipe with { Seed = 1 }).RequireValid());
            T.Refuses("ForestMakerSpeciesMixInvalid", () => ForestMakerRecipe.ParseSpeciesMix("workingMixedForest"));
            T.Eq(ForestMakerSpeciesMix.WorkingMixedForest, ForestMakerRecipe.ParseSpeciesMix(
                ForestMakerRecipe.SpeciesMixWire(ForestMakerSpeciesMix.WorkingMixedForest)), "wire round-trip");
        });

        T.Add("S2-03 composition: Sitka 50 / pine 20 / oak 15 / beech 15 within +/-3 points of 720", () =>
        {
            var generated = ForestMakerGenerator.Generate(WorkingMixedForestPreset.Recipe);
            var counts = Stems(generated).GroupBy(s => s.SpeciesId).ToDictionary(g => g.Key, g => g.Count(), StringComparer.Ordinal);
            T.Eq(4, counts.Count, "exactly four species");
            foreach (var species in Species)
            {
                int target = TotalStems * TargetPercent[species] / 100;
                int band = TotalStems * 3 / 100;
                int count = counts.GetValueOrDefault(species);
                Console.WriteLine($"  S2-03 {species} {count} (target {target}, allowed {target - band}..{target + band})");
                T.True(count >= target - band && count <= target + band, species + " count inside the +/-3 pp band");
            }
            T.Eq(TotalStems, counts.Values.Sum(), "counts total 720");
            T.Eq(counts[Phase2Species.SitkaId], generated.Lanes.Sum(l => l.SitkaCount), "lane summaries agree (Sitka)");
            T.Eq(counts[ScotsPineLive.SpeciesId], generated.Lanes.Sum(l => l.ScotsPineCount), "lane summaries agree (pine)");
            T.Eq(counts[Phase2Species.OakId], generated.Lanes.Sum(l => l.OakCount), "lane summaries agree (oak)");
            T.Eq(counts[Phase2Species.BeechId], generated.Lanes.Sum(l => l.BeechCount), "lane summaries agree (beech)");
            T.True(generated.Lanes.All(l => l.SitkaCount > 0), "Sitka matrix in every rack");
            T.True(generated.Experiment.Areas.All(a => a.StockingNote.Contains("scots pine", StringComparison.Ordinal)), "stocking notes count pine");

            // The engine must see these species: pine via the Scots pine genesis, oak and beech via Phase 2 genesis species.
            var genesis = generated.ScotsPineGenesis();
            T.True(genesis is not null && genesis.PineTreeIds.Count == counts[ScotsPineLive.SpeciesId], "pine genesis lists every pine stem");
            var (_, session) = WorkingMixedForestPreset.CreateSession();
            var live = Phase2Of(session).TreeSpecies;
            foreach (var species in Species)
                T.Eq(counts[species], session.ReadView().Areas.SelectMany(a => a.Trees)
                    .Count(t => (live.TryGetValue(t.TreeId, out var s) ? s : Phase2Species.SitkaId) == species), "engine species map: " + species);
        });

        T.Add("S2-04 clustering: species form multi-tree pockets, far above shuffled-label control; pine on the dry strip", () =>
        {
            var generated = ForestMakerGenerator.Generate(WorkingMixedForestPreset.Recipe);
            var stems = Stems(generated);
            var result = WorkingMixedForestClustering.Measure(stems, WorkingMixedForestPreset.Seed);
            Console.WriteLine($"  S2-04 k={WorkingMixedForestClustering.NeighbourCount} same-species links {result.Observed.SameLinks}/{result.Observed.TotalLinks} " +
                $"({result.Observed.Fraction:0.000}); best of {WorkingMixedForestClustering.ControlShuffles} shuffled controls " +
                $"{result.MaxControlSameLinks}/{result.Observed.TotalLinks}");
            T.True(result.Observed.SameLinks > result.MaxControlSameLinks, "pockets beat every shuffled-label control");
            T.True(result.Observed.Fraction >= result.Controls.Max(c => c.Fraction) + 0.25, "by a wide margin (>= 0.25)");
            foreach (var species in new[] { ScotsPineLive.SpeciesId, Phase2Species.OakId, Phase2Species.BeechId })
            {
                Console.WriteLine($"  S2-04 {species} observed {result.Observed.FractionOf(species):0.000} control max {result.MaxControlFractionOf(species):0.000}");
                T.True(result.Observed.FractionOf(species) >= result.MaxControlFractionOf(species) + 0.3, species + " is clustered, not scattered");
            }

            // Re-running the measure gives the same integers (deterministic shuffles and tie-breaks).
            var again = WorkingMixedForestClustering.Measure(stems, WorkingMixedForestPreset.Seed);
            T.Eq(result.Observed.SameLinks, again.Observed.SameLinks, "measure repeats");
            T.True(result.Controls.Select(c => c.SameLinks).SequenceEqual(again.Controls.Select(c => c.SameLinks)), "controls repeat");

            var map = WorkingMixedForestPockets.MapFor(WorkingMixedForestPreset.Recipe);
            T.Eq(3 * WorkingMixedForestPockets.PocketsPerSpecies, map.Pockets.Count, "three pockets each of pine, oak and beech");
            T.True(map.Pockets.All(p => p.PatchCount == p.PatchQuota && p.PatchCount >= 9), "every pocket spans many 5 m patches");
            T.True(map.Pockets.Where(p => p.SpeciesId == ScotsPineLive.SpeciesId).All(p => map.IsDryPatch(p.SeedColumn)), "pine pockets start on the dry strip");
            T.True(map.Pockets.Where(p => p.SpeciesId != ScotsPineLive.SpeciesId).All(p => !map.IsDryPatch(p.SeedColumn)), "oak/beech pockets start on moist ground");

            var pine = stems.Where(s => s.SpeciesId == ScotsPineLive.SpeciesId).ToArray();
            int pineOnDry = pine.Count(s => s.XMm < 15_000);
            Console.WriteLine($"  S2-04 pine on dry strip {pineOnDry}/{pine.Length}");
            T.True(pineOnDry * 10 >= pine.Length * 9, "at least 90 % of pine stands on the dry strip");
            T.True(stems.Where(s => s.SpeciesId is Phase2Species.OakId or Phase2Species.BeechId).All(s => s.XMm >= 15_000),
                "oak and beech pockets are on fresh moist mineral ground");
        });

        T.Add("S2-05 moisture: 25/75 dry-ridge split at 15 m, aligned with pine; the 50/50 map is unchanged", () =>
        {
            var (generated, session) = WorkingMixedForestPreset.CreateSession();
            var field = session.ReadSiteMoisture();
            T.Eq(SiteMoistureSetting.DryRidgeQuarterMoistSlope, field.Setting, "the preset fixes the 25/75 site");
            T.Eq(SiteMoistureMode.DryRidgeQuarterMoistSlope, SiteMoistureSetting.ParseMode(SiteMoistureSetting.ModeWire(field.Setting.Mode)), "mode wire round-trip");
            T.Eq(DryBoundaryM, SiteMoistureField.DryRidgeQuarterBoundaryX(field.Bounds), "boundary at 15 m");
            T.Eq(SiteMoistureClass.DryFreeDraining, field.At(0.0, 40.0), "west edge is dry");
            T.Eq(SiteMoistureClass.DryFreeDraining, field.At(14.999, 40.0), "just west of 15 m is dry");
            T.Eq(SiteMoistureClass.FreshMoistMineral, field.At(15.0, 40.0), "the 15 m line belongs to the moist slope");
            T.Eq(SiteMoistureClass.FreshMoistMineral, field.At(60.0, 0.0), "east edge is moist");

            var zones = field.ZoneAreas();
            decimal dry = zones.Single(z => z.Moisture == SiteMoistureClass.DryFreeDraining).AreaM2;
            decimal fresh = zones.Single(z => z.Moisture == SiteMoistureClass.FreshMoistMineral).AreaM2;
            T.Eq(2, zones.Count, "two zones");
            T.Eq(1_200m, dry, "dry strip 1,200 m2 (25 %)");
            T.Eq(3_600m, fresh, "moist slope 3,600 m2 (75 %)");
            T.Eq(4_800m, zones.Sum(z => z.AreaM2), "zone areas sum to the stand area");

            var site = session.ReadScotsPineView().Site;
            T.Eq("DryRidgeQuarterMoistSlope", site.Mode, "readout mode");
            T.Eq(SiteMoistureLabels.DryRidgeQuarterTwoZoneLabel, site.WholeStandLabel, "truthful whole-stand label");
            T.Eq("Two-Zone (Dry Ridge 25% & Moist Slope 75%)", site.WholeStandLabel, "label literal");
            var dryZone = site.Zones.Single(z => z.MoistureClass == "DryFreeDraining");
            var freshZone = site.Zones.Single(z => z.MoistureClass == "FreshMoistMineral");
            T.True(dryZone.MinXM == 0.0 && dryZone.MaxXM == DryBoundaryM, "dry zone rectangle 0..15 m");
            T.True(freshZone.MinXM == DryBoundaryM && freshZone.MaxXM == 60.0, "moist zone rectangle 15..60 m");
            T.Refuses("SiteMoistureFixedByPreset", () => generated.ResolveSiteMoisture(SiteMoistureSetting.DryRidgeMoistSlope));
            T.Refuses("SiteMoistureInvalid", () => (SiteMoistureSetting.DryRidgeQuarterMoistSlope with
                { WholeClass = SiteMoistureClass.DryFreeDraining }).RequireValid());

            // Pine share on the dry strip is far higher than on the moist slope.
            var live = Phase2Of(session).TreeSpecies;
            var trees = session.ReadView().Areas.SelectMany(a => a.Trees).ToArray();
            var onDry = trees.Where(t => field.At(t.XM, t.ZM) == SiteMoistureClass.DryFreeDraining).ToArray();
            var onFresh = trees.Where(t => field.At(t.XM, t.ZM) == SiteMoistureClass.FreshMoistMineral).ToArray();
            double Share(AnnualTree[] set) => set.Count(t => live.TryGetValue(t.TreeId, out var s) && ScotsPineLive.IsPine(s)) / (double)set.Length;
            Console.WriteLine($"  S2-05 pine share dry {Share(onDry):0.000} ({onDry.Length} stems) vs moist {Share(onFresh):0.000} ({onFresh.Length} stems)");
            T.Eq(trees.Length, onDry.Length + onFresh.Length, "every stem is on one of the two zones");
            T.True(Share(onDry) >= Share(onFresh) + 0.5, "pine share materially higher on the dry strip");

            // The existing 50/50 map and the other modes are unchanged.
            var bounds = field.Bounds;
            var half = new SiteMoistureField(SiteMoistureSetting.DryRidgeMoistSlope, bounds);
            T.Eq(SiteMoistureClass.DryFreeDraining, half.At(20.0, 40.0), "50/50 map: 20 m is still dry");
            T.Eq(SiteMoistureClass.FreshMoistMineral, half.At(30.0, 40.0), "50/50 map: midpoint is moist");
            T.Eq(2_400m, half.ZoneAreas().Single(z => z.Moisture == SiteMoistureClass.DryFreeDraining).AreaM2, "50/50 map: dry half");
            T.Eq(SiteMoistureLabels.TwoZoneLabel, SiteMoistureLabels.WholeStandLabel(SiteMoistureSetting.DryRidgeMoistSlope), "50/50 label");
            T.Eq(SiteMoistureClass.NeutralLegacy, new SiteMoistureField(SiteMoistureSetting.Neutral, bounds).At(5.0, 5.0), "neutral unchanged");
        });

        T.Add("S2-06 save/load: Version 3 round trip restores identical state and the recipe hash; no schema change", () =>
        {
            var (_, session) = WorkingMixedForestPreset.CreateSession();
            for (int year = 0; year < 4; year++) Advance(session);
            var (schema, bytes) = session.CaptureSaveBytes(Fence(session), "Scenario 2 year 4", 1);
            T.Eq(SaveV3Format.SchemaVersionV3, schema, "Version 3 save");

            var decoded = SaveV3Codec.Decode(bytes);
            T.Eq(PinnedRecipeHash, decoded.GenesisRecipe!.RecipeHash, "recipe hash recovered");
            T.Eq(WorkingMixedForestPreset.Recipe, decoded.GenesisRecipe.Recipe with { JayWindstorms = null }, "canonical recipe recovered");
            T.True(decoded.GenesisRecipe.EconomyEnabled, "economy recorded");
            var known = new[]
            {
                SaveV3Format.GenesisRecipeBlockKey, SaveV3Format.EconomyBlockKey, SaveV3Format.JayWindstormsBlockKey,
                SaveV3Format.ScotsPineBlockKey, SaveV3Format.BirchAlderBlockKey, SaveV3Format.SiteMoistureBlockKey,
                SaveV3Format.DeadwoodLifecycleBlockKey,
            };
            var blocks = decoded.Envelope.Blocks;
            T.True(blocks.Keys.All(known.Contains), "only existing block keys are written");
            foreach (var key in new[] { SaveV3Format.GenesisRecipeBlockKey, SaveV3Format.EconomyBlockKey, SaveV3Format.JayWindstormsBlockKey,
                         SaveV3Format.ScotsPineBlockKey, SaveV3Format.SiteMoistureBlockKey, SaveV3Format.DeadwoodLifecycleBlockKey })
                T.True(blocks.ContainsKey(key), "block present: " + key);
            T.True(!blocks.ContainsKey(SaveV3Format.BirchAlderBlockKey), "no birch/alder block");
            T.True(blocks[SaveV3Format.SiteMoistureBlockKey].CanonicalDataJson.Contains("\"mode\":\"DryRidgeQuarterMoistSlope\"", StringComparison.Ordinal),
                "the existing siteMoisture block carries the new mode");
            T.Eq(1, blocks[SaveV3Format.SiteMoistureBlockKey].BlockVersion, "siteMoisture block version unchanged");

            var (loaded, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result is not null, "restore result");
            T.Eq(StateFingerprint(session), StateFingerprint(loaded), "restored state equals the saved state");
            T.Eq(WorkingMixedForestPreset.BackgroundBrowsePressure, loaded.ReadStage5View().Options.BackgroundBrowsePressure, "browse 0.25 restored");
            T.Eq(SiteMoistureSetting.DryRidgeQuarterMoistSlope, loaded.ReadSiteMoisture().Setting, "site restored");
            T.Eq(WorkingMixedForestPreset.JayOptions, Root(loaded).JayWindstorms!.Options, "jay options restored");
            T.Eq(DeadwoodModelVersion.SnagDecayV1, Root(loaded).DeadwoodLifecycle?.Model ?? DeadwoodModelVersion.Disabled, "standing deadwood restored");
            T.Eq(session.ReadStage5View().Options, loaded.ReadStage5View().Options, "Stage 5 options restored");
            T.Eq(Root(session).Economy!.Options, Root(loaded).Economy!.Options, "economy options restored");
            T.Eq(Root(session).JayWindstorms!.Options, Root(loaded).JayWindstorms!.Options, "jay options equal the saved session's");

            // Re-save determinism. CaptureSaveBytes stamps the header with Phase1SaveHeader.FormatUtc(DateTime.UtcNow)
            // (second precision) and the checksum covers that header, so two real captures that straddle a second
            // boundary differ in savedUtc and checksum. Raw full-file equality of two captures is clock-dependent and is not
            // an invariant of the save format (it failed about 1 run in 4). Instead: (a) the clock is pinned and the same
            // encoder is called exactly as CaptureSaveBytes calls it, which must reproduce the original file byte for byte
            // from both the saved and the restored session; (b) a real re-save of the restored woodland decodes to the
            // same blocks, payload, state and options. No shared save code changes.
            string savedUtc = decoded.Envelope.Header.SavedUtc;
            T.True(PinnedClockSaveBytes(session, savedUtc).AsSpan().SequenceEqual(bytes),
                "pinned-clock re-encode of the saved session reproduces the original file byte for byte");
            T.True(PinnedClockSaveBytes(loaded, savedUtc).AsSpan().SequenceEqual(bytes),
                "re-saving the restored woodland gives identical bytes (savedUtc pinned)");

            var (againSchema, again) = loaded.CaptureSaveBytes(Fence(loaded), "Scenario 2 year 4", 1);
            T.Eq(SaveV3Format.SchemaVersionV3, againSchema, "re-save is Version 3");
            var againDecoded = SaveV3Codec.Decode(again);
            var againBlocks = againDecoded.Envelope.Blocks;
            T.True(againBlocks.Keys.OrderBy(k => k, StringComparer.Ordinal).SequenceEqual(blocks.Keys.OrderBy(k => k, StringComparer.Ordinal)),
                "re-save writes the same block keys");
            foreach (var (key, block) in blocks)
            {
                T.Eq(block.BlockVersion, againBlocks[key].BlockVersion, "block version equal: " + key);
                T.Eq(block.CanonicalDataJson, againBlocks[key].CanonicalDataJson, "canonical block JSON equal: " + key);
            }
            T.True(PinnedClockSaveBytes(loaded, againDecoded.Envelope.Header.SavedUtc).AsSpan().SequenceEqual(again),
                "the real re-save differs from a pinned-clock encode only by its own savedUtc");
            var (reloaded, _, _) = MultiAreaContinuation.RestoreFromV3(againDecoded);
            T.Eq(StateFingerprint(session), StateFingerprint(reloaded), "restoring the re-save gives the same state fingerprint");
            T.Eq(loaded.ReadStage5View().Options, reloaded.ReadStage5View().Options, "re-save restores the same Stage 5 options");
            T.Eq(Root(loaded).Economy!.Options, Root(reloaded).Economy!.Options, "re-save restores the same economy options");

            for (int year = 0; year < 2; year++)
            {
                Advance(session);
                Advance(loaded);
                Advance(reloaded);
            }
            T.Eq(StateFingerprint(session), StateFingerprint(loaded), "restored woodland continues identically");
            T.Eq(StateFingerprint(session), StateFingerprint(reloaded), "the re-saved woodland continues identically");
        });

        T.Add("S2-07 30-year stability: economy, deadwood and jay dispersal run 30 years cleanly; quote is finite", () =>
        {
            var run = RunA.Value;
            var session = run.Session;
            var view = session.ReadView();
            T.Eq(30, Root(session).EcologicalYear, "30 years advanced");
            var trees = view.Areas.SelectMany(a => a.Trees).ToArray();
            T.True(trees.All(t => float.IsFinite(t.XM) && float.IsFinite(t.ZM) && float.IsFinite(t.DbhCm) && float.IsFinite(t.HeightM) &&
                float.IsFinite(t.CrownRadiusM)), "no NaN or infinity in any tree");
            var living = trees.Where(t => t.IsLiving).ToArray();
            var live = Phase2Of(session).TreeSpecies;
            var speciesAlive = living.Select(t => live.TryGetValue(t.TreeId, out var s) ? s : Phase2Species.SitkaId)
                .GroupBy(s => s).ToDictionary(g => g.Key, g => g.Count(), StringComparer.Ordinal);
            Console.WriteLine($"  S2-07 year 30 living {living.Length}: " +
                string.Join(", ", speciesAlive.OrderBy(kv => kv.Key, StringComparer.Ordinal).Select(kv => kv.Key + " " + kv.Value)));
            T.True(living.Length > 0, "live stems remain");
            T.True(speciesAlive.Count >= 3, "at least three species alive");
            T.True(Root(session).Economy is not null && Root(session).DeadwoodLifecycle is not null && Root(session).JayWindstorms is not null,
                "economy, standing deadwood and jay state all active");
            T.Eq(WorkingMixedForestPreset.BackgroundBrowsePressure, session.ReadStage5View().Options.BackgroundBrowsePressure, "browse 0.25");

            var target = view.Areas[1].Trees.First(t => t.IsLiving);
            session.AddPending(Fence(session), view.Areas[1].AreaId, target.TreeId, "Scenario 2 thinning quote");
            var quote = session.QuoteWorkPlan(Fence(session));
            Console.WriteLine($"  S2-07 quote external {quote.TotalExternalCostCents} cents, upfront {quote.UpfrontCashRequiredCents} cents");
            T.True(quote.TotalExternalCostCents >= 0 && quote.UpfrontCashRequiredCents >= 0, "finite non-negative quote");
            T.True(quote.HarvestJob is not null, "the fell is quoted as a harvest job");
        });

        T.Add("S2-08 zero drift: every pre-existing preset keeps its base recipe bytes, hashes and site", () =>
        {
            T.Eq(BasePresetHashes.Length, ForestMakerPresets.All.Count, "the New Woodland preset list is unchanged");
            foreach (var (presetId, recipeHash, contentHash) in BasePresetHashes)
            {
                var preset = ForestMakerPresets.ByPresetId(presetId);
                T.True(ForestMakerPresets.All.Contains(preset), presetId + " still listed");
                T.Eq(recipeHash, preset.RecipeHash(), presetId + " recipe hash unchanged");
                T.Eq(recipeHash, DerivedManifest.Sha256Hex(preset.CanonicalBytes()), presetId + " canonical bytes unchanged");
                var generated = ForestMakerGenerator.Generate(preset);
                T.Eq(contentHash, generated.ContentHash, presetId + " content hash unchanged");
                T.True(!generated.IsWorkingMixedForest, presetId + " is not the working mixed forest");
                T.True(!Encoding.UTF8.GetString(preset.CanonicalBytes()).Contains("WorkingMixedForest", StringComparison.Ordinal), presetId + " bytes");
            }
            // Anchors 10/11 live in Core.Tests (ForestMakerTests); this standalone runner reads their pinned literals from that
            // source file so the cross-check still tracks the real anchors rather than a copy.
            T.Eq(CoreTestsPin("PinnedPrimaryPresetContentHash"), BasePresetHashes[0].ContentHash, "anchor 10 agrees");
            T.Eq(CoreTestsPin("PinnedPureSitkaPresetContentHash"), BasePresetHashes[1].ContentHash, "anchor 11 agrees");
            T.Eq(SiteMoistureSetting.DryRidgeMoistSlope, ForestMakerResult.PresetSiteMoisture(ForestMakerPresets.ScotsPineTwoZone064), "two-zone site unchanged");
            T.Eq(SiteMoistureSetting.WetValleyAndSlope, ForestMakerResult.PresetSiteMoisture(ForestMakerPresets.WetValleyBirchAlder064), "wet valley site unchanged");
            T.True(ForestMakerResult.PresetSiteMoisture(ForestMakerPresets.PureSitka064) is null, "pure Sitka has no preset site");
            T.True(ForestMakerGenerator.Stage5For(ForestMakerPresets.PureSitka064, null) is null, "pure Sitka keeps the default browse");
            T.True(ForestMakerGenerator.Generate(ForestMakerPresets.PureSitka064).ScotsPineGenesis() is null, "pure Sitka has no pine genesis");
        });
    }
}
