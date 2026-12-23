using System.Collections;
using System.Globalization;
using System.Reflection;
using System.Text;
using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

/// <summary>
/// Regression checks for independent-review findings R1..R7 (first round), R9..R10 (second round), R11 (third round) and
/// R14 (fifth round). Each reproduces the reviewer's exact case and most then widen it to close relatives. This file
/// deliberately uses only API that also existed before the repair (casts go through object, the crossing estimate is
/// reached by reflection), so it compiles against the old module too and can show that every check failed there (R9 and
/// R10 against the module as it was after the first repair, R11 after the second, R14 before its message was corrected;
/// the issue code that R11 added is compared by name for the same reason).
/// </summary>
internal static class RegressionTests
{
    private const string Suite = "regression";

    internal static void Register()
    {
        Add(Suite, "R1 no published collection (grid, JSON DTO, snapshot, contour list, contour line, import issues) can be changed through any cast or SyncRoot", () =>
        {
            var grid = TerrainElevationGrid.Create(0, 0, 1.0, 2, 2, new double[] { 0, 2, 4, 6 });
            var snapshot = TerrainSnapshot.FromGrid(grid, contourIntervalM: 1.0);
            var dto = TerrainGridDto.FromGrid(grid);
            var lines = TerrainContours.ExtractContours(grid, 1.0);
            var refused = TerrainGridDto.ParseJson("{}");
            True(snapshot.Contours!.Count > 0 && lines.Count > 0 && refused.Issues.Count > 0, "fixtures have content");
            int contourCount = snapshot.Contours.Count;
            var firstPoint = snapshot.Contours[0].Points[0];
            var firstIssue = refused.Issues[0];

            // The reviewer's attack first: writing through SyncRoot must not reach the grid.
            AssertCannotWrite<double>(snapshot.ElevationsM, 99.0, "snapshot.ElevationsM");
            AssertCannotWrite<double>(grid.ElevationsM, 99.0, "grid.ElevationsM");
            AssertCannotWrite<double>(dto.ElevationsM, 99.0, "dto.ElevationsM");
            AssertCannotWrite<TerrainContourLine>(snapshot.Contours, lines[0], "snapshot.Contours");
            AssertCannotWrite<TerrainContourLine>(lines, lines[0], "ExtractContours result");
            AssertCannotWrite<TerrainContourPoint>(snapshot.Contours[0].Points, new TerrainContourPoint(99, 99), "contour line Points");
            AssertCannotWrite<TerrainContourPoint>(lines[0].Points, new TerrainContourPoint(99, 99), "extracted line Points");
            AssertCannotWrite<TerrainImportIssue>(refused.Issues, new TerrainImportIssue(TerrainImportIssueCode.ReadFailed, "x"), "import Issues");

            BitEq(0.0, grid.GetElevationM(0, 0), "grid height unchanged");
            BitEq(0.0, grid.GetNodeElevationM(0, 0), "grid node unchanged");
            BitEq(0.0, snapshot.Summary.MinElevationM, "snapshot summary agrees with the grid");
            Eq(contourCount, snapshot.Contours.Count, "contour list unchanged");
            Eq(firstPoint, snapshot.Contours[0].Points[0], "contour point unchanged");
            Eq(firstIssue, refused.Issues[0], "issue unchanged");
        });

        Add(Suite, "R2 targeted malformed JSON (bad UTF-8, lone surrogate escapes) is refused with its cause; random corruption of JSON and .asc never throws and gives either a grid or a refusal with issues", () =>
        {
            // Each refusal must also say why, so both guards (the UTF-8 check and the text-decoding check) are pinned.
            const string badEscape = "not valid text", badBytes = "not valid UTF-8";
            ExpectRefusedJson(Encoding.ASCII.GetBytes("{\"\\uD800\":1}"), "lone high surrogate escape in a member name", badEscape);
            ExpectRefusedJson(Encoding.ASCII.GetBytes("{\"format\":\"\\uDC00\"}"), "lone low surrogate escape in the format value", badEscape);
            ExpectRefusedJson(new byte[] { 0x7B, 0x22, 0xFF, 0x22, 0x3A, 0x31, 0x7D }, "invalid UTF-8 byte in a member name", badBytes);
            ExpectRefusedJson(Encoding.ASCII.GetBytes("{\"format\":\"ccf-terrain-grid-v1\\uD800\\u0041\"}"), "high surrogate followed by a non-surrogate", badEscape);
            ExpectRefusedJson(new byte[] { 0x7B, 0x22, 0xC0, 0x80, 0x22, 0x3A, 0x31, 0x7D }, "overlong UTF-8 encoding", badBytes);
            ExpectRefusedJson(new byte[] { 0x7B, 0x22, 0xED, 0xA0, 0x80, 0x22, 0x3A, 0x31, 0x7D }, "UTF-8-encoded surrogate", badBytes);
            ExpectRefusedJson(Encoding.ASCII.GetBytes("{\"format\":\"ccf-terrain-grid-v1\",\"originX\":0,\"originZ\":0,\"cellSizeM\":2.5,\"cols\":2,\"rows\":2,\"elevationsM\":[0,1,2,3],\"\\uDBFF\":0}"), "bad escape after valid members", badEscape);
            ExpectRefusedJson(new byte[] { 0x7B, 0x22, 0x66, 0x6F, 0x72, 0x6D, 0x61, 0x74, 0x22, 0x3A, 0x22, 0xFE, 0x22, 0x7D }, "invalid UTF-8 byte in the format value", badBytes);

            // Seeded corruption of a valid document and a valid .asc file: thousands of variants, none may throw. A variant
            // that still forms a valid file is accepted; what it was accepted as is not checked against anything here.
            const string json = "{\"format\":\"ccf-terrain-grid-v1\",\"originX\":712345.5,\"originZ\":-0.25,\"cellSizeM\":2.5,\"cols\":3,\"rows\":2,\"elevationsM\":[0,1.5,-2,3e1,4.25,5]}";
            const string asc = "ncols 3\nnrows 2\nxllcorner 100\nyllcorner 200\ncellsize 2.5\nnodata_value -9999\n1 2 -9999\n4.5 5 6e0\n";
            var fill = new TerrainAsciiReadOptions { NoDataFill = TerrainNoDataFill.NearestValid, RecentreToOrigin = true };
            ulong state = 0x243F6A8885A308D3UL;
            int jsonOk = 0, ascOk = 0;
            for (int i = 0; i < 4000; i++)
            {
                byte[] j = Mutate(Encoding.ASCII.GetBytes(json), ref state);
                if (ParseJsonNoThrow(j, "json variant " + i)) jsonOk++;
                byte[] a = Mutate(Encoding.ASCII.GetBytes(asc), ref state);
                if (ReadAscNoThrow(a, null, "asc variant " + i)) ascOk++;
                ReadAscNoThrow(a, fill, "asc variant with fill " + i);
            }
            True(jsonOk > 0 && jsonOk < 4000 && ascOk > 0 && ascOk < 4000, $"the corruption produced both accepted and refused inputs ({jsonOk}, {ascOk})");
        });

        Add(Suite, "R3 an undefined NoDataFill value is refused, never treated as permission to fill; other options and presets are checked too", () =>
        {
            const string text = "NCOLS 2\nNROWS 2\nXLLCORNER -4.5\nYLLCORNER 7\nCELLSIZE 3\n-9999 8\n6 2\n";
            const string complete = "NCOLS 2\nNROWS 2\nXLLCORNER -4.5\nYLLCORNER 7\nCELLSIZE 3\n1 8\n6 2\n";
            foreach (int value in new[] { 42, -1, 2, int.MaxValue, int.MinValue })
            {
                var options = new TerrainAsciiReadOptions { NoDataFill = (TerrainNoDataFill)value };
                Throws<ArgumentOutOfRangeException>(() => TerrainAsciiGridReader.ReadText(text, options), $"NoDataFill {value} with NODATA present");
                Throws<ArgumentOutOfRangeException>(() => TerrainAsciiGridReader.ReadText(complete, options), $"NoDataFill {value} without NODATA");
                Throws<ArgumentOutOfRangeException>(() => TerrainAsciiGridReader.Read(Encoding.ASCII.GetBytes(text), options), $"NoDataFill {value} via bytes");
                using var unreadable = new ThrowingStream();
                Throws<ArgumentOutOfRangeException>(() => TerrainAsciiGridReader.Read(unreadable, options), $"NoDataFill {value} is refused before the stream is read");
            }
            foreach (int distance in new[] { 0, 9, -3 })
            {
                using var unreadable = new ThrowingStream();
                Throws<ArgumentOutOfRangeException>(() => TerrainAsciiGridReader.Read(unreadable, new TerrainAsciiReadOptions { MaxFillDistanceCells = distance }),
                    $"fill distance {distance} is refused before the stream is read");
            }
            // The two defined policies still behave as documented.
            var refusedByDefault = TerrainAsciiGridReader.ReadText(text, new TerrainAsciiReadOptions { NoDataFill = TerrainNoDataFill.Refuse });
            True(!refusedByDefault.IsSuccess && refusedByDefault.Issues.Any(i => i.Code == TerrainImportIssueCode.NoDataRefused), "Refuse refuses");
            var filled = TerrainAsciiGridReader.ReadText(text, new TerrainAsciiReadOptions { NoDataFill = TerrainNoDataFill.NearestValid });
            True(filled.IsSuccess && filled.FilledNoDataCount == 1, "NearestValid fills");
            BitEq(7.0, filled.Grid!.GetNodeElevationM(0, 1), "tied neighbours 8 and 6 are averaged");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.Generate((TerrainPreset)5, 20, 20, 1), "undefined preset");
            Throws<ArgumentOutOfRangeException>(() => TerrainGenerator.Generate((TerrainPreset)(-1), 20, 20, 1), "negative preset");
        });

