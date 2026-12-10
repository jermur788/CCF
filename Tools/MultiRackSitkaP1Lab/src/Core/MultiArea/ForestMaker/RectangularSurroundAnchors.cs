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
    private const double MaxSetbackMetres = ForestMakerBounds.MinSideM;
    internal const double DefaultGatewayWidthMetres = 4.0;

    internal double WidthMetres { get; }
    internal double LengthMetres { get; }
    internal int RackCount => RackEndAlignmentPoints.Count;
    internal double SetbackMetres => MainEntrance.DepthMetres;
    internal IReadOnlyList<RectangularSurroundPoint> OuterBoundary { get; }
    /// <summary>The outer boundary offset outward by the setback on all four sides.</summary>
    internal IReadOnlyList<RectangularSurroundPoint> HedgerowSetbackOutline { get; }
    internal RectangularEntrance MainEntrance { get; }
    internal IReadOnlyList<RectangularRackEnds> RackEndAlignmentPoints { get; }

    private RectangularSurroundAnchors(int widthM, int lengthM, double setbackMetres,
        RectangularEntrance entrance, RectangularRackEnds[] rackEnds)
    {
        WidthMetres = widthM;
        LengthMetres = lengthM;
        OuterBoundary = Rectangle(0, 0, widthM, lengthM);
        HedgerowSetbackOutline = Rectangle(-setbackMetres, -setbackMetres,
            widthM + setbackMetres, lengthM + setbackMetres);
        MainEntrance = entrance;
        RackEndAlignmentPoints = Array.AsReadOnly(rackEnds);
    }

    /// <summary>
    /// Derives the counter-clockwise outlines and rack ends from the Demo 1 integer millimetre rack layout, including its
    /// boundary cell-ownership rule, so they match the generated racks. The entrance projects out from Y = 0. If two rack centres are equally near the midpoint, the lower index wins.
    /// The setback must be finite and positive, enlarge both dimensions at double precision, and be at most 30 m
    /// (the smallest supported plot side). The gateway width must be finite and positive, fit within its rack and the
    /// south frontage, and give distinct west and east edges at double precision. The entrance's outer edge lies on the
    /// hedge's south edge.
    /// </summary>
    /// <exception cref="P1Refusal">
    /// The dimensions violate Forest Maker bounds, or the setback or gateway fails the checks above
    /// (<c>RectangularSurroundSetbackOutOfRange</c> or <c>RectangularSurroundGatewayWidthOutOfRange</c>).
    /// </exception>
    internal static RectangularSurroundAnchors Create(int widthM, int lengthM, int laneCount,
        double setbackMetres = DefaultSetbackMetres, double gatewayWidthMetres = DefaultGatewayWidthMetres)
    {
        ForestMakerBounds.RequireRectangleBounds(widthM, lengthM, laneCount);
        long widthMm = widthM * 1_000L;
        ForestMakerGenerator.RequireOwnedBoundariesOffCellCentres(widthMm, laneCount);

        if (!double.IsFinite(setbackMetres) || setbackMetres <= 0 || setbackMetres > MaxSetbackMetres
            || widthM + setbackMetres <= widthM || lengthM + setbackMetres <= lengthM)
            throw new P1Refusal("RectangularSurroundSetbackOutOfRange",
                "setbackMetres must be finite, positive, at most 30 m, and extend beyond every boundary edge");

        var lanes = ForestMakerGenerator.LaneRectangles(widthMm, lengthM * 1_000L, laneCount, westernRackOwnsCentredCells: true);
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

        var rack = lanes[entranceRack];
        double rackWidthMetres = (rack.X1Mm - rack.X0Mm) / 1_000.0;
        double gatewayCentreX = rackEnds[entranceRack].South.X;
        if (!double.IsFinite(gatewayWidthMetres) || gatewayWidthMetres <= 0
            || gatewayWidthMetres > rackWidthMetres || gatewayWidthMetres > widthM
            // A tiny positive width can vanish when halved and added to the centre, leaving coincident edges.
            || gatewayCentreX - gatewayWidthMetres / 2 == gatewayCentreX + gatewayWidthMetres / 2)
            throw new P1Refusal("RectangularSurroundGatewayWidthOutOfRange",
                "gatewayWidthMetres must be finite, positive, fit in its rack and the south frontage, and give distinct edges");

        var entrance = new RectangularEntrance(entranceRack, rackEnds[entranceRack].South, gatewayWidthMetres, setbackMetres);
        return new RectangularSurroundAnchors(widthM, lengthM, setbackMetres, entrance, rackEnds);
    }

    // All coordinates are derived from these five inputs.
    public bool Equals(RectangularSurroundAnchors? other) => other is not null
        && WidthMetres == other.WidthMetres && LengthMetres == other.LengthMetres && RackCount == other.RackCount
        && SetbackMetres == other.SetbackMetres && MainEntrance.WidthMetres == other.MainEntrance.WidthMetres;

    public override int GetHashCode() =>
        HashCode.Combine(WidthMetres, LengthMetres, RackCount, SetbackMetres, MainEntrance.WidthMetres);

    private static IReadOnlyList<RectangularSurroundPoint> Rectangle(double west, double south, double east, double north) =>
        Array.AsReadOnly(new RectangularSurroundPoint[]
        {
            new(west, south), new(east, south), new(east, north), new(west, north),
        });
}
