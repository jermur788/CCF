using System.Runtime.CompilerServices;
using System.Text.Json.Serialization;
using SitkaP1.Core;
using SitkaP1.Core.Terrain;

namespace SitkaP1.Ui;

// Terrain and contours for /multi: a read-only projection. The engine chose every height, the contour interval, every contour
// point, every label and every site reading here; the page only draws them. A flat woodland has no terrain, so the view's
// "terrain" member is left out and its bytes are exactly as before. Together with Core's WoodlandTerrain.cs and
// WoodlandTerrainEcology.cs this is the only code outside src/Core/Terrain that uses the terrain module (terrain test H-03
// holds that allow-list).
internal sealed partial class PlayerApi
{
    // One projection per woodland surface (the surface is immutable and lives as long as its session).
    private static readonly ConditionalWeakTable<WoodlandTerrainSurface, MultiTerrainDto> TerrainDtoCache = new();

    /// <summary>The view's terrain member: null (omitted) for flat ground.</summary>
    private static MultiTerrainDto? TerrainDtoOf(MultiAreaSessionView view) =>
        view.Terrain is { } surface ? TerrainDtoCache.GetValue(surface, ProjectTerrain) : null;

    private static MultiTerrainDto ProjectTerrain(WoodlandTerrainSurface surface)
    {
        var d = surface.Display;
        var contours = new MultiContourDto[d.Contours.Count];
        for (int i = 0; i < contours.Length; i++)
        {
            var line = d.Contours[i];
            var points = new double[line.Points.Count * 2];
            for (int p = 0; p < line.Points.Count; p++)
            {
                points[2 * p] = line.Points[p].X;
                points[2 * p + 1] = line.Points[p].Z;
            }
            contours[i] = new MultiContourDto(line.ElevationM, line.IsMajor, Array.AsReadOnly(points));
        }
        var labels = d.Labels.Select(l => new MultiContourLabelDto(l.X, l.Z, l.ElevationM, l.Text)).ToArray();
        return new MultiTerrainDto(surface.Choice.Wire, surface.Label,
            d.OriginX, d.OriginZ, d.CellSizeM, d.Cols, d.Rows, Array.AsReadOnly(d.ElevationsMm.ToArray()),
            R3(d.Summary.MinElevationM), R3(d.Summary.MaxElevationM), R3(d.Summary.ReliefM),
            d.Spacing.MinorIntervalM, d.Spacing.MajorIntervalM, Array.AsReadOnly(contours), Array.AsReadOnly(labels),
            surface.Ecology is { } ecology ? ProjectTerrainEcology(surface.Choice, ecology) : null);
    }

    private static MultiTerrainEcologyDto ProjectTerrainEcology(WoodlandTerrainChoice choice, WoodlandTerrainEcology ecology)
    {
        var a = ecology.Analysis;
        var cells = Enumerable.Range(0, a.Count).ToArray();
        static int Percent(double value) => (int)Math.Round(value * 100.0, MidpointRounding.AwayFromZero);
        return new MultiTerrainEcologyDto((int)choice.Ecology, WoodlandTerrainChoice.NoteFor(choice.Ecology), a.Cols, a.Rows,
            string.Concat(cells.Select(c => a.WaterPosition(c) switch
            {
                TerrainWaterPosition.Shedding => 'S',
                TerrainWaterPosition.Gathering => 'G',
                _ => '.',
            })),
            Array.AsReadOnly(cells.Select(c => Percent(a.Exposure(c))).ToArray()),
            Array.AsReadOnly(cells.Select(c => Percent(a.SunFactor(c))).ToArray()));
    }

    /// <summary>The selector's choices for the Custom Woodland Builder: every engine preset, Flat first and default.</summary>
    private static MultiTerrainOptionsDto TerrainOptions() => new(
        WoodlandTerrainChoice.Presets.Select(p => new MultiTerrainOptionDto(p.ToString(), WoodlandTerrainChoice.LabelOf(p),
            p == TerrainPreset.Flat)).ToArray(),
        WoodlandTerrainChoice.NoteFor(WoodlandTerrainChoice.NewWoodlandEcology));

    /// <summary>
    /// The map's terrain: the engine grid (node heights in whole millimetres, row-major from the south-west node at
    /// originXM / originZM, cellSizeM apart), its relief, the contour interval the engine chose, the contour lines inside
    /// the woodland (flat [x0, z0, x1, z1, ...] local metres, whole centimetres; elevationM is the line's exact height) and
    /// the labels on the major lines.
    /// </summary>
    private sealed record MultiTerrainDto(
        string Preset,
        string Label,
        double OriginXM,
        double OriginZM,
        double CellSizeM,
        int Cols,
        int Rows,
        IReadOnlyList<int> ElevationsMm,
        double MinM,
        double MaxM,
        double ReliefM,
        double ContourIntervalM,
        double MajorIntervalM,
        IReadOnlyList<MultiContourDto> Contours,
        IReadOnlyList<MultiContourLabelDto> Labels,
        // Omitted for a display-only woodland, so an older save's terrain bytes are exactly as before.
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiTerrainEcologyDto? Ecology = null);

    /// <summary>
    /// The engine's site readings per ground cell (the square between four nodes; row-major from the south-west, so cols and
    /// rows are one fewer than the node grid's). Water: 'S' sheds, 'G' gathers, '.' typical. ExposurePercent: -100 sheltered
    /// to 100 exposed. SunPercent: ground light on this slope against level ground, 100 on the level.
    /// </summary>
    private sealed record MultiTerrainEcologyDto(int Version, string Note, int Cols, int Rows, string Water,
        IReadOnlyList<int> ExposurePercent, IReadOnlyList<int> SunPercent);

    private sealed record MultiContourDto(double ElevationM, bool IsMajor, IReadOnlyList<double> Points);

    private sealed record MultiContourLabelDto(double XM, double ZM, double ElevationM, string Text);

    private sealed record MultiTerrainOptionDto(string Value, string Label, bool IsDefault);

    private sealed record MultiTerrainOptionsDto(IReadOnlyList<MultiTerrainOptionDto> Presets, string Note);
}
