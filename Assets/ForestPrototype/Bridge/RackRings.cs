using System;
using System.Collections.Generic;
using UnityEngine;

// Base rings on the forest floor: thin, steady lines at the edge of each tree's crown. Each kind has its
// own colour AND its own line, so no kind relies on colour alone:
//   Crop Tree          blue, one unbroken line
//   Crop Candidate     amber, twelve long dashes with small gaps
//   Habitat Tree       white, an unbroken line inside a ring of dots
//   Habitat Candidate  green, dots only
//   Competitor         a muted crimson-to-warm-tint scale by rank, a line with four small gaps
//   Pending removal    the same scale by rank (orange paint when it rivals no Crop Tree), many short dashes
// Every line has one fixed width, whatever the size of the tree or its crown. No kind carries ticks or a
// second ring. These are wayfinding hints. The candidates and the ranks are the engine's.
internal enum RingKind { Crop, CropCandidate, Habitat, HabitatCandidate, Competitor, Pending }

internal readonly struct RingShape
{
    // How many dashes make up the line, and the drawn share of each step. 0 is an unbroken line.
    public readonly int Dashes;
    public readonly float Fill;
    // Whether the ring has a line at all, and whether it has dots.
    public readonly bool Line, Dots;
    public RingShape(int dashes, float fill, bool line = true, bool dots = false) =>
        (Dashes, Fill, Line, Dots) = (dashes, fill, line, dots);
}

// The rings as one mesh. RackRing.shader reads these: it widens each line on screen where it would
// otherwise be thinner than a pixel, so a far ring does not flicker.
internal sealed class RingMesh
{
    public readonly List<Vector3> Points = new();     // On the middle of the line, on the floor.
    public readonly List<Vector4> Edges = new();      // The way outwards (x, z), which side (-1 or 1), and how the floor climbs to that side.
    public readonly List<Vector3> Patterns = new();   // Place in the dash pattern, drawn share of a dash, half the line's width in metres.
    public readonly List<Color> Colours = new();
    public readonly List<int> Triangles = new();

    public void Clear()
    {
        Points.Clear();
        Edges.Clear();
        Patterns.Clear();
        Colours.Clear();
        Triangles.Clear();
    }

    public void Fill(Mesh mesh)
    {
        mesh.Clear();
        mesh.SetVertices(Points);
        mesh.SetUVs(0, Edges);
        mesh.SetUVs(1, Patterns);
        mesh.SetColors(Colours);
        mesh.SetTriangles(Triangles, 0);
        // The points lie on the middle of each line, so leave room for its width.
        mesh.RecalculateBounds();
        var bounds = mesh.bounds;
        bounds.Expand(6);
        mesh.bounds = bounds;
    }
}

internal static class RackRings
{
    // Rivals by the engine's rank, strongest first: a deep, muted crimson that fades through softer
    // reds to a light warm tint at rank 5. Strength reads as deeper and more opaque (RackStand.RingTint).
    // Every step stays within a few degrees of red, so none can be mistaken for the amber Crop
    // Candidates or the orange Fell paint, and this deliberately differs from the 2D map's red-to-yellow
    // competitor scale (contract.js COMPETITOR_COLOURS). The snapshot gives ranks only, so no crowding
    // figure is shown or invented. The guide panel's ring key draws these same constants.
    static readonly Color32[] Rival = {
        new(170, 28, 44, 255), new(200, 62, 68, 255), new(220, 104, 104, 255), new(232, 146, 142, 255), new(240, 186, 184, 255)
    };

    public static Color32 RivalColour(int rank) => Rival[Mathf.Clamp(rank, 1, Rival.Length) - 1];

    // The Crop Tree halo: a clear, luminous blue, lighter than the blue bark paint so it glows on the floor.
    public static readonly Color32 CropHalo = new(120, 186, 255, 255);

