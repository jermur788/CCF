using SitkaP1.Core.Corridors.Planning;
using SitkaP1.Core.Corridors.Year0;
using static SitkaP1.Core.Corridors.Tests.TestFixtures;

namespace SitkaP1.Core.Corridors.Tests;

/// <summary>
/// Regression checks for the independent review findings F-001..F-007 (Docs/Handoffs/MultiRack-Simulation-20261202/
/// corridor-extraction-racks/INDEPENDENT-REVIEW.md). Each check name starts with the finding id it covers, and each
/// uses the reviewer's reproduction case (or the closest exact fixture of it) as its input.
/// </summary>
internal static class ReviewRepairTests
{
    private const double Tight = 1e-9;

    public static void Register(string suite)
    {
        RegisterMouthExtension(suite);
        RegisterAdjacentSpacing(suite);
        RegisterNonFinite(suite);
        RegisterPlanWideExecution(suite);
        RegisterIntervalMerge(suite);
        RegisterEntryPointValidation(suite);
        RegisterPrecisionGaps(suite);
    }

    private static Year0RackLayoutResult Layout(CorridorBoundaryPolygon boundary, double orientationDegrees, double edgeOffsetM, double spacingM = RecommendedRackSpacing.DefaultTargetM) =>
        Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest
        {
            Boundary = boundary,
            OrientationDegrees = orientationDegrees,
            EdgeOffsetM = edgeOffsetM,
            SpacingM = spacingM,
        });

    // ------------------------------------------------------------------
    // F-001: a parallel boundary edge at a rack end must not trigger the mouth-extension cap
    // ------------------------------------------------------------------
    private static void RegisterMouthExtension(string suite)
    {
        TestRunner.Add(suite, "F-001a rectangle 90 x 60 at edge offset 0: ER-001 is exactly (0,0)-(0,60), LengthM 60, never past the boundary", () =>
        {
            CorridorBoundaryPolygon stand = Rectangle(90, 60);
            Year0RackLayoutResult r = Layout(stand, 0.0, 0.0);
            TestRunner.True(r.Succeeded, "succeeded");
            TestRunner.Eq(P(0, 0), r.Records[0].Geometry.Centreline[0], "ER-001 start (was (0,-6))");
            TestRunner.Eq(P(0, 60), r.Records[0].Geometry.Centreline[1], "ER-001 end (was (0,66))");
            TestRunner.ApproxEq(60.0, r.Records[0].Geometry.LengthM, 0.0, "ER-001 LengthM (was 72)");
            foreach (CorridorRecord rec in r.Records)
            {
                TestRunner.ApproxEq(rec.Geometry.ClippedLengthM(stand), rec.Geometry.LengthM, 0.0, rec.Id + " LengthM equals clipped extent");
            }
            TestRunner.ApproxEq(1080.0, r.ExcludedGroundM2, Tight, "excluded m2 unchanged");
        });

        TestRunner.Add(suite, "F-001b concave U at x = 20 (vertex exit beside a parallel notch edge): ER-001 is (20,0)-(20,40), not extended to z = 46", () =>
        {
            Year0RackLayoutResult r = Layout(ConcaveU(), 0.0, 20.0, 20.0);
            TestRunner.Eq(2, r.Records.Count, "racks at x = 20 and x = 40");
            TestRunner.Eq(P(20, 0), r.Records[0].Geometry.Centreline[0], "ER-001 start");
            TestRunner.Eq(P(20, 40), r.Records[0].Geometry.Centreline[1], "ER-001 end at the top edge z = 40");
            TestRunner.ApproxEq(40.0, r.Records[0].Geometry.LengthM, 0.0, "ER-001 LengthM");
            TestRunner.Eq(P(40, 40), r.Records[1].Geometry.Centreline[1], "ER-002 end (mirror case)");
            TestRunner.ApproxEq(40.0, r.Records[1].Geometry.LengthM, 0.0, "ER-002 LengthM");
        });

        TestRunner.Add(suite, "F-001c stepped polygon at x = 20: no spurious extension into the upper lobe; footprint 60 m2; (21.5, 24) stays plantable", () =>
        {
            CorridorBoundaryPolygon stepped = Boundary(
                P(0, 0), P(40, 0), P(40, 60), P(21, 60), P(21, 22), P(30, 22), P(30, 10), P(20, 10), P(20, 20), P(0, 20));
            Year0RackLayoutResult r = Layout(stepped, 0.0, 20.0);
            CorridorRecord rack = r.Records[0];
            TestRunner.Eq(P(20, 0), rack.Geometry.Centreline[0], "ER-001 start");
            TestRunner.Eq(P(20, 20), rack.Geometry.Centreline[1], "ER-001 end (was (20,26))");
            TestRunner.ApproxEq(60.0, rack.Geometry.FootprintWithinM2(stepped), Tight, "ER-001 footprint within (was 64)");
            TestRunner.True(stepped.Contains(P(21.5, 24.0)), "the probe point is untouched woodland in the upper lobe");
            TestRunner.True(!r.IsInsideUnplantedRack(21.5, 24.0, 0.0), "upper lobe is not carved out as rack (was true)");
        });

        TestRunner.Add(suite, "F-001d overhang with a 4 m gap (z = 20..24) on the x = 20 line stays two racks, not one merged ER-001", () =>
        {
            CorridorBoundaryPolygon overhang = Boundary(
                P(0, 0), P(20, 0), P(20, 20), P(5, 20), P(5, 44), P(20, 44), P(20, 24), P(40, 24), P(40, 48), P(0, 48));
            Year0RackLayoutResult r = Layout(overhang, 0.0, 20.0);
            CorridorRecord[] onLine = r.Records.Where(x => x.Geometry.Centreline[0].X == 20.0).ToArray();
            TestRunner.Eq(2, onLine.Length, "two racks on the x = 20 line (was one)");
            TestRunner.Eq("ER-001", onLine[0].Id, "first id");
            TestRunner.Eq(P(20, 0), onLine[0].Geometry.Centreline[0], "ER-001 start");
            TestRunner.Eq(P(20, 20), onLine[0].Geometry.Centreline[1], "ER-001 end at the gap");
            TestRunner.Eq("ER-002", onLine[1].Id, "second id");
            TestRunner.Eq(P(20, 24), onLine[1].Geometry.Centreline[0], "ER-002 start at the gap");
            TestRunner.Eq(P(20, 48), onLine[1].Geometry.Centreline[1], "ER-002 end");
            TestRunner.True(!r.IsInsideUnplantedRack(20.0, 22.0, 0.0), "the gap is not rack");
        });
    }

    // ------------------------------------------------------------------
    // F-002: every adjacent pair is reported, not only each rack's single nearest neighbour
    // ------------------------------------------------------------------
    private static ExtractionRackPlan RacksAt(params double[] xs)
    {
        ExtractionRackPlan plan = ExtractionRackPlan.Create(Rectangle(100, 60), Array.Empty<LivingStem>());
        foreach (double x in xs)
        {
            plan = plan.AddRack(new[] { P(x, 0), P(x, 60) }).Plan;
        }
        return plan;
    }

    /// <summary>Spacing readings described by rack position rather than id, so different creation orders compare.</summary>
    private static string DescribeSpacingByPosition(ExtractionRackPlan plan)
    {
        IEnumerable<string> lines = plan.Validate().Spacing.Select(s =>
        {
            double xa = plan.Find(s.CorridorIdA)!.Geometry.Centreline[0].X;
            double xb = plan.Find(s.CorridorIdB)!.Geometry.Centreline[0].X;
            return F(Math.Min(xa, xb)) + "-" + F(Math.Max(xa, xb)) + "=" + F(s.CentrelineSpacingM) + ":" + s.Advisory;
        });
        return string.Join(";", lines.OrderBy(l => l, StringComparer.Ordinal));
    }

    private static void RegisterAdjacentSpacing(string suite)
    {
        TestRunner.Add(suite, "F-002a four racks at x = 10, 28, 58, 76 (gaps 18 / 30 / 18 m): the 30 m AboveRecommendedBand pair is reported", () =>
        {
            RackPlanValidation v = RacksAt(10, 28, 58, 76).Validate();
            TestRunner.True(v.IsValid, "valid");
            TestRunner.Eq(3, v.Spacing.Count, "three adjacent pairs (was two)");
            TestRunner.SeqEq(new[] { "ER-001-ER-002", "ER-002-ER-003", "ER-003-ER-004" }, v.Spacing.Select(s => s.CorridorIdA + "-" + s.CorridorIdB), "pair ids");
            TestRunner.ApproxEq(30.0, v.Spacing[1].CentrelineSpacingM, Tight, "middle spacing");
            TestRunner.Eq(SpacingAdvisory.AboveRecommendedBand, v.Spacing[1].Advisory, "middle advisory (was hidden)");
            TestRunner.Eq(SpacingAdvisory.WithinRecommendedBand, v.Spacing[0].Advisory, "outer pair 1");
            TestRunner.Eq(SpacingAdvisory.WithinRecommendedBand, v.Spacing[2].Advisory, "outer pair 2");
        });

        TestRunner.Add(suite, "F-002b uniform 4-rack AddParallelSet(P(60,100), deg, 18 m) in a 200 m square: exactly 3 adjacent pairs at every integer angle 0..89", () =>
        {
            string[] expectedPairs = { "ER-001-ER-002", "ER-002-ER-003", "ER-003-ER-004" };
            for (int deg = 0; deg < 90; deg++)
            {
                RackEditResult added = ExtractionRackPlan.Create(Rectangle(200, 200), Array.Empty<LivingStem>())
                    .AddParallelSet(P(60, 100), deg, 18.0, 4);
                TestRunner.True(added.Succeeded, "parallel set at " + deg);
                RackPlanValidation v = added.Plan.Validate();
                TestRunner.True(v.IsValid, "valid at " + deg);
                TestRunner.Eq(3, v.Spacing.Count, "pair count at " + deg);
                TestRunner.SeqEq(expectedPairs, v.Spacing.Select(s => s.CorridorIdA + "-" + s.CorridorIdB), "pair ids at " + deg);
                foreach (RackSpacingReading s in v.Spacing)
                {
                    TestRunner.ApproxEq(18.0, s.CentrelineSpacingM, 1e-9, "spacing at " + deg);
                }
            }
        });

        TestRunner.Add(suite, "F-002c adjacent pairs are independent of rack creation order", () =>
        {
            string inOrder = DescribeSpacingByPosition(RacksAt(10, 28, 58, 76));
            TestRunner.Eq("10-28=18:WithinRecommendedBand;28-58=30:AboveRecommendedBand;58-76=18:WithinRecommendedBand", inOrder, "in order");
            TestRunner.Eq(inOrder, DescribeSpacingByPosition(RacksAt(58, 10, 76, 28)), "shuffled");
            TestRunner.Eq(inOrder, DescribeSpacingByPosition(RacksAt(76, 58, 28, 10)), "reversed");
        });
    }

    // ------------------------------------------------------------------
    // F-003: non-finite input fails closed
    // ------------------------------------------------------------------
    private static void RegisterNonFinite(string suite)
    {
        TestRunner.Add(suite, "F-003a NaN and infinite query points are outside every corridor and every boundary", () =>
        {
            CorridorGeometry rack = Geometry(4.0, P(0, 0), P(100, 0));
            CorridorBoundaryPolygon stand = Rectangle(100, 60);
            var points = new[]
            {
                P(double.NaN, double.NaN), P(double.NaN, 0), P(0, double.NaN),
                P(double.PositiveInfinity, 0), P(double.NegativeInfinity, 0), P(50, double.PositiveInfinity), P(50, double.NegativeInfinity),
            };
            foreach (CorridorPoint2D p in points)
            {
                TestRunner.True(!rack.ContainsPoint(p), "corridor excludes (" + F(p.X) + "," + F(p.Z) + ")");
                TestRunner.True(!stand.Contains(p), "boundary excludes (" + F(p.X) + "," + F(p.Z) + ")");
            }
        });

        TestRunner.Add(suite, "F-003b RecommendedRackSpacing.Classify throws ArgumentOutOfRangeException for NaN and infinite spacing", () =>
        {
            TestRunner.Throws<ArgumentOutOfRangeException>(() => RecommendedRackSpacing.Classify(double.NaN), "NaN (was WithinRecommendedBand)");
            TestRunner.Throws<ArgumentOutOfRangeException>(() => RecommendedRackSpacing.Classify(double.PositiveInfinity), "+infinity");
            TestRunner.Throws<ArgumentOutOfRangeException>(() => RecommendedRackSpacing.Classify(double.NegativeInfinity), "-infinity");
        });
    }

    // ------------------------------------------------------------------
    // F-004: preview excludes stems executed through any rack
    // ------------------------------------------------------------------
    private static void RegisterPlanWideExecution(string suite)
    {
        TestRunner.Add(suite, "F-004 shared-edge stem executed via ER-001 before the snapshot refresh: preview and confirm both show it in no rack", () =>
        {
            ExtractionRackPlan confirmed = ExtractionRackPlan.Create(Rectangle(100, 60), new[] { new LivingStem("S1", 22, 30, 20, "SitkaSpruce", false) })
                .AddRack(new[] { P(20, 0), P(20, 60) }).Plan
                .AddRack(new[] { P(24, 0), P(24, 60) }).Plan
                .ConfirmPlan(1).Plan;
            ExtractionRackPlan felled = confirmed
                .ReportApprovedWork("ER-001", new[] { "S1" }).Plan
                .ReportExecutedRemovals("ER-001", new[] { "S1" }).Plan;
            TestRunner.True(felled.LivingStems.Any(s => s.TreeId == "S1"), "snapshot still lists S1");
            IReadOnlyList<RackIntersectionPreview> preview = felled.PreviewIntersections();
            TestRunner.SeqEq(Array.Empty<string>(), preview[0].IntersectingStems.Select(s => s.TreeId), "ER-001 preview");
            TestRunner.SeqEq(Array.Empty<string>(), preview[1].IntersectingStems.Select(s => s.TreeId), "ER-002 preview (was [S1])");
            RackConfirmResult c = felled.ConfirmPlan(2);
            TestRunner.SeqEq(Array.Empty<string>(), c.Plan.GetConfirmedPendingTreeIds("ER-002"), "ER-002 pending after confirm");
            TestRunner.SeqEq(Array.Empty<string>(), c.Delta.For("ER-002")!.PendingFellTreeIdsToAdd, "ER-002 delta adds nothing");
        });
    }

    // ------------------------------------------------------------------
    // F-005: overlapping extended intervals merge to their exact union
    // ------------------------------------------------------------------
    private static void RegisterIntervalMerge(string suite)
    {
        TestRunner.Add(suite, "F-005 piece [0,1] then piece [2,40] with a 3.2 m oblique mouth: merged rack starts at z = -1.2, not 0", () =>
        {
            // Line x = 10: a tooth at z 0..1, a gap at z 1..2, then the main block from z = 2, whose mouth edge
            // (10,2)-(10.625,1) has |cot| = 1.6 against the rack, so half-width 2 m x 1.6 = 3.2 m of extension.
            CorridorBoundaryPolygon toothed = Boundary(
                P(5, 2), P(10, 2), P(10.625, 1), P(8, 1), P(8, 0), P(30, 0), P(30, 40), P(5, 40));
            Year0RackLayoutResult r = Layout(toothed, 0.0, 5.0);
            CorridorRecord[] onLine = r.Records.Where(x => x.Geometry.Centreline[0].X == 10.0).ToArray();
            TestRunner.Eq(1, onLine.Length, "the two pieces merge into one rack");
            TestRunner.ApproxEq(-1.2, onLine[0].Geometry.Centreline[0].Z, Tight, "merged start (was 0)");
            TestRunner.Eq(P(10, 40), onLine[0].Geometry.Centreline[1], "merged end");
        });
    }

    // ------------------------------------------------------------------
    // F-006: public entry-point validation
    // ------------------------------------------------------------------
    private static void RegisterEntryPointValidation(string suite)
    {
        TestRunner.Add(suite, "F-006a ConfirmPlan rejects a negative year with ArgumentOutOfRangeException on empty and all-Planned plans", () =>
        {
            ExtractionRackPlan empty = ExtractionRackPlan.Create(Rectangle(100, 60), Array.Empty<LivingStem>());
            TestRunner.Throws<ArgumentOutOfRangeException>(() => empty.ConfirmPlan(-5), "empty plan, year -5 (was accepted)");
            ExtractionRackPlan planned = ThreeRackConfirmedPlan();
            TestRunner.Throws<ArgumentOutOfRangeException>(() => planned.ConfirmPlan(-1), "all-Planned plan, year -1 (was accepted)");
            TestRunner.True(empty.ConfirmPlan(0).Succeeded, "year 0 still accepted");
        });

        TestRunner.Add(suite, "F-006b ClipCentreline, ClippedLengthM and FootprintWithinM2 throw ArgumentNullException for a null boundary", () =>
        {
            CorridorGeometry rack = Geometry(4.0, P(0, 0), P(10, 0));
            TestRunner.Throws<ArgumentNullException>(() => rack.ClipCentreline(null!), "ClipCentreline (was NullReferenceException)");
            TestRunner.Throws<ArgumentNullException>(() => rack.ClippedLengthM(null!), "ClippedLengthM (was NullReferenceException)");
            TestRunner.Throws<ArgumentNullException>(() => rack.FootprintWithinM2(null!), "FootprintWithinM2 (was NullReferenceException)");
        });
    }

    // ------------------------------------------------------------------
    // F-007: test precision gaps
    // ------------------------------------------------------------------
    private static void RegisterPrecisionGaps(string suite)
    {
        TestRunner.Add(suite, "F-007a boundary with adjacent edges folding back over each other is refused as SelfIntersecting", () =>
        {
            TestRunner.Eq(BoundaryRejectionReason.SelfIntersecting,
                CorridorBoundaryPolygon.TryCreate(new[] { P(0, 0), P(10, 0), P(5, 0), P(5, 10) }).Reason, "spike folds back inside the previous edge");
            TestRunner.Eq(BoundaryRejectionReason.SelfIntersecting,
                CorridorBoundaryPolygon.TryCreate(new[] { P(0, 0), P(10, 0), P(-5, 0), P(0, 10) }).Reason, "spike folds back past the previous edge");
        });

        TestRunner.Add(suite, "F-007b Year-0 spacing exactly equal to the width (4.0 m) is accepted: 22 touching racks, no double-counted ground", () =>
        {
            Year0RackLayoutResult r = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), SpacingM = 4.0 });
            TestRunner.Eq(Year0LayoutError.None, r.Error, "not SpacingBelowWidth");
            TestRunner.Eq(22, r.Records.Count, "x = 2, 6, ..., 86");
            TestRunner.Eq(SpacingAdvisory.BelowRecommendedBand, r.SpacingAdvisory, "advice only");
            TestRunner.ApproxEq(22 * 4.0 * 60.0, r.ExcludedGroundM2, Tight, "excluded m2");
            TestRunner.True(r.ExcludedGroundM2 <= r.WoodlandM2, "excluded never exceeds the woodland");
        });
    }
}
