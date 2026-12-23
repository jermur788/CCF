using SitkaP1.Core;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Crop Tree candidate spacing: pocket capping (leader plus at most two closely matched contenders within 5 m), the hard
/// spacing floor (no candidate within 5.5 m of a designated Crop Tree), fell-queue exclusion and the 7 m coverage fallback
/// (see also CropCandidateCoverageTests). Pure-function cases use hand-placed stems so
/// every boundary is exact; the end-to-end cases go through MarteloscopeRules.Assess and real sessions (MA-1 and the
/// Scenario 1 tutorial starter stand).
/// </summary>
internal static class CropCandidatePocketTests
{
    // The calibration this file pins. A change to any constant must update these literals deliberately.
    private const double PocketRadiusM = 5.0;
    private const int MaxContenders = 3;
    private const double CloseMatchRatio = 0.90;
    private const double ExclusionRadiusM = 5.5;
    private const double CoverageRadiusM = 7.0;

    // Scenario 1 starter counts before spacing (base rule) and after both stages.
    private const int StarterBeforeA = 26, StarterBeforeB = 25, StarterAfterA = 28, StarterAfterB = 25;
    private const int StarterYear5BeforeA = 26, StarterYear5BeforeB = 23, StarterYear5AfterA = 28, StarterYear5AfterB = 25;

    // ------------------------------------------------------------------ oracle (naive, O(n²))
    // The pocket and floor logic below is an independent, deliberately naive re-implementation. The two coverage-fallback
    // passes at the end mirror the engine's specified rule closely (same order, radii and safety minimums), so they guard
    // against regressions but are not an independent derivation; CropCandidateCoverageTests checks coverage separately.

    internal readonly record struct OracleStem(string Id, float X, float Z, float Dbh, CrownVigor Vigor, bool Base, bool Designated,
        TimberQualityClass Quality = TimberQualityClass.ClassA, bool Queued = false, bool Habitat = false, string Rack = "");

    private static double Dist(OracleStem a, OracleStem b)
    {
        double dx = (double)a.X - b.X, dz = (double)a.Z - b.Z;
        return Math.Sqrt(dx * dx + dz * dz);
    }

