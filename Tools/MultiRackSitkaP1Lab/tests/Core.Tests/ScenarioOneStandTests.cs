using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core.Extrapolation;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

internal static class ScenarioOneStandTests
{
    private const string Crop = "MA-A-0099", Wolf = "MA-A-0093", Habitat = "MA-A-0122", Fork = "MA-B-0013";

    private static ForestMakerRecipe Starter() => new(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion,
        null, 40, 40, 2, 25, 1800, Year0RackClearance.StarterSeed, ForestMakerSpeciesMix.PureSitka, 0, 0);

    private static MultiAreaContinuation Fresh() => ForestMakerGenerator.CreateSession(ScenarioOneStand.ForFreshStart(Starter())).Session;

    internal static void Register()
    {
        T.Add("Stand v2: Crop suggestions across the Rack 1 halfway line use the whole stand", () =>
        {
            const string inside = "MA-A-0065", outside = "MA-A-0057";
            var c = Fresh();
            var view = c.ReadView();
            var inputs = MultiAreaContinuation.MarteloscopeInputsOf(view);
            var (assessment, selection) = MarteloscopeRules.AssessWithCropSelection(inputs);
            var firstHalf = inputs.Single(r => r.AreaId == "MA-A").Trees
                .Where(t => t.ZM >= 20).Select(t => t.TreeId).ToHashSet();
            T.True(firstHalf.Contains(inside) && !firstHalf.Contains(outside), "opposite sides of the guide");
            T.Eq(outside, selection.Pockets.Single(p => p.DroppedIds.Contains(inside)).LeaderId, "leader across boundary");
            T.Eq(CropPocketDropReason.PocketFull, selection.PocketDropReasons[inside], "three better choices");
            var displayed = CropCandidateDisplay.Filter(view, assessment);
            T.True(displayed.Find(outside)!.IsCropCandidate && !displayed.Find(inside)!.IsCropCandidate, "whole stand");
            T.True(!c.GetCropTreeCandidates().Any(r => firstHalf.Contains(r.TreeId) && r.TreeId == inside), "visible subset");

            // Negative control. Cutting the input in half before assessment creates the unwanted suggestion.
            var clipped = inputs.Select(r => r with { Trees = r.Trees.Where(t => t.ZM >= 20).ToArray() }).ToArray();
            T.True(MarteloscopeRules.AssessWithCropSelection(clipped).CropSelection.IsCandidate(inside), "clipping changes the result");

            // A real mark can free a pocket slot. This is a new whole-stand result, independent of visibility.
            c.MarkCrop(Fence(view), "MA-A", "MA-A-0069");
            var revised = c.GetCropTreeCandidates().Select(r => r.TreeId).ToHashSet();
            T.True(revised.Contains(outside) && revised.Contains(inside), "both close contenders after marking R1-69");
        });
        T.Add("Stand v2: optional canonical version, exact genesis and six stable ID gaps", () =>
        {
            var legacy = Starter() with { ClearYear0RackCorridor = true };
            var recipe = ScenarioOneStand.ForFreshStart(Starter());
            string json = Encoding.UTF8.GetString(legacy.CanonicalBytes());
            T.Eq(json[..^1] + ",\"startingStandVersion\":2}", Encoding.UTF8.GetString(recipe.CanonicalBytes()), "one trailing field");
            T.Eq(recipe, ForestMakerRecipe.Decode(recipe.CanonicalBytes()), "decode");
            T.Refuses("StartingStandUnsupported", () => (recipe with { StartingStandVersion = 3 }).RequireValid());
            T.Refuses("StartingStandUnsupported", () => (recipe with { ClearYear0RackCorridor = false }).RequireValid());
            T.Eq(legacy, ScenarioOneStand.ForFreshStart(legacy), "old clearance remains old");
            var other = Starter() with { Seed = 1 };
            T.Eq(other, ScenarioOneStand.ForFreshStart(other), "custom seed");
            var before = ForestMakerGenerator.Generate(legacy);
            var (g, c) = ForestMakerGenerator.CreateSession(recipe);
            T.Eq(246, g.TotalStems, "living total");
            T.Eq(1537.5, Math.Round(g.TotalStems / g.TotalAreaHa, 1), "stocking");
            T.Eq("43432de608f893c18e31a5b2d91b4c1a73e03df98db30600105dc2cb6002d192", g.ContentHash, "genesis");
            var woodland = CrownModel.Woodland(c.ReadView().Areas.SelectMany(r => r.Trees));
            foreach (var tree in woodland)
            {
                float ci = CrownModel.WoodlandCompetition(tree, woodland).Ci;
                float equilibrium = CrownModel.TargetRadiusM(SpeciesProfile.Sitka, tree.DbhCm, ci);
                int bonus = g.Experiment.StartingForms!.GetValueOrDefault(tree.TreeId) switch
                {
                    DefectNotes.CoarseBranching => 220,
                    DefectNotes.ForkedStem => 100,
                    _ => 0,
                };
                byte[] hash = SHA256.HashData(Encoding.ASCII.GetBytes("2B|20261130|923|r|" + tree.TreeId));
                int jitter = (int)(BinaryPrimitives.ReadUInt32BigEndian(hash) % 61);
                T.Eq(equilibrium * (970 + jitter + bonus) / 1000f, tree.CrownRadiusM, "one crown adjustment");
            }
            foreach (var rack in c.ReadView().Areas)
            {
                var old = before.Experiment.Areas.Single(a => a.AreaId == rack.AreaId).Trees.ToDictionary(t => t.TreeId);
                T.Eq(123, rack.Trees.Count, "rack count");
                T.True(rack.Trees.All(t => t.IsLiving && t.XM == (float)(old[t.TreeId].XMm / 1000.0) &&
                    t.ZM == (float)(old[t.TreeId].YMm / 1000.0)), "positions and IDs");
                var gaps = old.Keys.Except(rack.Trees.Select(t => t.TreeId)).Select(id => id[^4..]);
                T.Eq(rack.AreaId == "MA-A" ? "0070,0087,0098" : "0045,0065,0097", string.Join(",", gaps), "misses");
                foreach (string form in new[] { DefectNotes.ForkedStem, DefectNotes.CoarseBranching })
                    T.Eq(3, rack.Trees.Count(t => g.Experiment.StartingForms!.GetValueOrDefault(t.TreeId) == form), form);
            }
        });

        T.Add("Stand v2: dark planted canopy on both racks", () =>
        {
            foreach (var rack in Fresh().ReadCanopyLight(2.5).Areas)
            {
                var light = rack.Light.Cells.Where(x => x.CentreXM < 18 || x.CentreXM > 22).Select(x => x.LightIndex).ToArray();
                T.True(light.Length == 112 && light.Average() < 0.02 && light.Max() < 0.05, "dark planted cells");
                Console.WriteLine($"  {rack.AreaId} planted mean {light.Average():F6}, max {light.Max():F6}");
            }
        });

        T.Add("Stand v2: level wolf rival clears only automatic advice, preserving cavities and explicit Habitat", () =>
        {
            var c = Fresh();
            var view = c.ReadView();
            var m = c.ReadMarteloscope();
            var report = PlayerCompetitionDiagnostics.Measure(MultiAreaProjection.Of(view, view.Areas[0]), Crop);
            T.Eq(Wolf, report.TopFive[0].TreeId, "first competitor");
            T.True(m.Find(Crop)!.IsCropCandidate && report.Neighbours.All(n => m.Find(Crop)!.DbhCm >= 1.05 * n.DbhCm), "focal");
            T.True(m.Find(Wolf) is { DefectNote: DefectNotes.CoarseBranching, Vigor: CrownVigor.Dominant,
                Quality: TimberQualityClass.ClassC, IsHabitatCandidate: false, IsHabitatTree: false, IsCropCandidate: false } &&
                Math.Abs(m.Find(Crop)!.HeightM - m.Find(Wolf)!.HeightM) <= 1, "level and unshielded");
            T.True(m.Find(Habitat) is { DefectNote: DefectNotes.CoarseBranching, IsHabitatCandidate: true } &&
                m.Find(Fork) is { DefectNote: DefectNotes.ForkedStem, IsHabitatCandidate: true }, "retained candidates");
            T.True(m.CropCandidates.All(t => t.Quality != TimberQualityClass.ClassC), "no Class C");
            // The 8 m Habitat shortlist spacing would let the larger wolf tree R1-96, 2.4 m away, take the place. Make it a
            // plain sweep here so only the release-rival rule decides.
            bool Shield(string form, CrownVigor vigor) => MarteloscopeRules.Assess(MultiAreaContinuation.MarteloscopeInputsOf(view),
                new Dictionary<string, MarteloscopeOverride>
                {
                    [Wolf] = new(DefectNote: form, Vigor: vigor),
                    ["MA-A-0096"] = new(DefectNote: DefectNotes.MinorSweep),
                }).Find(Wolf)!.IsHabitatCandidate;
            T.True(Shield(DefectNotes.TrunkCavity, CrownVigor.Dominant) &&
                !Shield(DefectNotes.ForkedStem, CrownVigor.CoDominant) && Shield(DefectNotes.ForkedStem, CrownVigor.Subdominant),
                "cavity and lower crowns protected");
            view = c.MarkCrop(Fence(view), "MA-A", Crop).View;
            view = c.MarkHabitat(Fence(view), "MA-A", Wolf).View;
            T.True(c.ReadMarteloscope().Find(Wolf) is { IsHabitatTree: true, IsHabitatCandidate: true }, "explicit protection");
            T.Refuses("HabitatTreeRetained", () => c.AddPending(Fence(view), "MA-A", Wolf, "Release"));
        });

        T.Add("Stand v2: release advice respects height, rank, radius and the unmarked Crop advantage", () =>
        {
            bool Shield(float x = 3.5f, float height = 14, int closer = 2, float dbh = 21, bool marked = false)
            {
                var trees = new List<AnnualTree>
                {
                    new("crop", 0, 0, 25, dbh, 15, 2),
                    new("rival", x, 0, 25, 20, height, 2),
                };
                for (int i = 1; i <= closer; i++) trees.Add(new("near" + i, 0, i, 25, 19, 14, 2));
                var rack = new MarteloscopeAreaInput("rack", 0.01f, trees, marked ? ["crop"] : [], []);
                var overrides = new Dictionary<string, MarteloscopeOverride>
                {
                    ["crop"] = new(DefectNote: DefectNotes.StraightBole, Vigor: CrownVigor.Dominant),
                    ["rival"] = new(DefectNote: DefectNotes.CoarseBranching, Vigor: CrownVigor.CoDominant),
                };
                return MarteloscopeRules.Assess([rack], overrides).Find("rival")!.IsHabitatCandidate;
            }
            T.True(!Shield(), "third at the exact limits");
            T.True(Shield(x: 3.501f) && Shield(height: 13.999f) && Shield(closer: 3), "outside the limits");
            T.True(Shield(dbh: 20.99f) && !Shield(dbh: 20.99f, marked: true), "manual versus automatic focal Crop");
        });

        T.Add("Stand v2: structurally matched extension, no fallback on blocked candidates", () =>
        {
            var c = Fresh();
            var v = c.MarkCrop(Fence(c.ReadView()), "MA-A", Crop).View;
            v = c.AddPending(Fence(v), "MA-A", Wolf, "Release").View;
            c.MarkHabitat(Fence(v), "MA-A", Habitat);
            var input = ExtrapolationSessionAdapter.FromSession(c, "MA-A", new[] { "MA-B" });
            var target = ExtrapolationEngine.Build(input).Targets.Single();
            T.Eq(ComparabilityClass.Comparable, target.Comparability.Classification, "comparable");
            T.Eq(0, target.Comparability.Warnings.Count, "no warnings");
            var p = target.Proposal!;
            T.Eq(0, p.Summary.HabitatShortfall, "fulfilled");
            T.Eq(Fork, p.HabitatTrees.Single().TreeId, "fork");
            T.Eq(DefectNotes.ForkedStem, p.HabitatTrees.Single().Reason, "reason");
            var blocked = input with { Areas = input.Areas.Select(a => a.AreaId == "MA-A" ? a : a with
            {
                Stems = a.Stems.Select(s => s.Assessment?.IsHabitatCandidate == true ?
                    s with { PruneOrder = ExtrapolationPruneOrder.Pending } : s).ToArray(),
            }).ToArray() };
            var none = ExtrapolationEngine.Build(blocked).Targets.Single().Proposal!;
            T.Eq(0, none.HabitatTrees.Count, "no straight fallback");
            T.Eq(1, none.Summary.HabitatShortfall, "shortfall");
        });

        T.Add("Stand v2: visual form uses structure, open growing space and stable ID only", () =>
        {
            var m = Fresh().ReadMarteloscope();
            string? Form(MarteloscopeTreeAssessment? row) => SitkaVisualForm.Resolve(row, Phase2Species.SitkaId, m.MedianCompetitionIndex);
            var t = m.Find(Crop)! with { CompetitionIndex = 0 };
            T.Eq("CropReleased", Form(t)!, "open");
            T.True(Form(t with { DefectNote = DefectNotes.MinorSweep }) is "CropInterior" or "CropInteriorB", "sweep");
            T.Eq("Wolf", Form(m.Find(Wolf))!, "wolf");
            T.True(Form(m.Find(Fork)) is "Forked" or "ForkedB", "fork");
            T.Eq("BrokenTop", Form(t with { DefectNote = "Broken top" })!, "broken");
            T.True(Form(t with { DefectNote = DefectNotes.TrunkCavity }) != "Habitat", "cavity alone");
            T.Eq("Habitat", SitkaVisualForm.Resolve(t, Phase2Species.SitkaId, 1, hasFungi: true)!, "explicit fungi");
            T.True(Form(null) is null && SitkaVisualForm.Resolve(t, Phase2Species.OakId, 1) is null, "living Sitka only");
            foreach (var row in m.Trees)
                T.True(Form(row) == Form(row with { IsCropTree = true }) && Form(row) == Form(row with { IsHabitatTree = true }), "stable");
        });
    }
}
