using System.Collections.Generic;
using UnityEngine;

// A visual surface for the rack walk. Build it before planting stumps, so
// every consumer can sample the very same triangles that will be drawn.
internal sealed class RackRelief
{
    readonly Vector3 corner;
    readonly int columns, rows;
    readonly float[] heights;
    readonly List<float> across = new();
    readonly List<float> along = new();
    const int Steps = WoodlandFloor.StepsPerMetre;

    public RackRelief(Transform ground, List<(Vector3 position, float dbh)> trunks, Texture2D relief)
    {
        corner = ground.position - ground.lossyScale * .5f;
        columns = Mathf.RoundToInt(ground.lossyScale.x * Steps);
        rows = Mathf.RoundToInt(ground.lossyScale.z * Steps);
        heights = new float[(columns + 1) * (rows + 1)];

        // The floor receives the delivered stems, not a surveyed rack plan.
        // Look only for uninterrupted openings through the whole stand.
        var xs = new List<float>();
        var zs = new List<float>();
        foreach (var stem in trunks)
        {
            xs.Add(stem.position.x);
            zs.Add(stem.position.z);
        }
        FindOpenings(xs, across);
        FindOpenings(zs, along);

        for (int row = 0; row <= rows; row++)
        for (int col = 0; col <= columns; col++)
        {
            float x = corner.x + col / (float)Steps;
            float z = corner.z + row / (float)Steps;
            float sway = relief.GetPixelBilinear(x / 20, z / 20).r - .46f;
            float clump = Mathf.PerlinNoise(31 + x * .58f, 53 + z * .58f) - .5f;
            float rise = .032f + sway * .24f + clump * .17f;
            float distance = Distance(x, z);
            float wheel = 1 - Mathf.SmoothStep(0, 1, Mathf.Abs(distance + .68f) / .49f);
            float rut = .006f + .06f * sway - wheel * (.048f + clump * .04f);
            heights[Index(col, row)] = Mathf.Lerp(rut, rise, Mathf.SmoothStep(0, 1, distance + .45f));
        }

        foreach (var stem in trunks) Root(stem.position, stem.dbh);
        if (System.Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1")
        {
            float minContact = float.PositiveInfinity;
            foreach (var (position, _) in trunks)
                minContact = Mathf.Min(minContact, Height(position.x, position.z) - position.y);
            Debug.Log(System.FormattableString.Invariant($"CCF_RACK_RELIEF x={string.Join(",", across)} z={string.Join(",", along)} minStemContact={minContact:F4}"));
        }
    }

    static void FindOpenings(List<float> positions, List<float> centres)
    {
        positions.Sort();
        for (int i = 4; i <= positions.Count - 4; i++)
        {
            float gap = positions[i] - positions[i - 1];
            // Require several stems on each side and exclude ordinary planting rows.
            if (gap >= 4 && gap <= 8) centres.Add(positions[i] - gap * .5f);
        }
    }

    // Negative inside the worn strip. Both wheel marks follow its slight meander.
    public float Distance(float x, float z)
    {
        float nearest = 100;
        foreach (float centre in across)
            nearest = Mathf.Min(nearest, Mathf.Abs(x - centre + .13f * Mathf.Sin(z * .65f)));
        foreach (float centre in along)
            nearest = Mathf.Min(nearest, Mathf.Abs(z - centre + .13f * Mathf.Sin(x * .65f)));
        return nearest - 1.65f;
    }

    int Index(int x, int z) => z * (columns + 1) + x;
    public float Vertex(int col, int row) => heights[Index(col, row)];

    void Root(Vector3 p, float dbh)
    {
        float x = (p.x - corner.x) * Steps, z = (p.z - corner.z) * Steps;
        // Allow for flare and one full grid diagonal. All triangles under
        // the stem must meet it, even when the centre falls in a hollow.
        float foot = dbh * .0075f + .5f;
        int radius = Mathf.CeilToInt((foot + .7f) * Steps);
        for (int j = Mathf.Max(0, (int)z - radius); j <= Mathf.Min(rows, (int)z + radius); j++)
        for (int i = Mathf.Max(0, (int)x - radius); i <= Mathf.Min(columns, (int)x + radius); i++)
        {
            float d = new Vector2(i - x, j - z).magnitude / Steps;
            float rise = p.y + .012f + .069f * Mathf.SmoothStep(1, 0, d / (foot + .3f));
            int k = Index(i, j);
            heights[k] = Mathf.Lerp(Mathf.Max(heights[k], rise), heights[k], Mathf.SmoothStep(0, 1, (d - foot) / .7f));
        }
    }

    public float Height(float x, float z)
    {
        float u = Mathf.Clamp((x - corner.x) * Steps, 0, columns);
        float v = Mathf.Clamp((z - corner.z) * Steps, 0, rows);
        int i = Mathf.Min((int)u, columns - 1), j = Mathf.Min((int)v, rows - 1);
        u -= i;
        v -= j;
        // Same southwest-to-northeast diagonal as WoodlandFloor.AddGrid.
        float a = Vertex(i, j), b = Vertex(i + 1, j + 1);
        return u > v ? a * (1 - u) + b * v + Vertex(i + 1, j) * (u - v)
                     : a * (1 - v) + b * u + Vertex(i, j + 1) * (v - u);
    }
}
