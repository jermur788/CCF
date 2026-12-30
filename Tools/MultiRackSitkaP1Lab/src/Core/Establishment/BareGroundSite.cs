using SitkaP1.Core.Corridors;
using SitkaP1.Core.Corridors.Year0;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Establishment;

/// <summary>A ground position in whole millimetres: +X east, +Z north.</summary>
public readonly record struct GroundPointMm(int XMm, int ZMm);

/// <summary>What a scenario must state to start a bare-ground site.</summary>
public sealed record BareGroundSiteRequest
{
    public IReadOnlyList<GroundPointMm>? Boundary { get; init; }
    public SiteSoilClass Soil { get; init; }

    /// <summary>The real moisture class. NeutralLegacy (the enum's default) is refused, so this cannot be forgotten.</summary>
    public SiteMoistureClass Moisture { get; init; }
    public SiteExposureClass Exposure { get; init; }

    /// <summary>Rack direction as a compass bearing in whole degrees, 0-359: 0 = north-south, 90 = east-west.</summary>
    public int RackBearingDegrees { get; init; }

    /// <summary>Distance between rack centrelines.</summary>
    public int RackSpacingMm { get; init; }

    /// <summary>Distance from the site's outer extent to the first rack centreline. Null means half the rack spacing.</summary>
    public int? FirstRackOffsetMm { get; init; }

    /// <summary>
    /// Species whose seed reaches the site naturally. The scenario must say so; the engine never assumes seed from off the map.
    /// The order does not matter.
    /// </summary>
    public IReadOnlyList<string> RegrowthSpeciesIds { get; init; } = Array.Empty<string>();

    /// <summary>Yearly chance (0-1000) that one 5 m cell receives a natural seedling on good ground. 0 = none, and no random draw.</summary>
    public int RegrowthChancePermille { get; init; }
}

/// <summary>
/// Bare ground with its permanent racks already laid out. Racks are 4 m wide and come from the existing
/// <see cref="Year0RackLayoutGenerator"/>. There are no trees: a site only gains them through <see cref="PlantingLayout"/>.
/// </summary>
public sealed class BareGroundSite
{
    /// <summary>Largest coordinate accepted, either side of zero (1 km). Keeps every distance inside safe whole numbers.</summary>
    public const int MaxCoordinateMm = 1_000_000;

    private readonly CorridorBoundaryPolygon boundary;

    private BareGroundSite(BareGroundSiteRequest request, CorridorBoundaryPolygon boundary, Year0RackLayoutResult racks, string[] regrowthSpecies)
    {
        this.boundary = boundary;
        // The polygon keeps its corners in one canonical order, so the same field drawn from another corner is the same site.
        Boundary = Array.AsReadOnly(boundary.Vertices.Select(v => new GroundPointMm(ToMm(v.X), ToMm(v.Z))).ToArray());
        Soil = request.Soil;
        Moisture = request.Moisture;
        Exposure = request.Exposure;
        RackBearingDegrees = request.RackBearingDegrees;
        RackSpacingMm = request.RackSpacingMm;
        FirstRackOffsetHalfMm = request.FirstRackOffsetMm is int offset ? offset * 2L : request.RackSpacingMm;
        RackLayout = racks;
        RegrowthSpeciesIds = Array.AsReadOnly(regrowthSpecies);
        RegrowthChancePermille = request.RegrowthChancePermille;
    }

    public IReadOnlyList<GroundPointMm> Boundary { get; }
    public SiteSoilClass Soil { get; }
    public SiteMoistureClass Moisture { get; }
    public SiteExposureClass Exposure { get; }
    public int RackBearingDegrees { get; }
    public int RackSpacingMm { get; }

    /// <summary>The first rack offset in half-millimetres, so the default (half of an odd spacing) is still a whole number.</summary>
    internal long FirstRackOffsetHalfMm { get; }

    /// <summary>The racks, the ground they take up and the spacing advice, exactly as the shared generator reports them.</summary>
    public Year0RackLayoutResult RackLayout { get; }
    public IReadOnlyList<string> RegrowthSpeciesIds { get; }
    public int RegrowthChancePermille { get; }

    public double GrossHectares => RackLayout.WoodlandM2 / 10_000.0;

