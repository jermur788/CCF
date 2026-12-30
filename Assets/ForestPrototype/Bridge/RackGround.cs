using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Ground and boundary of the live rack walk: the standalone woodland floor and
// its banks around the stand Management sent, and plain ground beyond them.
// Everything here is scenery. The moss is decoration, not ecological data.
internal sealed class RackGround
{
    const float BankHalfWidth = RackHedge.HalfWidth;
    // The walls stop the player's 0.3 m capsule just clear of the hedge's leaves.
    const float WallWidth = 2 * (BankHalfWidth - .3f);
    const float WallHeight = 12;       // The player's double jump lifts them 3.2 m.
    const float FogReach = 1500;       // The scene fog is already opaque at 250 m.

    // Unity draws nearby objects first, and the player stands in the middle of
    // both ground meshes. Draw them after trunks and leaves (2450) instead, so
    // the costly floor shader skips every pixel those already cover.
    const int GroundQueue = 2460;

    readonly WoodlandFloor floor;

    // Every delivered trunk stands clear inside the bank. Only a side that
    // needs it moves out, and the size stays on the floor's third-metre grid.
    // `feet` are the shallow bases that stand on level ground (RackRelief).
    public RackGround(Rect stand, IEnumerable<(Vector3 position, float dbh)> trunks,
        List<(Vector3 position, float radius)> feet, Camera view,
        List<RackUndergrowthSites.Trunk> canopyTrees, List<RackUndergrowthSites.Cut> cuts, Func<Rect, float> gate = null, RackTerrain hills = null)
    {
        Vector2 min = stand.min, max = stand.max;
        foreach (var (position, dbh) in trunks)
        {
            var p = new Vector2(position.x, position.z);
            // Root flare is wider than the stem at breast height.
            Vector2 clear = Vector2.one * (BankHalfWidth + .15f + dbh * .0075f);
            min = Vector2.Min(min, p - clear);
            max = Vector2.Max(max, p + clear);
        }
        Vector2 size = new Vector2(Mathf.Ceil((max.x - min.x) * 3 - .01f), Mathf.Ceil((max.y - min.y) * 3 - .01f)) / 3;
        if (size.x > 500 || size.y > 500) throw new FormatException();
        var area = new Rect(min, size);

        var ground = new GameObject("Management rack floor").transform;
        ground.position = new Vector3(area.center.x, -.5f, area.center.y);
        ground.localScale = new Vector3(size.x, 1, size.y);
        FloorCollider = Colliders(area, hills);
        Surround(area, hills);
        var layer = new RackFloorLayer(area, canopyTrees, cuts);
        floor = WoodlandFloor.Enclose(ground, trunks, feet, hills, layer);
        if (!floor) throw new InvalidOperationException();
        floor.enabled = false;
        var litter = floor.GetComponent<MeshRenderer>().material;
        litter.renderQueue = GroundQueue;
        floor.RootMoss = new RackRootMoss(floor, area, litter);
        floor.scatterMaterial = floor.RootMoss.Scatter;
        Area = area;
        // Where the entry gate stands, in a wood that has one. The walls behind it do not open.
        Gate = gate?.Invoke(area);
        RackHedge.Enclose(area, floor.Rack, Gate);
        if (RackSurround.SitkaLed(canopyTrees)) RackSurround.Plant(area, hills, Gate);
        Moss(area);
        ground.gameObject.AddComponent<RackDepthFirst>();
        Daylight = ground.gameObject.AddComponent<RackDaylight>();
        floor.RootMoss.Daylight = Daylight;
        view.farClipPlane = Mathf.Max(view.farClipPlane, FogReach * 1.5f);
        Debug.Log(FormattableString.Invariant($"CCF_RACK_GROUND x={area.xMin:F2}..{area.xMax:F2} z={area.yMin:F2}..{area.yMax:F2}"));
        if (hills != null) Debug.Log(FormattableString.Invariant($"CCF_RACK_HILLS height={hills.Lowest:F2}..{hills.Highest:F2} steepest={hills.Steepest:F1}"));
    }

    public Collider FloorCollider { get; }
    public RackDaylight Daylight { get; }
    public Rect Area { get; }
    public float? Gate { get; }

    // The drawn floor's height, so things placed on it stand on the litter.
    public RackRelief Relief => floor.Rack;
    public RackRootMoss RootMoss => floor.RootMoss;
    public float SurfaceHeight(float x, float z) => floor.SurfaceHeight(x, z);
    // Straight out of the hill at a place.
    public Vector3 Up(float x, float z) => Relief.Hills == null ? Vector3.up : Relief.Hills.Up(x, z);

    // The engine's light on the floor, or null for the look without a report. Call before Show.
    public void Lighten(RackRegeneration report)
    {
        floor.Report = report;
        floor.Layer.Bind(Relief, report, floor.GetComponent<MeshRenderer>().sharedMaterial);
    }

    // Builds the floor and its cover in the component's next LateUpdate.
    public void Show() => floor.enabled = true;

