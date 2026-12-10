using SitkaP1.Core;
using static SitkaP1.Demo1Rectangular.Tests.TestRunner;

namespace SitkaP1.Demo1Rectangular.Tests;

internal static class SurroundTests
{
    internal static void CheckAllSizes()
    {
        for (int width = 30; width <= 120; width++)
        for (int length = 30; length <= 120; length++)
        for (int racks = 2; racks <= 8; racks++)
            CheckGeometry(RectangularSurroundAnchors.Create(width, length, racks), width, length, racks, 2, 4);

        var tie = RectangularSurroundAnchors.Create(40, 40, 2);
        Equal(0, tie.MainEntrance.RackIndex, "Symmetric tie chooses the lower rack index");
        var asymmetric = RectangularSurroundAnchors.Create(31, 40, 6);
        Equal(3, asymmetric.MainEntrance.RackIndex, "Millimetre flooring can make the upper central rack nearer");
    }

    internal static void CheckCustomGeometry()
    {
        var anchors = RectangularSurroundAnchors.Create(60, 80, 3, setbackMetres: 3.25, gatewayWidthMetres: 6.5);
        CheckGeometry(anchors, 60, 80, 3, 3.25, 6.5);
        RejectsGeometry("setbackMetres", () => RectangularSurroundAnchors.Create(60, 80, 3, setbackMetres: double.NaN));
        RejectsGeometry("setbackMetres", () => RectangularSurroundAnchors.Create(60, 80, 3, setbackMetres: 30));
        RejectsGeometry("gatewayWidthMetres", () => RectangularSurroundAnchors.Create(40, 40, 2, gatewayWidthMetres: 0));
        RejectsGeometry("gatewayWidthMetres", () => RectangularSurroundAnchors.Create(40, 40, 2, gatewayWidthMetres: double.PositiveInfinity));
        RejectsGeometry("gatewayWidthMetres", () => RectangularSurroundAnchors.Create(40, 40, 2, gatewayWidthMetres: 21));
    }

    internal static void CheckGeometry(RectangularSurroundAnchors anchors, int width, int length, int racks,
        double setback, double gatewayWidth)
    {
        Equal((double)width, anchors.WidthMetres, "Surround width in metres");
        Equal((double)length, anchors.LengthMetres, "Surround length in metres");
        Equal(racks, anchors.RackCount, "Surround rack count");
        Equal(setback, anchors.SetbackMetres, "Surround setback in metres");
        CheckRectangle(anchors.OuterBoundary, width, length, 0);
        CheckRectangle(anchors.HedgerowSetbackOutline, width, length, setback);

        int nearestRack = 0;
        long nearestDistance = long.MaxValue;
        for (int i = 0; i < racks; i++)
        {
            long left = i * width * 1_000L / racks;
            long right = (i + 1) * width * 1_000L / racks;
            double x = (left + right) / 2_000.0;
            var ends = anchors.RackEndAlignmentPoints[i];
            Equal(i, ends.RackIndex, "Rack indices are sequential");
            Equal(new RectangularSurroundPoint(x, 0), ends.South, "South rack end from integer boundaries");
            Equal(new RectangularSurroundPoint(x, length), ends.North, "North rack end from integer boundaries");
            long distance = Math.Abs(left + right - width * 1_000L);
            if (distance < nearestDistance)
            {
                nearestDistance = distance;
                nearestRack = i;
            }
        }

        var gate = anchors.MainEntrance;
        Equal(nearestRack, gate.RackIndex, "Entrance rack is nearest the width midpoint");
        Equal(anchors.RackEndAlignmentPoints[nearestRack].South, gate.Centre, "Entrance aligns to the south rack end");
        Equal("South", gate.OutwardDirection, "Entrance direction label");
        Equal(new RectangularSurroundPoint(0, -1), gate.OutwardUnitNormal, "Entrance outward unit normal");
        Equal(gatewayWidth, gate.WidthMetres, "Gateway width in metres");
        Equal(setback, gate.DepthMetres, "Entrance depth in metres");
        double minX = gate.Centre.X - gate.WidthMetres / 2;
        double maxX = gate.Centre.X + gate.WidthMetres / 2;
        double minY = gate.Centre.Y + gate.DepthMetres * gate.OutwardUnitNormal.Y;
        Check(double.IsFinite(minX) && double.IsFinite(maxX) && double.IsFinite(minY), "Finite entrance bounds");
        Check(minX >= 0 && maxX <= width && maxX > minX && gate.WidthMetres > 0, "Positive entrance width within the south frontage");
        Check(gate.Centre.Y == 0 && minY == -setback, "Entrance lies in the exterior strip and only touches the woodland at y = 0");

        var repeat = RectangularSurroundAnchors.Create(width, length, racks, setback, gatewayWidth);
        Equal(anchors, repeat, "Same inputs give equal surrounds");
        Equal(gate, repeat.MainEntrance, "Same inputs give equal entrances");
        Check(anchors.OuterBoundary.SequenceEqual(repeat.OuterBoundary), "Boundary coordinates repeat");
        Check(anchors.HedgerowSetbackOutline.SequenceEqual(repeat.HedgerowSetbackOutline), "Setback coordinates repeat");
        Check(anchors.RackEndAlignmentPoints.SequenceEqual(repeat.RackEndAlignmentPoints), "Rack ends repeat");
    }

    private static void CheckRectangle(IReadOnlyList<RectangularSurroundPoint> corners, int width, int length, double inset)
    {
        var expected = new RectangularSurroundPoint[]
        {
            new(inset, inset), new(width - inset, inset), new(width - inset, length - inset), new(inset, length - inset),
        };
        Check(corners.SequenceEqual(expected), "Rectangle has four counter-clockwise corners starting in the southwest");
        foreach (var corner in corners)
            Check(double.IsFinite(corner.X) && double.IsFinite(corner.Y) && corner.X >= 0 && corner.X <= width
                && corner.Y >= 0 && corner.Y <= length, "Rectangle corners are finite and inside the plot bounds");
    }
}
