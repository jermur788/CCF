using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Replace only the drawing of the boxes. The stand generator, controller,
// map and rack tools continue to see the same transforms and colliders.
[DefaultExecutionOrder(100)]
public sealed class WoodlandFloor : MonoBehaviour
{
    internal const int StepsPerMetre = 3;
    public Texture2D relief;
    public Mesh[] scatterMeshes;
    public Material scatterMaterial;

    Transform ground;
    ScenarioOneManager scenario;
    Mesh surface;
    WoodlandScatter scatter;
    WoodlandBanks banks;
    int approachRevision = -1;
    float width;
    bool headland;
    readonly List<Vector2> planks = new List<Vector2>();
    Vector2 clearing, extent;
    readonly List<HabitatVegetationSite> moss = new List<HabitatVegetationSite>();
    // The rack bridge has no ForestTree objects or gateway of its own.
    readonly List<(Vector3 position, float diameter)> stems = new List<(Vector3, float)>();
    internal RackRelief Rack { get; private set; }
    // The rack walk's reported light, if Management sent any.
    internal RackRegeneration Report;
    bool refreshCover;
    // The red and green vertex channels hold moss and shade at tree bases. Blue and alpha hold the
    // reported light: its tone times how far it is known, and how far. Both are zero without a report.
    Color32[] cover;

    public void ClearMoss()
    {
        moss.Clear();
        refreshCover = true;
    }

    public int PlaceMoss(HabitatVegetationSite site)
    {
        moss.Add(site);
        refreshCover = true;
        return scatterMeshes[WoodlandScatter.MossMesh(site)].vertexCount;
    }

    // Height of the drawn floor at a point, as the moss cushions use it.
    public float SurfaceHeight(float x, float z) =>
        Rack != null ? Rack.Height(x, z) : ground.position.y + ground.lossyScale.y * .5f + Rise(x, z, SignedDistance(x, z));

    static WoodlandFloor Create(Transform stand, Transform ground)
    {
        var source = Resources.Load<GameObject>("Woodland/ForestFloor");
        if (!source) return null;
        var floor = Instantiate(source, Vector3.zero, Quaternion.identity, stand).GetComponent<WoodlandFloor>();
        floor.ground = ground;
        return floor;
    }

    // The same floor for a rectangular stand described by its ground box
    // alone. RackHedge draws the bank that closes it all the way round.
    internal static WoodlandFloor Enclose(Transform ground, IEnumerable<(Vector3 position, float dbh)> trunks,
        List<(Vector3 position, float radius)> feet, RackTerrain hills = null)
    {
        var floor = Create(null, ground);
        if (!floor) return null;
        floor.stems.AddRange(trunks);
        floor.Rack = new RackRelief(ground, floor.stems, floor.relief, feet, hills);
        return floor;
    }

    public static void Attach(Transform stand, Transform ground)
    {
        var floor = Create(stand, ground);
        if (!floor) return;
        floor.scenario = FindAnyObjectByType<ScenarioOneManager>();

        var details = GameObject.Find("Nature Detail");
        if (!details) return;
        // These decorative prefabs have a trigger on the root. Resize only
        // their rendered children, keeping every trigger in place.
        foreach (Transform patch in details.transform)
        {
            if (patch.name != "UNS_Mushroom_Patch") continue;
            foreach (var visual in patch.GetComponentsInChildren<MeshRenderer>(true))
                if (visual.transform != patch) visual.transform.localScale = Vector3.one * .32f;
            if (patch.TryGetComponent<LODGroup>(out var lod)) lod.RecalculateBounds();
        }
    }

