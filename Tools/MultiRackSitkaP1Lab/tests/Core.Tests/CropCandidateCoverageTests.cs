using SitkaP1.Core;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Crop Tree candidate coverage: the 7 m coverage fallback ("best of a bad bunch"), the relaxed 5.5 m neighbour floor, the
/// fell-queue exclusion, the first-thinning reach on the Scenario 1 starter and a 0.64 ha five-rack stand, and determinism.
/// </summary>
internal static class CropCandidateCoverageTests
{
    // Patch size. A living stem is in an "uncovered patch" when no designated Crop Tree or candidate stands within 7 m of it:
    // it sits in a disc of at least 7 m radius (about 154 m², roughly 1/65 ha) where the player has no Crop Tree to choose.
    // 7 m is the upper end of the 5–7 m young Crop Tree framework spacing, so a framework laid out at that spacing leaves no
    // stem further than that from a Crop Tree. Before this change the starter had a 10.2 m gap (10 stems beyond 7 m).
    private const double PatchRadiusM = 7.0;
    private const double FloorM = 5.5;
    private const double OldZoneM = 8.0;

    // Where the 5.5 m floor (not the safety minimums) blocks every eligible stem near a gap, the raw gap can slightly exceed
    // 7 m (measured 7.01 m on one preset); see the preset coverage test.
    private const double FloorMarginM = 0.5;

    // Owner rule (binding): the 15–20 % basal-area band is the target for a standard first thinning that removes 2 competitors
    // per Crop Tree. A pass that removes only 1 competitor per Crop Tree is intentionally a lighter thinning (about 7–12 %)
    // and is valid: it must remove something and stay below the band. 20 % is also the tutorial's upper caution for one
    // thinning (lessons/01-reading-releasing.js GUARDRAIL).
    private const double GuardrailPercent = 20.0;
    private const double BandLowPercent = 15.0;

    // An exhaustive sweep (no guardrail) must also stay near 20 %: the candidate supply itself runs out there instead of
    // inviting a 25–30 % cut. 22.5 % is "about 20 %" with room for the starter's measured 21.7 %.
    private const double ExhaustiveCeilingPercent = 22.5;

