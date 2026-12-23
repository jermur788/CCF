using System.Security.Cryptography;
using System.Text;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Habitat candidate bar: a read-only report of Habitat and Crop candidates per rack for every built-in woodland at several
/// years (run with <c>--habitat-bar-report</c>; not part of the test count). Used for the hand-off's before/after table and the
/// Crop candidate comparison. The woodlands only grow: no marks, orders or saves.
/// </summary>
internal static class HabitatCandidateBarReport
{
    internal static readonly int[] Years = { 0, 5, 10, 20 };

    private static ForestMakerRecipe ScenarioOneStarter() => new(ForestMakerBounds.GeneratorId,
        ForestMakerBounds.GeneratorVersion, null, 40, 40, 2, 25, 1800, Year0RackClearance.StarterSeed,
        ForestMakerSpeciesMix.PureSitka, 0, 0);

    /// <summary>Every built-in woodland the player can open, by a short stable name.</summary>
    internal static IReadOnlyList<(string Name, Func<MultiAreaContinuation> Create)> Woodlands() => new (string, Func<MultiAreaContinuation>)[]
    {
        ("S1-starter", () => ForestMakerGenerator.CreateSession(ScenarioOneStand.ForFreshStart(ScenarioOneStarter())).Session),
        ("S2-working-mixed", () => WorkingMixedForestPreset.CreateSession().Session),
        ("S2-three-species", () => WorkingMixedForestPreset.CreateThreeSpeciesSession().Session),
        ("FM-sitka-edge-broadleaves", () => ForestMakerGenerator.CreateSession(ForestMakerPresets.SitkaEdgeBroadleaves064).Session),
        ("FM-pure-sitka", () => ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064).Session),
        ("FM-scots-pine-two-zone", () => ForestMakerGenerator.CreateSession(ForestMakerPresets.ScotsPineTwoZone064).Session),
        ("FM-wet-valley-birch-alder", () => ForestMakerGenerator.CreateSession(ForestMakerPresets.WetValleyBirchAlder064).Session),
        ("MA-1", () => new MultiAreaContinuation(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Phase2)),
        ("MA-1-mixed", () =>
        {
            var (experiment, options, _) = MultiAreaDemoExperiments.CreateMixedDemo();
            return new MultiAreaContinuation(experiment, MultiAreaModelSelection.Phase2, null, null, options);
        }),
        ("Demo1-mixed-showcase-3", () => Demo1RectangularWoodland.CreateSession(60, 80, 3, 20, 20, true, 418203).Session),
        ("Demo1-sitka-plantation-5", () => Demo1RectangularWoodland.CreateSession(80, 80, 5, 0, 0, true, 520731).Session),
        ("Demo1-practice-wood-2", () => Demo1RectangularWoodland.CreateSession(40, 40, 2, 0, 0, false, 204015).Session),
    };

    private static MultiAreaFence Fence(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);

    internal static int Run(string? only = null)
    {
        foreach (var (name, create) in Woodlands())
        {
            if (only is not null && name != only) continue;
            var session = create();
            int year = 0;
            foreach (int target in Years)
            {
                while (year < target)
                {
                    session.Advance(Fence(session.ReadView()), consentToCancelWork: true);
                    year++;
                }
                Print(name, year, session.ReadView());
            }
        }
        return 0;
    }

    private static void Print(string name, int year, MultiAreaSessionView view)
    {
        var m = MarteloscopeRules.Assess(MultiAreaContinuation.MarteloscopeInputsOf(view));
        var position = view.Areas.SelectMany(a => a.Trees).ToDictionary(t => t.TreeId, StringComparer.Ordinal);
        foreach (var area in view.Areas)
        {
            var rows = m.Trees.Where(r => r.AreaId == area.AreaId).ToArray();
            var habitat = rows.Where(r => r.IsHabitatCandidate).ToArray();
            int structural = rows.Count(r => r.Quality == TimberQualityClass.ClassC || DefectNotes.IsHabitatStructure(r.DefectNote));
            double minSeparation = double.PositiveInfinity;
            for (int i = 0; i < habitat.Length; i++)
                for (int j = i + 1; j < habitat.Length; j++)
                {
                    var a = position[habitat[i].TreeId];
                    var b = position[habitat[j].TreeId];
                    minSeparation = Math.Min(minSeparation, Math.Sqrt(Math.Pow(a.XM - b.XM, 2) + Math.Pow(a.ZM - b.ZM, 2)));
                }
            string ids = string.Join(",", habitat.Select(r => $"{r.TreeId}:{Short(r.DefectNote)}:{view.TreeSpecies?.GetValueOrDefault(r.TreeId) ?? "sitka"}"));
            Console.WriteLine(FormattableString.Invariant(
                $"HB|{name}|y{year}|{area.AreaId}|living={rows.Length}|structural={structural}|habitat={habitat.Length}|crop={rows.Count(r => r.IsCropCandidate)}|minsep={(double.IsInfinity(minSeparation) ? "-" : minSeparation.ToString("F1"))}|{ids}"));
        }
        foreach (var r in m.Trees.Where(r => r.Quality == TimberQualityClass.ClassC || DefectNotes.IsHabitatStructure(r.DefectNote)))
        {
            var t = position[r.TreeId];
            Console.WriteLine(FormattableString.Invariant(
                $"ST|{name}|y{year}|{r.AreaId}|{r.TreeId}|{Short(r.DefectNote)}|{view.TreeSpecies?.GetValueOrDefault(r.TreeId) ?? "sitka"}|age={r.AgeYears}|dbh={r.DbhCm:F1}|h={r.HeightM:F1}|rank={r.DbhRank}/{m.LivingCount}|{r.Vigor}|ci={r.CompetitionIndex:F2}|x={t.XM:F1}|z={t.ZM:F1}|cand={(r.IsHabitatCandidate ? 1 : 0)}|mark={(r.IsHabitatTree ? 1 : 0)}"));
        }
        var crop = m.CropCandidates.Select(r => r.TreeId).Order(StringComparer.Ordinal).ToArray();
        Console.WriteLine($"CROP|{name}|y{year}|n={crop.Length}|{CropHash(m)}|{string.Join(",", crop)}");
        Console.WriteLine($"NOTES|{name}|y{year}|{NotesHash(m)}");
    }

    /// <summary>SHA-256 prefix of the ordinal Crop candidate IDs.</summary>
    internal static string CropHash(MarteloscopeStandAssessment m) => Hash(string.Join(",",
        m.CropCandidates.Select(r => r.TreeId).Order(StringComparer.Ordinal)));

    /// <summary>SHA-256 prefix of every living stem's timber class and defect note (ordinal by tree ID).</summary>
    internal static string NotesHash(MarteloscopeStandAssessment m) => Hash(string.Join(";",
        m.Trees.Select(r => $"{r.TreeId}={r.Quality}/{r.DefectNote}")));

    private static string Hash(string text) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text)))[..16].ToLowerInvariant();

    private static string Short(string note) => note switch
    {
        DefectNotes.TrunkCavity => "cavity",
        DefectNotes.ForkedStem => "fork",
        DefectNotes.CoarseBranching => "coarse",
        DefectNotes.MinorSweep => "sweep",
        _ => "straight",
    };
}
