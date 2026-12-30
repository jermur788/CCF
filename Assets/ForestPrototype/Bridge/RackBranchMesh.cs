using System.Collections.Generic;
using UnityEngine;

// One shared mesh for a whole lower stem, including the broken ends and side twigs.
// The dimensions here are visual choices in metres, not growth or pruning rules.
internal sealed class RackBranchMesh
{
    readonly List<Vector3> points = new();
    readonly List<Vector3> normals = new();
    readonly List<Vector2> uv = new();
    readonly List<Vector4> tubes = new();
    readonly List<Vector2> collars = new();
    readonly List<Color32> colours = new();
    readonly List<int> triangles = new();
    readonly System.Random random;
    float collarHeight;
    // Reuse a short path while building all the limbs in this mesh.
    readonly Vector3[] path = new Vector3[4];

    RackBranchMesh(int seed) => random = new System.Random(seed);
    float Range(float low, float high) => Mathf.Lerp(low, high, (float)random.NextDouble());

    internal static Mesh Build(int whorls, int variant, float span = 0)
    {
        var wood = new RackBranchMesh(8093 * whorls + variant);
        wood.Grow(whorls, span);
        var mesh = new Mesh { name = $"Deadwood {whorls} {span} · {variant}" };
        mesh.SetVertices(wood.points);
        mesh.SetNormals(wood.normals);
        mesh.SetColors(wood.colours);
        mesh.SetUVs(0, wood.uv);
        if (whorls > 0) mesh.SetUVs(2, wood.tubes);
        mesh.SetUVs(3, wood.collars);
        mesh.SetTriangles(wood.triangles, 0);
        mesh.RecalculateTangents();
        return mesh;
    }

    void Grow(int whorls, float span)
    {
        // Pine has a short broken peg or two at the crown, never a spruce whorl.
        if (whorls == 0)
        {
            PinePeg(0, 0, Range(.26f, .43f));
            if (random.Next(3) != 0) PinePeg(Range(1.7f, 4.3f), Range(.28f, .54f), Range(.22f, .34f));
            return;
        }

        // Spread the collars, never the cross sections. On a low fork there
        // may only be room for a few short limbs on a single ring.
        float spacing = whorls == 1 ? 0 : (span > 0 ? span / (whorls - 1) : .55f);
        // A wider first gap keeps the base sparse. Retain the same number
        // of whorls and gather the remainder towards the live crown.
        float firstGap = whorls > 2 ? Mathf.Max(spacing, Mathf.Min(1.16f, span * .48f)) : spacing;
        if (whorls > 2 && span > 0) spacing = (span - firstGap) / (whorls - 2);
        float phase = Range(0, 6);
        for (int level = 0; level < whorls; level++)
        {
            float upper = (float)level / Mathf.Max(1, whorls - 1);
            float y = level == 0 ? 0 : firstGap + spacing * (level - 1) + Range(-.045f, .045f);
            phase += Range(.5f, 1.2f);
            int count = level == 0 ? random.Next(3, 5) : random.Next(4, 7) + Mathf.RoundToInt(.8f * upper);
            for (int i = 0; i < count; i++)
            {
                float angle = phase + (i + Range(-.22f, .22f)) * (2 * Mathf.PI / count);
                bool broken = Range(0, 1) < Mathf.Lerp(.66f, .24f, upper);
                float reach = broken ? Range(.23f, .46f) : Range(.62f, 1.12f) * (.66f + .56f * upper);
                float collar = level == 0 ? Range(0, whorls == 1 ? .025f : .07f) : y + Range(-.04f, .04f);
                SitkaLimb(angle, collar, reach, broken);
            }
            if (level + 1 < whorls && random.Next(4) != 0)
                SitkaLimb(Range(0, 2 * Mathf.PI), y + (level == 0 ? firstGap : spacing) * .5f, Range(.24f, .36f), true, true);
        }
    }

