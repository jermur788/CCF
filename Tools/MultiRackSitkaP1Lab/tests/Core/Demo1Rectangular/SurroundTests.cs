using SitkaP1.Core;
using static SitkaP1.Demo1Rectangular.Tests.TestRunner;

namespace SitkaP1.Demo1Rectangular.Tests;

internal static class SurroundTests
{
    internal static void CheckAllSizes()
    {
        // The Demo 1 boundary ownership rule gives every in-range width and rack count a valid layout.
        for (int width = 30; width <= 120; width++)
        for (int racks = 2; racks <= 8; racks++)
        for (int length = 30; length <= 120; length++)
        {
            double gateway = DefaultGatewayThatFits(width, racks);
            CheckGeometry(RectangularSurroundAnchors.Create(width, length, racks, gatewayWidthMetres: gateway),
                width, length, racks, 2, gateway);
        }

        var tie = RectangularSurroundAnchors.Create(40, 40, 2);
        Equal(0, tie.MainEntrance.RackIndex, "Symmetric tie chooses the lower rack index");
        var asymmetric = RectangularSurroundAnchors.Create(31, 40, 6);
        Equal(3, asymmetric.MainEntrance.RackIndex, "Millimetre flooring can make the upper central rack nearer");
    }

    internal static void CheckCustomGeometry()
    {
        var anchors = RectangularSurroundAnchors.Create(60, 80, 3, setbackMetres: 3.25, gatewayWidthMetres: 6.5);
        CheckGeometry(anchors, 60, 80, 3, 3.25, 6.5);
        var atLimits = RectangularSurroundAnchors.Create(60, 80, 3, setbackMetres: 30, gatewayWidthMetres: 20);
        CheckGeometry(atLimits, 60, 80, 3, 30, 20);
        var narrowRack = RectangularSurroundAnchors.Create(32, 40, 8);
        CheckGeometry(narrowRack, 32, 40, 8, 2, 4);
        // These floor boundaries land on cell centres; the owned layout still derives a surround.
        foreach (int width in new[] { 30, 31, 33 })
        {
            double gateway = DefaultGatewayThatFits(width, 8);
            CheckGeometry(RectangularSurroundAnchors.Create(width, 40, 8, gatewayWidthMetres: gateway), width, 40, 8, 2, gateway);
        }
    }

    internal static void CheckInvalidInputs()
    {
        Refuses("ForestMakerWidthOutOfRange", () => RectangularSurroundAnchors.Create(29, 40, 2));
        Refuses("ForestMakerLengthOutOfRange", () => RectangularSurroundAnchors.Create(40, 121, 2));
        Refuses("ForestMakerLaneCountOutOfRange", () => RectangularSurroundAnchors.Create(40, 40, 9));
        foreach (double setback in new[] { double.NaN, double.PositiveInfinity, -1, 0, double.Epsilon, 30.01 })
            Refuses("RectangularSurroundSetbackOutOfRange",
                () => RectangularSurroundAnchors.Create(60, 80, 3, setbackMetres: setback));

        // double.Epsilon is positive and fits the rack, but 30 - eps/2 and 30 + eps/2 both round to 30.0.
        foreach (double width in new[] { double.NaN, double.PositiveInfinity, -1, 0, double.Epsilon, 20.001, 60 })
            Refuses("RectangularSurroundGatewayWidthOutOfRange",
                () => RectangularSurroundAnchors.Create(60, 80, 3, gatewayWidthMetres: width));
        Refuses("RectangularSurroundGatewayWidthOutOfRange",
            () => RectangularSurroundAnchors.Create(32, 40, 8, gatewayWidthMetres: 4.001));
    }

    /// <summary>
    /// The default 4 m gateway, or 3 m where racks are narrower than 4 m (30 and 31 m plots with 8 racks); the gateway
    /// must fit inside its rack.
    /// </summary>
    internal static double DefaultGatewayThatFits(int width, int racks) =>
        width < RectangularSurroundAnchors.DefaultGatewayWidthMetres * racks ? 3 : RectangularSurroundAnchors.DefaultGatewayWidthMetres;