    // The bank has no colliders. Plain walls on its centre lines stop the player
    // at the foot of the stone, and keep the eye out of the hedge.
    static Collider Colliders(Rect area, RackTerrain hills)
    {
        var walls = new GameObject("Management rack boundary");
        walls.transform.position = new Vector3(area.center.x, 0, area.center.y);
        BoxCollider Box(Vector3 centre, Vector3 size)
        {
            var box = walls.AddComponent<BoxCollider>();
            box.center = centre;
            box.size = size;
            return box;
        }
        float x = area.width, z = area.height;
        float middle = WallHeight / 2, tall = WallHeight;
        Collider floor;
        if (hills == null) floor = Box(Vector3.down, new Vector3(x + 12, 2, z + 12));
        else
        {
            var slopes = walls.AddComponent<MeshCollider>();
            slopes.sharedMesh = Slopes(area, hills);
            floor = slopes;
            // From below the lowest ground to a jump above the highest.
            float bottom = hills.Lowest - 2, top = hills.Highest + WallHeight;
            (middle, tall) = ((top + bottom) / 2, top - bottom);
        }
        foreach (int side in new[] { -1, 1 })
        {
            Box(new Vector3(side * x / 2, middle, 0), new Vector3(WallWidth, tall, z + WallWidth));
            Box(new Vector3(0, middle, side * z / 2), new Vector3(x + WallWidth, tall, WallWidth));
        }
        return floor;
    }

    // The ground to walk on, on the same third-metre grid as the drawn floor but without its bumps, just as the flat
    // walk goes over a level box. It runs on for 6 m past the stand on every side. Points are from the stand's middle.
    internal static Mesh Slopes(Rect area, RackTerrain hills)
    {
        List<float> Lines(float from, float size)
        {
            var lines = new List<float> { from - 6 };
            int steps = Mathf.RoundToInt(size * WoodlandFloor.StepsPerMetre);
            for (int i = 0; i <= steps; i++) lines.Add(from + i / (float)WoodlandFloor.StepsPerMetre);
            lines.Add(from + size + 6);
            return lines;
        }
        List<float> xs = Lines(area.xMin, area.width), zs = Lines(area.yMin, area.height);
        var points = new Vector3[xs.Count * zs.Count];
        var triangles = new List<int>();
        for (int row = 0; row < zs.Count; row++)
        for (int col = 0; col < xs.Count; col++)
        {
            int i = row * xs.Count + col, below = i - xs.Count;
            points[i] = new Vector3(xs[col] - area.center.x, hills.Height(xs[col], zs[row]), zs[row] - area.center.y);
            if (col == 0 || row == 0) continue;
            // The same diagonal as the drawn floor.
            triangles.AddRange(new[] { below - 1, i - 1, i, below - 1, i, below });
        }
        var mesh = new Mesh { name = "Rack slopes", indexFormat = IndexFormat.UInt32, vertices = points };
        mesh.SetTriangles(triangles, 0);
        return mesh;
    }

    // Let cushions spread in small groups from sheltered sites. Keep the
    // worn centre of each rack open, even when a group starts on its edge.
    void Moss(Rect area)
    {
        const int kind = (int)HabitatVisualClass.MossCarpet;
        const float metres = 5;
        int columns = Mathf.CeilToInt(area.width / metres), rows = Mathf.CeilToInt(area.height / metres);
        for (int cell = 0; cell < columns * rows; cell++)
        for (int plant = 0; plant < 3; plant++)
        {
            var p = new Vector3(area.xMin + (cell % columns + .5f + .42f * ScenarioHabitatVisuals.Jitter(cell, kind, plant, 0)) * metres, 0,
                                area.yMin + (cell / columns + .5f + .42f * ScenarioHabitatVisuals.Jitter(cell, kind, plant, 1)) * metres);
            if (p.x > area.xMax - 1 || p.z > area.yMax - 1 || floor.Rack.Distance(p.x, p.z) < .3f) continue;
            float shelter = floor.Rack.Shelter(p.x, p.z);
            if (shelter < .32f && plant != 0) continue;
            float angle = ScenarioHabitatVisuals.Jitter(cell, kind, plant, 2) * Mathf.PI;
            float size = .94f + .38f * ScenarioHabitatVisuals.Jitter(cell, kind, plant, 3);
            int count = shelter > .58f ? 3 : 1;
            for (int i = 0; i < count; i++)
            {
                float turn = angle + i * 2.4f;
                Vector3 centre = p + new Vector3(Mathf.Cos(turn), 0, Mathf.Sin(turn)) * (i * size * .31f);
                if (!area.Contains(new Vector2(centre.x, centre.z)) || floor.Rack.Distance(centre.x, centre.z) < .1f) continue;
                floor.PlaceMoss(new HabitatVegetationSite {
                    CellIndex = cell, Plant = plant + i, Kind = HabitatVisualClass.MossCarpet, Position = centre,
                    Angle = turn, Size = size * (1 - i * .23f) });
            }
        }
    }