    /// <summary>Compute local winners by exhaustive search, cap pockets, cover radial holes and rescan rack gaps.</summary>
    internal static HashSet<string> Oracle(IReadOnlyList<OracleStem> stems)
    {
        var final = new HashSet<string>(StringComparer.Ordinal);
        foreach (var s in stems)
            if (s.Base && s.Designated) final.Add(s.Id);
        var available = stems.Where(s => !s.Designated && !s.Queued && !s.Habitat &&
            s.Quality != TimberQualityClass.ClassC && s.Vigor != CrownVigor.Suppressed &&
            !stems.Any(d => d.Designated && Dist(s, d) <= ExclusionRadiusM)).ToList();
        var preferred = new Dictionary<string, OracleStem>();
        foreach (var s in available)
            preferred[s.Id] = available.Where(n => n.Quality == TimberQualityClass.ClassA &&
                    n.Vigor <= CrownVigor.CoDominant && s.Dbh <= 0.85 * n.Dbh && Dist(s, n) <= 3.2)
                .OrderByDescending(n => n.Dbh).ThenBy(n => n.Id, StringComparer.Ordinal).FirstOrDefault(s);
        var remaining = available.Where(s => s.Base && preferred[s.Id] == s).ToList();
        while (remaining.Count > 0)
        {
            var leader = remaining.OrderByDescending(s => s.Dbh).ThenBy(s => s.Id, StringComparer.Ordinal).First();
            var pocket = remaining.Where(s => Dist(s, leader) <= PocketRadiusM)
                .OrderByDescending(s => s.Dbh).ThenBy(s => s.Id, StringComparer.Ordinal).ToList();
            final.Add(leader.Id);
            int extra = 0;
            foreach (var m in pocket)
            {
                if (m.Id == leader.Id) continue;
                if (extra < MaxContenders - 1 && m.Dbh >= CloseMatchRatio * leader.Dbh && (int)m.Vigor <= (int)leader.Vigor)
                {
                    final.Add(m.Id);
                    extra++;
                }
            }
            remaining.RemoveAll(s => pocket.Any(p => p.Id == s.Id));
        }
        var cover = stems.Where(s => s.Designated || final.Contains(s.Id)).ToList();
        var fallback = available.OrderBy(s => s.Quality).ThenBy(s => s.Vigor).ThenByDescending(s => s.Dbh)
            .ThenBy(s => s.Id, StringComparer.Ordinal);
        var eligible = fallback.Where(s => preferred[s.Id] == s).ToList();
        foreach (var s in fallback)
        {
            if (cover.Any(c => Dist(s, c) <= CoverageRadiusM)) continue;
            var best = preferred[s.Id];
            if (!eligible.Contains(best)) continue;
            final.Add(best.Id);
            cover.Add(best);
        }
        // Pass 2: each still-uncovered, unqueued stem (score order) takes the best eligible stem within 7 m of it that keeps
        // 5.5 m from every designated stem and candidate.
        foreach (var s in stems.Where(x => !x.Queued).OrderByDescending(x => x.Dbh).ThenBy(x => x.Id, StringComparer.Ordinal))
        {
            if (cover.Any(c => Dist(s, c) <= CoverageRadiusM)) continue;
            var best = eligible.Where(e => Dist(e, s) <= CoverageRadiusM && !cover.Any(c => Dist(e, c) <= ExclusionRadiusM))
                .Cast<OracleStem?>().FirstOrDefault();
            if (best is null) continue;
            final.Add(best.Value.Id);
            cover.Add(best.Value);
        }
        // Find gaps afresh after each promotion, independently of the recursive split in Core.
        foreach (var rack in stems.Where(t => !t.Queued).GroupBy(t => t.Rack))
        {
            var line = rack.OrderBy(t => t.Z).ThenBy(t => t.Id, StringComparer.Ordinal).ToList();
            var options = eligible.Where(t => t.Rack == rack.Key && t.Quality == TimberQualityClass.ClassA &&
                !stems.Any(d => d.Designated && Dist(t, d) <= 8.0)).ToList();
            int start = 0;
            while (start < line.Count)
            {
                int end = line.FindIndex(start, t => t.Designated || final.Contains(t.Id));
                if (end < 0) end = line.Count;
                if (end - start >= 8)
                {
                    var gap = line.GetRange(start, end - start);
                    var pick = options.Where(gap.Contains)
                        .OrderBy(t => stems.Any(n => n.Dbh >= 1.10f * t.Dbh && Dist(t, n) <= 3.0))
                        .ThenBy(t => Math.Max(0, Math.Abs(2 * gap.IndexOf(t) + 1 - gap.Count) - 3))
                        .Cast<OracleStem?>().FirstOrDefault();
                    if (pick.HasValue)
                    {
                        final.Add(pick.Value.Id);
                        continue;
                    }
                }
                start = end + 1;
            }
        }
        return final;
    }

    /// <summary>
    /// Oracle stems for a whole assessment: positions, Crop and Habitat marks and the Fell plan from the view, base
    /// eligibility recomputed in the test from the row's DBH, vigor and quality against the independently computed top-20 %
    /// DBH cut.
    /// </summary>
    internal static OracleStem[] OracleStemsOf(MultiAreaSessionView view, MarteloscopeStandAssessment m, float cut)
    {
        var trees = view.Areas.SelectMany(a => a.Trees).Where(t => t.IsLiving).ToDictionary(t => t.TreeId, StringComparer.Ordinal);
        var designated = view.Areas.SelectMany(a => a.CropTreeIds).ToHashSet(StringComparer.Ordinal);
        var habitat = view.Areas.SelectMany(a => a.HabitatTreeIds).ToHashSet(StringComparer.Ordinal);
        var queued = view.Pending.Concat(view.Approved?.Orders ?? Array.Empty<MultiAreaWorkOrder>())
            .Where(o => o.Action == WorkAction.Fell).Select(o => o.TreeId).ToHashSet(StringComparer.Ordinal);
        return m.Trees.Select(row => new OracleStem(row.TreeId, trees[row.TreeId].XM, trees[row.TreeId].ZM, row.DbhCm, row.Vigor,
            BaseRule(row, cut), designated.Contains(row.TreeId), row.Quality, queued.Contains(row.TreeId),
            habitat.Contains(row.TreeId) || HabitatCandidateBarTests.IsStructural(row), row.AreaId)).ToArray();
    }

    internal static bool BaseRule(MarteloscopeTreeAssessment row, float cut) =>
        row.DbhCm >= cut && row.Vigor is CrownVigor.Dominant or CrownVigor.CoDominant && row.Quality == TimberQualityClass.ClassA;

