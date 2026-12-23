using System.Globalization;
using System.Text;
using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

internal static class AsciiReaderTests
{
    private const string Suite = "asc";

    private const string CornerGrid =
        "ncols 3\n" +
        "nrows 2\n" +
        "xllcorner 700000\n" +
        "yllcorner 600000\n" +
        "cellsize 2\n" +
        "NODATA_value -9999\n" +
        "1 2 3\n" +
        "4 5 6\n";

    internal static void Register()
    {
        Add(Suite, "A-01 corner header: first node is half a cell in from the corner, row 1 is the north row", () =>
        {
            var r = TerrainAsciiGridReader.ReadText(CornerGrid);
            True(r.IsSuccess, "imports: " + Describe(r));
            var g = r.Grid!;
            Eq(3, g.Cols, "cols");
            Eq(2, g.Rows, "rows");
            BitEq(700001.0, g.OriginX, "origin x = xllcorner + cellsize / 2");
            BitEq(600001.0, g.OriginZ, "origin z = yllcorner + cellsize / 2");
            BitEq(700001.0, r.OriginalOriginX, "original origin x");
            BitEq(600001.0, r.OriginalOriginY, "original origin y");
            // File row 1 ("1 2 3") is the northernmost, so it becomes engine row 1 (the last row).
            BitEq(1.0, g.GetNodeElevationM(0, 1), "north-west");
            BitEq(3.0, g.GetNodeElevationM(2, 1), "north-east");
            BitEq(4.0, g.GetNodeElevationM(0, 0), "south-west");
            BitEq(6.0, g.GetNodeElevationM(2, 0), "south-east");
            BitEq(1.0, g.GetElevationM(700001.0, 600003.0), "query at the north-west node position");
            Eq(0, r.NoDataCellCount, "no NODATA");
            Eq(0, r.Issues.Count, "no issues");
        });

        Add(Suite, "A-02 centre header, mixed-case keys, any key order, optional NODATA line, recentring keeps the source origin", () =>
        {
            const string text = "CellSize 2.5\nNRows 2\nXLLCENTER 10.5\nnCols 2\nYllCenter -20.25\n0 1\n2 3\n";
            var r = TerrainAsciiGridReader.ReadText(text);
            True(r.IsSuccess, "imports: " + Describe(r));
            BitEq(10.5, r.Grid!.OriginX, "centre origin x is used as-is");
            BitEq(-20.25, r.Grid.OriginZ, "centre origin y becomes z");

            var recentred = TerrainAsciiGridReader.ReadText(text, new TerrainAsciiReadOptions { RecentreToOrigin = true });
            BitEq(0.0, recentred.Grid!.OriginX, "recentred x");
            BitEq(0.0, recentred.Grid.OriginZ, "recentred z");
            BitEq(10.5, recentred.OriginalOriginX, "source x kept");
            BitEq(-20.25, recentred.OriginalOriginY, "source y kept");
            Eq(r.Grid.CopyElevations().Sum(), recentred.Grid.CopyElevations().Sum(), "same samples");
        });

        Add(Suite, "A-03 orientation: a DTM that is higher in the north faces south (aspect 180) and slopes the right way", () =>
        {
            // 1 m rise per 1 m cell towards the north: file rows go 3 (north) .. 0 (south).
            const string text = "ncols 3\nnrows 4\nxllcorner 0\nyllcorner 0\ncellsize 1\n3 3 3\n2 2 2\n1 1 1\n0 0 0\n";
            var g = TerrainAsciiGridReader.ReadText(text).Grid!;
            ApproxEq(180.0, g.GetAspectDegrees(1.0, 1.5)!.Value, 1e-9, "downhill is south");
            ApproxEq(45.0, g.GetSlopeDegrees(1.0, 1.5), 1e-9, "45 degree slope");
            True(g.GetElevationM(1.0, g.MaxZ) > g.GetElevationM(1.0, g.OriginZ), "north edge is higher");
            // East-higher check for the column order.
            const string eastText = "ncols 3\nnrows 2\nxllcenter 0\nyllcenter 0\ncellsize 1\n0 1 2\n0 1 2\n";
            ApproxEq(270.0, TerrainAsciiGridReader.ReadText(eastText).Grid!.GetAspectDegrees(1.0, 0.5)!.Value, 1e-9, "east-higher faces west");
        });

        Add(Suite, "A-04 mixed corner/centre origin headers are refused", () =>
        {
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcenter 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.MixedOriginHeaders, "corner x + centre y");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\nxllcenter 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.MixedOriginHeaders, "full corner pair plus a centre key");
            ExpectIssue("ncols 2\nnrows 2\nxllcenter 0\nyllcenter 0\nyllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.MixedOriginHeaders, "full centre pair plus a corner key");
        });

