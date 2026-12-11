using static SitkaP1.Core.WoodlandImport.Uploads.Tests.UploadFixtures;

namespace SitkaP1.Core.WoodlandImport.Uploads.Tests;

internal static class DroneLidarItdReaderTests
{
    private const string Suite = "itd-reader";

    private static WoodlandImportResult Read(string text, WoodlandBoundary? boundary = null) =>
        new DroneLidarItdReader().Read(Request(text, boundary));

    public static void Register()
    {
        TestRunner.Add(Suite, "valid GeoJSON export: trees, boundary, geo origin and Point third ordinate kept", () =>
        {
            var (r, format, origin) = new DroneLidarItdReader().ReadWithMetadata(Request(ItdGeoJson));
            TestRunner.Eq(WoodlandUploadFormat.DroneLidarItdGeoJson, format, "format");
            TestRunner.Eq(WoodlandReadiness.InventoryOnly, r.Readiness, "readiness (no DBH/status from remote sensing); issues: " + Codes(r));
            TestRunner.Eq(3, r.Stand!.Trees.Count, "three detected trees");
            TestRunner.True(r.Stand.Boundary is not null, "boundary extracted from feature_role boundary");
            TestRunner.ApproxEq(3600.0, r.Stand.Boundary!.AreaM2, 1e-9, "boundary area");
            TestRunner.True(origin is not null && origin.LatitudeDeg == 53.3 && origin.LongitudeDeg == -6.75 && origin.CrsName == "EPSG:2157", "geo origin metadata");
            TestRunner.True(HasIssue(r, UploadIssueCodes.GeoOriginRecorded), "geo origin noted");
            ImportedTreeRecord d1 = Tree(r, "D1");
            TestRunner.ApproxEq(12.5, d1.PositionLocalM.Value.XM, 0.0, "local x unchanged");
            TestRunner.ApproxEq(14.0, d1.PositionLocalM.Value.YM, 0.0, "local z unchanged");
            TestRunner.Eq("121.3", d1.ExtraAttributes["pointThirdOrdinate"], "third ordinate kept verbatim");
            TestRunner.Eq("101", d1.ExtraAttributes["geojsonFeatureId"], "feature id kept");
            TestRunner.Eq(FieldProvenance.Observed, d1.HeightM.Provenance, "lidar height observed");
            TestRunner.Eq(DroneLidarItdReader.RemoteSensingNote, d1.HeightM.Evidence!.Note, "remote-sensing note");
            TestRunner.Record("hash", ResultHash(r));
        });

        TestRunner.Add(Suite, "valid ITD CSV export with field-verified DBH and species keeps them Observed", () =>
        {
            var (r, format, _) = new DroneLidarItdReader().ReadWithMetadata(Request(ItdCsv, Square(20)));
            TestRunner.Eq(WoodlandUploadFormat.DroneLidarItdCsv, format, "format");
            TestRunner.Eq(2, r.Stand!.Trees.Count, "trees");
            ImportedTreeRecord d1 = Tree(r, "D1");
            TestRunner.Eq(FieldProvenance.Observed, d1.DbhCm.Provenance, "declared field-verified dbh");
            TestRunner.Eq(FieldProvenance.Observed, d1.RawSpeciesName.Provenance, "declared field-verified species");
            TestRunner.Eq("lidR li2012", d1.ExtraAttributes["detectionSource"], "detection source kept");
            TestRunner.Record("hash", ResultHash(r));
        });

        TestRunner.Add(Suite, "crown_area_m2 converts to an Inferred equivalent-circle crown radius", () =>
        {
            WoodlandImportResult r = Read(ItdGeoJson);
            ImportedTreeRecord d2 = Tree(r, "D2");
            TestRunner.ApproxEq(Math.Sqrt(28.27 / Math.PI), d2.CrownRadiusM.Value, 1e-12, "sqrt(area/pi)");
            TestRunner.Eq(FieldProvenance.Inferred, d2.CrownRadiusM.Provenance, "conversion is inferred");
            TestRunner.Eq("crown_area_m2", d2.CrownRadiusM.Evidence!.SourceColumn, "source column");
            TestRunner.Eq("28.27", d2.CrownRadiusM.Evidence.RawValue, "raw area kept");
            TestRunner.True(d2.CrownRadiusM.Evidence.Note!.Contains("sqrt(crown_area_m2 / pi)", StringComparison.Ordinal), "conversion recorded");
            TestRunner.Eq(FieldProvenance.Observed, Tree(r, "D1").CrownRadiusM.Provenance, "supplied radius kept observed");
        });

        TestRunner.Add(Suite, "missing DBH and species stay Missing (nothing fabricated)", () =>
        {
            WoodlandImportResult r = Read(ItdGeoJson);
            ImportedTreeRecord d1 = Tree(r, "D1");
            TestRunner.Eq(FieldProvenance.Missing, d1.DbhCm.Provenance, "dbh missing");
            TestRunner.Eq(FieldProvenance.Missing, d1.RawSpeciesName.Provenance, "species missing");
            TestRunner.Eq(SpeciesSupportCategory.UnidentifiedSpecies, d1.SpeciesMapping.Category, "no species guessed");
            TestRunner.Eq(FieldProvenance.Missing, d1.VitalStatus.Provenance, "status not invented");
            TestRunner.Eq(FieldProvenance.Missing, d1.AgeYears.Provenance, "age not invented");
            TestRunner.True(HasIssue(r, "MissingRequiredDbh"), "missing DBH blocks admission");
        });

        TestRunner.Add(Suite, "externally inferred DBH and species are kept as Inferred with a Warning", () =>
        {
            WoodlandImportResult r = Read(ItdGeoJson);
            ImportedTreeRecord d3 = Tree(r, "D3");
            TestRunner.Eq(FieldProvenance.Inferred, d3.DbhCm.Provenance, "dbh inferred by default");
            TestRunner.ApproxEq(31.4, d3.DbhCm.Value, 0.0, "dbh value verbatim");
            TestRunner.Eq(FieldProvenance.Inferred, d3.RawSpeciesName.Provenance, "species inferred by default");
            TestRunner.Eq("sitka-spruce", d3.SpeciesMapping.CanonicalSpeciesId, "species mapped exactly");
            TestRunner.True(r.Issues.Any(i => i.Code == UploadIssueCodes.InferredMeasurementsPresent && i.Severity == IssueSeverity.Warning), "inferred warning");
        });

        TestRunner.Add(Suite, "GeoJSON without a boundary feature is InventoryOnly; request boundary is accepted; both is refused", () =>
        {
            string noBoundary = ItdGeoJson.Replace("\r\n", "\n", StringComparison.Ordinal).Replace(
                "{ \"type\": \"Feature\", \"properties\": { \"feature_role\": \"boundary\" },\n      \"geometry\": { \"type\": \"Polygon\", \"coordinates\": [[[0,0],[60,0],[60,60],[0,60],[0,0]]] } },",
                string.Empty, StringComparison.Ordinal);
            TestRunner.True(!noBoundary.Contains("\"boundary\"", StringComparison.Ordinal), "fixture edit applied");
            WoodlandImportResult r = Read(noBoundary);
            TestRunner.Eq(WoodlandReadiness.InventoryOnly, r.Readiness, "readiness");
            TestRunner.True(r.Stand!.Boundary is null && HasIssue(r, "BoundaryMissing"), "boundary missing blocker");
            TestRunner.Eq(3, r.Stand.Trees.Count, "trees retained");

            WoodlandImportResult supplied = Read(noBoundary, Square(60));
            TestRunner.True(supplied.Stand!.Boundary is not null, "request boundary used");

            WoodlandImportResult both = Read(ItdGeoJson, Square(60));
            TestRunner.True(HasIssue(both, UploadIssueCodes.AmbiguousBoundarySource), "two boundary sources refused");
        });

        TestRunner.Add(Suite, "remote-sensing understorey and canopy-provenance caveats are recorded", () =>
        {
            foreach (string text in new[] { ItdGeoJson, ItdCsv })
            {
                WoodlandImportResult r = Read(text);
                ImportValidationIssue under = r.Issues.Single(i => i.Code == UploadIssueCodes.RemoteSensingUnderstoreyOmission);
                TestRunner.Eq(IssueSeverity.Warning, under.Severity, "understorey warning");
                TestRunner.True(under.Message.Contains("understorey", StringComparison.Ordinal), "plain English");
                TestRunner.True(HasIssue(r, UploadIssueCodes.RemoteSensedCanopyProvenance), "canopy provenance");
            }
        });

        TestRunner.Add(Suite, "LAS/LAZ point clouds are refused by magic bytes", () =>
        {
            byte[] las = new byte[64];
            "LASF"u8.CopyTo(las);
            WoodlandImportResult r = new DroneLidarItdReader().Read(new WoodlandImportRequest { ArchiveBytes = las });
            TestRunner.Eq(WoodlandReadiness.Refused, r.Readiness, "refused");
            TestRunner.True(HasIssue(r, UploadIssueCodes.PointCloudNotSupported), "point cloud code");
        });

        TestRunner.Add(Suite, "geographic or undeclared GeoJSON coordinates are refused", () =>
        {
            string geographic = ItdGeoJson.Replace("\"coordinate_units\": \"metres\",",
                "\"crs\": { \"type\": \"name\", \"properties\": { \"name\": \"urn:ogc:def:crs:OGC:1.3:CRS84\" } },", StringComparison.Ordinal);
            TestRunner.True(HasIssue(Read(geographic), UploadIssueCodes.GeographicCoordinatesNotSupported), "CRS84 refused");

            string projected = ItdGeoJson.Replace("\"coordinate_units\": \"metres\",",
                "\"crs\": { \"type\": \"name\", \"properties\": { \"name\": \"urn:ogc:def:crs:EPSG::2157\" } },", StringComparison.Ordinal);
            TestRunner.True(Read(projected).Readiness != WoodlandReadiness.Refused, "projected metre CRS accepted");

            string undeclared = ItdGeoJson.Replace("\"coordinate_units\": \"metres\",", string.Empty, StringComparison.Ordinal);
            TestRunner.True(HasIssue(Read(undeclared), UploadIssueCodes.CoordinateUnitsUndeclared), "undeclared refused");
        });

        TestRunner.Add(Suite, "malformed GeoJSON, polygon trees, duplicate properties and second boundary are refused", () =>
        {
            TestRunner.True(HasIssue(Read("{ \"type\": \"FeatureCollection\", "), UploadIssueCodes.MalformedGeoJson), "truncated");
            TestRunner.True(HasIssue(Read("{ \"type\": \"Feature\" }"), UploadIssueCodes.MalformedGeoJson), "not a collection");

            const string head = "{ \"type\": \"FeatureCollection\", \"coordinate_units\": \"m\", \"features\": [";
            string polygonTree = head + "{ \"type\": \"Feature\", \"properties\": { \"tree_id\": \"P\" }, \"geometry\": { \"type\": \"Polygon\", \"coordinates\": [[[0,0],[1,0],[1,1],[0,0]]] } }] }";
            TestRunner.True(HasIssue(Read(polygonTree), UploadIssueCodes.UnsupportedGeometry), "polygon tree");

            string dupProp = head + "{ \"type\": \"Feature\", \"properties\": { \"tree_id\": \"A\", \"Height_M\": 3, \"height_m\": 4 }, \"geometry\": { \"type\": \"Point\", \"coordinates\": [1,1] } }] }";
            TestRunner.True(HasIssue(Read(dupProp), UploadIssueCodes.DuplicateProperty), "case-insensitive duplicate property");

            string boundary = "{ \"type\": \"Feature\", \"properties\": { \"feature_role\": \"boundary\" }, \"geometry\": { \"type\": \"Polygon\", \"coordinates\": [[[0,0],[9,0],[9,9],[0,9],[0,0]]] } }";
            string twoBoundaries = head + boundary + "," + boundary + "] }";
            TestRunner.True(HasIssue(Read(twoBoundaries), UploadIssueCodes.MultipleBoundaryFeatures), "two boundaries");

            string nanCoord = head + "{ \"type\": \"Feature\", \"properties\": { \"tree_id\": \"A\" }, \"geometry\": { \"type\": \"Point\", \"coordinates\": [\"x\",1] } }] }";
            TestRunner.True(HasIssue(Read(nanCoord), UploadIssueCodes.InvalidNumericValue), "non-numeric coordinate");
        });

        TestRunner.Add(Suite, "simulated provenance declared by an export is refused at Year 0", () =>
        {
            WoodlandImportResult r = Read("tree_id,x_m,z_m,height_m,dbh_cm,dbh_provenance\nA,1,1,20,30,simulated\n");
            TestRunner.Eq(WoodlandReadiness.Refused, r.Readiness, "readiness");
            TestRunner.True(HasIssue(r, "SimulatedFieldAtYearZero"), "simulated refused");
        });

        TestRunner.Add(Suite, "reading the same export twice gives byte-identical results", () =>
        {
            string a = ResultHash(Read(ItdGeoJson));
            string b = ResultHash(Read(ItdGeoJson));
            TestRunner.Eq(a, b, "deterministic");
            TestRunner.Record("hash", a);
        });
    }
}
