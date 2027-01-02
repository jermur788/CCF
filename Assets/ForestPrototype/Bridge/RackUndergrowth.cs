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
    // In the order of RackUndergrowthSites.Kind. Each clump uses one cutout surface.
    public Mesh[] meshes;
    public Material fronds, hedgerow, pieces, moss;

    internal Material PlantMaterial(int kind) =>
        RackUndergrowthSites.IsBramble((RackUndergrowthSites.Kind)kind) ? hedgerow : fronds;
    Material ringCover;
    internal bool ShowRingCover { get; set; }

    const float PlantView = 30, PieceView = 13, SmallView = 7;
    const float PlantShadow = 11, PieceShadow = 8;
    // A sapling is drawn as far as it can be seen: from 14 m for a new seedling to 40 m for a tall one.
    const float SaplingView = 14, SaplingViewPerReach = 110, FurthestSapling = 40, ShadedReach = .09f;
    // Height from which a natural young tree darkens the litter at its foot. Smaller ones are too thin.
    const float ContactFrom = .6f;
    // Understorey trees are drawn to the end of any rack. Small flora shrinks away over the last part of its
    // view, so that nothing pops: the flowering bluebell is gone by 30 m, the others a little later.
    const float UnderstoreyView = 90, UnderstoreyShadow = 24, BluebellView = 30, LowFloraView = 34, FloraView = 42, FadeShare = .3f;
    const float NutView = 7;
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
    // Then those of the mixed-woodland plants, which come the same way.
    readonly (Mesh mesh, Material material)[][] own = new (Mesh, Material)[RackUndergrowthSites.Own][];
    // Everything near enough to draw, whichever way the player looks.
    readonly List<Batch> batches = new();
    int used;
    // What the last view needed of it: the plants in the picture, and those whose shadow can fall into it.
    readonly Pool seen = new(), shading = new();
    Matrix4x4 lastView;
    // How far below a plant its shadow can still land (RackSight).
    float shadowDrop = RackSight.Drop;
    Vector3 lastCentre = Vector3.positiveInfinity;

    internal static RackUndergrowth Plant(JObject snapshot, Rect area, RackRelief relief, List<RackUndergrowthSites.Trunk> trunks,
        bool matureStand, RackRegeneration report, bool mixedWood = false, float? gate = null,
        IReadOnlyList<RackMapSummary> maps = null, Material cushion = null, Vector2? waymark = null)
    {
        var view = Instantiate(Resources.Load<GameObject>("Woodland/RackUndergrowth")).GetComponent<RackUndergrowth>();
        if (cushion) view.moss = cushion;
        if (view.logFrames) view.auditMaps = maps;
        var cuts = RackStumps.Cuts(snapshot);
        if (relief.Hills != null) view.shadowDrop += relief.Hills.Highest - relief.Hills.Lowest;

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
        var walked = Rect.MinMaxRect(RackStand.Number(rack, "minXM"), RackStand.Number(rack, "minZM"),
            RackStand.Number(rack, "maxXM"), RackStand.Number(rack, "maxZM"));
        var line = mixedWood ? new RackSightline(relief, walked, gate) : null;
        // Logs and brash first, so plants and loose pieces settle round them.
        RackFallenLogs.Lay(stand, known, relief, trunks, cuts, matureStand, walked.center, line);
        if (mixedWood) RackHarvestDressing.Lay(stand, known, relief, line, trunks, cuts, walked.center);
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
                $"seedlings={seedlings.Count(s => !s.own)} natural={seedlings.Count(s => s.own)} bramble={reported.Count(s => RackUndergrowthSites.IsBramble(s.kind))} " +
                $"bracken={reported.Count(s => !RackUndergrowthSites.IsBramble(s.kind))} unknown={report.Unknown} odd={report.Odd} layout={Layout(reported, young):X8}");
        }
        foreach (var plant in plants)
            relief.Fronds.Add((plant.position, Mathf.Min(plant.Reach, .68f)));
        // Leave the recorded cover, saplings and the rest of the layout intact.
        // Only omit frond clumps rooted in the small working space at the stake.
        view.Show(plants, waymark);
        if (mixedWood)
        {
            var trees = RackMixedFlora.Trees(stand, known, relief, line, canopy, trunks, cuts);
            var taken = new List<Site>(plants);
            taken.AddRange(young);
            taken.AddRange(trees);
            var flowers = RackMixedFlora.Flowers(stand, known, relief, line, canopy, trunks, cuts, taken,
                report != null && report.Cells.Any(cell => cell.Bracken != null));
            view.Show(trees);
            view.Show(flowers);
            Debug.Log($"CCF_RACK_MIXED_FLORA display only: " + string.Join(" ", trees.Concat(flowers).GroupBy(site => site.kind).OrderBy(kind => kind.Key)
                .Select(kind => kind.Key + "=" + kind.Count())) + $" layout={Layout(trees, flowers):X8}");
            if (Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1")
                foreach (var site in trees.Concat(flowers))
                    Debug.Log(FormattableString.Invariant($"CCF_RACK_MIXED_SITE {site.kind} {site.position.x:F2} {site.position.y:F3} {site.position.z:F2} {site.scale:F2}"));
        }
        var loose = RackUndergrowthSites.Pieces(stand, known, relief, trunks, cuts);
        view.Show(loose);
        Debug.Log($"CCF_RACK_UNDERGROWTH plants={plants.Count} pieces={loose.Count} kinds={view.Counts()} layout={Layout(plants, loose):X8}");
        if (!view.logFrames) return view;
        foreach (var group in new[] { plants, young, loose })
        foreach (var site in group)
            Debug.Log(FormattableString.Invariant(
                $"CCF_RACK_UNDERGROWTH_SITE {site.kind} {site.position.x:F3} {site.position.y:F3} {site.position.z:F3} {site.scale:F3} track={relief.Distance(site.position.x, site.position.z) - site.TrackReach:F3} clear={canopy.Clearance(site.position.x, site.position.z):F2}"));
        return view;
    }

    // Include small saplings with no contact shadow or collider when placing the walker.
    internal IEnumerable<Vector2> YoungTreePositions() => rooted
        .Where(pair => pair.Key.kind >= (int)RackUndergrowthSites.Kind.SitkaSapling &&
            pair.Key.kind <= (int)RackUndergrowthSites.Kind.Rowan)
        .SelectMany(pair => pair.Value).Select(site => new Vector2(site.position.x, site.position.z));

    void Show(List<Site> added, Vector2? waymark = null)
    {
        foreach (var site in added)
        {
            if (waymark is Vector2 pin && Vector2.Distance(pin, new Vector2(site.position.x, site.position.z)) < .8f)
                continue;
            int kind = (int)site.kind, model = kind - RackUndergrowthSites.Kinds;
            if (kind >= RackUndergrowthSites.Plants && model < 0)
            {
                (loose[kind] ??= new List<Site>()).Add(site);
                continue;
            }
            var patch = (kind, Mathf.FloorToInt(site.position.x / PatchM), Mathf.FloorToInt(site.position.z / PatchM));
            if (!rooted.TryGetValue(patch, out var group)) rooted.Add(patch, group = new List<Site>());
            group.Add(site);
            if (model >= 0) own[model] ??= Load(site.kind);
        }
        lastCentre = Vector3.positiveInfinity;
    }

    // The bark and leaf surfaces of a kind that has a prefab of its own.
    static (Mesh, Material)[] Load(RackUndergrowthSites.Kind kind)
    {
        bool sapling = (int)kind < RackUndergrowthSites.Kinds + RackUndergrowthSites.Saplings;
        var parts = sapling ? RackYoungForms.Prefab(kind.ToString()).parts
            : Resources.Load<GameObject>("MixedWoodland/" + kind).GetComponentsInChildren<Renderer>();
        return parts.SelectMany(part => part.sharedMaterials.Select(material => (part.GetComponent<MeshFilter>().sharedMesh, material))).ToArray();
    }

    // How far a kind with its own prefab is seen, how far it casts a shadow, and how much of the view it fades over.
    static (float view, float shade, float fade) Range(Site site)
    {
        switch (site.kind)
        {
            case RackUndergrowthSites.Kind.Hazel or RackUndergrowthSites.Kind.Holly or RackUndergrowthSites.Kind.Rowan:
                return (UnderstoreyView, UnderstoreyShadow, 0);
            case RackUndergrowthSites.Kind.Bluebell: return (BluebellView, PieceShadow, FadeShare);
            case RackUndergrowthSites.Kind.Sorrel or RackUndergrowthSites.Kind.HardFern: return (LowFloraView, PieceShadow, FadeShare);
            case RackUndergrowthSites.Kind.BucklerFern or RackUndergrowthSites.Kind.Heather or RackUndergrowthSites.Kind.Bilberry:
                return (FloraView, PlantShadow, FadeShare);
            default:
                if (site.kind >= RackUndergrowthSites.Kind.Acorns) return (NutView, 0, 0);
                return (Mathf.Min(FurthestSapling, SaplingView + SaplingViewPerReach * site.Reach), site.Reach > ShadedReach ? PlantShadow : 0, 0);
        }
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
            Fill(kind, loose[kind], centre, _ => small ? (SmallView, 0, 0) : (PieceView, PieceShadow, 0));
        }
        foreach (var patch in rooted)
            Fill(patch.Key.kind, patch.Value, centre, site => patch.Key.kind < RackUndergrowthSites.Plants ? (PlantView, PlantShadow, FadeShare) : Range(site));
    }

    // The ball that holds the whole model, wherever the plant leans or turns.
    Bounds Room(int kind)
    {
        if (kind < RackUndergrowthSites.Kinds) return meshes[kind].bounds;
        var parts = own[kind - RackUndergrowthSites.Kinds];
        var room = parts[0].mesh.bounds;
        foreach (var (mesh, _) in parts) room.Encapsulate(mesh.bounds);
        return room;
    }

    // Unity draws a batch whole or not at all, and most plants near the player are behind them or off to
    // the side. Pass on only the plants in view, and separately those whose shadow can fall into it.
    void Choose(Camera eye)
    {
        var sight = new RackSight(eye, RenderSettings.sun, shadowDrop);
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

    void Fill(int kind, List<Site> group, Vector3 centre, Func<Site, (float view, float shade, float fade)> reach)
    {
        Batch near = null, far = null;
        var room = Room(kind);
        foreach (var site in group)
        {
            float distance = (site.position - centre).sqrMagnitude;
            var (view, shade, fade) = reach(site);
            if (distance > view * view) continue;
            bool shadow = distance < shade * shade;
            Batch batch = shadow ? near : far;
            if (batch == null || batch.count == BatchSize)
            {
                batch = Next(kind, shadow);
                if (shadow) near = batch; else far = batch;
            }
            var matrix = site.Matrix;
            if (fade > 0) matrix *= Matrix4x4.Scale(Vector3.one * Shrink(Mathf.Sqrt(distance) / view, fade));
            Vector4 ball = matrix.MultiplyPoint3x4(room.center);
            ball.w = room.extents.magnitude * site.scale * Mathf.Max(1, site.style.x);
            batch.matrices[batch.count] = matrix;
            batch.rooms[batch.count] = ball;
            batch.styles[batch.count++] = site.style;
        }
    }

    // Full size until the last `fade` of the view, then down to nothing at its end.
    internal static float Shrink(float share, float fade) => Mathf.SmoothStep(1, 0, (share - 1 + fade) / fade);

    Batch Next(int kind, bool shadow)
    {
        if (used == batches.Count) batches.Add(new Batch());
        var batch = batches[used++];
        batch.kind = kind;
        batch.shadow = shadow;
        batch.count = 0;
        return batch;
    }

    readonly bool logFrames = Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";

    IReadOnlyList<RackMapSummary> auditMaps;

    // Count instances once, before the bark/leaf passes and without shadow copies.
    static int YoungTrees(List<Batch> source, int count, RackMapSummary map = null)
    {
        int total = 0;
        for (int i = 0; i < count; i++)
        {
            int model = source[i].kind - RackUndergrowthSites.Kinds;
            if (model < 0 || model >= RackUndergrowthSites.Saplings) continue;
            if (map == null) total += source[i].count;
            else for (int j = 0; j < source[i].count; j++)
            {
                var plant = source[i].matrices[j];
                if (map.Contains(new Vector2(plant.m03, plant.m23))) total++;
            }
        }
        return total;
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
        if (logFrames && eye == Camera.main)
        {
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_SEEDLING_VIEW {0} {1}",
                YoungTrees(batches, used), YoungTrees(seen.batches, seen.used));
            if (auditMaps != null)
                foreach (var map in auditMaps)
                    Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_SEEDLING_RACK {0} {1} {2}",
                        map.Rack + 1, YoungTrees(batches, used, map), YoungTrees(seen.batches, seen.used, map));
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
                Draw(eye, batch, meshes[batch.kind], PlantMaterial(batch.kind), 0, shadows);
                // Only low bracken, ferns and bramble. Never tag saplings, trunks,
                // or shadow casters. Reuse the visible instances and their transforms.
                if (ShowRingCover && shadows == ShadowCastingMode.Off)
                {
                    if (!ringCover) ringCover = Resources.Load<Material>("RackRingCoverInk");
                    Draw(eye, batch, meshes[batch.kind], ringCover, 0, shadows);
                }
            }
            else if (batch.kind >= RackUndergrowthSites.Kinds)
                DrawOwn(eye, batch, shadows);
            else Draw(eye, batch, meshes[batch.kind], batch.kind >= (int)RackUndergrowthSites.Kind.MossBanked ? moss : pieces, 0, shadows);
        }
    }

    // The surfaces of one model are in the order of its meshes' own parts.
    void DrawOwn(Camera eye, Batch batch, ShadowCastingMode shadows)
    {
        Mesh last = null;
        int part = 0;
        foreach (var (mesh, material) in own[batch.kind - RackUndergrowthSites.Kinds])
        {
            part = mesh == last ? part + 1 : 0;
            last = mesh;
            Draw(eye, batch, mesh, material, part, shadows);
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
