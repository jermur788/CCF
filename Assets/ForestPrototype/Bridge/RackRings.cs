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
//   Focus              gold (white for Habitat), three long arcs, outside the tree's own ring: the tree the guide is pointing to
//   Pending removal    the same scale by rank (orange paint when it rivals no Crop Tree), many short dashes
// Every line has one fixed width, whatever the size of the tree or its crown. No kind carries ticks or a
// second ring. These are wayfinding hints. The candidates and the ranks are the engine's.
internal enum RingKind { Crop, CropCandidate, Habitat, HabitatCandidate, Competitor, Pending, Focus, HabitatFocus }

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
    public readonly List<Vector3> Ups = new();        // Straight out of the hill there. Up on flat ground.
    public readonly List<Vector3> Edges = new();      // Actual floor point under each edge, including the small relief.
    public readonly List<Vector4> Along = new();      // The way the line runs, and which side of it the point is for (-1 or 1).
    public readonly List<Vector4> Patterns = new();   // Place in the dash pattern, drawn share of a dash, half the line's width, metres to its partner line, 0 for none or -1 for the independent cues.
    public readonly List<Color> Colours = new();
    public readonly List<int> Triangles = new();

    public void Clear()
    {
        Points.Clear();
        Ups.Clear();
        Edges.Clear();
        Along.Clear();
        Patterns.Clear();
        Colours.Clear();
        Triangles.Clear();
    }

    public void Fill(Mesh mesh)
    {
        mesh.Clear();
        mesh.SetVertices(Points);
        mesh.SetNormals(Ups);
        mesh.SetUVs(0, Along);
        mesh.SetUVs(1, Patterns);
        mesh.SetUVs(2, Edges);
        mesh.SetColors(Colours);
        mesh.SetTriangles(Triangles, 0);
        // The vertices are centre lines. Include both edges and the extra
        // screen-space width at the limit of a trunk click.
        var bounds = mesh.bounds;
        bounds.Expand(.24f);
        mesh.bounds = bounds;
    }
}

internal static class RackRings
{
    internal static float WaypointWidth(float metres) =>
        Mathf.SmoothStep(2, 3.2f, Mathf.InverseLerp(6, 13, metres));

