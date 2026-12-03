using SitkaP1.Core.Corridors.Planning;
using SitkaP1.Core.Corridors.Year0;
using static SitkaP1.Core.Corridors.Tests.TestFixtures;

namespace SitkaP1.Core.Corridors.Tests;

internal static class DomainTests
{
    private const string Clipping = "s01-clipping-footprint";
    private const string LengthSpacing = "s02-length-spacing";
    private const string Year0 = "s03-year0-generator";
    private const string Width = "s04-width-range";
    private const string Intersection = "s05-intersection-preview";
    private const string Delta = "s06-work-order-delta";
    private const string Reopen = "s07-reopen-consent";
    private const string Lock = "s08-geometry-lock";
    private const string Overlap = "s09-overlap-zero-length";
    private const string Ids = "s10-id-sequence";
    private const string Determinism = "s11-determinism";
    private const string Repairs = "s12-review-repairs";

    private const double Tight = 1e-9;

    public static void Register()
    {
        RegisterClipping();
        RegisterLengthSpacing();
        RegisterYear0();
        RegisterWidth();
        RegisterIntersection();
        RegisterDelta();
        RegisterReopen();
        RegisterLock();
        RegisterOverlap();
        RegisterIds();
        RegisterDeterminism();
        ReviewRepairTests.Register(Repairs);
    }

    // ------------------------------------------------------------------
    // 1. Clipping, footprint and point-in-corridor
    // ------------------------------------------------------------------
    private static void RegisterClipping()
    {
        TestRunner.Add(Clipping, "boundary validation refuses too-few, repeated, zero-size and self-intersecting rings", () =>
        {
            TestRunner.Eq(BoundaryRejectionReason.TooFewVertices, CorridorBoundaryPolygon.TryCreate(new[] { P(0, 0), P(1, 0) }).Reason, "two vertices");
            TestRunner.Eq(BoundaryRejectionReason.TooFewVertices, CorridorBoundaryPolygon.TryCreate(null).Reason, "null");
            TestRunner.Eq(BoundaryRejectionReason.RepeatedVertex, CorridorBoundaryPolygon.TryCreate(new[] { P(0, 0), P(10, 0), P(10, 0), P(0, 10) }).Reason, "repeated");
            TestRunner.Eq(BoundaryRejectionReason.ZeroSize, CorridorBoundaryPolygon.TryCreate(new[] { P(0, 0), P(10, 0), P(20, 0) }).Reason, "collinear");
            TestRunner.Eq(BoundaryRejectionReason.SelfIntersecting, CorridorBoundaryPolygon.TryCreate(new[] { P(0, 0), P(10, 10), P(10, 0), P(0, 30) }).Reason, "asymmetric bow-tie (non-zero signed size)");
            TestRunner.Eq(BoundaryRejectionReason.NonFiniteVertex, CorridorBoundaryPolygon.TryCreate(new[] { P(0, 0), P(double.NaN, 0), P(0, 10) }).Reason, "NaN");
        });

        TestRunner.Add(Clipping, "boundary canonical form: closing duplicate stripped, clockwise and rotated input give identical vertices", () =>
        {
            CorridorBoundaryPolygon a = Rectangle(100, 60);
            CorridorBoundaryPolygon b = Boundary(P(100, 60), P(100, 0), P(0, 0), P(0, 60), P(100, 60));
            TestRunner.SeqEq(a.Vertices.Select(v => F(v.X) + ":" + F(v.Z)), b.Vertices.Select(v => F(v.X) + ":" + F(v.Z)), "canonical vertices");
            TestRunner.Eq(4, b.Vertices.Count, "closing vertex stripped");
            TestRunner.ApproxEq(6000.0, b.FootprintM2, Tight, "rectangle footprint");
            TestRunner.ApproxEq(1800.0, ConcaveU().FootprintM2, Tight, "concave U footprint");
        });

        TestRunner.Add(Clipping, "rectangle: centreline clipped to one piece at the boundary; length 100 m; footprint 400 m2", () =>
        {
            CorridorBoundaryPolygon stand = Rectangle(100, 60);
            CorridorGeometry rack = Geometry(4.0, P(-10, 30), P(110, 30));
            var pieces = rack.ClipCentreline(stand);
            TestRunner.Eq(1, pieces.Count, "one piece");
            TestRunner.Eq(P(0, 30), pieces[0][0], "clipped start");
            TestRunner.Eq(P(100, 30), pieces[0][^1], "clipped end");
            TestRunner.ApproxEq(100.0, rack.ClippedLengthM(stand), Tight, "clipped length");
            TestRunner.ApproxEq(120.0, rack.LengthM, Tight, "full length");
            TestRunner.ApproxEq(400.0, rack.FootprintWithinM2(stand), Tight, "footprint within");
        });

        TestRunner.Add(Clipping, "rectangle: strip half outside the edge keeps only the inside part (100 x 3 m = 300 m2)", () =>
        {
            CorridorGeometry rack = Geometry(4.0, P(-10, 59), P(110, 59));
            TestRunner.ApproxEq(300.0, rack.FootprintWithinM2(Rectangle(100, 60)), Tight, "footprint within");
        });

        TestRunner.Add(Clipping, "concave U: one line splits into two pieces of 20 m; footprint 160 m2", () =>
        {
            CorridorBoundaryPolygon u = ConcaveU();
            CorridorGeometry rack = Geometry(4.0, P(-5, 25), P(65, 25));
            var pieces = rack.ClipCentreline(u);
            TestRunner.Eq(2, pieces.Count, "two pieces");
            TestRunner.Eq(P(0, 25), pieces[0][0], "piece 1 start");
            TestRunner.Eq(P(20, 25), pieces[0][^1], "piece 1 end");
            TestRunner.Eq(P(40, 25), pieces[1][0], "piece 2 start");
            TestRunner.Eq(P(60, 25), pieces[1][^1], "piece 2 end");
            TestRunner.ApproxEq(40.0, rack.ClippedLengthM(u), Tight, "clipped length");
            TestRunner.ApproxEq(160.0, rack.FootprintWithinM2(u), Tight, "footprint within");
        });

        TestRunner.Add(Clipping, "concave U: centreline along the notch floor counts as inside (edge-inclusive): 60 m; footprint 120 + 80 = 200 m2", () =>
        {
            CorridorBoundaryPolygon u = ConcaveU();
            CorridorGeometry rack = Geometry(4.0, P(-5, 10), P(65, 10));
            TestRunner.ApproxEq(60.0, rack.ClippedLengthM(u), Tight, "clipped length");
            TestRunner.Eq(1, rack.ClipCentreline(u).Count, "one continuous piece");
            TestRunner.ApproxEq(200.0, rack.FootprintWithinM2(u), Tight, "footprint within");
        });

        TestRunner.Add(Clipping, "point-in-corridor: inside, on side edge, on flat end are inside; 1e-6 m beyond is outside", () =>
        {
            CorridorGeometry rack = Geometry(4.0, P(0, 0), P(100, 0));
            TestRunner.True(rack.ContainsPoint(P(50, 1.9)), "inside");
            TestRunner.True(rack.ContainsPoint(P(50, 2.0)), "on side edge");
            TestRunner.True(rack.ContainsPoint(P(50, -2.0)), "on other side edge");
            TestRunner.True(!rack.ContainsPoint(P(50, 2.000001)), "just beyond side edge");
            TestRunner.True(rack.ContainsPoint(P(0, 0)), "on flat start");
            TestRunner.True(rack.ContainsPoint(P(100, 2.0)), "corner");
            TestRunner.True(!rack.ContainsPoint(P(-0.000001, 0)), "just beyond flat start");
            TestRunner.True(!rack.ContainsPoint(P(100.000001, 0)), "just beyond flat end");
            TestRunner.ApproxEq(2.0, rack.DistanceToCentreline(P(50, 2.0)), Tight, "distance to centreline");
        });

        TestRunner.Add(Clipping, "mitred bend: footprint is width x length (280 m2) and mitre corner points behave exactly", () =>
        {
            CorridorGeometry rack = Geometry(4.0, P(0, 0), P(30, 0), P(30, 40));
            CorridorBoundaryPolygon big = Boundary(P(-100, -100), P(100, -100), P(100, 100), P(-100, 100));
            TestRunner.Eq(2, rack.FootprintPieceCount, "one piece per segment");
            TestRunner.ApproxEq(280.0, rack.FootprintWithinM2(big), 1e-9, "footprint within large boundary");
            TestRunner.True(rack.ContainsPoint(P(32, -2)), "outer mitre corner");
            TestRunner.True(rack.ContainsPoint(P(31.9, -1.9)), "just inside outer corner");
            TestRunner.True(!rack.ContainsPoint(P(32.1, -2.1)), "beyond outer corner");
            TestRunner.True(rack.ContainsPoint(P(28, 2)), "inner mitre corner");
            TestRunner.True(!rack.ContainsPoint(P(27, 3)), "inside the bend but outside the strip");
        });
    }

