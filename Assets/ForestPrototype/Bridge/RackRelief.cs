using System.Collections.Generic;
using UnityEngine;

// A visual surface for the rack walk. Build it before planting stumps, so
// every consumer can sample the very same triangles that will be drawn.
internal sealed class RackRelief
{
    readonly Vector3 corner;
    readonly int columns, rows;
    // The small bumps and hollows, from the ground's own level. The hills under them are in `land`.
    readonly float[] heights;
    readonly byte[] roots;
    // The shape of the ground, or null (both) where it is flat. Everything in the walk that asks this class for a
    // height gets the hill and the small relief together.
    public readonly RackTerrain Hills;
    readonly float[] land;
    readonly List<float> across = new();
    readonly List<float> along = new();
    const int Steps = WoodlandFloor.StepsPerMetre;

    // Contact shade only. These small plants never reshape the floor like adult roots.
    public readonly List<(Vector3 position, bool sheltered)> SaplingBases = new();
    // Visual edge of each clump, used for short blades among the lower fronds.
    public readonly List<(Vector3 centre, float reach)> Fronds = new();
    // Ground already taken by a fallen log. Plants and loose pieces keep off it.
    public readonly List<(Vector3 position, float radius)> Obstacles = new();
    // Whether the delivered stems leave a rack this floor could find and wear down.
    public bool HasRacks => across.Count + along.Count > 0;

    // `feet` are the shallow bases that need level ground: where each stands and how far its foot spreads.
    // Trunks and feet are given from the ground's own level, so their Y does not hold the height of a hill.
    public RackRelief(Transform ground, List<(Vector3 position, float dbh)> trunks, Texture2D relief,
        List<(Vector3 position, float radius)> feet = null, RackTerrain hills = null, RackFloorLayer layer = null)
    {
        Hills = hills;
        corner = ground.position - ground.lossyScale * .5f;
        columns = Mathf.RoundToInt(ground.lossyScale.x * Steps);
        rows = Mathf.RoundToInt(ground.lossyScale.z * Steps);
        heights = new float[(columns + 1) * (rows + 1)];

        roots = new byte[heights.Length];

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
            // Old plough lines drift sideways and fade into one another.
            // Vary both their spacing and strength along the length of the stand.
            float drift = Mathf.PerlinNoise(12 + x * .11f, 77 + z * .093f) - .5f;
            float ribbon = Mathf.Sin(1.86f * x + z * .17f + drift * 4.2f);
            float rise = .035f + sway * .22f + clump * .19f + drift * .11f
                + ribbon * (.054f + sway * .095f);
            float distance = Distance(x, z);
            float wheel = 1 - Mathf.SmoothStep(0, 1, Mathf.Abs(distance + .68f) / .49f);
            float rut = .006f + .06f * sway - wheel * (.048f + clump * .04f);
            heights[Index(col, row)] = layer == null
                ? Mathf.Lerp(rut, rise, Mathf.SmoothStep(0, 1, distance + .45f))
                : RackFloorLayer.Surface(x, z, distance, rise, rut, wheel);
        }

        foreach (var stem in trunks) Root(stem.position, stem.dbh);
        if (feet != null) Level(feet);
        if (hills != null)
        {
            land = new float[heights.Length];
            for (int row = 0; row <= rows; row++)
            for (int col = 0; col <= columns; col++)
                land[Index(col, row)] = hills.Height(corner.x + col / (float)Steps, corner.z + row / (float)Steps);
        }
        if (System.Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1")
        {
            float minContact = float.PositiveInfinity;
            foreach (var (position, _) in trunks)
                minContact = Mathf.Min(minContact, Height(position.x, position.z) - Land(position.x, position.z) - position.y);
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
    public float Vertex(int col, int row) => land == null ? heights[Index(col, row)] : heights[Index(col, row)] + land[Index(col, row)];
    // The bump or hollow alone, without the hill under it.
    public float Bump(int col, int row) => heights[Index(col, row)];
    // The height of the ground the Woodland Map sent. Zero everywhere on flat ground.
    public float Land(float x, float z) => Hills == null ? 0 : Hills.Height(x, z);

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
            Vector2 offset = new Vector2(i - x, j - z) / Steps;
            float d = offset.magnitude;
            // Keep a guaranteed apron beneath the flare. Extend irregular
            // buttresses beyond it without building a circular berm.
            float lobe = Mathf.PerlinNoise(17 + p.x + offset.x * .91f, 83 + p.z + offset.y * .91f);
            float rise = p.y + .016f + (.084f + .067f * lobe)
                * Mathf.SmoothStep(1, 0, d / (foot + .72f * lobe));
            int k = Index(i, j);
            roots[k] = System.Math.Max(roots[k], (byte)(255 * Mathf.SmoothStep(1, 0, d / (foot + .62f))));
            heights[k] = Mathf.Lerp(Mathf.Max(heights[k], rise), heights[k], Mathf.SmoothStep(0, 1, (d - foot) / .7f));
        }
    }

