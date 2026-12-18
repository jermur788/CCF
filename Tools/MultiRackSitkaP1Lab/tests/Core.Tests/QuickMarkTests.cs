using System.Text.Json;
using SitkaP1.Core.Phase1;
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
            byte[] Save()
            {
                var save = c.CaptureSave(fence, "preview", 1);
                var header = save.Header with { SavedUtc = "2026-12-14T00:00:00Z" };
                return Phase1SaveCodec.Encode(save with { Header = header });
            }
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
            T.True(p.CropTreeIds.Length > 0 && p.CropTreeIds.ToHashSet().IsSubsetOf(c.GetCropTreeCandidates().Select(t => t.TreeId)), "coverage");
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

        foreach (int count in new[] { 3, 5 })
        {
            T.Add($"Quick-Mark {count} racks respect spacing, Habitat and Strong exclusions", () =>
            {
                var recipe = count == 3
                    ? Demo1RectangularWoodland.CreateRecipe(60, 80, 3, 20, 20, true, 418203)
                    : Demo1RectangularWoodland.CreateRecipe(80, 80, 5, 0, 0, true, 520731);
                var c = ForestMakerGenerator.CreateSession(recipe).Session;
                var v = c.ReadView();
                var trees = v.Areas.SelectMany(a => a.Trees).ToDictionary(t => t.TreeId);
                void Check(QuickMarkProposal p)
                {
                    var ids = p.CropTreeIds.ToHashSet();
                    T.True(ids.Count > count && !ids.Overlaps(p.FellTreeIds), "distinct crop and fell sets");
                    var marks = v.Areas.SelectMany(a => a.CropTreeIds.Concat(a.HabitatTreeIds)).ToArray();
                    T.True(!ids.Overlaps(marks), "existing marks unchanged");
                    double minimum = double.MaxValue;
                    foreach (var rack in p.Racks)
                    {
                        var frame = MultiAreaProjection.Of(v, v.Areas[rack.RackIndex]);
                        foreach (var id in rack.CropTreeIds)
                        {
                            var neighbours = PlayerCompetitionDiagnostics.Measure(frame, id).Neighbours;
                            T.True(!neighbours.Any(n => n.Strength == "Strong" && ids.Contains(n.TreeId)), "no Strong pairs");
                            foreach (var other in ids.Concat(marks).Where(x => x != id))
                            {
                                double dx = (double)trees[id].XM - trees[other].XM;
                                double dz = (double)trees[id].ZM - trees[other].ZM;
                                minimum = Math.Min(minimum, Math.Sqrt(dx * dx + dz * dz));
                            }
                        }
                    }
                    T.True(minimum > 5.5, "hard floor against all new and existing designations");
                    Console.WriteLine($"{count} racks, {marks.Length} marks, {ids.Count} proposed, minimum {minimum:F3} m");
                }
                var blank = c.PreviewQuickMark(Fence(v), "stand", null);
                Check(blank);
                T.True(blank.SkippedCount == 0 && blank.Racks.All(r => r.SkippedCount == 0), "no protected rivals");
                var first = blank.Racks[0];
                var habitat = first.CropTreeIds.First(id => c.GetCropTreeCandidates().Any(t =>
                    t.TreeId == id && t.Quality == TimberQualityClass.ClassA));
                v = c.MarkHabitat(Fence(v), first.AreaId, habitat).View;
                T.True(c.GetCropTreeCandidates().All(t => t.TreeId != habitat), "Habitat is excluded from crop advice");
                v = c.MarkCrop(Fence(v), first.AreaId, first.CropTreeIds.First(id => id != habitat)).View;
                var marked = c.PreviewQuickMark(Fence(v), "stand", null);
                Check(marked);
                var after = c.StageQuickMark(Fence(v), "stand", null, marked.PreviewKey).View;
                T.True(after.Areas[0].HabitatTreeIds.Contains(habitat), "staging preserves candidate Habitat");
            });
        }

        T.Add("Quick-Mark pending Prune protects a Strong competitor", () =>
        {
            var c = Stand();
            var v = c.ReadView();
            var p = c.PreviewQuickMark(Fence(v), "rack", 0);
            var id = p.FellTreeIds.First();
            var stage4 = c.ReadStage4View() with
            {
                PendingPrunes = new[] { new MultiAreaPruneOrder(v.Areas[0].AreaId, id, 2f) },
            };
            var protectedPlan = QuickMark.Propose(v, stage4, "rack", 0);
            T.True(!protectedPlan.FellTreeIds.Contains(id) && protectedPlan.SkippedCount == 1, "Prune blocks Fell");
            T.True(protectedPlan.PreviewKey != p.PreviewKey, "changed proposal on identical fence");
        });

        T.Add("Quick-Mark shared Strong rival appears once ranked by maximum contribution", () =>
        {
            var c = Stand();
            var v = c.ReadView();
            var area = v.Areas[0];
            var frame = MultiAreaProjection.Of(v, area);
            var shared = area.Trees.SelectMany(t => PlayerCompetitionDiagnostics.Measure(frame, t.TreeId).Neighbours
                .Where(n => n.Strength == "Strong").Select(n => (Target: t.TreeId, Rival: n)))
                .GroupBy(pair => pair.Rival.TreeId).First(g => g.Select(x => x.Rival.Contribution).Distinct().Count() > 1);
            foreach (var pair in shared)
                v = c.MarkCrop(Fence(v), area.AreaId, pair.Target).View;
            var p = c.PreviewQuickMark(Fence(v), "rack", 0);
            var crops = v.Areas[0].CropTreeIds.Concat(p.CropTreeIds).ToHashSet();
            var expected = crops.SelectMany(id => PlayerCompetitionDiagnostics.Measure(frame, id).Neighbours)
                .Where(n => n.Strength == "Strong" && !crops.Contains(n.TreeId))
                .OrderByDescending(n => n.Contribution).ThenBy(n => n.TreeId, StringComparer.Ordinal)
                .Select(n => n.TreeId).Distinct();
            T.Eq(1, p.FellTreeIds.Count(id => id == shared.Key), "one shared rival");
            T.True(expected.SequenceEqual(p.FellTreeIds), "maximum contribution ranking");
        });

        T.Add("Quick-Mark stops at a partial cap and reports a rack already over budget", () =>
        {
            var c = Stand();
            var v = c.ReadView();
            var area = v.Areas[0];
            var frame = MultiAreaProjection.Of(v, area);
            var stems = ExtrapolationSessionAdapter.FromSession(c, area.AreaId, Array.Empty<string>()).Areas[0].Stems;
            double total = stems.Sum(t => t.BasalAreaM2), used = 0;
            bool partial = false, singular = false;
            foreach (var stem in stems)
            {
                v = c.AddPending(Fence(v), area.AreaId, stem.TreeId, "manual").View;
                used += stem.BasalAreaM2;
                if (used < 0.30 * total) continue;
                var r = c.PreviewQuickMark(Fence(v), "rack", 0).Racks.Single();
                if (used > 0.40 * total)
                {
                    T.True(r.ProjectedRemovalPercent > 40 && r.FellTreeIds.Length == 0 &&
                        r.CapNote!.Contains("already exceed"), "over-limit warning");
                    break;
                }
                if (r.CappedCount == 0 || r.FellTreeIds.Length == 0) continue;
                var ranked = r.CropTreeIds.SelectMany(id => PlayerCompetitionDiagnostics.Measure(frame, id).Neighbours)
                    .Where(n => n.Strength == "Strong" && !v.Pending.Any(o => o.TreeId == n.TreeId))
                    .OrderByDescending(n => n.Contribution).ThenBy(n => n.TreeId, StringComparer.Ordinal)
                    .Select(n => n.TreeId).Distinct().ToArray();
                int kept = r.FellTreeIds.Length;
                T.True(ranked.Take(kept).SequenceEqual(r.FellTreeIds) && ranked.Length == kept + r.CappedCount, "prefix");
                double next = stems.Single(s => s.TreeId == ranked[kept]).BasalAreaM2;
                T.True(r.ProjectedRemovalPercent <= 40 && r.ProjectedRemovalPercent + 100 * next / total > 40, "next exceeds");
                if (r.CappedCount == 1) singular = r.CapNote!.Contains("1 removal in");
                partial = true;
            }
            T.True(partial && used > 0.40 * total, "exercised both branches");
            T.True(singular, "single removal note");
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
            var next = c.StageQuickMark(Fence(v), "rack", 0, p.PreviewKey).View;
            T.True(next.Areas[0].CropTreeIds.Contains(crop) && next.Areas[0].HabitatTreeIds.Contains(habitat), "retained");
            T.True(next.Pending.First() == v.Pending.Single() && next.Pending.Skip(1).Select(o => o.TreeId)
                .SequenceEqual(p.FellTreeIds), "preserve manual and append only previewed orders");
            T.True(next.Areas.Skip(1).All(a => a.CropTreeIds.Count == 0), "other racks unchanged");
            T.Refuses("PlayerPlanStateStale", () => c.StageQuickMark(Fence(v), "rack", 0, p.PreviewKey));
            var approved = c.Approve(Fence(next)).View;
            T.Refuses("WorkPlanAlreadyApproved", () => c.StageQuickMark(Fence(approved), "stand", null, p.PreviewKey));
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