        Add(Suite, "A-05 NODATA is refused by default and never becomes 0 m", () =>
        {
            const string text = "ncols 3\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\nNODATA_VALUE -9999\n5 -9999 7\n8 9 10\n";
            var r = ExpectIssue(text, TerrainImportIssueCode.NoDataRefused, "default refuses");
            Eq(1, r.NoDataCellCount, "NODATA counted even on refusal");
            Eq(0, r.FilledNoDataCount, "nothing filled");
            True(r.Grid is null, "no grid");

            var defaultSentinel = ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n-9999 1\n2 3\n", TerrainImportIssueCode.NoDataRefused, "default NODATA value is -9999");
            Eq(1, defaultSentinel.NoDataCellCount, "default sentinel counted");
            var custom = ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\nnodata_value -1\n-1 -1\n2 3\n", TerrainImportIssueCode.NoDataRefused, "custom NODATA value");
            Eq(2, custom.NoDataCellCount, "custom sentinel counted");
        });

        Add(Suite, "A-06 opt-in nearest-valid fill reports its count; ties are averaged; gaps beyond the bound are refused", () =>
        {
            const string text = "ncols 3\nnrows 3\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2 3\n4 -9999 6\n7 8 9\n";
            var fill = new TerrainAsciiReadOptions { NoDataFill = TerrainNoDataFill.NearestValid, MaxFillDistanceCells = 1 };
            var r = TerrainAsciiGridReader.ReadText(text, fill);
            True(r.IsSuccess, "filled import succeeds: " + Describe(r));
            Eq(1, r.NoDataCellCount, "one NODATA cell");
            Eq(1, r.FilledNoDataCount, "one filled");
            // The four orthogonal neighbours (2, 4, 6, 8) are equally near; their mean is 5.
            BitEq(5.0, r.Grid!.GetNodeElevationM(1, 1), "centre filled with the tie average");

            // A NODATA cell two cells from any valid value, with reach 1: refused, not partly filled.
            var wide = new StringBuilder("ncols 5\nnrows 5\nxllcorner 0\nyllcorner 0\ncellsize 1\n");
            for (int row = 0; row < 5; row++)
                wide.AppendLine(string.Join(' ', Enumerable.Range(0, 5).Select(col => row is >= 1 and <= 3 && col is >= 1 and <= 3 ? "-9999" : "1")));
            var gap = TerrainAsciiGridReader.ReadText(wide.ToString(), fill);
            Eq(TerrainImportIssueCode.NoDataGapTooLarge, gap.Issues.Single().Code, "gap beyond reach refused");
            Eq(9, gap.NoDataCellCount, "nine NODATA cells");
            True(gap.Grid is null, "no grid");
            var reach2 = TerrainAsciiGridReader.ReadText(wide.ToString(), fill with { MaxFillDistanceCells = 2 });
            True(reach2.IsSuccess, "reach 2 fills the block");
            Eq(9, reach2.FilledNoDataCount, "nine filled");
            BitEq(1.0, reach2.Grid!.GetNodeElevationM(2, 2), "filled from the surrounding 1 m ring");

            var allMissing = TerrainAsciiGridReader.ReadText("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n-9999 -9999\n-9999 -9999\n", fill);
            Eq(TerrainImportIssueCode.NoDataGapTooLarge, allMissing.Issues.Single().Code, "all NODATA cannot be filled");
            Throws<ArgumentOutOfRangeException>(() => TerrainAsciiGridReader.ReadText(text, fill with { MaxFillDistanceCells = 9 }), "reach over 8 is a programming error");
        });