    // Young trees, snags and tree shelters have a flat foot, 16 mm deep. The
    // drawn floor is made of 33 cm triangles that can fall by several centimetres
    // across one foot, which would bury one side and all but bare the other. So
    // level the few triangles each foot touches: it is then covered alike on every
    // side, whichever way it is turned. Raise to the highest corner and never lower
    // one, so the roots of a mature tree close by stay covered. Feet close enough
    // to share a corner share one level. The corners next to a level patch come up
    // halfway, so it reads as soil gathered round the stem and not as a step.
    void Level(List<(Vector3 position, float radius)> feet)
    {
        var joined = new int[feet.Count];         // Another foot on the same level, or itself.
        var owners = new Dictionary<int, int>();  // Grid corner to a foot that stands on it.
        int Group(int foot)
        {
            while (joined[foot] != foot) foot = joined[foot];
            return foot;
        }
        for (int f = 0; f < feet.Count; f++)
        {
            joined[f] = f;
            var (p, radius) = feet[f];
            foreach (var (i, j) in CellsUnder(p.x, p.z, radius))
                foreach (int k in new[] { Index(i, j), Index(i + 1, j), Index(i, j + 1), Index(i + 1, j + 1) })
                    if (!owners.TryAdd(k, f)) joined[Group(f)] = Group(owners[k]);
        }
        var level = new float[feet.Count];
        System.Array.Fill(level, float.NegativeInfinity);
        foreach (var (k, foot) in owners) level[Group(foot)] = Mathf.Max(level[Group(foot)], heights[k]);
        var beside = new Dictionary<int, float>();
        foreach (var (k, foot) in owners)
        {
            heights[k] = level[Group(foot)];
            int col = k % (columns + 1), row = k / (columns + 1);
            for (int j = Mathf.Max(0, row - 1); j <= Mathf.Min(rows, row + 1); j++)
            for (int i = Mathf.Max(0, col - 1); i <= Mathf.Min(columns, col + 1); i++)
            {
                // Leave the worn strip as the wheels made it.
                if (owners.ContainsKey(Index(i, j)) || Distance(corner.x + i / (float)Steps, corner.z + j / (float)Steps) < 0) continue;
                beside.TryGetValue(Index(i, j), out float most);
                beside[Index(i, j)] = Mathf.Max(most, level[Group(foot)] - heights[Index(i, j)]);
            }
        }
        foreach (var (k, rise) in beside) heights[k] += rise / 2;
    }

    public bool Contains(float x, float z) =>
        x >= corner.x && z >= corner.z && x <= corner.x + columns / (float)Steps && z <= corner.z + rows / (float)Steps;

    // Visual litter collects around roots, in low spots and on rack shoulders.
    public float Shelter(float x, float z)
    {
        int col = Mathf.Clamp(Mathf.RoundToInt((x - corner.x) * Steps), 0, columns);
        int row = Mathf.Clamp(Mathf.RoundToInt((z - corner.z) * Steps), 0, rows);
        int k = Index(col, row);
        float hollow = Mathf.SmoothStep(1, 0, (heights[k] + .05f) / .12f);
        float shoulder = Mathf.SmoothStep(1, 0, Mathf.Abs(Distance(x, z) - .38f) / .68f);
        return Mathf.Max(roots[k] / 255f, Mathf.Max(hollow * .76f, shoulder));
    }

    // Grid cells that a round base touches. One that only the square round the base meets is left out.
    IEnumerable<(int i, int j)> CellsUnder(float x, float z, float radius)
    {
        float u = (x - corner.x) * Steps, v = (z - corner.z) * Steps, reach = radius * Steps;
        int left = Mathf.Clamp(Mathf.FloorToInt(u - reach), 0, columns - 1), right = Mathf.Clamp(Mathf.FloorToInt(u + reach), 0, columns - 1);
        int bottom = Mathf.Clamp(Mathf.FloorToInt(v - reach), 0, rows - 1), top = Mathf.Clamp(Mathf.FloorToInt(v + reach), 0, rows - 1);
        for (int j = bottom; j <= top; j++)
        for (int i = left; i <= right; i++)
            if (new Vector2(Mathf.Clamp(u, i, i + 1) - u, Mathf.Clamp(v, j, j + 1) - v).magnitude <= reach) yield return (i, j);
    }