    // ------------------------------------------------------------------
    // 2. Length and spacing
    // ------------------------------------------------------------------
    private static void RegisterLengthSpacing()
    {
        TestRunner.Add(LengthSpacing, "straight two-point length 50 m; multi-segment length 70 m fully inside", () =>
        {
            TestRunner.ApproxEq(50.0, Geometry(4.0, P(0, 0), P(30, 40)).LengthM, Tight, "3-4-5 length");
            CorridorGeometry bent = Geometry(4.0, P(5, 5), P(35, 5), P(35, 45));
            TestRunner.ApproxEq(70.0, bent.LengthM, Tight, "multi-segment length");
            TestRunner.ApproxEq(70.0, bent.ClippedLengthM(Rectangle(100, 60)), Tight, "multi-segment clipped length");
            TestRunner.Eq(1, bent.ClipCentreline(Rectangle(100, 60)).Count, "joined across the vertex");
        });

        TestRunner.Add(LengthSpacing, "multi-segment centreline crossing the boundary is clipped across its vertex", () =>
        {
            CorridorGeometry bent = Geometry(4.0, P(50, -10), P(50, 30), P(110, 30));
            CorridorBoundaryPolygon stand = Rectangle(100, 60);
            var pieces = bent.ClipCentreline(stand);
            TestRunner.Eq(1, pieces.Count, "one piece");
            TestRunner.Eq(3, pieces[0].Count, "keeps the bend vertex");
            TestRunner.ApproxEq(80.0, bent.ClippedLengthM(stand), Tight, "30 + 50 m inside");
        });

        TestRunner.Add(LengthSpacing, "parallel set spacing 18 m measured centreline-to-centreline, adjacent pairs only", () =>
        {
            RackPlanValidation v = ThreeRackDraftPlan().Validate();
            TestRunner.True(v.IsValid, "valid");
            TestRunner.Eq(2, v.Spacing.Count, "two adjacent pairs");
            TestRunner.Eq("ER-001", v.Spacing[0].CorridorIdA, "pair 1 A");
            TestRunner.Eq("ER-002", v.Spacing[0].CorridorIdB, "pair 1 B");
            TestRunner.Eq("ER-002", v.Spacing[1].CorridorIdA, "pair 2 A");
            TestRunner.Eq("ER-003", v.Spacing[1].CorridorIdB, "pair 2 B");
            TestRunner.ApproxEq(18.0, v.Spacing[0].CentrelineSpacingM, Tight, "spacing 1");
            TestRunner.ApproxEq(18.0, v.Spacing[1].CentrelineSpacingM, Tight, "spacing 2");
            TestRunner.Eq(SpacingAdvisory.WithinRecommendedBand, v.Spacing[0].Advisory, "advisory");
        });

        TestRunner.Add(LengthSpacing, "non-parallel neighbours: minimum centreline distance 10 m gives BelowRecommendedBand advice only", () =>
        {
            ExtractionRackPlan plan = EmptyPlannerPlan()
                .AddRack(new[] { P(20, 0), P(20, 60) }).Plan
                .AddRack(new[] { P(40, 0), P(30, 60) }).Plan;
            RackPlanValidation v = plan.Validate();
            TestRunner.True(v.IsValid, "advice does not block");
            TestRunner.Eq(1, v.Spacing.Count, "one pair");
            TestRunner.ApproxEq(10.0, v.Spacing[0].CentrelineSpacingM, Tight, "minimum distance");
            TestRunner.Eq(SpacingAdvisory.BelowRecommendedBand, v.Spacing[0].Advisory, "advisory");
            TestRunner.True(plan.ConfirmPlan(1).Succeeded, "confirm succeeds despite advice");
        });

        TestRunner.Add(LengthSpacing, "advisory band boundaries: 16 and 20 inclusive; 15.99 below; 20.01 above", () =>
        {
            TestRunner.Eq(SpacingAdvisory.WithinRecommendedBand, RecommendedRackSpacing.Classify(16.0), "16");
            TestRunner.Eq(SpacingAdvisory.WithinRecommendedBand, RecommendedRackSpacing.Classify(20.0), "20");
            TestRunner.Eq(SpacingAdvisory.WithinRecommendedBand, RecommendedRackSpacing.Classify(16.0 - 1e-10), "16 within tolerance");
            TestRunner.Eq(SpacingAdvisory.BelowRecommendedBand, RecommendedRackSpacing.Classify(15.99), "15.99");
            TestRunner.Eq(SpacingAdvisory.AboveRecommendedBand, RecommendedRackSpacing.Classify(20.01), "20.01");
        });

        TestRunner.Add(LengthSpacing, "geometry refusals: too few points, zero-length segment, sharp bend, short bend segment, self overlap, non-finite, width", () =>
        {
            TestRunner.Eq(CorridorGeometryReason.TooFewPoints, CorridorGeometry.TryCreate(new[] { P(0, 0) }, 4.0).Reason, "one point");
            TestRunner.Eq(CorridorGeometryReason.ZeroLengthSegment, CorridorGeometry.TryCreate(new[] { P(0, 0), P(0, 0) }, 4.0).Reason, "zero length");
            TestRunner.Eq(CorridorGeometryReason.BendTooSharp, CorridorGeometry.TryCreate(new[] { P(0, 0), P(10, 0), P(0, 1) }, 4.0).Reason, "hairpin");
            TestRunner.Eq(CorridorGeometryReason.SegmentTooShortForBend, CorridorGeometry.TryCreate(new[] { P(0, 0), P(10, 0), P(10, 1), P(0, 1) }, 4.0).Reason, "1 m U-turn between two same-side right angles");
            TestRunner.True(CorridorGeometry.TryCreate(new[] { P(0, 0), P(10, 0), P(10, 1), P(20, 1) }, 4.0).Succeeded, "1 m S-jog is valid (mitres on opposite sides)");
            TestRunner.Eq(CorridorGeometryReason.SelfOverlappingFootprint, CorridorGeometry.TryCreate(new[] { P(0, 0), P(20, 0), P(20, 10), P(10, 10), P(10, -10) }, 4.0).Reason, "spiral crossing itself");
            TestRunner.Eq(CorridorGeometryReason.NonFiniteCoordinate, CorridorGeometry.TryCreate(new[] { P(0, 0), P(double.PositiveInfinity, 0) }, 4.0).Reason, "infinite");
            TestRunner.Eq(CorridorGeometryReason.WidthNotPositive, CorridorGeometry.TryCreate(new[] { P(0, 0), P(10, 0) }, 0.0).Reason, "zero width");
            TestRunner.True(CorridorGeometry.TryCreate(new[] { P(0, 0), P(10, 0), P(10, 10) }, 4.0).Succeeded, "exact right angle allowed");
        });

        TestRunner.Add(LengthSpacing, "rotation is clockwise (compass sense) and exact at 90 degrees", () =>
        {
            CorridorGeometry rotated = Geometry(4.0, P(0, 0), P(0, 10)).Rotate(90.0, P(0, 5)).Geometry!;
            TestRunner.Eq(P(-5, 5), rotated.Centreline[0], "start");
            TestRunner.Eq(P(5, 5), rotated.Centreline[1], "end");
        });
    }

