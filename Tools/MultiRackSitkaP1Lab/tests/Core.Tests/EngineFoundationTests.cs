using SitkaP1.Core.Phase1;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

/// <summary>
/// MULTI-2D-ENGINE-FOUNDATION-V1: marteloscope quality/vigor (R1), Habitat Trees (R2), candidates (R3; spaced crop), batch
/// pruning (R4) and pre-thinning baselines / per-tree growth history (R5). Every stand is a real benchmark build (MA-1 and the
/// 0.64 ha Forest Maker presets) except the boundary fixture, which is hand-built so each edge value is exact.
/// </summary>
internal static class EngineFoundationTests
{
    private const double Tolerance = 1e-9;

    private static MultiAreaContinuation Ma1Stage4() => new(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Stage4);

    private static MultiAreaContinuation Preset(string presetId) =>
        ForestMakerGenerator.CreateSession(ForestMakerPresets.ByPresetId(presetId)).Session;

    private static void Near(double expected, double actual, string what, double tolerance = Tolerance) =>
        T.True(Math.Abs(expected - actual) <= tolerance, $"{what}: expected {expected:R}, got {actual:R}");

    private static void SameAssessment(MarteloscopeStandAssessment a, MarteloscopeStandAssessment b, string what)
    {
        T.Eq(a.LivingCount, b.LivingCount, what + " living");
        T.Eq(a.TopHeightM, b.TopHeightM, what + " top height");
        T.Eq(a.CropCandidateMinDbhCm, b.CropCandidateMinDbhCm, what + " crop cut");
        for (int i = 0; i < a.Trees.Count; i++)
            T.Eq(a.Trees[i], b.Trees[i], what + " row " + a.Trees[i].TreeId);
    }

    private static MultiAreaSessionView Mark(MultiAreaContinuation c, string areaId, string treeId) =>
        c.MarkCrop(Fence(c.ReadView()), areaId, treeId).View;

    private static string AreaOf(MultiAreaSessionView v, string treeId) =>
        v.Areas.Single(a => a.Trees.Any(t => t.TreeId == treeId)).AreaId;

    // Hand-built boundary woodland: a 4 × 4 filler grid (16 cm, 12 m, 4 m apart) sets the stand medians; the batch-prune
    // boundary stems sit between grid rows with slenderness close to the filler's so none reads as ClassC.
    private static readonly (int X, int Y, int Age, int DbhMm, int HeightMm)[] BoundaryStems =
    {
        (4_000, 2_000, 25, 119, 8_900),   // MA-A-001  11.9 cm → out
        (8_000, 2_000, 25, 120, 9_000),   // MA-A-002  12.0 cm → in
        (12_000, 2_000, 25, 220, 16_500), // MA-A-003  22.0 cm → in
        (16_000, 2_000, 25, 221, 16_600), // MA-A-004  22.1 cm → out
        (4_000, 6_000, 25, 150, 5_900),   // MA-A-005  5.9 m → out
        (8_000, 6_000, 25, 150, 6_000),   // MA-A-006  6.0 m → in
    };

    private static MultiAreaExperiment BoundaryExperiment()
    {
        var a = new List<(int, int, int, int, int)>(BoundaryStems);
        for (int gx = 0; gx < 4; gx++)
            for (int gy = 0; gy < 4; gy++)
                a.Add((2_000 + gx * 4_000, 4_000 + gy * 4_000, 25, 160, 12_000));
        return TwoSquares("mad-ef-boundary-v1", a.ToArray(), new[] { (30_000, 10_000, 25, 160, 12_000) });
    }