    void LateUpdate()
    {
        if (!ground) return;
        bool active = scenario && scenario.RackPlanningV2Active;
        if (width != ground.lossyScale.x || approachRevision != StandApproachPath.Version || headland != active)
        {
            width = ground.lossyScale.x;
            approachRevision = StandApproachPath.Version;
            headland = active;
            Rebuild();
            refreshCover = true;
        }
        if (refreshCover)
        {
            scatter.ClearMoss();
            System.Array.Clear(cover, 0, cover.Length);
            foreach (var site in moss)
            {
                Vector3 p = site.Position;
                float distance = SignedDistance(p.x, p.z);
                p.y = Rack != null ? Rack.Height(p.x, p.z) : ground.position.y + ground.lossyScale.y * .5f + Rise(p.x, p.z, distance);
                float size = scatter.AddMoss(site, p, distance);
                // Follow the cushion's own orientation, with a shorter lobe on
                // one side. The site and its clearance still come from habitat.
                Vector3 spread = new Vector3(Mathf.Cos(site.Angle), 0, -Mathf.Sin(site.Angle));
                Stamp(p, .21f + size * .78f, root: false);
                Stamp(p + spread * (.66f * size), .12f + size * .48f, root: false);
            }
            // Refresh only when the stand or habitat is rebuilt. Keep the
            // visual contact patch when a living tree becomes a stump.
            foreach (var tree in FindObjectsByType<ForestTree>())
                if (tree.IsLiving || tree.IsStump)
                {
                    StampBase(tree.transform.position, tree.Diameter);
                    if (tree.IsStump) DressStump(tree);
                }
            foreach (var stem in stems)
            {
                StampBase(stem.position, stem.diameter);
                if (Rack != null) StampRootMoss(stem.position, stem.diameter);
            }
            if (Rack != null)
            {
                // Reach the nearby grid vertices even between samples, with
                // less shade for an exposed stem than a tube and its stake.
                foreach (var (position, sheltered) in Rack.SaplingBases)
                    Stamp(position, sheltered ? .4f : .34f, root: true, strength: sheltered ? .78f : .6f);
            }
            if (Rack != null && Report != null) Lighten();
            surface.colors32 = cover;
            refreshCover = false;
        }
    }

    void Lighten()
    {
        int last = Mathf.RoundToInt(width * StepsPerMetre), lastRow = Mathf.RoundToInt(ground.lossyScale.z * StepsPerMetre);
        Vector3 corner = ground.position - ground.lossyScale * .5f;
        for (int row = 0; row <= lastRow; row++)
        for (int col = 0; col <= last; col++)
        {
            var (tone, known) = Report.Brightness(corner.x + col / (float)StepsPerMetre, corner.z + row / (float)StepsPerMetre);
            int index = row * (last + 1) + col;
            cover[index].b = (byte)Mathf.RoundToInt(255 * tone * known);
            cover[index].a = (byte)Mathf.RoundToInt(255 * known);
        }
    }

