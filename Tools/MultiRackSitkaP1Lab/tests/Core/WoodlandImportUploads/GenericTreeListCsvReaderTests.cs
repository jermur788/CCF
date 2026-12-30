using static SitkaP1.Core.WoodlandImport.Uploads.Tests.UploadFixtures;

namespace SitkaP1.Core.WoodlandImport.Uploads.Tests;

internal static class GenericTreeListCsvReaderTests
{
    private const string Suite = "csv-reader";

    private static WoodlandImportResult Read(string csv, WoodlandBoundary? boundary = null) =>
        new GenericTreeListCsvReader().Read(Request(csv, boundary));

    public static void Register()
    {
        TestRunner.Add(Suite, "valid Irish Sitka/oak/beech stand with surveyed boundary is a simulation candidate", () =>
        {
            WoodlandImportResult r = Read(IrishStandCsv, Square(50));
            TestRunner.Eq(WoodlandReadiness.CandidateForSimulationIntegration, r.Readiness, "readiness; issues: " + Codes(r));
            TestRunner.Eq(4, r.Stand!.Trees.Count, "all trees retained");
            TestRunner.Eq(3, r.Stand.LivingStemCount, "living");
            TestRunner.Eq(1, r.Stand.DeadStemCount, "dead");
            TestRunner.Eq("sitka-spruce", Tree(r, "T1").SpeciesMapping.CanonicalSpeciesId, "T1 species");
            TestRunner.Eq("sessile-oak", Tree(r, "T2").SpeciesMapping.CanonicalSpeciesId, "T2 species");
            TestRunner.Eq("beech", Tree(r, "T3").SpeciesMapping.CanonicalSpeciesId, "T3 species");
            TestRunner.Eq(FieldProvenance.Observed, Tree(r, "T1").DbhCm.Provenance, "T1 dbh observed");
            TestRunner.ApproxEq(32.5, Tree(r, "T1").DbhCm.Value, 0.0, "T1 dbh exact");
            TestRunner.Eq("ivy, woodpecker hole", Tree(r, "T2").ExtraAttributes["microhabitatNotes"], "quoted note with comma kept");
            TestRunner.Eq(FieldProvenance.Missing, Tree(r, "T1").AgeYears.Provenance, "age never estimated");
            TestRunner.True(r.Stand.Boundary is not null, "boundary kept");
            TestRunner.Eq(10.0, Tree(r, "T1").PositionLocalM.Value.YM, "z_m stored as local second axis");
            TestRunner.Record("hash", ResultHash(r));
        });

        TestRunner.Add(Suite, "dbh_mm is converted to centimetres and the conversion is recorded", () =>
        {
            WoodlandImportResult r = Read("tree_id,species,x_m,z_m,dbh_mm,height_m,status\nA,Beech,1,1,345,20,alive\n", Square(10));
            ImportedTreeRecord a = Tree(r, "A");
            TestRunner.Eq(34.5, a.DbhCm.Value, "345 mm -> 34.5 cm");
            TestRunner.Eq("dbh_mm", a.DbhCm.Evidence!.SourceColumn, "source column");
            TestRunner.Eq("345", a.DbhCm.Evidence.RawValue, "raw value kept");
            TestRunner.True(a.DbhCm.Evidence.Note!.Contains("millimetres", StringComparison.Ordinal), "conversion note");
            TestRunner.Record("hash", ResultHash(r));
        });

        TestRunner.Add(Suite, "unknown diameter unit columns (dbh_in, bare dbh) and dbh_cm+dbh_mm are refused", () =>
        {
            foreach (string header in new[] { "dbh_in", "dbh", "height_ft" })
            {
                WoodlandImportResult r = Read($"tree_id,x_m,z_m,{header}\nA,1,1,10\n");
                TestRunner.Eq(WoodlandReadiness.Refused, r.Readiness, header);
                TestRunner.True(HasIssue(r, UploadIssueCodes.UnknownMeasurementUnitColumn), header + " code");
                TestRunner.True(r.Stand is null, "no stand on refusal");
            }

            WoodlandImportResult both = Read("tree_id,x_m,z_m,dbh_cm,dbh_mm\nA,1,1,10,100\n");
            TestRunner.True(HasIssue(both, UploadIssueCodes.AmbiguousDbhColumns), "both dbh units refused");

            WoodlandImportResult descriptive = Read("tree_id,x_m,z_m,crown_class\nA,1,1,dominant\n");
            TestRunner.True(descriptive.Readiness != WoodlandReadiness.Refused, "descriptive crown_class column is not a unit problem");
            TestRunner.Eq("dominant", Tree(descriptive, "A").ExtraAttributes["upload:crown_class"], "kept verbatim");
        });

        TestRunner.Add(Suite, "duplicate tree id is refused", () =>
        {
            WoodlandImportResult r = Read("tree_id,x_m,z_m\nA,1,1\nA,2,2\n", Square(10));
            TestRunner.Eq(WoodlandReadiness.Refused, r.Readiness, "readiness");
            TestRunner.True(HasIssue(r, "DuplicateSourceTreeId"), "duplicate id code");
        });

        TestRunner.Add(Suite, "tree outside the surveyed boundary is refused (no clamping)", () =>
        {
            WoodlandImportResult r = Read(IrishStandCsv + "T5,Beech,60,10,30,18,3,alive,\n", Square(50));
            TestRunner.Eq(WoodlandReadiness.Refused, r.Readiness, "readiness");
            TestRunner.True(r.Issues.Any(i => i.Code == "TreeOutOfBounds" && i.SourceTreeId == "T5"), "out-of-bounds T5");
        });

        TestRunner.Add(Suite, "unmodelled living species keeps the tree and makes the stand InventoryOnly", () =>
        {
            WoodlandImportResult r = Read(IrishStandCsv + "T5,Fraxinus excelsior,25,25,30,18,3,alive,\n", Square(50));
            TestRunner.Eq(WoodlandReadiness.InventoryOnly, r.Readiness, "readiness");
            TestRunner.Eq(5, r.Stand!.Trees.Count, "tree retained");
            ImportedTreeRecord t5 = Tree(r, "T5");
            TestRunner.Eq("Fraxinus excelsior", t5.RawSpeciesName.Value, "raw species kept verbatim");
            TestRunner.Eq(SpeciesSupportCategory.UnmodelledSpecies, t5.SpeciesMapping.Category, "not substituted");
            TestRunner.True(HasIssue(r, "UnsupportedLivingSpecies"), "blocker code");
            TestRunner.Record("hash", ResultHash(r));
        });

        TestRunner.Add(Suite, "missing measurements stay FieldProvenance.Missing and block admission", () =>
        {
            WoodlandImportResult r = Read("tree_id,species,x_m,z_m,dbh_cm,height_m,crown_radius_m,status\nA,Beech,1,1,,,,alive\n", Square(10));
            TestRunner.Eq(WoodlandReadiness.InventoryOnly, r.Readiness, "readiness");
            ImportedTreeRecord a = Tree(r, "A");
            TestRunner.Eq(FieldProvenance.Missing, a.DbhCm.Provenance, "dbh missing");
            TestRunner.Eq(FieldProvenance.Missing, a.HeightM.Provenance, "height missing");
            TestRunner.Eq(FieldProvenance.Missing, a.CrownRadiusM.Provenance, "crown missing");
            TestRunner.True(!a.DbhCm.HasValue && !a.HeightM.HasValue, "no estimated values");
            TestRunner.True(HasIssue(r, "MissingRequiredDbh") && HasIssue(r, "MissingRequiredHeight"), "blockers");
        });

        TestRunner.Add(Suite, "empty provenance keeps all supplied values and notes without affecting explicit rows", () =>
        {
            WoodlandImportResult r = Read(
                "tree_id,species,x_m,y_m,dbh_mm,height_m,crown_radius_m,status,provenance\n" +
                "A,Beech,1,2,345,20,3,snag,\n" +
                "B,Beech,3,4,300,18,2,alive,Observed\n" +
                "C,Beech,5,6,290,17,2,alive,inferred\n", Square(10));
            ImportedTreeRecord a = Tree(r, "A");
            CheckUnknown(a.RawSpeciesName, "Beech");
            CheckUnknown(a.PositionLocalM, new LocalPoint2D(1, 2), "y_m read as the second horizontal axis (local Z metres)");
            CheckUnknown(a.DbhCm, 34.5, "converted from millimetres (value / 10)");
            CheckUnknown(a.HeightM, 20.0);
            CheckUnknown(a.CrownRadiusM, 3.0);
            CheckUnknown(a.VitalStatus, TreeVitalStatus.Dead, "deadwood form: snag");
            TestRunner.Eq("345", a.DbhCm.Evidence!.RawValue, "original millimetres");
            ImportedTreeRecord b = Tree(r, "B");
            TestRunner.Eq(FieldProvenance.Observed, b.DbhCm.Provenance, "explicit observed");
            TestRunner.Eq("converted from millimetres (value / 10)", b.DbhCm.Evidence!.Note, "only the conversion note");
            TestRunner.Eq(FieldProvenance.Inferred, Tree(r, "C").HeightM.Provenance, "explicit inferred");
            TestRunner.Eq(null, Tree(r, "C").HeightM.Evidence!.Note, "no blank-cell note for explicit inferred");
        });

        TestRunner.Add(Suite, "whitespace provenance in TSV keeps readiness and leaves absent measurements missing", () =>
        {
            WoodlandImportResult r = Read(
                "tree_id\tspecies\tx_m\tz_m\tdbh_cm\theight_m\tcrown_radius_m\tstatus\tprovenance\n" +
                "A\tBeech\t1\t2\t30\t20\t\talive\t   \n", Square(10));
            ImportedTreeRecord a = Tree(r, "A");
            CheckUnknown(a.DbhCm, 30.0);
            CheckUnknown(a.PositionLocalM, new LocalPoint2D(1, 2));
            TestRunner.Eq(FieldProvenance.Missing, a.CrownRadiusM.Provenance, "blank radius");
            TestRunner.True(!a.CrownRadiusM.HasValue, "no radius invented");
            TestRunner.Eq(WoodlandReadiness.CandidateForSimulationIntegration, r.Readiness, "readiness");
        });

        TestRunner.Add(Suite, "simulated provenance at Year 0 is refused", () =>
        {
            WoodlandImportResult r = Read("tree_id,species,x_m,z_m,dbh_cm,height_m,status,provenance\nA,Beech,1,1,30,20,alive,simulated\n", Square(10));
            TestRunner.Eq(WoodlandReadiness.Refused, r.Readiness, "readiness");
            TestRunner.True(HasIssue(r, "SimulatedFieldAtYearZero"), "simulated refused");
        });

        TestRunner.Add(Suite, "inferred provenance column is kept as Inferred", () =>
        {
            WoodlandImportResult r = Read("tree_id,species,x_m,z_m,dbh_cm,height_m,status,provenance\nA,Beech,1,1,30,20,alive,Inferred\n", Square(10));
            TestRunner.Eq(FieldProvenance.Inferred, Tree(r, "A").DbhCm.Provenance, "dbh inferred");
            WoodlandImportResult bad = Read("tree_id,x_m,z_m,provenance\nA,1,1,guessed\n");
            TestRunner.True(HasIssue(bad, UploadIssueCodes.InvalidProvenanceValue), "unknown provenance word refused");
        });

        TestRunner.Add(Suite, "no surveyed boundary gives honest InventoryOnly", () =>
        {
            WoodlandImportResult r = Read(IrishStandCsv);
            TestRunner.Eq(WoodlandReadiness.InventoryOnly, r.Readiness, "readiness");
            TestRunner.True(HasIssue(r, "BoundaryMissing"), "boundary blocker");
            TestRunner.Eq(4, r.Stand!.Trees.Count, "trees retained");
        });

        TestRunner.Add(Suite, "y_m maps to local Z; z_m and y_m together are refused as ambiguous", () =>
        {
            WoodlandImportResult y = Read("tree_id,x_m,y_m\nA,3,7\n");
            // Without a boundary the importer translates to the tree minimum, so the raw y_m shows in the origin and evidence.
            TestRunner.Eq(7.0, y.Stand!.CoordinateOrigin!.OriginYM, "y_m value on the second axis");
            TestRunner.Eq("3,7", Tree(y, "A").PositionLocalM.Evidence!.RawValue, "raw x,y kept");
            TestRunner.True(Tree(y, "A").PositionLocalM.Evidence!.Note!.Contains("local Z", StringComparison.Ordinal), "mapping documented");
            WoodlandImportResult both = Read("tree_id,x_m,y_m,z_m\nA,3,7,7\n");
            TestRunner.True(HasIssue(both, UploadIssueCodes.AmbiguousCoordinateColumns), "ambiguous");
            WoodlandImportResult none = Read("tree_id,x_m\nA,3\n");
            TestRunner.True(HasIssue(none, UploadIssueCodes.MissingRequiredColumn), "missing z");
        });

        TestRunner.Add(Suite, "headers ignore case and spaces; repeated header is refused", () =>
        {
            WoodlandImportResult r = Read(" Tree_ID ,X_M,Z_m,DBH_CM\nA,1,1,20\n");
            TestRunner.Eq(20.0, Tree(r, "A").DbhCm.Value, "case-insensitive headers");
            WoodlandImportResult dup = Read("tree_id,x_m,z_m,Species,species\nA,1,1,Beech,Oak\n");
            TestRunner.True(HasIssue(dup, UploadIssueCodes.DuplicateColumn), "duplicate column");
        });

        TestRunner.Add(Suite, "TSV with BOM and CRLF parses; quoted line break kept", () =>
        {
            string tsv = "﻿tree_id\tx_m\tz_m\tmicrohabitat_notes\r\nA\t1\t2\t\"line one\r\nline two\"\r\n\r\nB\t3\t4\t\r\n";
            var request = new WoodlandImportRequest { ArchiveBytes = System.Text.Encoding.UTF8.GetBytes(tsv) };
            WoodlandImportResult r = new GenericTreeListCsvReader().Read(request);
            TestRunner.True(r.Readiness != WoodlandReadiness.Refused, "parsed: " + Codes(r));
            TestRunner.Eq(2, r.Stand!.Trees.Count, "two rows, blank line skipped");
            TestRunner.Eq("line one\r\nline two", Tree(r, "A").ExtraAttributes["microhabitatNotes"], "multi-line note");
        });

        TestRunner.Add(Suite, "malformed quoting, field-count mismatch, non-finite and negative values are refused", () =>
        {
            TestRunner.True(HasIssue(Read("tree_id,x_m,z_m\n\"A,1,1\n"), UploadIssueCodes.MalformedDelimitedText), "unclosed quote");
            TestRunner.True(HasIssue(Read("tree_id,x_m,z_m\nA\"b,1,1\n"), UploadIssueCodes.MalformedDelimitedText), "stray quote");
            TestRunner.True(HasIssue(Read("tree_id,x_m,z_m\nA,1\n"), UploadIssueCodes.RowFieldCountMismatch), "short row");
            TestRunner.True(HasIssue(Read("tree_id,x_m,z_m,height_m\nA,1,1,NaN\n"), UploadIssueCodes.InvalidNumericValue), "NaN");
            TestRunner.True(HasIssue(Read("tree_id,x_m,z_m,height_m\nA,1,1,Infinity\n"), UploadIssueCodes.InvalidNumericValue), "Infinity");
            TestRunner.True(HasIssue(Read("tree_id,x_m,z_m,height_m\nA,1,1,\"1,5\"\n"), UploadIssueCodes.InvalidNumericValue), "decimal comma");
            TestRunner.True(HasIssue(Read("tree_id,x_m,z_m,dbh_cm\nA,1,1,-3\n"), UploadIssueCodes.NegativeMeasurement), "negative");
            TestRunner.True(HasIssue(Read("tree_id,x_m,z_m,status\nA,1,1,sleeping\n"), UploadIssueCodes.InvalidStatusValue), "status word");
        });

        TestRunner.Add(Suite, "snag and stump are dead with their deadwood form; extra columns kept verbatim", () =>
        {
            WoodlandImportResult r = Read("tree_id,x_m,z_m,status,plot_note\nA,1,1,snag,north edge\nB,2,2,Stump,\n");
            TestRunner.Eq(TreeVitalStatus.Dead, Tree(r, "A").VitalStatus.Value, "snag dead");
            TestRunner.Eq("snag", Tree(r, "A").ExtraAttributes["deadwoodForm"], "snag form");
            TestRunner.Eq("stump", Tree(r, "B").ExtraAttributes["deadwoodForm"], "stump form");
            TestRunner.Eq("north edge", Tree(r, "A").ExtraAttributes["upload:plot_note"], "extra column");
            TestRunner.True(HasIssue(r, UploadIssueCodes.ExtraColumnsRetained), "info issue");
        });

        TestRunner.Add(Suite, "reading the same bytes twice gives byte-identical results", () =>
        {
            string a = ResultHash(Read(IrishStandCsv, Square(50)));
            string b = ResultHash(Read(IrishStandCsv, Square(50)));
            TestRunner.Eq(a, b, "deterministic");
            TestRunner.Record("hash", a);
        });
    }

    private static void CheckUnknown<T>(ImportField<T> field, T value, string? priorNote = null)
    {
        string column = field.Evidence!.SourceColumn;
        TestRunner.Eq(FieldProvenance.Inferred, field.Provenance, column);
        TestRunner.True(field.HasValue, column);
        TestRunner.Eq(value, field.Value, column);
        const string note = "Provenance is Unknown because the provenance cell was blank.";
        TestRunner.Eq(priorNote is null ? note : priorNote + ". " + note, field.Evidence.Note, column);
    }
}