    // ------------------------------------------------------------------
    // 3. Year-0 generator
    // ------------------------------------------------------------------
    private static void RegisterYear0()
    {
        TestRunner.Add(Year0, "90 x 60 m at 0 degrees, defaults: five racks at x = 9, 27, 45, 63, 81; 1200 m2 excluded = 22.22 %", () =>
        {
            Year0RackLayoutResult r = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60) });
            TestRunner.True(r.Succeeded, "succeeded");
            TestRunner.Eq(5, r.Records.Count, "rack count");
            double[] xs = { 9, 27, 45, 63, 81 };
            for (int i = 0; i < 5; i++)
            {
                CorridorRecord rec = r.Records[i];
                TestRunner.Eq(CorridorIdSequence.Format(CorridorKind.ExtractionRack, i + 1), rec.Id, "id " + i);
                TestRunner.Eq(CorridorStatus.ActiveUnplanted, rec.Status, "status " + i);
                TestRunner.Eq(P(xs[i], 0), rec.Geometry.Centreline[0], "start " + i);
                TestRunner.Eq(P(xs[i], 60), rec.Geometry.Centreline[1], "end " + i);
                TestRunner.ApproxEq(4.0, rec.WidthM, 0.0, "width " + i);
                TestRunner.Eq(0, rec.CreatedYear, "created year " + i);
                TestRunner.Eq((int?)0, rec.ConfirmedYear, "confirmed year " + i);
            }
            TestRunner.ApproxEq(1200.0, r.ExcludedGroundM2, Tight, "excluded m2");
            TestRunner.ApproxEq(5400.0, r.WoodlandM2, Tight, "woodland m2");
            TestRunner.ApproxEq(100.0 * 1200.0 / 5400.0, r.ExcludedGroundPercent, Tight, "excluded percent");
            TestRunner.Eq(SpacingAdvisory.WithinRecommendedBand, r.SpacingAdvisory, "no advisory at 18 m");
        });

        TestRunner.Add(Year0, "spacing exactly 16 m and 20 m: no advisory", () =>
        {
            Year0RackLayoutResult a = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), SpacingM = 16.0 });
            Year0RackLayoutResult b = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), SpacingM = 20.0 });
            TestRunner.Eq(SpacingAdvisory.WithinRecommendedBand, a.SpacingAdvisory, "16");
            TestRunner.Eq(SpacingAdvisory.WithinRecommendedBand, b.SpacingAdvisory, "20");
            TestRunner.Eq(6, a.Records.Count, "16 m: x = 8, 24, 40, 56, 72, 88");
            TestRunner.Eq(4, b.Records.Count, "20 m: x = 10, 30, 50, 70 (90 is the far edge, not inside the extent)");
        });

        TestRunner.Add(Year0, "spacing 15 m and 22 m: advisory raised AND racks still produced (no hard block)", () =>
        {
            Year0RackLayoutResult below = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), SpacingM = 15.0 });
            Year0RackLayoutResult above = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), SpacingM = 22.0 });
            TestRunner.True(below.Succeeded && above.Succeeded, "both succeed");
            TestRunner.Eq(SpacingAdvisory.BelowRecommendedBand, below.SpacingAdvisory, "below");
            TestRunner.Eq(SpacingAdvisory.AboveRecommendedBand, above.SpacingAdvisory, "above");
            TestRunner.Eq(6, below.Records.Count, "15 m racks");
            TestRunner.Eq(4, above.Records.Count, "22 m racks");
        });

        TestRunner.Add(Year0, "generator width 3.4 and 4.6 refused; 3.5 and 4.5 accepted and inside the 3.0-5.0 record range", () =>
        {
            foreach (double w in new[] { 3.4, 4.6, 3.4999999, 4.5000001, double.NaN })
            {
                Year0RackLayoutResult r = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), WidthM = w });
                TestRunner.Eq(Year0LayoutError.WidthOutOfRange, r.Error, "refused width " + F(w));
                TestRunner.Eq(0, r.Records.Count, "no racks for " + F(w));
                TestRunner.True(!r.IsInsideUnplantedRack(9, 30, 0), "refused layout predicate is false");
            }
            foreach (double w in new[] { 3.5, 4.5 })
            {
                Year0RackLayoutResult r = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), WidthM = w });
                TestRunner.True(r.Succeeded, "accepted width " + F(w));
                TestRunner.True(r.Records.All(x => CorridorKindRules.IsWidthAllowed(CorridorKind.ExtractionRack, x.WidthM)), "record range " + F(w));
            }
        });

        TestRunner.Add(Year0, "spacing narrower than the rack width is a hard geometric error, not spacing advice", () =>
        {
            Year0RackLayoutResult r = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), SpacingM = 3.9 });
            TestRunner.Eq(Year0LayoutError.SpacingBelowWidth, r.Error, "error");
            TestRunner.Eq(Year0LayoutError.EdgeOffsetInvalid, Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), EdgeOffsetM = -1 }).Error, "negative edge offset");
            TestRunner.Eq(Year0LayoutError.MissingBoundary, Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest()).Error, "missing boundary");
        });

        TestRunner.Add(Year0, "IsInsideUnplantedRack: inside, on edge, outside, margin-inclusive at half-width + margin, outside woodland", () =>
        {
            Year0RackLayoutResult r = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60) });
            TestRunner.True(r.IsInsideUnplantedRack(10.9, 30, 0), "inside");
            TestRunner.True(r.IsInsideUnplantedRack(11.0, 30, 0), "on edge at half-width 2.0 m");
            TestRunner.True(!r.IsInsideUnplantedRack(11.000001, 30, 0), "just outside");
            TestRunner.True(!r.IsInsideUnplantedRack(11.5, 30, 0), "outside without margin");
            TestRunner.True(r.IsInsideUnplantedRack(11.5, 30, 0.5), "exactly half-width + margin = 2.5 m is inside");
            TestRunner.True(!r.IsInsideUnplantedRack(11.500001, 30, 0.5), "just beyond half-width + margin");
            TestRunner.True(!r.IsInsideUnplantedRack(18, 30, 0.5), "between racks");
            TestRunner.True(r.IsInsideUnplantedRack(9, 0, 0), "on the woodland edge");
            TestRunner.True(!r.IsInsideUnplantedRack(9, -1, 0), "outside the woodland");
            bool threw = false;
            try
            {
                r.IsInsideUnplantedRack(9, 30, -0.1);
            }
            catch (ArgumentOutOfRangeException)
            {
                threw = true;
            }
            TestRunner.True(threw, "negative margin refused");
        });

        TestRunner.Add(Year0, "concave U at 90 degrees: each line splits into two racks; 4 x 80 = 320 m2 of 1800 m2", () =>
        {
            Year0RackLayoutResult r = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = ConcaveU(), OrientationDegrees = 90.0 });
            TestRunner.Eq(4, r.Records.Count, "rack count");
            TestRunner.Eq(P(0, 31), r.Records[0].Geometry.Centreline[0], "ER-001 start");
            TestRunner.Eq(P(20, 31), r.Records[0].Geometry.Centreline[1], "ER-001 end");
            TestRunner.Eq(P(40, 31), r.Records[1].Geometry.Centreline[0], "ER-002 start");
            TestRunner.Eq(P(0, 13), r.Records[2].Geometry.Centreline[0], "ER-003 start");
            TestRunner.Eq(P(60, 13), r.Records[3].Geometry.Centreline[1], "ER-004 end");
            TestRunner.ApproxEq(320.0, r.ExcludedGroundM2, Tight, "excluded m2");
            TestRunner.ApproxEq(100.0 * 320.0 / 1800.0, r.ExcludedGroundPercent, Tight, "excluded percent");
            TestRunner.True(!r.IsInsideUnplantedRack(30, 31, 0.0), "notch is not woodland");
        });

        TestRunner.Add(Year0, "oblique 45 degrees on a 60 m square: mouths extended so excluded ground equals the exact strip slices", () =>
        {
            Year0RackLayoutResult r = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(60, 60), OrientationDegrees = 45.0 });
            TestRunner.Eq(5, r.Records.Count, "rack count");
            double L = 60.0;
            double Below(double k) => k <= -L ? 0.0 : k <= 0.0 ? (L + k) * (L + k) / 2.0 : k <= L ? L * L - (L - k) * (L - k) / 2.0 : L * L;
            double expected = 0.0;
            double first = -L / Math.Sqrt(2.0) + 9.0;
            for (int k = 0; k < 5; k++)
            {
                double o = first + 18.0 * k;
                expected += Below(Math.Sqrt(2.0) * (o + 2.0)) - Below(Math.Sqrt(2.0) * (o - 2.0));
            }
            TestRunner.ApproxEq(expected, r.ExcludedGroundM2, 1e-6, "excluded m2 vs analytic slices");
            CorridorRecord rec = r.Records[0];
            TestRunner.ApproxEq(rec.Geometry.LengthM - 4.0, rec.Geometry.ClippedLengthM(Rectangle(60, 60)), 1e-9, "each mouth extended by half-width x cot 45 = 2 m");
        });

        TestRunner.Add(Year0, "edge offset 0 puts the first rack on the boundary edge: half its footprint counts (120 + 4 x 240 m2)", () =>
        {
            Year0RackLayoutResult r = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60), EdgeOffsetM = 0.0 });
            TestRunner.Eq(5, r.Records.Count, "x = 0, 18, 36, 54, 72");
            TestRunner.ApproxEq(60.0, r.Records[0].Geometry.ClippedLengthM(Rectangle(90, 60)), Tight, "edge rack clipped length");
            TestRunner.ApproxEq(1080.0, r.ExcludedGroundM2, Tight, "excluded m2");
        });
    }

    // ------------------------------------------------------------------
    // 4. Width range on CorridorRecord
    // ------------------------------------------------------------------
    private static void RegisterWidth()
    {
        TestRunner.Add(Width, "CorridorRecord accepts 3.0 and 5.0 m; refuses 2.999 and 5.001 m", () =>
        {
            foreach (double w in new[] { 3.0, 4.0, 5.0 })
            {
                CorridorRecordResult ok = CorridorRecord.TryCreate("ER-001", CorridorKind.ExtractionRack, CorridorStatus.Draft, Geometry(w, P(0, 0), P(10, 0)), 0);
                TestRunner.True(ok.Succeeded, "accepted " + F(w));
            }
            foreach (double w in new[] { 2.999, 2.9999999999, 5.001, 5.0000000001 })
            {
                CorridorRecordResult bad = CorridorRecord.TryCreate("ER-001", CorridorKind.ExtractionRack, CorridorStatus.Draft, Geometry(w, P(0, 0), P(10, 0)), 0);
                TestRunner.Eq(CorridorRecordReason.WidthOutOfRange, bad.Reason, "refused " + F(w));
            }
        });

        TestRunner.Add(Width, "kind profile: ER prefix, 3.0-5.0 m, default 4.0 m", () =>
        {
            CorridorKindProfile p = CorridorKindRules.For(CorridorKind.ExtractionRack);
            TestRunner.Eq("ER", p.IdPrefix, "prefix");
            TestRunner.ApproxEq(3.0, p.MinWidthM, 0.0, "min");
            TestRunner.ApproxEq(5.0, p.MaxWidthM, 0.0, "max");
            TestRunner.ApproxEq(4.0, p.DefaultWidthM, 0.0, "default");
        });

        TestRunner.Add(Width, "record defaults: traffic Unrecorded with 0 passes; not locked; harvested status cannot be created directly", () =>
        {
            CorridorRecord r = CorridorRecord.TryCreate("ER-001", CorridorKind.ExtractionRack, CorridorStatus.Draft, Geometry(4.0, P(0, 0), P(10, 0)), 0).Record!;
            TestRunner.Eq(0, r.Traffic.TrafficPassCount, "passes");
            TestRunner.Eq(SurfaceConditionBand.Unrecorded, r.Traffic.SurfaceCondition, "surface");
            TestRunner.True(!r.LockedAfterFirstExecution, "not locked");
            TestRunner.Eq(0, r.ExecutedRemovalCount, "no executions");
            TestRunner.Eq((int?)null, r.ConfirmedYear, "never confirmed");
            TestRunner.Eq(CorridorRecordReason.InvalidInitialStatus,
                CorridorRecord.TryCreate("ER-001", CorridorKind.ExtractionRack, CorridorStatus.ActiveHarvested, Geometry(4.0, P(0, 0), P(10, 0)), 0).Reason, "harvested");
            TestRunner.Eq(CorridorRecordReason.InvalidYear,
                CorridorRecord.TryCreate("ER-001", CorridorKind.ExtractionRack, CorridorStatus.Planned, Geometry(4.0, P(0, 0), P(10, 0)), 5, 4).Reason, "confirmed before created");
        });

        TestRunner.Add(Width, "planner add and resize enforce 3.0-5.0 m with WidthOutOfRange", () =>
        {
            ExtractionRackPlan plan = ThreeRackDraftPlan();
            TestRunner.Eq(RackPlanReason.WidthOutOfRange, plan.AddRack(new[] { P(70, 0), P(70, 60) }, 2.9).Reason, "add 2.9");
            RackEditResult tooWide = plan.Resize("ER-001", 5.1);
            TestRunner.Eq(RackPlanReason.WidthOutOfRange, tooWide.Reason, "resize 5.1");
            TestRunner.True(ReferenceEquals(plan, tooWide.Plan), "refusal leaves plan unchanged");
            RackEditResult ok = plan.Resize("ER-001", 3.0);
            TestRunner.True(ok.Succeeded, "resize 3.0");
            TestRunner.ApproxEq(3.0, ok.Plan.Find("ER-001")!.WidthM, 0.0, "new width");
            TestRunner.True(plan.Resize("ER-001", 5.0).Succeeded, "resize 5.0");
        });
    }

    // ------------------------------------------------------------------
    // 5. Intersection preview and Crop Trees
    // ------------------------------------------------------------------
    private static void RegisterIntersection()
    {
        TestRunner.Add(Intersection, "exact intersecting stems per rack (edge stem included, near-miss excluded)", () =>
        {
            IReadOnlyList<RackIntersectionPreview> preview = ThreeRackDraftPlan().PreviewIntersections();
            TestRunner.Eq(3, preview.Count, "three racks");
            TestRunner.SeqEq(new[] { "T01", "T02", "T03", "T05" }, preview[0].IntersectingStems.Select(s => s.TreeId), "ER-001 stems");
            TestRunner.SeqEq(new[] { "T06" }, preview[1].IntersectingStems.Select(s => s.TreeId), "ER-002 stems");
            TestRunner.SeqEq(new[] { "T08" }, preview[2].IntersectingStems.Select(s => s.TreeId), "ER-003 stems");
        });

        TestRunner.Add(Intersection, "Crop Tree inside a rack raises a warning and stays a Crop Tree, never pending", () =>
        {
            ExtractionRackPlan draft = ThreeRackDraftPlan();
            IReadOnlyList<RackIntersectionPreview> preview = draft.PreviewIntersections();
            TestRunner.SeqEq(new[] { "T05" }, preview[0].CropTreeWarningTreeIds, "warning");
            TestRunner.True(preview[0].IntersectingStems.Single(s => s.TreeId == "T05").IsCropTree, "still a Crop Tree in preview");

            RackConfirmResult confirm = draft.ConfirmPlan(3);
            TestRunner.SeqEq(new[] { "T05" }, confirm.Delta.For("ER-001")!.CropTreeConflictTreeIds, "conflict in delta");
            TestRunner.True(!confirm.Delta.Corridors.Any(c => c.PendingFellTreeIdsToAdd.Contains("T05")), "never pending");
            TestRunner.True(!confirm.Plan.GetConfirmedPendingTreeIds("ER-001").Contains("T05"), "not in pending set");
            TestRunner.True(confirm.Plan.LivingStems.Single(s => s.TreeId == "T05").IsCropTree, "still marked after confirm");
        });

        TestRunner.Add(Intersection, "stems outside the stand boundary are never intersecting, even inside the rack strip", () =>
        {
            var stems = new[] { new LivingStem("S-IN", 70, 30, 20, "SitkaSpruce", false), new LivingStem("S-OUT", 70, 65, 20, "SitkaSpruce", false) };
            ExtractionRackPlan plan = ExtractionRackPlan.Create(Rectangle(100, 60), stems).AddRack(new[] { P(70, -10), P(70, 70) }).Plan;
            TestRunner.SeqEq(new[] { "S-IN" }, plan.PreviewIntersections()[0].IntersectingStems.Select(s => s.TreeId), "only the inside stem");
        });
    }

    // ------------------------------------------------------------------
    // 6. RackWorkOrderDelta
    // ------------------------------------------------------------------
    private static void RegisterDelta()
    {
        TestRunner.Add(Delta, "first confirmation: exact add sets keyed by corridor; Draft -> Planned; nothing approved or executed", () =>
        {
            RackConfirmResult c = ThreeRackDraftPlan().ConfirmPlan(3);
            TestRunner.True(c.Succeeded, "confirmed");
            TestRunner.Eq(
                "ER-001 add=T01,T02,T03 remove= unchanged= cancelApproved= crop=T05\n" +
                "ER-002 add=T06 remove= unchanged= cancelApproved= crop=\n" +
                "ER-003 add=T08 remove= unchanged= cancelApproved= crop=\n",
                Describe(c.Delta), "delta");
            foreach (CorridorRecord r in c.Plan.Corridors)
            {
                TestRunner.Eq(CorridorStatus.Planned, r.Status, r.Id + " planned");
                TestRunner.Eq((int?)3, r.ConfirmedYear, r.Id + " confirmed year");
                TestRunner.Eq(0, r.ExecutedRemovalCount, r.Id + " executed");
                TestRunner.True(!r.LockedAfterFirstExecution, r.Id + " not locked");
                TestRunner.Eq(0, c.Plan.GetApprovedUnexecutedTreeIds(r.Id).Count, r.Id + " nothing approved");
            }
        });

        TestRunner.Add(Delta, "edit + re-confirm (+2 m): adds only T04, zero duplicate pending ids across all racks", () =>
        {
            ExtractionRackPlan moved = ThreeRackConfirmedPlan().Move("ER-001", 2.0, 0.0).Plan;
            TestRunner.Eq(CorridorStatus.Draft, moved.Find("ER-001")!.Status, "edit reopens");
            RackConfirmResult c = moved.ConfirmPlan(4);
            CorridorWorkOrderDelta d = c.Delta.For("ER-001")!;
            TestRunner.SeqEq(new[] { "T04" }, d.PendingFellTreeIdsToAdd, "add");
            TestRunner.SeqEq(Array.Empty<string>(), d.PendingFellTreeIdsToRemove, "remove");
            TestRunner.SeqEq(new[] { "T01", "T02", "T03" }, d.UnchangedTreeIds, "unchanged");
            string[] all = c.Plan.Corridors.SelectMany(r => c.Plan.GetConfirmedPendingTreeIds(r.Id)).ToArray();
            TestRunner.Eq(all.Length, all.Distinct(StringComparer.Ordinal).Count(), "no duplicate pending ids");
            TestRunner.Eq((int?)4, c.Plan.Find("ER-001")!.ConfirmedYear, "re-confirmed year");
            TestRunner.Eq((int?)3, c.Plan.Find("ER-002")!.ConfirmedYear, "untouched rack keeps its year");
        });

        TestRunner.Add(Delta, "edit + re-confirm (+3 m): T01 removed, T04 added, T02/T03 unchanged", () =>
        {
            RackConfirmResult c = ThreeRackConfirmedPlan().Move("ER-001", 3.0, 0.0).Plan.ConfirmPlan(4);
            CorridorWorkOrderDelta d = c.Delta.For("ER-001")!;
            TestRunner.SeqEq(new[] { "T04" }, d.PendingFellTreeIdsToAdd, "add");
            TestRunner.SeqEq(new[] { "T01" }, d.PendingFellTreeIdsToRemove, "remove");
            TestRunner.SeqEq(new[] { "T02", "T03" }, d.UnchangedTreeIds, "unchanged");
            TestRunner.SeqEq(Array.Empty<string>(), d.CropTreeConflictTreeIds, "Crop Tree no longer inside");
        });

        TestRunner.Add(Delta, "re-confirming without edits changes nothing", () =>
        {
            RackConfirmResult c = ThreeRackConfirmedPlan().ConfirmPlan(5);
            TestRunner.True(c.Delta.Corridors.All(d => d.PendingFellTreeIdsToAdd.Count == 0 && d.PendingFellTreeIdsToRemove.Count == 0), "no adds or removes");
            TestRunner.Eq((int?)3, c.Plan.Find("ER-001")!.ConfirmedYear, "planned racks keep their year");
        });

        TestRunner.Add(Delta, "touching racks share an edge stem: it is pending in exactly one rack (lowest sequence)", () =>
        {
            ExtractionRackPlan plan = ExtractionRackPlan.Create(Rectangle(100, 60), new[] { new LivingStem("S1", 22, 30, 20, "SitkaSpruce", false) })
                .AddRack(new[] { P(20, 0), P(20, 60) }).Plan
                .AddRack(new[] { P(24, 0), P(24, 60) }).Plan;
            TestRunner.Eq(2, plan.PreviewIntersections().Count(p => p.IntersectingStems.Count == 1), "preview shows it in both");
            RackConfirmResult c = plan.ConfirmPlan(1);
            TestRunner.True(c.Succeeded, "touching is valid");
            TestRunner.SeqEq(new[] { "S1" }, c.Delta.For("ER-001")!.PendingFellTreeIdsToAdd, "owned by ER-001");
            TestRunner.SeqEq(Array.Empty<string>(), c.Delta.For("ER-002")!.PendingFellTreeIdsToAdd, "not duplicated in ER-002");
        });

        TestRunner.Add(Delta, "confirming never approves: approved set is not extended and executed counts stay 0", () =>
        {
            ExtractionRackPlan plan = ThreeRackConfirmedPlan().ReportApprovedWork("ER-001", new[] { "T01" }).Plan;
            RackConfirmResult c = plan.Move("ER-002", 1.0, 0.0).Plan.ConfirmPlan(4);
            TestRunner.SeqEq(new[] { "T01" }, c.Plan.GetApprovedUnexecutedTreeIds("ER-001"), "approved unchanged");
            TestRunner.Eq(0, c.Plan.GetApprovedUnexecutedTreeIds("ER-002").Count, "nothing approved for ER-002");
            TestRunner.True(c.Plan.Corridors.All(r => r.ExecutedRemovalCount == 0 && !r.LockedAfterFirstExecution), "nothing executed");
        });

        TestRunner.Add(Delta, "deleted (cancelled) rack withdraws its pending ids once, then leaves the delta", () =>
        {
            RackEditResult deleted = ThreeRackConfirmedPlan().Delete("ER-003");
            TestRunner.True(deleted.Succeeded && !deleted.RequiresConsentToCancelApprovedWork, "no approved work, no consent needed");
            TestRunner.Eq(CorridorStatus.Cancelled, deleted.Plan.Find("ER-003")!.Status, "cancelled");
            RackConfirmResult c = deleted.Plan.ConfirmPlan(4);
            TestRunner.SeqEq(new[] { "T08" }, c.Delta.For("ER-003")!.PendingFellTreeIdsToRemove, "withdrawn");
            TestRunner.True(c.Plan.ConfirmPlan(5).Delta.For("ER-003") is null, "gone from later deltas");
        });
    }

    // ------------------------------------------------------------------
    // 7. Reopen and consent (zero executed removals)
    // ------------------------------------------------------------------
    private static void RegisterReopen()
    {
        TestRunner.Add(Reopen, "reopen with zero executions: Planned -> Draft and cancels nothing", () =>
        {
            ExtractionRackPlan plan = ThreeRackConfirmedPlan().ReportApprovedWork("ER-001", new[] { "T01" }).Plan;
            RackEditResult r = plan.Reopen("ER-001");
            TestRunner.True(r.Succeeded, "reopened");
            TestRunner.Eq(CorridorStatus.Draft, r.Plan.Find("ER-001")!.Status, "draft");
            TestRunner.SeqEq(new[] { "T01", "T02", "T03" }, r.Plan.GetConfirmedPendingTreeIds("ER-001"), "pending kept");
            TestRunner.SeqEq(new[] { "T01" }, r.Plan.GetApprovedUnexecutedTreeIds("ER-001"), "approved kept");
            CorridorWorkOrderDelta d = r.Plan.ConfirmPlan(4).Delta.For("ER-001")!;
            TestRunner.Eq(0, d.PendingFellTreeIdsToAdd.Count + d.PendingFellTreeIdsToRemove.Count + d.ApprovedTreeIdsToCancel.Count, "re-confirm is a no-op");
        });

        TestRunner.Add(Reopen, "edit that keeps all approved trees covered needs no consent", () =>
        {
            ExtractionRackPlan plan = ThreeRackConfirmedPlan().ReportApprovedWork("ER-001", new[] { "T01", "T02" }).Plan;
            RackEditResult r = plan.Move("ER-001", 1.0, 0.0);
            TestRunner.True(r.Succeeded, "succeeded");
            TestRunner.True(!r.RequiresConsentToCancelApprovedWork, "no consent flag");
        });

        TestRunner.Add(Reopen, "edit that would cancel approved-but-unexecuted work: refused without consent, flag set, plan unchanged", () =>
        {
            ExtractionRackPlan plan = ThreeRackConfirmedPlan().ReportApprovedWork("ER-001", new[] { "T01", "T02" }).Plan;
            RackEditResult r = plan.Move("ER-001", 3.0, 0.0);
            TestRunner.True(!r.Succeeded, "refused");
            TestRunner.Eq(RackPlanReason.ConsentRequiredToCancelApprovedWork, r.Reason, "reason");
            TestRunner.True(r.RequiresConsentToCancelApprovedWork, "RequiresConsentToCancelApprovedWork");
            TestRunner.SeqEq(new[] { "T01" }, r.ApprovedTreeIdsToCancel, "which approved trees");
            TestRunner.True(ReferenceEquals(plan, r.Plan), "same plan instance");
            TestRunner.Eq(CorridorStatus.Planned, r.Plan.Find("ER-001")!.Status, "still planned");
            TestRunner.Eq(P(10, 0), r.Plan.Find("ER-001")!.Geometry.Centreline[0], "geometry unchanged");
        });

        TestRunner.Add(Reopen, "with consent: edit applied, flag still reported, re-confirm cancels exactly the approved tree", () =>
        {
            ExtractionRackPlan plan = ThreeRackConfirmedPlan().ReportApprovedWork("ER-001", new[] { "T01", "T02" }).Plan;
            RackEditResult r = plan.Move("ER-001", 3.0, 0.0, consentToCancelApprovedWork: true);
            TestRunner.True(r.Succeeded, "applied");
            TestRunner.True(r.RequiresConsentToCancelApprovedWork, "flag reported");
            RackConfirmResult c = r.Plan.ConfirmPlan(4);
            CorridorWorkOrderDelta d = c.Delta.For("ER-001")!;
            TestRunner.SeqEq(new[] { "T01" }, d.ApprovedTreeIdsToCancel, "approved cancelled");
            TestRunner.SeqEq(new[] { "T01" }, d.PendingFellTreeIdsToRemove, "removed");
            TestRunner.SeqEq(new[] { "T02" }, c.Plan.GetApprovedUnexecutedTreeIds("ER-001"), "remaining approved");
        });

        TestRunner.Add(Reopen, "delete with approved work needs consent; with consent the rack is cancelled", () =>
        {
            ExtractionRackPlan plan = ThreeRackConfirmedPlan().ReportApprovedWork("ER-002", new[] { "T06" }).Plan;
            RackEditResult refused = plan.Delete("ER-002");
            TestRunner.Eq(RackPlanReason.ConsentRequiredToCancelApprovedWork, refused.Reason, "refused");
            TestRunner.True(refused.RequiresConsentToCancelApprovedWork, "flag");
            TestRunner.True(ReferenceEquals(plan, refused.Plan), "unchanged");
            RackEditResult ok = plan.Delete("ER-002", consentToCancelApprovedWork: true);
            TestRunner.Eq(CorridorStatus.Cancelled, ok.Plan.Find("ER-002")!.Status, "cancelled");
            TestRunner.SeqEq(new[] { "T06" }, ok.Plan.ConfirmPlan(4).Delta.For("ER-002")!.ApprovedTreeIdsToCancel, "approved withdrawn");
        });

        TestRunner.Add(Reopen, "approval reports must name pending trees", () =>
        {
            RackEditResult r = ThreeRackConfirmedPlan().ReportApprovedWork("ER-001", new[] { "T09" });
            TestRunner.Eq(RackPlanReason.TreeNotPending, r.Reason, "reason");
        });
    }

    // ------------------------------------------------------------------
    // 8. Geometry lock after first execution
    // ------------------------------------------------------------------
    private static ExtractionRackPlan HarvestedPlan() =>
        ThreeRackConfirmedPlan()
            .ReportApprovedWork("ER-001", new[] { "T01" }).Plan
            .ReportExecutedRemovals("ER-001", new[] { "T01" }).Plan;

    private static void RegisterLock()
    {
        TestRunner.Add(Lock, "first executed removal: count 1, locked, ActiveHarvested; executed tree leaves pending", () =>
        {
            ExtractionRackPlan plan = HarvestedPlan();
            CorridorRecord r = plan.Find("ER-001")!;
            TestRunner.Eq(1, r.ExecutedRemovalCount, "count");
            TestRunner.True(r.LockedAfterFirstExecution, "locked");
            TestRunner.Eq(CorridorStatus.ActiveHarvested, r.Status, "status");
            TestRunner.SeqEq(new[] { "T02", "T03" }, plan.GetConfirmedPendingTreeIds("ER-001"), "pending");
            TestRunner.SeqEq(new[] { "T01" }, plan.GetExecutedTreeIds("ER-001"), "executed");
        });

        TestRunner.Add(Lock, "move, rotate, resize, delete and reopen are each refused with GeometryLockedAfterExecution and no mutation", () =>
        {
            ExtractionRackPlan plan = HarvestedPlan();
            var attempts = new (string Name, RackEditResult Result)[]
            {
                ("move", plan.Move("ER-001", 1.0, 0.0)),
                ("move with consent", plan.Move("ER-001", 1.0, 0.0, consentToCancelApprovedWork: true)),
                ("rotate", plan.Rotate("ER-001", 10.0)),
                ("resize", plan.Resize("ER-001", 4.5)),
                ("resize out of range", plan.Resize("ER-001", 9.0)),
                ("delete", plan.Delete("ER-001", consentToCancelApprovedWork: true)),
                ("reopen", plan.Reopen("ER-001")),
            };
            foreach ((string name, RackEditResult result) in attempts)
            {
                TestRunner.True(!result.Succeeded, name + " refused");
                TestRunner.Eq(RackPlanReason.GeometryLockedAfterExecution, result.Reason, name + " reason");
                TestRunner.True(ReferenceEquals(plan, result.Plan), name + " no mutation");
            }
            TestRunner.Eq(P(10, 0), plan.Find("ER-001")!.Geometry.Centreline[0], "geometry unchanged");
            TestRunner.Eq(CorridorStatus.ActiveHarvested, plan.Find("ER-001")!.Status, "status unchanged");
        });

        TestRunner.Add(Lock, "executed removals are never reversed or re-pended, even before the stem snapshot is refreshed", () =>
        {
            ExtractionRackPlan plan = HarvestedPlan();
            TestRunner.True(plan.LivingStems.Any(s => s.TreeId == "T01"), "fixture still lists T01");
            RackConfirmResult c = plan.ConfirmPlan(4);
            CorridorWorkOrderDelta d = c.Delta.For("ER-001")!;
            TestRunner.SeqEq(Array.Empty<string>(), d.PendingFellTreeIdsToAdd, "T01 not added back");
            TestRunner.SeqEq(new[] { "T02", "T03" }, d.UnchangedTreeIds, "unchanged");
            TestRunner.Eq(1, c.Plan.Find("ER-001")!.ExecutedRemovalCount, "count kept");
            TestRunner.Eq(CorridorStatus.ActiveHarvested, c.Plan.Find("ER-001")!.Status, "still harvested");
        });

        TestRunner.Add(Lock, "execution reports: must be approved, not empty, not while reopened; counts accumulate", () =>
        {
            ExtractionRackPlan plan = HarvestedPlan();
            TestRunner.Eq(RackPlanReason.TreeNotApproved, plan.ReportExecutedRemovals("ER-001", new[] { "T02" }).Reason, "not approved");
            TestRunner.Eq(RackPlanReason.EmptyReport, plan.ReportExecutedRemovals("ER-001", Array.Empty<string>()).Reason, "empty");
            ExtractionRackPlan reopened = ThreeRackConfirmedPlan().ReportApprovedWork("ER-002", new[] { "T06" }).Plan.Reopen("ER-002").Plan;
            TestRunner.Eq(RackPlanReason.ExecutionReportWhileReopened, reopened.ReportExecutedRemovals("ER-002", new[] { "T06" }).Reason, "reopened");
            ExtractionRackPlan more = plan.ReportApprovedWork("ER-001", new[] { "T02" }).Plan.ReportExecutedRemovals("ER-001", new[] { "T02" }).Plan;
            TestRunner.Eq(2, more.Find("ER-001")!.ExecutedRemovalCount, "accumulated");
        });
    }

    // ------------------------------------------------------------------
    // 9. Overlap and zero clipped length
    // ------------------------------------------------------------------
    private static void RegisterOverlap()
    {
        TestRunner.Add(Overlap, "minClearance 3.9 m < width 4.0 m: OverlappingRacks; confirm refused atomically", () =>
        {
            ExtractionRackPlan plan = EmptyPlannerPlan()
                .AddRack(new[] { P(20, 0), P(20, 60) }).Plan
                .AddRack(new[] { P(23.9, 0), P(23.9, 60) }).Plan
                .AddRack(new[] { P(60, 0), P(60, 60) }).Plan;
            RackPlanValidation v = plan.Validate();
            TestRunner.Eq(1, v.Issues.Count, "one issue");
            TestRunner.Eq(RackValidationIssueCode.OverlappingRacks, v.Issues[0].Code, "code");
            TestRunner.Eq("ER-001", v.Issues[0].CorridorId, "first");
            TestRunner.Eq("ER-002", v.Issues[0].OtherCorridorId, "second");
            TestRunner.ApproxEq(3.9, v.Issues[0].ValueM, 1e-12, "measured clearance");
            TestRunner.ApproxEq(4.0, v.Issues[0].RequiredM, 0.0, "required");
            RackConfirmResult c = plan.ConfirmPlan(1);
            TestRunner.True(!c.Succeeded, "refused");
            TestRunner.True(ReferenceEquals(plan, c.Plan), "plan unchanged");
            TestRunner.Eq(0, c.Delta.Corridors.Count, "empty delta");
            TestRunner.True(c.Plan.Corridors.All(r => r.Status == CorridorStatus.Draft), "valid ER-003 not confirmed either");
        });

        TestRunner.Add(Overlap, "minClearance exactly equal to width (touching) is accepted", () =>
        {
            ExtractionRackPlan plan = EmptyPlannerPlan()
                .AddRack(new[] { P(20, 0), P(20, 60) }).Plan
                .AddRack(new[] { P(24, 0), P(24, 60) }).Plan;
            TestRunner.True(plan.Validate().IsValid, "valid");
        });

        TestRunner.Add(Overlap, "mixed widths 3 m and 5 m require 4 m: 3.99 rejected, 4.0 accepted", () =>
        {
            ExtractionRackPlan close = EmptyPlannerPlan()
                .AddRack(new[] { P(20, 0), P(20, 60) }, 3.0).Plan
                .AddRack(new[] { P(23.99, 0), P(23.99, 60) }, 5.0).Plan;
            TestRunner.Eq(RackValidationIssueCode.OverlappingRacks, close.Validate().Issues.Single().Code, "3.99 rejected");
            ExtractionRackPlan exact = EmptyPlannerPlan()
                .AddRack(new[] { P(20, 0), P(20, 60) }, 3.0).Plan
                .AddRack(new[] { P(24, 0), P(24, 60) }, 5.0).Plan;
            TestRunner.True(exact.Validate().IsValid, "4.0 accepted");
        });

        TestRunner.Add(Overlap, "crossing racks have minClearance 0 and are rejected", () =>
        {
            ExtractionRackPlan plan = EmptyPlannerPlan()
                .AddRack(new[] { P(20, 0), P(40, 60) }).Plan
                .AddRack(new[] { P(40, 0), P(20, 60) }).Plan;
            RackValidationIssue issue = plan.Validate().Issues.Single();
            TestRunner.ApproxEq(0.0, issue.ValueM, 0.0, "zero clearance");
        });

        TestRunner.Add(Overlap, "rack entirely outside the stand: ZeroClippedLength; confirm refused", () =>
        {
            ExtractionRackPlan plan = ThreeRackDraftPlan().AddRack(new[] { P(200, 0), P(200, 60) }).Plan;
            RackPlanValidation v = plan.Validate();
            TestRunner.Eq(RackValidationIssueCode.ZeroClippedLength, v.Issues.Single().Code, "code");
            TestRunner.Eq("ER-004", v.Issues.Single().CorridorId, "which rack");
            TestRunner.True(!plan.ConfirmPlan(1).Succeeded, "confirm refused");
        });

        TestRunner.Add(Overlap, "cancelled racks take no part in validation", () =>
        {
            ExtractionRackPlan plan = EmptyPlannerPlan()
                .AddRack(new[] { P(20, 0), P(20, 60) }).Plan
                .AddRack(new[] { P(22, 0), P(22, 60) }).Plan;
            TestRunner.True(!plan.Validate().IsValid, "overlap before delete");
            TestRunner.True(plan.Delete("ER-002").Plan.Validate().IsValid, "valid after delete");
        });
    }

    // ------------------------------------------------------------------
    // 10. Id sequence
    // ------------------------------------------------------------------
    private static void RegisterIds()
    {
        TestRunner.Add(Ids, "format and parse: ER-001, ER-999, ER-1000; malformed ids refused", () =>
        {
            TestRunner.Eq("ER-001", CorridorIdSequence.Format(CorridorKind.ExtractionRack, 1), "1");
            TestRunner.Eq("ER-999", CorridorIdSequence.Format(CorridorKind.ExtractionRack, 999), "999");
            TestRunner.Eq("ER-1000", CorridorIdSequence.Format(CorridorKind.ExtractionRack, 1000), "1000");
            TestRunner.True(CorridorIdSequence.TryParse("ER-042", CorridorKind.ExtractionRack, out int n) && n == 42, "parse 42");
            foreach (string bad in new[] { "ER-01", "ER-000", "er-001", "XR-001", "ER-0001", "ER-1a1", "", "ER-" })
            {
                TestRunner.True(!CorridorIdSequence.TryParse(bad, CorridorKind.ExtractionRack, out _), "refused '" + bad + "'");
            }
            TestRunner.Eq(CorridorRecordReason.InvalidId,
                CorridorRecord.TryCreate("ER-1", CorridorKind.ExtractionRack, CorridorStatus.Draft, Geometry(4.0, P(0, 0), P(10, 0)), 0).Reason, "record refuses malformed id");
        });

        TestRunner.Add(Ids, "planner ids are sequential and never reused after delete", () =>
        {
            ExtractionRackPlan plan = ThreeRackDraftPlan();
            TestRunner.SeqEq(new[] { "ER-001", "ER-002", "ER-003" }, plan.Corridors.Select(r => r.Id), "first three");
            RackEditResult added = plan.Delete("ER-002").Plan.AddRack(new[] { P(80, 0), P(80, 60) });
            TestRunner.SeqEq(new[] { "ER-004" }, added.CreatedCorridorIds, "next id after delete");
            TestRunner.Eq(5, added.Plan.NextSequenceNumber, "counter");
        });

        TestRunner.Add(Ids, "stem input order does not change ids, previews or deltas", () =>
        {
            ExtractionRackPlan reversed = ExtractionRackPlan.Create(Rectangle(100, 60), PlannerStems().Reverse())
                .AddParallelSet(P(10, 0), 0.0, 18.0, 3).Plan;
            TestRunner.Eq(Describe(ThreeRackDraftPlan().ConfirmPlan(3).Delta), Describe(reversed.ConfirmPlan(3).Delta), "delta identical");
        });

        TestRunner.Add(Ids, "Year-0 ids and coordinates identical for rotated and reversed boundary vertex lists", () =>
        {
            CorridorPoint2D[] ring = { P(0, 0), P(60, 0), P(60, 40), P(40, 40), P(40, 10), P(20, 10), P(20, 40), P(0, 40) };
            string baseline = Describe(Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Boundary(ring), OrientationDegrees = 30.0 }));
            for (int shift = 1; shift < ring.Length; shift++)
            {
                CorridorPoint2D[] rotated = ring.Skip(shift).Concat(ring.Take(shift)).ToArray();
                string a = Describe(Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Boundary(rotated), OrientationDegrees = 30.0 }));
                string b = Describe(Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Boundary(rotated.Reverse().ToArray()), OrientationDegrees = 30.0 }));
                TestRunner.Eq(baseline, a, "rotated by " + shift);
                TestRunner.Eq(baseline, b, "reversed, rotated by " + shift);
            }
        });
    }

    // ------------------------------------------------------------------
    // 11. Determinism
    // ------------------------------------------------------------------
    private static void RegisterDeterminism()
    {
        TestRunner.Add(Determinism, "fingerprint of representative outputs is identical when recomputed in-process", () =>
        {
            TestRunner.Eq(DeterminismFingerprint(), DeterminismFingerprint(), "fingerprint");
        });

        TestRunner.Add(Determinism, "repeated Year-0 generation and planner sequences give identical canonical text", () =>
        {
            var request = new Year0RackLayoutRequest { Boundary = ConcaveU(), OrientationDegrees = 30.0, SpacingM = 15.0, WidthM = 3.5 };
            TestRunner.Eq(Describe(Year0RackLayoutGenerator.Generate(request)), Describe(Year0RackLayoutGenerator.Generate(request)), "Year-0");
            TestRunner.Eq(
                Describe(ThreeRackConfirmedPlan().Move("ER-001", 3.0, 0.0).Plan.ConfirmPlan(4).Delta),
                Describe(ThreeRackConfirmedPlan().Move("ER-001", 3.0, 0.0).Plan.ConfirmPlan(4).Delta),
                "planner");
        });
    }
}