        Add(Suite, "R4 each contour segment is drawn once, including spans shared by two different lines", () =>
        {
            // The reviewer's grid: the two zero-level lines used to share their last segment (1,1)-(2,1).
            var grid = TerrainElevationGrid.Create(0, 0, 1.0, 3, 3, new double[] { 0, -1, -1, 0, 0, 0, -1, -1, -1 });
            var lines = TerrainContours.ExtractContours(grid, 2.0);
            var segments = SegmentsOf(lines);
            Eq(segments.Count, segments.Distinct().Count(), "no segment repeated: " + string.Join(" ", segments));
            True(segments.Contains(Key(0, 0, 1, 1)) && segments.Contains(Key(1, 1, 2, 1)) && segments.Contains(Key(0, 1, 1, 1)), "all three distinct segments are present");
            Eq(3, segments.Count, "exactly three segments");

            // Close relatives: integer heights on small grids put many nodes exactly on levels, with ridges, plateaus and junctions.
            ulong state = 0x9E3779B97F4A7C15UL;
            for (int trial = 0; trial < 300; trial++)
            {
                int cols = 2 + (int)(Next(ref state) % 7), rows = 2 + (int)(Next(ref state) % 7);
                var values = new double[cols * rows];
                for (int i = 0; i < values.Length; i++) values[i] = (int)(Next(ref state) % 4) - 1;
                var g = TerrainElevationGrid.Create(0, 0, 1.0, cols, rows, values);
                foreach (double interval in new[] { 1.0, 2.0, 0.5 })
                {
                    foreach (var level in TerrainContours.ExtractContours(g, interval).GroupBy(l => l.ElevationM))
                    {
                        var s = SegmentsOf(level);
                        Eq(s.Count, s.Distinct().Count(), $"trial {trial} level {level.Key}: no segment drawn twice");
                    }
                }
            }
        });

        Add(Suite, "R5 the crossing budget uses the same level test as extraction, so decimal levels cannot slip past the cap", () =>
        {
            var estimate = typeof(TerrainContours).GetMethod("EstimateCrossings", BindingFlags.NonPublic | BindingFlags.Static)
                ?? throw new InvalidOperationException("EstimateCrossings not found");
            long Estimate(TerrainElevationGrid g, double interval) => (long)estimate.Invoke(null, new object[] { g, interval })!;

            // 4 x 4 nodes alternating 4.25 / 4.3, interval 0.1: 43 * 0.1 is not above 4.3, so every edge is crossed once.
            var small = Checker(4, 4.25, 4.3);
            Eq(2L * 4 * 3, Estimate(small, 0.1), "estimate on the reviewer's 4 x 4 case");
            Eq(2L * 4 * 3, BruteForceCrossings(small, 0.1), "independent count agrees");
            // Every crossing there lands exactly on a 4.3 node, so the level set is isolated points and no line is drawn.
            Eq(0, TerrainContours.ExtractContours(small, 0.1).Count, "isolated on-level nodes draw nothing");
            // With 4.35 instead the crossings fall inside the edges, and every line is at level 43 * 0.1.
            var shifted = Checker(4, 4.25, 4.35);
            Eq(2L * 4 * 3, Estimate(shifted, 0.1), "estimate on the 4.25 / 4.35 case");
            var shiftedLines = TerrainContours.ExtractContours(shifted, 0.1);
            True(shiftedLines.Count > 0 && shiftedLines.All(l => l.ElevationM == 43 * 0.1), "the lines are at level 43 * 0.1");
            Eq(2 * 4 * 3, shiftedLines.Sum(l => l.Points.Count - (l.IsClosed ? 1 : 0)), "one point per crossing");

            // Close relatives: decimal heights and intervals where division and multiplication can disagree.
            ulong state = 0x0123456789ABCDEFUL;
            double[] intervals = { 0.1, 0.3, 0.7, 0.05, 0.01, 1.1, 2.5 };
            for (int trial = 0; trial < 200; trial++)
            {
                double interval = intervals[trial % intervals.Length];
                int n = 2 + (int)(Next(ref state) % 6);
                var values = new double[n * n];
                for (int i = 0; i < values.Length; i++)
                {
                    long k = (long)(Next(ref state) % 40) - 20;
                    // Mostly exact level products (the risky case), sometimes values a little either side.
                    values[i] = (Next(ref state) % 3) switch { 0 => k * interval, 1 => k * 0.05, _ => k * interval + 1e-12 * ((long)(Next(ref state) % 3) - 1) };
                }
                var g = TerrainElevationGrid.Create(0, 0, 1.0, n, n, values);
                Eq(BruteForceCrossings(g, interval), Estimate(g, interval), $"trial {trial}: estimate equals the independent count (interval {interval})");
            }

            // The reviewer's 1500 x 1500 case is refused, and quickly.
            var big = Checker(1500, 4.25, 4.3);
            Eq(2L * 1500 * 1499, Estimate(big, 0.1), "estimate on 1500 x 1500");
            var started = DateTime.UtcNow;
            Throws<ArgumentOutOfRangeException>(() => TerrainContours.ExtractContours(big, 0.1), "1500 x 1500 decimal checkerboard is over the cap");
            True((DateTime.UtcNow - started).TotalSeconds < 10.0, "refusal is quick");
        });