    internal static float IndependentCut(MultiAreaSessionView view)
    {
        var living = view.Areas.SelectMany(a => a.Trees).Where(t => t.IsLiving)
            .OrderByDescending(t => t.DbhCm).ThenBy(t => t.TreeId, StringComparer.Ordinal).ToArray();
        return living[(int)Math.Ceiling(0.2 * living.Length) - 1].DbhCm;
    }

    // ------------------------------------------------------------------ fixtures

    private static CropCandidateStem Stem(string id, float x, float z, float dbh, CrownVigor vigor = CrownVigor.Dominant,
        bool eligible = true, bool designated = false) => new(id, x, z, dbh, vigor, eligible, designated);

    private static string Ids(IEnumerable<string> ids) => string.Join(",", ids);

    private static string Describe(CropCandidateSelection s) =>
        "base=" + Ids(s.BaseEligibleIds) + " excl=" + Ids(s.ZoneExcludedIds) + " final=" + Ids(s.CandidateIds) + " pockets=" +
        string.Join(";", s.Pockets.Select(p => p.LeaderId + ":[" + Ids(p.KeptIds) + "]/[" + Ids(p.DroppedIds) + "]"));

    // The dense pocket (all within 3 m of P01 at (8, 8)); see each stem's role in the comment.
    private static readonly (string Id, float X, float Z, float Dbh, CrownVigor Vigor)[] DensePocket =
    {
        ("P01", 8.0f, 8.0f, 40.0f, CrownVigor.Dominant),   // leader
        ("P02", 9.0f, 8.0f, 38.0f, CrownVigor.Dominant),   // matched (0.95)
        ("P03", 8.0f, 9.5f, 39.5f, CrownVigor.CoDominant), // larger than P02 but worse vigor → not matched
        ("P04", 7.0f, 7.0f, 36.0f, CrownVigor.Dominant),   // exactly 0.90 × 40 → matched (inclusive)
        ("P05", 10.0f, 9.0f, 35.9f, CrownVigor.Dominant),  // below 0.90 → tail
        ("P06", 6.5f, 9.0f, 30.0f, CrownVigor.Dominant),   // tail
        ("P07", 9.5f, 6.5f, 28.0f, CrownVigor.CoDominant), // tail
        ("P08", 7.5f, 10.0f, 26.0f, CrownVigor.Dominant),  // tail
    };

    private const string DenseKept = "P01,P02,P04";

    private static AnnualTree Tree(string id, float x, float z, float dbh, float height = 20f) =>
        new(id, x, z, 30, dbh, height, 2.0f);

    /// <summary>
    /// Synthetic woodland for Assess: the given eligible stems (authored ClassA plus their vigor) in area A, plus 42 small
    /// ClassB filler stems in area B, so the top-20 % DBH cut (rank 10 of 50) is a filler and every authored stem passes it.
    /// </summary>
    private static (MarteloscopeAreaInput[] Inputs, Dictionary<string, MarteloscopeOverride> Overrides) Synthetic(
        IEnumerable<(string Id, float X, float Z, float Dbh, CrownVigor Vigor, string Area)> eligible,
        IReadOnlyCollection<string>? cropA = null, IReadOnlyCollection<string>? cropB = null)
    {
        var overrides = new Dictionary<string, MarteloscopeOverride>(StringComparer.Ordinal);
        var a = new List<AnnualTree>();
        var b = new List<AnnualTree>();
        foreach (var s in eligible)
        {
            (s.Area == "MA-A" ? a : b).Add(Tree(s.Id, s.X, s.Z, s.Dbh));
            overrides[s.Id] = new MarteloscopeOverride(Quality: TimberQualityClass.ClassA, DefectNote: DefectNotes.StraightBole, Vigor: s.Vigor);
        }
        int filler = 0;
        for (int i = 0; i < 6; i++)
            for (int j = 0; j < 7; j++)
            {
                string id = "F" + (++filler).ToString("D2");
                b.Add(Tree(id, 28f + 2f * i, 5f + 2f * j, 12f, 9f));
                overrides[id] = new MarteloscopeOverride(Quality: TimberQualityClass.ClassB);
            }
        var empty = Array.Empty<string>();
        return (new[]
        {
            new MarteloscopeAreaInput("MA-A", 0.04f, a, cropA ?? empty, empty),
            new MarteloscopeAreaInput("MA-B", 0.04f, b, cropB ?? empty, empty),
        }, overrides);
    }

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

