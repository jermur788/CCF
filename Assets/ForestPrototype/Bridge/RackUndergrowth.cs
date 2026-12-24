using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using Site = RackUndergrowthSites.Site;

// Draws the rack walk's gap plants and loose floor pieces in instanced batches.
// They have no GameObjects or colliders, so they never take an aim, stop a
// step or enter the mark lists.
public sealed class RackUndergrowth : MonoBehaviour
{
    // In the order of RackUndergrowthSites.Kind. Plants have a stem and a leaf
    // submesh; the loose pieces share one atlas, with a warmer tint for moss.
    public Mesh[] meshes;
    public Material stems, leaves, pieces, moss;

    const float PlantView = 30, PieceView = 13, SmallView = 7;
    const float PlantShadow = 11, PieceShadow = 8;
    // A sapling is drawn as far as it can be seen: from 14 m for a new seedling to 40 m for a tall one.
    const float SaplingView = 14, SaplingViewPerReach = 110, FurthestSapling = 40, ShadedReach = .09f;
    // Height from which a natural young tree darkens the litter at its foot. Smaller ones are too thin.
    const float ContactFrom = .6f;
    // Plants and saplings are grouped by patches of ground this wide. Those that cast a shadow are sent to Unity
    // patch by patch, so it can keep each patch out of the shadow maps it does not reach. On the bench, smaller
    // patches cost more in extra batches than they saved, and larger ones drew more shadows.
    const float PatchM = 10;
    const int BatchSize = 256;

    sealed class Batch
    {
        public readonly Matrix4x4[] matrices = new Matrix4x4[BatchSize];
        public readonly Vector4[] styles = new Vector4[BatchSize];
        public readonly Vector4[] rooms = new Vector4[BatchSize];   // A ball round each plant: middle and radius.
        public readonly MaterialPropertyBlock block = new();
        public int count, kind;
        public bool shadow;
    }

    // Batches kept from frame to frame, so that filling them again allocates nothing.
    sealed class Pool
    {
        public readonly List<Batch> batches = new();
        public int used;

        public Batch Next(int kind)
        {
            if (used == batches.Count) batches.Add(new Batch());
            var batch = batches[used++];
            batch.kind = kind;
            batch.count = 0;
            return batch;
        }

        public void Ready()
        {
            for (int i = 0; i < used; i++) batches[i].block.SetVectorArray(TreeData, batches[i].styles);
        }
    }

    static readonly int TreeData = Shader.PropertyToID("_TreeData");
    readonly List<Site>[] loose = new List<Site>[RackUndergrowthSites.Kinds];
    readonly Dictionary<(int kind, int x, int z), List<Site>> rooted = new();
    // The bark and leaves of the sapling models, loaded when the walk shows natural young trees.
    readonly (Mesh mesh, Material material)[][] saplings = new (Mesh, Material)[RackUndergrowthSites.Saplings][];
    // Everything near enough to draw, whichever way the player looks.
    readonly List<Batch> batches = new();
    int used;
    // What the last view needed of it: the plants in the picture, and those whose shadow can fall into it.
    readonly Pool seen = new(), shading = new();
    Matrix4x4 lastView;
    Vector3 lastCentre = Vector3.positiveInfinity;

