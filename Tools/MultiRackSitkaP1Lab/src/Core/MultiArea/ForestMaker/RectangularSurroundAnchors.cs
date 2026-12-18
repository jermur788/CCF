namespace SitkaP1.Core;

/// <summary>A point in flat local metres, with positive X east and positive Y north.</summary>
internal readonly record struct RectangularSurroundPoint(double X, double Y);

/// <summary>Centre points at the two ends of one rack. Custom racks run west to east.</summary>
internal readonly record struct RectangularRackEnds(int RackIndex,
    RectangularSurroundPoint? South = null, RectangularSurroundPoint? North = null,
    RectangularSurroundPoint? West = null, RectangularSurroundPoint? East = null);

/// <summary>
/// The entrance mouth is centred on the boundary. Its depth extends outward along the unit normal. On a woodland with
/// extraction corridors the entrance is centred on corridor <see cref="CorridorIndex"/>, which runs between rack
/// <see cref="RackIndex"/> and the next rack; otherwise <see cref="CorridorIndex"/> is null and the entrance is centred
/// on rack <see cref="RackIndex"/>.
/// </summary>
internal readonly record struct RectangularEntrance(
    int RackIndex, RectangularSurroundPoint Centre, double WidthMetres, double DepthMetres)
{
    /// <summary>Zero-based extraction corridor (in rack order) the entrance opens onto; null when it opens onto a rack.</summary>
    internal int? CorridorIndex { get; init; }

    internal bool OnWestEdge { get; init; }
    internal string OutwardDirection => OnWestEdge ? "West" : "South";
    internal RectangularSurroundPoint OutwardUnitNormal => OnWestEdge ? new(-1, 0) : new(0, -1);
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

    /// <summary>
    /// True when the entrance opens onto a cleared extraction corridor (<see cref="CreateForRecipe"/> with a recipe that
    /// carries <see cref="ForestMakerRecipe.ClearExtractionRackCorridors"/>); false for the original rack-centre entrance.
    /// </summary>
    internal bool EntranceOnExtractionCorridor => MainEntrance.CorridorIndex is not null;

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
    /// hedge's south edge. This overload always centres the entrance on a rack (the original placement); a woodland with
    /// extraction corridors uses <see cref="CreateForRecipe"/>.
    /// </summary>
    /// <exception cref="P1Refusal">
    /// The dimensions violate Forest Maker bounds, or the setback or gateway fails the checks above
    /// (<c>RectangularSurroundSetbackOutOfRange</c> or <c>RectangularSurroundGatewayWidthOutOfRange</c>).
    /// </exception>
    internal static RectangularSurroundAnchors Create(int widthM, int lengthM, int laneCount,
        double setbackMetres = DefaultSetbackMetres, double gatewayWidthMetres = DefaultGatewayWidthMetres) =>
        Create(widthM, lengthM, laneCount, setbackMetres, gatewayWidthMetres, entranceOnCorridor: false);

    /// <summary>
    /// The surround for a rectangular recipe. A Demo 1 recipe with <see cref="ForestMakerRecipe.ClearExtractionRackCorridors"/>
    /// gets its entrance on a cleared extraction corridor, so the incoming track meets no standing tree inside the gateway:
    /// the gateway centre X equals that corridor's centre-line X (<see cref="Year0RackClearance.Demo1CorridorCentresMm"/>), chosen
    /// by <see cref="EntranceCorridorIndex"/>: the central corridor when there is an odd number of corridors, otherwise the
    /// western inner corridor closest to the centre. The gateway must then fit within the 4.0 m corridor (and the south frontage); the
    /// default 4.0 m gateway fits exactly. Custom extraction racks follow the same index rule south to north
    /// with the gateway on the west edge. Without clearance the original rack-centre placement applies.
    /// </summary>
    /// <exception cref="P1Refusal">As <see cref="Create(int, int, int, double, double)"/>.</exception>
    internal static RectangularSurroundAnchors CreateForRecipe(ForestMakerRecipe recipe,
        double setbackMetres = DefaultSetbackMetres, double gatewayWidthMetres = DefaultGatewayWidthMetres)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        return Create(recipe.WidthM, recipe.LengthM, recipe.LaneCount, setbackMetres, gatewayWidthMetres,
            entranceOnCorridor: recipe.ClearExtractionRackCorridors,
            customCentres: recipe.ClearExtractionRackCorridors && recipe.CustomWoodland is not null
                ? Year0RackClearance.CustomCorridorCentresMm(recipe) : null);
    }

    /// <summary>
    /// The extraction corridor an entrance opens onto, from the engine's corridor list in rack order:
    /// <c>corridors[(corridors.Count - 1) / 2]</c>. With an odd number of corridors (an even number of racks) that is the
    /// central corridor; with an even number (an odd number of racks) it is the earlier of the two inner corridors closest to
    /// the stand's centre line. Null when there are no corridors. A pure index rule, so it never depends on millimetre rounding.
    /// </summary>
    internal static int? EntranceCorridorIndex(IReadOnlyList<long> corridorCentresMm)
    {
        ArgumentNullException.ThrowIfNull(corridorCentresMm);
        int count = corridorCentresMm.Count;
        return count == 0 ? null : (count - 1) / 2;
    }

    private static RectangularSurroundAnchors Create(int widthM, int lengthM, int laneCount,
        double setbackMetres, double gatewayWidthMetres, bool entranceOnCorridor, long[]? customCentres = null)
    {
        ForestMakerBounds.RequireRectangleBounds(widthM, lengthM, laneCount);
        long widthMm = widthM * 1_000L;
        if (customCentres is null)
            ForestMakerGenerator.RequireOwnedBoundariesOffCellCentres(widthMm, laneCount);

        if (!double.IsFinite(setbackMetres) || setbackMetres <= 0 || setbackMetres > MaxSetbackMetres
            || widthM + setbackMetres <= widthM || lengthM + setbackMetres <= lengthM)
            throw new P1Refusal("RectangularSurroundSetbackOutOfRange",
                "setbackMetres must be finite, positive, at most 30 m, and extend beyond every boundary edge");

        if (customCentres is not null)
        {
            var ends = new RectangularRackEnds[laneCount];
            long south = 0;
            for (int i = 0; i < laneCount; i++)
            {
                long north = i == laneCount - 1 ? lengthM * 1000L : customCentres[i];
                double z = (south + north) / 2000.0;
                ends[i] = new(i, West: new(0, z), East: new(widthM, z));
                south = north;
            }
            int index = EntranceCorridorIndex(customCentres)!.Value;
            double centreZ = customCentres[index] / 1000.0;
            RequireGatewayWidth(gatewayWidthMetres, Year0RackClearance.Demo1CorridorWidthM, lengthM, centreZ);
            var westGate = new RectangularEntrance(index, new(0, centreZ), gatewayWidthMetres, setbackMetres)
                { OnWestEdge = true, CorridorIndex = index };
            return new RectangularSurroundAnchors(widthM, lengthM, setbackMetres, westGate, ends);
        }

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
        // The opening the gateway must fit: its rack, or on a corridor woodland its cleared corridor.
        double openingWidthMetres = (rack.X1Mm - rack.X0Mm) / 1_000.0;
        var entranceCentre = rackEnds[entranceRack].South!.Value;
        int? corridorIndex = null;
        if (entranceOnCorridor)
        {
            long[] corridorCentresMm = Year0RackClearance.Demo1CorridorCentresMm(widthMm, laneCount);
            corridorIndex = EntranceCorridorIndex(corridorCentresMm);
            if (corridorIndex is int corridor)
            {
                entranceRack = corridor; // the rack on the corridor's western side
                openingWidthMetres = Year0RackClearance.Demo1CorridorWidthM;
                entranceCentre = new RectangularSurroundPoint(corridorCentresMm[corridor] / 1_000.0, 0);
            }
        }

        RequireGatewayWidth(gatewayWidthMetres, openingWidthMetres, widthM, entranceCentre.X);
        var entrance = new RectangularEntrance(entranceRack, entranceCentre, gatewayWidthMetres, setbackMetres)
        {
            CorridorIndex = corridorIndex,
        };
        return new RectangularSurroundAnchors(widthM, lengthM, setbackMetres, entrance, rackEnds);
    }

    private static void RequireGatewayWidth(double gatewayWidthMetres, double openingWidthMetres, double frontage, double centre)
    {
        if (!double.IsFinite(gatewayWidthMetres) || gatewayWidthMetres <= 0
            || gatewayWidthMetres > openingWidthMetres || gatewayWidthMetres > frontage
            // A tiny positive width can vanish when halved and added to the centre, leaving coincident edges.
            || centre - gatewayWidthMetres / 2 == centre + gatewayWidthMetres / 2)
            throw new P1Refusal("RectangularSurroundGatewayWidthOutOfRange",
                "gatewayWidthMetres must be finite, positive, fit in its rack (or corridor) and the frontage, and give distinct edges");
    }

    public bool Equals(RectangularSurroundAnchors? other) => other is not null
        && WidthMetres == other.WidthMetres && LengthMetres == other.LengthMetres && RackCount == other.RackCount
        && SetbackMetres == other.SetbackMetres && MainEntrance.WidthMetres == other.MainEntrance.WidthMetres
        && EntranceOnExtractionCorridor == other.EntranceOnExtractionCorridor && MainEntrance.OnWestEdge == other.MainEntrance.OnWestEdge;

    public override int GetHashCode() =>
        HashCode.Combine(WidthMetres, LengthMetres, RackCount, SetbackMetres, MainEntrance.WidthMetres, EntranceOnExtractionCorridor, MainEntrance.OnWestEdge);

    private static IReadOnlyList<RectangularSurroundPoint> Rectangle(double west, double south, double east, double north) =>
        Array.AsReadOnly(new RectangularSurroundPoint[]
        {
            new(west, south), new(east, south), new(east, north), new(west, north),
        });
}