        Add(Suite, "A-07 oversized grids are refused from the header alone, before any sample allocation", () =>
        {
            ExpectIssue("ncols 2049\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n", TerrainImportIssueCode.GridTooLarge, "2049 columns");
            ExpectIssue("ncols 2\nnrows 100000\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2\n", TerrainImportIssueCode.GridTooLarge, "100000 rows");
            ExpectIssue("ncols 99999999999\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n", TerrainImportIssueCode.InvalidHeaderValue, "32-bit overflow");
            ExpectIssue("ncols 2048\nnrows 2048\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2 3\n", TerrainImportIssueCode.TooFewValues, "maximum size with too little text is refused before allocation");
            ExpectIssue("ncols 1\nnrows 5\nxllcorner 0\nyllcorner 0\ncellsize 1\n1\n2\n3\n4\n5\n", TerrainImportIssueCode.GridTooSmall, "a single column");
            ExpectIssue("ncols -3\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n", TerrainImportIssueCode.InvalidHeaderValue, "negative count");
        });

        Add(Suite, "A-08 oversized input is refused: seekable streams before reading, endless streams after the cap", () =>
        {
            var endless = new EndlessStream();
            var r = TerrainAsciiGridReader.Read(endless);
            Eq(TerrainImportIssueCode.InputTooLarge, r.Issues.Single().Code, "endless stream refused");
            True(endless.BytesServed <= 32L * 1024 * 1024 + 64 * 1024, $"stopped reading near the cap ({endless.BytesServed} bytes)");

            var huge = new HugeSeekableStream();
            Eq(TerrainImportIssueCode.InputTooLarge, TerrainAsciiGridReader.Read(huge).Issues.Single().Code, "seekable over-length refused");
            Eq(0L, huge.BytesServed, "nothing read from a seekable over-length stream");
            Eq(TerrainImportIssueCode.InputTooLarge, TerrainGridDto.ParseJson(new EndlessStream()).Issues.Single().Code, "JSON from an endless stream refused");
            Eq(TerrainImportIssueCode.ReadFailed, TerrainAsciiGridReader.Read(new FailingStream()).Issues.Single().Code, "read error reported, not thrown");

            using var ok = new MemoryStream(Encoding.ASCII.GetBytes(CornerGrid));
            True(TerrainAsciiGridReader.Read(ok).IsSuccess, "a normal stream imports");
        });