    public static BareGroundSite Create(BareGroundSiteRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        SiteCompatibility.RequireSiteClasses(request.Soil, request.Moisture, request.Exposure);

        if (request.Boundary is null || request.Boundary.Any(p => OutOfRange(p.XMm) || OutOfRange(p.ZMm)))
            throw new P1Refusal(EstablishmentRefusals.BoundaryInvalid, "the boundary is missing or reaches beyond 1 km from the origin");
        CorridorBoundaryResult ring = CorridorBoundaryPolygon.TryCreate(
            request.Boundary.Select(p => new CorridorPoint2D(p.XMm / 1000.0, p.ZMm / 1000.0)).ToArray());
        if (!ring.Succeeded)
            throw new P1Refusal(EstablishmentRefusals.BoundaryInvalid, $"the boundary was refused: {ring.Reason}");

        if (request.RackBearingDegrees is < 0 or > 359)
            throw new P1Refusal(EstablishmentRefusals.RackLayoutInvalid, "the rack bearing must be 0 to 359 degrees");
        Year0RackLayoutResult racks = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest
        {
            Boundary = ring.Boundary,
            OrientationDegrees = request.RackBearingDegrees,
            WidthM = EstablishmentRules.RackWidthMm / 1000.0,
            SpacingM = request.RackSpacingMm / 1000.0,
            EdgeOffsetM = request.FirstRackOffsetMm / 1000.0,
            Year = 0,
        });
        if (!racks.Succeeded)
            throw new P1Refusal(EstablishmentRefusals.RackLayoutInvalid, $"the rack layout was refused: {racks.Error}");
        if (racks.Records.Count == 0)
            throw new P1Refusal(EstablishmentRefusals.NoRackFits, "no rack fits on this site with this spacing and offset");

        return new BareGroundSite(request, ring.Boundary!, racks, RegrowthSpecies(request));
    }

    public bool Contains(int xMm, int zMm) => boundary.Contains(new CorridorPoint2D(xMm / 1000.0, zMm / 1000.0));

    /// <summary>
    /// The rack-edge rule: a stem is judged by its centre, and a centre exactly on the edge of the 4 m strip counts as IN
    /// the rack, as in the existing Year-0 rack clearance.
    /// <para>
    /// The strip is followed right across the site, past the rack's recorded ends. The shared generator caps how far a rack
    /// mouth reaches, so where the field edge crosses a rack at under about 18 degrees its own check would leave a wedge of
    /// planted trees across the mouth, and they would have to be felled later to open the rack.
    /// </para>
    /// </summary>
    public bool IsInRack(int xMm, int zMm)
    {
        if (!Contains(xMm, zMm)) return false;
        double x = xMm / 1000.0, z = zMm / 1000.0;
        foreach (CorridorRecord rack in RackLayout.Records)
        {
            CorridorPoint2D a = rack.Geometry.Centreline[0], b = rack.Geometry.Centreline[^1];
            double across = Math.Abs((b.X - a.X) * (z - a.Z) - (b.Z - a.Z) * (x - a.X)) / rack.Geometry.LengthM;
            if (across <= rack.Geometry.HalfWidthM + CorridorTolerances.GeometryEpsilonM) return true;
        }
        return false;
    }

    public SpeciesSiteReport Evaluate(string speciesId) => SiteCompatibility.Evaluate(speciesId, Soil, Moisture, Exposure);

    internal static int ToMm(double metres) => (int)Math.Round(metres * 1000.0, MidpointRounding.AwayFromZero);

    private static bool OutOfRange(int mm) => mm < -MaxCoordinateMm || mm > MaxCoordinateMm;

    private static string[] RegrowthSpecies(BareGroundSiteRequest request)
    {
        if (request.RegrowthChancePermille is < 0 or > 1000)
            throw new P1Refusal(EstablishmentRefusals.RegrowthSettingInvalid, "the natural regrowth chance must be 0 to 1000");
        string[] species = (request.RegrowthSpeciesIds ?? Array.Empty<string>()).ToArray();
        foreach (string id in species) SiteCompatibility.RequireSpecies(id);
        if (species.Distinct(StringComparer.Ordinal).Count() != species.Length)
            throw new P1Refusal(EstablishmentRefusals.DuplicateSpecies, "a regrowth species is listed twice");
        if (request.RegrowthChancePermille > 0 != species.Length > 0)
            throw new P1Refusal(EstablishmentRefusals.RegrowthSettingInvalid,
                "natural regrowth needs both a chance above 0 and at least one species, or neither");
        Array.Sort(species, StringComparer.Ordinal);
        return species;
    }
}