    private static ForestMakerRecipe StarterRecipe() => new(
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

    private static MultiAreaContinuation Starter() => ForestMakerGenerator.CreateSession(StarterRecipe()).Session;

    private static MultiAreaContinuation Preset(ForestMakerRecipe recipe) => ForestMakerGenerator.CreateSession(recipe).Session;

    /// <summary>The Scenario 1 starter plus every Forest Maker preset offered in the New Woodland dialog.</summary>
    private static (string Name, Func<MultiAreaContinuation> Make)[] Stands() =>
        new (string, Func<MultiAreaContinuation>)[] { ("Scenario 1 starter", Starter) }
            .Concat(ForestMakerPresets.All.Select(r => (r.PresetId!, (Func<MultiAreaContinuation>)(() => Preset(r)))))
            .ToArray();

    private static CropCandidateStem Stem(string id, float x, float z, float dbh, CrownVigor vigor = CrownVigor.Dominant,
        TimberQualityClass quality = TimberQualityClass.ClassA, bool eligible = false, bool designated = false,
        bool queued = false, bool habitat = false) =>
        new(id, x, z, dbh, vigor, eligible, designated, quality, queued, habitat);

    private static string Ids(IEnumerable<string> ids) => string.Join(",", ids);

    private static string Describe(CropCandidateSelection s) =>
        "final=" + Ids(s.CandidateIds) + " excl=" + Ids(s.ZoneExcludedIds) + " queued=" + Ids(s.FellQueuedIds) +
        " promoted=" + Ids(s.CoveragePromotedIds) + " pockets=" +
        string.Join(";", s.Pockets.Select(p => p.LeaderId + ":[" + Ids(p.KeptIds) + "]/[" + Ids(p.DroppedIds) + "]"));

    private static double Dist(AnnualTree a, AnnualTree b)
    {
        double dx = (double)a.XM - b.XM, dz = (double)a.ZM - b.ZM;
        return Math.Sqrt(dx * dx + dz * dz);
    }

    private static double BasalAreaM2(AnnualTree t) => Math.PI / 4.0 * (t.DbhCm / 100.0) * (t.DbhCm / 100.0);

    private static HashSet<string> QueuedIds(MultiAreaSessionView v) =>
        v.Pending.Concat(v.Approved?.Orders ?? Array.Empty<MultiAreaWorkOrder>())
            .Where(o => o.Action == WorkAction.Fell).Select(o => o.TreeId).ToHashSet(StringComparer.Ordinal);

    private static Dictionary<string, AnnualTree> Living(MultiAreaSessionView v) =>
        v.Areas.SelectMany(a => a.Trees).Where(t => t.IsLiving).ToDictionary(t => t.TreeId, StringComparer.Ordinal);

    /// <summary>
    /// The largest distance from a living, not-queued stem to its nearest designated Crop Tree or candidate, and the number of
    /// stems further than 7 m from one that still have a fallback-eligible stem (independently re-checked here: not ClassC,
    /// not Suppressed, not a Habitat Tree or candidate, not designated, not queued) within 7 m that is also more than 5.5 m
    /// from every Crop Tree and candidate, i.e. a gap the fallback could have closed. It must leave none.
    /// </summary>
    private static (double MaxM, int Fillable) Uncovered(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        var m = c.ReadMarteloscope();
        var queued = QueuedIds(v);
        var stand = Living(v).Values.Where(t => !queued.Contains(t.TreeId)).ToArray();
        var coverIds = c.GetCropTreeCandidates().Select(r => r.TreeId).Concat(v.Areas.SelectMany(a => a.CropTreeIds))
            .ToHashSet(StringComparer.Ordinal);
        var cover = stand.Where(t => coverIds.Contains(t.TreeId)).ToArray();
        var eligible = stand.Where(t =>
        {
            var row = m.Find(t.TreeId)!;
            return row.Quality != TimberQualityClass.ClassC && row.Vigor != CrownVigor.Suppressed && !row.IsHabitatCandidate &&
                !row.IsHabitatTree && !row.IsCropTree;
        }).ToArray();
        double max = 0.0;
        int fillable = 0;
        foreach (var t in stand)
        {
            double nearest = cover.Min(x => Dist(t, x));
            max = Math.Max(max, nearest);
            if (nearest > PatchRadiusM && eligible.Any(e => Dist(t, e) <= PatchRadiusM && cover.All(x => Dist(e, x) > FloorM)))
                fillable++;
        }
        return (max, fillable);
    }

    /// <summary>
    /// A simulated first thinning in the page's Tab order (rack order, then Z ascending, then tree ID, as orderSpatially in
    /// candidate-cycling.js): mark the next unmarked candidate as a Crop Tree, then queue for Fell its
    /// <paramref name="competitorsPerCrop"/> top-ranked competitors from the engine's competition report (skipping ones already
    /// queued and Crop Trees). With <paramref name="respectGuardrail"/>, a Crop Tree whose Fells would take the queued basal
    /// area above 20 % is unmarked and the sweep stops, as the tutorial asks. Returns the counts and the queued basal-area
    /// share in %.
    /// </summary>
    private static (int Crops, int Fells, double BaPercent) FirstThinning(MultiAreaContinuation c, bool respectGuardrail,
        int competitorsPerCrop = 2)
    {
        var v0 = c.ReadView();
        var areaOrder = v0.Areas.Select(a => a.AreaId).ToList();
        var trees = Living(v0);
        double totalBa = trees.Values.Sum(BasalAreaM2);
        double queuedBa = 0.0;
        int crops = 0, fells = 0;
        var tried = new HashSet<string>(StringComparer.Ordinal);
        while (true)
        {
            var next = c.GetCropTreeCandidates().Where(r => !r.IsCropTree && !tried.Contains(r.TreeId))
                .OrderBy(r => areaOrder.IndexOf(r.AreaId)).ThenBy(r => trees[r.TreeId].ZM)
                .ThenBy(r => r.TreeId, StringComparer.Ordinal).FirstOrDefault();
            if (next is null) break;
            tried.Add(next.TreeId);
            var v = c.MarkCrop(Fence(c.ReadView()), next.AreaId, next.TreeId).View;
            var cropIds = v.Areas.SelectMany(a => a.CropTreeIds).ToHashSet(StringComparer.Ordinal);
            var rivals = c.Competition(Fence(v), next.AreaId, next.TreeId).Competition!.TopFive
                .Where(e => e.PlannedRemoval == "None" && !cropIds.Contains(e.TreeId)).Take(competitorsPerCrop).ToArray();
            double add = rivals.Sum(e => BasalAreaM2(trees[e.TreeId]));
            if (respectGuardrail && 100.0 * (queuedBa + add) / totalBa > GuardrailPercent)
            {
                c.UnmarkCrop(Fence(c.ReadView()), next.AreaId, next.TreeId);
                break;
            }
            crops++;
            foreach (var rival in rivals)
            {
                c.AddPending(Fence(c.ReadView()), next.AreaId, rival.TreeId, "first thinning: release a Crop Tree");
                fells++;
            }
            queuedBa += add;
        }
        return (crops, fells, 100.0 * queuedBa / totalBa);
    }

    internal static void Register()
    {
        // ------------------------------------------------------------------ 1. spatial coverage
        T.Add("CCV coverage: on the Scenario 1 starter no living stem is more than 7 m from a candidate or Crop Tree (Year 0, mid-thinning, Year 5)", () =>
        {
            var c = Starter();
            var year0 = Uncovered(c);
            T.True(year0.MaxM <= PatchRadiusM, $"Year 0 largest uncovered distance {year0.MaxM:F2} m");
            T.Eq(0, year0.Fillable, "Year 0 fillable gaps");
            // Mid-thinning: the first five Crop Trees in Tab order, each with its two top competitors queued.
            var v = c.ReadView();
            var trees = Living(v);
            foreach (var cand in c.GetCropTreeCandidates().OrderBy(r => r.AreaId, StringComparer.Ordinal)
                         .ThenBy(r => trees[r.TreeId].ZM).ThenBy(r => r.TreeId, StringComparer.Ordinal).Take(5).ToArray())
            {
                if (!c.GetCropTreeCandidates().Any(r => r.TreeId == cand.TreeId)) continue;
                v = c.MarkCrop(Fence(c.ReadView()), cand.AreaId, cand.TreeId).View;
                var crops = v.Areas.SelectMany(a => a.CropTreeIds).ToHashSet(StringComparer.Ordinal);
                foreach (var rival in c.Competition(Fence(v), cand.AreaId, cand.TreeId).Competition!.TopFive
                             .Where(e => e.PlannedRemoval == "None" && !crops.Contains(e.TreeId)).Take(2).ToArray())
                    c.AddPending(Fence(c.ReadView()), cand.AreaId, rival.TreeId, "release");
            }
            T.True(c.ReadView().Pending.Count > 0, "the mid-thinning plan holds Fells");
            var mid = Uncovered(c);
            T.True(mid.MaxM <= PatchRadiusM, $"mid-thinning largest uncovered distance {mid.MaxM:F2} m");
            T.Eq(0, mid.Fillable, "mid-thinning fillable gaps");

            var later = Starter();
            while (later.ReadView().Source.EcologicalYear < 5)
                later.Advance(Fence(later.ReadView()), consentToCancelWork: true);
            var year5 = Uncovered(later);
            T.Eq(0, year5.Fillable, $"Year 5 fillable gaps (largest uncovered distance {year5.MaxM:F2} m)");
            T.True(year5.MaxM <= PatchRadiusM, $"Year 5 largest uncovered distance {year5.MaxM:F2} m");
        });

        // On the 0.64 ha presets the fallback does real work. The binding check is that it leaves no gap it was allowed to close.
        // The raw largest gap is 7 m or less on three presets; on fm-064-sitka-edge-broadleaves-v1 one Suppressed ClassB stem
        // (MA-A-0083) is 7.01 m from the nearest candidate because all 11 eligible stems within 7 m of it stand 1.9–5.2 m from
        // an existing candidate, inside the frozen 5.5 m floor (owner ruling: keep the 5–7 m framework as built). So the raw gap
        // may exceed 7 m only by a small floor-driven margin (0.5 m) and only where no fillable gap remains.
        T.Add("CCV coverage: on every Forest Maker preset no fillable gap is left and no stem is more than 7 m (+0.5 m floor margin) from a candidate (Year 0)", () =>
        {
            foreach (var recipe in ForestMakerPresets.All)
            {
                var c = Preset(recipe);
                var year0 = Uncovered(c);
                Console.WriteLine($"INFO CCV coverage {recipe.PresetId}: largest uncovered distance {year0.MaxM:F2} m, " +
                    $"{year0.Fillable} fillable gaps, {c.GetCropTreeCandidates().Count} candidates");
                T.Eq(0, year0.Fillable, recipe.PresetId + " fillable gaps");
                T.True(year0.MaxM <= PatchRadiusM + FloorMarginM, $"{recipe.PresetId} largest uncovered distance {year0.MaxM:F2} m");
            }
        });

        T.Add("CCV fallback: an uncovered patch promotes its best eligible stem; ClassC, Suppressed, Habitat and queued stems never are", () =>
        {
            var s = CropCandidateSpacing.Select(new[]
            {
                Stem("BASE", 0f, 0f, 40f, eligible: true),
                // A poor patch far from BASE: the ClassA Subdominant stem outranks the larger ClassB Dominant one.
                Stem("P-B-DOM", 30f, 30f, 30f, CrownVigor.Dominant, TimberQualityClass.ClassB),
                Stem("P-A-SUB", 31f, 30f, 25f, CrownVigor.Subdominant, TimberQualityClass.ClassA),
                Stem("P-C-DOM", 30f, 31f, 40f, CrownVigor.Dominant, TimberQualityClass.ClassC),
                Stem("P-A-SUP", 29f, 30f, 35f, CrownVigor.Suppressed, TimberQualityClass.ClassA),
                Stem("P-A-HAB", 30f, 29f, 45f, habitat: true),
                Stem("P-A-QUE", 31f, 31f, 50f, queued: true),
                // A patch of ineligible stems only: it stays uncovered rather than offering an unsafe choice.
                Stem("X-C", 60f, 60f, 30f, CrownVigor.Dominant, TimberQualityClass.ClassC),
                Stem("X-S", 61f, 60f, 30f, CrownVigor.Suppressed, TimberQualityClass.ClassA),
                Stem("X-Q", 60f, 61f, 30f, queued: true),
            });
            T.Eq("P-A-SUB", Ids(s.CoveragePromotedIds), "the best eligible stem of the poor patch is promoted, and only it");
            T.Eq("BASE,P-A-SUB", Ids(s.CandidateIds), "final candidates");

            // A row of equal eligible ClassB stems 3 m apart: promoted stems end up more than 7 m apart and cover the row.
            var row = Enumerable.Range(0, 11).Select(i => Stem("R" + i.ToString("D2"), 100f + 3f * i, 0f, 20f,
                CrownVigor.CoDominant, TimberQualityClass.ClassB)).ToArray();
            var r = CropCandidateSpacing.Select(row);
            T.Eq("R00,R03,R06,R09", Ids(r.CoveragePromotedIds), "promotions along the row (ties by ordinal ID)");
            var promoted = row.Where(x => r.IsCandidate(x.TreeId)).ToArray();
            T.True(row.All(x => promoted.Any(p => CropCandidateSpacing.DistanceM(x, p) <= PatchRadiusM)), "the whole row is covered");
            T.True(promoted.All(a => promoted.All(b => a == b || CropCandidateSpacing.DistanceM(a, b) > PatchRadiusM)),
                "two promoted stems are more than 7 m apart");
        });

        // ------------------------------------------------------------------ 2. relaxed neighbour exclusion
        T.Add("CCV neighbours: a designated Crop Tree hides only stems inside 5.5 m and queued stems (pure function)", () =>
        {
            var s = CropCandidateSpacing.Select(new[]
            {
                Stem("D", 0f, 0f, 40f, eligible: true, designated: true),
                Stem("N5", 5f, 0f, 36f, eligible: true),   // inside the floor
                Stem("N6", 0f, 6f, 35f, eligible: true),   // between the new floor and the old 8 m zone: stays
                Stem("NQ", -7f, 0f, 38f, eligible: true, queued: true), // queued for felling: hidden
                Stem("N9", 0f, -9f, 34f, eligible: true),  // beyond both: stays
            });
            T.Eq("N5", Ids(s.ZoneExcludedIds), "only the stem inside 5.5 m is floor-excluded");
            T.Eq("NQ", Ids(s.FellQueuedIds), "the queued stem is reported as queued");
            T.Eq("D,N6,N9", Ids(s.CandidateIds), "the unfelled neighbours outside the floor stay candidates");
        });

        T.Add("CCV neighbours: on the starter, designating a candidate and queuing its 2 top competitors keeps unfelled pocket choices in the 5.5–8 m band", () =>
        {
            var c = Starter();
            var v = c.ReadView();
            var pos = Living(v);
            // Gap promotions move when a Fell order changes the rack sequence. Check pocket choices for stability
            // and compare the entire recomputed set (including promotions) against the oracle below.
            var before = MarteloscopeRules.AssessWithCropSelection(MultiAreaContinuation.MarteloscopeInputsOf(v))
                .CropSelection.Pockets.SelectMany(p => p.KeptIds).ToArray();
            // The candidate with the most other candidates in the (5.5 m, 8 m] band that the old 8 m zone used to hide.
            var target = c.GetCropTreeCandidates()
                .Select(r => (Row: r, Band: before.Where(id => id != r.TreeId && Dist(pos[id], pos[r.TreeId]) > FloorM &&
                    Dist(pos[id], pos[r.TreeId]) <= OldZoneM).ToArray()))
                .OrderByDescending(x => x.Band.Length).ThenBy(x => x.Row.TreeId, StringComparer.Ordinal).First();
            T.True(target.Band.Length >= 2, "the starter has a candidate with at least two candidates 5.5–8 m away");

            v = c.MarkCrop(Fence(v), target.Row.AreaId, target.Row.TreeId).View;
            var rivals = c.Competition(Fence(v), target.Row.AreaId, target.Row.TreeId).Competition!.TopFive
                .Where(e => e.PlannedRemoval == "None").Take(2).Select(e => e.TreeId).ToArray();
            T.Eq(2, rivals.Length, "two competitors to queue");
            foreach (var id in rivals) v = c.AddPending(Fence(v), target.Row.AreaId, id, "release").View;

            var after = c.GetCropTreeCandidates().Select(r => r.TreeId).ToHashSet(StringComparer.Ordinal);
            var kept = target.Band.Where(id => !rivals.Contains(id)).ToArray();
            T.True(kept.Length >= 1, "at least one band neighbour is not one of the queued competitors");
            foreach (var id in kept)
                T.True(after.Contains(id), "unfelled neighbour " + id + " beyond 5.5 m is still a candidate");
            T.True(rivals.All(id => !after.Contains(id)), "the queued competitors are not candidates");
            T.True(after.All(id => id == target.Row.TreeId || Dist(pos[id], pos[target.Row.TreeId]) > FloorM),
                "no other candidate inside the 5.5 m floor");
            var m = c.ReadMarteloscope();
            var oracle = CropCandidatePocketTests.Oracle(CropCandidatePocketTests.OracleStemsOf(c.ReadView(), m,
                CropCandidatePocketTests.IndependentCut(c.ReadView())));
            T.Eq(Ids(oracle.Order(StringComparer.Ordinal)), Ids(after.Order(StringComparer.Ordinal)), "the set equals the oracle");
        });

        // ------------------------------------------------------------------ 3. first-thinning reach
        // Owner rule: 2 competitors per Crop Tree is the standard first thinning and must land in the 15–20 % band (guarded
        // sweep); 1 competitor per Crop Tree is a valid lighter thinning that removes something but stays below 15 %.
        T.Add("CCV thinning: 2 competitors per Crop Tree lands in 15–20 % basal area and 1 per Crop Tree is a lighter cut below 15 %, on the starter and every Forest Maker preset", () =>
        {
            foreach (var (name, make) in Stands())
            {
                var standard = FirstThinning(make(), respectGuardrail: true, competitorsPerCrop: 2);
                var lighter = FirstThinning(make(), respectGuardrail: true, competitorsPerCrop: 1);
                Console.WriteLine($"INFO CCV thinning {name}: 2 each {standard.BaPercent:F2} % ({standard.Crops} Crop Trees, " +
                    $"{standard.Fells} Fells); 1 each {lighter.BaPercent:F2} % ({lighter.Crops} Crop Trees, {lighter.Fells} Fells)");
                T.True(standard.BaPercent >= BandLowPercent && standard.BaPercent <= GuardrailPercent,
                    $"{name}: 2 competitors each, guarded sweep {standard.BaPercent:F2} % BA (owner band 15–20 %)");
                T.True(lighter.BaPercent > 0.0 && lighter.BaPercent < BandLowPercent,
                    $"{name}: 1 competitor each, guarded sweep {lighter.BaPercent:F2} % BA (a valid lighter cut: > 0 and < 15 %)");
            }
            // Without the guardrail, the starter's candidate supply itself runs out near 20 % (no runaway 25–30 % cut).
            var exhaustive = FirstThinning(Starter(), respectGuardrail: false);
            Console.WriteLine($"INFO CCV exhaustive starter {exhaustive.BaPercent:F2} % ({exhaustive.Crops} Crop Trees, {exhaustive.Fells} Fells)");
            T.True(exhaustive.BaPercent >= BandLowPercent && exhaustive.BaPercent <= ExhaustiveCeilingPercent,
                $"starter: exhaustive sweep {exhaustive.BaPercent:F2} % BA ({exhaustive.Crops} Crop Trees, {exhaustive.Fells} Fells)");
        });

        // ------------------------------------------------------------------ 4. determinism
        T.Add("CCV determinism: same input gives the same candidate list (fresh sessions, shuffled stems, area order, a full sweep)", () =>
        {
            var a = Starter();
            var b = Starter();
            T.Eq(Ids(a.GetCropTreeCandidates().Select(r => r.TreeId)), Ids(b.GetCropTreeCandidates().Select(r => r.TreeId)),
                "two fresh starter sessions");

            var stems = new[]
            {
                Stem("BASE", 0f, 0f, 40f, eligible: true), Stem("D", 12f, 0f, 30f, eligible: true, designated: true),
                Stem("Q", 18f, 0f, 33f, eligible: true, queued: true), Stem("Z", 16f, 0f, 31f, eligible: true),
                Stem("T-2", 40f, 40f, 20f, CrownVigor.CoDominant, TimberQualityClass.ClassB),
                Stem("T-1", 41f, 40f, 20f, CrownVigor.CoDominant, TimberQualityClass.ClassB),
                Stem("T-3", 47f, 40f, 20f, CrownVigor.CoDominant, TimberQualityClass.ClassB),
                Stem("T-4", 49f, 40f, 20f, CrownVigor.CoDominant, TimberQualityClass.ClassB),
            };
            string expected = Describe(CropCandidateSpacing.Select(stems));
            T.Eq("T-1,T-4", Ids(CropCandidateSpacing.Select(stems).CoveragePromotedIds), "equal stems: the lower ordinal ID wins");
            T.Eq(expected, Describe(CropCandidateSpacing.Select(stems.Reverse().ToArray())), "reversed input");
            T.Eq(expected, Describe(CropCandidateSpacing.Select(stems.Skip(3).Concat(stems.Take(3)).ToArray())), "rotated input");
            T.Eq(expected, Describe(CropCandidateSpacing.Select(stems)), "repeat call");

            var first = a.GetCropTreeCandidates()[0];
            var v = a.MarkCrop(Fence(a.ReadView()), first.AreaId, first.TreeId).View;
            var rival = a.Competition(Fence(v), first.AreaId, first.TreeId).Competition!.TopFive[0];
            a.AddPending(Fence(a.ReadView()), first.AreaId, rival.TreeId, "release");
            var inputs = MultiAreaContinuation.MarteloscopeInputsOf(a.ReadView());
            var forward = MarteloscopeRules.AssessWithCropSelection(inputs);
            var reversed = MarteloscopeRules.AssessWithCropSelection(inputs.Reverse().ToArray());
            T.True(forward.Assessment.Trees.SequenceEqual(reversed.Assessment.Trees), "marked and queued: area order");
            T.Eq(Describe(forward.CropSelection), Describe(reversed.CropSelection), "marked and queued: selection diagnostics");
            T.True(a.ReadMarteloscope().Trees.SequenceEqual(forward.Assessment.Trees), "the session read equals the pure assessment");

            var runA = Starter();
            var runB = Starter();
            T.Eq(FirstThinning(runA, respectGuardrail: true), FirstThinning(runB, respectGuardrail: true), "a full sweep repeats exactly");
            T.Eq(Ids(runA.ReadView().Pending.Select(o => o.TreeId)), Ids(runB.ReadView().Pending.Select(o => o.TreeId)),
                "the same Fells in the same order");
        });
    }
}
