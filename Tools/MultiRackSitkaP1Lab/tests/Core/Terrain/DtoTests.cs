using System.Text;
using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

internal static class DtoTests
{
    private const string Suite = "dto";

    private const string Valid = "{\"format\":\"ccf-terrain-grid-v1\",\"originX\":0,\"originZ\":0,\"cellSizeM\":2.5,\"cols\":2,\"rows\":2,\"elevationsM\":[0,1,2,3]}";

    internal static void Register()
    {
        Add(Suite, "J-01 JSON round trip is bit-exact for awkward doubles, origins and generated presets", () =>
        {
            double[] awkward = { 0.1, 1.0 / 3.0, Math.PI, -12.345678901234567, 5e-324, 1e-300, -19999.999999999996, 2.0 / 3.0, 0.0, 1e-5, 12345.6789 };
            var grid = TerrainElevationGrid.Create(712345.123456789, -0.1, 0.7, 11, 1 + 1, awkward.Concat(awkward.Reverse()).ToArray());
            AssertRoundTrip(grid, "awkward values");
            foreach (var preset in Enum.GetValues<TerrainPreset>())
                AssertRoundTrip(TerrainGenerator.Generate(preset, 40.0, 30.0, seed: 42), preset.ToString());

            var dto = TerrainGridDto.FromGrid(grid);
            Eq(grid.Cols, dto.Cols, "DTO cols");
            Eq(grid.ElevationsM.Count, dto.ElevationsM.Count, "DTO values");
            True((object)dto.ElevationsM is not IList<double> && (object)dto.ElevationsM is not System.Collections.ICollection, "DTO values are read-only");
            True(ReferenceEquals(grid, dto.Grid), "the DTO describes the same immutable grid");
        });

        Add(Suite, "J-02 strict parsing refuses unknown, duplicate and missing members, wrong types, counts and ranges", () =>
        {
            True(TerrainGridDto.ParseJson(Valid).IsSuccess, "the reference document parses");
            Expect(Valid.Replace("\"rows\":2,", "\"rows\":2,\"colour\":1,"), TerrainImportIssueCode.UnknownMember, "unknown member");
            Expect(Valid.Replace("\"rows\":2,", "\"rows\":2,\"cols\":2,"), TerrainImportIssueCode.DuplicateMember, "duplicate member");
            Expect(Valid.Replace("\"originZ\":0,", ""), TerrainImportIssueCode.MissingMember, "missing member");
            Expect(Valid.Replace("\"Format\"", "\"format\"").Replace("\"format\"", "\"Format\""), TerrainImportIssueCode.UnknownMember, "member names are case-sensitive");
            Expect(Valid.Replace("ccf-terrain-grid-v1", "ccf-terrain-grid-v2"), TerrainImportIssueCode.WrongFormat, "wrong format version");
            Expect(Valid.Replace("[0,1,2,3]", "[0,1,2]"), TerrainImportIssueCode.WrongValueCount, "too few elevations");
            Expect(Valid.Replace("[0,1,2,3]", "[0,1,2,3,4]"), TerrainImportIssueCode.WrongValueCount, "too many elevations");
            Expect(Valid.Replace("[0,1,2,3]", "[0,1,\"2\",3]"), TerrainImportIssueCode.InvalidValue, "string elevation");
            Expect(Valid.Replace("[0,1,2,3]", "[0,1,[2],3]"), TerrainImportIssueCode.InvalidValue, "nested array");
            Expect(Valid.Replace("[0,1,2,3]", "[0,1,1e999,3]"), TerrainImportIssueCode.NonFiniteValue, "overflowing elevation");
            Expect(Valid.Replace("[0,1,2,3]", "[0,1,NaN,3]"), TerrainImportIssueCode.MalformedJson, "NaN literal");
            Expect(Valid.Replace("[0,1,2,3]", "[0,1,20001,3]"), TerrainImportIssueCode.ElevationOutOfRange, "elevation beyond 20 km");
            Expect(Valid.Replace("\"cols\":2", "\"cols\":2.0"), TerrainImportIssueCode.InvalidValue, "fractional count");
            Expect(Valid.Replace("\"cols\":2", "\"cols\":\"2\""), TerrainImportIssueCode.InvalidValue, "string count");
            Expect(Valid.Replace("\"cellSizeM\":2.5", "\"cellSizeM\":0.1"), TerrainImportIssueCode.CellSizeOutOfRange, "cell size too small");
            Expect(Valid.Replace("\"cellSizeM\":2.5", "\"cellSizeM\":null"), TerrainImportIssueCode.InvalidValue, "null cell size");
            Expect(Valid.Replace("\"cols\":2,\"rows\":2", "\"cols\":1,\"rows\":4"), TerrainImportIssueCode.GridTooSmall, "one column");
            Expect(Valid.Replace("\"cols\":2,\"rows\":2", "\"cols\":4096,\"rows\":1"), TerrainImportIssueCode.GridTooSmall, "one row");
            Expect(Valid.Replace("\"cols\":2,\"rows\":2", "\"cols\":4096,\"rows\":2"), TerrainImportIssueCode.GridTooLarge, "too many columns");
            Expect(Valid.Replace("\"originX\":0", "\"originX\":1e9"), TerrainImportIssueCode.OriginOutOfRange, "absurd origin");
            Expect(Valid.Replace("\"format\":\"ccf-terrain-grid-v1\"", "\"format\":1"), TerrainImportIssueCode.WrongFormat, "non-string format");
            Expect(Valid + "x", TerrainImportIssueCode.MalformedJson, "trailing content");
            Expect(Valid + "{}", TerrainImportIssueCode.MalformedJson, "second object");
            Expect(Valid.Replace("[0,1,2,3]", "[0,1,2,3,]"), TerrainImportIssueCode.MalformedJson, "trailing comma");
            Expect("/* c */" + Valid, TerrainImportIssueCode.MalformedJson, "comment");
            Expect(Valid[..40], TerrainImportIssueCode.MalformedJson, "truncated");
            Expect("[1,2]", TerrainImportIssueCode.MalformedJson, "not an object");
            Expect("", TerrainImportIssueCode.MalformedJson, "empty");
            True(TerrainGridDto.ParseJson("  \n" + Valid + "\n  ").IsSuccess, "surrounding whitespace is fine");

            var negZero = TerrainGridDto.ParseJson(Valid.Replace("[0,1,2,3]", "[-0,1,2,3]"));
            BitEq(0.0, negZero.Grid!.GetNodeElevationM(0, 0), "-0 is stored as +0");

            Eq(TerrainImportIssueCode.InputTooLarge, TerrainGridDto.ParseJson(new byte[32 * 1024 * 1024 + 1]).Issues.Single().Code, "over 32 MiB refused");
            Eq(TerrainImportIssueCode.MalformedJson, TerrainGridDto.ParseJson(new byte[] { 0xFF, 0xFE, 0x00 }).Issues.Single().Code, "binary refused");
        });

        Add(Suite, "J-03 JSON output and input ignore the machine culture (comma-decimal culture active)", () =>
        {
            var grid = TerrainElevationGrid.Create(0.5, 1.25, 2.5, 2, 2, new[] { 1.5, -2.75, 1e-7, 12345.5 });
            string expected = TerrainGridDto.FromGrid(grid).ToJson();
            AsciiReaderTests.WithCommaDecimalCulture(() =>
            {
                string json = TerrainGridDto.FromGrid(grid).ToJson();
                Eq(expected, json, "same text under a comma culture");
                True(json.Contains("1.5") && !json.Contains("1,5"), "decimal point, not comma");
                var back = TerrainGridDto.ParseJson(json);
                Eq(grid.ComputeDeterministicHash(), back.Grid!.ComputeDeterministicHash(), "round trip under a comma culture");
            });
            Eq("{\"format\":\"ccf-terrain-grid-v1\",\"originX\":0.5,\"originZ\":1.25,\"cellSizeM\":2.5,\"cols\":2,\"rows\":2,\"elevationsM\":[1.5,-2.75,1E-07,12345.5]}",
                expected, "exact canonical text");
        });
    }