    // The drop to any point under a circular base is at most its radius
    // times the steepest slope crossed. Include neighbouring cells even
    // when the centre sits on the flat side of a rut.
    public float SteepestSlope(float x, float z, float radius)
    {
        float steepest = 0;
        foreach (var (i, j) in CellsUnder(x, z, radius))
            steepest = Mathf.Max(steepest, CellSlope(Vertex(i, j), Vertex(i + 1, j), Vertex(i, j + 1), Vertex(i + 1, j + 1)));
        return steepest;
    }

    // How a stiff round base rests here: the ground's upright under it (levelled
    // where `lean` is below 1), and the drop from the centre height at which no
    // drawn triangle under the base is left below it.
    public (Vector3 up, float drop) Rest(float x, float z, float radius, float lean, float maxSlope = float.PositiveInfinity)
    {
        float span = Mathf.Max(radius, .1f);
        float dx = lean * (Height(x + span, z) - Height(x - span, z)) / (2 * span);
        float dz = lean * (Height(x, z + span) - Height(x, z - span)) / (2 * span);
        // Limit the lean before measuring the rim, so a stiffer base still meets
        // every downhill triangle when a steep bank crosses a small mound.
        var slope = Vector2.ClampMagnitude(new Vector2(dx, dz), maxSlope);
        float centre = Height(x, z), drop = 0;
        // On a hill the triangles bend more sharply against one another, so look closer.
        int rings = Hills == null ? 3 : 6, spokes = Hills == null ? 16 : 48;
        for (int ring = 1; ring <= rings; ring++)
        for (int i = 0; i < spokes; i++)
        {
            float angle = i * 2 * Mathf.PI / spokes, r = radius * ring / rings;
            float ox = r * Mathf.Cos(angle), oz = r * Mathf.Sin(angle);
            drop = Mathf.Max(drop, centre + slope.x * ox + slope.y * oz - Height(x + ox, z + oz));
        }
        return (new Vector3(-slope.x, 1, -slope.y).normalized, drop);
    }

    // How far the snag and young models reach below their own pivot, and how far
    // their foot should sit under the drawn floor.
    internal const float BurialM = .016f, CoveredM = .017f;

    // The furthest any root of a snag or young model spreads from the pivot, once
    // fitted to a girth at breast height. A thin young stem flares most for its girth.
    // The Habitat oak and beech stand on broad buttresses.
    internal static float FootRadius(float dbhCm, bool snag, bool buttressed = false) => (snag ? 2.1f : buttressed ? 3.8f : 2.8f) * dbhCm * .005f;

    // The floor climbs 10 to 17 cm up a stem, to cover the deep roots of the
    // mature models. A model with a shallow foot would lose its flare in that,
    // so raise it until only 17 mm is covered. Its ground is already level (Level).
    public float Lift(Vector3 pivot, float burial) => Height(pivot.x, pivot.z) + burial - CoveredM - pivot.y;

    // How a plumb stem stands on a hill, and by how much to raise or lower it. `most` is the steepest slope its roots
    // can follow (metres per metre, WoodlandSpruce.Root): 0 for a model with a stiff foot. What the roots do not
    // follow would show their underside on the downhill side, so the stem then goes in until every side of the foot
    // is covered as deep as on flat ground. `burial` is 0 for the mature models, whose deep roots start at the pivot;
    // the floor covers that pivot by at least 16 mm (Root).
    public (Vector2 slope, float lift) Stand(Vector3 pivot, float burial, float radius, float most)
    {
        float x = pivot.x, z = pivot.z;
        var slope = Vector2.ClampMagnitude(new Vector2(Land(x + radius, z) - Land(x - radius, z), Land(x, z + radius) - Land(x, z - radius)) / (2 * radius), most);
        float lowest = Height(x, z);
        for (int ring = 1; ring <= 4; ring++)
        for (int i = 0; i < 24; i++)
        {
            float angle = i * Mathf.PI / 12, r = radius * ring / 4, ox = r * Mathf.Cos(angle), oz = r * Mathf.Sin(angle);
            lowest = Mathf.Min(lowest, Height(x + ox, z + oz) - slope.x * ox - slope.y * oz);
        }
        return (slope, burial > 0 ? lowest + burial - CoveredM - pivot.y : Mathf.Min(0, lowest - BurialM - pivot.y));
    }

    // How far the roots of the mature models with deep roots spread, measured from the models: at most 4.7 stem radii.
    internal static float FlareRadius(float dbhCm) => 4.7f * dbhCm * .005f;
    // The steepest slope that roots follow, about 50 degrees. Bent further, a stout trunk would fold over its own foot.
    internal const float MostRootSlope = 1.2f;

    internal static float CellSlope(float sw, float se, float nw, float ne)
    {
        // Each triangle has two perpendicular edges one grid step long.
        var lower = new Vector2(se - sw, ne - se);
        var upper = new Vector2(ne - nw, nw - sw);
        return Steps * Mathf.Max(lower.magnitude, upper.magnitude);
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
