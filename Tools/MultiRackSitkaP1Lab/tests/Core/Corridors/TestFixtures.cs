using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core.Corridors.Planning;
using SitkaP1.Core.Corridors.Year0;

namespace SitkaP1.Core.Corridors.Tests;

/// <summary>Hand-built boundaries, stems and plans with known answers. Synthetic test data, not survey data.</summary>
internal static class TestFixtures
{
    public static CorridorPoint2D P(double x, double z) => new(x, z);

    public static CorridorBoundaryPolygon Boundary(params CorridorPoint2D[] vertices)
    {
        CorridorBoundaryResult result = CorridorBoundaryPolygon.TryCreate(vertices);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException("Fixture boundary refused: " + result.Reason);
        }
        return result.Boundary!;
    }

    public static CorridorBoundaryPolygon Rectangle(double width, double depth) =>
        Boundary(P(0, 0), P(width, 0), P(width, depth), P(0, depth));

    /// <summary>
    /// Concave U: 60 m x 40 m with a 20 m wide notch from z = 10 up to the top edge. Enclosed: 2400 - 600 = 1800 m2.
    /// </summary>
    public static CorridorBoundaryPolygon ConcaveU() =>
        Boundary(P(0, 0), P(60, 0), P(60, 40), P(40, 40), P(40, 10), P(20, 10), P(20, 40), P(0, 40));

    public static CorridorGeometry Geometry(double width, params CorridorPoint2D[] centreline)
    {
        CorridorGeometryResult result = CorridorGeometry.TryCreate(centreline, width);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException("Fixture geometry refused: " + result.Reason);
        }
        return result.Geometry!;
    }

    /// <summary>
    /// Planner stand: 100 m x 60 m. With racks at x = 10, 28 and 46 (width 4 m):
    /// T01, T02, T03 (on the x = 12 edge) and Crop Tree T05 are inside ER-001; T04 at x = 12.5 is outside it;
    /// T06 is inside ER-002; T07 is outside ER-002; T08 is inside ER-003; T09 is in no rack.
    /// </summary>
    public static LivingStem[] PlannerStems() =>
    [
        new("T01", 10.0, 10.0, 22.0, "SitkaSpruce", false),
        new("T02", 11.5, 30.0, 24.5, "SitkaSpruce", false),
        new("T03", 12.0, 50.0, 18.0, "SitkaSpruce", false),
        new("T04", 12.5, 20.0, 30.0, "SitkaSpruce", false),
        new("T05", 9.0, 40.0, 35.0, "SitkaSpruce", true),
        new("T06", 28.0, 5.0, 21.0, "SitkaSpruce", false),
        new("T07", 30.5, 30.0, 26.0, "SitkaSpruce", false),
        new("T08", 46.0, 30.0, 27.0, "Birch", false),
        new("T09", 60.0, 30.0, 28.0, "SitkaSpruce", false),
    ];

    public static ExtractionRackPlan EmptyPlannerPlan() => ExtractionRackPlan.Create(Rectangle(100, 60), PlannerStems());

    /// <summary>Three Draft racks at x = 10, 28, 46 (ER-001..ER-003), 18 m apart, running the full 60 m depth.</summary>
    public static ExtractionRackPlan ThreeRackDraftPlan()
    {
        RackEditResult result = EmptyPlannerPlan().AddParallelSet(P(10, 0), 0.0, 18.0, 3);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException("Fixture parallel set refused: " + result.Reason);
        }
        return result.Plan;
    }

    /// <summary>The three-rack plan confirmed in year 3.</summary>
    public static ExtractionRackPlan ThreeRackConfirmedPlan()
    {
        RackConfirmResult confirm = ThreeRackDraftPlan().ConfirmPlan(3);
        if (!confirm.Succeeded)
        {
            throw new InvalidOperationException("Fixture confirm refused.");
        }
        return confirm.Plan;
    }

    public static string F(double value) => value.ToString("R", CultureInfo.InvariantCulture);

    public static string Describe(Year0RackLayoutResult result)
    {
        var sb = new StringBuilder();
        sb.Append("error=").Append(result.Error).Append(";advisory=").Append(result.SpacingAdvisory)
          .Append(";excluded=").Append(F(result.ExcludedGroundM2)).Append(";woodland=").Append(F(result.WoodlandM2))
          .Append(";percent=").Append(F(result.ExcludedGroundPercent)).Append('\n');
        foreach (CorridorRecord r in result.Records)
        {
            sb.Append(r.Id).Append('|').Append(r.Status).Append('|').Append(F(r.WidthM)).Append('|')
              .Append(r.CreatedYear.ToString(CultureInfo.InvariantCulture)).Append('|');
            foreach (CorridorPoint2D p in r.Geometry.Centreline)
            {
                sb.Append('(').Append(F(p.X)).Append(',').Append(F(p.Z)).Append(')');
            }
            sb.Append('\n');
        }
        return sb.ToString();
    }

    public static string Describe(RackWorkOrderDelta delta)
    {
        var sb = new StringBuilder();
        foreach (CorridorWorkOrderDelta c in delta.Corridors)
        {
            sb.Append(c.CorridorId)
              .Append(" add=").Append(string.Join(",", c.PendingFellTreeIdsToAdd))
              .Append(" remove=").Append(string.Join(",", c.PendingFellTreeIdsToRemove))
              .Append(" unchanged=").Append(string.Join(",", c.UnchangedTreeIds))
              .Append(" cancelApproved=").Append(string.Join(",", c.ApprovedTreeIdsToCancel))
              .Append(" crop=").Append(string.Join(",", c.CropTreeConflictTreeIds))
              .Append('\n');
        }
        return sb.ToString();
    }

    /// <summary>
    /// Canonical text of representative engine outputs (Year-0 layouts on three boundaries plus a confirm / edit /
    /// re-confirm planner sequence), hashed with SHA-256. Printed in the summary line so two process runs can be
    /// compared byte-for-byte.
    /// </summary>
    public static string DeterminismFingerprint()
    {
        var sb = new StringBuilder();
        sb.Append(Describe(Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(90, 60) })));
        sb.Append(Describe(Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = ConcaveU(), OrientationDegrees = 90.0 })));
        sb.Append(Describe(Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = Rectangle(60, 60), OrientationDegrees = 45.0 })));
        sb.Append(Describe(Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest { Boundary = ConcaveU(), OrientationDegrees = 30.0, SpacingM = 15.0, WidthM = 3.5 })));

        RackConfirmResult first = ThreeRackDraftPlan().ConfirmPlan(3);
        sb.Append(Describe(first.Delta));
        RackEditResult moved = first.Plan.Move("ER-001", 3.0, 0.0);
        sb.Append(Describe(moved.Plan.ConfirmPlan(4).Delta));
        foreach (RackSpacingReading reading in moved.Plan.Validate().Spacing)
        {
            sb.Append(reading.CorridorIdA).Append('-').Append(reading.CorridorIdB).Append('=').Append(F(reading.CentrelineSpacingM))
              .Append(':').Append(reading.Advisory).Append('\n');
        }

        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(sb.ToString()));
        return Convert.ToHexString(hash).ToLowerInvariant().Substring(0, 16);
    }
}
