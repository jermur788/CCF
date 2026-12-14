using System.Text.Json;
using SitkaP1.Core.Extrapolation;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

internal static class QuickMarkTests
{
    private static MultiAreaContinuation Stand() => ForestMakerGenerator.CreateSession(
        Demo1RectangularWoodland.CreateRecipe(60, 40, 3, 0, 0, false, 418203)).Session;

    internal static void Register()
    {
        T.Add("Quick-Mark deterministic preview preserves committed state, RNG and history", () =>
        {
            var c = Stand();
            Advance(c);
            var root = Root(c);
            var fence = Fence(c.ReadView());
            byte[] Save() => c.CaptureSaveBytes(fence, "preview", 1).Bytes;
            var before = Save();
            var first = c.PreviewQuickMark(fence, "stand", null);
            T.Eq(JsonSerializer.Serialize(first), JsonSerializer.Serialize(c.PreviewQuickMark(fence, "stand", null)), "repeat");
            T.True(ReferenceEquals(root, Root(c)) && before.SequenceEqual(Save()), "root and save bytes unchanged");
            T.Eq(1, c.ReadView().AnnualHistory.Count, "history");
        });

        T.Add("Quick-Mark rack matches stand slice and authoritative candidates and Strong ranking", () =>
        {
            var c = Stand();
            var v = c.ReadView();
            var p = c.PreviewQuickMark(Fence(v), "stand", null);
            T.Eq(3, p.Racks.Length, "all racks");
            T.True(p.CropTreeIds.ToHashSet().SetEquals(c.GetCropTreeCandidates().Select(t => t.TreeId)), "coverage");
            T.True(p.FellTreeIds.Length > 0, "has Strong competitors");
            foreach (var r in p.Racks)
            {
                var one = c.PreviewQuickMark(Fence(v), "rack", r.RackIndex);
                T.Eq(JsonSerializer.Serialize(r), JsonSerializer.Serialize(one.Racks.Single()), "scope");
                var frame = MultiAreaProjection.Of(v, v.Areas[r.RackIndex]);
                var ranked = r.CropTreeIds.SelectMany(id => PlayerCompetitionDiagnostics.Measure(frame, id).Neighbours)
                    .Where(n => n.Strength == "Strong" && !r.CropTreeIds.Contains(n.TreeId))
                    .OrderByDescending(n => n.Contribution).ThenBy(n => n.TreeId, StringComparer.Ordinal)
                    .Select(n => n.TreeId).Distinct().ToArray();
                T.True(ranked.Take(ranked.Length - r.CappedCount).SequenceEqual(r.FellTreeIds), "exact Strong prefix");
                T.True(r.ProjectedRemovalPercent <= 40, "within limit");
            }
        });

        T.Add("Quick-Mark preserves manual marks and orders and rejects stale or approved plans", () =>
        {
            var c = Stand();
            var v = c.ReadView();
            var r = c.PreviewQuickMark(Fence(v), "rack", 0).Racks.Single();
            var crop = r.CropTreeIds[0];
            var habitat = r.FellTreeIds[0];
            var pending = r.CropTreeIds[1];
            v = c.MarkCrop(Fence(v), r.AreaId, crop).View;
            v = c.MarkHabitat(Fence(v), r.AreaId, habitat).View;
            v = c.AddPending(Fence(v), r.AreaId, pending, "manual").View;
            var p = c.PreviewQuickMark(Fence(v), "rack", 0);
            T.True(!p.CropTreeIds.Concat(p.FellTreeIds).Intersect(new[] { crop, habitat, pending }).Any(), "protected");
            var next = c.StageQuickMark(Fence(v), "rack", 0).View;
            T.True(next.Areas[0].CropTreeIds.Contains(crop) && next.Areas[0].HabitatTreeIds.Contains(habitat), "retained");
            T.True(next.Pending.First() == v.Pending.Single() && next.Pending.Skip(1).Select(o => o.TreeId)
                .SequenceEqual(p.FellTreeIds), "preserve manual and append only previewed orders");
            T.True(next.Areas.Skip(1).All(a => a.CropTreeIds.Count == 0), "other racks unchanged");
            T.Refuses("PlayerPlanStateStale", () => c.StageQuickMark(Fence(v), "rack", 0));
            var approved = c.Approve(Fence(next)).View;
            T.Refuses("WorkPlanAlreadyApproved", () => c.StageQuickMark(Fence(approved), "stand", null));
        });

        T.Add("Quick-Mark releases an existing Crop Tree even when it is outside candidate coverage", () =>
        {
            var c = Stand();
            var v = c.ReadView();
            var area = v.Areas[0];
            var frame = MultiAreaProjection.Of(v, area);
            var candidates = c.GetCropTreeCandidates().Select(t => t.TreeId).ToHashSet();
            var pair = area.Trees.Where(t => !candidates.Contains(t.TreeId))
                .SelectMany(t => PlayerCompetitionDiagnostics.Measure(frame, t.TreeId).Neighbours
                    .Where(n => n.Strength == "Strong" && !candidates.Contains(n.TreeId))
                    .Select(n => (Crop: t.TreeId, Rival: n.TreeId))).First();
            v = c.MarkCrop(Fence(v), area.AreaId, pair.Crop).View;
            var p = c.PreviewQuickMark(Fence(v), "rack", 0);
            T.True(!p.CropTreeIds.Contains(pair.Crop) && p.FellTreeIds.Contains(pair.Rival), "release existing mark");
        });

        T.Add("Quick-Mark same-year cuts plus pending Fells constrain only their rack", () =>
        {
            var c = Stand();
            var v = c.ReadView();
            var area = v.Areas[0];
            var stems = ExtrapolationSessionAdapter.FromSession(c, area.AreaId, Array.Empty<string>()).Areas[0].Stems;
            double total = stems.Sum(t => t.BasalAreaM2), used = 0;
            foreach (var t in stems.OrderByDescending(t => t.BasalAreaM2))
            {
                if (used + t.BasalAreaM2 > total * 0.40) continue;
                v = c.AddPending(Fence(v), area.AreaId, t.TreeId, "manual thinning").View;
                used += t.BasalAreaM2;
                if (used >= total * 0.18 && v.Events.Count == 0)
                {
                    v = c.Approve(Fence(v)).View;
                    v = c.Execute(Fence(v), v.Approved!.PlanId, v.Approved.ExecutionKey).View;
                }
            }
            T.True(v.Events.Count > 0 && v.Pending.Count > 0 && used / total > 0.39, "both sources");
            var p = c.PreviewQuickMark(Fence(v), "stand", null);
            var r = p.Racks[0];
            T.True(r.CappedCount > 0 && r.CapNote!.Contains("40%") && r.FellTreeIds.Length == 0, "stop at limit");
            T.True(Math.Abs(r.ProjectedRemovalPercent - 100 * used / total) < 1e-8, "pre-cut denominator");
            T.True(p.Racks.Skip(1).Any(x => x.FellTreeIds.Length > 0), "other racks independent");
            T.True(!p.CropTreeIds.Concat(p.FellTreeIds).Intersect(v.Pending.Select(o => o.TreeId)
                .Concat(v.Areas[0].Trees.Where(t => !t.IsLiving).Select(t => t.TreeId))).Any(), "no repeats");
        });
    }
}
