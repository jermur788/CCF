using System.Collections;
using System.Globalization;
using System.Reflection;
using System.Text;
using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

/// <summary>
/// One regression check per independent-review finding R1..R7. Each reproduces the reviewer's exact case and then
/// widens it to close relatives. This file deliberately uses only API that also existed before the repair (casts go
/// through object, the crossing estimate is reached by reflection), so it compiles against the old module too and can
/// show that every check failed there.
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

        Add(Suite, "R2 malformed JSON text or bytes (bad UTF-8, lone surrogate escapes, random corruption) and corrupted .asc bytes give a refusal with an issue, never an exception", () =>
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

            // Seeded corruption of a valid document and a valid .asc file: thousands of variants, none may throw.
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