    // Live racks only. Feather the floor's own moss into the bark at the soil line.
    // Offset a smaller patch to break up the outline. The litter shader lets needles
    // show through both patches and keeps the pressed extraction racks clear.
    void StampRootMoss(Vector3 foot, float diameter)
    {
        float variation = Mathf.PerlinNoise(foot.x * .73f + 32, foot.z * .73f + 7);
        float angle = Mathf.PerlinNoise(foot.z + 17, foot.x + 43) * (4 * Mathf.PI);
        var side = new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle));
        float reach = .41f + Mathf.Min(.23f, diameter * .006f);
        Stamp(foot, reach, root: false, strength: .78f + .2f * variation);
        Stamp(foot + side * (.58f * reach), reach * .79f, root: false, strength: .43f + .35f * variation);
    }

    void StampBase(Vector3 position, float diameter) =>
        Stamp(position, .52f + Mathf.Min(.46f, diameter * .011f), root: true);

    void Stamp(Vector3 centre, float metres, bool root, float strength = 1)
    {
        // Visit just the affected part of the stand grid. The separate
        // approach grid beyond the gate has no trees or habitat cells.
        int last = Mathf.RoundToInt(width * StepsPerMetre);
        int lastRow = Mathf.RoundToInt(ground.lossyScale.z * StepsPerMetre);
        Vector3 p = (centre - ground.position + ground.lossyScale * .5f) * StepsPerMetre;
        float radius = metres * StepsPerMetre;
        for (int z = Mathf.Max(0, Mathf.CeilToInt(p.z - radius)); z <= Mathf.Min(lastRow, p.z + radius); z++)
        for (int x = Mathf.Max(0, Mathf.CeilToInt(p.x - radius)); x <= Mathf.Min(last, p.x + radius); x++)
        {
            int index = z * (last + 1) + x;
            float dot = (z - p.z) * (z - p.z) + (x - p.x) * (x - p.x);
            byte weight = (byte)(255 * strength * Mathf.Clamp01(1 - dot / (radius * radius)));
            if (root) cover[index].g = System.Math.Max(cover[index].g, weight);
            else cover[index].r = System.Math.Max(cover[index].r, weight);
        }
    }

    // A cut can happen between cover rebuilds. Dress the exposed stump
    // immediately and use the same material path for restored forests.
    static void DressStump(ForestTree tree)
    {
        var stump = tree.transform.Find("StumpVisual");
        if (stump) SitkaFoliage.Apply(stump.gameObject);
    }

    void OnEnable()
    {
        ForestTree.Felled += DressStump;
        RenderPipelineManager.beginCameraRendering += DrawScatter;
    }

    void OnDisable()
    {
        ForestTree.Felled -= DressStump;
        RenderPipelineManager.beginCameraRendering -= DrawScatter;
    }

    void DrawScatter(ScriptableRenderContext context, Camera eye)
    {
        if (eye.cameraType == CameraType.Game) scatter?.Draw(eye);
    }

    void Rebuild()
    {
        banks?.Remove();
        banks = new WoodlandBanks(transform);
        planks.Clear();
        extent = Vector2.zero;
        Transform forecourt = null;
        void Read(Transform part)
        {
            if (part.name.StartsWith("Dirt Path ", System.StringComparison.Ordinal)
                || part.name.StartsWith("Approach Track ", System.StringComparison.Ordinal))
                planks.Add(new Vector2(part.position.x, part.position.z));
            else if (part.name == "Forest Clearing")
            {
                clearing = new Vector2(part.position.x, part.position.z);
                extent = new Vector2(part.lossyScale.x, part.lossyScale.z) * .5f;
            }
            else if (part.name == "Approach Ground") forecourt = part;
            else if (part != ground && part.name != "Scenario One V2 Headland" && !banks.Dress(part)) return;
            if (part.TryGetComponent<Renderer>(out var renderer)) renderer.forceRenderingOff = true;
        }

        foreach (GameObject root in gameObject.scene.GetRootGameObjects())
        {
            if (!root.activeSelf) continue;
            Read(root.transform);
            if (root.name == "Stand Approach")
                foreach (Transform child in root.transform) Read(child);
        }

        // The generated headland is parented to the scenario, unlike the path.
        var pad = headland ? GameObject.Find("Scenario One V2 Headland") : null;
        if (pad) Read(pad.transform);

        var positions = new List<Vector3>();
        var groundMask = new List<Vector2>();
        var indices = new List<int>();
        scatter = new WoodlandScatter(scatterMeshes, scatterMaterial, Rack);
        AddGrid(ground, positions, groundMask, indices);
        if (forecourt) AddGrid(forecourt, positions, groundMask, indices);

        if (!surface)
        {
            surface = new Mesh { name = "Sitka litter and track" };
            GetComponent<MeshFilter>().sharedMesh = surface;
        }
        surface.Clear();
        // Management can send stands up to 120 m across.
        surface.indexFormat = positions.Count > 65535 ? IndexFormat.UInt32 : IndexFormat.UInt16;
        surface.SetVertices(positions);
        surface.SetUVs(0, groundMask);
        cover = new Color32[positions.Count];
        surface.SetTriangles(indices, 0);
        surface.RecalculateNormals();
        // Map the tangent basis to east and north, independent of the trail mask.
        var tangents = new Vector4[positions.Count];
        for (int i = 0; i < tangents.Length; i++) tangents[i] = new Vector4(1, 0, 0, -1);
        if (Rack?.Hills != null)
            // On a hill, east runs up or down the slope.
            for (int i = 0; i < tangents.Length; i++)
            {
                Vector3 up = Rack.Hills.Up(positions[i].x, positions[i].z), east = new Vector3(up.y, -up.x, 0).normalized;
                tangents[i] = new Vector4(east.x, east.y, 0, -1);
            }
        surface.tangents = tangents;
    }

    float SignedDistance(float x, float z)
    {
        if (Rack != null) return Rack.Distance(x, z);
        var p = new Vector2(x, z);
        float nearest = float.MaxValue;
        foreach (Vector2 plank in planks) nearest = Mathf.Min(nearest, (plank - p).sqrMagnitude);
        float distance = Mathf.Sqrt(nearest) - 1.3f;
        if (extent.x > 0)
        {
            Vector2 delta = p - clearing;
            var corner = new Vector2(Mathf.Abs(delta.x), Mathf.Abs(delta.y)) - extent + Vector2.one;
            distance = Mathf.Min(distance, Vector2.Max(corner, Vector2.zero).magnitude - 1);
        }
        if (!headland) return distance;
        const float west = ScenarioOneHeadlandGeometry.HeadlandX, east = ScenarioOneHeadlandGeometry.PathX;
        const float feeder = ScenarioOneHeadlandGeometry.FeederZ, radius = ScenarioOneHeadlandGeometry.Width * .5f;
        var vertical = new Vector2(west, Mathf.Clamp(z, ScenarioOneHeadlandGeometry.SouthZ, ScenarioOneHeadlandGeometry.NorthZ));
        var across = new Vector2(Mathf.Clamp(x, west, east), feeder);
        distance = Mathf.Min(distance, Mathf.Min((p - vertical).magnitude, (p - across).magnitude) - radius);
        float pad = Mathf.Min((p - new Vector2(west, feeder)).magnitude, (p - new Vector2(east, feeder)).magnitude);
        return Mathf.Min(distance, pad - ScenarioOneHeadlandGeometry.PadRadius);
    }

    float Rise(float x, float z, float distance)
    {
        // Keep the visual skin under the rack preview, with the path at
        // the authored twelve millimetres. The physical ground stays flat.
        float h = relief.GetPixelBilinear(x / 20, z / 20).r;
        float rise = Mathf.Clamp((h - .464f) * .085f, -.009f, .024f);
        return Mathf.Lerp(.012f, rise, Mathf.SmoothStep(0, 1, distance + .5f));
    }

    void AddGrid(Transform box, List<Vector3> vertices, List<Vector2> uv, List<int> triangles)
    {
        int cols = Mathf.RoundToInt(box.lossyScale.x * StepsPerMetre);
        int rows = Mathf.RoundToInt(box.lossyScale.z * StepsPerMetre);
        Vector3 bottom = box.position - .5f * box.lossyScale;
        float soil = box.position.y + .5f * box.lossyScale.y;
        for (int row = 0; row <= rows; row++)
        for (int col = 0; col <= cols; col++)
        {
            float x = bottom.x + col / (float)StepsPerMetre;
            float z = bottom.z + row / (float)StepsPerMetre;
            float distance = SignedDistance(x, z);
            float y = Rack != null ? Rack.Vertex(col, row) : soil + Rise(x, z, distance);
            int i = vertices.Count;
            vertices.Add(new Vector3(x, y, z));
            // The floor shader darkens the hollows of a rack floor by their height. On a hill the point's height is mostly
            // the hill's, so the bump goes along beside it: 3 and up means "a rack floor, and this is its bump plus 3".
            uv.Add(new Vector2(distance, Rack == null ? 0 : Rack.Hills == null ? 1 : 3 + Rack.Bump(col, row)));
            if (col == 0 || row == 0) continue;
            int left = i - 1, below = i - cols - 1, diagonal = below - 1;
            triangles.Add(diagonal); triangles.Add(left); triangles.Add(i);
            triangles.Add(diagonal); triangles.Add(i); triangles.Add(below);
            if ((row & 1) == 0 && (col & 1) == 0)
            {
                if (Rack != null) scatter.PlaceLitter(vertices[diagonal]);
                else scatter.Place(vertices[diagonal], vertices[left], vertices[below], vertices[i], distance);
            }
        }
    }

    void OnDestroy()
    {
        if (surface) Destroy(surface);
    }
}
