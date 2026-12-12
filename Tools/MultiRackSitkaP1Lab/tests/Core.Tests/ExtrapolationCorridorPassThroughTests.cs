using System.Text.Json;
using SitkaP1.Core;
using SitkaP1.Core.Extrapolation;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Extend Treatment (extrapolation Part 2): the woodland's full authoritative list of cleared extraction racks
/// (ExtractionCorridorReadouts.For, published as stage4.extractionCorridors; N racks give N - 1) passed through
/// <see cref="ExtrapolationSessionAdapter.FromSession"/> into the Part 1 engine. Sample treatments are chosen by fixed test
/// rules (largest stems at least 8 m apart as Crop Trees, their strongest neighbours within 4 m as Pending Fells), never by
/// the engine under test.
/// </summary>
internal static class ExtrapolationCorridorPassThroughTests
{
    private static readonly JsonSerializerOptions Json = new();

    private static string Ser<TV>(TV value) => JsonSerializer.Serialize(value, Json);

    private static MultiAreaFence Fence(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);

    private static double Dist(AnnualTree a, AnnualTree b) =>
        Math.Sqrt((a.XM - b.XM) * (double)(a.XM - b.XM) + (a.ZM - b.ZM) * (double)(a.ZM - b.ZM));

    private static ForestMakerRecipe Starter() => new(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
        40, 40, 2, 25, 1_800, 20261130, ForestMakerSpeciesMix.PureSitka, 0, 0);

    private static void MarkSample(MultiAreaContinuation c, string areaId)
    {
        var v = c.ReadView();
        var trees = v.Areas.Single(a => a.AreaId == areaId).Trees.Where(t => t.IsLiving).ToArray();
        var crops = new List<AnnualTree>();
        foreach (var t in trees.OrderByDescending(t => t.DbhCm).ThenBy(t => t.TreeId, StringComparer.Ordinal))
        {
            if (crops.Count == 3) break;
            if (crops.All(o => Dist(o, t) >= 8.0)) crops.Add(t);
        }
        foreach (var crop in crops) v = c.MarkCrop(Fence(v), areaId, crop.TreeId).View;
        var pending = new HashSet<string>(StringComparer.Ordinal);
        foreach (var crop in crops)
            foreach (var rival in trees.Where(t => crops.All(o => o.TreeId != t.TreeId) && !pending.Contains(t.TreeId))
                         .Select(t => (Tree: t, D: Dist(crop, t))).Where(e => e.D > 0 && e.D <= 4.0)
                         .OrderByDescending(e => e.Tree.DbhCm / e.D).ThenBy(e => e.Tree.TreeId, StringComparer.Ordinal).Take(2))
            {
                v = c.AddPending(Fence(v), areaId, rival.Tree.TreeId, "corridor pass-through sample").View;
                pending.Add(rival.Tree.TreeId);
            }
    }

    private static IEnumerable<string> ProposedIds(ExtrapolationResult result) => result.Targets
        .Where(t => t.Proposal is not null)
        .SelectMany(t => t.Proposal!.CropTrees.Select(x => x.TreeId).Concat(t.Proposal.HabitatTrees.Select(x => x.TreeId))
            .Concat(t.Proposal.Removals.Select(x => x.TreeId)));

    private static bool Inside(MultiAreaExtractionCorridor c, double x, double z) =>
        x >= c.WestXM && x <= c.EastXM && z >= c.SouthZM && z <= c.NorthZM;