    internal static void Register()
    {
        // ------------------------------------------------------------------ R1 quality and vigor
        T.Add("EF-R1 quality/vigor: repeat calls and two identical sessions classify identically (MA-1, pure Sitka, after 5 years)", () =>
        {
            foreach (var make in new Func<MultiAreaContinuation>[] { Ma1Stage4, () => Preset(ForestMakerPresets.PureSitkaPresetId) })
            {
                var a = make();
                var b = make();
                SameAssessment(a.ReadMarteloscope(), a.ReadMarteloscope(), "repeat call");
                SameAssessment(a.ReadMarteloscope(), b.ReadMarteloscope(), "two sessions, year 0");
                for (int y = 0; y < 5; y++) { Advance(a); Advance(b); }
                SameAssessment(a.ReadMarteloscope(), b.ReadMarteloscope(), "two sessions, year 5");
                T.True(a.ReadMarteloscope().Trees.Count > 0, "assessed stems");
            }
        });

        T.Add("EF-R1 quality/vigor: reading the assessment changes no root, revision or later growth", () =>
        {
            var reader = Ma1Stage4();
            var quiet = Ma1Stage4();
            var before = Root(reader);
            reader.ReadMarteloscope();
            reader.GetCropTreeCandidates();
            reader.GetHabitatTreeCandidates();
            reader.ReadStandSummary();
            T.True(ReferenceEquals(before, Root(reader)), "root reference unchanged by reads");
            for (int y = 0; y < 3; y++)
            {
                reader.ReadMarteloscope();
                Advance(reader);
                Advance(quiet);
            }
            var r = Root(reader).Areas.SelectMany(a => a.State.Trees).ToArray();
            var q = Root(quiet).Areas.SelectMany(a => a.State.Trees).ToArray();
            T.Eq(q.Length, r.Length, "roster size");
            for (int i = 0; i < r.Length; i++) T.Eq(q[i], r[i], "tree " + r[i].TreeId);
        });

        T.Add("EF-R1 quality/vigor: every vigor class, quality class and defect note is reachable on the benchmark stands", () =>
        {
            var ma1 = Ma1Stage4().ReadMarteloscope();
            var edge = Preset(ForestMakerPresets.PrimaryPresetId).ReadMarteloscope();
            var rows = ma1.Trees.Concat(edge.Trees).ToArray();
            foreach (var vigor in Enum.GetValues<CrownVigor>())
                T.True(ma1.Trees.Any(row => row.Vigor == vigor), "MA-1 reaches " + vigor);
            foreach (var quality in Enum.GetValues<TimberQualityClass>())
                T.True(rows.Any(row => row.Quality == quality), "benchmarks reach " + quality);
            foreach (var note in DefectNotes.All)
                T.True(rows.Any(row => row.DefectNote == note), "benchmarks reach " + note);
            T.True(edge.Trees.Any(row => row.DefectNote == DefectNotes.TrunkCavity), "the edge-broadleaves veterans carry a cavity");
            foreach (var row in rows)
                T.Eq(DefectNotes.ClassOf(row.DefectNote), row.Quality, "quality follows the defect note for " + row.TreeId);
        });

        T.Add("EF-R1 rules: documented vigor thresholds, one-step demotion and defect precedence", () =>
        {
            T.Eq(CrownVigor.Dominant, MarteloscopeRules.VigorOf(0.95, 1.0, 0.2), "0.95 dominant");
            T.Eq(CrownVigor.CoDominant, MarteloscopeRules.VigorOf(0.9499, 1.0, 0.2), "just below 0.95");
            T.Eq(CrownVigor.CoDominant, MarteloscopeRules.VigorOf(0.85, 1.0, 0.2), "0.85 co-dominant");
            T.Eq(CrownVigor.Subdominant, MarteloscopeRules.VigorOf(0.70, 1.0, 0.2), "0.70 subdominant");
            T.Eq(CrownVigor.Suppressed, MarteloscopeRules.VigorOf(0.6999, 1.0, 0.2), "below 0.70");
            T.Eq(CrownVigor.CoDominant, MarteloscopeRules.VigorOf(1.2, 1.5, 0.2), "crowded CI demotes one step");
            T.Eq(CrownVigor.Dominant, MarteloscopeRules.VigorOf(1.2, 1.4999, 0.2), "CI just below 1.5 x median");
            T.Eq(CrownVigor.Subdominant, MarteloscopeRules.VigorOf(0.9, 1.0, 0.149), "narrow crown demotes one step");
            T.Eq(CrownVigor.Subdominant, MarteloscopeRules.VigorOf(0.9, 3.0, 0.1), "both triggers still demote only one step");
            T.Eq(CrownVigor.Suppressed, MarteloscopeRules.VigorOf(0.5, 3.0, 0.1), "never below Suppressed");

            AnnualTree Tree(int age, float dbh) => new("T", 0f, 0f, age, dbh, 20f, 3f);
            T.Eq(DefectNotes.TrunkCavity, MarteloscopeRules.DefectOf(Tree(60, 40f), 0.0, 0.5, 0.1, 0.5, 0.2), "veteran wins over fork/coarse");
            T.Eq(DefectNotes.ForkedStem, MarteloscopeRules.DefectOf(Tree(59, 40f), 0.24, 0.79, 0.1, 0.5, 0.2), "large stocky stem");
            T.Eq(DefectNotes.CoarseBranching, MarteloscopeRules.DefectOf(Tree(30, 30f), 0.25, 0.79, 0.49, 0.22, 0.2), "open-grown wide crown");
            T.Eq(DefectNotes.MinorSweep, MarteloscopeRules.DefectOf(Tree(30, 30f), 0.5, 0.95, 0.5, 0.24, 0.2), "CI at 0.5 x median is not coarse; spread >= 1.15 x median sweeps");
            T.Eq(DefectNotes.MinorSweep, MarteloscopeRules.DefectOf(Tree(30, 30f), 0.5, 1.15, 1.0, 0.2, 0.2), "whippy stem");
            T.Eq(DefectNotes.MinorSweep, MarteloscopeRules.DefectOf(Tree(30, 30f), 0.5, 1.0, 1.25, 0.2, 0.2), "crowded crown");
            T.Eq(DefectNotes.StraightBole, MarteloscopeRules.DefectOf(Tree(30, 30f), 0.5, 1.0, 1.0, 0.2, 0.2), "typical stem");
        });

        T.Add("EF-R1 override: an authored per-tree override replaces the derived values; unknown notes are refused", () =>
        {
            var c = Ma1Stage4();
            var inputs = MultiAreaContinuation.MarteloscopeInputsOf(c.ReadView());
            var derived = MarteloscopeRules.Assess(inputs);
            var id = derived.Trees.First(row => row.Quality == TimberQualityClass.ClassA).TreeId;
            var authored = MarteloscopeRules.Assess(inputs, new Dictionary<string, MarteloscopeOverride>(StringComparer.Ordinal)
            {
                [id] = new MarteloscopeOverride(DefectNote: DefectNotes.TrunkCavity, Vigor: CrownVigor.Suppressed),
            });
            var row = authored.Find(id)!;
            T.Eq(DefectNotes.TrunkCavity, row.DefectNote, "note");
            T.Eq(TimberQualityClass.ClassC, row.Quality, "quality follows the authored note");
            T.Eq(CrownVigor.Suppressed, row.Vigor, "vigor");
            T.True(row.IsHabitatCandidate && !row.IsCropCandidate, "candidates follow the override");
            T.Refuses("MarteloscopeDefectUnknown", () => MarteloscopeRules.Assess(inputs,
                new Dictionary<string, MarteloscopeOverride> { [id] = new MarteloscopeOverride(DefectNote: "Lightning scar") }));
        });

        // ------------------------------------------------------------------ R2 habitat trees
        T.Add("EF-R2 habitat: marking a Crop Tree as Habitat clears Crop in one publish (one revision bump)", () =>
        {
            var c = Ma1Stage4();
            var v = c.ReadView();
            var tree = v.Areas[0].Trees.First(t => t.IsLiving);
            v = Mark(c, v.Areas[0].AreaId, tree.TreeId);
            int rev = v.PlanStateRevision;
            v = c.MarkHabitat(Fence(v), v.Areas[0].AreaId, tree.TreeId).View;
            T.Eq(rev + 1, v.PlanStateRevision, "one bump");
            T.True(!v.Areas[0].CropTreeIds.Contains(tree.TreeId), "Crop cleared");
            T.True(v.Areas[0].HabitatTreeIds.Contains(tree.TreeId), "Habitat set");
            var s = c.ReadStandSummary();
            T.Eq(0, s.CropTreeCount, "crop count");
            T.Eq(1, s.HabitatTreeCount, "habitat count");
            T.Refuses("HabitatAlreadyMarked", () => c.MarkHabitat(Fence(c.ReadView()), v.Areas[0].AreaId, tree.TreeId));
        });

        T.Add("EF-R2 habitat: marking a Habitat Tree as Crop clears Habitat; unmark works both ways", () =>
        {
            var c = Ma1Stage4();
            var v = c.ReadView();
            string area = v.Areas[0].AreaId;
            var ids = v.Areas[0].Trees.Where(t => t.IsLiving).Take(2).Select(t => t.TreeId).ToArray();
            v = c.MarkHabitat(Fence(v), area, ids[0]).View;
            v = c.MarkHabitat(Fence(v), area, ids[1]).View;
            int rev = v.PlanStateRevision;
            v = c.MarkCrop(Fence(v), area, ids[0]).View;
            T.Eq(rev + 1, v.PlanStateRevision, "one bump");
            T.True(v.Areas[0].CropTreeIds.Contains(ids[0]) && !v.Areas[0].HabitatTreeIds.Contains(ids[0]), "Crop set, Habitat cleared");
            T.True(v.Areas[0].HabitatTreeIds.Contains(ids[1]), "the other Habitat mark is untouched");
            v = c.UnmarkHabitat(Fence(v), area, ids[1]).View;
            T.Eq(0, v.Areas[0].HabitatTreeIds.Count, "unmarked");
            T.Refuses("HabitatNotMarked", () => c.UnmarkHabitat(Fence(c.ReadView()), area, ids[1]));
            T.Refuses("MultiAreaWrongArea", () => c.MarkHabitat(Fence(c.ReadView()), v.Areas[1].AreaId, ids[1]));
        });

        T.Add("EF-R2 habitat: the Fell plan refuses a Habitat Tree (HabitatTreeRetained) and a planned tree cannot become Habitat", () =>
        {
            var c = Ma1Stage4();
            var v = c.ReadView();
            string area = v.Areas[0].AreaId;
            var ids = v.Areas[0].Trees.Where(t => t.IsLiving).Take(2).Select(t => t.TreeId).ToArray();
            v = c.MarkHabitat(Fence(v), area, ids[0]).View;
            var before = Root(c);
            T.Refuses("HabitatTreeRetained", () => c.AddPending(Fence(v), area, ids[0], "thin"));
            T.True(ReferenceEquals(before, Root(c)), "refusal changes nothing");
            v = c.AddPending(Fence(v), area, ids[1], "thin").View;
            T.Refuses("HabitatAlreadyPlannedForFell", () => c.MarkHabitat(Fence(v), area, ids[1]));
            v = c.Approve(Fence(v)).View;
            T.Refuses("HabitatAlreadyPlannedForFell", () => c.MarkHabitat(Fence(v), area, ids[1]));
            // Defence in depth: a Habitat mark forced onto an approved Fell is refused at Execute and nothing is felled.
            var forced = Root(c) with { StandRecords = Root(c).Records.WithHabitat(area, new[] { ids[0], ids[1] }) };
            RootField.SetValue(c, forced);
            T.Refuses("HabitatTreeRetained", () => c.Execute(Fence(v), v.Approved!.PlanId, v.Approved.ExecutionKey));
            T.True(ReferenceEquals(forced, Root(c)), "nothing published");
        });

        T.Add("EF-R2 habitat: excluded from pruning (manual Prune refused, prune-planned tree refused, never in the batch)", () =>
        {
            var c = Ma1Stage4();
            var v = c.ReadView();
            string area = v.Areas[0].AreaId;
            var living = v.Areas[0].Trees.Where(t => t.IsLiving).ToArray();
            v = c.MarkHabitat(Fence(v), area, living[0].TreeId).View;
            T.Refuses("HabitatTreePruneExcluded", () => c.AddScheduledPrune(Fence(v), area, living[0].TreeId));
            v = c.AddScheduledPrune(Fence(v), area, living[1].TreeId).View;
            T.Refuses("HabitatAlreadyPlannedForPrune", () => c.MarkHabitat(Fence(v), area, living[1].TreeId));
            var quote = c.QuoteBatchPrune();
            T.True(quote.Eligible.All(e => e.TreeId != living[0].TreeId), "habitat tree never eligible");
        });

        T.Add("EF-R2 habitat: marks and baselines are session-only (save bytes identical without them; a load starts fresh)", () =>
        {
            var c = Ma1Stage4();
            var v = c.ReadView();
            string area = v.Areas[0].AreaId;
            // The second living stem: ThinEverySecond fells the even-indexed stems, so this Habitat Tree is retained.
            v = c.MarkHabitat(Fence(v), area, v.Areas[0].Trees.Where(t => t.IsLiving).ElementAt(1).TreeId).View;
            ThinEverySecond(c);
            v = c.ReadView();
            T.True(Root(c).Records.HabitatCount == 1 && Root(c).Records.ThinningBaselines.Count == 1, "records present");
            byte[] withRecords = Phase1SaveCodec.Encode(c.CaptureSave(Fence(v), "EF session-only", 1));
            RootField.SetValue(c, Root(c) with { StandRecords = null });
            byte[] without = Phase1SaveCodec.Encode(c.CaptureSave(Fence(c.ReadView()), "EF session-only", 1));
            T.True(withRecords.AsSpan().SequenceEqual(without), "save bytes do not depend on stand records");
            var restored = Ma1Stage4();
            var load = restored.Restore(Fence(restored.ReadView()), Phase1SaveCodec.Decode(withRecords, restored.SaveExpectation()));
            T.Eq(null, load.RefusalCode, "load accepted");
            var records = Root(restored).Records;
            T.Eq(0, records.HabitatCount, "habitat marks not restored");
            T.Eq(0, records.ThinningBaselines.Count, "baselines not restored");
            T.Eq(1, records.GrowthCheckpoints.Count, "one fresh start checkpoint");
            T.Eq(TreeGrowthCheckpointKind.SimulationStart, records.GrowthCheckpoints[0].Kind, "start kind");
            T.True(restored.ReadStandSummary().DeltaBaSinceLastThin is null, "no baseline after load");
        });

        // ------------------------------------------------------------------ R3 candidates
        T.Add("EF-R3 candidates: crop/habitat filters are exact on MA-1 and two Forest Maker stands, with negative cases", () =>
        {
            bool sawLargeLowVigor = false, sawLargeClassB = false;
            foreach (var c in new[] { Ma1Stage4(), Preset(ForestMakerPresets.PureSitkaPresetId), Preset(ForestMakerPresets.PrimaryPresetId) })
            {
                var m = c.ReadMarteloscope();
                // Independent top-20 % cut: DBH descending, ties by ordinal ID, rank ceil(0.2 n).
                var living = Root(c).Areas.SelectMany(a => a.State.Trees).Where(t => t.IsLiving)
                    .OrderByDescending(t => t.DbhCm).ThenBy(t => t.TreeId, StringComparer.Ordinal).ToArray();
                float cut = living[(int)Math.Ceiling(0.2 * living.Length) - 1].DbhCm;
                T.Eq(cut, m.CropCandidateMinDbhCm, "crop DBH cut");
                var crop = c.GetCropTreeCandidates();
                var habitat = c.GetHabitatTreeCandidates();
                T.True(crop.Count > 0 && habitat.Count > 0, "both candidate lists are non-empty");
                // The base rule stays exact (checked against the engine's own base-eligible set); the final flag is then the
                // spaced result, checked against the independent naive oracle in CropCandidatePocketTests.
                var view = c.ReadView();
                var selection = MarteloscopeRules.AssessWithCropSelection(MultiAreaContinuation.MarteloscopeInputsOf(view))
                    .CropSelection;
                var baseIds = selection.BaseEligibleIds.ToHashSet(StringComparer.Ordinal);
                T.True(baseIds.Count <= Math.Ceiling(0.2 * living.Length) + living.Count(t => t.DbhCm == cut),
                    "at most the top 20 % (+ ties) before coverage promotions");
                var promoted = selection.CoveragePromotedIds.ToHashSet(StringComparer.Ordinal);
                var queued = view.Pending.Concat(view.Approved?.Orders ?? Array.Empty<MultiAreaWorkOrder>())
                    .Where(o => o.Action == WorkAction.Fell).Select(o => o.TreeId).ToHashSet(StringComparer.Ordinal);
                var finalCrop = CropCandidatePocketTests.Oracle(CropCandidatePocketTests.OracleStemsOf(view, m, cut));
                foreach (var row in m.Trees)
                {
                    bool expectCrop = row.DbhCm >= cut && row.Vigor is CrownVigor.Dominant or CrownVigor.CoDominant &&
                        row.Quality == TimberQualityClass.ClassA;
                    T.Eq(expectCrop, baseIds.Contains(row.TreeId), "crop base eligibility " + row.TreeId);
                    T.Eq(finalCrop.Contains(row.TreeId), row.IsCropCandidate, "crop candidate (spaced) " + row.TreeId);
                    T.True(expectCrop || !row.IsCropCandidate || promoted.Contains(row.TreeId),
                        "only the coverage fallback adds a crop candidate " + row.TreeId);
                    T.True(!promoted.Contains(row.TreeId) || (row.Quality != TimberQualityClass.ClassC &&
                        row.Vigor != CrownVigor.Suppressed && !row.IsHabitatCandidate && !row.IsHabitatTree && !row.IsCropTree &&
                        !queued.Contains(row.TreeId)), "fallback safety minimums " + row.TreeId);
                    // A stem with a habitat structure never becomes a Crop candidate, shortlisted or not.
                    T.True(!HabitatCandidateBarTests.IsStructural(row) || !row.IsCropCandidate, "structure excludes Crop " + row.TreeId);
                    if (row.DbhCm >= cut && row.Vigor is CrownVigor.Subdominant or CrownVigor.Suppressed) sawLargeLowVigor = true;
                    if (row.DbhCm >= cut && row.Quality == TimberQualityClass.ClassB) sawLargeClassB = true;
                }
                // Habitat candidates: the spaced shortlist (at most three per rack, 8 m apart), checked by the property oracle.
                HabitatCandidateBarTests.CheckShortlist(view, m, "EF-R3");
                T.True(crop.Select(r => r.TreeId).SequenceEqual(crop.Select(r => r.TreeId).Order(StringComparer.Ordinal)), "crop ordinal");
                T.True(habitat.Select(r => r.TreeId).SequenceEqual(habitat.Select(r => r.TreeId).Order(StringComparer.Ordinal)), "habitat ordinal");
                T.True(crop.All(r => r.IsCropCandidate) && habitat.All(r => r.IsHabitatCandidate), "lists agree with flags");
            }
            T.True(sawLargeLowVigor, "negative case: a top-20 % stem with low vigor is not a crop candidate");
            T.True(sawLargeClassB, "negative case: a top-20 % ClassB stem is not a crop candidate");
        });

        T.Add("EF-R3 candidates: independent of reads and area order; a Crop mark clears its 5.5 m floor, a Habitat mark excludes a base candidate", () =>
        {
            var c = Ma1Stage4();
            var before = c.GetCropTreeCandidates().Select(r => r.TreeId).ToArray();
            T.True(before.SequenceEqual(c.GetCropTreeCandidates().Select(r => r.TreeId)), "a second read gives the same set");
            var v = c.ReadView();
            var first = c.GetCropTreeCandidates()[0];
            v = c.MarkCrop(Fence(v), first.AreaId, first.TreeId).View;
            var after = c.GetCropTreeCandidates();
            var markedRow = after.Single(r => r.TreeId == first.TreeId);
            T.True(markedRow.IsCropTree && !markedRow.IsHabitatTree, "the mark shows on the row");
            T.True(markedRow.IsCropCandidate, "the marked tree keeps its own base flag");
            // The specified behaviour: no other candidate inside the mark's 5.5 m floor, and the set equals the oracle's.
            var pos = v.Areas.SelectMany(a => a.Trees).ToDictionary(t => t.TreeId, StringComparer.Ordinal);
            double Dist(string a, string b)
            {
                double dx = (double)pos[a].XM - pos[b].XM, dz = (double)pos[a].ZM - pos[b].ZM;
                return Math.Sqrt(dx * dx + dz * dz);
            }
            T.True(after.All(r => r.TreeId == first.TreeId || Dist(r.TreeId, first.TreeId) > 5.5), "the mark's floor is clear");
            var m = c.ReadMarteloscope();
            var oracle = CropCandidatePocketTests.Oracle(CropCandidatePocketTests.OracleStemsOf(v, m,
                CropCandidatePocketTests.IndependentCut(v)));
            T.Eq(string.Join(",", oracle.Order(StringComparer.Ordinal)), string.Join(",", after.Select(r => r.TreeId)),
                "candidate set after the mark equals the oracle");
            var baseIds = MarteloscopeRules.AssessWithCropSelection(MultiAreaContinuation.MarteloscopeInputsOf(v))
                .CropSelection.BaseEligibleIds.ToHashSet(StringComparer.Ordinal);
            var other = after.First(r => r.TreeId != first.TreeId && baseIds.Contains(r.TreeId));
            v = c.MarkHabitat(Fence(v), other.AreaId, other.TreeId).View;
            T.True(v.Areas.Any(a => a.HabitatTreeIds.Contains(other.TreeId)) &&
                c.GetCropTreeCandidates().All(r => r.TreeId != other.TreeId), "the Habitat mark removes that candidate");
            // Rebuilding the inputs with the areas in reverse order gives the same result (no area-order dependence).
            var inputs = MultiAreaContinuation.MarteloscopeInputsOf(c.ReadView());
            var reversed = MarteloscopeRules.Assess(inputs.Reverse().ToArray());
            SameAssessment(MarteloscopeRules.Assess(inputs), reversed, "area order");
        });

        // ------------------------------------------------------------------ R4 batch pruning
        T.Add("EF-R4 eligibility: DBH 11.9/12/22/22.1 cm and height 5.9/6.0 m boundaries are exact", () =>
        {
            var c = new MultiAreaContinuation(BoundaryExperiment(), MultiAreaModelSelection.Stage4);
            for (int i = 1; i <= BoundaryStems.Length; i++) Mark(c, "MA-A", "MA-A-" + i.ToString("D3"));
            var quote = c.QuoteBatchPrune();
            T.Eq("MA-A-002,MA-A-003,MA-A-006", string.Join(",", quote.Eligible.Select(e => e.TreeId)), "eligible set");
            var reasons = quote.Excluded.ToDictionary(e => e.TreeId, e => e.ReasonCode);
            T.Eq("BatchPruneDbhOutOfRange", reasons["MA-A-001"], "11.9 cm");
            T.Eq("BatchPruneDbhOutOfRange", reasons["MA-A-004"], "22.1 cm");
            T.Eq("BatchPruneTooShort", reasons["MA-A-005"], "5.9 m");
            T.True(quote.Eligible.All(e => e.LiftsBefore == 0 && e.TargetCrownBaseHeightM == 2.5f), "first scheduled lift 2.5 m");
            T.Eq(null, quote.BlockedCode, "queueable");
        });

        T.Add("EF-R4 quote: 4 min/tree, €3.00/tree at €45.00/h, landowner hours, and equal to the Economy Work Plan quote", () =>
        {
            var c = new MultiAreaContinuation(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Phase2WithEconomy);
            var v = c.ReadView();
            var m = c.ReadMarteloscope();
            var picks = m.Trees.Where(r => r.DbhCm >= 12f && r.DbhCm <= 22f && r.HeightM >= 6f && r.Quality != TimberQualityClass.ClassC)
                .Take(10).ToArray();
            T.Eq(10, picks.Length, "ten candidate crop trees");
            foreach (var p in picks) v = c.MarkCrop(Fence(v), p.AreaId, p.TreeId).View;
            var quote = c.QuoteBatchPrune();
            int n = quote.EligibleCount;
            T.True(n > 1, "multiple eligible trees");
            T.Eq(4, quote.MinutesPerTree, "4 min per tree (60 / 15)");
            T.Eq(4_500L, quote.ContractorHourlyRateCents, "€45.00/h");
            T.Eq(300L, quote.ContractorCostCentsPerTree, "€3.00 per tree");
            T.Eq(n * 300L, quote.ContractorCostCents, "contractor total");
            T.Eq(n * 4, quote.TotalPersonMinutes, "person minutes");
            T.Eq(n, quote.LandownerEligibleCount, "every Sitka lift ≤ 6.5 m is landowner-eligible");
            Near(n * 4 / 60.0, quote.LandownerHours, "landowner hours");
            v = c.QueueBatchPrune(Fence(v)).View;
            var economy = c.QuoteWorkPlan(Fence(v));
            T.Eq(quote.PlanStateRevision + n, economy.PlanStateRevision, "Work Plan quote includes every queued prune");
            var lines = economy.NonHarvestLines.Where(l => l.OrderKey.Kind == EconomyOrderKind.Prune).ToArray();
            T.Eq(n, lines.Length, "one Work Plan line per queued tree");
            T.Eq(quote.ContractorCostCents, lines.Sum(l => l.ContractorLabourCents), "same contractor cents as the Work Plan quote");
            T.Eq(quote.TotalPersonMinutes, economy.TotalContractorMinutes, "same contractor minutes");
            T.Eq(299L, BatchPruneRules.ContractorCentsPerTree(4_490L), "per-tree rounding: 4 × 4490 / 60 = 299.33 → 299");
            T.Eq(301L, BatchPruneRules.ContractorCentsPerTree(4_515L), "per-tree rounding: 4 × 4515 / 60 = 301.0");
            T.Eq(1L, BatchPruneRules.ContractorCentsPerTree(8L), "half away from zero: 4 × 8 / 60 = 0.53 → 1");
        });

        T.Add("EF-R4 queue: atomic — one revision per order, or a typed refusal that changes nothing", () =>
        {
            var c = new MultiAreaContinuation(BoundaryExperiment(), MultiAreaModelSelection.Stage4);
            var before = Root(c);
            T.Refuses("BatchPruneNothingEligible", () => c.QueueBatchPrune(Fence(c.ReadView())));
            T.True(ReferenceEquals(before, Root(c)), "nothing-eligible refusal changes nothing");
            MultiAreaSessionView v = c.ReadView();
            for (int i = 1; i <= BoundaryStems.Length; i++) v = Mark(c, "MA-A", "MA-A-" + i.ToString("D3"));
            var prior = Fence(v);
            v = c.QueueBatchPrune(prior).View;
            T.Eq(prior.PlanStateRevision + 3, v.PlanStateRevision, "three orders published together");
            T.Refuses("PlayerPlanStateStale", () => c.Approve(prior));
            var pending = Root(c).Stage4!.PendingPrunes;
            T.Eq("MA-A-002,MA-A-003,MA-A-006", string.Join(",", pending.Select(p => p.TreeId)), "all eligible orders, no partial set");
            T.Refuses("BatchPruneNothingEligible", () => c.QueueBatchPrune(Fence(v)));
            v = c.Approve(Fence(v)).View;
            var approved = Root(c);
            T.Eq("WorkPlanAlreadyApproved", c.QuoteBatchPrune().BlockedCode, "the quote names the refusal");
            T.Refuses("WorkPlanAlreadyApproved", () => c.QueueBatchPrune(Fence(v)));
            T.True(ReferenceEquals(approved, Root(c)), "approved refusal changes nothing");
            T.Refuses("Stage4ModelRequired", () => new MultiAreaContinuation(MultiAreaGenerator.Generate()).QuoteBatchPrune());
        });

        T.Add("EF-R4 save: a batch round-trips but removing one proven revision is refused", () =>
        {
            var c = Ma1Stage4();
            foreach (var tree in c.ReadMarteloscope().Trees.Where(t => t.DbhCm >= 12f && t.DbhCm <= 22f &&
                t.HeightM >= 6f && t.Quality != TimberQualityClass.ClassC).Take(10))
                Mark(c, tree.AreaId, tree.TreeId);

            var view = c.QueueBatchPrune(Fence(c.ReadView())).View;
            var save = c.CaptureSave(Fence(view), "batch pruning", 1);
            var decoded = Phase1SaveCodec.Decode(Phase1SaveCodec.Encode(save), c.SaveExpectation()).Envelope;
            T.True(decoded.State.Stage4!.PendingPrunes.Count > 1, "multiple pending prunes saved");
            T.Eq(view.PlanStateRevision, decoded.State.PlanStateRevision, "revision survives round trip");
            var tooLow = decoded.State with { PlanStateRevision = view.PlanStateRevision - 1 };
            T.Refuses("SaveInconsistent", () => Phase1SaveCodec.Encode(decoded with { State = tooLow }));
        });

        T.Add("EF-R4 execution: Approve then Execute applies one scheduled lift to every queued Crop Tree", () =>
        {
            var c = new MultiAreaContinuation(BoundaryExperiment(), MultiAreaModelSelection.Stage4);
            MultiAreaSessionView v = c.ReadView();
            for (int i = 1; i <= BoundaryStems.Length; i++) v = Mark(c, "MA-A", "MA-A-" + i.ToString("D3"));
            var radiiBefore = v.Areas[0].Trees.ToDictionary(t => t.TreeId, t => t.CrownRadiusM);
            v = c.QueueBatchPrune(Fence(v)).View;
            T.True(Root(c).Stage4!.Pruning.Count == 0, "queueing prunes nothing");
            v = c.Approve(Fence(v)).View;
            c.Execute(Fence(v), v.Approved!.PlanId, v.Approved.ExecutionKey);
            var stage4 = Root(c).Stage4!;
            foreach (var id in new[] { "MA-A-002", "MA-A-003", "MA-A-006" })
            {
                var p = stage4.PruningOf(id);
                T.Eq(1, p.Lifts, id + " lifts");
                T.Eq(2.5f, p.CrownBaseHeightM, id + " crown base");
                var tree = Root(c).Areas[0].State.Trees.Single(t => t.TreeId == id);
                T.Eq(PruningRules.CutRadiusM(radiiBefore[id]), tree.CrownRadiusM, id + " crown cut");
            }
            T.Eq(0, stage4.PruningOf("MA-A-001").Lifts, "an ineligible Crop Tree is untouched");
            T.Eq(3, stage4.PruneLog.Count, "three prune records");
            // The lifted trees are now inside the 5-year interval, so a second batch has nothing eligible.
            T.Eq("BatchPruneNothingEligible", c.QuoteBatchPrune().BlockedCode, "nothing eligible right after the lift");
            T.True(c.QuoteBatchPrune().Excluded.Any(e => e.TreeId == "MA-A-002" && e.ReasonCode == "PruneIntervalTooShort"), "interval guard");
        });

        T.Add("EF-R4 exclusion: Habitat Trees and ClassC stems never enter the batch; non-Crop stems are never considered", () =>
        {
            var c = Ma1Stage4();
            var m = c.ReadMarteloscope();
            var inWindow = m.Trees.Where(r => r.DbhCm >= 12f && r.DbhCm <= 22f && r.HeightM >= 6f).ToArray();
            var classC = inWindow.FirstOrDefault(r => r.Quality == TimberQualityClass.ClassC)
                ?? Preset(ForestMakerPresets.PrimaryPresetId).ReadMarteloscope().Trees.First(r => r.Quality == TimberQualityClass.ClassC);
            var straight = inWindow.Where(r => r.Quality != TimberQualityClass.ClassC).Take(2).ToArray();
            MultiAreaSessionView v = c.ReadView();
            if (inWindow.Contains(classC)) v = Mark(c, classC.AreaId, classC.TreeId);
            v = Mark(c, straight[0].AreaId, straight[0].TreeId);
            v = Mark(c, straight[1].AreaId, straight[1].TreeId);
            v = c.MarkHabitat(Fence(v), straight[1].AreaId, straight[1].TreeId).View;
            var quote = c.QuoteBatchPrune();
            var eligibleIds = quote.Eligible.Select(e => e.TreeId).ToHashSet();
            T.True(!eligibleIds.Contains(straight[1].TreeId), "Habitat Tree excluded");
            T.True(!eligibleIds.Contains(classC.TreeId), "ClassC stem excluded");
            if (inWindow.Contains(classC))
                T.True(quote.Excluded.Any(e => e.TreeId == classC.TreeId && e.ReasonCode == "BatchPruneClassC"), "ClassC reason code");
            var crops = v.Areas.SelectMany(a => a.CropTreeIds).ToHashSet();
            T.True(eligibleIds.All(crops.Contains), "only Crop Trees are eligible");
            T.True(quote.Eligible.Count + quote.Excluded.Count == crops.Count, "every Crop Tree is either eligible or excluded with a reason");
        });

        // ------------------------------------------------------------------ R5 baselines and history
        T.Add("EF-R5 baseline: no thinning yet means no baseline and null deltas (never 0)", () =>
        {
            var c = Ma1Stage4();
            Advance(c);
            var s = c.ReadStandSummary();
            T.True(!s.HasThinningBaseline && s.LastThinningBaseline is null, "no baseline");
            T.True(s.DeltaDbhSinceLastThin is null && s.DeltaBaSinceLastThin is null && s.DeltaVolumeSinceLastThin is null, "null deltas");
            // A plan with only Prune orders is not a thinning.
            var v = c.ReadView();
            var tree = v.Areas[0].Trees.First(t => t.IsLiving && PruningRules.ScheduledRefusalCode(t, TreePruningState.Unpruned, v.Source.EcologicalYear) is null);
            v = c.AddScheduledPrune(Fence(v), v.Areas[0].AreaId, tree.TreeId).View;
            v = c.Approve(Fence(v)).View;
            c.Execute(Fence(v), v.Approved!.PlanId, v.Approved.ExecutionKey);
            T.Eq(0, c.ReadThinningBaselines().Count, "prune-only plan records no baseline");
        });

        T.Add("EF-R5 baseline: a real thinning records the pre-thinning stand, and the three deltas track current minus baseline", () =>
        {
            var c = Ma1Stage4();
            for (int y = 0; y < 3; y++) Advance(c);
            var preRoot = Root(c);
            var view = c.ReadView();
            double areaHa = view.Areas.Sum(a => (double)a.AreaHa);
            var living = preRoot.Areas.SelectMany(a => a.State.Trees).Where(t => t.IsLiving).ToArray();
            ThinEverySecond(c);
            var baselines = c.ReadThinningBaselines();
            T.Eq(1, baselines.Count, "one baseline");
            var b = baselines[0];
            T.Eq(3, b.EcologicalYear, "baseline year");
            T.Eq(living.Length, b.LivingCount, "pre-thin living count");
            Near(living.Average(t => (double)t.DbhCm), b.AverageDbhCm, "average DBH", 1e-9);
            Near(living.Sum(t => Math.PI * t.DbhCm * t.DbhCm / 40000.0) / areaHa, b.BasalAreaM2PerHa, "basal area m²/ha", 1e-9);
            Near(living.Length / areaHa, b.StemsPerHa, "stems/ha", 1e-9);
            double volume = living.Sum(t => (double)FallenDeadwoodRecord.StemVolumeM3(t.DbhCm, t.HeightM));
            Near(volume, b.TimberVolumeM3, "volume = Σ StemVolumeM3", 1e-9);
            Near(living.Sum(t => t.DbhCm * (double)t.DbhCm * 0.00007854 * t.HeightM * 0.5), b.TimberVolumeM3, "volume formula", 1e-3);
            Near(volume / areaHa, b.TimberVolumeM3PerHa, "volume per ha", 1e-9);
            T.True(b.FellOrderCount > 0 && b.FellOrderCount < living.Length, "fell count");

            void CheckDeltas(string when)
            {
                var s = c.ReadStandSummary();
                T.True(s.HasThinningBaseline && s.LastThinningBaseline == b, when + " baseline");
                Near(s.AverageDbhCm - b.AverageDbhCm, s.DeltaDbhSinceLastThin!.Value, when + " ΔDBH");
                Near(s.BasalAreaM2PerHa - b.BasalAreaM2PerHa, s.DeltaBaSinceLastThin!.Value, when + " ΔBA");
                Near(s.TimberVolumeM3 - b.TimberVolumeM3, s.DeltaVolumeSinceLastThin!.Value, when + " Δvolume");
            }
            CheckDeltas("right after thinning");
            var justAfter = c.ReadStandSummary();
            T.True(justAfter.DeltaBaSinceLastThin < 0 && justAfter.DeltaVolumeSinceLastThin < 0, "thinning removed basal area and volume");
            for (int y = 0; y < 5; y++) Advance(c);
            CheckDeltas("five years later");
            var later = c.ReadStandSummary();
            T.True(later.DeltaDbhSinceLastThin > justAfter.DeltaDbhSinceLastThin, "ΔDBH grows with the retained stems");
            T.True(later.TimberVolumeM3 > justAfter.TimberVolumeM3, "retained volume grows");
        });

        T.Add("EF-R5 history: start, pre-thinning and current checkpoints per tree; additive across a second thinning; current grows", () =>
        {
            var c = Ma1Stage4();
            var start = Root(c).Areas.SelectMany(a => a.State.Trees).Where(t => t.IsLiving).ToDictionary(t => t.TreeId);
            ThinEverySecond(c);
            for (int y = 0; y < 4; y++) Advance(c);
            var survivor = Root(c).Areas.SelectMany(a => a.State.Trees).Where(t => t.IsLiving)
                .OrderBy(t => t.TreeId, StringComparer.Ordinal).First();
            var h1 = c.ReadTreeGrowthHistory(survivor.TreeId);
            T.Eq("SimulationStart,PreThinning,Current", string.Join(",", h1.Select(r => r.Kind)), "kinds after one thinning");
            T.Eq(0, h1[0].EcologicalYear, "start year");
            T.Eq(start[survivor.TreeId].DbhCm, h1[0].DbhCm, "start DBH");
            T.Eq(start[survivor.TreeId].HeightM, h1[0].HeightM, "start height");
            T.Eq(0, h1[1].EcologicalYear, "first thinning at year 0");
            T.Eq(4, h1[2].EcologicalYear, "current year");
            T.True(h1[2].DbhCm > h1[0].DbhCm && h1[2].HeightM > h1[0].HeightM, "the current checkpoint has grown");
            T.Eq(survivor.DbhCm, h1[2].DbhCm, "current DBH is the live tree's");
            ThinEverySecond(c);
            Advance(c);
            var h2 = c.ReadTreeGrowthHistory(survivor.TreeId);
            for (int i = 0; i < 2; i++) T.Eq(h1[i], h2[i], "earlier checkpoint " + i + " unchanged");
            T.Eq(TreeGrowthCheckpointKind.PreThinning, h2[2].Kind, "second thinning recorded");
            T.Eq(4, h2[2].EcologicalYear, "second thinning year");
            T.Eq(h1[2].DbhCm, h2[2].DbhCm, "pre-thinning checkpoint equals the tree just before it");
            T.Eq(TreeGrowthCheckpointKind.Current, h2[^1].Kind, "current last");
            // A felled tree keeps its start and pre-thinning checkpoints, and its current row says it is no longer living.
            var felled = Root(c).Areas.SelectMany(a => a.State.Trees).First(t => !t.IsLiving && t.Death!.Cause == FellCause.Harvest);
            var hf = c.ReadTreeGrowthHistory(felled.TreeId);
            T.True(hf[0].Kind == TreeGrowthCheckpointKind.SimulationStart && !hf[^1].IsLiving, "felled tree history");
            T.Eq(0, c.ReadTreeGrowthHistory("NO-SUCH-TREE").Count, "unknown ID");
            T.Eq(2, c.ReadThinningBaselines().Count, "two baselines in execution order");
        });
    }
}