    void SitkaLimb(float angle, float y, float length, bool broken, bool fine = false)
    {
        collarHeight = y;
        Vector3 along = new(Mathf.Cos(angle), 0, Mathf.Sin(angle));
        Vector3 side = Vector3.Cross(Vector3.up, along);
        float rise = Range(.02f, .22f), drop = rise + Range(.04f, .26f);
        // Leave the entire paint band clear, including the lowest twig tips.
        bool low = y < .35f;
        if (low) drop = rise + .04f;
        float bow = Range(-.1f, .1f);
        Vector3 At(float t) => Vector3.up * y + length * (along * t + side * (bow * t * t)
            + Vector3.up * (rise * t - drop * t * t));

        float grown = broken ? length / Range(.35f, .7f) : length;
        float mm = fine ? Range(6, 8) : (8.6f + 7.4f * Mathf.Min(grown, 1.35f)) * Range(.86f, 1.14f);
        float radius = Mathf.Min(mm, 18.9f) * .0005f;
        float tone = Range(.62f, .97f);
        path[0] = At(0);
        path[1] = At(.26f);
        path[2] = At(.63f) + side * Range(-.008f, .008f);
        path[3] = At(1);
        Tube(4, broken ? 3 : 4, radius, broken ? Mathf.Max(.00265f / radius, Mathf.Pow(1 - length / grown, .72f)) : .035f, tone);

        // Start on a straight segment of the actual parent, never on an
        // approximation of its curve. Twig overwrites the scratch path.
        Vector3 a = path[1], b = path[2], c = path[3];
        int count = fine ? 0 : broken ? random.Next(2) : random.Next(3, 6);
        float sign = random.Next(2) == 1 ? 1 : -1;
        for (int i = 0; i < count; i++, sign = -sign)
        {
            float t = broken ? Range(.45f, .9f) : .26f + (i + Range(.1f, .9f)) * .66f / count;
            Vector3 joint = t < .63f ? Vector3.Lerp(a, b, (t - .26f) / .37f) : Vector3.Lerp(b, c, (t - .63f) / .37f);
            Vector3 direction = (along * Range(.35f, .85f) + side * sign * Range(.55f, .95f)
                + Vector3.up * Range(-.62f, .06f)).normalized;
            float size = broken ? Range(.07f, .2f) : Range(.12f, .34f) * (1.25f - .6f * t);
            Vector3 bend = joint + direction * (.55f * size) + Vector3.up * Range(-.012f, .01f);
            Vector3 tip = joint + direction * size - Vector3.up * Range(0, .15f) * size;
            if (low)
            {
                bend.y = Mathf.Max(bend.y, y - .06f);
                tip.y = Mathf.Max(tip.y, y - .08f);
            }
            Twig(joint, bend, tip, Mathf.Min(Range(.0016f, .0026f), radius * (1 - t)), tone);
        }
    }

    void PinePeg(float angle, float y, float length)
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
        Tube(4, 6, radius, .49f, tone);
        if (random.Next(4) != 0) return;

        float sign = random.Next(2) == 1 ? 1 : -1;
        Vector3 direction = along * Range(.18f, .84f) + side * sign * Range(.25f, .76f)
            + Vector3.up * Range(-.82f, .27f);
        Vector3 twig = direction * (length * Range(.2f, .45f));
        var crook = elbow + twig * .53f + Vector3.up * Range(-.04f, .055f);
        var tip = elbow + twig + side * Range(-.04f, .04f);
        Twig(elbow, crook, tip, radius * Range(.28f, .44f), tone);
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
            forward.Normalize();
            float t = (float)ring / (rings - 1);
            float r = radius * Mathf.Lerp(1, taper, t);
            float light = tone * Mathf.Lerp(.54f, 1, Mathf.Sqrt(t));
            for (int i = 0; i <= sides; i++)
            {
                float a = i * (2 * Mathf.PI / sides);
                Vector3 n = across * Mathf.Cos(a) + up * Mathf.Sin(a);
                tubes.Add(new Vector4(forward.x, forward.y, forward.z, r));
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
        tubes.Add(new Vector4(axis.x, axis.y, axis.z, radius * taper));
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