    // The ground strip uses the same terrain samples as the lens. One extra
    // quad carries the front of the collar and its diamond, facing the viewer.
    internal static void RootRing(Mesh mesh, Vector2 point, float? barkRadius,
        Func<float, float, float> height, Func<float, float, Vector3> up)
    {
        var line = new RingMesh();
        var centre = new Vector3(point.x, 0, point.y);
        float radius = Mathf.Max(.65f, (barkRadius ?? 0) + .38f);
        // Lift the tree strip over the moss skirt. Ground lessons stay on the surface.
        float Floor(float x, float z) => height(x, z) + (barkRadius.HasValue ? .045f : 0);
        Strip(line, centre, radius, .022f, 0, 1, 0, Color.white, Floor, up);
        if (barkRadius.HasValue)
        {
            centre.y = height(point.x, point.y) + 1.24f;
            int first = line.Points.Count;
            for (int i = 0; i < 4; i++)
            {
                line.Points.Add(centre);
                line.Edges.Add(centre);
                line.Ups.Add(Vector3.up);
                line.Along.Add(new Vector4(i % 2 * 2 - 1, i / 2 * 2 - 1, 0, 0));
                line.Patterns.Add(new Vector4(0, 0, 0, barkRadius.Value + .04f));
                line.Colours.Add(Color.white);
            }
            line.Triangles.AddRange(new[] { first, first + 1, first + 2, first + 2, first + 1, first + 3 });
        }
        line.Fill(mesh);
        var bounds = mesh.bounds;
        bounds.Expand(.4f);
        mesh.bounds = bounds;
    }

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
        RingKind.Habitat or RingKind.HabitatFocus => new Color32(250, 247, 236, 255),
        RingKind.HabitatCandidate => new Color32(123, 232, 154, 255),  // the 2D "Show Habitat Candidates" green
        RingKind.Focus => new Color32(247, 217, 131, 255),             // the HUD's own gold, as on its marker
        RingKind.Pending when rank <= 0 => new Color32(255, 122, 26, 255),
        _ => RivalColour(rank)
    };

    // The width of every line and of the dots, in metres, for any size of tree. Lift keeps them clear of the litter.
    public const float Line = .035f, Dot = .07f, DotLong = .14f, Lift = .028f;

    public static RingShape Shape(RingKind kind) => kind switch {
        RingKind.Crop => new RingShape(0, 1),
        RingKind.CropCandidate => new RingShape(12, .8f),
        RingKind.Habitat => new RingShape(0, 1, dots: true),
        RingKind.HabitatCandidate => new RingShape(0, 1, line: false, dots: true),
        RingKind.Competitor => new RingShape(4, .9f),
        RingKind.Focus or RingKind.HabitatFocus => new RingShape(3, .94f),
        _ => new RingShape(24, .5f)
    };

    // From the Habitat line to its dots, or from a tree's ring to a second one outside it.
    public const float Apart = .18f;
    // From one dot to the next, and the longest straight piece of a ring. The floor is drawn as triangles about 33 cm across, so pieces must be shorter than that
    // or a big ring would cut through a rise.
    const float DotStep = .42f, LongestPiece = .055f;

    // The ring round a tree follows its own crown: the crown radius the bridge sends, seen from
    // above. A standing dead tree has no crown and arrives with 0: its ring then falls back to
    // one just clear of the trunk, which is also the least any ring may be. (A snapshot without a
    // radius, or a living tree with 0, never gets this far: RackStand.Plant refuses it.)
    public static float Footprint(float crownRadiusM, float dbhCm)
    {
        float stem = .32f + Mathf.Max(0, dbhCm) / 200;
        return float.IsFinite(crownRadiusM) && crownRadiusM > stem ? crownRadiusM : stem;
    }

    // Adds one ring that follows the floor. height(x, z) gives the floor height, and up(x, z) the way out of a hill
    // (none: the ground is flat). Seen from above, a ring on a hill has the same size and place as on the map.
    public static void Append(RingMesh mesh, Vector3 centre, float radius, RingKind kind, Color colour, Func<float, float, float> height,
        Func<float, float, Vector3> up = null, bool independent = false)
    {
        var shape = Shape(kind);
        // Suggestions and the teaching cue stay visible when a local rival group fades.
        float partner = independent || kind is RingKind.HabitatFocus or RingKind.CropCandidate or RingKind.HabitatCandidate ? -1 : 0;
        if (shape.Line) Strip(mesh, centre, radius, Line, shape.Dashes, shape.Fill, partner, colour, height, up);
        if (!shape.Dots) return;
        float at = shape.Line ? radius + Apart : radius, round = 2 * Mathf.PI * at;
        int dots = Mathf.Max(12, Mathf.RoundToInt(round / DotStep));
        Strip(mesh, centre, at, Dot, dots, DotLong * dots / round, shape.Line ? Apart : partner, colour, height, up);
    }

    // Both sides share a centreline for antialiasing. Sample each edge separately for depth.
    static void Strip(RingMesh mesh, Vector3 centre, float radius, float width, int dashes, float fill, float partner, Color colour,
        Func<float, float, float> height, Func<float, float, Vector3> up)
    {
        int pieces = Mathf.Max(64, Mathf.CeilToInt(2 * Mathf.PI * radius / LongestPiece)), first = mesh.Points.Count;
        // On a hill, lift the line straight out of the slope, not straight up: it then clears the ground equally on every side.
        (Vector3 point, Vector3 up) At(int piece)
        {
            float angle = 2 * Mathf.PI * piece / pieces;
            var point = centre + new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle)) * radius;
            point.y = height(point.x, point.z) + Lift;
            if (up == null) return (point, Vector3.up);
            var outward = up(point.x, point.z);
            return (point + (outward - Vector3.up) * Lift, outward);
        }
        var before = At(-1);
        var here = At(0);
        for (int i = 0; i <= pieces; i++)
        {
            var next = At(i + 1);
            var along = (next.point - before.point).normalized;
            var across = Vector3.Cross(here.up, along).normalized;
            for (int side = -1; side <= 1; side += 2)
            {
                var edge = here.point + across * (side * width / 2);
                edge.y = height(edge.x, edge.z) + Lift;
                mesh.Edges.Add(edge);
                mesh.Points.Add(here.point);
                mesh.Ups.Add(here.up);
                mesh.Along.Add(new Vector4(along.x, along.y, along.z, side));
                mesh.Patterns.Add(new Vector4((float)i / pieces * dashes, dashes > 0 ? fill : 1, width / 2, partner));
                mesh.Colours.Add(colour);
            }
            (before, here) = (here, next);
            if (i == 0) continue;
            int last = first + 2 * i;
            mesh.Triangles.AddRange(new[] { last - 2, last - 1, last + 1, last - 2, last + 1, last });
        }
    }
}
