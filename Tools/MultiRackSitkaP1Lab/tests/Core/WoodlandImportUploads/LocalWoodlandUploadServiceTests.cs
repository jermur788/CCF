using SitkaP1.Core.WoodlandImport.Inspection;
using static SitkaP1.Core.WoodlandImport.Uploads.Tests.UploadFixtures;

namespace SitkaP1.Core.WoodlandImport.Uploads.Tests;

internal static class LocalWoodlandUploadServiceTests
{
    private const string Suite = "upload-service";
    private const long SixtyFourMiB = 67_108_864L;

    private static LocalWoodlandUploadResult Upload(byte[] bytes, string fileName, LocalWoodlandUploadChoices? choices = null, WoodlandImportOptions? options = null) =>
        new LocalWoodlandUploadService().Upload(new MemoryStream(bytes, writable: false), fileName, options, choices);

    private static void RecordUpload(LocalWoodlandUploadResult u)
    {
        TestRunner.Record("format", u.Format.ToString());
        TestRunner.Record("readiness", u.Readiness.ToString());
        TestRunner.Record("sha", u.StreamSha256 ?? "<none>");
        TestRunner.Record("result", ResultHash(u.ImportResult));
        TestRunner.Record("inspection", WoodlandInspectionSerializer.ComputeSha256Hex(u.Inspection));
    }

