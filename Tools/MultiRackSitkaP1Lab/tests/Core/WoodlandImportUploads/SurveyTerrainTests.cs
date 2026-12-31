using System.Globalization;
using System.Text.Json;
using SitkaP1.Core.Terrain;
using static SitkaP1.Core.WoodlandImport.Uploads.Tests.TestRunner;
using static SitkaP1.Core.WoodlandImport.Uploads.Tests.UploadFixtures;

namespace SitkaP1.Core.WoodlandImport.Uploads.Tests;

internal static class SurveyTerrainTests
{
    private const string Suite = "survey-terrain";
    private const string Header = "tree_id,x_m,z_m,elevation_m\n";
    private const string Partial = Header + "a,0,0,100\nb,10,0,101\nc,0,10,102\nd,10,10,\n";

    private static WoodlandImportResult Read(string csv, WoodlandBoundary? boundary = null) =>
        new GenericTreeListCsvReader().Read(Request(csv, boundary));

    private static WoodlandImportResult Upload(string text, string name = "survey.csv") =>
        new LocalWoodlandUploadService().Upload(new MemoryStream(Utf8(text)), name).ImportResult;

    private static TerrainElevationGrid Grid(WoodlandImportResult result) =>
        result.SurveyTerrain?.Grid ?? throw new InvalidOperationException(
            result.SurveyTerrain?.Issues.FirstOrDefault()?.Message ?? "No terrain. Inventory issues " + Codes(result));

    private static void Declined(WoodlandImportResult result, string reason)
    {
        True(result.Stand is not null, "inventory retained");
        True(result.SurveyTerrain is { Grid: null, FilledNoDataCount: 0 }, "terrain alone declined");
        True(result.SurveyTerrain!.Issues.Single().Message.Contains(reason, StringComparison.Ordinal), reason);
    }

    private static void CheckSurface(TerrainElevationGrid grid, Func<double, double, double> ground,
        double heightLimit, double stepLimit)
    {
        double Error(int col, int row) =>
            grid.GetNodeElevationM(col, row) - ground(grid.NodeX(col), grid.NodeZ(row));

        // The difference between neighbouring height errors is the error in the signed step.
        double worstHeight = 0, worstStep = 0;
        for (int row = 0; row < grid.Rows; row++)
        for (int col = 0; col < grid.Cols; col++)
        {
            double error = Error(col, row);
            worstHeight = Math.Max(worstHeight, Math.Abs(error));
            if (col > 0) worstStep = Math.Max(worstStep, Math.Abs(error - Error(col - 1, row)));
            if (row > 0) worstStep = Math.Max(worstStep, Math.Abs(error - Error(col, row - 1)));
        }
        True(worstHeight <= heightLimit && worstStep <= stepLimit,
            $"worst height error {worstHeight:F3} m, worst step error {worstStep:F3} m");
    }