        Add(Suite, "R6 a query at a node's own coordinates returns that node's exact height, slope and aspect, also at real map origins", () =>
        {
            // The reviewer's grid at x = 1e8.
            var grid = TerrainElevationGrid.Create(100000000, 0, 0.6, 3, 2, new double[] { 0, 100, 0, 0, 100, 0 });
            double x = grid.NodeX(1);
            BitEq(100.0, grid.GetElevationM(x, 0), "height at the node");
            BitEq(0.0, grid.GetSlopeDegrees(x, 0), "central slope at the ridge node is zero");
            True(grid.GetAspectDegrees(x, 0) is null, "level ground has no aspect");

            ulong state = 0xD1B54A32D192ED03UL;
            var cases = new (double OriginX, double OriginZ, double Cell, int Cols, int Rows)[]
            {
                (100000000, 0, 0.6, 3, 2), (100000000, -100000000, 0.6, 40, 30), (712345.5, 734567.25, 2.5, 9, 7),
                (-99999999.3, 12345678.9, 0.7, 25, 20), (0.1, -0.7, 0.3 + 0.2, 12, 11), (99999999.99, 99999999.99, 25, 6, 5),
                (512345.678, 6123456.789, 1.1, 31, 17),
            };
            foreach (var (ox, oz, cell, cols, rows) in cases)
            {
                var values = new double[cols * rows];
                for (int i = 0; i < values.Length; i++) values[i] = ((long)(Next(ref state) % 20001) - 10000) / 7.0;
                var g = TerrainElevationGrid.Create(ox, oz, cell, cols, rows, values);
                for (int r = 0; r < rows; r++)
                {
                    for (int c = 0; c < cols; c++)
                    {
                        double nx = g.NodeX(c), nz = g.NodeZ(r);
                        string where = string.Create(CultureInfo.InvariantCulture, $"node ({c},{r}) of origin ({ox},{oz}) cell {cell}");
                        BitEq(values[r * cols + c], g.GetElevationM(nx, nz), where + " height");
                        var expected = CentralGradient(values, cols, rows, cell, c, r);
                        var actual = g.GetGradient(nx, nz);
                        BitEq(expected.DzDx, actual.DzDx, where + " dz/dx");
                        BitEq(expected.DzDz, actual.DzDz, where + " dz/dz");
                        BitEq(TerrainElevationGrid.SlopeDegreesOf(expected), g.GetSlopeDegrees(nx, nz), where + " slope");
                        Eq(TerrainElevationGrid.AspectDegreesOf(expected), g.GetAspectDegrees(nx, nz), where + " aspect");
                        True(g.IsInsideBounds(nx, nz), where + " is inside the bounds");
                    }
                }
            }
        });

        Add(Suite, "R7 a stand or cell size too coarse for a preset's shape is refused with the largest cell size that works; normal small stands still work", () =>
        {
            // The reviewer's narrow valley: refused at the default cell size, with the cell size that works.
            var refusal = Capture(() => TerrainGenerator.ValleyAndRidge(2, 50, 123));
            True(refusal is ArgumentOutOfRangeException, "2 m wide valley at 2.5 m cells is refused, got " + (refusal?.GetType().Name ?? "nothing"));
            True(refusal!.Message.Contains("at most 0.5 m", StringComparison.Ordinal), "message names the largest cell size: " + refusal.Message);
            var narrow = TerrainGenerator.ValleyAndRidge(2, 50, 123, cellSizeM: 0.5);
            Eq(0.5, narrow.CellSizeM, "the caller's cell size is kept");
            for (int r = 0; r < narrow.Rows; r++)
            {
                double z = narrow.NodeZ(r);
                double middle = narrow.GetElevationM(narrow.MaxX / 2.0, z);
                True(middle < narrow.GetElevationM(0, z) && middle < narrow.GetElevationM(narrow.MaxX, z), "the valley middle is lower than both sides at z = " + z);
            }

            // No allowed cell size works for a valley narrower than 2 m.
            var none = Capture(() => TerrainGenerator.ValleyAndRidge(1.9, 50, 123));
            True(none is ArgumentOutOfRangeException && none.Message.Contains("no cell size", StringComparison.Ordinal), "1.9 m valley: " + none?.Message);

            // Every shaped preset, not only the valley.
            AssertRefusedWithAdvice(() => TerrainGenerator.RollingHills(100, 100, 1, wavelengthM: 10, cellSizeM: 25), "at most 2.5 m", "RollingHills 10 m wavelength at 25 m cells");
            AssertRefusedWithAdvice(() => TerrainGenerator.RollingHills(400, 400, 1, cellSizeM: 25), "at most 20 m", "RollingHills default wavelength at 25 m cells");
            AssertRefusedWithAdvice(() => TerrainGenerator.Generate(TerrainPreset.GentleSlope, 50, 50, 1, cellSizeM: 5), "at most 3.75 m", "GentleSlope with micro-undulation at 5 m cells");
            AssertRefusedWithAdvice(() => TerrainGenerator.Generate(TerrainPreset.SteepMountainSide, 100, 100, 1, cellSizeM: 11), "at most 5.5 m", "SteepMountainSide gullies at 11 m cells");
            AssertRefusedWithAdvice(() => TerrainGenerator.Generate(TerrainPreset.ValleyAndRidge, 7.5, 40, 1), "at most 1.875 m", "7.5 m valley at 2.5 m cells");

            // Shapes that any cell size can hold are still accepted at coarse cells.
            TerrainGenerator.GentleSlope(100, 100, 10, 45, microReliefM: 0, cellSizeM: 25);
            TerrainGenerator.SteepMountainSide(100, 100, 1, gullyDepthM: 0, cellSizeM: 25);
            TerrainGenerator.Flat(1, 1, 25);

            // Normal small stands at the default cell size work for every preset.
            foreach (var preset in Enum.GetValues<TerrainPreset>())
            {
                foreach (var (w, l) in new[] { (10.0, 10.0), (12.3, 40.0), (25.0, 25.0), (100.0, 10.0) })
                {
                    var g = TerrainGenerator.Generate(preset, w, l, 7);
                    True(g.MaxX >= w && g.MaxZ >= l, $"{preset} {w} x {l} m generates and covers the stand");
                }
            }
        });