    internal static void Plant(JObject snapshot, Rect area, RackRelief relief, List<RackUndergrowthSites.Trunk> trunks,
        bool matureStand, RackRegeneration report)
    {
        var view = Instantiate(Resources.Load<GameObject>("Woodland/RackUndergrowth")).GetComponent<RackUndergrowth>();
        float year = RackStand.Number(snapshot["stand"], "year");
        var cuts = new List<RackUndergrowthSites.Cut>();
        if (snapshot["stumps"] is JArray stumps)
            foreach (var item in stumps)
                cuts.Add(new RackUndergrowthSites.Cut(
                    new Vector3(RackStand.Number(item, "xM"), 0, RackStand.Number(item, "zM")),
                    RackStand.Number(item, "dbhCm"), year - RackStand.Number(item, "fellYear"),
                    item["speciesId"]?.Value<string>() == "sitka-spruce"));

        // Management sends the occupied rack and a buffer round it. Stop short
        // of that edge, where a crown could belong to a tree that was not sent.
        var rack = snapshot["rack"]["bounds"];
        float buffer = RackStand.Number(snapshot, "bufferM") - 4;
        var known = Rect.MinMaxRect(
            Mathf.Max(area.xMin, RackStand.Number(rack, "minXM") - buffer), Mathf.Max(area.yMin, RackStand.Number(rack, "minZM") - buffer),
            Mathf.Min(area.xMax, RackStand.Number(rack, "maxXM") + buffer), Mathf.Min(area.yMax, RackStand.Number(rack, "maxZM") + buffer));
        var crowns = new List<(Vector3, float)>();
        foreach (var trunk in trunks)
            if (trunk.living) crowns.Add((trunk.position, trunk.crown));

        string stand = RackStand.Text(snapshot["rack"], "areaId");
        // Logs first, so plants and loose pieces settle round them.
        RackFallenLogs.Lay(stand, known, relief, trunks, cuts, matureStand,
            new Vector2((RackStand.Number(rack, "minXM") + RackStand.Number(rack, "maxXM")) / 2,
                (RackStand.Number(rack, "minZM") + RackStand.Number(rack, "maxZM")) / 2));
        var canopy = new RackCanopy(known, crowns);
        var plants = RackUndergrowthSites.Understorey(stand, area, relief, canopy, trunks, cuts);
        // Where the engine reports bramble and bracken, they take the place of the decoration.
        var seedlings = new List<RackFloorCues.Seedling>();
        var young = new List<Site>();
        if (report != null)
        {
            seedlings = RackFloorCues.Seedlings(stand, area, relief, trunks, cuts, report);
            plants.RemoveAll(plant => RackFloorCues.Contradicts(plant, report));
            var reported = RackFloorCues.Undergrowth(stand, area, relief, trunks, cuts, seedlings, report);
            plants.AddRange(reported);
            young = seedlings.ConvertAll(seedling => RackFloorCues.Stand(seedling, relief));
            view.Show(young);
            foreach (var seedling in seedlings)
                if (seedling.height > ContactFrom) relief.SaplingBases.Add((new Vector3(seedling.position.x, 0, seedling.position.y), false));
            Debug.Log(FormattableString.Invariant($"CCF_RACK_REGENERATION cells={report.Cells.Count} cellM={report.CellM} ") +
                $"bands={report.Cells.Sum(c => c.Bands.Count(b => b.Represented))} remainders={report.Cells.Sum(c => c.Bands.Count(b => !b.Represented))} " +
                $"seedlings={seedlings.Count(s => !s.own)} natural={seedlings.Count(s => s.own)} bramble={reported.Count(s => s.kind == RackUndergrowthSites.Kind.BrambleArch)} " +
                $"bracken={reported.Count(s => s.kind != RackUndergrowthSites.Kind.BrambleArch)} unknown={report.Unknown} odd={report.Odd} layout={Layout(reported, young):X8}");
        }
        view.Show(plants);
        var loose = RackUndergrowthSites.Pieces(stand, known, relief, trunks, cuts);
        view.Show(loose);
        Debug.Log($"CCF_RACK_UNDERGROWTH plants={plants.Count} pieces={loose.Count} kinds={view.Counts()} layout={Layout(plants, loose):X8}");
        if (Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") != "1") return;
        foreach (var group in new[] { plants, young, loose })
        foreach (var site in group)
            Debug.Log(FormattableString.Invariant(
                $"CCF_RACK_UNDERGROWTH_SITE {site.kind} {site.position.x:F3} {site.position.y:F3} {site.position.z:F3} {site.scale:F3} track={relief.Distance(site.position.x, site.position.z) - site.Reach:F3} clear={canopy.Clearance(site.position.x, site.position.z):F2}"));
    }

    void Show(List<Site> added)
    {
        foreach (var site in added)
        {
            int kind = (int)site.kind, sapling = kind - RackUndergrowthSites.Kinds;
            if (kind >= RackUndergrowthSites.Plants && sapling < 0)
            {
                (loose[kind] ??= new List<Site>()).Add(site);
                continue;
            }
            var patch = (kind, Mathf.FloorToInt(site.position.x / PatchM), Mathf.FloorToInt(site.position.z / PatchM));
            if (!rooted.TryGetValue(patch, out var group)) rooted.Add(patch, group = new List<Site>());
            group.Add(site);
            if (sapling >= 0) saplings[sapling] ??= Array.ConvertAll(RackYoungForms.Prefab(site.kind.ToString()).parts,
                part => (part.GetComponent<MeshFilter>().sharedMesh, part.sharedMaterial));
        }
        lastCentre = Vector3.positiveInfinity;
    }

    string Counts()
    {
        var counts = new List<string>();
        for (int i = 0; i < RackUndergrowthSites.Kinds; i++) counts.Add((RackUndergrowthSites.Kind)i + ":" +
            (loose[i]?.Count ?? rooted.Where(patch => patch.Key.kind == i).Sum(patch => patch.Value.Count)));
        return string.Join(",", counts);
    }

    // The same stand and stems must give the same picture on every run.
    internal static uint Layout(params List<Site>[] groups)
    {
        uint hash = 2166136261;
        foreach (var group in groups)
        foreach (var site in group)
        {
            void Add(uint value) => hash = unchecked((hash ^ value) * 16777619);
            var matrix = site.Matrix;
            for (int k = 0; k < 16; k++) Add((uint)BitConverter.SingleToInt32Bits(matrix[k]));
            // Two kinds can share one place and size, so a matrix alone cannot tell them apart.
            Add((uint)site.kind);
            for (int k = 0; k < 4; k++) Add((uint)BitConverter.SingleToInt32Bits(site.style[k]));
        }
        return hash;
    }

    void OnEnable() => RenderPipelineManager.beginCameraRendering += Draw;
    void OnDisable() => RenderPipelineManager.beginCameraRendering -= Draw;

    void Refresh(Vector3 centre)
    {
        used = 0;
        for (int kind = 0; kind < loose.Length; kind++)
        {
            if (loose[kind] == null) continue;
            bool small = kind <= (int)RackUndergrowthSites.Kind.BarkFlakes;
            Fill(kind, loose[kind], centre, _ => small ? (SmallView, 0) : (PieceView, PieceShadow));
        }
        foreach (var patch in rooted)
            Fill(patch.Key.kind, patch.Value, centre, site => patch.Key.kind < RackUndergrowthSites.Plants ? (PlantView, PlantShadow) :
                (Mathf.Min(FurthestSapling, SaplingView + SaplingViewPerReach * site.Reach), site.Reach > ShadedReach ? PlantShadow : 0));
    }

    // The ball that holds the whole model, wherever the plant leans or turns.
    Bounds Room(int kind)
    {
        if (kind < RackUndergrowthSites.Kinds) return meshes[kind].bounds;
        var parts = saplings[kind - RackUndergrowthSites.Kinds];
        var room = parts[0].mesh.bounds;
        foreach (var (mesh, _) in parts) room.Encapsulate(mesh.bounds);
        return room;
    }

    // Unity draws a batch whole or not at all, and most plants near the player are behind them or off to
    // the side. Pass on only the plants in view, and separately those whose shadow can fall into it.
    void Choose(Camera eye)
    {
        var sight = new RackSight(eye, RenderSettings.sun);
        seen.used = shading.used = 0;
        Batch view = null;
        for (int i = 0; i < used; i++)
        {
            var batch = batches[i];
            Batch shade = null;
            for (int k = 0; k < batch.count; k++)
            {
                Vector4 room = batch.rooms[k];
                if (sight.Sees(room, room.w)) Pass(batch, k, seen, ref view);
                if (batch.shadow && sight.SeesShadow(room, room.w)) Pass(batch, k, shading, ref shade);
            }
        }
        seen.Ready();
        shading.Ready();
    }

    static void Pass(Batch from, int k, Pool pool, ref Batch to)
    {
        if (to == null || to.kind != from.kind || to.count == BatchSize) to = pool.Next(from.kind);
        to.matrices[to.count] = from.matrices[k];
        to.styles[to.count++] = from.styles[k];
    }

    void Fill(int kind, List<Site> group, Vector3 centre, Func<Site, (float view, float shade)> reach)
    {
        Batch near = null, far = null;
        var room = Room(kind);
        foreach (var site in group)
        {
            float distance = (site.position - centre).sqrMagnitude;
            var (view, shade) = reach(site);
            if (distance > view * view) continue;
            bool shadow = distance < shade * shade;
            Batch batch = shadow ? near : far;
            if (batch == null || batch.count == BatchSize)
            {
                batch = Next(kind, shadow);
                if (shadow) near = batch; else far = batch;
            }
            var matrix = site.Matrix;
            Vector4 ball = matrix.MultiplyPoint3x4(room.center);
            ball.w = room.extents.magnitude * site.scale * Mathf.Max(1, site.style.x);
            batch.matrices[batch.count] = matrix;
            batch.rooms[batch.count] = ball;
            batch.styles[batch.count++] = site.style;
        }
    }

    Batch Next(int kind, bool shadow)
    {
        if (used == batches.Count) batches.Add(new Batch());
        var batch = batches[used++];
        batch.kind = kind;
        batch.shadow = shadow;
        batch.count = 0;
        return batch;
    }

    void Draw(ScriptableRenderContext context, Camera eye)
    {
        if (eye.cameraType != CameraType.Game || !SystemInfo.supportsInstancing) return;
        Vector3 centre = eye.transform.position;
        if ((centre - lastCentre).sqrMagnitude > 1)
        {
            Refresh(centre);
            lastCentre = centre;
            lastView = default;
        }
        var view = eye.projectionMatrix * eye.worldToCameraMatrix;
        if (view != lastView)
        {
            Choose(eye);
            lastView = view;
        }
        Draw(eye, seen, ShadowCastingMode.Off);
        Draw(eye, shading, ShadowCastingMode.ShadowsOnly);
    }

    void Draw(Camera eye, Pool pool, ShadowCastingMode shadows)
    {
        for (int i = 0; i < pool.used; i++)
        {
            var batch = pool.batches[i];
            if (batch.kind < RackUndergrowthSites.Plants)
            {
                Draw(eye, batch, meshes[batch.kind], stems, 0, shadows);
                Draw(eye, batch, meshes[batch.kind], leaves, 1, shadows);
            }
            else if (batch.kind >= RackUndergrowthSites.Kinds)
                foreach (var (mesh, material) in saplings[batch.kind - RackUndergrowthSites.Kinds]) Draw(eye, batch, mesh, material, 0, shadows);
            else Draw(eye, batch, meshes[batch.kind], batch.kind >= (int)RackUndergrowthSites.Kind.MossBanked ? moss : pieces, 0, shadows);
        }
    }

    void Draw(Camera eye, Batch batch, Mesh mesh, Material material, int part, ShadowCastingMode shadows)
    {
        var draw = new RenderParams(material)
        {
            camera = eye,
            matProps = batch.block,
            receiveShadows = true,
            shadowCastingMode = shadows,
            lightProbeUsage = LightProbeUsage.Off,
            motionVectorMode = MotionVectorGenerationMode.Camera
        };
        Graphics.RenderMeshInstanced(draw, mesh, part, batch.matrices, batch.count);
    }
}
