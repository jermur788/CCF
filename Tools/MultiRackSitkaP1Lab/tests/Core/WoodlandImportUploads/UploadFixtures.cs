using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;

namespace SitkaP1.Core.WoodlandImport.Uploads.Tests;

/// <summary>Synthetic, offline fixtures built in code. No file is read from disk and nothing touches the network.</summary>
internal static class UploadFixtures
{
    public const string IrishStandCsv =
        "tree_id,species,x_m,z_m,dbh_cm,height_m,crown_radius_m,status,microhabitat_notes\n" +
        "T1,Sitka spruce,10,10,32.5,22.1,2.4,alive,\n" +
        "T2,Quercus petraea,20,30,45,18,4,alive,\"ivy, woodpecker hole\"\n" +
        "T3,Beech,35,12.5,38,20,3.5,alive,\n" +
        "T4,Picea sitchensis,40,40,12,9,1,dead,\n";

    public const string ItdGeoJson = """
        {
          "type": "FeatureCollection",
          "coordinate_units": "metres",
          "geo_origin": { "latitude_deg": 53.3, "longitude_deg": -6.75, "crs": "EPSG:2157" },
          "features": [
            { "type": "Feature", "properties": { "feature_role": "boundary" },
              "geometry": { "type": "Polygon", "coordinates": [[[0,0],[60,0],[60,60],[0,60],[0,0]]] } },
            { "type": "Feature", "id": 101, "properties": { "tree_id": "D1", "height_m": 24.2, "crown_radius_m": 2.9 },
              "geometry": { "type": "Point", "coordinates": [12.5, 14.0, 121.3] } },
            { "type": "Feature", "properties": { "tree_id": "D2", "height_m": 19.8, "crown_area_m2": 28.27 },
              "geometry": { "type": "Point", "coordinates": [30, 22] } },
            { "type": "Feature", "properties": { "tree_id": "D3", "height_m": 21, "crown_radius_m": 3.1, "dbh_cm": 31.4, "species": "Picea sitchensis" },
              "geometry": { "type": "Point", "coordinates": [44, 50] } }
          ]
        }
        """;

    public const string ItdCsv =
        "tree_id,x_m,z_m,height_m,crown_area_m2,dbh_cm,dbh_provenance,species,species_provenance,status,detection_source\n" +
        "D1,5,5,22,12.56,30,observed,Sitka spruce,observed,alive,lidR li2012\n" +
        "D2,15,8,18,9,,,,,alive,lidR li2012\n";

    public static WoodlandBoundary Square(double size)
    {
        bool ok = WoodlandBoundary.TryCreateLocal(
            [new LocalPoint2D(0, 0), new LocalPoint2D(size, 0), new LocalPoint2D(size, size), new LocalPoint2D(0, size)],
            out WoodlandBoundary? boundary,
            out _);
        if (!ok || boundary is null)
        {
            throw new InvalidOperationException("fixture boundary invalid");
        }

        return boundary;
    }

    public static byte[] Utf8(string text) => Encoding.UTF8.GetBytes(text.Replace("\r\n", "\n", StringComparison.Ordinal));

    public static WoodlandImportRequest Request(string text, WoodlandBoundary? boundary = null, ImportSourceAttribution? attribution = null) => new()
    {
        ArchiveBytes = Utf8(text),
        SurveyedBoundary = boundary,
        AttributionOverride = attribution,
    };

