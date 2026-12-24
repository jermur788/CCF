using System;
using System.Collections.Generic;
using UnityEngine;

// Base rings on the forest floor, after the 2.5D map's soft ground halos. Each kind has its own
// colour AND its own shape, so no kind relies on colour alone:
//   Crop Tree          luminous blue halo: one soft band that fades to clear at both edges, no rim
//   Crop Candidate     amber, long dashes
//   Habitat Tree       white, a solid ring inside a ring of dots
//   Habitat Candidate  green, dots only
//   Competitor         a muted crimson-to-warm-tint scale by rank, four long arcs with soft edges
//   Pending removal    the same scale by rank (orange paint when it rivals no Crop Tree), short dashes
// No kind carries ticks or a second ring: after the 3D playtest the floor marks read as a quiet halo
// on the forest floor, not a target. These are wayfinding hints. The candidates and the ranks are the engine's.
internal enum RingKind { Crop, CropCandidate, Habitat, HabitatCandidate, Competitor, Pending }

internal readonly struct RingShape
{
    // Arcs as (start, end) fractions of a turn, at the main radius and at an optional inner one.
    public readonly (float, float)[] Arcs, InnerArcs;
    // Dots per turn at an outer radius, and how many radial ticks cross the ring.
    public readonly int Dots, Ticks;
    // Width of the solid core of each arc, and of the soft fade either side of it, in metres.
    public readonly float Core, Feather;
    public RingShape((float, float)[] arcs, (float, float)[] inner, int dots, int ticks, float core = RackRings.Band, float feather = 0) =>
        (Arcs, InnerArcs, Dots, Ticks, Core, Feather) = (arcs, inner, dots, ticks, core, feather);
    public bool Halo => Feather > 0;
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

    static (float, float)[] Dashes(int count, float fill, float offset = 0)
    {
        var arcs = new (float, float)[count];
        for (int i = 0; i < count; i++) arcs[i] = ((i + offset) / count, (i + offset + fill) / count);
        return arcs;
    }

    static readonly (float, float)[] Whole = { (0f, 1f) };

    // Main band width for the crisp kinds, and the narrower core of the haloed kinds, in metres.
    public const float Band = .05f, HaloCore = .035f, Lift = .06f;
    // The Crop halo after the 2.5D map's HALO_RINGS (0.62, 0.84, 0.97, 1.12 of the radius): fade in,
    // full, full, fade out. Here as a core about the ring radius and a fade either side, kept narrow
    // so it reads as a quiet glow on the ground rather than a painted band.
    public const float CropCore = .06f, CropFeather = .09f, RivalFeather = .05f;
    // A Crop Candidate is looked for from the far end of the rack, so its band is wider than a mark's.
    public const float CandidateCore = .07f;

    public static RingShape Shape(RingKind kind) => kind switch {
        RingKind.Crop => new RingShape(Whole, null, 0, 0, CropCore, CropFeather),
        RingKind.CropCandidate => new RingShape(Dashes(10, .62f), null, 0, 0, CandidateCore),
        RingKind.Habitat => new RingShape(Whole, null, 18, 0),
        RingKind.HabitatCandidate => new RingShape(Array.Empty<(float, float)>(), null, 18, 0),
        RingKind.Competitor => new RingShape(Dashes(4, .86f, .07f), null, 0, 0, HaloCore, RivalFeather),
        _ => new RingShape(Dashes(16, .45f), null, 0, 0, HaloCore)
    };

    // The widths above suit a ring close round a trunk (about half a metre). A ring the size of a
    // crown is seen from much further off, so its band widens with the radius, up to a limit: at 2 m
    // the solid core is about 10 to 16 cm, which still reads some 20 m down the rack.
    public const float StemRing = .5f, WidestBand = 2.6f;
    public static float Spread(float radius) => Mathf.Clamp(radius / StemRing, 1, WidestBand);

    // The gap between a solid ring and its outer dots (Habitat), and the longest straight piece of a
    // ring. The floor is drawn as triangles about 33 cm across, so pieces must be shorter than that
    // or a big ring would cut through a rise.
    const float DotGap = .16f, LongestPiece = .16f;

    // How far a ring reaches from its radius, solid core and fade together, in metres.
    public static float Reach(RingKind kind, float radius = StemRing)
    {
        var shape = Shape(kind);
        return (shape.Core / 2 + shape.Feather) * Spread(radius);
    }

    // The ring round a tree follows its own crown: the crown radius the bridge sends, seen from
    // above. A standing dead tree has no crown and arrives with 0: its ring then falls back to
    // one just clear of the trunk, which is also the least any ring may be. (A snapshot without a
    // radius, or a living tree with 0, never gets this far: RackStand.Plant refuses it.)
    public static float Footprint(float crownRadiusM, float dbhCm)
    {
        float stem = .32f + Mathf.Max(0, dbhCm) / 200;
        return float.IsFinite(crownRadiusM) && crownRadiusM > stem ? crownRadiusM : stem;
    }

    // Adds one ring as flat quads that follow the floor. height(x, z) gives the floor height.
    // A haloed kind's band fades to clear at both edges, like the 2.5D map's ground halos.
    public static void Append(List<Vector3> vertices, List<Color> colours, List<int> triangles, Vector3 centre,
        float radius, RingKind kind, Color colour, Func<float, float, float> height)
    {
        var shape = Shape(kind);
        float spread = Spread(radius);
        var clear = new Color(colour.r, colour.g, colour.b, 0);
        Vector3 At(float turn, float r)
        {
            float angle = turn * 2 * Mathf.PI;
            var point = centre + new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle)) * r;
            point.y = height(point.x, point.z) + Lift;
            return point;
        }
        // a and b lie at the inner radius, c and d at the outer; inner and outer take their own colour.
        void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Color inner, Color outer)
        {
            int start = vertices.Count;
            vertices.Add(a); vertices.Add(b); vertices.Add(c); vertices.Add(d);
            colours.Add(inner); colours.Add(outer); colours.Add(outer); colours.Add(inner);
            triangles.AddRange(new[] { start, start + 1, start + 2, start, start + 2, start + 3 });
        }
        void Strip(float from, float to, float r0, float r1, Color c0, Color c1)
        {
            int steps = Mathf.Max(2, Mathf.CeilToInt((to - from) * Mathf.Max(64, 2 * Mathf.PI * radius / LongestPiece)));
            for (int i = 0; i < steps; i++)
            {
                float a = Mathf.Lerp(from, to, (float)i / steps), b = Mathf.Lerp(from, to, (float)(i + 1) / steps);
                Quad(At(a, r0), At(a, r1), At(b, r1), At(b, r0), c0, c1);
            }
        }
        void Arc(float from, float to, float r)
        {
            float half = shape.Core / 2 * spread, feather = shape.Feather * spread;
            Strip(from, to, r - half, r + half, colour, colour);
            if (!shape.Halo) return;
            Strip(from, to, r - half - feather, r - half, clear, colour);
            Strip(from, to, r + half, r + half + feather, colour, clear);
        }
        foreach (var (from, to) in shape.Arcs) Arc(from, to, radius);
        if (shape.InnerArcs != null) foreach (var (from, to) in shape.InnerArcs) Arc(from, to, radius * .78f);
        float dotRadius = shape.Arcs.Length > 0 ? radius + DotGap * spread : radius, dot = .04f * spread;
        // Big rings carry more dots, so the row still reads as a dotted ring and not as stray spots.
        int dots = shape.Dots == 0 ? 0 : Mathf.Max(shape.Dots, Mathf.RoundToInt(2 * Mathf.PI * dotRadius / .42f));
        for (int i = 0; i < dots; i++)
        {
            float turn = (float)i / dots, half = dot / (2 * Mathf.PI * dotRadius);
            Quad(At(turn - half, dotRadius - dot), At(turn - half, dotRadius + dot),
                At(turn + half, dotRadius + dot), At(turn + half, dotRadius - dot), colour, colour);
        }
        for (int i = 0; i < shape.Ticks; i++)
        {
            float turn = .125f + (float)i / shape.Ticks, half = Band / (2 * 2 * Mathf.PI * radius);
            Quad(At(turn - half, radius - .2f), At(turn - half, radius + .26f), At(turn + half, radius + .26f), At(turn + half, radius - .2f), colour, colour);
        }
    }
}
