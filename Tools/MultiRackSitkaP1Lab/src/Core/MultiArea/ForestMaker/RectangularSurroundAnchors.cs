namespace SitkaP1.Core;

/// <summary>A point in flat local metres, with positive X east and positive Y north.</summary>
internal readonly record struct RectangularSurroundPoint(double X, double Y);

/// <summary>Centre points at the south and north ends of one zero-based rack.</summary>
internal readonly record struct RectangularRackEnds(int RackIndex, RectangularSurroundPoint South, RectangularSurroundPoint North);

/// <summary>The entrance mouth is centred on the boundary. Its depth extends outward along the unit normal.</summary>
internal readonly record struct RectangularEntrance(
    int RackIndex, RectangularSurroundPoint Centre, double WidthMetres, double DepthMetres)
{
    internal string OutwardDirection => "South";
    internal RectangularSurroundPoint OutwardUnitNormal => new(0, -1);
}

/// <summary>Flat geometry for the rectangular woodland and its surroundings.</summary>
internal sealed record RectangularSurroundAnchors
{
    internal const double DefaultSetbackMetres = 2.0;
    internal const double DefaultGatewayWidthMetres = 4.0;

    internal double WidthMetres { get; }
    internal double LengthMetres { get; }
    internal int RackCount => RackEndAlignmentPoints.Count;
    internal double SetbackMetres => MainEntrance.DepthMetres;
    internal IReadOnlyList<RectangularSurroundPoint> OuterBoundary { get; }
    internal IReadOnlyList<RectangularSurroundPoint> HedgerowSetbackOutline { get; }
    internal RectangularEntrance MainEntrance { get; }
    internal IReadOnlyList<RectangularRackEnds> RackEndAlignmentPoints { get; }

    private RectangularSurroundAnchors(int widthM, int lengthM, double setbackMetres,
        RectangularEntrance entrance, RectangularRackEnds[] rackEnds)
    {
        WidthMetres = widthM;
        LengthMetres = lengthM;
        OuterBoundary = Rectangle(widthM, lengthM, 0);
        HedgerowSetbackOutline = Rectangle(widthM, lengthM, setbackMetres);
        MainEntrance = entrance;
        RackEndAlignmentPoints = Array.AsReadOnly(rackEnds);
    }

    /// <summary>
    /// Derives the counter-clockwise outlines and rack ends from the shared integer millimetre layout.
    /// The entrance projects out from Y = 0. If two rack centres are equally near the midpoint, the lower index wins.
    /// The setback must leave a positive-area inner outline and the gateway must fit along the south side.
    /// </summary>
    internal static RectangularSurroundAnchors Create(int widthM, int lengthM, int laneCount,
        double setbackMetres = DefaultSetbackMetres, double gatewayWidthMetres = DefaultGatewayWidthMetres)
    {
        ForestMakerBounds.RequireRectangleBounds(widthM, lengthM, laneCount);
        if (!double.IsFinite(setbackMetres) || setbackMetres <= 0 || setbackMetres >= Math.Min(widthM, lengthM) / 2.0)
            throw new ArgumentOutOfRangeException(nameof(setbackMetres), "The setback must leave a positive-area inner outline.");

        long widthMm = widthM * 1_000L;
        var lanes = ForestMakerGenerator.LaneRectangles(widthMm, lengthM * 1_000L, laneCount);
        var rackEnds = new RectangularRackEnds[laneCount];
        int entranceRack = 0;
        long nearestDistance = long.MaxValue;
        foreach (var lane in lanes)
        {
            long centreXTwiceMm = lane.X0Mm + lane.X1Mm;
            double centreX = centreXTwiceMm / 2_000.0;
            rackEnds[lane.Index] = new(lane.Index, new(centreX, 0), new(centreX, lengthM));
            long distance = Math.Abs(centreXTwiceMm - widthMm);
            if (distance < nearestDistance)
            {
                entranceRack = lane.Index;
                nearestDistance = distance;
            }
        }

        var centre = rackEnds[entranceRack].South;
        double maxWidth = 2.0 * Math.Min(centre.X, widthM - centre.X);
        if (!double.IsFinite(gatewayWidthMetres) || gatewayWidthMetres <= 0 || gatewayWidthMetres > maxWidth)
            throw new ArgumentOutOfRangeException(nameof(gatewayWidthMetres), "The gateway must fit along the south side.");

        var entrance = new RectangularEntrance(entranceRack, centre, gatewayWidthMetres, setbackMetres);
        return new RectangularSurroundAnchors(widthM, lengthM, setbackMetres, entrance, rackEnds);
    }

    // All coordinates are derived from these five inputs.
    public bool Equals(RectangularSurroundAnchors? other) => other is not null
        && WidthMetres == other.WidthMetres && LengthMetres == other.LengthMetres && RackCount == other.RackCount
        && SetbackMetres == other.SetbackMetres && MainEntrance.WidthMetres == other.MainEntrance.WidthMetres;

    public override int GetHashCode() =>
        HashCode.Combine(WidthMetres, LengthMetres, RackCount, SetbackMetres, MainEntrance.WidthMetres);

    private static IReadOnlyList<RectangularSurroundPoint> Rectangle(double width, double length, double inset) =>
        Array.AsReadOnly(new RectangularSurroundPoint[]
        {
            new(inset, inset), new(width - inset, inset), new(width - inset, length - inset), new(inset, length - inset),
        });
}