    internal static MultiAreaContinuation Starter() => ForestMakerGenerator.CreateSession(StarterRecipe()).Session;

    private static Dictionary<string, AnnualTree> Positions(MultiAreaSessionView v) =>
        v.Areas.SelectMany(a => a.Trees).Where(t => t.IsLiving).ToDictionary(t => t.TreeId, StringComparer.Ordinal);

    private static double Dist(AnnualTree a, AnnualTree b)
    {
        double dx = (double)a.XM - b.XM, dz = (double)a.ZM - b.ZM;
        return Math.Sqrt(dx * dx + dz * dz);
    }

    private static string[] CandidateIds(MultiAreaContinuation c) => c.GetCropTreeCandidates().Select(r => r.TreeId).ToArray();

    /// <summary>The per-row flags of ReadMarteloscope agree with GetCropTreeCandidates and with the independent oracle.</summary>
    private static void FlagsAgree(MultiAreaContinuation c, string what)
    {
        var view = c.ReadView();
        var m = c.ReadMarteloscope();
        var list = CandidateIds(c).ToHashSet(StringComparer.Ordinal);
        var oracle = Oracle(OracleStemsOf(view, m, IndependentCut(view)));
        foreach (var row in m.Trees)
        {
            T.Eq(list.Contains(row.TreeId), row.IsCropCandidate, what + ": list vs row flag " + row.TreeId);
            T.Eq(oracle.Contains(row.TreeId), row.IsCropCandidate, what + ": oracle vs row flag " + row.TreeId);
        }
    }

