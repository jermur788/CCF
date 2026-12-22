using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

/// <summary>Golden values pinned on .NET 8 x64. A change here means terrain content changed and needs review.</summary>
internal static class Golden
{
    public const int Seed = 20261222;
    public const double WidthM = 120.0;
    public const double LengthM = 80.0;

    public const string SmallPlaneHash = "c02cc97651879b63598b04a5e90c09e6008d701f4321e92c689f11d73dcf3bf7";

    public static readonly Dictionary<TerrainPreset, string> PresetHashes = new()
    {
        [TerrainPreset.Flat] = "c0920335c242c0374e8e531d9d76a6145a36f6babfa7018dd061fbb9545ed644",
        [TerrainPreset.GentleSlope] = "a2874d80f51181cd4d93501a45fefd33720904418ab2a83fe934319327b7e989",
        [TerrainPreset.RollingHills] = "94908f74eda8b88852334c61c1edbddbecb5d875c97aad1d8be8e5308dcd4d84",
        [TerrainPreset.ValleyAndRidge] = "27b7e195bc49c588a14cf50d9712622aa1683dca7f13d3abe73a5fe73701ff73",
        [TerrainPreset.SteepMountainSide] = "ba04530967a4cbdfb9005416bcb02300b85ece4fad5a79368c7b2a4440e0c1c3",
    };
}

internal static class GeneratorTests
{
    private const string Suite = "generator";

    // Requested slope/aspect are met by the least-squares plane to within this many degrees; relief to within 1e-9 m.
    private const double PlaneTolDeg = 1e-6;
    private const double ReliefTolM = 1e-9;