        Add(Suite, "R9 every .asc header number is read from its complete text, whatever its length", () =>
        {
            const string three = "3.000000000000000000000000000000000000000"; // the reviewer's spelling: 41 characters
            Eq(41, three.Length, "fixture length");
            string expected = ReadAsc().ComputeDeterministicHash();
            Eq(expected, ReadAsc(cell: three).ComputeDeterministicHash(), "reviewer's CELLSIZE");
            Eq(expected, ReadAsc(x: "-4.5" + Zeros(39)).ComputeDeterministicHash(), "reviewer's XLLCORNER");

            // Token lengths on both sides of the old 40-character cutoff, and far beyond it, in every header.
            foreach (int length in new[] { 38, 39, 40, 41, 42, 43, 44, 80, 400, 5000, 100_000 })
            {
                Eq(expected, ReadAsc(cell: "3." + Zeros(length - 2)).ComputeDeterministicHash(), "CELLSIZE length " + length);
                Eq(expected, ReadAsc(cell: Zeros(length - 1) + "3").ComputeDeterministicHash(), "CELLSIZE leading zeros, length " + length);
                Eq(expected, ReadAsc(x: "-4.5" + Zeros(length - 4)).ComputeDeterministicHash(), "XLLCORNER length " + length);
                Eq(expected, ReadAsc(y: "7." + Zeros(length - 2)).ComputeDeterministicHash(), "YLLCORNER length " + length);
                Eq(expected, ReadAsc(cols: Zeros(length - 1) + "2").ComputeDeterministicHash(), "NCOLS length " + length);
                Eq(expected, ReadAsc(rows: Zeros(length - 1) + "2").ComputeDeterministicHash(), "NROWS length " + length);

                // NODATA: header and sample spelled at different lengths still match, so the gap is found and refused.
                var gap = TerrainAsciiGridReader.ReadText(Asc(noData: "-7." + Zeros(length - 3), first: "-7"));
                True(!gap.IsSuccess && gap.NoDataCellCount == 1 && gap.Issues[0].Code == TerrainImportIssueCode.NoDataRefused, "NODATA header length " + length);
                gap = TerrainAsciiGridReader.ReadText(Asc(noData: "-7", first: "-7." + Zeros(length - 3)));
                True(!gap.IsSuccess && gap.NoDataCellCount == 1 && gap.Issues[0].Code == TerrainImportIssueCode.NoDataRefused, "NODATA sample length " + length);
            }

            // Text after the cutoff that changes the value: a digit, an exponent, or something that is not a number.
            BitEq(3.5, ReadAsc(cell: Zeros(60) + "3.5").CellSizeM, "digits after 60 leading zeros");
            BitEq(3.0, ReadAsc(cell: "0." + Zeros(50) + "3e51").CellSizeM, "exponent after the cutoff");
            BitEq(BitConverter.Int64BitsToDouble(BitConverter.DoubleToInt64Bits(0.5) + 1),
                ReadAsc(cell: "0.50000000000000005551115123125782702118158340454101562500000000001").CellSizeM,
                "a digit far past the cutoff decides which neighbouring double is nearest");
            foreach (string bad in new[] { "3." + Zeros(60) + "x", "3." + Zeros(60) + ".", "3" + Zeros(400) + "e", "3." + Zeros(60) + "\0" })
            {
                var r = TerrainAsciiGridReader.ReadText(Asc(cell: bad));
                True(!r.IsSuccess && r.Issues[0].Code == TerrainImportIssueCode.InvalidHeaderValue && r.Issues[0].Line == 5, "long non-number refused on its line");
                True(r.Issues[0].Message.Length < 120, "the message quotes only a shortened copy: " + r.Issues[0].Message.Length);
            }
            var tooMany = TerrainAsciiGridReader.ReadText(Asc(cols: Zeros(50) + "2049"));
            True(!tooMany.IsSuccess && tooMany.Issues[0].Code == TerrainImportIssueCode.GridTooLarge, "a long spelling cannot slip past the grid cap");
            var overflow = TerrainAsciiGridReader.ReadText(Asc(cols: "1" + Zeros(60)));
            True(!overflow.IsSuccess && overflow.Issues[0].Code == TerrainImportIssueCode.InvalidHeaderValue, "a long count that does not fit is refused");
        });

        Add(Suite, "R9 relatives: extreme exponents and trailing NUL bytes never change or excuse a number, in .asc or JSON", () =>
        {
            foreach (string nul in new[] { "9\0", "9\0\0\0" })
            {
                var r = TerrainAsciiGridReader.ReadText(Asc(first: nul));
                True(!r.IsSuccess && r.Issues[0].Code == TerrainImportIssueCode.InvalidValue, "a sample followed by NUL bytes is not a number");
            }
            int[] exponents = { 39, 900, 1100, 10_000, 20_001, 200_000 };
            foreach (int n in exponents)
            {
                string size = n.ToString(CultureInfo.InvariantCulture);
                BitEq(3.0, ReadAsc(first: "3" + Zeros(n) + "e-" + size).GetNodeElevationM(0, 1), "sample spelled with exponent size " + size);
                BitEq(0.3, ReadAsc(first: "0." + Zeros(n) + "3e" + size).GetNodeElevationM(0, 1), "small sample spelled with exponent size " + size);
            }
            foreach (int n in exponents)
            {
                foreach (string text in new[] { "3" + Zeros(n) + "e-" + n.ToString(CultureInfo.InvariantCulture), "0." + Zeros(n) + "3e" + (n + 1).ToString(CultureInfo.InvariantCulture) })
                {
                    BitEq(3.0, ReadAsc(cell: text).CellSizeM, "CELLSIZE spelled with exponent size " + n);
                    var json = TerrainGridDto.ParseJson("{\"format\":\"ccf-terrain-grid-v1\",\"originX\":" + text + ",\"originZ\":0,\"cellSizeM\":" + text + ",\"cols\":2,\"rows\":2,\"elevationsM\":[" + text + ",0,0,0]}");
                    True(json.IsSuccess, "JSON with exponent size " + n);
                    BitEq(3.0, json.Grid!.GetNodeElevationM(0, 0), "JSON elevation, exponent size " + n);
                    BitEq(3.0, json.Grid.CellSizeM, "JSON cell size, exponent size " + n);
                    BitEq(3.0, json.Grid.OriginX, "JSON origin, exponent size " + n);
                }
            }
            foreach (string cols in new[] { "2\0", "2\0\0" })
                True(TerrainAsciiGridReader.ReadText(Asc(cols: cols)).Issues.Any(i => i.Code == TerrainImportIssueCode.InvalidHeaderValue), "a count followed by NUL bytes is refused");
        });

        Add(Suite, "R10 the requested stand edge is inside the grid on both axes, for CreateFlat at many origins", () =>
        {
            // The reviewer's three cases, on each axis.
            foreach (var (size, cell) in new[] { (12.3, 4.1), (4.2, 0.7), (80.000000001, 2.5) })
            {
                True(TerrainElevationGrid.CreateFlat(size, 10, cell).IsInsideBounds(size, 0), $"width {size:R} at {cell:R}");
                True(TerrainElevationGrid.CreateFlat(10, size, cell).IsInsideBounds(0, size), $"length {size:R} at {cell:R}");
            }
            Eq((33, 5), TerrainElevationGrid.NodeCountsCovering(80.0, 10.0, 2.5), "exact sizes keep their node counts");
            Eq((49, 33), TerrainElevationGrid.NodeCountsCovering(120.0, 80.0, 2.5), "exact sizes keep their node counts");

            double[] origins = { 0.0, 0.1, -0.1, 0.3, -4.5, -12.3, 1234.567, 712345.6, -734567.89, 1e8, -1e8, 99_999_999.9 };
            int checks = 0;
            foreach (double cell in SweepCells)
            {
                foreach (double size in SweepSizes(cell))
                {
                    double other = 2.0 * cell;
                    foreach (double origin in origins)
                    {
                        double otherOrigin = origins[(checks + 5) % origins.Length];
                        AssertCovers(TerrainElevationGrid.CreateFlat(size, other, cell, origin, otherOrigin), size, other, origin, otherOrigin);
                        AssertCovers(TerrainElevationGrid.CreateFlat(other, size, cell, otherOrigin, origin), other, size, otherOrigin, origin);
                        checks += 2;
                    }
                }
            }
            True(checks > 100_000, "the sweep is broad: " + checks);
        });