    public static void Register()
    {
        Add(Suite, "scattered field readings recover a plane without moving or reordering trees", () =>
        {
            const string rows = "d,500006,700004,1720.05\nc,500000,700007.5,1718.75\na,500000,700000,1720.25\nb,500010.5,700000,1721.30\n";
            var result = Upload(Header + rows);
            var baseline = Upload("tree_id,x_m,z_m\nd,500006,700004\nc,500000,700007.5\na,500000,700000\nb,500010.5,700000\n");
            var grid = Grid(result);
            Eq(500000d, result.SurveyTerrain!.OriginalOriginX, "source east");
            Eq(700000d, result.SurveyTerrain.OriginalOriginY, "source north");
            Eq(6, grid.Cols, "east overhang");
            Eq(4, grid.Rows, "north");
            Eq(baseline.Readiness, result.Readiness, "admission unchanged");
            True(baseline.Stand!.Trees.Select(t => (t.SourceTreeId, t.PositionLocalM))
                .SequenceEqual(result.Stand!.Trees.Select(t => (t.SourceTreeId, t.PositionLocalM))), "same ordered positions");
            Eq(new LocalPoint2D(6, 4), Tree(result, "d").PositionLocalM.Value, "z_m is horizontal");
            for (double z = 0; z <= grid.MaxZ; z += 1.25)
            for (double x = 0; x <= grid.MaxX; x += 1.25)
                ApproxEq(1720.25 + 0.1 * x - 0.2 * z, grid.GetElevationM(x, z), 1e-8, "plane");
        });

        Add(Suite, "uneven ground retains a mound and interpolates its flanks below datum", () =>
        {
            // h = -5 - ((x-5)^2 + (z-5)^2)/25. Only nine of the 25 nodes were measured.
            var result = Read(Header + "a,0,0,-7\nb,5,0,-6\nc,10,0,-7\nd,0,5,-6\ne,5,5,-5\nf,10,5,-6\ng,0,10,-7\nh,5,10,-6\ni,10,10,-7\n");
            var grid = Grid(result);
            foreach (var t in result.Stand!.Trees)
            {
                var p = t.PositionLocalM.Value;
                ApproxEq(-5 - (Math.Pow(p.XM - 5, 2) + Math.Pow(p.YM - 5, 2)) / 25,
                    grid.GetElevationM(p.XM, p.YM), 0, "surveyed node");
            }
            for (double z = 0; z <= 10; z += 1.25)
            for (double x = 0; x <= 10; x += 1.25)
                ApproxEq(-5 - (Math.Pow(x - 5, 2) + Math.Pow(z - 5, 2)) / 25, grid.GetElevationM(x, z), 0.65, "mound");
        });

        Add(Suite, "BASE canonical bytes stay pinned for absent, blank and partial columns", () =>
        {
            var absent = Read("tree_id,x_m,z_m\na,0,0\nb,10,0\nc,0,10\nd,10,10\n");
            var blank = Read(Header + "a,0,0,\nb,10,0,\nc,0,10,\nd,10,10,\n");
            var partial = Read(Partial);
            Eq("e4ad374c5c40f22c9698ab02fc9092bf8bfe96c55414f14cd11e7ebe24febf93", ResultHash(absent), "no column");
            Eq("85e4be6e8f99b64e158662603a0126eda2854c4a3fd9164a082b16f7838f686b", ResultHash(blank), "all blank");
            Eq("f27651b0c7094b1621306b94413f7e9fe67b1b47cc9014a1e1627cb4077b888f", ResultHash(partial), "partly blank");
            True(absent.SurveyTerrain is null, "absent");
            Declined(blank, "three distinct");
            ApproxEq(103, Grid(partial).GetElevationM(10, 10), 1e-8, "blank is not zero");
            True(!JsonSerializer.Serialize(absent).Contains("SurveyTerrain", StringComparison.Ordinal), "optional property omitted");
        });

        Add(Suite, "an uneven row cannot supply the cross-slope to unmeasured trees", () =>
        {
            const string corners = "w1,0,0,\nw2,0,28,\ne1,30,0,\ne2,30,28,\n";
            const string row = "r1,15,0,100\nr2,15.1,4,100.1\nr3,15,8,100\nr4,15.1,12,100.1\n" +
                "r5,14.9,16,100\nr6,15.1,20,100.1\nr7,15,24,100\nr8,15,28,100.1\n";
            Declined(Read(Header + corners + row), "two directions");
        });

        Add(Suite, "fully measured shelterbelt inside a wider surveyed boundary lacks support", () =>
        {
            const string belt = "a,10,1,100\nb,10.1,4,100.05\nc,9.9,8,99.95\nd,10,12,100\ne,10.1,16,100.05\nf,10,19,100\n";
            Declined(Read(Header + belt, Square(20)), "two directions");
        });

        Add(Suite, "two close parallel rows cannot define a whole plot", () =>
        {
            const string rows = "a,9,1,100\nb,9,10,100\nc,9,19,100\nd,10,1,100.2\ne,10,10,100.2\nf,10,19,100.2\n";
            Declined(Read(Header + rows, Square(20)), "two directions");
        });

        Add(Suite, "a small clump cannot carry a slope to distant corners", () =>
        {
            const string clump = "a,9,9,100\nb,9,11,100.2\nc,11,9,100.1\nd,11,11,100.3\n";
            Declined(Read(Header + clump, Square(20)), "two directions");
        });

        Add(Suite, "well-spread noisy readings retain the slope and survive shuffled IDs", () =>
        {
            string[] samples = [
                "1,1,0.12", "5.2,0.8,0.59", "9,1,0.45",
                "0.9,5,-1.03", "5.1,5.3,-0.36", "9.2,4.9,-0.18",
                "1,9,-1.55", "4.9,9.3,-1.47", "9,9,-0.79"];
            var original = Grid(Read(Header + string.Join("\n", samples.Select((s, i) => $"t{i},{s}")), Square(10)));
            var shuffled = Grid(Read(Header + string.Join("\n", samples.Reverse().Select((s, i) => $"t{i},{s}")), Square(10)));
            Eq(original.ComputeDeterministicHash(), shuffled.ComputeDeterministicHash(), "independent of ID order");
            for (double z = 0; z <= 10; z += 2.5)
            for (double x = 0; x <= 10; x += 2.5)
                ApproxEq(0.1 * x - 0.2 * z, original.GetElevationM(x, z), 0.5, "noisy plane");
        });

        Add(Suite, "a close pair that dominates the fit declines terrain", () =>
        {
            const string rows = "a,0,0,100\nb,0,10,100\nc,10,0,100\nd,10,10,100\ne,5.2,5.2,100.1\nf,5.22,5.22,99.9\n";
            Declined(Read(Header + rows), "amplifying survey error");
        });

        Add(Suite, "a hill beside flat ground cannot create a pit at an unsupported edge", () =>
        {
            // The reported survey, then the same positions sampled exactly on a known 20 degree hill.
            const string corners = "c1,0,0,\nc2,40,0,\nc3,0,40,\nc4,40,40,\n";
            const string rows = "a,1.4,17.3,100\nb,2.9,5.9,100\nc,11.1,27.7,100\nd,14.4,7.1,101.1\n" +
                "e,27,8.9,104.4\nf,27.8,0.2,106.4\ng,31.2,35.9,100\n";
            static double Hill(double x, double z) =>
                100 + Math.Tan(Math.PI / 9) * Math.Max(0, 0.8 * x - 0.6 * z - 4.5);

            var samples = new List<string>();
            void Sample(double x, double z) =>
                samples.Add(FormattableString.Invariant($"t{samples.Count},{x:R},{z:R},{Hill(x, z):R}"));
            var reported = Read(Header + corners + rows);
            foreach (var tree in reported.Stand!.Trees)
            {
                if (!tree.ExtraAttributes.ContainsKey("upload:elevation_m")) continue;
                var p = tree.PositionLocalM.Value;
                Sample(p.XM, p.YM);
            }
            var exact = Read(Header + corners + string.Join("\n", samples));
            if (exact.SurveyTerrain?.Grid is { } grid) CheckSurface(grid, Hill, 2, 1);
            Declined(exact, "(0, 37.5)");
            Declined(reported, "(0, 37.5)");

            samples.Clear();
            for (int x = 2; x < 40; x += 4)
            for (int z = 2; z < 40; z += 4) Sample(x, z);
            CheckSurface(Grid(Read(Header + string.Join("\n", samples), Square(40))), Hill, 0.6, 0.6);
        });

        Add(Suite, "clumped readings on rolling ground cannot create a false step", () =>
        {
            static double Rolling(double x, double z) =>
                100 + 3 * Math.Sin(2 * Math.PI * x / 50) * Math.Cos(2 * Math.PI * z / 50);

            foreach (int seed in new[] { 30003, 30010 })
            {
                var random = new Random(seed);
                var rows = new List<string>();
                for (int group = 0; group < 25; group++)
                {
                    double cx = 1.5 + 37 * random.NextDouble(), cz = 1.5 + 37 * random.NextDouble();
                    for (int i = 0; i < 5; i++)
                    {
                        double x = cx + 3 * random.NextDouble() - 1.5;
                        double z = cz + 3 * random.NextDouble() - 1.5;
                        rows.Add(FormattableString.Invariant($"t{rows.Count},{x:R},{z:R},{Rolling(x, z):R}"));
                    }
                }
                var result = Read(Header + string.Join("\n", rows), Square(40));
                if (result.SurveyTerrain?.Grid is { } grid) CheckSurface(grid, Rolling, 2, 1);
                if (seed == 30003) Declined(result, "amplifying survey error");
                else True(result.SurveyTerrain?.Grid is not null, "supported clumps accepted");
            }
        });

        Add(Suite, "the default terrain gap code is missing, other negative heights remain valid", () =>
        {
            const string gaps = "a,0,0,-9999\nb,10,0,-9999\nc,0,10,-9999\n";
            Declined(Read(Header + gaps), "three distinct");
            Eq(Grid(Read(Partial)).ComputeDeterministicHash(),
                Grid(Read(Partial.Replace("10,10,", "10,10,-9999.0", StringComparison.Ordinal))).ComputeDeterministicHash(), "same as blank");
            Eq(-9999.1, Grid(Read(Header + gaps.Replace("-9999", "-9999.1", StringComparison.Ordinal))).GetElevationM(0, 0), "exact code only");
        });

        Add(Suite, "row order, decimal culture, aliases, NA and TSV give the same grid hash", () =>
        {
            var expected = Grid(Read(Partial)).ComputeDeterministicHash();
            var previous = CultureInfo.CurrentCulture;
            try
            {
                var culture = (CultureInfo)CultureInfo.InvariantCulture.Clone();
                culture.NumberFormat.NumberDecimalSeparator = ",";
                CultureInfo.CurrentCulture = culture;
                var tsv = "tree_id\tx_m\ty_m\t ELEV_M \nd\t10\t10\tNA\nc\t0\t10\t102.0\nb\t10\t0\t1.01e2\na\t0\t0\t100\n";
                Eq(expected, Grid(Upload(tsv, "survey.tsv")).ComputeDeterministicHash(), "identical terrain");
            }
            finally { CultureInfo.CurrentCulture = previous; }
        });

        Add(Suite, "drone CSV and GeoJSON require explicit ground even with numeric treetop Z", () =>
        {
            const string drone = "tree_id,x_m,z_m,Z,height_m,detection_source,elevation_m\na,0,0,155,20,itd,100\nb,10,0,156,20,itd,101\nc,0,10,157,20,itd,102\n";
            Declined(Upload(drone), "canopy");
            var fromCsv = Upload(drone.Replace("elevation_m", "ground_elevation_m", StringComparison.Ordinal));
            ApproxEq(101.5, Grid(fromCsv).GetElevationM(5, 5), 1e-8, "drone ground");
            Eq(20d, Tree(fromCsv, "a").HeightM.Value, "height unchanged");
            const string geo = """
                {"type":"FeatureCollection","coordinate_units":"metres","features":[
                {"type":"Feature","id":"a","geometry":{"type":"Point","coordinates":[0,0,155]},"properties":{"elev_m":100}},
                {"type":"Feature","id":"b","geometry":{"type":"Point","coordinates":[10,0,156]},"properties":{"elev_m":101}},
                {"type":"Feature","id":"c","geometry":{"type":"Point","coordinates":[0,10,157]},"properties":{"elev_m":102}}]}
                """;
            Declined(Upload(geo, "survey.geojson"), "canopy");
            var fromGeo = Upload(geo.Replace("elev_m", "ground_elevation_m", StringComparison.Ordinal), "survey.geojson");
            Eq(Grid(fromCsv).ComputeDeterministicHash(), Grid(fromGeo).ComputeDeterministicHash(), "same elevations");
            Eq("155", Tree(fromGeo, "a").ExtraAttributes["pointThirdOrdinate"], "retained Z");
        });

        Add(Suite, "unsupported units, conflicting headers and invalid numbers cannot create terrain", () =>
        {
            foreach (string value in new[] { "NaN", "Infinity", "1e400", "\"100,5\"", "100 ft" })
                Declined(Read(Partial.Replace("100", value, StringComparison.Ordinal)), "finite");
            foreach (string value in new[] { "-20001", "20001" })
                Declined(Read(Partial.Replace("100", value, StringComparison.Ordinal)), "20000");
            foreach (string name in new[] { "Z", "elevation_ft", "elev", "ground_elevation_cm" })
                Declined(Read(Partial.Replace("elevation_m", name, StringComparison.Ordinal)), "ground_elevation_m");
            Declined(Read(Header.TrimEnd() + ",elev_m\na,0,0,1,2\n"), "one ground");
            True(Read("tree_id,x_m,elevation_m\na,0,100\n").Stand is null, "elevation cannot replace z_m");
        });

        Add(Suite, "insufficient, conflicting or implausible readings decline the grid only", () =>
        {
            Declined(Read(Header + "a,0,0,1\nb,1,0,2\nc,0,1,N/A\nd,,,3\n"), "three distinct");
            Declined(Read(Header + "a,0,0,1\nb,1,1,2\nc,2,2,3\n"), "two directions");
            Declined(Read(Partial + "e,0,0,110\n"), "same horizontal");
            Declined(Read(Partial.Replace("100", "500", StringComparison.Ordinal)), "rise");
            Declined(Read(Partial + "e,6000,0,\n"), "2048");
            var duplicate = Read(Partial + "e,0,0,100\n");
            Eq(5, duplicate.Stand!.Trees.Count, "keep duplicate-position trees");
            Eq(Grid(Read(Partial)).ComputeDeterministicHash(), Grid(duplicate).ComputeDeterministicHash(), "one vote");
        });

        Add(Suite, "a level survey at the engine limit stays exact across search buckets", () =>
        {
            var rows = new List<string>();
            for (int x = 0; x <= 100; x += 10)
            for (int z = 0; z <= 20; z += 10)
                rows.Add(FormattableString.Invariant($"p{x}-{z},{x},{z},20000"));
            var grid = Grid(Read(Header + string.Join("\n", rows)));
            Eq(100d, grid.MaxX, "full width");
            True(grid.ElevationsM.All(h => h == 20000), "preserve absolute datum");
        });

        Add(Suite, "surveyed boundary controls coverage and the 20 m limit is inclusive", () =>
        {
            // Both sides support the slope. The middle nodes are exactly 20 m from the nearest columns.
            var rows = new List<string>();
            foreach (int x in new[] { 0, 10, 50, 60 })
            foreach (double z in new[] { 0, 2.5, 5 })
                rows.Add(FormattableString.Invariant($"p{x}-{z},{x},{z},12"));
            string atLimit = Header + string.Join("\n", rows);
            Eq(12d, Grid(Read(atLimit)).GetElevationM(30, 2.5), "20 m allowed");
            var gap = Read(atLimit.Replace(",50,", ",50.1,", StringComparison.Ordinal)
                                  .Replace(",10,", ",9.9,", StringComparison.Ordinal));
            Declined(gap, "within 20 m");
            Eq(TerrainImportIssueCode.NoDataGapTooLarge, gap.SurveyTerrain!.Issues.Single().Code, "nodata");
            Eq(1, gap.SurveyTerrain.NoDataCellCount, "stop at first gap");
        });
    }
}