    internal static void Register()
    {
        T.Add("CPC calibration: pocket 5 m, 3 per pocket, close match 0.90, designated floor 5.5 m, coverage 7 m", () =>
        {
            T.Eq(PocketRadiusM, CropCandidateSpacingCalibration.PocketRadiusM, "pocket radius");
            T.Eq(MaxContenders, CropCandidateSpacingCalibration.MaxContendersPerPocket, "max contenders");
            T.Eq(CloseMatchRatio, CropCandidateSpacingCalibration.CloseMatchMinDbhRatio, "close-match DBH ratio");
            T.Eq(ExclusionRadiusM, CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM, "designated hard floor");
            T.Eq(CoverageRadiusM, CropCandidateSpacingCalibration.CoverageRadiusM, "coverage radius");
        });

        // ------------------------------------------------------------------ 1. dense pocket
        T.Add("CPC pocket: a dense 8-stem pocket keeps exactly the leader and its top two matched contenders (pure function)", () =>
        {
            var s = CropCandidateSpacing.Select(DensePocket.Select(p => Stem(p.Id, p.X, p.Z, p.Dbh, p.Vigor)).ToArray());
            T.Eq(DenseKept, Ids(s.CandidateIds), "survivors");
            T.Eq(1, s.Pockets.Count, "one pocket");
            T.Eq("P01", s.Pockets[0].LeaderId, "leader");
            T.Eq("P01,P02,P04", Ids(s.Pockets[0].KeptIds), "kept in score order");
            T.Eq("P03,P05,P06,P07,P08", Ids(s.Pockets[0].DroppedIds), "dropped tail in score order");
            T.Eq(0, s.ZoneExcludedIds.Count, "no designated zone");
        });

        T.Add("CPC pocket: the same dense pocket through MarteloscopeRules.Assess (authored ClassA overrides) keeps the same three", () =>
        {
            var (inputs, overrides) = Synthetic(DensePocket.Select(p => (p.Id, p.X, p.Z, p.Dbh, p.Vigor, "MA-A")));
            var (m, sel) = MarteloscopeRules.AssessWithCropSelection(inputs, overrides);
            T.Eq(12f, m.CropCandidateMinDbhCm, "the DBH cut is a filler stem");
            T.Eq("P01,P02,P03,P04,P05,P06,P07,P08", Ids(sel.BaseEligibleIds), "all eight pocket stems are base-eligible");
            T.Eq(DenseKept, Ids(m.CropCandidates.Select(r => r.TreeId)), "candidate list");
            foreach (var p in DensePocket)
                T.Eq(DenseKept.Split(',').Contains(p.Id), m.Find(p.Id)!.IsCropCandidate, "row flag " + p.Id);
            T.True(m.Trees.Where(r => r.TreeId.StartsWith('F')).All(r => !r.IsCropCandidate), "fillers are never candidates");
            T.Eq(DenseKept, Ids(MarteloscopeRules.Assess(inputs, overrides).CropCandidates.Select(r => r.TreeId)), "Assess agrees");
        });

        // ------------------------------------------------------------------ 2. variants
        T.Add("CPC variants: three matched keeps the top two; one matched keeps two; none matched keeps the leader only", () =>
        {
            var cap = CropCandidateSpacing.Select(new[]
            {
                Stem("A1", 0f, 0f, 40f), Stem("A2", 1f, 0f, 39f), Stem("A3", 0f, 1f, 38f), Stem("A4", 1f, 1f, 37f),
            });
            T.Eq("A1,A2,A3", Ids(cap.CandidateIds), "three matched: the top two contenders survive");
            T.Eq("A4", Ids(cap.Pockets[0].DroppedIds), "the third matched contender is capped");

            var one = CropCandidateSpacing.Select(new[]
            {
                Stem("B1", 0f, 0f, 40f), Stem("B2", 1f, 0f, 37f), Stem("B3", 0f, 1f, 30f), Stem("B4", 1f, 1f, 25f),
            });
            T.Eq("B1,B2", Ids(one.CandidateIds), "one matched: two survive");

            var none = CropCandidateSpacing.Select(new[]
            {
                Stem("C1", 0f, 0f, 40f), Stem("C2", 1f, 0f, 35f), Stem("C3", 0f, 1f, 30f, CrownVigor.CoDominant),
            });
            T.Eq("C1", Ids(none.CandidateIds), "none matched: the leader alone survives");
        });

        T.Add("CPC variants: a larger but lower-vigor neighbour is not matched; a better-vigor one is; DBH exactly at 0.90 is matched", () =>
        {
            var vigor = CropCandidateSpacing.Select(new[]
            {
                Stem("D1", 0f, 0f, 40f, CrownVigor.Dominant), Stem("D2", 1f, 0f, 39.9f, CrownVigor.CoDominant),
                Stem("D3", 0f, 1f, 30f, CrownVigor.Dominant),
            });
            T.Eq("D1", Ids(vigor.CandidateIds), "a 39.9 cm CoDominant beside a Dominant leader is not matched");
            T.True(!CropCandidateSpacing.IsCloseMatch(Stem("x", 0f, 0f, 39.9f, CrownVigor.CoDominant), Stem("L", 0f, 0f, 40f)), "worse vigor");
            T.True(CropCandidateSpacing.IsCloseMatch(Stem("x", 0f, 0f, 38f, CrownVigor.Dominant),
                Stem("L", 0f, 0f, 40f, CrownVigor.CoDominant)), "better vigor than a CoDominant leader is matched");

            var ratio = CropCandidateSpacing.Select(new[]
            {
                Stem("E1", 0f, 0f, 20f), Stem("E2", 1f, 0f, 18f), Stem("E3", 0f, 1f, 17.99f),
            });
            T.Eq("E1,E2", Ids(ratio.CandidateIds), "18.0 / 20.0 = 0.90 exactly is matched; 17.99 is not");
            T.Eq("E3", Ids(ratio.Pockets[0].DroppedIds), "17.99 dropped although the pocket had room");
        });

        // ------------------------------------------------------------------ 3. determinism and ties
        T.Add("CPC determinism: equal DBH → lower ordinal ID leads; shuffled input and repeat calls give the identical result", () =>
        {
            var tie = CropCandidateSpacing.Select(new[]
            {
                Stem("T-002", 0f, 0f, 30f, CrownVigor.Dominant), Stem("T-001", 2f, 0f, 30f, CrownVigor.CoDominant),
            });
            T.Eq("T-001", tie.Pockets[0].LeaderId, "equal DBH: the lower ordinal ID leads");
            T.Eq(1, tie.Pockets.Count, "one pocket");

            var stems = DensePocket.Select(p => Stem(p.Id, p.X, p.Z, p.Dbh, p.Vigor))
                .Concat(new[] { Stem("Q1", 30f, 30f, 33f), Stem("Q2", 31f, 30f, 33f), Stem("Q3", 30f, 31f, 30f),
                    Stem("K1", 20f, 20f, 25f, eligible: false, designated: true), Stem("Q4", 24f, 20f, 31f) })
                .ToArray();
            string expected = Describe(CropCandidateSpacing.Select(stems));
            T.Eq(expected, Describe(CropCandidateSpacing.Select(stems.Reverse().ToArray())), "reversed input");
            T.Eq(expected, Describe(CropCandidateSpacing.Select(stems.Skip(5).Concat(stems.Take(5)).ToArray())), "rotated input");
            T.Eq(expected, Describe(CropCandidateSpacing.Select(stems.OrderBy(s => s.TreeId.Length).ThenByDescending(s => s.TreeId,
                StringComparer.Ordinal).ToArray())), "re-sorted input");
            T.Eq(expected, Describe(CropCandidateSpacing.Select(stems)), "repeat call");
            T.Eq("Q4", Ids(CropCandidateSpacing.Select(stems).ZoneExcludedIds), "the designated stem's zone");
        });

        T.Add("CPC determinism: reversed area order gives the identical assessment on the Scenario 1 starter, marked and unmarked", () =>
        {
            var c = Starter();
            var inputs = MultiAreaContinuation.MarteloscopeInputsOf(c.ReadView());
            T.True(MarteloscopeRules.Assess(inputs).Trees.SequenceEqual(MarteloscopeRules.Assess(inputs.Reverse().ToArray()).Trees),
                "unmarked rows");
            var first = c.GetCropTreeCandidates()[0];
            c.MarkCrop(Fence(c.ReadView()), first.AreaId, first.TreeId);
            inputs = MultiAreaContinuation.MarteloscopeInputsOf(c.ReadView());
            var forward = MarteloscopeRules.AssessWithCropSelection(inputs);
            var reversed = MarteloscopeRules.AssessWithCropSelection(inputs.Reverse().ToArray());
            T.True(forward.Assessment.Trees.SequenceEqual(reversed.Assessment.Trees), "marked rows");
            T.Eq(Describe(forward.CropSelection), Describe(reversed.CropSelection), "marked selection diagnostics");
            T.True(c.ReadMarteloscope().Trees.SequenceEqual(forward.Assessment.Trees), "the session read equals the pure assessment");
        });

        // ------------------------------------------------------------------ 4. radius boundaries
        T.Add("CPC radius: a stem at exactly 5 m joins the leader's pocket; one just beyond leads its own", () =>
        {
            var s = CropCandidateSpacing.Select(new[]
            {
                Stem("L", 10f, 10f, 40f), Stem("AT5", 15f, 10f, 20f), Stem("BEYOND", 10f, 15.001f, 20f),
            });
            T.Eq(2, s.Pockets.Count, "two pockets");
            T.Eq("L:[L]/[AT5]", s.Pockets[0].LeaderId + ":[" + Ids(s.Pockets[0].KeptIds) + "]/[" + Ids(s.Pockets[0].DroppedIds) + "]",
                "the 5 m stem is in L's pocket and, unmatched, dropped");
            T.Eq("BEYOND", s.Pockets[1].LeaderId, "the stem beyond 5 m leads its own pocket");
            T.Eq("BEYOND,L", Ids(s.CandidateIds), "survivors");
        });

        T.Add("CPC radius: a stem at exactly 5.5 m from a designated tree is excluded; one just beyond is not; the mark keeps its flag", () =>
        {
            var s = CropCandidateSpacing.Select(new[]
            {
                Stem("D", 30f, 30f, 35f, designated: true), Stem("AT55", 35.5f, 30f, 30f), Stem("BEYOND", 30f, 35.501f, 30f),
                Stem("NOTBASE", 32f, 30f, 36f, eligible: false),
            });
            T.Eq("AT55", Ids(s.ZoneExcludedIds), "exactly 5.5 m is inside the floor");
            T.Eq("BEYOND,D", Ids(s.CandidateIds), "beyond 5.5 m stays; the designated tree keeps its base flag");
            T.Eq(0, s.CoveragePromotedIds.Count, "every stem is within 7 m of D or BEYOND, so nothing is promoted");
            T.True(s.Pockets.All(p => p.LeaderId != "D" && !p.KeptIds.Contains("D") && !p.DroppedIds.Contains("D")),
                "the designated tree takes no part in pockets");

            var notBase = CropCandidateSpacing.Select(new[] { Stem("D", 30f, 30f, 35f, eligible: false, designated: true) });
            T.Eq(0, notBase.CandidateIds.Count, "a designated tree that is not base-eligible gains no flag");
            var ghost = CropCandidateSpacing.Select(new[] { Stem("S", 0f, 0f, 30f) });
            T.Eq("S", Ids(ghost.CandidateIds), "a designated ID that is not among the living stems has no zone");
        });

        T.Add("CPC zone: a designated tree in one rack clears a candidate in the other rack (synthetic two-area Assess)", () =>
        {
            // Only the two authored stems are compared; the filler block is far away and may receive its own fallback candidate.
            static string Authored(MarteloscopeStandAssessment m) =>
                Ids(m.CropCandidates.Where(r => !r.TreeId.StartsWith('F')).Select(r => r.TreeId));
            var stems = new[] { ("D", 19f, 10f, 40f, CrownVigor.Dominant, "MA-A"), ("S", 24f, 10f, 38f, CrownVigor.Dominant, "MA-B") };
            var (unmarked, o1) = Synthetic(stems);
            var before = MarteloscopeRules.Assess(unmarked, o1);
            T.True(before.Find("S")!.IsCropCandidate && before.Find("D")!.IsCropCandidate, "both are candidates before the mark");
            var (marked, o2) = Synthetic(stems, cropA: new[] { "D" });
            var after = MarteloscopeRules.Assess(marked, o2);
            T.True(after.Find("D")!.IsCropTree && after.Find("D")!.IsCropCandidate, "the marked tree keeps its flag");
            T.True(!after.Find("S")!.IsCropCandidate, "the other rack's stem 5 m away is cleared");
            T.Eq("D", Authored(after), "candidate list");
            var (habitat, o3) = Synthetic(stems);
            habitat[0] = habitat[0] with { HabitatTreeIds = new[] { "D" } };
            T.Eq("S", Authored(MarteloscopeRules.Assess(habitat, o3)), "a Habitat mark excludes a base crop candidate");
        });

        // ------------------------------------------------------------------ 5. mark → clear, unmark → restore (real session)
        T.Add("CPC session: MarkCrop clears candidates inside 5.5 m of the mark (list and rows); UnmarkCrop restores the exact set", () =>
        {
            var c = Starter();
            var pos = Positions(c.ReadView());
            var before = CandidateIds(c);
            // Only a base choice retains its flag after marking. Pick one with neighbours so the clear is visible.
            float cut = IndependentCut(c.ReadView());
            var target = c.GetCropTreeCandidates()
                .Where(r => BaseRule(r, cut))
                .Select(r => (Row: r, Near: before.Count(id => id != r.TreeId && Dist(pos[id], pos[r.TreeId]) <= ExclusionRadiusM)))
                .OrderByDescending(x => x.Near).ThenBy(x => x.Row.TreeId, StringComparer.Ordinal).First();
            T.True(target.Near > 0, "the starter has a candidate with another candidate inside 5.5 m");

            c.MarkCrop(Fence(c.ReadView()), target.Row.AreaId, target.Row.TreeId);
            var after = CandidateIds(c);
            T.True(after.Contains(target.Row.TreeId), "the marked tree keeps its own base flag");
            T.True(after.All(id => id == target.Row.TreeId || Dist(pos[id], pos[target.Row.TreeId]) > ExclusionRadiusM),
                "no other candidate inside the mark's 5.5 m floor (list)");
            var m = c.ReadMarteloscope();
            T.True(m.Find(target.Row.TreeId)!.IsCropTree && m.Find(target.Row.TreeId)!.IsCropCandidate, "marked row");
            T.True(m.Trees.All(r => r.TreeId == target.Row.TreeId || !r.IsCropCandidate ||
                Dist(pos[r.TreeId], pos[target.Row.TreeId]) > ExclusionRadiusM), "no other candidate inside the zone (rows)");
            T.True(before.Any(id => id != target.Row.TreeId && !after.Contains(id) &&
                Dist(pos[id], pos[target.Row.TreeId]) <= ExclusionRadiusM), "at least one earlier candidate was cleared");
            FlagsAgree(c, "marked");

            c.UnmarkCrop(Fence(c.ReadView()), target.Row.AreaId, target.Row.TreeId);
            T.Eq(Ids(before), Ids(CandidateIds(c)), "unmark restores the exact pre-mark candidate set");
            FlagsAgree(c, "unmarked");
        });

        T.Add("CPC session: on the Scenario 1 starter the extraction strip is wider than the 5.5 m floor, so a rack-A mark keeps the nearest rack-B base candidate", () =>
        {
            var c = Starter();
            var view = c.ReadView();
            var pos = Positions(view);
            var (m0, sel0) = MarteloscopeRules.AssessWithCropSelection(MultiAreaContinuation.MarteloscopeInputsOf(view));
            var promoted = sel0.CoveragePromotedIds.ToHashSet(StringComparer.Ordinal);
            var rackA = view.Areas.Single(a => a.AreaId == "MA-A").Trees.Where(t => t.IsLiving).ToArray();
            // The closest (living rack-A stem, rack-B base candidate) pair; ties by ordinal IDs.
            var pair = m0.CropCandidates.Where(s => s.AreaId == "MA-B" && !promoted.Contains(s.TreeId))
                .SelectMany(s => rackA.Select(d => (D: d, S: s, Distance: Dist(d, pos[s.TreeId]))))
                .OrderBy(p => p.Distance).ThenBy(p => p.S.TreeId, StringComparer.Ordinal).ThenBy(p => p.D.TreeId, StringComparer.Ordinal)
                .First();
            T.True(pair.Distance > ExclusionRadiusM, "the nearest rack-A stem to a rack-B base candidate is beyond the 5.5 m floor");
            c.MarkCrop(Fence(c.ReadView()), "MA-A", pair.D.TreeId);
            T.True(c.ReadMarteloscope().Find(pair.D.TreeId)!.IsCropTree, "the rack-A stem is designated");
            T.True(c.ReadMarteloscope().Find(pair.S.TreeId)!.IsCropCandidate, "the rack-B candidate is not hidden");
            FlagsAgree(c, "cross-rack mark");
            // Cross-rack clearing inside the floor is proven by the synthetic two-area case above.
        });

        // ------------------------------------------------------------------ 6. Scenario 1 starter, both racks
        T.Add("CPC starter: Year 0 and Year 5 counts per rack, candidates base-eligible or promoted, no pocket over 3, rows equal the oracle", () =>
        {
            var c = Starter();
            foreach (var (year, beforeA, beforeB, afterA, afterB) in new[]
            {
                (0, StarterBeforeA, StarterBeforeB, StarterAfterA, StarterAfterB),
                (5, StarterYear5BeforeA, StarterYear5BeforeB, StarterYear5AfterA, StarterYear5AfterB),
            })
            {
                while (c.ReadView().Source.EcologicalYear < year)
                    c.Advance(Fence(c.ReadView()), consentToCancelWork: true);
                var view = c.ReadView();
                T.Eq(2, view.Areas.Count, "two racks");
                var (m, sel) = MarteloscopeRules.AssessWithCropSelection(MultiAreaContinuation.MarteloscopeInputsOf(view));
                float cut = IndependentCut(view);
                var baseIds = m.Trees.Where(r => BaseRule(r, cut)).Select(r => r.TreeId).ToArray();
                T.Eq(Ids(baseIds), Ids(sel.BaseEligibleIds), $"Y{year} base-eligible set equals the independent base rule");
                int BaseIn(string area) => m.Trees.Count(r => r.AreaId == area && BaseRule(r, cut));
                int FinalIn(string area) => m.Trees.Count(r => r.AreaId == area && r.IsCropCandidate);
                T.Eq(beforeA, BaseIn("MA-A"), $"Y{year} rack A before");
                T.Eq(beforeB, BaseIn("MA-B"), $"Y{year} rack B before");
                T.Eq(afterA, FinalIn("MA-A"), $"Y{year} rack A after");
                T.Eq(afterB, FinalIn("MA-B"), $"Y{year} rack B after");
                T.True(m.CropCandidates.All(r => BaseRule(r, cut) || sel.CoveragePromotedIds.Contains(r.TreeId)),
                    $"Y{year} every candidate is base-eligible or a coverage promotion");
                T.True(sel.Pockets.All(p => p.KeptIds.Count <= MaxContenders), $"Y{year} no pocket keeps more than 3");
                T.True(sel.Pockets.Any(p => p.DroppedIds.Count > 0), $"Y{year} at least one pocket was capped");
                var oracle = Oracle(OracleStemsOf(view, m, cut));
                foreach (var row in m.Trees)
                    T.Eq(oracle.Contains(row.TreeId), row.IsCropCandidate, $"Y{year} oracle " + row.TreeId);
                T.True(c.ReadMarteloscope().Trees.SequenceEqual(m.Trees), $"Y{year} session read equals the pure assessment");
            }
        });
    }
}
