using System.Text;
using System.Text.Json.Nodes;
using SitkaP1.Core;
using SitkaP1.Core.Saves;
using SitkaP1.Core.Terrain;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Woodland terrain: the ground shape chosen for a new Forest Maker woodland. These tests pin that the shape never touches
/// the recipe hash or the generated stand, that a display-only woodland simulates exactly as on flat ground, that the view's
/// ground heights come from the engine grid, and that Save v3 carries it only for hilly ground. What terrain ecology does is
/// tested in <see cref="TerrainEcologyTests"/>.
/// </summary>
internal static class TerrainWoodlandTests
{
    private static MultiAreaFence Fence(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);

    private static ForestMakerRecipe Hilly(ForestMakerRecipe recipe, TerrainPreset preset) =>
        recipe with { Terrain = WoodlandTerrainChoice.ForNewWoodland(preset.ToString(), recipe.Seed) };

    internal static void Register()
    {
        T.Add("terrain TW-01: ParsePreset is exact; blank is Flat; anything else is refused with TerrainInvalid", () =>
        {
            T.Eq(TerrainPreset.Flat, WoodlandTerrainChoice.ParsePreset(null), "null is Flat");
            T.Eq(TerrainPreset.Flat, WoodlandTerrainChoice.ParsePreset("  "), "blank is Flat");
            foreach (var preset in WoodlandTerrainChoice.Presets)
                T.Eq(preset, WoodlandTerrainChoice.ParsePreset(preset.ToString()), "wire name " + preset);
            foreach (var bad in new[] { "rollinghills", "ROLLINGHILLS", "Hills", "2", " RollingHills", "RollingHills " })
                T.Refuses("TerrainInvalid", () => WoodlandTerrainChoice.ParsePreset(bad));
            T.True(WoodlandTerrainChoice.ForNewWoodland(null, 9) is null, "no choice → nothing stored");
            T.True(WoodlandTerrainChoice.ForNewWoodland("Flat", 9) is null, "Flat → nothing stored");
            var hills = WoodlandTerrainChoice.ForNewWoodland("RollingHills", 9)!;
            T.Eq(TerrainPreset.RollingHills, hills.Preset, "preset kept");
            T.Eq(9, hills.Seed, "recipe seed kept");
            T.Eq(1, WoodlandTerrainChoice.ForNewWoodland("GentleSlope", 0)!.Seed, "seed clamped to the minimum");
            T.Eq(TerrainEcologyVersion.V1, hills.Ecology, "a new hilly woodland gets terrain ecology");
            T.Eq(TerrainEcologyVersion.DisplayOnly, new WoodlandTerrainChoice(TerrainPreset.RollingHills, 9).Ecology, "a choice that says nothing is display-only");
            T.Refuses("TerrainInvalid", () => new WoodlandTerrainChoice(TerrainPreset.RollingHills, 5, (TerrainEcologyVersion)2).RequireValid());
            T.Refuses("TerrainInvalid", () => new WoodlandTerrainChoice(TerrainPreset.Flat, 5).RequireValid());
            T.Refuses("TerrainInvalid", () => new WoodlandTerrainChoice(TerrainPreset.RollingHills, 0).RequireValid());
            T.Refuses("TerrainInvalid", () => new WoodlandTerrainChoice((TerrainPreset)99, 5).RequireValid());
            T.True(WoodlandTerrainChoice.Presets[0] == TerrainPreset.Flat, "Flat is first (the default)");
            foreach (var preset in WoodlandTerrainChoice.Presets.Where(p => p != TerrainPreset.Flat))
                T.True(WoodlandTerrainChoice.LabelOf(preset).Length > 0 && !WoodlandTerrainChoice.LabelOf(preset).Contains(preset.ToString(), StringComparison.Ordinal),
                    "plain-English label for " + preset);
            T.Eq("Flat ground", WoodlandTerrainChoice.LabelOf(TerrainPreset.Flat), "Flat label");
        });

        T.Add("terrain TW-02: a ground shape never changes the recipe hash, canonical bytes, experiment or generated trees", () =>
        {
            var flat = ForestMakerPresets.SitkaEdgeBroadleaves064;
            var flatGen = ForestMakerGenerator.Generate(flat);
            foreach (var preset in WoodlandTerrainChoice.Presets.Where(p => p != TerrainPreset.Flat))
            {
                var hilly = Hilly(flat, preset);
                T.True(hilly.Terrain is { IsFlat: false }, "hilly recipe carries " + preset);
                T.Eq(flat.RecipeHash(), hilly.RecipeHash(), "recipe hash " + preset);
                T.True(flat.CanonicalBytes().AsSpan().SequenceEqual(hilly.CanonicalBytes()), "canonical bytes " + preset);
                var gen = ForestMakerGenerator.Generate(hilly);
                T.Eq(flatGen.ContentHash, gen.ContentHash, "content hash " + preset);
                T.Eq(flatGen.Experiment.ExperimentId, gen.Experiment.ExperimentId, "experiment id " + preset);
                T.Eq(flatGen.TotalStems, gen.TotalStems, "stems " + preset);
                for (int a = 0; a < flatGen.Experiment.Areas.Count; a++)
                {
                    var ft = flatGen.Experiment.Areas[a].Trees;
                    var ht = gen.Experiment.Areas[a].Trees;
                    T.Eq(ft.Count, ht.Count, "area tree count " + preset);
                    for (int i = 0; i < ft.Count; i++) T.Eq(ft[i], ht[i], "tree " + i + " " + preset);
                }
            }
        });

        T.Add("terrain TW-03: a hilly woodland's view carries the engine surface; flat carries none; a display-only sim year is unchanged", () =>
        {
            var flat = ForestMakerPresets.SitkaEdgeBroadleaves064;
            var (_, flatSession) = ForestMakerGenerator.CreateSession(flat);
            var (_, hillySession) = ForestMakerGenerator.CreateSession(
                flat with { Terrain = new WoodlandTerrainChoice(TerrainPreset.RollingHills, flat.Seed) });
            var fv = flatSession.ReadView();
            var hv = hillySession.ReadView();
            T.True(fv.Terrain is null, "flat view has no terrain");
            T.True(GroundElevationProfile.ForView(fv).IsFlat, "flat view profile is flat");
            var surface = hv.Terrain!;
            T.True(surface is not null, "hilly view has terrain");
            T.Eq(TerrainPreset.RollingHills, surface!.Choice.Preset, "preset");
            var profile = GroundElevationProfile.ForView(hv);
            T.True(!profile.IsFlat && !profile.CellsCarryElevation, "profile reads the terrain, not cells");
            double lo = double.MaxValue, hi = double.MinValue;
            foreach (var area in hv.Areas)
            {
                foreach (var tree in area.Trees)
                {
                    double y = profile.SampleM(tree.XM, tree.ZM);
                    T.Eq(Math.Round(surface.Grid.GetElevationM(tree.XM, tree.ZM), 3, MidpointRounding.AwayFromZero), y, "mm-rounded engine height");
                    T.True(Math.Abs(y * 1000 - Math.Round(y * 1000)) < 1e-6, "whole millimetres");
                    lo = Math.Min(lo, y); hi = Math.Max(hi, y);
                }
            }
            T.True(hi - lo > 1.0, "trees stand at different heights (" + lo + ".." + hi + ")");
            T.True(surface.Display.Summary.ReliefM > 0 && surface.Display.Contours.Count > 0, "contours exist");
            T.Eq(0.0, surface.SampleM(double.NaN, 1), "non-finite → 0");

            // The sim is identical: same trees after a year.
            flatSession.Advance(Fence(fv), consentToCancelWork: true);
            hillySession.Advance(Fence(hv), consentToCancelWork: true);
            var fv2 = flatSession.ReadView();
            var hv2 = hillySession.ReadView();
            for (int a = 0; a < fv2.Areas.Count; a++)
            {
                T.Eq(fv2.Areas[a].Trees.Count, hv2.Areas[a].Trees.Count, "trees after a year");
                for (int i = 0; i < fv2.Areas[a].Trees.Count; i++) T.Eq(fv2.Areas[a].Trees[i], hv2.Areas[a].Trees[i], "tree after a year");
            }
            T.Eq(surface.Choice, hv2.Terrain?.Choice, "terrain kept over the year");
        });

        T.Add("terrain TW-04: the surface is deterministic and built over the rack outlines", () =>
        {
            var recipe = Hilly(ForestMakerPresets.SitkaEdgeBroadleaves064, TerrainPreset.ValleyAndRidge);
            var (_, s1) = ForestMakerGenerator.CreateSession(recipe);
            var (_, s2) = ForestMakerGenerator.CreateSession(recipe);
            var a = s1.ReadView().Terrain!;
            var b = s2.ReadView().Terrain!;
            T.Eq(a.Grid.Cols, b.Grid.Cols, "cols");
            T.Eq(a.Grid.Rows, b.Grid.Rows, "rows");
            for (int r = 0; r < a.Grid.Rows; r++)
                for (int c = 0; c < a.Grid.Cols; c++)
                    T.Eq(a.Grid.GetNodeElevationM(c, r), b.Grid.GetNodeElevationM(c, r), "node " + c + "," + r);
            T.Eq(a.Display.Contours.Count, b.Display.Contours.Count, "contour count");
            T.Eq(a.Display.Labels.Count, b.Display.Labels.Count, "label count");
            T.Eq(WoodlandTerrainSurface.CellSizeM, a.Grid.CellSizeM, "2.5 m cells");
            T.True(WoodlandTerrainSurface.Build(null, Array.Empty<IReadOnlyList<MultiAreaVertex>>()) is null, "null choice → null");
            T.True(WoodlandTerrainSurface.Build(new WoodlandTerrainChoice(TerrainPreset.Flat, 3), Array.Empty<IReadOnlyList<MultiAreaVertex>>()) is null,
                "flat choice → null");
        });

        T.Add("terrain TW-05: Save v3 carries the terrain block only for hilly ground and restores it exactly", () =>
        {
            var flat = ForestMakerPresets.SitkaEdgeBroadleaves064;
            var (_, flatSession) = ForestMakerGenerator.CreateSession(flat);
            var (_, flatBytes) = flatSession.CaptureSaveBytes(Fence(flatSession.ReadView()), "flat", 1);
            T.True(!SaveV3Codec.Decode(flatBytes).Envelope.Blocks.ContainsKey(SaveV3Format.TerrainBlockKey), "flat save has no terrain block");
            T.True(!Encoding.UTF8.GetString(flatBytes).Contains("\"terrain\"", StringComparison.Ordinal), "flat save never names terrain");

            var hilly = Hilly(flat, TerrainPreset.SteepMountainSide);
            var (_, hillySession) = ForestMakerGenerator.CreateSession(hilly);
            var (schema, bytes) = hillySession.CaptureSaveBytes(Fence(hillySession.ReadView()), "hilly", 1);
            T.Eq(3, schema, "Version 3");
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(decoded.Envelope.Blocks.ContainsKey(SaveV3Format.TerrainBlockKey), "terrain block written");
            T.Eq("{\"preset\":\"SteepMountainSide\",\"seed\":" + hilly.Seed + ",\"ecologyModel\":1}",
                decoded.Envelope.Blocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson, "canonical block");
            T.Eq(hilly.Terrain, decoded.GenesisRecipe!.Recipe.Terrain, "decoded recipe carries the terrain");

            // Hilly and flat saves differ only by the terrain block (same recipe, same stand).
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null, "restored: " + result.RefusalCode);
            var rv = restored.ReadView();
            T.Eq(hilly.Terrain, rv.Terrain!.Choice, "restored terrain choice");
            var original = hillySession.ReadView().Terrain!;
            T.Eq(original.Display.Contours.Count, rv.Terrain.Display.Contours.Count, "same contours after load");
            var (_, resaved) = restored.CaptureSaveBytes(Fence(rv), "hilly", 2);
            T.Eq(decoded.Envelope.Blocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson,
                SaveV3Codec.Decode(resaved).Envelope.Blocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson, "block survives re-save");

            // A flat save restores as flat ground.
            var (flatRestored, _, flatResult) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(flatBytes));
            T.True(flatResult.RefusalCode is null && flatRestored.ReadView().Terrain is null, "flat save → flat ground");
        });

        T.Add("terrain TW-06: Inspect Cell samples the engine grid across racks and clipped edges, even after save and load", () =>
        {
            var recipe = Hilly(Demo1RectangularWoodland.CreateRecipe(61, 81, 3, 10, 10, false, 20261), TerrainPreset.RollingHills);
            var (_, session) = ForestMakerGenerator.CreateSession(recipe);
            CheckCells(session);
            session.Advance(Fence(session.ReadView()), consentToCancelWork: true);
            var (_, bytes) = session.CaptureSaveBytes(Fence(session.ReadView()), "hills", 1);
            var (restored, _, _) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes));
            CheckCells(restored);

            static void CheckCells(MultiAreaContinuation woodland)
            {
                var snap = woodland.ReadCompositeUiSnapshot();
                bool clipped = false;
                foreach (var rack in snap.Readout.Areas)
                {
                    var cells = rack.Ground;
                    foreach (var cell in new[] { cells[0], cells[cells.Count / 2], cells[^1], cells.MinBy(c => c.ClippedAreaM2)! })
                    {
                        clipped |= cell.ClippedAreaM2 < 6.24;
                        var detail = woodland.ReadCellDetail(Fence(snap.View), rack.AreaId, cell.Column, cell.Row).Cell!;
                        double expected = snap.View.Terrain!.Grid.GetElevationM(cell.CentreXM, cell.CentreZM);
                        T.Eq(Math.Round(expected, 3, MidpointRounding.AwayFromZero), detail.ElevationM, "height at engine cell centre");
                    }
                }
                T.True(clipped, "checked a partial cell");
            }
        });

        T.Add("terrain TW-07: only the cell detail gains elevation on the hillside, flat JSON stays unchanged", () =>
        {
            string folder = Directory.GetCurrentDirectory();
            Directory.SetCurrentDirectory(Fx.FindP1Root());
            try { CheckCellRoute().GetAwaiter().GetResult(); }
            finally { Directory.SetCurrentDirectory(folder); }
        });
    }

    private static async Task CheckCellRoute()
    {
        using var page = new Harness();
        var view = (await page.Call("multi/view"))["view"]!;
        object CurrentFence() => new { sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"] };
        await Check(null);
        await page.Call("multi/woodland/new", new { fence = CurrentFence(), choice = "scenario-2",
            presetId = WorkingMixedForestHillsidePreset.PresetId, economyEnabled = false, confirmDiscardUnsaved = true });
        await Check(WorkingMixedForestHillsidePreset.CreateSession().Session.ReadView().Terrain!.Grid);

        async Task Check(TerrainElevationGrid? grid)
        {
            var before = await page.Call("multi/view");
            view = before["view"]!;
            foreach (var rack in before["stage4"]!["areas"]!.AsArray())
            {
                var cells = rack!["ground"]!.AsArray();
                var cell = cells[cells.Count / 2]!;
                T.True(!cell.AsObject().ContainsKey("elevationM"), "bulk ground still uses the shared grid");
                var reply = await page.Call("multi/cell", new { fence = CurrentFence(), areaId = rack["areaId"],
                    column = cell["column"], row = cell["row"] });
                var detail = reply["cell"]!;
                if (grid is null) T.True(!detail.AsObject().ContainsKey("elevationM"), "flat height omitted");
                else
                {
                    double expected = grid.GetElevationM((double)cell["centreXM"]!, (double)cell["centreZM"]!);
                    T.Eq(Math.Round(expected, 3, MidpointRounding.AwayFromZero), (double)detail["elevationM"]!, "served hillside height");
                }
            }
            T.True(JsonNode.DeepEquals(before, await page.Call("multi/view")), "inspection leaves the view unchanged");
        }
    }
}