        Add(Suite, "R10 the requested stand edge is inside the grid on both axes, for every preset", () =>
        {
            int accepted = 0;
            foreach (double cell in SweepCells)
            {
                foreach (double size in SweepSizes(cell).Where((_, i) => i % 7 == 0))
                {
                    double other = Math.Max(2.0, 4.0 * cell) + 0.1;
                    foreach (var preset in Enum.GetValues<TerrainPreset>())
                    {
                        foreach (var (w, l) in new[] { (size, other), (other, size) })
                        {
                            TerrainElevationGrid g;
                            try { g = TerrainGenerator.Generate(preset, w, l, 3, cell); }
                            catch (ArgumentOutOfRangeException e) when (e.ParamName == "cellSizeM") { continue; } // too coarse for the shape
                            AssertCovers(g, w, l, 0.0, 0.0);
                            accepted++;
                        }
                    }
                }
            }
            True(accepted > 3_000, "the sweep is broad: " + accepted);
        });

        Add(Suite, "R10 at the 2048-node limit a stand is either covered or refused, and preset advice always names a cell size that works", () =>
        {
            int covered = 0, refused = 0;
            foreach (double cell in SweepCells)
            {
                double nominal = (double)((decimal)cell * 2047m); // the decimal size 2047 cells should cover
                foreach (double size in new[] { nominal, Math.BitDecrement(nominal), Math.BitIncrement(nominal), 2047 * cell, Math.BitIncrement(2047 * cell) })
                {
                    bool fits = 2047 * cell >= size;
                    var error = Capture(() => AssertCovers(TerrainElevationGrid.CreateFlat(size, cell, cell), size, cell, 0, 0));
                    if (fits) { True(error is null, $"{size:R} at {cell:R} fits in 2048 nodes: {error?.Message}"); covered++; }
                    else { True(error is ArgumentOutOfRangeException { ParamName: "widthM" } && error.Message.Contains("2048 nodes", StringComparison.Ordinal), $"{size:R} at {cell:R} cannot be covered by 2048 nodes, so it is refused"); refused++; }
                    error = Capture(() => TerrainElevationGrid.CreateFlat(cell, size, cell));
                    Eq(fits, error is null, $"length {size:R} at {cell:R}");
                }
            }
            True(covered > 0 && refused > 0, "both outcomes were exercised");

            // Valley width w allows cells up to w / 4. Lengths around 2047 of those cells decide between advice and "no cell size".
            int advised = 0, none = 0;
            foreach (double w in new[] { 2.0, Math.BitDecrement(2.0), 1.9999999999, 2.2, 2.6, 2.8, 4.4, 5.2, 7.6, 12.3 })
            {
                double largest = w / 4.0;
                foreach (double l in new[] { 3.0, 2047 * largest, Math.BitIncrement(2047 * largest), 2047 * largest * (1 + 5e-10) })
                {
                    var error = Capture(() => TerrainGenerator.ValleyAndRidge(w, l, 1, cellSizeM: 25.0)) as ArgumentOutOfRangeException;
                    True(error is { ParamName: "cellSizeM" }, $"{w:R} x {l:R} at 25 m is refused");
                    bool works = largest >= 0.5 && 2047 * largest >= l;
                    if (works)
                    {
                        True(error!.Message.Contains(string.Create(CultureInfo.InvariantCulture, $"at most {largest:R} m"), StringComparison.Ordinal), $"{w:R} x {l:R}: {error.Message}");
                        AssertCovers(TerrainGenerator.ValleyAndRidge(w, l, 1, cellSizeM: largest), w, l, 0, 0);
                        True(Capture(() => TerrainGenerator.ValleyAndRidge(w, l, 1, cellSizeM: Math.BitIncrement(largest))) is ArgumentOutOfRangeException, "one step above the advised size is refused");
                        advised++;
                    }
                    else
                    {
                        True(error!.Message.Contains("no cell size", StringComparison.Ordinal), $"{w:R} x {l:R}: {error.Message}");
                        // "No cell size" must be true for the sizes most likely to disprove it.
                        foreach (double cell in new[] { largest, Math.BitIncrement(largest), largest * (1 + 5e-10), largest * (1 + 1e-9), 0.5 })
                            True(Capture(() => TerrainGenerator.ValleyAndRidge(w, l, 1, cellSizeM: cell)) is ArgumentOutOfRangeException, $"{w:R} x {l:R}: {cell:R} m is refused too");
                        none++;
                    }
                }
            }
            True(advised > 0 && none > 0, "both kinds of advice were exercised");
        });

        Add(Suite, "R11 a sample that only almost equals NODATA (same single-precision number) refuses the import, with every fill policy", () =>
        {
            // The reviewer's file first: the sample is the header's -9999.9 after a trip through single precision.
            var reviewer = ExpectNearMatch(Asc(noData: "-9999.9", first: "-9999.900390625"), 7, "reviewer's -9999.9 case");
            string message = reviewer.Issues[0].Message;
            foreach (string part in new[] { "value 1 ", "-9999.900390625", "NODATA value -9999.9:", "almost matches", "gap or a real height", "exporter", "precision" })
                True(message.Contains(part, StringComparison.Ordinal), $"the message says '{part}': {message}");
            ExpectNearMatch(Asc(noData: "-9999", first: "-9999.00001"), 7, "reviewer's -9999 case");
            ExpectNearMatch(Asc(first: "-9999.00001"), 6, "the default NODATA value, with no header line");

            // (header, sample) pairs as exporters print them, either side of zero, and very large ones that used to be
            // reported only as out of range.
            foreach (var (header, sample) in new[]
            {
                ("-9999.9", "-9999.9004"), ("-9999.900390625", "-9999.9"), ("9999.9", "9999.900390625"), ("-32767.1", "-32767.099609375"),
                ("-3.4028234663852886e38", "-3.40282347e38"), ("-3.40282347e+38", "-3.4028234663852886e+38"),
                ("3.4028234663852886e38", "3.40282347e38"), ("1.70141e38", "1.7014100091878548e38"), ("-1e10", "-10000000001"),
                ("0", "1e-46"), ("0", "-1e-46"), ("1e-50", "0"), ("-1e-300", "0"), ("100", "100.000001"), ("-0.1", "-0.10000000149011612"),
            })
            {
                ExpectNearMatch(Asc(noData: header, first: sample), 7, header + " against " + sample);
                // With an exact gap as well: that gap is counted, and it does not excuse the near-match on the next line.
                var both = ExpectNearMatch("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\nnodata_value " + header + "\n" + header + " 5\n6 " + sample + "\n", 8, header + " after an exact gap");
                Eq(1, both.NoDataCellCount, "the exact gap before it is counted");
                True(both.Issues[0].Message.StartsWith("value 4 ", StringComparison.Ordinal), "names the sample: " + both.Issues[0].Message);
            }

            // The rule stops where single precision does: too large for it is out of range, not "almost" the same number.
            foreach (var (header, sample) in new[] { ("-1.7e308", "-1e300"), ("-3.40282347e38", "-3.4e38"), ("-3.40282347e38", "-3.5e38"), ("-1.7e308", "1.7e308") })
                Eq("ElevationOutOfRange", TerrainAsciiGridReader.ReadText(Asc(noData: header, first: sample)).Issues.Single().Code.ToString(), header + " against " + sample);
        });

