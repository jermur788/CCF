using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Planting Spot Light (pure engine, part 1): the read-only PlantingSpotLightAnalyzer. Exact parity with the 2.5 m canopy
/// light field, shade ranking and exclusions, cross-rack shading, preview fells equal to a real fenced Fell on a twin
/// session, zero mutation and zero drift, clean refusals, empty canopy, determinism, and gain / marginal consistency.
/// Author tests, not independent review.
/// </summary>
internal static class PlantingSpotLightTests
{
    private const string A = "MA-A";
    private const string B = "MA-B";
    private const CrownModelVersion C2 = CrownModelVersion.AreaScaledEquilibriumC2;

    internal static void Register()
    {
        // ---------------------------------------------------------------------------------------------- parity
        T.Add("planting-spot PSL-01: spot light equals the 2.5 m canopy light field bit for bit at every cell centre of MA-1", () =>
        {
            var c = new MultiAreaContinuation(MultiAreaGenerator.Generate(), C2);
            var v = c.ReadView();
            var stand = PlantingSpotStand.FromView(v);
            var woodland = CrownModel.Woodland(v.Areas.SelectMany(a => a.Trees));
            int cells = 0, crossCells = 0;
            foreach (var area in c.ReadCanopyLight(2.5).Areas)
            foreach (var cell in area.Light.Cells)
            {
                var r = PlantingSpotLightAnalyzer.Inspect(stand, cell.CentreXM, cell.CentreZM, patchRadiusM: 1.0);
                T.True(r.IsInsideStand && r.RefusalCode is null, "inside at " + cell.Column + "," + cell.Row);
                T.Eq(area.AreaId, r.RackId, "containing rack");
                T.Eq(F32.Bits(cell.LightIndex), F32.Bits(r.CurrentLightIndex!.Value), "current light = light-field cell");
                T.Eq(F32.Bits(cell.LightIndex), F32.Bits(r.PreviewLightIndex!.Value), "no preview: preview = current");
                T.Eq(0f, r.LightGain!.Value, "no preview: gain 0");

                // The shading list is exactly the kernel's contributors, and their cross-rack count is the cell's.
                var contributors = CanopyLightEvaluator.ContributorsAt(cell.CentreXM, cell.CentreZM, woodland);
                T.True(contributors.Order(StringComparer.Ordinal).SequenceEqual(r.ShadingTrees.Select(t => t.TreeId).Order(StringComparer.Ordinal)),
                    "shading trees = kernel contributors");
                T.Eq(cell.CrossBorderTrees, r.ShadingTrees.Count(t => t.RackId != area.AreaId), "cross-rack shading count");
                if (cell.CrossBorderTrees > 0) crossCells++;

                // Product of (1 − influence) over the ranked list reproduces the light (to float rounding only).
                double gap = 1.0;
                foreach (var t in r.ShadingTrees) gap *= 1.0 - t.ShadeInfluence;
                T.True(Math.Abs(gap - cell.LightIndex) < 1e-5, "product of shading factors ≈ light");
                cells++;
            }
            T.True(cells > 200 && crossCells > 0, "many cells, some with cross-rack shade");
            Console.WriteLine($"  PSL-01: {cells} light-field cells bit-identical; {crossCells} with cross-rack shade");
        });

        T.Add("planting-spot PSL-02: the local patch is exactly the light-field cells within the radius, bit for bit", () =>
        {
            var c = new MultiAreaContinuation(MultiAreaGenerator.Generate(), C2);
            var v = c.ReadView();
            var stand = PlantingSpotStand.FromView(v);
            var fields = c.ReadCanopyLight(2.5).Areas;
            // A point near the shared A/B boundary, so the patch spans both racks; then the default 12 m radius elsewhere.
            var cases = new[] { (34.3, 9.1, 12.0), (12.7, 20.2, 12.0), (50.0, 15.0, 6.0) };
            int casesRun = 0;
            foreach (var (x, z, radius) in cases)
            {
                var r = PlantingSpotLightAnalyzer.Inspect(stand, x, z, patchRadiusM: radius);
                // Every declared point is a valid spot: a refusal here is a failure, never a silent skip.
                T.True(r.IsInsideStand && r.RefusalCode is null, $"declared point ({x}, {z}) is inside the stand");
                var expected = fields.SelectMany(f => f.Light.Cells.Select(cell => (f.AreaId, cell)))
                    .Where(e => Math.Sqrt((e.cell.CentreXM - x) * (e.cell.CentreXM - x) + (e.cell.CentreZM - z) * (e.cell.CentreZM - z)) <= radius)
                    .ToDictionary(e => (e.AreaId, e.cell.Column, e.cell.Row), e => e.cell.LightIndex);
                T.True(expected.Count > 0, $"declared point ({x}, {z}) has light-field cells within {radius} m");
                T.Eq(expected.Count, r.LocalLightPatch.Count, $"patch cell count at ({x}, {z})");
                foreach (var cell in r.LocalLightPatch)
                {
                    T.True(expected.TryGetValue((cell.RackId, cell.Column, cell.Row), out float light), "patch cell is a light-field cell");
                    T.Eq(F32.Bits(light), F32.Bits(cell.CurrentLight), "patch current light = light-field cell");
                    T.Eq(F32.Bits(light), F32.Bits(cell.PreviewLight), "no preview: preview = current");
                    T.True(cell.DistanceM <= radius, "within radius");
                }
                Console.WriteLine($"  PSL-02 ({x}, {z}) r {radius}: {r.LocalLightPatch.Count} cells " +
                    $"({string.Join(", ", r.LocalLightPatch.GroupBy(p => p.RackId).Select(g => g.Key + " " + g.Count()))})");
                casesRun++;
            }
            T.Eq(cases.Length, casesRun, "every declared patch case was checked");
            T.Eq(12.0, PlantingSpotLightAnalyzer.DefaultPatchRadiusM, "default patch radius 12 m");
            T.Eq(2.5, PlantingSpotLightAnalyzer.Inspect(stand, 12.7, 20.2).PatchCellM, "2.5 m patch cells");
        });

        // ---------------------------------------------------------------------------------------------- ranking
        T.Add("planting-spot PSL-03: ranking: closer / wider crowns first; beyond r + 2.5 m zero; dead stems excluded; ties by TreeId", () =>
        {
            var stand = Square(
                Tree("T-near", 22f, 20f, 20f, 2f),    // d 2, reach 4.5 → 0.556
                Tree("T-wide", 20f, 23f, 20f, 4f),    // d 3, reach 6.5 → 0.538
                Tree("T-narrow", 17f, 20f, 20f, 1f),  // d 3, reach 3.5 → 0.143
                Tree("T-far", 24f, 20f, 20f, 2f),     // d 4, reach 4.5 → 0.111
                Tree("T-tie-b", 20f, 15f, 20f, 3f),   // d 5, reach 5.5 → 0.0909
                Tree("T-tie-a", 20f, 25f, 20f, 3f),   // the same distance and size: tie broken by TreeId
                Tree("T-edge", 15.5f, 20f, 20f, 2f),  // d = r + 2.5 exactly → 0
                Tree("T-beyond", 26f, 26f, 20f, 2f),  // d 8.49 > reach → 0
                Tree("T-stump", 20.5f, 20f, 20f, 3f) with { Death = new AnnualDeath("T-stump", 0, FellCause.Harvest, FellCause.Mechanism) },
                Tree("T-snag", 19.5f, 20f, 20f, 3f) with { Death = new AnnualDeath("T-snag", 0, "natural", "suppression") });
            var r = PlantingSpotLightAnalyzer.Inspect(stand, 20.0, 20.0);
            T.True(r.IsInsideStand, "inside");
            T.Eq("T-near,T-wide,T-narrow,T-far,T-tie-a,T-tie-b", string.Join(",", r.ShadingTrees.Select(t => t.TreeId)), "rank order");
            T.True(r.ShadingTrees.All(t => t.ShadeInfluence > 0f && t.ShadeInfluence <= 1f), "influence in (0, 1]");
            T.Eq(F32.Bits(r.ShadingTrees[4].ShadeInfluence), F32.Bits(r.ShadingTrees[5].ShadeInfluence), "the tie is exact");
            var near = r.ShadingTrees[0];
            T.True(Math.Abs(near.ShadeInfluence - (1f - 2f / 4.5f)) < 1e-6 && near.ShadeReachM == 4.5f && near.DistanceM == 2f, "near tree numbers");
            T.Eq(6.5f, r.ShadingTrees[1].ShadeReachM, "reach = r + 2.5");
            T.Eq(0f, CanopyLightEvaluator.ShadeAt(20f, 20f, stand.Racks[0].Trees.Single(t => t.TreeId == "T-edge")).Influence, "exactly r + 2.5 m: zero");

            // The dead stems cast nothing: the light equals the light without them.
            var living = CrownModel.Woodland(stand.Racks[0].Trees);
            T.Eq(F32.Bits(CanopyLightEvaluator.LightIndexAt(20f, 20f, living)), F32.Bits(r.CurrentLightIndex!.Value), "kernel over living trees");
            T.True(!r.ShadingTrees.Any(t => t.TreeId is "T-stump" or "T-snag" or "T-edge" or "T-beyond"), "excluded trees absent");

            // Marks and species flow through.
            T.True(near.IsCropTree && !near.IsHabitatTree && r.ShadingTrees[1].IsHabitatTree, "crop / habitat flags");
            T.Eq(Phase2Species.BeechId, r.ShadingTrees.Single(t => t.TreeId == "T-wide").Species, "species from the map");
            T.Eq(Phase2Species.SitkaId, near.Species, "unmapped tree is Sitka spruce");
            T.Eq("SQ", near.RackId, "rack of the tree");
        });

        T.Add("planting-spot PSL-04: marginal light if removed equals the kernel without that tree; gain = preview − current", () =>
        {
            var stand = Square(Tree("M-1", 22f, 20f, 20f, 2f), Tree("M-2", 20f, 23f, 12f, 4f), Tree("M-3", 17f, 20f, 6f, 1.5f));
            var living = CrownModel.Woodland(stand.Racks[0].Trees);
            foreach (var preview in new[] { Array.Empty<string>(), new[] { "M-2" }, new[] { "M-1", "M-3" }, new[] { "M-1", "M-2", "M-3" } })
            {
                var r = PlantingSpotLightAnalyzer.Inspect(stand, 20.0, 20.0, preview);
                float current = r.CurrentLightIndex!.Value, previewLight = r.PreviewLightIndex!.Value;
                T.Eq(F32.Bits(previewLight - current), F32.Bits(r.LightGain!.Value), "gain = preview − current");
                T.True(current is >= 0f and <= 1f && previewLight is >= 0f and <= 1f && r.LightGain >= 0f, "bounded, felling never darkens");
                foreach (var t in r.ShadingTrees)
                {
                    float without = CanopyLightEvaluator.LightIndexAt(20f, 20f, living.Where(o => o.TreeId != t.TreeId).ToArray());
                    T.Eq(F32.Bits(without - current), F32.Bits(t.MarginalLightIfRemoved), "marginal = light without it − light now");
                    T.True(t.MarginalLightIfRemoved > 0f && t.MarginalLightIfRemoved <= 1f, "marginal in (0, 1]");
                    T.Eq(preview.Contains(t.TreeId), t.IsPreviewFelled, "preview flag");
                }
                T.True(preview.SequenceEqual(r.PreviewFellTreeIds), "preview IDs echoed in ordinal order");
            }
            var all = PlantingSpotLightAnalyzer.Inspect(stand, 20.0, 20.0, new[] { "M-3", "M-1", "M-2" });
            T.Eq(1f, all.PreviewLightIndex!.Value, "felling every shading tree previews open ground");

            // A single shading tree: marginal = 1 − light = its influence (to rounding).
            var one = PlantingSpotLightAnalyzer.Inspect(Square(Tree("S-1", 22f, 20f, 20f, 2f)), 20.0, 20.0);
            var s1 = one.ShadingTrees.Single();
            T.Eq(F32.Bits(1f - one.CurrentLightIndex!.Value), F32.Bits(s1.MarginalLightIfRemoved), "single tree: marginal = 1 − light");
            T.True(Math.Abs(s1.MarginalLightIfRemoved - s1.ShadeInfluence) < 1e-6, "single tree: marginal ≈ influence");
        });

        // ---------------------------------------------------------------------------------------------- cross-rack
        T.Add("planting-spot PSL-05: a tree in the neighbouring rack shades a spot across the shared internal border", () =>
        {
            var west = Rect(0, 0, 20, 20);
            var east = Rect(20, 0, 40, 20);
            var stand = new PlantingSpotStand(new[]
            {
                new PlantingSpotRack("R-W", west, new[] { Tree("W-1", 5f, 5f, 20f, 2f) }),
                new PlantingSpotRack("R-E", east, new[] { Tree("E-1", 21f, 10f, 20f, 3f) }),
            });
            var r = PlantingSpotLightAnalyzer.Inspect(stand, 18.0, 10.0);
            T.Eq("R-W", r.RackId, "the spot is in the west rack");
            var e1 = r.ShadingTrees.Single();
            T.True(e1.TreeId == "E-1" && e1.RackId == "R-E", "shaded by the east rack's tree");
            T.True(Math.Abs(e1.ShadeInfluence - (1f - 3f / 5.5f)) < 1e-6, "influence 1 − 3/5.5");
            T.True(r.LocalLightPatch.Any(p => p.RackId == "R-W") && r.LocalLightPatch.Any(p => p.RackId == "R-E"), "patch spans both racks");

            // The existing strict rack rule: a point exactly on the shared edge is in no rack, so it is refused cleanly.
            var edge = PlantingSpotLightAnalyzer.Inspect(stand, 20.0, 10.0);
            T.True(!edge.IsInsideStand && edge.RefusalCode == PlantingSpotLightAnalyzer.RefusalOutsideStand, "on the shared edge: refused");
            T.Eq("R-E", PlantingSpotLightAnalyzer.Inspect(stand, 20.0001, 10.0).RackId, "just east of the edge: east rack");
        });

        // ---------------------------------------------------------------------------------------------- preview vs real fell
        T.Add("planting-spot PSL-06: preview fells equal a real fenced Fell on a twin session; the inspected session is byte-identical", () =>
        {
            var e = MultiAreaGenerator.Generate();
            var inspected = new MultiAreaContinuation(e, C2);
            var felled = new MultiAreaContinuation(e, C2);
            var genesis = inspected.ReadView();
            var fell = CrownC2Tests.ClusterInA(genesis, 4);
            var felledTrees = genesis.Areas.SelectMany(a => a.Trees).Where(t => fell.Contains(t.TreeId)).ToArray();
            double x = felledTrees.Average(t => (double)t.XM), z = felledTrees.Average(t => (double)t.ZM);

            byte[] viewBefore = ViewJson(inspected.ReadView());
            string canopyBefore = CanopyCanon(inspected.ReadCanopyLight());
            int recomputesBefore = inspected.CanopyRecomputeCount;
            var stand = PlantingSpotStand.FromView(inspected.ReadView());
            byte[] standBefore = JsonSerializer.SerializeToUtf8Bytes(stand.Racks);

            var preview = PlantingSpotLightAnalyzer.Inspect(stand, x, z, fell);
            T.True(preview.IsInsideStand && preview.RackId == A, "the cluster centre is in rack A");
            T.True(preview.LightGain > 0f, "felling the cluster brightens the spot");
            T.Eq(fell.Length, preview.ShadingTrees.Count(t => t.IsPreviewFelled), "every previewed tree shades the spot");

            // Zero mutation: the stand records, the session view, its canopy read-out and its cache are untouched.
            T.True(standBefore.AsSpan().SequenceEqual(JsonSerializer.SerializeToUtf8Bytes(stand.Racks)), "stand bytes identical");
            T.True(viewBefore.AsSpan().SequenceEqual(ViewJson(inspected.ReadView())), "session view bytes identical");
            T.Eq(canopyBefore, CanopyCanon(inspected.ReadCanopyLight()), "canopy read-out identical");
            T.Eq(recomputesBefore, inspected.CanopyRecomputeCount, "no canopy recompute");

            // The twin really fells the same trees through Mark → Approve → Execute; its light (no preview) is the preview.
            var after = CrownC2Tests.ExecuteFell(felled, fell);
            T.True(fell.All(id => after.Areas.SelectMany(a => a.Trees).Single(t => t.TreeId == id).Death is not null), "real Fell executed");
            var real = PlantingSpotLightAnalyzer.Inspect(PlantingSpotStand.FromView(after), x, z);
            T.Eq(F32.Bits(real.CurrentLightIndex!.Value), F32.Bits(preview.PreviewLightIndex!.Value), "preview light = light after the real Fell");
            T.Eq(real.LocalLightPatch.Count, preview.LocalLightPatch.Count, "same patch cells");
            for (int i = 0; i < real.LocalLightPatch.Count; i++)
            {
                var p = preview.LocalLightPatch[i];
                var q = real.LocalLightPatch[i];
                T.True(p.RackId == q.RackId && p.Column == q.Column && p.Row == q.Row, "same cell");
                T.Eq(F32.Bits(q.CurrentLight), F32.Bits(p.PreviewLight), "patch preview = patch after the real Fell");
            }
            var realCells = felled.ReadCanopyLight(2.5).Areas.SelectMany(f => f.Light.Cells.Select(cell => (f.AreaId, cell)))
                .ToDictionary(e2 => (e2.AreaId, e2.cell.Column, e2.cell.Row), e2 => e2.cell.LightIndex);
            T.True(preview.LocalLightPatch.All(p => F32.Bits(realCells[(p.RackId, p.Column, p.Row)]) == F32.Bits(p.PreviewLight)),
                "patch preview = the twin's real 2.5 m light field");
            T.True(preview.LocalLightPatch.Any(p => p.PreviewLight > p.CurrentLight), "the preview brightens part of the patch");

            // A felled tree is no longer living, so it cannot be previewed again; nor can an unknown ID.
            var again = PlantingSpotLightAnalyzer.Inspect(PlantingSpotStand.FromView(after), x, z, new[] { fell[0] });
            T.Eq(PlantingSpotLightAnalyzer.RefusalPreviewTreeNotLiving, again.RefusalCode, "felled tree refused as a preview");
            T.Eq(PlantingSpotLightAnalyzer.RefusalPreviewTreeNotLiving,
                PlantingSpotLightAnalyzer.Inspect(stand, x, z, new[] { "NO-SUCH-TREE" }).RefusalCode, "unknown tree refused");
            Console.WriteLine(string.Format(CultureInfo.InvariantCulture,
                "  PSL-06 spot ({0:F2}, {1:F2}) in {2}: light {3:F4} → preview {4:F4} (gain {5:F4}); real Fell {6:F4}; {7} shading trees, {8} patch cells",
                x, z, preview.RackId, preview.CurrentLightIndex, preview.PreviewLightIndex, preview.LightGain, real.CurrentLightIndex,
                preview.ShadingTrees.Count, preview.LocalLightPatch.Count));
        });

        T.Add("planting-spot PSL-07: zero drift: a session inspected many times (with previews) simulates exactly like an untouched one", () =>
        {
            var untouched = new MultiAreaContinuation(MultiAreaGenerator.Generate(), C2);
            var inspected = new MultiAreaContinuation(MultiAreaGenerator.Generate(), C2);
            var stand = PlantingSpotStand.FromView(inspected.ReadView());
            var ids = CrownC2Tests.ClusterInA(inspected.ReadView(), 5);
            for (int i = 0; i < 20; i++)
                PlantingSpotLightAnalyzer.Inspect(stand, 10.0 + i * 2.0, 8.0 + (i % 5) * 3.0, ids.Take(1 + i % 5).ToArray());
            T.Eq(Model0FingerprintTests.MultiAreaFingerprintOf(untouched), Model0FingerprintTests.MultiAreaFingerprintOf(inspected),
                "ten-year fingerprint (fells, growth, mortality, RNG) identical");
        });

        T.Add("planting-spot PSL-08: Phase 2 mixed session: broadleaf species reported; the save bytes are unchanged by inspection", () =>
        {
            var c = Phase2Support.MixedSession();
            var v = c.ReadView();
            var species = c.ReadPhase2View().TreeSpecies;
            var (rawBefore, saveBefore) = CanonicalSave(c);
            // Cross a UTC second on purpose, so the wall-clock savedUtc stamp (and its checksum) is certain to differ.
            WaitForNextUtcSecond(rawBefore.Envelope.Header.SavedUtc);
            var stand = PlantingSpotStand.FromView(v, species);
            var rackB = v.Areas.Single(a => a.AreaId == B);
            int broadleafShade = 0;
            foreach (var tree in rackB.Trees.Where(t => t.IsLiving).Take(12))
            {
                var r = PlantingSpotLightAnalyzer.Inspect(stand, tree.XM + 0.4, tree.ZM + 0.3, new[] { tree.TreeId });
                if (!r.IsInsideStand) continue;
                foreach (var t in r.ShadingTrees)
                {
                    T.Eq(species.TryGetValue(t.TreeId, out var id) ? id : Phase2Species.SitkaId, t.Species, "species of " + t.TreeId);
                    if (t.Species != Phase2Species.SitkaId) broadleafShade++;
                }
            }
            T.True(broadleafShade > 0, "broadleaf shading trees reported with their species");
            var (rawAfter, saveAfter) = CanonicalSave(c);
            T.True(rawBefore.Envelope.Header.SavedUtc != rawAfter.Envelope.Header.SavedUtc, "the captures straddle a UTC second");
            T.True(saveBefore.AsSpan().SequenceEqual(saveAfter), "canonical save bytes (fixed header) identical before and after");
        });

        T.Add("planting-spot PSL-13: negative control: the fixed-header save comparison does catch a real state change", () =>
        {
            var c = Phase2Support.MixedSession();
            var (_, before) = CanonicalSave(c);
            var (_, again) = CanonicalSave(c);
            T.True(before.AsSpan().SequenceEqual(again), "two captures of the same state are identical");
            var fell = CrownC2Tests.ClusterInA(c.ReadView(), 1);
            var after = CrownC2Tests.ExecuteFell(c, fell);
            T.True(after.Areas.SelectMany(a => a.Trees).Single(t => t.TreeId == fell[0]).Death is not null, "real Fell executed");
            var (_, felled) = CanonicalSave(c);
            T.True(!before.AsSpan().SequenceEqual(felled), "a real Fell changes the canonical save bytes");
        });

        // ---------------------------------------------------------------------------------------------- refusals, empty, determinism
        T.Add("planting-spot PSL-09: clean refusals (never throws): outside, non-finite, bad radius, repeated ID, missing stand", () =>
        {
            var stand = Square(Tree("R-1", 10f, 10f, 20f, 2f));
            foreach (var (x, z) in new[] { (-50.0, -50.0), (40.5, 20.0), (0.0, 20.0), (1e9, 1e9) })
            {
                var r = PlantingSpotLightAnalyzer.Inspect(stand, x, z, new[] { "R-1" });
                T.True(!r.IsInsideStand && r.RackId is null && r.RefusalCode == PlantingSpotLightAnalyzer.RefusalOutsideStand, $"outside ({x}, {z})");
                T.True(r.CurrentLightIndex is null && r.PreviewLightIndex is null && r.LightGain is null, "no light values");
                T.True(r.ShadingTrees.Count == 0 && r.LocalLightPatch.Count == 0 && r.SpeciesGuidance.Count == 0 && r.PreviewFellTreeIds.Count == 0, "empty lists");
                T.True(r.RefusalMessage!.Contains("rack"), "message says rack");
            }
            T.Eq(PlantingSpotLightAnalyzer.RefusalCoordinatesInvalid, PlantingSpotLightAnalyzer.Inspect(stand, double.NaN, 5).RefusalCode, "NaN");
            T.Eq(PlantingSpotLightAnalyzer.RefusalCoordinatesInvalid, PlantingSpotLightAnalyzer.Inspect(stand, 5, double.PositiveInfinity).RefusalCode, "infinity");
            foreach (double radius in new[] { 0.0, -1.0, double.NaN, 50.01 })
                T.Eq(PlantingSpotLightAnalyzer.RefusalPatchRadiusInvalid, PlantingSpotLightAnalyzer.Inspect(stand, 5, 5, null, radius).RefusalCode, "radius " + radius);
            T.True(PlantingSpotLightAnalyzer.Inspect(stand, 5, 5, null, 50.0).IsInsideStand, "50 m radius accepted");
            var twice = new PlantingSpotStand(new[]
            {
                new PlantingSpotRack("R-W", Rect(0, 0, 20, 20), new[] { Tree("DUP", 5f, 5f, 20f, 2f) }),
                new PlantingSpotRack("R-E", Rect(20, 0, 40, 20), new[] { Tree("DUP", 25f, 5f, 20f, 2f) }),
            });
            T.Eq(PlantingSpotLightAnalyzer.RefusalTreeIdNotUnique, PlantingSpotLightAnalyzer.Inspect(twice, 5, 5).RefusalCode, "repeated tree ID");
            T.Eq(PlantingSpotLightAnalyzer.RefusalStandMissing, PlantingSpotLightAnalyzer.Inspect(null!, 5, 5).RefusalCode, "missing stand");
        });

        T.Add("planting-spot PSL-10: empty canopy (only dead stems) gives exactly 1.0 everywhere and no shading trees", () =>
        {
            var stand = Square(
                Tree("D-1", 20f, 20f, 20f, 3f) with { Death = new AnnualDeath("D-1", 0, FellCause.Harvest, FellCause.Mechanism) },
                Tree("D-2", 21f, 20f, 20f, 3f) with { Death = new AnnualDeath("D-2", 0, "natural", "suppression") });
            var r = PlantingSpotLightAnalyzer.Inspect(stand, 20.0, 20.0);
            T.Eq(1f, r.CurrentLightIndex!.Value, "exactly 1.0");
            T.Eq(1f, r.PreviewLightIndex!.Value, "preview exactly 1.0");
            T.Eq(0f, r.LightGain!.Value, "no gain");
            T.Eq(0, r.ShadingTrees.Count, "no shading trees");
            T.True(r.LocalLightPatch.Count > 0 && r.LocalLightPatch.All(p => p.CurrentLight == 1f && p.PreviewLight == 1f), "patch all 1.0");
            T.Eq("Bright", r.CurrentLightBand, "band");
            T.Eq(PlantingSpotLightAnalyzer.RefusalPreviewTreeNotLiving,
                PlantingSpotLightAnalyzer.Inspect(stand, 20.0, 20.0, new[] { "D-1" }).RefusalCode, "a stump cannot be previewed");
            foreach (var g in r.SpeciesGuidance)
                T.True(g.CurrentReadiness == PlantingSpotLightAnalyzer.ReadinessFullGrowth && g.CurrentMeetsPromotionLight, g.SpeciesId + " full growth in open ground");
        });

        T.Add("planting-spot PSL-11: deterministic: repeated inspections give identical results", () =>
        {
            var c = new MultiAreaContinuation(MultiAreaGenerator.Generate(), C2);
            var stand = PlantingSpotStand.FromView(c.ReadView());
            var fell = CrownC2Tests.ClusterInA(c.ReadView(), 3);
            string first = Canon(PlantingSpotLightAnalyzer.Inspect(stand, 33.1, 8.7, fell));
            for (int i = 0; i < 3; i++)
                T.Eq(first, Canon(PlantingSpotLightAnalyzer.Inspect(stand, 33.1, 8.7, fell.Reverse().ToArray())), "repeat " + i);
            T.Eq(first, Canon(PlantingSpotLightAnalyzer.Inspect(PlantingSpotStand.FromView(c.ReadView()), 33.1, 8.7, fell)), "fresh stand");
        });

        // ---------------------------------------------------------------------------------------------- guidance and wording
        T.Add("planting-spot PSL-12: species guidance uses the engine's beech / oak juvenile light tables; honest rack wording", () =>
        {
            var c = new MultiAreaContinuation(MultiAreaGenerator.Generate(), C2);
            var stand = PlantingSpotStand.FromView(c.ReadView());
            var fell = CrownC2Tests.ClusterInA(c.ReadView(), 5);
            var seen = new HashSet<string>(StringComparer.Ordinal);
            var forbidden = new Regex(@"\b(lane|lanes|area|areas)\b", RegexOptions.IgnoreCase);
            foreach (var cell in c.ReadCanopyLight(2.5).Areas.SelectMany(a => a.Light.Cells).Where((_, i) => i % 7 == 0))
            {
                var r = PlantingSpotLightAnalyzer.Inspect(stand, cell.CentreXM, cell.CentreZM, fell.Take(2).ToArray(), 2.5);
                if (!r.IsInsideStand) continue;
                T.Eq("beech,sessile-oak", string.Join(",", r.SpeciesGuidance.Select(g => g.SpeciesId)), "beech then oak");
                foreach (var g in r.SpeciesGuidance)
                {
                    var species = Phase2Species.BroadleafOrNull(g.SpeciesId)!;
                    float now = r.CurrentLightIndex!.Value, pre = r.PreviewLightIndex!.Value;
                    T.Eq(F32.Bits(Phase2Juvenile.LightResponse(species, now)), F32.Bits(g.CurrentGrowthResponse), "growth response now");
                    T.Eq(F32.Bits(Phase2Juvenile.LightResponse(species, pre)), F32.Bits(g.PreviewGrowthResponse), "growth response preview");
                    T.Eq(Phase2Juvenile.LightSurvival(species, now), g.CurrentLightSurvival, "light survival now");
                    T.Eq(Phase2Juvenile.LightSurvival(species, pre), g.PreviewLightSurvival, "light survival preview");
                    T.Eq(species.PromotionMinimumLight, g.PromotionMinimumLight, "promotion light");
                    T.Eq(now >= species.PromotionMinimumLight, g.CurrentMeetsPromotionLight, "promotion flag");
                    T.Eq(ExpectedReadiness(g.CurrentGrowthResponse, g.CurrentLightSurvival), g.CurrentReadiness, "readiness now");
                    T.Eq(ExpectedReadiness(g.PreviewGrowthResponse, g.PreviewLightSurvival), g.PreviewReadiness, "readiness preview");
                    T.True(g.Guidance.Contains("modelled light index") && g.Guidance.Contains("planting is not blocked"), "honest guidance text");
                    T.True(!forbidden.IsMatch(g.Guidance), "guidance never says lane / area");
                    // The promotion height is read from the species (3.5 m for both); the sentence is unchanged.
                    T.Eq(3.5f, species.PromotionHeightM, "promotion height 3.5 m");
                    string PromotionText(float light) => light >= species.PromotionMinimumLight
                        ? "at 3.5 m tall it can grow on into a tree in this light."
                        : string.Format(CultureInfo.InvariantCulture,
                            "at 3.5 m tall it grows on into a tree only where the index is at least {0:0.00}.", species.PromotionMinimumLight);
                    T.True(g.Guidance.Contains(PromotionText(now) + " With the preview fells: ", StringComparison.Ordinal),
                        "promotion wording unchanged (now): " + g.Guidance);
                    T.True(g.Guidance.EndsWith(PromotionText(pre) + " Guidance only; planting is not blocked.", StringComparison.Ordinal),
                        "promotion wording unchanged (preview): " + g.Guidance);
                    seen.Add(g.SpeciesId + ":" + g.CurrentReadiness);
                }
                T.Eq(PlantingSpotLightAnalyzer.LightBand(r.CurrentLightIndex!.Value), r.CurrentLightBand, "band");
            }
            T.Eq(0.35f, Guide(stand, Phase2Species.BeechId).FullGrowthLightIndex, "beech full growth from 0.35 (growth table)");
            T.Eq(0.5f, Guide(stand, Phase2Species.OakId).FullGrowthLightIndex, "oak full growth from 0.5 (growth table)");
            T.Eq("European beech", Guide(stand, Phase2Species.BeechId).CommonName, "beech name");
            T.Eq("Sessile oak", Guide(stand, Phase2Species.OakId).CommonName, "oak name");
            foreach (string note in PlantingSpotLightAnalyzer.Notes)
                T.True(!forbidden.IsMatch(note), "note never says lane / area: " + note);
            T.True(PlantingSpotLightAnalyzer.Notes.Any(n => n.Contains("modelled light index")) &&
                   PlantingSpotLightAnalyzer.Inspect(stand, 12.7, 20.2).LightLabel.Contains("not calibrated PAR"), "labelled as a modelled index");
            // The page's light words (store.js LIGHT_WORDS).
            T.Eq("Very shaded", PlantingSpotLightAnalyzer.LightBand(0.0999f), "below 0.10");
            T.Eq("Low", PlantingSpotLightAnalyzer.LightBand(0.1f), "0.10");
            T.Eq("Moderate", PlantingSpotLightAnalyzer.LightBand(0.35f), "0.35");
            T.Eq("Bright", PlantingSpotLightAnalyzer.LightBand(0.65f), "0.65");
            Console.WriteLine("  PSL-12 readiness seen on MA-1: " + string.Join(", ", seen.Order(StringComparer.Ordinal)));
        });
    }