    public static string Sha256Hex(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();

    public static string ResultHash(WoodlandImportResult result) => WoodlandImportSerializer.ComputeResultSha256Hex(result);

    public static ImportedTreeRecord Tree(WoodlandImportResult result, string id) =>
        result.Stand!.Trees.Single(t => t.SourceTreeId == id);

    public static bool HasIssue(WoodlandImportResult result, string code) => result.Issues.Any(i => i.Code == code);

    public static string Codes(WoodlandImportResult result) => string.Join(",", result.Issues.Select(i => i.Code));

    /// <summary>Tree-list CSV with <paramref name="count"/> rows inside a 1000 m square (status blank = unknown when null).</summary>
    public static string ManyTreesCsv(int count, string? status)
    {
        var sb = new StringBuilder("tree_id,species,x_m,z_m,dbh_cm,height_m,status\n");
        for (int i = 0; i < count; i++)
        {
            sb.Append("T").Append(i.ToString("D5", System.Globalization.CultureInfo.InvariantCulture))
              .Append(",Sitka spruce,").Append(1 + (i % 100) * 9).Append(',').Append(1 + (i / 100) * 9)
              .Append(",20,15,").Append(status ?? string.Empty).Append('\n');
        }

        return sb.ToString();
    }

    // ------------------------------------------------------------------
    // Darwin Core Archive (Integrate+ / TreMs layout used by the existing importer)
    // ------------------------------------------------------------------
    public sealed record DwcTree(string OccurrenceId, string ScientificName, string Coordinates, string DbhCm, string HeightM, string Status);

    public static byte[] BuildDwcZip(IReadOnlyList<DwcTree> trees)
    {
        const string meta = """
            <?xml version="1.0" encoding="UTF-8"?>
            <archive xmlns="http://rs.tdwg.org/dwc/text/">
              <core encoding="UTF-8" fieldsTerminatedBy="\t" linesTerminatedBy="\n" fieldsEnclosedBy="" ignoreHeaderLines="1" rowType="http://rs.tdwg.org/dwc/terms/Occurrence">
                <files><location>occurrence.txt</location></files>
                <id index="0" />
                <field index="0" term="http://rs.tdwg.org/dwc/terms/occurrenceID" />
                <field index="1" term="http://rs.tdwg.org/dwc/terms/scientificName" />
                <field index="2" term="http://rs.tdwg.org/dwc/terms/verbatimCoordinates" />
                <field index="3" term="http://rs.tdwg.org/dwc/terms/countryCode" />
              </core>
              <extension encoding="UTF-8" fieldsTerminatedBy="\t" linesTerminatedBy="\n" fieldsEnclosedBy="" ignoreHeaderLines="1" rowType="http://rs.tdwg.org/dwc/terms/MeasurementOrFact">
                <files><location>measurementorfact.txt</location></files>
                <coreid index="0" />
                <field index="1" term="http://rs.tdwg.org/dwc/terms/measurementType" />
                <field index="2" term="http://rs.tdwg.org/dwc/terms/measurementRemarks" />
                <field index="3" term="http://rs.tdwg.org/dwc/terms/measurementValue" />
                <field index="4" term="http://rs.tdwg.org/dwc/terms/measurementUnit" />
                <field index="5" term="http://rs.tdwg.org/dwc/terms/measurementMethod" />
              </extension>
            </archive>
            """;

        var occ = new StringBuilder("occurrenceID\tscientificName\tverbatimCoordinates\tcountryCode\n");
        var mof = new StringBuilder("occurrenceID\tmeasurementType\tmeasurementRemarks\tmeasurementValue\tmeasurementUnit\tmeasurementMethod\n");
        foreach (DwcTree t in trees)
        {
            occ.Append(t.OccurrenceId).Append('\t').Append(t.ScientificName).Append('\t').Append(t.Coordinates).Append("\tIE\n");
            mof.Append(t.OccurrenceId).Append("\tTree diameter\tdiameter\t").Append(t.DbhCm).Append("\tcm\tfield measurement\n");
            mof.Append(t.OccurrenceId).Append("\ttree height\theight\t").Append(t.HeightM).Append("\tm\tfield measurement\n");
            mof.Append(t.OccurrenceId).Append("\tTree status (dead or living)\tstatus\t").Append(t.Status).Append("\t\tfield measurement\n");
        }

        using var ms = new MemoryStream();
        using (var zip = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
        {
            WriteEntry(zip, "meta.xml", meta);
            WriteEntry(zip, "occurrence.txt", occ.ToString());
            WriteEntry(zip, "measurementorfact.txt", mof.ToString());
        }

        return ms.ToArray();
    }

    public static byte[] TwoPlotDwcZip() => BuildDwcZip(
    [
        new("1_PlotA", "Fagus sylvatica", "10 , 10", "30", "20", "1"),
        new("2_PlotA", "Quercus petraea", "20 , 15", "41", "19", "1"),
        new("3_PlotB", "Picea sitchensis", "5 , 5", "28", "21", "1"),
    ]);

    private static void WriteEntry(ZipArchive zip, string name, string content)
    {
        ZipArchiveEntry entry = zip.CreateEntry(name, CompressionLevel.Optimal);
        entry.LastWriteTime = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
        using Stream s = entry.Open();
        byte[] bytes = Encoding.UTF8.GetBytes(content.Replace("\r\n", "\n", StringComparison.Ordinal));
        s.Write(bytes, 0, bytes.Length);
    }
}

/// <summary>
/// A stream of zero bytes that never allocates its content. Seekable mode reports <see cref="Length"/>; non-seekable
/// mode is endless and counts how many bytes were pulled from it.
/// </summary>
internal sealed class SyntheticZeroStream : Stream
{
    private readonly long _length;
    private readonly bool _seekable;
    private long _position;

    public SyntheticZeroStream(long length, bool seekable)
    {
        _length = length;
        _seekable = seekable;
    }

    public long BytesServed { get; private set; }

    public override bool CanRead => true;
    public override bool CanSeek => _seekable;
    public override bool CanWrite => false;
    public override long Length => _seekable ? _length : throw new NotSupportedException();

    public override long Position
    {
        get => _seekable ? _position : throw new NotSupportedException();
        set => throw new NotSupportedException();
    }

    public override int Read(byte[] buffer, int offset, int count)
    {
        long available = _seekable ? Math.Max(0, _length - _position) : long.MaxValue;
        int n = (int)Math.Min(count, available);
        Array.Clear(buffer, offset, n);
        _position += n;
        BytesServed += n;
        return n;
    }

    public override void Flush() { }
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
}

/// <summary>A stream whose reads always fail, to prove the service turns I/O errors into refusals.</summary>
internal sealed class FailingStream : Stream
{
    public override bool CanRead => true;
    public override bool CanSeek => false;
    public override bool CanWrite => false;
    public override long Length => throw new NotSupportedException();
    public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
    public override int Read(byte[] buffer, int offset, int count) => throw new IOException("synthetic read failure");
    public override void Flush() { }
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
}