    private static void AssertRoundTrip(TerrainElevationGrid grid, string what)
    {
        string json = TerrainGridDto.FromGrid(grid).ToJson();
        var parsed = TerrainGridDto.ParseJson(json);
        True(parsed.IsSuccess, what + ": parses: " + AsciiReaderTests.Describe(parsed));
        var back = parsed.Grid!;
        BitEq(grid.OriginX, back.OriginX, what + " origin x");
        BitEq(grid.OriginZ, back.OriginZ, what + " origin z");
        BitEq(grid.CellSizeM, back.CellSizeM, what + " cell size");
        Eq(grid.Cols, back.Cols, what + " cols");
        Eq(grid.Rows, back.Rows, what + " rows");
        for (int i = 0; i < grid.ElevationsM.Count; i++) BitEq(grid.ElevationsM[i], back.ElevationsM[i], what + " sample " + i);
        Eq(grid.ComputeDeterministicHash(), back.ComputeDeterministicHash(), what + " hash");
        Eq(json, TerrainGridDto.FromGrid(back).ToJson(), what + " text is stable");
        using var stream = new MemoryStream(Encoding.UTF8.GetBytes(json));
        Eq(grid.ComputeDeterministicHash(), TerrainGridDto.ParseJson(stream).Grid!.ComputeDeterministicHash(), what + " via stream");
    }

    private static void Expect(string json, TerrainImportIssueCode code, string what)
    {
        TerrainImportResult r;
        try
        {
            r = TerrainGridDto.ParseJson(json);
        }
        catch (Exception e)
        {
            throw new InvalidOperationException($"{what}: parser threw {e.GetType().Name}: {e.Message}");
        }
        True(!r.IsSuccess && r.Grid is null, what + ": refused");
        True(r.Issues.Any(i => i.Code == code), $"{what}: expected {code}, got {AsciiReaderTests.Describe(r)}");
    }
}