    // ------------------------------------------------------------------------------------------------ helpers

    private static AnnualTree Tree(string id, float x, float z, float heightM, float radiusM) => new(id, x, z, 30, 30f, heightM, radiusM);

    private static IReadOnlyList<MultiAreaVertex> Rect(double x0, double z0, double x1, double z1) => Array.AsReadOnly(new[]
    {
        new MultiAreaVertex(x0, z0), new MultiAreaVertex(x1, z0), new MultiAreaVertex(x1, z1), new MultiAreaVertex(x0, z1),
    });

    /// <summary>One 40 m square rack "SQ"; the first tree is a Crop tree, the second a Habitat tree and beech.</summary>
    private static PlantingSpotStand Square(params AnnualTree[] trees) =>
        new(new[]
        {
            new PlantingSpotRack("SQ", Rect(0, 0, 40, 40), trees)
            {
                CropTreeIds = trees.Take(1).Select(t => t.TreeId).ToArray(),
                HabitatTreeIds = trees.Skip(1).Take(1).Select(t => t.TreeId).ToArray(),
            },
        })
        {
            TreeSpecies = trees.Skip(1).Take(1).ToDictionary(t => t.TreeId, _ => Phase2Species.BeechId, StringComparer.Ordinal),
        };

    private static PlantingSpotSpeciesGuidance Guide(PlantingSpotStand stand, string speciesId) =>
        PlantingSpotLightAnalyzer.Inspect(stand, 12.7, 20.2).SpeciesGuidance.Single(g => g.SpeciesId == speciesId);