    internal static void CheckGeometry(RectangularSurroundAnchors anchors, int width, int length, int racks,
        double setback, double gatewayWidth)
    {
        Equal((double)width, anchors.WidthMetres, "Surround width in metres");
        Equal((double)length, anchors.LengthMetres, "Surround length in metres");
        Equal(racks, anchors.RackCount, "Surround rack count");
        Equal(setback, anchors.SetbackMetres, "Surround setback in metres");
        var boundary = anchors.OuterBoundary;
        var hedge = anchors.HedgerowSetbackOutline;
        CheckRectangle(boundary);
        CheckRectangle(hedge);
        Equal(new RectangularSurroundPoint(0, 0), boundary[0], "Boundary starts at the origin");
        Equal(new RectangularSurroundPoint(width, length), boundary[2], "Boundary reaches the north-east plot corner");
        Check(boundary.All(point => StrictlyEncloses(hedge, point)), "Hedge strictly encloses the woodland boundary");
        Equal(setback, boundary[0].X - hedge[0].X, "West setback");
        Equal(setback, boundary[0].Y - hedge[0].Y, "South setback");
        Equal(setback, hedge[2].X - boundary[2].X, "East setback");
        Equal(setback, hedge[2].Y - boundary[2].Y, "North setback");

        double previousX = boundary[0].X;
        for (int i = 0; i < racks; i++)
        {
            var ends = anchors.RackEndAlignmentPoints[i];
            Equal(i, ends.RackIndex, "Rack indices are sequential");
            var southEnd = ends.South ?? throw new InvalidOperationException("Missing south rack end");
            var northEnd = ends.North ?? throw new InvalidOperationException("Missing north rack end");
            Equal(southEnd.X, northEnd.X, "Rack runs north-south");
            Equal(boundary[0].Y, southEnd.Y, "South rack end is on the south boundary");
            Equal(boundary[2].Y, northEnd.Y, "North rack end is on the north boundary");
            Check(southEnd.X > previousX && southEnd.X < boundary[2].X, "Rack ends are ordered within the frontage");
            previousX = southEnd.X;
        }

        var gate = anchors.MainEntrance;
        Equal(anchors.RackEndAlignmentPoints[gate.RackIndex].South, gate.Centre, "Entrance aligns to the south rack end");
        Equal("South", gate.OutwardDirection, "Entrance direction label");
        Equal(new RectangularSurroundPoint(0, -1), gate.OutwardUnitNormal, "Entrance outward unit normal");
        Equal(gatewayWidth, gate.WidthMetres, "Gateway width in metres");
        Equal(setback, gate.DepthMetres, "Entrance depth in metres");
        double west = gate.Centre.X - gate.WidthMetres / 2;
        double east = gate.Centre.X + gate.WidthMetres / 2;
        double south = gate.Centre.Y + gate.DepthMetres * gate.OutwardUnitNormal.Y;
        Check(west >= boundary[0].X && east <= boundary[1].X && east > west, "Entrance fits within the south frontage");
        Equal(hedge[0].Y, south, "Outer edge of the entrance lies on the hedge's south edge");

        var repeat = RectangularSurroundAnchors.Create(width, length, racks, setback, gatewayWidth);
        Equal(anchors, repeat, "Same inputs give equal surrounds");
        Equal(gate, repeat.MainEntrance, "Same inputs give equal entrances");
        Check(boundary.SequenceEqual(repeat.OuterBoundary), "Boundary coordinates repeat");
        Check(hedge.SequenceEqual(repeat.HedgerowSetbackOutline), "Setback coordinates repeat");
        Check(anchors.RackEndAlignmentPoints.SequenceEqual(repeat.RackEndAlignmentPoints), "Rack ends repeat");
    }

    internal static bool StrictlyEncloses(IReadOnlyList<RectangularSurroundPoint> corners, RectangularSurroundPoint point) =>
        corners[0].X < point.X && point.X < corners[2].X && corners[0].Y < point.Y && point.Y < corners[2].Y;

    private static void CheckRectangle(IReadOnlyList<RectangularSurroundPoint> corners)
    {
        Equal(4, corners.Count, "A rectangle has four corners");
        Check(corners.All(point => double.IsFinite(point.X) && double.IsFinite(point.Y)), "Corner coordinates are finite");
        var (sw, se, ne, nw) = (corners[0], corners[1], corners[2], corners[3]);
        Check(sw.X == nw.X && se.X == ne.X && sw.X < se.X
            && sw.Y == se.Y && nw.Y == ne.Y && sw.Y < nw.Y,
            "Rectangle corners start in the south-west and run counter-clockwise");
    }
}