    public static void Register()
    {
        TestRunner.Add(Suite, "format auto-detection for tree list, ITD GeoJSON, ITD CSV and Darwin Core zip", () =>
        {
            var cases = new (byte[] Bytes, string Name, WoodlandUploadFormat Expected)[]
            {
                (Utf8(IrishStandCsv), "stand.csv", WoodlandUploadFormat.GenericTreeListCsv),
                (Utf8(ItdGeoJson), "trees.geojson", WoodlandUploadFormat.DroneLidarItdGeoJson),
                (Utf8(ItdCsv), "itd.csv", WoodlandUploadFormat.DroneLidarItdCsv),
                (BuildDwcZip([new("1_PlotA", "Fagus sylvatica", "10 , 10", "30", "20", "1")]), "plot.zip", WoodlandUploadFormat.IntegrateMarteloscopeZip),
            };

            foreach (var c in cases)
            {
                LocalWoodlandUploadResult u = Upload(c.Bytes, c.Name);
                TestRunner.Eq(c.Expected, u.Format, c.Name);
                TestRunner.True(u.Readiness != WoodlandReadiness.Refused, c.Name + " not refused: " + Codes(u.ImportResult));
                RecordUpload(u);
            }
        });

        TestRunner.Add(Suite, "a 15 MiB comma-only header is refused promptly with bounded allocations", () =>
        {
            byte[] bytes = new byte[15 * 1024 * 1024];
            Array.Fill(bytes, (byte)',');
            long before = GC.GetAllocatedBytesForCurrentThread();
            var timer = System.Diagnostics.Stopwatch.StartNew();
            LocalWoodlandUploadResult result = Upload(bytes, "commas.csv");
            timer.Stop();
            long allocated = GC.GetAllocatedBytesForCurrentThread() - before;
            Console.WriteLine($"Comma-only upload: {bytes.Length} bytes, {timer.Elapsed.TotalMilliseconds:F1} ms, {allocated} bytes allocated");
            TestRunner.Eq(WoodlandReadiness.Refused, result.Readiness, "refused");
            TestRunner.True(HasIssue(result.ImportResult, UploadIssueCodes.MalformedDelimitedText), "typed width refusal");
            TestRunner.True(timer.Elapsed < TimeSpan.FromSeconds(2), "refusal took too long");
            TestRunner.True(allocated < 80L * 1024 * 1024, "excessive parser allocation");
        });

        TestRunner.Add(Suite, "wide survey retains extra attributes and quoted delimiters", () =>
        {
            string columns = string.Join(",", Enumerable.Range(1, 125).Select(n => $"survey_note_{n}"));
            string values = string.Join(",", Enumerable.Repeat("\"oak, beech\"", 125));
            var survey = Upload(Utf8($"tree_id,x_m,z_m,{columns}\nA,1,1,{values}\n"), "survey.csv");
            TestRunner.True(survey.Readiness != WoodlandReadiness.Refused, Codes(survey.ImportResult));
            TestRunner.Eq("oak, beech", Tree(survey.ImportResult, "A").ExtraAttributes["upload:survey_note_125"], "last column");
        });

        TestRunner.Add(Suite, "header and record widths are checked before parsing the remaining fields", () =>
        {
            foreach (char separator in new[] { ',', '\t' })
            {
                string columns = string.Join(separator, Enumerable.Range(1, 512).Select(n => $"col_{n}"));
                var issues = new List<ImportValidationIssue>();
                TestRunner.True(DelimitedTextParser.TryParse(columns, 1, issues, out _), "512 columns allowed");
                var tooWide = Upload(Utf8(columns + separator + "extra"), "survey.csv");
                TestRunner.True(HasIssue(tooWide.ImportResult, UploadIssueCodes.MalformedDelimitedText), "513 columns refused");
                string row = $"tree_id{separator}x_m{separator}z_m\nA{separator}1{separator}1{separator}\"unclosed";
                TestRunner.True(HasIssue(Upload(Utf8(row), "long.csv").ImportResult, UploadIssueCodes.RowFieldCountMismatch), "extra field");
            }
            var invalid = Upload(Utf8("tree_id,x_m,x_m\n\"unclosed"), "duplicate.csv");
            TestRunner.True(HasIssue(invalid.ImportResult, UploadIssueCodes.DuplicateColumn), "invalid header precedes bad data");
        });

        TestRunner.Add(Suite, "declared format must agree with content; an ITD CSV without marker columns can be declared", () =>
        {
            const string plainItd = "tree_id,x_m,z_m,height_m,crown_radius_m\nD1,1,1,20,2\n";
            TestRunner.Eq(WoodlandUploadFormat.GenericTreeListCsv, Upload(Utf8(plainItd), "a.csv").Format, "auto = tree list");
            LocalWoodlandUploadResult declared = Upload(Utf8(plainItd), "a.csv", new LocalWoodlandUploadChoices { DeclaredFormat = WoodlandUploadFormat.DroneLidarItdCsv });
            TestRunner.Eq(WoodlandUploadFormat.DroneLidarItdCsv, declared.Format, "declared ITD");
            TestRunner.True(HasIssue(declared.ImportResult, UploadIssueCodes.RemoteSensingUnderstoreyOmission), "ITD caveat applied");

            LocalWoodlandUploadResult mismatch = Upload(Utf8(IrishStandCsv), "a.csv", new LocalWoodlandUploadChoices { DeclaredFormat = WoodlandUploadFormat.DroneLidarItdGeoJson });
            TestRunner.True(HasIssue(mismatch.ImportResult, UploadIssueCodes.DeclaredFormatMismatch), "mismatch refused");
        });

        TestRunner.Add(Suite, "stream SHA-256 is authoritative and equals an independent hash", () =>
        {
            byte[] bytes = Utf8(IrishStandCsv);
            LocalWoodlandUploadResult u = Upload(bytes, "stand.csv", new LocalWoodlandUploadChoices { SurveyedBoundary = Square(50) });
            string expected = Sha256Hex(bytes);
            TestRunner.Eq(expected, u.StreamSha256, "stream hash");
            TestRunner.Eq(expected, u.ImportResult.Stand!.Attribution.ArchiveSha256, "stand carries the same hash");
            TestRunner.Eq("Local upload: stand.csv", u.ImportResult.Stand.Attribution.DatasetTitle, "attribution names the file only");

            byte[] zip = TwoPlotDwcZip();
            LocalWoodlandUploadResult z = Upload(zip, "plots.zip", new LocalWoodlandUploadChoices { TargetPlotId = "PlotA" });
            TestRunner.Eq(Sha256Hex(zip), z.StreamSha256, "zip stream hash");
            TestRunner.Eq(Sha256Hex(zip), z.ImportResult.Stand!.Attribution.ArchiveSha256, "zip stand hash");
            TestRunner.Record("sha", expected);
        });

        TestRunner.Add(Suite, "a caller cannot override the hash: a false declared hash is refused, a true one is only verified", () =>
        {
            const string fake = "0000000000000000000000000000000000000000000000000000000000000000";
            var attribution = new ImportSourceAttribution
            {
                DatasetTitle = "x", Publisher = "x", Licence = "x", Citation = "x", ArchiveSha256 = fake,
            };
            WoodlandImportResult forged = new GenericTreeListCsvReader().Read(Request(IrishStandCsv, Square(50), attribution));
            TestRunner.Eq(WoodlandReadiness.Refused, forged.Readiness, "forged hash refused");
            TestRunner.True(HasIssue(forged, "ArchiveSha256Mismatch"), "mismatch code");

            byte[] itdBytes = Utf8(ItdCsv);
            string real = Sha256Hex(itdBytes);
            WoodlandImportResult verified = new DroneLidarItdReader().Read(new WoodlandImportRequest
            {
                ArchiveBytes = itdBytes,
                AttributionOverride = attribution with { ArchiveSha256 = null, DeclaredArchiveSha256 = real.ToUpperInvariant() },
            });
            TestRunner.True(verified.Stand is not null, "matching declared hash accepted: " + Codes(verified));
            TestRunner.Eq(real, verified.Stand!.Attribution.ArchiveSha256, "stored hash is the computed hash");
            TestRunner.Eq(real, verified.Stand.Attribution.DeclaredArchiveSha256, "declared hash verified and normalised");
        });

        TestRunner.Add(Suite, "over 64 MiB is refused: seekable stream before reading, endless stream after cap + 1 bytes", () =>
        {
            var seekable = new SyntheticZeroStream(SixtyFourMiB + 1, seekable: true);
            LocalWoodlandUploadResult a = new LocalWoodlandUploadService().Upload(seekable, "big.csv");
            TestRunner.True(HasIssue(a.ImportResult, UploadIssueCodes.UploadTooLarge), "seekable refused");
            TestRunner.Eq(0L, seekable.BytesServed, "nothing read from seekable stream");

            var endless = new SyntheticZeroStream(0, seekable: false);
            LocalWoodlandUploadResult b = new LocalWoodlandUploadService().Upload(endless, "big.csv");
            TestRunner.True(HasIssue(b.ImportResult, UploadIssueCodes.UploadTooLarge), "endless refused");
            TestRunner.Eq(SixtyFourMiB + 1, endless.BytesServed, "read exactly cap + 1 bytes");
            TestRunner.Eq(SixtyFourMiB + 1, b.BytesRead, "reported bytes");
            TestRunner.True(b.StreamSha256 is null && b.ImportResult.Stand is null, "no hash or stand for oversized input");

            var exact = new SyntheticZeroStream(1024, seekable: true);
            LocalWoodlandUploadResult c = new LocalWoodlandUploadService().Upload(exact, "zeros.csv", new WoodlandImportOptions { MaxUncompressedBytes = 1024 });
            TestRunner.True(!HasIssue(c.ImportResult, UploadIssueCodes.UploadTooLarge), "exactly at cap is not oversized");
            TestRunner.True(HasIssue(c.ImportResult, UploadIssueCodes.UploadBinaryUnsupported), "zeros are binary");
        });

        TestRunner.Add(Suite, "more than 3000 living stems is refused (unknown status counts as living)", () =>
        {
            LocalWoodlandUploadResult alive = Upload(Utf8(ManyTreesCsv(3001, "alive")), "many.csv");
            TestRunner.True(HasIssue(alive.ImportResult, "CapLivingStemsExceeded"), "3001 alive refused");
            TestRunner.True(alive.Inspection.Stand is null, "no stand in inspection");

            LocalWoodlandUploadResult unknown = Upload(Utf8(ManyTreesCsv(3001, null)), "many.csv");
            TestRunner.True(HasIssue(unknown.ImportResult, "CapLivingStemsExceeded"), "3001 unknown refused");

            LocalWoodlandUploadResult atCap = Upload(Utf8(ManyTreesCsv(3000, "alive")), "many.csv");
            TestRunner.True(!HasIssue(atCap.ImportResult, "CapLivingStemsExceeded"), "3000 allowed");
            TestRunner.Eq(3000, atCap.ImportResult.Stand!.Trees.Count, "all kept");

            LocalWoodlandUploadResult loosened = Upload(Utf8(ManyTreesCsv(3001, "alive")), "many.csv",
                options: new WoodlandImportOptions { MaxLivingStems = 100_000, MaxTotalRecords = 1_000_000 });
            TestRunner.True(HasIssue(loosened.ImportResult, "CapLivingStemsExceeded"), "caller cannot loosen caps");
            RecordUpload(atCap);
        });

        TestRunner.Add(Suite, "multi-plot Darwin Core zip lists plots and requires a choice; never merges", () =>
        {
            byte[] zip = TwoPlotDwcZip();
            TestRunner.Eq("PlotA,PlotB", string.Join(",", LocalWoodlandUploadService.DiscoverPlotIds(zip)), "discovery");

            LocalWoodlandUploadResult none = Upload(zip, "plots.zip");
            TestRunner.True(none.RequiresPlotSelection, "selection required");
            TestRunner.Eq("PlotA,PlotB", string.Join(",", none.AvailablePlotIds), "plots listed");
            TestRunner.Eq(WoodlandReadiness.Refused, none.Readiness, "refused until chosen");
            TestRunner.True(HasIssue(none.ImportResult, UploadIssueCodes.PlotSelectionRequired) && none.ImportResult.Stand is null, "no merged stand");

            LocalWoodlandUploadResult a = Upload(zip, "plots.zip", new LocalWoodlandUploadChoices { TargetPlotId = "PlotA" });
            TestRunner.Eq(2, a.ImportResult.Stand!.Trees.Count, "only PlotA trees: " + Codes(a.ImportResult));
            TestRunner.True(a.ImportResult.Stand.Trees.All(t => t.SourceTreeId.EndsWith("_PlotA", StringComparison.Ordinal)), "no PlotB tree");
            TestRunner.Eq("PlotA,PlotB", string.Join(",", a.AvailablePlotIds), "list still reported");

            LocalWoodlandUploadResult missing = Upload(zip, "plots.zip", new LocalWoodlandUploadChoices { TargetPlotId = "PlotZ" });
            TestRunner.True(HasIssue(missing.ImportResult, "TargetPlotNotFound"), "unknown plot refused");
            RecordUpload(a);
        });

        TestRunner.Add(Suite, "clean Year-0 inspection handoff for candidate, InventoryOnly and refused uploads", () =>
        {
            LocalWoodlandUploadResult candidate = Upload(Utf8(IrishStandCsv), "stand.csv", new LocalWoodlandUploadChoices { SurveyedBoundary = Square(50) });
            WoodlandInspectionView v = candidate.Inspection;
            TestRunner.Eq(WoodlandReadiness.CandidateForSimulationIntegration, v.Readiness, "candidate view");
            TestRunner.True(v.CanAdvanceTime, "candidate can advance time");
            TestRunner.Eq(4, v.ObservedYear0.Trees.Count, "all trees projected");
            TestRunner.Eq(0, v.ProvenanceBoundary.SimulatedValueCount, "no simulated values");
            TestRunner.True(!v.ProvenanceBoundary.SimulatedFutureAvailable, "no future shown");
            TestRunner.Eq(candidate.StreamSha256, v.Attribution!.ArchiveSha256, "inspection shows the stream hash");
            TestRunner.Eq(WoodlandInspectionSerializer.ComputeSha256Hex(v), WoodlandInspectionSerializer.ComputeSha256Hex(WoodlandInspectionProjector.Project(candidate.ImportResult)), "same as projector");

            LocalWoodlandUploadResult itd = Upload(Utf8(ItdGeoJson), "trees.geojson");
            TestRunner.True(!itd.Inspection.CanAdvanceTime, "InventoryOnly cannot advance");
            TestRunner.True(itd.Inspection.Notes.Any(n => n.Code == UploadIssueCodes.RemoteSensingUnderstoreyOmission), "caveat in inspection notes");
            TestRunner.True(itd.Inspection.BlockerChecklist.Any(b => b.Code == "MissingRequiredDbh"), "blocker listed");
            TestRunner.True(itd.GeoOrigin is not null, "geo origin surfaced");

            LocalWoodlandUploadResult refused = Upload(Utf8("tree_id,x_m,z_m\nA,1,1\nA,2,2\n"), "dup.csv");
            TestRunner.True(refused.Inspection.Stand is null && refused.Inspection.ObservedYear0.Trees.Count == 0, "refused view has no stand");
            TestRunner.True(refused.Inspection.BlockerChecklist.Any(b => b.Code == "DuplicateSourceTreeId"), "refusal listed");
            RecordUpload(candidate);
            RecordUpload(itd);
        });

        TestRunner.Add(Suite, "empty, missing, binary, non-UTF-8, point-cloud, unsupported and failing inputs are typed refusals", () =>
        {
            var service = new LocalWoodlandUploadService();
            TestRunner.True(HasIssue(service.Upload(null, "a.csv").ImportResult, UploadIssueCodes.UploadStreamMissing), "null stream");
            TestRunner.True(HasIssue(Upload(Array.Empty<byte>(), "a.csv").ImportResult, UploadIssueCodes.UploadEmpty), "empty");
            TestRunner.True(HasIssue(Upload([1, 2, 0, 4, 5], "a.csv").ImportResult, UploadIssueCodes.UploadBinaryUnsupported), "binary");
            TestRunner.True(HasIssue(Upload([0x74, 0xC3, 0x28, 0x0A], "a.csv").ImportResult, UploadIssueCodes.UploadNotUtf8), "invalid utf-8");
            TestRunner.True(HasIssue(Upload(Utf8(IrishStandCsv), "cloud.laz").ImportResult, UploadIssueCodes.PointCloudNotSupported), ".laz name");
            TestRunner.True(HasIssue(Upload(Utf8(IrishStandCsv), "cloud.las").ImportResult, UploadIssueCodes.PointCloudNotSupported), ".las name");
            byte[] las = new byte[32];
            "LASF"u8.CopyTo(las);
            TestRunner.True(HasIssue(Upload(las, "renamed.csv").ImportResult, UploadIssueCodes.PointCloudNotSupported), "LASF magic");
            TestRunner.True(HasIssue(Upload(Utf8(IrishStandCsv), "stand.xlsx").ImportResult, UploadIssueCodes.UploadFormatUnrecognised), "unsupported extension");
            TestRunner.True(HasIssue(Upload(Utf8(IrishStandCsv), "stand.zip").ImportResult, UploadIssueCodes.UploadFormatUnrecognised), "extension/content mismatch");
            TestRunner.True(HasIssue(Upload(Utf8("[1,2]"), "a.json").ImportResult, UploadIssueCodes.UploadFormatUnrecognised), "json array");
            TestRunner.True(HasIssue(Upload([0x50, 0x4B, 0x03, 0x04, 9, 9, 9], "a.zip").ImportResult, "ArchiveMalformedZip"), "corrupt zip");
            TestRunner.True(HasIssue(service.Upload(new FailingStream(), "a.csv").ImportResult, UploadIssueCodes.UploadReadFailed), "failing stream");
            TestRunner.True(HasIssue(Upload(Utf8(IrishStandCsv), "a.csv", options: new WoodlandImportOptions { MaxTotalRecords = 0 }).ImportResult, UploadIssueCodes.InvalidImportOptions), "bad options");
        });

        TestRunner.Add(Suite, "display name drops folder paths; repeated uploads are byte-identical", () =>
        {
            TestRunner.Eq("stand.csv", LocalWoodlandUploadService.DisplayNameFor("D:\\surveys\\2026\\stand.csv"), "windows path");
            TestRunner.Eq("stand.csv", LocalWoodlandUploadService.DisplayNameFor("/srv/surveys/stand.csv"), "posix path");
            TestRunner.Eq("upload", LocalWoodlandUploadService.DisplayNameFor(null), "no name");

            LocalWoodlandUploadResult a = Upload(Utf8(ItdGeoJson), "trees.geojson");
            LocalWoodlandUploadResult b = Upload(Utf8(ItdGeoJson), "trees.geojson");
            TestRunner.Eq(ResultHash(a.ImportResult), ResultHash(b.ImportResult), "import result");
            TestRunner.Eq(WoodlandInspectionSerializer.ComputeSha256Hex(a.Inspection), WoodlandInspectionSerializer.ComputeSha256Hex(b.Inspection), "inspection");
        });
    }
}