    private static string ExpectedReadiness(float growth, double survival) =>
        growth <= 0f ? PlantingSpotLightAnalyzer.ReadinessNoGrowth
        : survival < 1.0 ? PlantingSpotLightAnalyzer.ReadinessShadeLosses
        : growth >= 1f ? PlantingSpotLightAnalyzer.ReadinessFullGrowth
        : PlantingSpotLightAnalyzer.ReadinessReducedGrowth;

    /// <summary>
    /// The session's real save bytes, fully decoded and verified (checksum included), then re-encoded under a fixed
    /// savedUtc. The production stamp is wall-clock time at second precision, so raw bytes from two captures can differ
    /// with identical state; the fixed header removes only that stamp (and the checksum over it). Re-encoding the decoded
    /// save with its own header must give back the captured bytes, so nothing else is lost or normalised.
    /// </summary>
    private static (Phase1DecodedSave Raw, byte[] Canonical) CanonicalSave(MultiAreaContinuation c)
    {
        var (schema, bytes) = c.CaptureSaveBytes(CrownC2Tests.Fence(c.ReadView()), "psl", 1);
        T.Eq(Phase1SaveFormat.SchemaVersion, schema, "recipe-less test mixed stand (not a known built-in stand) saves as Save v2");
        var decoded = Phase1SaveCodec.Decode(bytes);
        T.True(bytes.AsSpan().SequenceEqual(Phase1SaveCodec.Encode(decoded.Envelope)), "decode then encode reproduces the captured bytes");
        var fixedHeader = decoded.Envelope.Header with { SavedUtc = "2026-01-01T00:00:00Z" };
        return (decoded, Phase1SaveCodec.Encode(decoded.Envelope with { Header = fixedHeader }));
    }