    internal static void Register()
    {
        T.Add("ETP2-01 extrapolation corridors: Demo 1 stands of 2, 3, 5 and 8 racks pass all N - 1 cleared extraction racks; no proposal stands in any", () =>
        {
            foreach (var (w, l, n) in new[] { (40, 40, 2), (60, 80, 3), (80, 80, 5), (112, 120, 8) })
            {
                var recipe = Demo1RectangularWoodland.CreateRecipe(w, l, n, 0, 0, false, 418203);
                var c = ForestMakerGenerator.CreateSession(recipe).Session;
                var corridors = ExtractionCorridorReadouts.For(c.GenesisRecipe?.Recipe)!;
                T.Eq(n - 1, corridors.Count, n + " racks give " + (n - 1) + " cleared extraction racks");
                var areas = c.ReadView().Areas.Select(a => a.AreaId).ToArray();
                string source = areas[n >= 5 ? 1 : 0];
                MarkSample(c, source);
                var targets = areas.Where(a => a != source).ToArray();
                var input = ExtrapolationSessionAdapter.FromSession(c, source, targets, extractionCorridors: corridors);
                // Every stem that lies in a passed corridor is flagged (Demo 1 corridors start tree-free, so the count is 0 at Year 0).
                foreach (var stem in input.Areas.SelectMany(a => a.Stems))
                    T.Eq(corridors.Any(k => Inside(k, stem.XM, stem.ZM)), stem.InExtractionCorridor, stem.TreeId + " corridor flag");
                var result = ExtrapolationEngine.Build(input);
                T.Eq(ExtrapolationStatus.Ready, result.Status, n + "-rack sample read");
                T.Eq(n - 1, result.Targets.Count, "every other management rack is a target");
                T.True(result.Targets.All(t => areas.Contains(t.Comparability.TargetAreaId)), "targets are management racks only");
                var trees = c.ReadView().Areas.SelectMany(a => a.Trees).ToDictionary(t => t.TreeId, StringComparer.Ordinal);
                var ids = ProposedIds(result).ToArray();
                T.True(ids.Length > 0, n + "-rack stand has proposals");
                T.True(ids.All(id => !corridors.Any(k => Inside(k, trees[id].XM, trees[id].ZM))), "no proposal inside any extraction rack");
            }
        });

        T.Add("ETP2-02 extrapolation corridors: a stem inside any passed extraction rack is protected and never proposed", () =>
        {
            var c = ForestMakerGenerator.CreateSession(Starter()).Session;
            MarkSample(c, "MA-A");
            var free = ExtrapolationEngine.Build(ExtrapolationSessionAdapter.FromSession(c, "MA-A", new[] { "MA-B" }));
            var trees = c.ReadView().Areas.SelectMany(a => a.Trees).ToDictionary(t => t.TreeId, StringComparer.Ordinal);
            var first = free.Targets[0].Proposal!.CropTrees[0].TreeId;
            var second = free.Targets[0].Proposal!.Removals[^1].TreeId;
            // Two test strips through Rack 2, centred on trees the unprotected run proposed (shape of the live read-out).
            MultiAreaExtractionCorridor Strip(int i, AnnualTree t) =>
                new(i, "TEST-" + i, "MA-B", "MA-B", t.XM, t.XM - 0.6, t.XM + 0.6, 0.0, 40.0, 1.2);
            var strips = new[] { Strip(0, trees[first]), Strip(1, trees[second]) };
            var input = ExtrapolationSessionAdapter.FromSession(c, "MA-A", new[] { "MA-B" }, extractionCorridors: strips);
            var inStrips = input.Areas.Single(a => a.AreaId == "MA-B").Stems.Where(s => strips.Any(k => Inside(k, s.XM, s.ZM))).ToArray();
            T.True(inStrips.Length >= 2 && inStrips.All(s => s.InExtractionCorridor), "stems in both strips are flagged (" + inStrips.Length + ")");
            var guarded = ExtrapolationEngine.Build(input);
            var ids = ProposedIds(guarded).ToHashSet(StringComparer.Ordinal);
            T.True(!ids.Contains(first) && !ids.Contains(second), "the two trees the unprotected run proposed are no longer proposed");
            T.True(inStrips.All(s => !ids.Contains(s.TreeId)), "no stem in a strip is proposed");
            var protectedIds = guarded.Targets[0].Proposal!.Protected
                .Where(p => p.Reason == ProtectedReason.ExtractionCorridor).Select(p => p.TreeId).ToHashSet(StringComparer.Ordinal);
            T.True(inStrips.Where(s => s.State == ExtrapolationStemState.Living && !s.IsCropMark && !s.IsHabitatMark)
                .All(s => protectedIds.Contains(s.TreeId)), "free stems in the strips are reported as extraction-rack protected");
        });

        T.Add("ETP2-03 extrapolation corridors: null or empty extraction-rack list keeps the Part 1 input exactly unchanged", () =>
        {
            var c = ForestMakerGenerator.CreateSession(Starter()).Session;
            MarkSample(c, "MA-A");
            string part1 = Ser(ExtrapolationSessionAdapter.FromSession(c, "MA-A", new[] { "MA-B" }));
            T.Eq(part1, Ser(ExtrapolationSessionAdapter.FromSession(c, "MA-A", new[] { "MA-B" }, extractionCorridors: null)), "null list");
            T.Eq(part1, Ser(ExtrapolationSessionAdapter.FromSession(c, "MA-A", new[] { "MA-B" },
                extractionCorridors: Array.Empty<MultiAreaExtractionCorridor>())), "empty list");
            // The Scenario 1 starter publishes no Demo 1 read-out; its central strip still protects through the Year-0 layout.
            T.True(ExtractionCorridorReadouts.For(c.GenesisRecipe?.Recipe) is null, "starter has no Demo 1 corridor read-out");
        });

        T.Add("ETP2-04 extrapolation corridors: I-1 still refuses a sample rack with no current-year felling when corridors are passed", () =>
        {
            var recipe = Demo1RectangularWoodland.CreateRecipe(80, 80, 5, 0, 0, false, 520731);
            var c = ForestMakerGenerator.CreateSession(recipe).Session;
            var corridors = ExtractionCorridorReadouts.For(c.GenesisRecipe?.Recipe)!;
            var view = c.ReadView();
            c.MarkCrop(Fence(view), "MA-A", view.Areas[0].Trees.First(t => t.IsLiving).TreeId);
            var result = ExtrapolationEngine.Build(ExtrapolationSessionAdapter.FromSession(c, "MA-A",
                new[] { "MA-B", "MA-C", "MA-D", "MA-E" }, extractionCorridors: corridors));
            T.Eq(ExtrapolationStatus.NoCurrentYearTreatment, result.Status, "a Crop mark alone is not a current-year treatment");
            T.Eq(0, result.Targets.Count, "no target is evaluated");
        });
    }
}