    internal static void Register()
    {
        Add(Suite, "D-01 all five presets are bit-identical on repeat and seed-sensitive (except Flat)", () =>
        {
            foreach (var preset in Enum.GetValues<TerrainPreset>())
            {
                var a = TerrainGenerator.Generate(preset, Golden.WidthM, Golden.LengthM, Golden.Seed);
                var b = TerrainGenerator.Generate(preset, Golden.WidthM, Golden.LengthM, Golden.Seed);
                Eq(a.ComputeDeterministicHash(), b.ComputeDeterministicHash(), preset + " hash on repeat");
                double[] va = a.CopyElevations(), vb = b.CopyElevations();
                Eq(va.Length, vb.Length, preset + " sample count");
                for (int i = 0; i < va.Length; i++) BitEq(va[i], vb[i], preset + " sample " + i);

                var other = TerrainGenerator.Generate(preset, Golden.WidthM, Golden.LengthM, Golden.Seed + 1);
                if (preset == TerrainPreset.Flat)
                    Eq(a.ComputeDeterministicHash(), other.ComputeDeterministicHash(), "Flat ignores the seed");
                else
                    True(a.ComputeDeterministicHash() != other.ComputeDeterministicHash(), preset + " differs for a different seed");
                BitEq(0.0, a.ElevationsM.Min(), preset + " lowest node is exactly 0 m");
            }
        });

        Add(Suite, "D-02 golden hashes pinned for every preset (120 x 80 m, 2.5 m cells, seed 20261222)", () =>
        {
            var actual = Enum.GetValues<TerrainPreset>()
                .Select(p => $"{p}={TerrainGenerator.Generate(p, Golden.WidthM, Golden.LengthM, Golden.Seed).ComputeDeterministicHash()}")
                .ToArray();
            foreach (var preset in Enum.GetValues<TerrainPreset>())
            {
                string h = TerrainGenerator.Generate(preset, Golden.WidthM, Golden.LengthM, Golden.Seed).ComputeDeterministicHash();
                Eq(Golden.PresetHashes[preset], h, preset + " golden hash; all actual: " + string.Join(" ", actual));
            }
        });

        Add(Suite, "D-03 GentleSlope: a perfect plane has the requested slope and aspect at every point; micro-undulation keeps the best-fit plane exact", () =>
        {
            foreach (double aspect in new[] { 0.0, 90.0, 135.0, 180.0, 270.0, 333.3 })
            {
                var plane = TerrainGenerator.GentleSlope(100.0, 60.0, 8.0, aspect);
                foreach (var (x, z) in GridTests.SamplePoints(plane))
                {
                    ApproxEq(8.0, plane.GetSlopeDegrees(x, z), 1e-9, $"slope at ({x},{z}) aspect {aspect}");
                    ApproxEq(0.0, GridTests.AngleDiff(aspect, plane.GetAspectDegrees(x, z)!.Value), 1e-9, $"aspect at ({x},{z}) aspect {aspect}");
                }
                var bumpy = TerrainGenerator.GentleSlope(100.0, 60.0, 8.0, aspect, microReliefM: 0.8, seed: 7);
                var fit = bumpy.FitPlane();
                ApproxEq(8.0, fit.SlopeDegrees, PlaneTolDeg, "fitted slope with bumps, aspect " + aspect);
                ApproxEq(0.0, GridTests.AngleDiff(aspect, fit.AspectDegrees!.Value), PlaneTolDeg, "fitted aspect with bumps, aspect " + aspect);
                True(bumpy.Summarize().MaxSlopeDegrees > 8.5, "bumps actually change local slope");
            }
            var level = TerrainGenerator.GentleSlope(50.0, 50.0, 0.0, 45.0);
            True(level.IsFlat, "0 degrees with no bumps is exactly flat");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.GentleSlope(50, 50, 15.01, 0), "gentle slope over 15");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.GentleSlope(50, 50, -1, 0), "negative slope");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.GentleSlope(50, 50, 5, 360.0), "aspect 360");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.GentleSlope(50, 50, 5, double.NaN), "NaN aspect");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.GentleSlope(50, 50, 5, 0, microReliefM: 2.5), "micro relief over 2 m");
        });

        Add(Suite, "D-04 SteepMountainSide: best-fit plane matches 18-35 degrees and aspect; gullies make it uneven", () =>
        {
            foreach (var (slope, aspect) in new[] { (18.0, 0.0), (26.0, 220.0), (35.0, 90.0) })
            {
                var g = TerrainGenerator.SteepMountainSide(150.0, 100.0, seed: 11, slopeDegrees: slope, aspectDegrees: aspect, gullyDepthM: 2.5);
                var fit = g.FitPlane();
                ApproxEq(slope, fit.SlopeDegrees, PlaneTolDeg, "fitted slope " + slope);
                ApproxEq(0.0, GridTests.AngleDiff(aspect, fit.AspectDegrees!.Value), PlaneTolDeg, "fitted aspect " + aspect);
                var s = g.Summarize();
                True(s.MaxSlopeDegrees > slope + 2.0, "gullies and spurs steepen some cells");
                True(s.MeanSlopeDegrees > slope - 3.0 && s.MeanSlopeDegrees < slope + 6.0, $"mean slope {s.MeanSlopeDegrees} stays near {slope}");
            }
            var smooth = TerrainGenerator.SteepMountainSide(60.0, 40.0, seed: 1, slopeDegrees: 30.0, aspectDegrees: 180.0, gullyDepthM: 0.0);
            ApproxEq(30.0, smooth.Summarize().MaxSlopeDegrees, 1e-9, "no gullies: a plane");
            BitEq(1.0, smooth.Summarize().SteepAreaFraction, "every cell steep at 30 degrees");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.SteepMountainSide(50, 50, 1, slopeDegrees: 17.9), "under 18");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.SteepMountainSide(50, 50, 1, slopeDegrees: 35.1), "over 35");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.SteepMountainSide(50, 50, 1, gullyDepthM: 7), "gullies over 6 m");
        });

        Add(Suite, "D-05 RollingHills and ValleyAndRidge measure exactly the requested relief; the valley is low in the middle and its floor falls south overall", () =>
        {
            foreach (double relief in new[] { 0.5, 12.0, 80.0 })
            {
                var hills = TerrainGenerator.RollingHills(200.0, 140.0, seed: 3, reliefM: relief);
                var hs = hills.Summarize();
                ApproxEq(relief, hs.ReliefM, ReliefTolM, "hills relief " + relief);
                BitEq(0.0, hs.MinElevationM, "hills minimum");
                True(!hills.IsFlat, "hills are not flat");

                var valley = TerrainGenerator.ValleyAndRidge(150.0, 200.0, seed: 3, reliefM: relief);
                ApproxEq(relief, valley.Summarize().ReliefM, ReliefTolM, "valley relief " + relief);
            }
            var v = TerrainGenerator.ValleyAndRidge(150.0, 200.0, seed: 9, reliefM: 30.0);
            double midZ = v.LengthM / 2.0;
            double centre = v.GetElevationM(v.WidthM / 2.0, midZ);
            double quarter = v.GetElevationM(v.WidthM / 4.0, midZ);
            double edgeW = v.GetElevationM(0.0, midZ), edgeE = v.GetElevationM(v.WidthM, midZ);
            True(centre < quarter && quarter < edgeW, $"cross-section rises from the valley line ({centre}) to the west ridge ({edgeW})");
            True(centre < edgeE, "and to the east ridge");
            True(v.GetElevationM(v.WidthM / 2.0, 0.0) < v.GetElevationM(v.WidthM / 2.0, v.LengthM), "valley floor is lower at the south end");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.RollingHills(50, 50, 1, reliefM: 0.4), "relief under 0.5 m");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.ValleyAndRidge(50, 50, 1, reliefM: 301), "relief over 300 m");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.RollingHills(50, 50, 1, wavelengthM: 5), "wavelength under 10 m");
        });

        Add(Suite, "D-06 presets cover odd stand sizes and other cell sizes", () =>
        {
            foreach (var preset in Enum.GetValues<TerrainPreset>())
            {
                var g = TerrainGenerator.Generate(preset, 33.3, 17.1, seed: 5, cellSizeM: 1.5);
                True(g.MaxX >= 33.3 && g.MaxZ >= 17.1, preset + " covers the stand");
                True(g.MaxX - 33.3 < 1.5 && g.MaxZ - 17.1 < 1.5, preset + " overhangs by less than a cell");
                Eq(1.5, g.CellSizeM, preset + " cell size");
            }
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.Generate((TerrainPreset)99, 10, 10, 1), "unknown preset");
        });

        Add(Suite, "D-07 resolution refusals: the advised cell size works, a slightly larger one does not, and 'no cell size' is true", () =>
        {
            var advice = new System.Text.RegularExpressions.Regex("at most ([0-9.Ee+-]+) m");
            double[] widths = { 1.0, 1.9, 2.0, 3.3, 7.5, 9.99, 10.0, 33.3, 120.0 };
            double[] cells = { 0.5, 0.75, 1.5, 2.5, 3.75, 4.0, 5.5, 6.0, 11.0, 20.0, 25.0 };
            int refused = 0;
            foreach (var preset in Enum.GetValues<TerrainPreset>())
            {
                foreach (double w in widths)
                {
                    foreach (double cell in cells)
                    {
                        Exception? error = null;
                        try { TerrainGenerator.Generate(preset, w, 60.0, 3, cell); }
                        catch (Exception e) { error = e; }
                        if (error is null) continue;
                        var e2 = error as ArgumentOutOfRangeException;
                        True(e2 is not null && e2.ParamName == "cellSizeM", $"{preset} {w} m at {cell} m: refusal names cellSizeM ({error.Message})");
                        refused++;
                        var m = advice.Match(e2!.Message);
                        if (m.Success)
                        {
                            double best = double.Parse(m.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture);
                            True(best < cell, $"{preset} {w} m: advised {best} m is smaller than the refused {cell} m");
                            TerrainGenerator.Generate(preset, w, 60.0, 3, best);
                            double above = best * 1.001;
                            if (above <= TerrainElevationGrid.MaxCellSizeM)
                                Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.Generate(preset, w, 60.0, 3, above), $"{preset} {w} m: just above the advised size is refused");
                        }
                        else
                        {
                            True(e2.Message.Contains("no cell size", StringComparison.Ordinal), $"{preset} {w} m: either advice or 'no cell size': {e2.Message}");
                            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.Generate(preset, w, 60.0, 3, TerrainElevationGrid.MinCellSizeM), $"{preset} {w} m: even the finest cell size fails");
                        }
                    }
                }
            }
            True(refused > 0, "some combinations were refused");
        });

        Add(Suite, "D-08 the 20 km height limit: a long steep stand is refused with a message saying how high it would rise; GentleSlope always fits", () =>
        {
            Exception? error = null;
            try { TerrainGenerator.SteepMountainSide(50, 45001, 123, 26, 180, 0, 25); }
            catch (Exception e) { error = e; }
            True(error is ArgumentOutOfRangeException, "refused with ArgumentOutOfRangeException, got " + (error?.GetType().Name ?? "nothing"));
            True(error!.Message.Contains("height limit", StringComparison.Ordinal) && error.Message.Contains("would rise", StringComparison.Ordinal), "message explains: " + error.Message);
            // The steepest gentle slope, facing diagonally, on the largest grid the engine allows.
            double side = (TerrainElevationGrid.MaxNodesPerAxis - 1) * TerrainElevationGrid.MaxCellSizeM;
            var gentle = TerrainGenerator.GentleSlope(side, side, TerrainGenerator.MaxGentleSlopeDegrees, 45.0, 0.0, 0, TerrainElevationGrid.MaxCellSizeM);
            True(gentle.ElevationsM.Max() < TerrainElevationGrid.MaxAbsElevationM, "15 degrees across the largest grid stays under 20 km");
        });

        Add(Suite, "D-09 ValleyAndRidge keeps its shape at the sampled sizes (seven widths from 2 to 151 m, three lengths, three seeds): the middle is low on every row and the floor falls south overall", () =>
        {
            foreach (double w in new[] { 2.0, 2.7, 5.0, 10.0, 13.3, 50.0, 151.0 })
            {
                foreach (double l in new[] { 0.6, 3.0, 50.0 })
                {
                    double cell = Math.Max(TerrainElevationGrid.MinCellSizeM, Math.Min(2.5, w / 4.0));
                    foreach (int seed in new[] { 1, -991, 20261222 })
                    {
                        var v = TerrainGenerator.ValleyAndRidge(w, l, seed, cellSizeM: cell);
                        for (int r = 0; r < v.Rows; r++)
                        {
                            double z = v.NodeZ(r), middle = v.GetElevationM(v.MaxX / 2.0, z);
                            True(middle < v.GetElevationM(0, z) && middle < v.GetElevationM(v.MaxX, z), $"{w} x {l} m seed {seed}: low middle at z = {z}");
                        }
                        True(v.GetElevationM(v.MaxX / 2.0, 0) < v.GetElevationM(v.MaxX / 2.0, v.MaxZ), $"{w} x {l} m seed {seed}: the floor is lower at the south end (local dips on the way are allowed)");
                        // The grid may overhang the stand by under a cell, but the stand itself still shows the valley.
                        double standMiddle = v.GetElevationM(w / 2.0, l / 2.0);
                        True(standMiddle < v.GetElevationM(0, l / 2.0) && standMiddle < v.GetElevationM(w, l / 2.0), $"{w} x {l} m seed {seed}: the stand's middle is lower than its own edges");
                    }
                }
            }
        });
    }
}