    /// <summary>Waits (at most a little over one second) until the UTC clock has moved past the given savedUtc second.</summary>
    private static void WaitForNextUtcSecond(string savedUtc)
    {
        var deadline = DateTime.UtcNow.AddSeconds(1.5);
        while (Phase1SaveHeader.FormatUtc(DateTime.UtcNow) == savedUtc)
        {
            T.True(DateTime.UtcNow < deadline, "the UTC second rolled over");
            Thread.Sleep(10);
        }
    }

    private static byte[] ViewJson(MultiAreaSessionView v) => JsonSerializer.SerializeToUtf8Bytes(new
    {
        v.SessionId, v.PlanStateRevision, v.Source,
        Areas = v.Areas.Select(a => new { a.AreaId, a.Polygon, a.Trees, a.CropTreeIds, a.HabitatTreeIds }).ToArray(),
        Pending = v.Pending.Count, Approved = v.Approved is not null, Events = v.Events.Count, History = v.AnnualHistory.Count,
    });

    private static string CanopyCanon(CanopyLightReport r)
    {
        var w = new StringBuilder();
        foreach (var a in r.Areas)
        foreach (var cell in a.Light.Cells)
            w.Append(a.AreaId).Append(cell.Column).Append(',').Append(cell.Row).Append(F32.Hex(F32.Bits(cell.LightIndex))).Append('\n');
        return w.ToString();
    }

    /// <summary>A canonical text of every value in an inspection result (float bits exact).</summary>
    private static string Canon(PlantingSpotInspectionResult r)
    {
        static string H(float? f) => f is float v ? F32.Hex(F32.Bits(v)) : "null";
        var w = new StringBuilder();
        w.Append(r.IsInsideStand).Append(r.RackId).Append(r.RefusalCode).Append(H(r.CurrentLightIndex)).Append(H(r.PreviewLightIndex))
            .Append(H(r.LightGain)).Append(r.CurrentLightBand).Append(r.PreviewLightBand).Append(string.Join(",", r.PreviewFellTreeIds)).Append('\n');
        foreach (var t in r.ShadingTrees)
            w.Append(t).Append(H(t.ShadeInfluence)).Append(H(t.MarginalLightIfRemoved)).Append('\n');
        foreach (var p in r.LocalLightPatch) w.Append(p).Append(H(p.CurrentLight)).Append(H(p.PreviewLight)).Append('\n');
        foreach (var g in r.SpeciesGuidance) w.Append(g).Append('\n');
        return w.ToString();
    }
}