    internal static float Pasture(Rect area, RackTerrain hills, float x, float z)
    {
        float beyond = Mathf.Max(Mathf.Max(area.xMin - x, x - area.xMax), Mathf.Max(area.yMin - z, z - area.yMax));
        float swell = 1.5f * (Mathf.PerlinNoise(x * .021f + 311, z * .021f + 173) - .35f);
        float hill = 22 * Mathf.PerlinNoise(x * .0047f + 41, z * .0047f + 67);
        float land = hills == null ? 0 : hills.Height(x, z);
        return land + RackHedge.PastureHeight + swell * Mathf.SmoothStep(0, 1, (beyond - 3) / 45)
            + hill * Mathf.SmoothStep(0, 1, (beyond - 90) / 330);
    }

    // A frame of rough pasture. It starts below the bank, so its inner edge is
    // never in view, and runs far behind the fog. Low hills out in the haze
    // keep the horizon from being a ruled line.
    internal static Mesh Surround(Rect area, RackTerrain hills)
    {
        var offsets = new List<float> { -.5f };
        for (float d = .5f; d < FogReach; d += Mathf.Max(1, d * .1f)) offsets.Add(d);
        offsets.Add(FogReach);

        List<float> Axis(float from, float to, bool east)
        {
            var line = new List<float>();
            for (int i = offsets.Count - 1; i >= 0; i--) line.Add(from - offsets[i]);
            int steps = Mathf.CeilToInt((to - from) / 2);
            for (int i = 1; i < steps; i++) line.Add(Mathf.Lerp(from + .5f, to - .5f, i / (float)steps));
            foreach (float d in offsets) line.Add(to + d);
            // Hills bend only along the lines of their grid. With points on those lines too, the pasture meets the
            // foot of the bank everywhere.
            for (int i = 0; hills != null && i < hills.Lines(east); i++)
            {
                float bend = hills.Line(east, i);
                int next = line.FindIndex(at => at > bend - .01f);
                if (next > 0 && line[next] > bend + .01f) line.Insert(next, bend);
            }
            return line;
        }

        var xs = Axis(area.xMin, area.xMax, true);
        var zs = Axis(area.yMin, area.yMax, false);
        var vertices = new List<Vector3>();
        var colours = new List<Color32>();
        var uv = new List<Vector2>();
        var tangents = new List<Vector4>();
        var triangles = new List<int>();
        // The first and last line inside the stand on each axis.
        (int first, int last) Inside(List<float> line, float from, float to) =>
            (line.FindIndex(at => at > from + .49f), line.FindLastIndex(at => at < to - .49f));
        var (west, eastmost) = Inside(xs, area.xMin, area.xMax);
        var (south, north) = Inside(zs, area.yMin, area.yMax);
        for (int row = 0; row < zs.Count; row++)
        for (int col = 0; col < xs.Count; col++)
        {
            float x = xs[col], z = zs[row];
            vertices.Add(new Vector3(x, Pasture(area, hills, x, z), z));
            float shade = .55f * Mathf.PerlinNoise(x * .047f + 19, z * .047f + 7);
            colours.Add(new Color(0, shade, 0, 0));
            uv.Add(new Vector2(100, 0));
            Vector3 up = hills == null ? Vector3.up : hills.Up(x, z), along = new Vector3(up.y, -up.x, 0).normalized;
            tangents.Add(new Vector4(along.x, along.y, 0, -1));
            if (col == 0 || row == 0) continue;
            if (col > west && col <= eastmost && row > south && row <= north) continue;
            int i = vertices.Count - 1, below = i - xs.Count;
            triangles.AddRange(new[] { below - 1, i - 1, i, below - 1, i, below });
        }

        var mesh = new Mesh { name = "Ground beyond the hedge" };
        if (vertices.Count > 65535) mesh.indexFormat = IndexFormat.UInt32;
        mesh.SetVertices(vertices);
        mesh.SetColors(colours);
        mesh.SetUVs(0, uv);
        mesh.SetTangents(tangents);
        mesh.SetTriangles(triangles, 0);
        mesh.RecalculateNormals();
        var ground = new GameObject("Ground beyond the hedge");
        ground.AddComponent<MeshFilter>().sharedMesh = mesh;
        var renderer = ground.AddComponent<MeshRenderer>();
        // The floor material again, with its moss in place of the needles. That
        // part of the shader mixes two scales, so no tiling shows at a distance.
        var pasture = new Material(Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<MeshRenderer>().sharedMaterial);
        pasture.SetTexture("_BaseMap", pasture.GetTexture("_Moss"));
        pasture.SetTexture("_BumpMap", pasture.GetTexture("_MossNormal"));
        pasture.SetColor("_BaseColor", new Color(.72f, .66f, 1.02f));
        pasture.renderQueue = GroundQueue + 1;
        renderer.sharedMaterial = pasture;
        renderer.shadowCastingMode = ShadowCastingMode.Off;
        return mesh;
    }
}
