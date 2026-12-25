using System.Text.Json.Serialization;

namespace SitkaP1.Core;

/// <summary>
/// The locked 2D-to-3D ground contract: <c>ccf-elevation-grid</c> version 1 (specs/multi-2d-terrain-ecology-v1/spec.md, section 7).
/// Read-only. A 3D client needs nothing else to rebuild the ground the 2D engine uses.
/// <list type="bullet">
/// <item>Frame: local metres, +X east, +Z north, +Y up, the same frame as every other bridge coordinate.</item>
/// <item>Node (col, row) stands at x = originXM + col * cellSizeM, z = originZM + row * cellSizeM.</item>
/// <item><c>heightsM</c> is row-major from the south-west: index = row * cols + col, row 0 is the south edge. Metres, whole
/// millimetres. Height 0 is the engine's local datum, not sea level.</item>
/// <item>Between nodes, interpolate bilinearly; outside the grid, use the nearest edge.</item>
/// <item>Flat shortcut: when <c>isFlat</c> is true the ground is 0 m everywhere and the grid members are left out.</item>
/// </list>
/// Any change to these meanings needs a new version number; a client must refuse a contract or version it does not know.
/// </summary>
internal sealed record TerrainElevationBlock(
    [property: JsonPropertyName("contract")] string Contract,
    [property: JsonPropertyName("version")] int Version,
    [property: JsonPropertyName("isFlat")] bool IsFlat,
    [property: JsonPropertyName("originXM"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] double? OriginXM = null,
    [property: JsonPropertyName("originZM"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] double? OriginZM = null,
    [property: JsonPropertyName("cellSizeM"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] double? CellSizeM = null,
    [property: JsonPropertyName("cols"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? Cols = null,
    [property: JsonPropertyName("rows"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? Rows = null,
    [property: JsonPropertyName("heightsM"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<double>? HeightsM = null);

/// <summary>Builds the <see cref="TerrainElevationBlock"/> of a woodland's ground.</summary>
internal static class TerrainElevationBridge
{
    internal const string ContractName = "ccf-elevation-grid";
    internal const int ContractVersion = 1;

    private static readonly TerrainElevationBlock Flat = new(ContractName, ContractVersion, IsFlat: true);

    /// <summary>The same node heights the 2D map draws, for display-only and terrain-ecology woodlands alike.</summary>
    internal static TerrainElevationBlock For(WoodlandTerrainSurface? surface)
    {
        if (surface is null || surface.Grid.IsFlat) return Flat;
        var display = surface.Display;
        return new TerrainElevationBlock(ContractName, ContractVersion, IsFlat: false, display.OriginX, display.OriginZ,
            display.CellSizeM, display.Cols, display.Rows, Array.AsReadOnly(display.ElevationsMm.Select(mm => mm / 1000.0).ToArray()));
    }
}
