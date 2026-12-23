namespace SitkaP1.Core.LandscapeFeatures.Authoring;

/// <summary>
/// Sizes and tolerances for authored landscape features (Scenario 3 layer). Every number here is a gameplay or
/// asset calibration choice, not ecological evidence. Where the P1 module uses different sizes (P1 paths 3.0-4.0 m,
/// bridges 3.9 m, gates 3.95 m), this layer deliberately uses the Scenario 3 brief's numbers; a later task decides
/// which set the UI uses.
/// </summary>
public static class AuthoringRules
{
    // Streams --------------------------------------------------------------------------------------------------

    /// <summary>Default stream corridor: about 2.2 m active channel plus sloping wet banks.</summary>
    public const double StreamDefaultCorridorWidthM = 4.0;
    public const double StreamMinCorridorWidthM = 2.0;
    public const double StreamMaxCorridorWidthM = 6.0;

    /// <summary>
    /// Active channel as a share of the corridor: 2.2 m at the 4.0 m default, so 1.1 m at 2.0 m and 3.3 m at 6.0 m.
    /// The banks scale with the channel.
    /// </summary>
    public const double StreamChannelShareOfCorridor = 0.55;

    /// <summary>Wet margin beyond each bank edge. Queryable only: it never excludes trees or changes growth.</summary>
    public const double StreamDefaultWetMarginWidthM = 1.5;
    public const double StreamMinWetMarginWidthM = 0.0;
    public const double StreamMaxWetMarginWidthM = 5.0;

    public static double StreamChannelWidthM(double corridorWidthM) => corridorWidthM * StreamChannelShareOfCorridor;

    // Walking paths --------------------------------------------------------------------------------------------

    public const double PathDefaultWidthM = 1.2;
    public const double PathMinWidthM = 0.8;
    public const double PathMaxWidthM = 2.0;

    // Footbridges ----------------------------------------------------------------------------------------------

    public const double BridgeDefaultSpanM = 4.0;
    public const double BridgeMinSpanM = 3.5;
    public const double BridgeMaxSpanM = 4.5;
    public const double BridgeDeckWidthM = 1.4;

    /// <summary>Each abutment is a pad this long (along the deck axis) and as wide as the deck, just beyond each deck end.</summary>
    public const double BridgeAbutmentLengthM = 1.0;

    /// <summary>The bridge centre must be at most this far from the stream centreline.</summary>
    public const double BridgeCentreToleranceM = 0.5;

    /// <summary>Largest angle between the deck axis and square-on (perpendicular) to the local stream direction.</summary>
    public const double BridgeMaxSkewDegrees = 35.0;

    /// <summary>
    /// Where the stream passes under the deck it must be at least this far (half the deck width) along the stream from
    /// either end of the stream, so a bridge never sits on, or past, the last few centimetres of a stream (gameplay choice).
    /// </summary>
    public const double BridgeStreamEndClearanceM = BridgeDeckWidthM / 2.0;

    // Fences, gates and stiles ---------------------------------------------------------------------------------

    /// <summary>Stock fence height: the locked art-pack value already in P1 (brief: about 1.1 m).</summary>
    public const double StockFenceHeightM = FenceAndGatewayPlanner.PostAndWireHeightM;

    /// <summary>Deer fence height: the locked art-pack value already in P1 (brief: about 1.8 m).</summary>
    public const double DeerFenceHeightM = FenceAndGatewayPlanner.DeerMeshHeightM;

    /// <summary>Nominal fence bay (post spacing) used for snap metadata only.</summary>
    public const double FenceBayLengthM = 4.0;

    /// <summary>A gate or stile request must be at most this far from the fence to snap onto it.</summary>
    public const double FenceSnapToleranceM = 1.0;

    /// <summary>Forestry/deer entry gate clear opening.</summary>
    public const double GateClearOpeningM = 4.0;

    /// <summary>Pedestrian stile width. A stile does not open the fence, so it never breaks deer protection.</summary>
    public const double StileWidthM = 1.0;

    /// <summary>Half-width of the strip along a fence or gate line where trees are not planted (posts and strainers).</summary>
    public const double FenceLineHalfWidthM = 0.25;

    // Extraction racks -----------------------------------------------------------------------------------------

    /// <summary>
    /// A gate opening keeps an extraction rack open when it covers the stretch of fence inside the rack, allowing at
    /// most this shortfall at each side (racks are normally 4.0 m wide and cross slightly off square).
    /// </summary>
    public const double RackGateShortfallToleranceM = 0.35;

    // Deer enclosure -------------------------------------------------------------------------------------------

    /// <summary>Separate deer-fence runs join when their end points are at most this far apart.</summary>
    public const double EnclosureJoinToleranceM = 0.5;

    /// <summary>A loop follows the woodland perimeter when every boundary point is within this distance of it and back.</summary>
    public const double EnclosurePerimeterToleranceM = 2.0;

    /// <summary>Sampling step along boundary and fence lines for the perimeter-following test.</summary>
    public const double EnclosureSampleStepM = 0.25;

    /// <summary>
    /// A deer loop must also contain every woodland point further than the perimeter tolerance plus this small
    /// margin from the boundary, so it truly goes around the woodland instead of doubling back along the edge.
    /// </summary>
    public const double EnclosureCoreMarginM = 0.05;

    // Numeric tolerances ---------------------------------------------------------------------------------------

    /// <summary>Tolerance for comparing stored positions with recomputed ones (lossless JSON keeps them exact).</summary>
    public const double StoredPositionToleranceM = 1e-6;

    /// <summary>Tolerance for the exact sizes a loaded layout must carry (deck width, gate and stile widths).</summary>
    public const double FixedSizeToleranceM = 1e-9;
}