        Add(Suite, "A-09 malformed headers and values return structured issues, never exceptions", () =>
        {
            const string h = "ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n";
            ExpectIssue("", TerrainImportIssueCode.MissingHeader, "empty input");
            ExpectIssue("nrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.MissingHeader, "missing NCOLS");
            ExpectIssue("ncols 2\nnrows 2\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.MissingHeader, "missing origin");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.MissingHeader, "half an origin pair");
            ExpectIssue("ncols 2\nncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.DuplicateHeader, "duplicate NCOLS");
            ExpectIssue("ncols 2\nNCOLS 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.DuplicateHeader, "duplicate in a different case");
            ExpectIssue("ncols 2\nfoo 1\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.UnknownHeader, "unknown header");
            ExpectIssue(h + "dx 1\n1 2\n3 4\n", TerrainImportIssueCode.UnknownHeader, "unknown header after a complete header");
            ExpectIssue("ncols abc\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.InvalidHeaderValue, "non-numeric count");
            ExpectIssue("ncols 2.5\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.InvalidHeaderValue, "fractional count");
            ExpectIssue("ncols\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n", TerrainImportIssueCode.MalformedHeader, "key with no value on its line");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize", TerrainImportIssueCode.MalformedHeader, "key at end of input");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner nan\nyllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.InvalidHeaderValue, "NaN origin");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 1e999\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.InvalidHeaderValue, "overflowing origin");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 3e8\nyllcorner 0\ncellsize 1\n1 2\n3 4\n", TerrainImportIssueCode.OriginOutOfRange, "absurd origin");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 0\n1 2\n3 4\n", TerrainImportIssueCode.InvalidHeaderValue, "zero cell size");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize -1\n1 2\n3 4\n", TerrainImportIssueCode.InvalidHeaderValue, "negative cell size");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 0.25\n1 2\n3 4\n", TerrainImportIssueCode.CellSizeOutOfRange, "cell size below the engine range");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 30\n1 2\n3 4\n", TerrainImportIssueCode.CellSizeOutOfRange, "cell size above the engine range");
            ExpectIssue("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\nnodata_value abc\n1 2\n3 4\n", TerrainImportIssueCode.InvalidHeaderValue, "bad NODATA value");
            ExpectIssue(h, TerrainImportIssueCode.TooFewValues, "header but no values");
            ExpectIssue(h + "1 2 3\n", TerrainImportIssueCode.TooFewValues, "one value short");
            ExpectIssue(h + "1 2 3 4 5\n", TerrainImportIssueCode.TooManyValues, "one value too many");
            ExpectIssue(h + "1 2 x 4\n", TerrainImportIssueCode.InvalidValue, "non-numeric value");
            ExpectIssue(h + "1 2,5 3 4\n", TerrainImportIssueCode.InvalidValue, "comma decimal is not a number in .asc");
            ExpectIssue(h + "1 nan 3 4\n", TerrainImportIssueCode.NonFiniteValue, "NaN value");
            ExpectIssue(h + "1 2 Infinity 4\n", TerrainImportIssueCode.NonFiniteValue, "infinite value");
            ExpectIssue(h + "1 2 3 1e999\n", TerrainImportIssueCode.NonFiniteValue, "overflowing value");
            ExpectIssue(h + "nan 2 3 4\n", TerrainImportIssueCode.NonFiniteValue, "NaN as the first value");
            ExpectIssue(h + "1 2 25000 4\n", TerrainImportIssueCode.ElevationOutOfRange, "elevation beyond 20 km");
            ExpectIssue("\u0000\u0001\u00FF garbage \u0007", TerrainImportIssueCode.MissingHeader, "binary garbage");

            var line = ExpectIssue(h + "1 2\n3 bad\n", TerrainImportIssueCode.InvalidValue, "line number");
            Eq(7, line.Issues.Single().Line, "issue reports the 1-based line");
            True(TerrainAsciiGridReader.ReadText("\uFEFF" + h + "1 2\r\n3 4\r\n").IsSuccess, "UTF-8 byte-order mark and CRLF line endings are accepted");
            True(TerrainAsciiGridReader.ReadText(h + "1.5e1 -2.25 +3 4E-1\n").IsSuccess, "exponents and signs are accepted");
        });

        Add(Suite, "A-10 parsing ignores the machine culture (comma-decimal culture active)", () =>
        {
            WithCommaDecimalCulture(() =>
            {
                True(1.5.ToString(CultureInfo.CurrentCulture) == "1,5", "the comma-decimal culture is really active");
                var r = TerrainAsciiGridReader.ReadText("ncols 2\nnrows 2\nxllcorner 0.5\nyllcorner 0\ncellsize 1.5\n1.25 2\n3 4\n");
                True(r.IsSuccess, "imports under a comma culture: " + Describe(r));
                BitEq(1.25, r.Grid!.GetNodeElevationM(0, 1), "1.25 read with a '.' decimal point");
                BitEq(1.25, r.Grid.OriginX, "origin 0.5 + 1.5 / 2");
                var bad = TerrainAsciiGridReader.ReadText("ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n1,25 2\n3 4\n");
                Eq(TerrainImportIssueCode.InvalidValue, bad.Issues.Single().Code, "'1,25' is still refused under a comma culture");
            });
        });

        Add(Suite, "A-11 national-grid coordinates keep full double precision", () =>
        {
            const string text = "ncols 4\nnrows 3\nxllcorner 712345.25\nyllcorner 734567.75\ncellsize 1\n" +
                                "10 11 12 13\n20 21 22 23\n30 31 32 33\n";
            var g = TerrainAsciiGridReader.ReadText(text).Grid!;
            BitEq(712345.75, g.OriginX, "easting origin exact");
            BitEq(734568.25, g.OriginZ, "northing origin exact");
            // Halfway between the two south-west nodes (30 and 31).
            ApproxEq(30.5, g.GetElevationM(712346.25, 734568.25), 1e-9, "interpolation at national-grid coordinates");
            ApproxEq(-10.0, g.GetGradient(712346.75, 734569.25).DzDz, 1e-9, "northward gradient (-10 m per m)");
        });

        Add(Suite, "A-12 whole-millimetre heights from -3 to 499.999 m import unchanged beside the tested NODATA values; a sentinel that differs by more is imported as terrain (documented limit)", () =>
        {
            // Every whole-millimetre height from -3.000 m to 499.999 m that is not the NODATA value itself, with the usual
            // sentinels, with 0, and with values inside the height range. Each must arrive bit for bit.
            const int cols = 2048, rows = 246;
            foreach (string? noData in new[] { null, "-9999", "-9999.0", "-9999.9", "-32768", "-3.4028234663852886e+38", "1.70141e38", "0", "-1", "100", "123.456", "499.999" })
            {
                double sentinel = noData is null ? -9999.0 : double.Parse(noData, CultureInfo.InvariantCulture);
                var heights = new double[cols * rows];
                var text = new StringBuilder($"ncols {cols}\nnrows {rows}\nxllcenter 0\nyllcenter 0\ncellsize 1\n" + (noData is null ? "" : "nodata_value " + noData + "\n"));
                for (int i = 0; i < heights.Length; i++)
                {
                    decimal mm = (i % 503_000 - 3000) / 1000m;
                    heights[i] = (double)mm == sentinel ? 0.5 : (double)mm;
                    text.Append(heights[i].ToString("R", CultureInfo.InvariantCulture)).Append((i + 1) % cols == 0 ? '\n' : ' ');
                }
                var r = TerrainAsciiGridReader.ReadText(text.ToString());
                True(r.IsSuccess, $"NODATA {noData ?? "(default)"}: " + Describe(r));
                Eq(0, r.NoDataCellCount, "no gaps");
                for (int i = 0; i < heights.Length; i++)
                    if (r.Grid!.GetNodeElevationM(i % cols, rows - 1 - i / cols) != heights[i]) throw new InvalidOperationException($"NODATA {noData}: height {heights[i]:R} changed");
            }

            // The same number spelled differently is still an exact gap: refused by default, filled on request.
            const string h = "ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\nnodata_value ";
            foreach (var (header, sample) in new[] { ("-9999.9", "-9999.90"), ("-9999", "-9.999e3"), ("-9999.0", "-9999"), ("0", "-0.0"), ("-3.40282347e+38", "-340282347e30") })
            {
                string text = h + header + "\n" + sample + " 8\n8 8\n";
                Eq(1, ExpectIssue(text, TerrainImportIssueCode.NoDataRefused, header + " spelled " + sample).NoDataCellCount, "one gap");
                var filled = TerrainAsciiGridReader.ReadText(text, new TerrainAsciiReadOptions { NoDataFill = TerrainNoDataFill.NearestValid });
                True(filled.IsSuccess && filled.FilledNoDataCount == 1, header + " spelled " + sample + " is filled: " + Describe(filled));
                BitEq(8.0, filled.Grid!.GetNodeElevationM(0, 1), "filled height");
            }

            // The documented limit: a different sentinel within +/-20 km cannot be told from ground. These ones show in the lowest height.
            foreach (var (header, sample) in new[] { ("-9999", "-9999.9"), ("-9999.9", "-9999"), ("-9999", "-9999.001"), ("-3.4e38", "-9999.5") })
            {
                var r = TerrainAsciiGridReader.ReadText(h + header + "\n" + sample + " 8\n8 8\n");
                True(r.IsSuccess && r.NoDataCellCount == 0, header + " against " + sample + ": " + Describe(r));
                BitEq(double.Parse(sample, CultureInfo.InvariantCulture), r.Grid!.Summarize().MinElevationM, "the false pit is the lowest elevation");
            }
            ExpectIssue(h + "-3.4e38\n-3.40282347e38 8\n8 8\n", TerrainImportIssueCode.ElevationOutOfRange, "a different sentinel beyond 20 km is still refused");
        });
    }

    internal static TerrainImportResult ExpectIssue(string text, TerrainImportIssueCode code, string what)
    {
        TerrainImportResult r;
        try
        {
            r = TerrainAsciiGridReader.ReadText(text);
        }
        catch (Exception e)
        {
            throw new InvalidOperationException($"{what}: reader threw {e.GetType().Name}: {e.Message}");
        }
        True(!r.IsSuccess && r.Grid is null, what + ": refused");
        True(r.Issues.Count > 0, what + ": has issues");
        True(r.Issues.Any(i => i.Code == code), $"{what}: expected {code}, got {Describe(r)}");
        True(r.Issues.All(i => !string.IsNullOrWhiteSpace(i.Message)), what + ": issues explain themselves");
        return r;
    }

    internal static string Describe(TerrainImportResult r) =>
        r.IsSuccess ? "success" : string.Join("; ", r.Issues.Select(i => $"{i.Code} (line {i.Line}): {i.Message}"));

    internal static void WithCommaDecimalCulture(Action body)
    {
        var previous = CultureInfo.CurrentCulture;
        // InvariantGlobalization forbids named cultures such as de-DE, so build an equivalent comma-decimal culture.
        var comma = (CultureInfo)CultureInfo.InvariantCulture.Clone();
        comma.NumberFormat.NumberDecimalSeparator = ",";
        comma.NumberFormat.NumberGroupSeparator = ".";
        comma.NumberFormat.NaNSymbol = "nicht";
        try
        {
            CultureInfo.CurrentCulture = comma;
            body();
        }
        finally
        {
            CultureInfo.CurrentCulture = previous;
        }
    }

    /// <summary>A non-seekable stream that never ends: "1 1 1 ..." forever.</summary>
    private sealed class EndlessStream : Stream
    {
        public long BytesServed { get; private set; }
        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override int Read(byte[] buffer, int offset, int count)
        {
            for (int i = 0; i < count; i++) buffer[offset + i] = (byte)((BytesServed + i) % 2 == 0 ? '1' : ' ');
            BytesServed += count;
            return count;
        }
        public override void Flush() { }
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }

    /// <summary>A seekable stream that claims 1 TiB and records any read.</summary>
    private sealed class HugeSeekableStream : Stream
    {
        public long BytesServed { get; private set; }
        public override bool CanRead => true;
        public override bool CanSeek => true;
        public override bool CanWrite => false;
        public override long Length => 1L << 40;
        public override long Position { get; set; }
        public override int Read(byte[] buffer, int offset, int count)
        {
            BytesServed += count;
            return count;
        }
        public override void Flush() { }
        public override long Seek(long offset, SeekOrigin origin) => Position = offset;
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }

    private sealed class FailingStream : Stream
    {
        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override int Read(byte[] buffer, int offset, int count) => throw new IOException("simulated read failure");
        public override void Flush() { }
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }
}
