using System;
using System.Collections.Generic;
using UnityEngine;

// Base rings on the forest floor. Each kind has its own colour AND its own pattern, so no
// kind relies on colour alone:
//   Crop Tree          blue, two solid rings
//   Crop Candidate     amber, long dashes
//   Habitat Tree       white, a solid ring inside a ring of dots
//   Habitat Candidate  green, dots only
//   Competitor         the 2D competitor scale by rank, a solid ring crossed by four ticks
//   Pending removal    the same scale by rank (orange paint when it rivals no Crop Tree), short dashes and four ticks
// These are wayfinding hints. The candidates and the ranks are the engine's.
internal enum RingKind { Crop, CropCandidate, Habitat, HabitatCandidate, Competitor, Pending }

internal readonly struct RingShape
{
    // Arcs as (start, end) fractions of a turn, at the main radius and at an optional inner one.
    public readonly (float, float)[] Arcs, InnerArcs;
    // Dots per turn at an outer radius, and how many radial ticks cross the ring.
    public readonly int Dots, Ticks;
    public RingShape((float, float)[] arcs, (float, float)[] inner, int dots, int ticks) =>
        (Arcs, InnerArcs, Dots, Ticks) = (arcs, inner, dots, ticks);
}

internal static class RackRings
{
    // The 2D map's competitor scale (contract.js COMPETITOR_COLOURS), by the engine's rank: rank 1,
    // the strongest rival, is red #d94848, through orange to rank 5, pale yellow #eed268. The
    // snapshot gives ranks only, so no crowding figure is shown or invented. A rank 4 or 5 ring is
    // close in colour to a Crop Candidate's amber; its solid ring and four ticks tell them apart.
    static readonly Color32[] Rival = {
        new(0xd9, 0x48, 0x48, 255), new(0xe6, 0x6c, 0x37, 255), new(0xf0, 0x93, 0x36, 255), new(0xf2, 0xb8, 0x4b, 255), new(0xee, 0xd2, 0x68, 255)
    };

    public static Color32 RivalColour(int rank) => Rival[Mathf.Clamp(rank, 1, Rival.Length) - 1];

    public static Color32 Colour(RingKind kind, int rank = 0) => kind switch {
        RingKind.Crop => new Color32(64, 156, 255, 255),
        RingKind.CropCandidate => new Color32(255, 194, 61, 255),      // the 2D "Show Crop Candidates" amber
        RingKind.Habitat => new Color32(250, 247, 236, 255),
        RingKind.HabitatCandidate => new Color32(123, 232, 154, 255),  // the 2D "Show Habitat Candidates" green
        RingKind.Pending when rank <= 0 => new Color32(255, 122, 26, 255),
        _ => RivalColour(rank)
    };

    static (float, float)[] Dashes(int count, float fill)
    {
        var arcs = new (float, float)[count];
        for (int i = 0; i < count; i++) arcs[i] = ((float)i / count, (i + fill) / count);
        return arcs;
    }

    static readonly (float, float)[] Whole = { (0f, 1f) };

    public static RingShape Shape(RingKind kind) => kind switch {
        RingKind.Crop => new RingShape(Whole, Whole, 0, 0),
        RingKind.CropCandidate => new RingShape(Dashes(10, .62f), null, 0, 0),
        RingKind.Habitat => new RingShape(Whole, null, 18, 0),
        RingKind.HabitatCandidate => new RingShape(Array.Empty<(float, float)>(), null, 18, 0),
        RingKind.Competitor => new RingShape(Whole, null, 0, 4),
        _ => new RingShape(Dashes(16, .45f), null, 0, 4)
    };

    public const float Band = .06f, Lift = .06f;

    // Adds one ring as flat quads that follow the floor. height(x, z) gives the floor height.
    public static void Append(List<Vector3> vertices, List<Color> colours, List<int> triangles, Vector3 centre,
        float radius, RingKind kind, Color colour, Func<float, float, float> height)
    {
        var shape = Shape(kind);
        Vector3 At(float turn, float r)
        {
            float angle = turn * 2 * Mathf.PI;
            var point = centre + new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle)) * r;
            point.y = height(point.x, point.z) + Lift;
            return point;
        }
        void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d)
        {
            int start = vertices.Count;
            vertices.Add(a); vertices.Add(b); vertices.Add(c); vertices.Add(d);
            for (int i = 0; i < 4; i++) colours.Add(colour);
            triangles.AddRange(new[] { start, start + 1, start + 2, start, start + 2, start + 3 });
        }
        void Arc(float from, float to, float r)
        {
            int steps = Mathf.Max(2, Mathf.CeilToInt((to - from) * 48));
            for (int i = 0; i < steps; i++)
            {
                float a = Mathf.Lerp(from, to, (float)i / steps), b = Mathf.Lerp(from, to, (float)(i + 1) / steps);
                Quad(At(a, r - Band / 2), At(a, r + Band / 2), At(b, r + Band / 2), At(b, r - Band / 2));
            }
        }
        foreach (var (from, to) in shape.Arcs) Arc(from, to, radius);
        if (shape.InnerArcs != null) foreach (var (from, to) in shape.InnerArcs) Arc(from, to, radius * .78f);
        float dotRadius = shape.Arcs.Length > 0 ? radius + .16f : radius;
        for (int i = 0; i < shape.Dots; i++)
        {
            float turn = (float)i / shape.Dots, half = .045f / (2 * Mathf.PI * dotRadius);
            Quad(At(turn - half, dotRadius - .045f), At(turn - half, dotRadius + .045f),
                At(turn + half, dotRadius + .045f), At(turn + half, dotRadius - .045f));
        }
        for (int i = 0; i < shape.Ticks; i++)
        {
            float turn = .125f + (float)i / shape.Ticks, half = Band / (2 * 2 * Mathf.PI * radius);
            Quad(At(turn - half, radius - .2f), At(turn - half, radius + .26f), At(turn + half, radius + .26f), At(turn + half, radius - .2f));
        }
    }
}
