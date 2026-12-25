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
        List<(Vector3 position, float radius)> feet, Camera view, Func<Rect, float> gate = null)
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
        Colliders(area);
        Surround(area);
        floor = WoodlandFloor.Enclose(ground, trunks, feet);
        if (!floor) throw new InvalidOperationException();
        floor.enabled = false;
        floor.GetComponent<MeshRenderer>().material.renderQueue = GroundQueue;
        Area = area;
        // Where the entry gate stands, in a wood that has one. The walls behind it do not open.
        Gate = gate?.Invoke(area);
        RackHedge.Enclose(area, floor.Rack, Gate);
        Moss(area);
        ground.gameObject.AddComponent<RackDepthFirst>();
        ground.gameObject.AddComponent<RackDaylight>();
        view.farClipPlane = Mathf.Max(view.farClipPlane, FogReach * 1.5f);
        Debug.Log(FormattableString.Invariant($"CCF_RACK_GROUND x={area.xMin:F2}..{area.xMax:F2} z={area.yMin:F2}..{area.yMax:F2}"));
    }

    public Rect Area { get; }
    public float? Gate { get; }

    // The drawn floor's height, so things placed on it stand on the litter.
    public RackRelief Relief => floor.Rack;
    public float SurfaceHeight(float x, float z) => floor.SurfaceHeight(x, z);

    // The engine's light on the floor, or null for the look without a report. Call before Show.
    public void Lighten(RackRegeneration report) => floor.Report = report;

    // Builds the floor and its cover in the component's next LateUpdate.
    public void Show() => floor.enabled = true;

    // The bank has no colliders. Plain walls on its centre lines stop the player
    // at the foot of the stone, and keep the eye out of the hedge.
    static void Colliders(Rect area)
    {
        var walls = new GameObject("Management rack boundary");
        walls.transform.position = new Vector3(area.center.x, 0, area.center.y);
        void Box(Vector3 centre, Vector3 size)
        {
            var box = walls.AddComponent<BoxCollider>();
            box.center = centre;
            box.size = size;
        }
        float x = area.width, z = area.height;
        Box(Vector3.down, new Vector3(x + 12, 2, z + 12));
        foreach (int side in new[] { -1, 1 })
        {
            Box(new Vector3(side * x / 2, WallHeight / 2, 0), new Vector3(WallWidth, WallHeight, z + WallWidth));
            Box(new Vector3(0, WallHeight / 2, side * z / 2), new Vector3(x + WallWidth, WallHeight, WallWidth));
        }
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

    // A frame of rough pasture. It starts below the bank, so its inner edge is
    // never in view, and runs far behind the fog. Low hills out in the haze
    // keep the horizon from being a ruled line.
    static void Surround(Rect area)
    {
        var offsets = new List<float> { -.5f };
        for (float d = .5f; d < FogReach; d += Mathf.Max(1, d * .1f)) offsets.Add(d);
        offsets.Add(FogReach);

        List<float> Axis(float from, float to)
        {
            var line = new List<float>();
            for (int i = offsets.Count - 1; i >= 0; i--) line.Add(from - offsets[i]);
            int steps = Mathf.CeilToInt((to - from) / 2);
            for (int i = 1; i < steps; i++) line.Add(Mathf.Lerp(from + .5f, to - .5f, i / (float)steps));
            foreach (float d in offsets) line.Add(to + d);
            return line;
        }

        var xs = Axis(area.xMin, area.xMax);
        var zs = Axis(area.yMin, area.yMax);
        var vertices = new List<Vector3>();
        var colours = new List<Color32>();
        var uv = new List<Vector2>();
        var tangents = new List<Vector4>();
        var triangles = new List<int>();
        int hidden = offsets.Count - 1; // First line inside the stand on each axis.
        for (int row = 0; row < zs.Count; row++)
        for (int col = 0; col < xs.Count; col++)
        {
            float x = xs[col], z = zs[row];
            float beyond = Mathf.Max(Mathf.Max(area.xMin - x, x - area.xMax), Mathf.Max(area.yMin - z, z - area.yMax));
            float swell = 1.5f * (Mathf.PerlinNoise(x * .021f + 311, z * .021f + 173) - .35f);
            float hill = 22 * Mathf.PerlinNoise(x * .0047f + 41, z * .0047f + 67);
            vertices.Add(new Vector3(x, -.03f + swell * Mathf.SmoothStep(0, 1, (beyond - 3) / 45)
                + hill * Mathf.SmoothStep(0, 1, (beyond - 90) / 330), z));
            float shade = .55f * Mathf.PerlinNoise(x * .047f + 19, z * .047f + 7);
            colours.Add(new Color(0, shade, 0, 0));
            uv.Add(new Vector2(100, 0));
            tangents.Add(new Vector4(1, 0, 0, -1));
            if (col == 0 || row == 0) continue;
            if (col > hidden && col < xs.Count - hidden && row > hidden && row < zs.Count - hidden) continue;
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
    }
}