    public static Color32 Colour(RingKind kind, int rank = 0) => kind switch {
        RingKind.Crop => CropHalo,
        RingKind.CropCandidate => new Color32(255, 194, 61, 255),      // the 2D "Show Crop Candidates" amber
        RingKind.Habitat => new Color32(250, 247, 236, 255),
        RingKind.HabitatCandidate => new Color32(123, 232, 154, 255),  // the 2D "Show Habitat Candidates" green
        RingKind.Pending when rank <= 0 => new Color32(255, 122, 26, 255),
        _ => RivalColour(rank)
    };

    // The width of every line and of the dots, in metres, for any size of tree. Lift keeps them clear of the litter.
    public const float Line = .035f, Dot = .07f, DotLong = .14f, Lift = .06f;

    public static RingShape Shape(RingKind kind) => kind switch {
        RingKind.Crop => new RingShape(0, 1),
        RingKind.CropCandidate => new RingShape(12, .8f),
        RingKind.Habitat => new RingShape(0, 1, dots: true),
        RingKind.HabitatCandidate => new RingShape(0, 1, line: false, dots: true),
        RingKind.Competitor => new RingShape(4, .9f),
        _ => new RingShape(24, .5f)
    };

    // From the Habitat line to its dots, or from a tree's ring to a second one outside it.
    public const float Apart = .18f;
    // From one dot to the next, and the longest straight piece of a
    // ring. The floor is drawn as triangles about 33 cm across, so pieces must be shorter than that
    // or a big ring would cut through a rise.
    const float DotStep = .42f, LongestPiece = .16f;
    // How far to either side of a line the floor's height is read, for when the line is widened. The shader knows it too.
    internal const float Beside = .3f;

    // The ring round a tree follows its own crown: the crown radius the bridge sends, seen from
    // above. A standing dead tree has no crown and arrives with 0: its ring then falls back to
    // one just clear of the trunk, which is also the least any ring may be. (A snapshot without a
    // radius, or a living tree with 0, never gets this far: RackStand.Plant refuses it.)
    public static float Footprint(float crownRadiusM, float dbhCm)
    {
        float stem = .32f + Mathf.Max(0, dbhCm) / 200;
        return float.IsFinite(crownRadiusM) && crownRadiusM > stem ? crownRadiusM : stem;
    }

    // Adds one ring that follows the floor. height(x, z) gives the floor height.
    public static void Append(RingMesh mesh, Vector3 centre, float radius, RingKind kind, Color colour, Func<float, float, float> height)
    {
        var shape = Shape(kind);
        if (shape.Line) Strip(mesh, centre, radius, Line, shape.Dashes, shape.Fill, colour, height);
        if (!shape.Dots) return;
        float at = shape.Line ? radius + Apart : radius, round = 2 * Mathf.PI * at;
        int dots = Mathf.Max(12, Mathf.RoundToInt(round / DotStep));
        Strip(mesh, centre, at, Dot, dots, DotLong * dots / round, colour, height);
    }

    // One closed line of two rows of points. Both rows lie on its middle: the shader moves them apart.
    static void Strip(RingMesh mesh, Vector3 centre, float radius, float width, int dashes, float fill, Color colour,
        Func<float, float, float> height)
    {
        int pieces = Mathf.Max(64, Mathf.CeilToInt(2 * Mathf.PI * radius / LongestPiece)), first = mesh.Points.Count;
        for (int i = 0; i <= pieces; i++)
        {
            float turn = (float)i / pieces, angle = turn * 2 * Mathf.PI;
            var outward = new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle));
            var point = centre + outward * radius;
            float floor = height(point.x, point.z);
            point.y = floor + Lift;
            foreach (int side in new[] { -1, 1 })
            {
                var beside = point + outward * (side * Beside);
                mesh.Points.Add(point);
                mesh.Edges.Add(new Vector4(outward.x, outward.z, side, height(beside.x, beside.z) - floor));
                mesh.Patterns.Add(new Vector3(turn * dashes, dashes > 0 ? fill : 1, width / 2));
                mesh.Colours.Add(colour);
            }
            if (i == 0) continue;
            int next = first + 2 * i;
            mesh.Triangles.AddRange(new[] { next - 2, next - 1, next + 1, next - 2, next + 1, next });
        }
    }
}
