namespace SitkaP1.Core.Terrain;

/// <summary>How hard one piece of ground is for a wheeled or tracked machine, from its shape alone. Higher is harder.</summary>
public enum TerrainAccessClass
{
    /// <summary>Ordinary machines can work normally.</summary>
    Good = 0,

    /// <summary>Workable, but slower and with smaller loads.</summary>
    Slow = 1,

    /// <summary>Hard going: expect short trips, extra care and a machine chosen for slopes.</summary>
    Difficult = 2,

    /// <summary>
    /// Past the [Calibration] limits for ordinary machines: specialist equipment such as a cable or winch may be needed.
    /// A caution from the ground shape, not proof that an ordinary machine could not do it.
    /// </summary>
    SpecialistOnly = 3,
}

/// <summary>The going along one straight strip of ground, in metres of each class.</summary>
public sealed record TerrainStripAccess(
    double LengthM,
    double GoodM,
    double SlowM,
    double DifficultM,
    double SpecialistOnlyM,
    double GatheringM,
    double SteepestAlongPercent,
    double SteepestAcrossPercent)
{
    /// <summary>The hardest class met anywhere along the strip (a machine has to pass all of it).</summary>
    public TerrainAccessClass Hardest =>
        SpecialistOnlyM > 0.0 ? TerrainAccessClass.SpecialistOnly
        : DifficultM > 0.0 ? TerrainAccessClass.Difficult
        : SlowM > 0.0 ? TerrainAccessClass.Slow
        : TerrainAccessClass.Good;
}

/// <summary>
/// Trafficability from ground shape: the slope along the way a machine drives, the slope across it, and whether water
/// gathers there.
/// <para>
/// BEARING CAPACITY IS NOT SOIL MOISTURE FOR TREES. This rule never reads or changes a site-moisture class, and it knows
/// nothing about soil strength, peat depth, brash mats, recent rain or the machine. It is a planning hint from the ground
/// shape, with [Calibration] limits.
/// </para>
/// </summary>
public static class TerrainTrafficability
{
    /// <summary>[Calibration] Slope along the direction of travel (percent): the most that is still Good, Slow and Difficult.</summary>
    public const double GoodAlongPercent = 20.0, SlowAlongPercent = 40.0, DifficultAlongPercent = 55.0;

    /// <summary>[Calibration] Slope across the direction of travel (percent), where a machine can slide or tip sideways.</summary>
    public const double GoodAcrossPercent = 8.0, SlowAcrossPercent = 15.0, DifficultAcrossPercent = 25.0;

    /// <summary>
    /// The class for one spot. The harder of the two slopes decides; ground where water gathers is one class harder
    /// (never beyond <see cref="TerrainAccessClass.SpecialistOnly"/>). A slope exactly on a limit keeps the easier class.
    /// </summary>
    public static TerrainAccessClass Classify(double alongPercent, double acrossPercent, bool waterGathers)
    {
        if (!double.IsFinite(alongPercent) || !double.IsFinite(acrossPercent))
            throw new ArgumentException("slopes must be finite numbers");
        int along = Step(Math.Abs(alongPercent), GoodAlongPercent, SlowAlongPercent, DifficultAlongPercent);
        int across = Step(Math.Abs(acrossPercent), GoodAcrossPercent, SlowAcrossPercent, DifficultAcrossPercent);
        return (TerrainAccessClass)Math.Min((int)TerrainAccessClass.SpecialistOnly, Math.Max(along, across) + (waterGathers ? 1 : 0));
    }

    /// <summary>
    /// Reads the ground along a straight strip in equal steps no longer than one grid cell, each judged at its middle.
    /// Points outside the grid read its nearest edge.
    /// </summary>
    public static TerrainStripAccess AlongStrip(TerrainElevationGrid grid, TerrainSiteAnalysis analysis, double fromX, double fromZ, double toX, double toZ)
    {
        ArgumentNullException.ThrowIfNull(grid);
        ArgumentNullException.ThrowIfNull(analysis);
        double dx = toX - fromX, dz = toZ - fromZ, length = Math.Sqrt(dx * dx + dz * dz);
        if (!double.IsFinite(length) || length <= 0.0) throw new ArgumentException("a strip needs two different finite end points");
        double alongX = dx / length, alongZ = dz / length;
        int steps = Math.Max(1, (int)Math.Ceiling(length / grid.CellSizeM - 1e-9));
        var stepsOfClass = new int[4];
        int gathering = 0;
        double steepestAlong = 0.0, steepestAcross = 0.0;
        for (int i = 0; i < steps; i++)
        {
            double t = (i + 0.5) / steps, x = fromX + dx * t, z = fromZ + dz * t;
            var gradient = grid.GetGradient(x, z);
            double along = Math.Abs(gradient.DzDx * alongX + gradient.DzDz * alongZ) * 100.0;
            double across = Math.Abs(gradient.DzDx * alongZ - gradient.DzDz * alongX) * 100.0;
            bool waterGathers = analysis.WaterPosition(analysis.CellAt(x, z)) == TerrainWaterPosition.Gathering;
            stepsOfClass[(int)Classify(along, across, waterGathers)]++;
            if (waterGathers) gathering++;
            steepestAlong = Math.Max(steepestAlong, along);
            steepestAcross = Math.Max(steepestAcross, across);
        }
        double stepLength = length / steps;
        return new TerrainStripAccess(length, stepsOfClass[0] * stepLength, stepsOfClass[1] * stepLength, stepsOfClass[2] * stepLength,
            stepsOfClass[3] * stepLength, gathering * stepLength, steepestAlong, steepestAcross);
    }

    private static int Step(double percent, double good, double slow, double difficult) =>
        percent <= good ? 0 : percent <= slow ? 1 : percent <= difficult ? 2 : 3;
}
