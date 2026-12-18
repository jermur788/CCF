using SitkaP1.Core;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

internal static class CropCandidateBalanceTests
{
    internal static void Register()
    {
        foreach (var (name, make) in new (string, Func<MultiAreaContinuation>)[]
        {
            ("Scenario 1", CropCandidatePocketTests.Starter),
            ("Scenario 2", () => WorkingMixedForestPreset.CreateSession().Session)
        })
        {
            T.Add($"Balance {name}: local diameter and form", () =>
            {
                var c = make();
                foreach (int year in new[] { 0, 5 })
                {
                    while (c.ReadView().Source.EcologicalYear < year) Advance(c);
                    CheckLocalStrength(c, year);
                }
            });

            T.Add($"Balance {name}: every sliding rack window of eight has a choice or no safe stem", () =>
            {
                var c = make();
                CheckCoverage(c, name, 0, expectedExceptions: 0);
                for (int i = 0; i < 5; i++) Advance(c);
                CheckCoverage(c, name, 5, expectedExceptions: name == "Scenario 2" ? 1 : 0);
            });

            T.Add($"Balance {name}: marked crop exclusion applies to all promotions", () =>
            {
                var c = make();
                var v = c.ReadView();
                var trees = v.Areas.SelectMany(a => a.Trees).ToDictionary(t => t.TreeId);
                var mark = c.GetCropTreeCandidates().First();
                v = c.MarkCrop(Fence(v), mark.AreaId, mark.TreeId).View;
                T.True(v.Areas.Any(a => a.CropTreeIds.Contains(mark.TreeId)), "mark accepted");
                var others = c.GetCropTreeCandidates().Where(r => !r.IsCropTree).ToArray();
                T.True(others.Length > 0 && others.All(r => Distance(trees[mark.TreeId], trees[r.TreeId]) > 5.5),
                    "no new ring inside the marked floor");
            });
        }

        T.Add("Balance: a dropped local winner replaces a weaker fallback even across racks", () =>
        {
            var leader = new CropCandidateStem("L", 0, 0, 32, CrownVigor.Dominant, true, false);
            var neighbour = new CropCandidateStem("N", 5, 0, 26, CrownVigor.CoDominant, true, false);
            var small = new CropCandidateStem("S", 8, 0, 20, CrownVigor.Dominant, false, false, RackId: "B");
            var result = CropCandidateSpacing.Select(new[] { small, neighbour, leader });
            T.True(result.IsCandidate("N") && !result.IsCandidate("S"), "recover the healthy pocket drop");
            foreach (var unavailable in new[] { neighbour with { IsQueuedForFell = true }, neighbour with { IsHabitat = true } })
            {
                result = CropCandidateSpacing.Select(new[] { leader, unavailable, small });
                T.True(result.IsCandidate("S") && !result.IsCandidate("N"), "protected or queued neighbour cannot displace S");
            }
        });

        T.Add("Balance: rack gaps prefer the middle, break ties by ID and omit queued stems", () =>
        {
            // The adjacent rack covers the whole row radially. Only the empty rack run can trigger a promotion.
            var anchor = new CropCandidateStem("A", 0, 0, 22, CrownVigor.Dominant, true, false, RackId: "A");
            var row = Enumerable.Range(0, 8).Select(i =>
                new CropCandidateStem("R" + i, 1, i - 4, 22, CrownVigor.Dominant, false, false, RackId: "B")).ToArray();
            var result = CropCandidateSpacing.Select(row.Reverse().Append(anchor).ToArray());
            T.Eq("R2", result.CoveragePromotedIds.Single(), "first ID in the central four");
            row[0] = row[0] with { IsQueuedForFell = true };
            T.Eq(0, CropCandidateSpacing.Select(row.Append(anchor).ToArray()).CoveragePromotedIds.Count, "seven remain");
        });

        T.Add("Balance Scenario 2: the larger defective neighbour has a visible reason", () =>
        {
            var c = WorkingMixedForestPreset.CreateSession().Session;
            var m = c.ReadMarteloscope();
            var larger = m.Find("MA-A-0013")!;
            T.True(larger.DbhCm > m.Find("MA-A-0019")!.DbhCm && !larger.IsCropCandidate, "larger stem skipped");
            T.Eq(TimberQualityClass.ClassC, larger.Quality, "major defect");
            T.Eq("Coarse branching", larger.DefectNote, "tree diagnostic");
        });
    }

    private static void CheckCoverage(MultiAreaContinuation c, string name, int year, int expectedExceptions)
    {
        var m = c.ReadMarteloscope();
        var v = c.ReadView();
        var queued = v.Pending.Concat(v.Approved?.Orders ?? Array.Empty<MultiAreaWorkOrder>())
            .Where(o => o.Action == WorkAction.Fell).Select(o => o.TreeId).ToHashSet(StringComparer.Ordinal);
        int gaps = 0, exceptions = 0;
        foreach (var rack in v.Areas)
        {
            var rows = rack.Trees.Where(t => t.IsLiving && !queued.Contains(t.TreeId))
                .OrderBy(t => t.ZM).ThenBy(t => t.TreeId, StringComparer.Ordinal).Select(t => m.Find(t.TreeId)!).ToArray();
            int run = 0, longest = 0;
            for (int i = 0; i < rows.Length; i++)
            {
                run = rows[i].IsCropCandidate || rows[i].IsCropTree ? 0 : run + 1;
                longest = Math.Max(longest, run);
                if (run < 8) continue;
                if (rows[(i - 7)..(i + 1)].Any(r => !r.IsHabitatTree && !r.IsHabitatCandidate &&
                    r.Quality == TimberQualityClass.ClassA && r.Vigor != CrownVigor.Suppressed)) gaps++;
                else exceptions++;
            }
            Console.WriteLine($"INFO {name} Y{year} {rack.AreaId} candidates {rows.Count(r => r.IsCropCandidate)}, longest empty run {longest}");
        }
        Console.WriteLine($"INFO {name} Y{year} empty windows {gaps}, safety exceptions {exceptions}");
        T.Eq(0, gaps, "fillable empty windows");
        T.Eq(expectedExceptions, exceptions, "windows with no safe straight stem");
    }

    private static void CheckLocalStrength(MultiAreaContinuation c, int year)
    {
        var m = c.ReadMarteloscope();
        var living = c.ReadView().Areas.SelectMany(a => a.Trees).Where(t => t.IsLiving).ToArray();
        var clean = living.Where(t => m.Find(t.TreeId) is { Quality: TimberQualityClass.ClassA,
            Vigor: CrownVigor.Dominant or CrownVigor.CoDominant }).ToArray();
        var bypasses = (from t in living where m.Find(t.TreeId)!.IsCropCandidate
                        from n in clean where t.DbhCm <= 0.85 * n.DbhCm && Distance(t, n) <= 3.2
                        select t.TreeId + " beside " + n.TreeId).ToArray();
        T.Eq(0, bypasses.Length, "Year " + year + " " + string.Join(", ", bypasses));
    }

    private static double Distance(AnnualTree a, AnnualTree b) =>
        Math.Sqrt(Math.Pow((double)a.XM - b.XM, 2) + Math.Pow((double)a.ZM - b.ZM, 2));
}