        Add(Suite, "R14 the near-match message never suggests editing the file, because that can turn a real height into a gap; it asks for a new export with a distant NODATA value", () =>
        {
            static string File(string noData, string northWest) =>
                $"NCOLS 2\nNROWS 2\nXLLCENTER 0\nYLLCENTER 0\nCELLSIZE 1\nNODATA_VALUE {noData}\n{northWest} 124\n123.456 126\n";
            var fill = new TerrainAsciiReadOptions { NoDataFill = TerrainNoDataFill.NearestValid };

            // The reviewer's file: the north-west sample is a gap, but the south-west 123.456 is a real height.
            var refused = ExpectNearMatch(File("123.45600128173828", "123.456"), 7, "reviewer's file");
            AssertSafeNoDataAdvice(refused.Issues[0].Message);
            AssertSafeNoDataAdvice(ExpectNearMatch(Asc(first: "-9999.00001"), 6, "the default NODATA value").Issues[0].Message);

            // Why: with the header edited to match the sample, the real height is counted as a gap and replaced.
            var edited = TerrainAsciiGridReader.ReadText(File("123.456", "123.456"), fill);
            True(edited.IsSuccess && edited.NoDataCellCount == 2 && edited.FilledNoDataCount == 2, "both samples become gaps: " + AsciiReaderTests.Describe(edited));
            BitEq(126.0, edited.Grid!.GetElevationM(0, 0), "the measured 123.456 m is lost");

            // The recommended export keeps it and fills only the real gap.
            var exported = TerrainAsciiGridReader.ReadText(File("-9999", "-9999"), fill);
            True(exported.IsSuccess && exported.NoDataCellCount == 1 && exported.FilledNoDataCount == 1, "one gap: " + AsciiReaderTests.Describe(exported));
            BitEq(123.456, exported.Grid!.GetElevationM(0, 0), "the measured height is kept");

            // The plain NODATA refusal also sends the reader to the source before anything is replaced.
            string plain = AsciiReaderTests.ExpectIssue(File("123.456", "123.456"), TerrainImportIssueCode.NoDataRefused, "exact match").Issues[0].Message;
            True(plain.Contains("first check in the source that they are all real gaps", StringComparison.Ordinal), "warns before filling: " + plain);
        });

