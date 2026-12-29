using System.Collections.Generic;
using UnityEngine;

// One shared mesh for a whole lower stem, including the broken ends and side twigs.
// The dimensions here are visual choices in metres, not growth or pruning rules.
internal sealed class RackBranchMesh
{
    readonly List<Vector3> points = new();
    readonly List<Vector3> normals = new();
    readonly List<Vector2> uv = new();
    readonly List<Vector2> collars = new();
    readonly List<Color32> colours = new();
    readonly List<int> triangles = new();
    readonly System.Random random;
    float collarHeight;
    // Reuse a short path while building all the limbs in this mesh.
    readonly Vector3[] path = new Vector3[4];

    RackBranchMesh(int seed) => random = new System.Random(seed);
    float Range(float low, float high) => Mathf.Lerp(low, high, (float)random.NextDouble());

    internal static Mesh Build(int whorls, int variant)
    {
        var wood = new RackBranchMesh(8093 * whorls + variant);
        wood.Grow(whorls);
        var mesh = new Mesh { name = $"Deadwood {whorls} · {variant}" };
        mesh.SetVertices(wood.points);
        mesh.SetNormals(wood.normals);
        mesh.SetColors(wood.colours);
        mesh.SetUVs(0, wood.uv);
        mesh.SetUVs(3, wood.collars);
        mesh.SetTriangles(wood.triangles, 0);
        mesh.RecalculateTangents();
        return mesh;
    }

    void Grow(int whorls)
    {
        // Pine has a short broken peg or two at the crown, never a spruce whorl.
        if (whorls == 0)
        {
            Limb(0, 0, Range(.26f, .43f), true);
            if (random.Next(3) != 0) Limb(Range(1.7f, 4.3f), Range(.28f, .54f), Range(.22f, .34f), true);
            return;
        }

        float phase = Range(0, 6);
        for (int level = 0; level < whorls; level++)
        {
            float upper = (float)level / (whorls - 1);
            float y = .63f * level + Range(-.11f, .11f);
            phase += Range(1.4f, 4.5f);
            int count = random.Next(2, 4) + Mathf.RoundToInt(upper * 2);
            for (int i = 0; i < count; i++)
            {
                float angle = phase + (i + Range(-.32f, .32f)) * (2 * Mathf.PI / count);
                bool broken = Range(0, 1) < Mathf.Lerp(.65f, .14f, upper);
                float reach = broken ? Range(.23f, .52f) : Range(.57f, 1.15f) * (.58f + .78f * upper);
                Limb(angle, y + Range(-.085f, .085f), reach, broken);
            }
        }
    }

    // A small rise at the collar, then a crooked sweep down. Laterals begin
    // on the centreline of the main branch so there are no detached twigs.
    void Limb(float angle, float y, float length, bool broken)
    {
        // Every lateral, spur and end cap belongs to the same cut at the stem.
        collarHeight = y;
        Vector3 along = new(Mathf.Cos(angle), 0, Mathf.Sin(angle));
        Vector3 side = Vector3.Cross(Vector3.up, along);
        var start = Vector3.up * y;
        float sag = Range(.1f, .39f) * length;
        float bend = Range(-.17f, .17f) * length;
        float lift = Range(-.025f, .095f);
        Vector3 collar = start + along * (length * .29f) + Vector3.up * lift;
        Vector3 elbow = start + along * (length * .63f) + side * bend + Vector3.up * (lift - sag * .32f);
        Vector3 end = start + along * length + side * (bend + Range(-.09f, .09f) * length) + Vector3.up * (lift - sag);
        float radius = Range(.011f, .019f) + .007f * length;
        float tone = Range(.66f, .99f);
        path[0] = start;
        path[1] = collar;
        path[2] = elbow;
        path[3] = end;
        Tube(4, 6, radius, broken ? .49f : .16f, tone);
        if (broken && random.Next(4) != 0) return;

        int twigs = broken ? 1 : random.Next(2, 5);
        float sign = random.Next(2) == 1 ? 1 : -1;
        for (int i = 0; i < twigs; i++, sign = -sign)
        {
            var joint = i switch {
                0 => elbow, 1 => Vector3.Lerp(collar, elbow, Range(.15f, .7f)),
                2 => Vector3.Lerp(elbow, end, Range(.3f, .62f)), _ => collar
            };
            Vector3 direction = along * Range(.18f, .84f) + side * sign * Range(.25f, .76f)
                + Vector3.up * Range(-.82f, .27f);
            Vector3 twig = direction * (length * Range(.2f, .45f));
            var crook = joint + twig * .53f + Vector3.up * Range(-.04f, .055f);
            var tip = joint + twig + side * Range(-.04f, .04f);
            Twig(joint, crook, tip, radius * Range(.28f, .44f), tone);
            if (twig.sqrMagnitude > .066f && random.Next(2) == 0)
            {
                Vector3 spur = twig * .22f - Vector3.up * Range(.04f, .14f) - side * .06f * sign;
                Twig(crook, crook + spur * .6f + along * .025f, crook + spur, .0045f, tone);
            }
        }
    }

    void Twig(Vector3 joint, Vector3 crook, Vector3 tip, float radius, float tone)
    {
        path[0] = joint;
        path[1] = crook;
        path[2] = tip;
        Tube(3, 4, radius, .24f, tone);
    }

    void Tube(int rings, int sides, float radius, float taper, float tone)
    {
        // Project a common sideways axis onto successive cross sections so
        // bends turn smoothly. Double the UV seam, but share the normal.
        Vector3 start = path[0], end = path[rings - 1];
        Vector3 axis = (end - start).normalized;
        Vector3 across = Vector3.Cross(axis, Mathf.Abs(axis.y) < .9f ? Vector3.up : Vector3.right).normalized;
        float offset = Range(0, 1);
        for (int ring = 0; ring < rings; ring++)
        {
            Vector3 centre = path[ring];
            Vector3 forward = path[Mathf.Min(ring + 1, rings - 1)] - path[Mathf.Max(ring - 1, 0)];
            Vector3 up = Vector3.Cross(forward, across).normalized;
            across = Vector3.Cross(up, forward).normalized;
            float t = (float)ring / (rings - 1);
            float r = radius * Mathf.Lerp(1, taper, t);
            float light = tone * Mathf.Lerp(.54f, 1, Mathf.Sqrt(t));
            for (int i = 0; i <= sides; i++)
            {
                float a = i * (2 * Mathf.PI / sides);
                Vector3 n = across * Mathf.Cos(a) + up * Mathf.Sin(a);
                Add(centre + n * r, n, new Vector2(.16f * i / sides, offset + (centre - start).magnitude),
                    new Color(light, light * .93f, light * .84f));
                if (ring == 0 || i == 0) continue;
                int b = points.Count - 1, a0 = b - sides - 1;
                Face(a0 - 1, a0, b);
                Face(a0 - 1, b, b - 1);
            }
        }
        // Blunt, lighter exposed wood on the snapped end, even on a fine twig.
        int last = points.Count - 1;
        Add(end, axis, new Vector2(.08f, offset), new Color(1, .9f, .71f));
        for (int i = 0; i < sides; i++) Face(last + 1, last - i - 1, last - i);
    }

    void Add(Vector3 position, Vector3 normal, Vector2 texcoord, Color tint)
    {
        points.Add(position);
        normals.Add(normal);
        uv.Add(texcoord);
        collars.Add(new Vector2(collarHeight, 1));
        colours.Add(tint);
    }

    void Face(int a, int b, int c)
    {
        triangles.Add(a);
        triangles.Add(b);
        triangles.Add(c);
    }
}