        Add(Suite, "R11 the near-match rule is exactly single-precision rounding: nothing narrower, nothing wider", () =>
        {
            // The doubles that round to a single f lie between the midpoints to its two neighbours; a midpoint itself
            // rounds to whichever neighbour has an even bit pattern. Computed here without converting any sample.
            int refused = 0, terrain = 0, outOfRange = 0;
            foreach (double noData in new[] { -9999.0, -9999.9, 9999.9, -32768.1, -1.0, 1.0, 0.0, 0.1, -0.1, 100.0, 123.456, -19999.99, 1e10, -1e10, -1e30, 1e-50 })
            {
                float single = (float)noData;
                double low = ((double)MathF.BitDecrement(single) + single) / 2.0, high = ((double)MathF.BitIncrement(single) + single) / 2.0;
                bool tiesBelong = (BitConverter.SingleToInt32Bits(single) & 1) == 0;
                foreach (var (sample, near) in new[]
                {
                    (low, tiesBelong), (Math.BitIncrement(low), true), (Math.BitDecrement(low), false),
                    (high, tiesBelong), (Math.BitDecrement(high), true), (Math.BitIncrement(high), false),
                    ((double)single, true), (Math.BitDecrement(noData), true), (Math.BitIncrement(noData), true),
                    (MathF.BitIncrement(single), false), (MathF.BitDecrement(single), false),
                })
                {
                    if (sample == noData) continue; // an exact gap, covered elsewhere
                    string what = string.Create(CultureInfo.InvariantCulture, $"NODATA {noData:R}, sample {sample:R}");
                    string text = Asc(noData: noData.ToString("R", CultureInfo.InvariantCulture), first: sample.ToString("R", CultureInfo.InvariantCulture));
                    if (near) { ExpectNearMatch(text, 7, what); refused++; continue; }
                    var r = TerrainAsciiGridReader.ReadText(text);
                    if (Math.Abs(sample) > TerrainElevationGrid.MaxAbsElevationM)
                    {
                        Eq(TerrainImportIssueCode.ElevationOutOfRange, r.Issues.Single().Code, what);
                        outOfRange++;
                        continue;
                    }
                    True(r.IsSuccess, what + ": outside the rule, so it is a height; got " + AsciiReaderTests.Describe(r));
                    BitEq(sample + 0.0, r.Grid!.GetNodeElevationM(0, 1), what);
                    terrain++;
                }
            }
            True(refused >= 90 && terrain >= 50 && outOfRange >= 20, $"every outcome was exercised ({refused}, {terrain}, {outOfRange})");
        });
    }

    // ------------------------------------------------------------------ R11 helpers

    /// <summary>Refused as a near-match on the given line, from text, bytes and a stream, and whatever the options.</summary>
    private static TerrainImportResult ExpectNearMatch(string text, int line, string what)
    {
        var fill = new TerrainAsciiReadOptions { NoDataFill = TerrainNoDataFill.NearestValid, MaxFillDistanceCells = 8 };
        byte[] bytes = Encoding.ASCII.GetBytes(text);
        var results = new[]
        {
            TerrainAsciiGridReader.ReadText(text), TerrainAsciiGridReader.ReadText(text, fill), TerrainAsciiGridReader.ReadText(text, fill with { RecentreToOrigin = true }),
            TerrainAsciiGridReader.Read(bytes), TerrainAsciiGridReader.Read(new MemoryStream(bytes), fill),
        };
        foreach (var r in results)
        {
            True(!r.IsSuccess && r.Grid is null, what + ": refused, got " + AsciiReaderTests.Describe(r));
            Eq("NoDataNearMatch", r.Issues.Single().Code.ToString(), what);
            Eq(line, r.Issues[0].Line, what + ": line");
            Eq(0, r.FilledNoDataCount, what + ": nothing filled");
        }
        return results[0];
    }

    /// <summary>
    /// The message must warn against editing and ask for a new export. Outside that one warning it may not use any word
    /// that could tell someone to change the file so that the two values match.
    /// </summary>
    private static void AssertSafeNoDataAdvice(string message)
    {
        const string warning = "Do not edit the header or the samples to make them match, because real heights could then be read as gaps.";
        const string advice = "Export again from the source with a NODATA value well outside the site's heights, written identically in the header and the samples";
        True(message.Contains(warning, StringComparison.Ordinal), "warns against editing: " + message);
        True(message.EndsWith(advice, StringComparison.Ordinal), "ends with the safe advice: " + message);
        string rest = message.Replace(warning, "", StringComparison.Ordinal).Replace(advice, "", StringComparison.Ordinal);
        foreach (string word in new[] { "NODATA_VALUE", "edit", "make", "change", "set ", "replace", "adjust", "correct", "choose", "equal", "same precision", "instead" })
            True(!rest.Contains(word, StringComparison.OrdinalIgnoreCase), $"no other advice ('{word}'): {message}");
    }

    // ------------------------------------------------------------------ R1 helpers

    /// <summary>Tries every route a caller has to the storage behind a published collection and fails if any works.</summary>
    private static void AssertCannotWrite<T>(object collection, T value, string what)
    {
        string? route = TryWrite(collection, value);
        True(route is null, what + " was changed through " + route);
        True(collection is not Array, what + " is not an array");
        True(collection is not ICollection, what + " has no non-generic ICollection (no SyncRoot)");
        True(collection is not IList, what + " is not a non-generic IList");
        True(collection is not ICollection<T>, what + " is not an ICollection<T>");
        True(collection is not IList<T>, what + " is not an IList<T>");
        True(collection is IReadOnlyList<T>, what + " is an IReadOnlyList<T>");
    }

    private static string? TryWrite<T>(object collection, T value)
    {
        try
        {
            if (collection is T[] array && array.Length > 0) { array[0] = value; return "an array cast"; }
            if (collection is ICollection c)
            {
                object root = c.SyncRoot;
                if (root is Array a && a.Length > 0) { a.SetValue(value, 0); return "SyncRoot (array)"; }
                if (root is IList l && !l.IsReadOnly && l.Count > 0) { l[0] = value; return "SyncRoot (list)"; }
            }
            if (collection is IList<T> list && !list.IsReadOnly && list.Count > 0) { list[0] = value; return "IList<T>"; }
            if (collection is IList nonGeneric && !nonGeneric.IsReadOnly && nonGeneric.Count > 0) { nonGeneric[0] = value; return "IList"; }
        }
        catch (NotSupportedException)
        {
            // A refused write is the expected outcome.
        }
        return null;
    }

    // ------------------------------------------------------------------ R2 helpers

    private static void ExpectRefusedJson(byte[] bytes, string what, string reason)
    {
        True(!ParseJsonNoThrow(bytes, what, out var result), what + ": refused");
        True(result.Issues.Count > 0 && result.Issues[0].Code == TerrainImportIssueCode.MalformedJson && result.Issues[0].Message.Contains(reason, StringComparison.Ordinal),
            $"{what}: refused as malformed JSON because it is {reason}; got {result.Issues[0].Code}: {result.Issues[0].Message}");
    }

    private static bool ParseJsonNoThrow(byte[] bytes, string what) => ParseJsonNoThrow(bytes, what, out _);

    /// <summary>Parses from bytes and from a stream; never throws; returns whether the input was accepted.</summary>
    private static bool ParseJsonNoThrow(byte[] bytes, string what, out TerrainImportResult result)
    {
        TerrainImportResult fromBytes, fromStream;
        try
        {
            fromBytes = TerrainGridDto.ParseJson(bytes);
            using var stream = new MemoryStream(bytes);
            fromStream = TerrainGridDto.ParseJson(stream);
        }
        catch (Exception e)
        {
            throw new InvalidOperationException($"{what}: JSON parser threw {e.GetType().Name}: {e.Message}");
        }
        CheckResultShape(fromBytes, what);
        Eq(fromBytes.IsSuccess, fromStream.IsSuccess, what + ": bytes and stream agree");
        result = fromBytes;
        return fromBytes.IsSuccess;
    }

    private static bool ReadAscNoThrow(byte[] bytes, TerrainAsciiReadOptions? options, string what)
    {
        TerrainImportResult r;
        try
        {
            r = TerrainAsciiGridReader.Read(bytes, options);
        }
        catch (Exception e)
        {
            throw new InvalidOperationException($"{what}: .asc reader threw {e.GetType().Name}: {e.Message}");
        }
        CheckResultShape(r, what);
        return r.IsSuccess;
    }

    private static void CheckResultShape(TerrainImportResult r, string what)
    {
        if (r.IsSuccess) True(r.Grid is not null && r.Issues.Count == 0, what + ": success has a grid and no issues");
        else True(r.Grid is null && r.Issues.Count > 0, what + ": refusal has issues and no grid");
    }

    private static readonly byte[][] Hazards =
    {
        Encoding.ASCII.GetBytes("\\uD800"), Encoding.ASCII.GetBytes("\\uDFFF"), Encoding.ASCII.GetBytes("\\u"), new byte[] { 0xFF },
        new byte[] { 0xC0, 0x80 }, new byte[] { 0xED, 0xA0, 0x80 }, new byte[] { 0xF4, 0x90, 0x80, 0x80 }, new byte[] { 0xE2, 0x82 },
        Encoding.ASCII.GetBytes("1e999"), Encoding.ASCII.GetBytes("-9999"), Encoding.ASCII.GetBytes("NaN"), Encoding.ASCII.GetBytes("\""),
        Encoding.ASCII.GetBytes("{"), Encoding.ASCII.GetBytes("["), Encoding.ASCII.GetBytes(","), new byte[] { 0x00 }, new byte[] { 0xEF, 0xBB, 0xBF },
        Encoding.ASCII.GetBytes("ncols"), Encoding.ASCII.GetBytes("99999999999"), Encoding.ASCII.GetBytes("\n"),
    };

    /// <summary>One to four random edits: replace, insert or delete a byte, or insert a known hazard sequence.</summary>
    private static byte[] Mutate(byte[] input, ref ulong state)
    {
        var bytes = new List<byte>(input);
        int edits = 1 + (int)(Next(ref state) % 4);
        for (int e = 0; e < edits; e++)
        {
            int at = bytes.Count == 0 ? 0 : (int)(Next(ref state) % (ulong)bytes.Count);
            switch (Next(ref state) % 4)
            {
                case 0: if (bytes.Count > 0) bytes[at] = (byte)Next(ref state); break;
                case 1: bytes.Insert(at, (byte)Next(ref state)); break;
                case 2: if (bytes.Count > 0) bytes.RemoveAt(at); break;
                default: bytes.InsertRange(at, Hazards[Next(ref state) % (ulong)Hazards.Length]); break;
            }
        }
        return bytes.ToArray();
    }

    private sealed class ThrowingStream : Stream
    {
        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override void Flush() { }
        public override int Read(byte[] buffer, int offset, int count) => throw new InvalidOperationException("the options should have been refused before reading");
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }

    // ------------------------------------------------------------------ R9 / R10 helpers

    private static string Zeros(int count) => new('0', count);

    /// <summary>The reviewer's file (corner headers, 2 x 2, CELLSIZE on line 5) with any one token respelled.</summary>
    private static string Asc(string cols = "2", string rows = "2", string x = "-4.5", string y = "7", string cell = "3", string? noData = null, string first = "9") =>
        $"NCOLS {cols}\nNROWS {rows}\nXLLCORNER {x}\nYLLCORNER {y}\nCELLSIZE {cell}\n{(noData is null ? "" : "NODATA_VALUE " + noData + "\n")}{first} 8\n6 2\n";

    private static TerrainElevationGrid ReadAsc(string cols = "2", string rows = "2", string x = "-4.5", string y = "7", string cell = "3", string first = "9")
    {
        var r = TerrainAsciiGridReader.ReadText(Asc(cols, rows, x, y, cell, null, first));
        True(r.IsSuccess, "accepted: " + (r.IsSuccess ? "" : r.Issues[0].Message));
        return r.Grid!;
    }

    private static readonly double[] SweepCells =
        { 0.5, 0.6, 0.7, 0.9, 1.0, 1.1, 1.3, 1.7, 2.3, 2.5, 2.9, 3.3, 3.7, 4.1, 4.7, 5.3, 7.7, 9.9, 11.1, 12.5, 19.9, 24.7, 25.0 };

    /// <summary>
    /// Stand sizes for one cell size: decimal multiples of the cell (what a person would type, where rounding bites),
    /// one floating-point step and a tiny amount either side of them, and a run of ordinary decimal sizes.
    /// </summary>
    private static IEnumerable<double> SweepSizes(double cell)
    {
        foreach (int k in new[] { 1, 2, 3, 5, 6, 7, 9, 11, 13, 17, 23, 29, 37, 48, 61 })
        {
            double typed = (double)((decimal)cell * k);
            yield return typed;
            yield return Math.BitIncrement(typed);
            yield return Math.BitDecrement(typed);
            yield return typed + 1e-9;
            yield return typed * (1 + 1e-12);
            yield return k * cell;
        }
        for (int i = 0; i < 120; i++) yield return (double)(0.1m + i * 0.7m);
    }

    /// <summary>
    /// The requested edge, computed as a caller would (origin + size), is inside; the grid is no larger than needed; and
    /// bounds, node positions, queries and the snapshot agree about where the last node is.
    /// </summary>
    private static void AssertCovers(TerrainElevationGrid g, double widthM, double lengthM, double originX, double originZ)
    {
        double edgeX = originX + widthM, edgeZ = originZ + lengthM;
        if (!g.IsInsideBounds(edgeX, edgeZ) || !g.IsInsideBounds(originX, originZ) || !g.IsInsideBounds(edgeX, originZ) || !g.IsInsideBounds(originX, edgeZ))
            throw new InvalidOperationException($"{widthM:R} x {lengthM:R} m at {g.CellSizeM:R} m, origin ({originX:R}, {originZ:R}): the edge ({edgeX:R}, {edgeZ:R}) is outside ({g.MaxX:R}, {g.MaxZ:R})");
        if ((g.Cols > 2 && (g.Cols - 2) * g.CellSizeM >= widthM) || (g.Rows > 2 && (g.Rows - 2) * g.CellSizeM >= lengthM))
            throw new InvalidOperationException($"{widthM:R} x {lengthM:R} m at {g.CellSizeM:R} m: {g.Cols} x {g.Rows} nodes is more than needed");
        BitEq(g.NodeX(g.Cols - 1), g.MaxX, "MaxX is the last node");
        BitEq(g.NodeZ(g.Rows - 1), g.MaxZ, "MaxZ is the last node");
        BitEq(g.GetNodeElevationM(g.Cols - 1, g.Rows - 1), g.GetElevationM(g.MaxX, g.MaxZ), "query at the last node");
        if (g.IsInsideBounds(Math.BitIncrement(g.MaxX), originZ) || g.IsInsideBounds(originX, Math.BitIncrement(g.MaxZ)))
            throw new InvalidOperationException("the bounds check is not loosened");
    }

    // ------------------------------------------------------------------ R4 / R5 helpers

    internal static List<string> SegmentsOf(IEnumerable<TerrainContourLine> lines)
    {
        var keys = new List<string>();
        foreach (var line in lines)
            for (int i = 1; i < line.Points.Count; i++)
                keys.Add(Key(line.Points[i - 1].X, line.Points[i - 1].Z, line.Points[i].X, line.Points[i].Z));
        return keys;
    }

    /// <summary>An undirected segment key, so A-B and B-A compare equal.</summary>
    internal static string Key(double ax, double az, double bx, double bz)
    {
        string a = string.Create(CultureInfo.InvariantCulture, $"({ax:R},{az:R})");
        string b = string.Create(CultureInfo.InvariantCulture, $"({bx:R},{bz:R})");
        return string.CompareOrdinal(a, b) <= 0 ? a + "-" + b : b + "-" + a;
    }

    private static TerrainElevationGrid Checker(int n, double even, double odd)
    {
        var values = new double[n * n];
        for (int r = 0; r < n; r++)
            for (int c = 0; c < n; c++)
                values[r * n + c] = (r + c) % 2 == 0 ? even : odd;
        return TerrainElevationGrid.Create(0, 0, 0.5, n, n, values);
    }

    /// <summary>
    /// Independent count: for every grid edge and every level k in a generous range, the edge is crossed when exactly
    /// one end satisfies k * interval &lt;= height (the documented rule), with no division anywhere.
    /// </summary>
    internal static long BruteForceCrossings(TerrainElevationGrid g, double interval)
    {
        var h = g.ElevationsM;
        double min = h.Min(), max = h.Max();
        long kFrom = (long)Math.Floor(min / interval) - 3, kTo = (long)Math.Ceiling(max / interval) + 3;
        long total = 0;
        void Edge(double a, double b)
        {
            for (long k = kFrom; k <= kTo; k++)
                if ((k * interval <= a) != (k * interval <= b)) total++;
        }
        for (int r = 0; r < g.Rows; r++)
        {
            for (int c = 0; c < g.Cols; c++)
            {
                if (c + 1 < g.Cols) Edge(g.GetNodeElevationM(c, r), g.GetNodeElevationM(c + 1, r));
                if (r + 1 < g.Rows) Edge(g.GetNodeElevationM(c, r), g.GetNodeElevationM(c, r + 1));
            }
        }
        return total;
    }

    // ------------------------------------------------------------------ R6 / R7 helpers

    /// <summary>The documented node gradient: central difference inside, one-sided at the edge.</summary>
    private static TerrainGradient CentralGradient(double[] v, int cols, int rows, double cell, int c, int r)
    {
        double dx = c == 0 ? (v[r * cols + 1] - v[r * cols]) / cell
            : c == cols - 1 ? (v[r * cols + c] - v[r * cols + c - 1]) / cell
            : (v[r * cols + c + 1] - v[r * cols + c - 1]) / (2.0 * cell);
        double dz = r == 0 ? (v[cols + c] - v[c]) / cell
            : r == rows - 1 ? (v[r * cols + c] - v[(r - 1) * cols + c]) / cell
            : (v[(r + 1) * cols + c] - v[(r - 1) * cols + c]) / (2.0 * cell);
        return new TerrainGradient(dx, dz);
    }

    private static Exception? Capture(Action action)
    {
        try
        {
            action();
            return null;
        }
        catch (Exception e)
        {
            return e;
        }
    }

    private static void AssertRefusedWithAdvice(Action action, string advice, string what)
    {
        var e = Capture(action);
        True(e is ArgumentOutOfRangeException, what + " is refused, got " + (e?.GetType().Name ?? "nothing"));
        True(e!.Message.Contains(advice, StringComparison.Ordinal), what + " message names the cell size that works: " + e.Message);
        True(((ArgumentOutOfRangeException)e).ParamName == "cellSizeM", what + " names cellSizeM");
    }

    internal static ulong Next(ref ulong state)
    {
        // xorshift64*: a fixed, dependency-free sequence so the corruption cases are the same on every run.
        state ^= state >> 12;
        state ^= state << 25;
        state ^= state >> 27;
        return state * 0x2545F4914F6CDD1DUL;
    }
}
