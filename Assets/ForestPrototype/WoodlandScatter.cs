using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Batch tiny, non-interactive props by mesh. The seed belongs to this visual
// layer only. No Unity random state or forest simulation stream is consumed.
internal sealed class WoodlandScatter
{
    readonly System.Random random = new System.Random(71203);
    readonly Mesh[] meshes;
    readonly RackRelief rack;
    readonly RackFloorLayer layer;
    readonly RackFloorDetails details;
    readonly System.Random decoration = new(48931);
    readonly int oak, beech, shoots, blades;
    readonly Material scatterMaterial, cushionMaterial;
    bool report;
    readonly List<Matrix4x4>[] all, nearby;
    RenderParams draw;
    Vector3 lastCentre = Vector3.positiveInfinity;

    public WoodlandScatter(Mesh[] meshes, Material material, RackRelief rack, RackFloorLayer layer = null,
        Material cushion = null)
    {
        this.layer = layer;
        cushionMaterial = cushion;
        scatterMaterial = material;
        if (layer != null)
        {
            details = new RackFloorDetails(material);
            oak = meshes.Length;
            beech = oak + RackFloorDetails.Layouts;
            shoots = beech + RackFloorDetails.Layouts;
            blades = shoots + 1;
            System.Array.Resize(ref meshes, blades + 1);
            details.OakGroups.CopyTo(meshes, oak);
            details.BeechGroups.CopyTo(meshes, beech);
            meshes[shoots] = details.Shoots;
            meshes[blades] = details.Blades;
        }
        this.meshes = meshes;
        this.rack = rack;
        report = rack != null && System.Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";
        all = new List<Matrix4x4>[meshes.Length];
        nearby = new List<Matrix4x4>[meshes.Length];
        for (int i = 0; i < meshes.Length; i++)
        {
            all[i] = new List<Matrix4x4>();
            nearby[i] = new List<Matrix4x4>(256);
        }
        if (layer != null) PlantEdges();
        draw = new RenderParams(material)
        {
            receiveShadows = true,
            shadowCastingMode = ShadowCastingMode.On,
            lightProbeUsage = LightProbeUsage.Off,
            motionVectorMode = MotionVectorGenerationMode.Camera
        };
    }

    void PlantEdges()
    {
        var seed = new System.Random(71259);
        float Pick() => (float)seed.NextDouble();
        foreach (var (centre, reach) in rack.Fronds)
        {
            float turn = Pick() * Mathf.PI * 2;
            int count = 3 + seed.Next(7);
            for (int i = 0; i < count; i++)
            {
                float angle = turn + 2.4f * Pick();
                float radius = reach * (.32f + .7f * Pick());
                float x = centre.x + radius * Mathf.Cos(angle), z = centre.z + radius * Mathf.Sin(angle);
                if (rack.Distance(x, z) > .25f) Seat(blades, x, z, Pick() * 360, .48f + Pick() * .66f);
            }
        }
    }

    public void Dispose() => details?.Dispose();

    float Unit() => (float)random.NextDouble();

    const int FirstCushion = 8;
    public static int MossMesh(HabitatVegetationSite site) => FirstCushion + (site.CellIndex + site.Plant) % 3;

    public void ClearMoss()
    {
        for (int i = FirstCushion; i < FirstCushion + 3; i++) all[i].Clear();
        lastCentre = Vector3.positiveInfinity;
    }

    public float AddMoss(HabitatVegetationSite site, Vector3 centre, float verge)
    {
        int mesh = MossMesh(site);
        float size = site.Size * Mathf.Lerp(.40f, 1.02f, Mathf.SmoothStep(0, 1, verge + .65f));
        if (rack != null)
        {
            Seat(mesh, centre.x, centre.z, site.Angle * Mathf.Rad2Deg, size);
            return size;
        }
        centre.y -= size * .008f;
        all[mesh].Add(Matrix4x4.TRS(centre, Quaternion.Euler(0, site.Angle * Mathf.Rad2Deg, 0),
            new Vector3(size, size * .86f, size)));
        return size;
    }

    // One jittered seed per two grid steps, with drift clusters rather than
    // equally spaced singles. Leave small pressed sticks between the wheels.
    public void PlaceLitter(Vector3 origin)
    {
        float step = 1f / WoodlandFloor.StepsPerMetre;
        float x = origin.x + (2 * Unit() - 1) * step;
        float z = origin.z + (2 * Unit() - 1) * step;
        float distance = rack.Distance(x, z);
        float shelter = rack.Shelter(x, z);
        float drift = Mathf.PerlinNoise(74 + x * .49f, 19 + z * .49f) + .28f * (shelter - .36f);
        float yaw = 360 * Unit();
        if (layer != null) Dress(x, z, distance, drift, yaw);
        if (distance > -.25f && Unit() < .10f + .38f * shelter)
            Seat(random.Next(3), x, z, yaw, .83f + Unit() * .52f);

        if (Unit() > drift + .16f) return;
        bool branch = distance > -.35f && Unit() < .09f;
        if (branch) Seat(7, x, z, yaw, .36f + .56f * Unit());
        // A drift is a handful of real sticks and broken ends. The opaque
        // rim on the flat litter mesh would cut a hard outline across moss.
        if (drift > .66f && Mathf.Abs(distance + .68f) > .3f)
        {
            Seat(7, x, z, yaw, drift * .24f);
            if (drift > .74f) Seat(7, x + Unit() * .22f, z - Unit() * .16f, yaw + Unit() * 95, drift * .16f);
        }
        int count = branch || drift > .66f ? 5 : 1;
        for (int i = 0; i < count; i++)
        {
            float px = x + (Unit() - .5f) * .63f;
            float pz = z + (Unit() - .5f) * .63f;
            float wheel = Mathf.Abs(rack.Distance(px, pz) + .68f);
            if (wheel < .35f && Unit() < .82f * RackFloorLayer.Pressure(px, pz)) continue;
            Seat(3 + random.Next(3), px, pz, yaw + (Unit() - .5f) * 112, .85f + .75f * Unit());
        }
    }

    // The original scatter stream stays independent of these extra drifts.
    void Dress(float x, float z, float distance, float drift, float yaw)
    {
        if (distance < .06f) return;
        Color32 mix = layer.At(x, z);
        float Pick() => (float)decoration.NextDouble();
        float cover = mix.b / 255f;
        int leaves = Mathf.RoundToInt(Mathf.Max(mix.r, mix.g) / 255f * (1 - .72f * cover) * (2 + 5 * drift));
        if (details.Leaves)
            for (int i = 0; i < leaves; i++)
            {
                int first = Pick() * (mix.r + mix.g) < mix.r ? oak : beech;
                float px = x + Pick() * .55f - .275f, pz = z + Pick() * .55f - .275f;
                // Split one draw into a layout and a full turn within that layout.
                // This preserves the sequence for the next drift, shoots and sticks.
                double turns = decoration.NextDouble() * RackFloorDetails.Layouts;
                int layout = (int)turns;
                float angle = (float)(turns - layout) * 360;
                Seat(first + layout, px, pz, angle, .61f + Pick() * .79f);
            }
        if (cover > .56f)
        {
            int count = 2 + Mathf.RoundToInt(cover * 6);
            for (int i = 0; i < count; i++)
                Seat(shoots, x + Pick() * .44f - .22f, z + Pick() * .44f - .22f, Pick() * 360, .55f + Pick());
        }
        if (distance > .4f && drift > .58f && Pick() < .43f)
        {
            // Crossed forks buried at the ends, with fine twigs across them.
            for (int i = 0; i < 8; i++)
                Seat(i < 2 ? 7 : 3 + i % 3, x + Pick() * .55f - .275f, z + Pick() * .4f - .2f,
                    yaw + Pick() * 122 - 61, i < 2 ? .42f + .48f * Pick() : 1 + Pick());
        }
    }

    // Sample a secant across the footprint, so a long stick crossing a
    // triangle edge doesn't continue along the first triangle's slope.
    void Seat(int mesh, float x, float z, float yaw, float size)
    {
        if (!rack.Contains(x, z)) return;
        Vector3 half = meshes[mesh].bounds.extents * size;
        float radius = Mathf.Max(half.x, half.z);
        float height = rack.Height(x, z);
        float dx = rack.Height(x + radius, z) - rack.Height(x - radius, z);
        float dz = rack.Height(x, z + radius) - rack.Height(x, z - radius);
        var normal = new Vector3(-dx, 2 * radius, -dz).normalized;
        Quaternion slope = Quaternion.FromToRotation(Vector3.up, normal);
        float sink = details != null && mesh >= oak ? 0 : mesh switch
        {
            7 => .007f,
            >= FirstCushion => .024f,
            _ => .001f
        };
        // On a crest, bring the long axis down to the lower of the
        // centre and the chord between the two ends of the stick.
        if (mesh is >= 3 and <= 5 or 7)
        {
            Vector3 end = Quaternion.Euler(0, yaw, 0) * Vector3.right * half.x;
            float chord = .5f * (rack.Height(x + end.x, z + end.z) + rack.Height(x - end.x, z - end.z));
            height = Mathf.Min(height, chord);
        }
        var point = new Vector3(x, height - sink * size, z);
        var scale = Vector3.one * size;
        if (layer != null && mesh >= FirstCushion && mesh < oak) scale.y *= .7f;
        if (mesh >= 3 && mesh <= 5) scale.y *= 1.45f;
        // Squash the broken branch pieces into short, wide bark flakes.
        if (mesh == 7 && size < .3f) scale.z *= 2.4f;
        all[mesh].Add(Matrix4x4.TRS(point, slope * Quaternion.Euler(0, yaw, 0), scale));
    }

    public void Place(Vector3 origin, Vector3 north, Vector3 east, Vector3 opposite, float verge)
    {
        // Match the exact diagonal and slope of the two rendered soil triangles.
        float x = Unit(), z = Unit();
        Vector3 u = x > z ? east - origin : opposite - north;
        Vector3 v = x > z ? opposite - east : north - origin;
        Vector3 point = origin + u * x + v * z;
        int choice = random.Next(100);
        int mesh;
        // Leave the flat-edged atlas mound (slot 6) out of the scatter.
        if (choice < 25) mesh = random.Next(3);            // cones
        else if (choice < 69) mesh = 3 + random.Next(3);   // twigs
        else if (choice < 72) mesh = 7;                    // fallen branch
        else return;

        float yaw = 360f * Unit();
        // Vary the length of the single one-metre branch more than
        // the three measured cones and twigs.
        float size = mesh == 7 ? .30f + .55f * Unit() : .78f + .56f * Unit();
        if (verge < -.45f && (mesh >= 6 || Unit() > .1f)) return;
        if (mesh >= 6 && verge < .12f) return;
        Quaternion slope = Quaternion.FromToRotation(Vector3.up, Vector3.Cross(v, u).normalized);
        all[mesh].Add(Matrix4x4.TRS(point, slope * Quaternion.Euler(0, yaw, 0), Vector3.one * size));
    }

    public void Draw(Camera eye)
    {
        if (!SystemInfo.supportsInstancing) return;
        Vector3 centre = eye.transform.position;
        bool refresh = (centre - lastCentre).sqrMagnitude > 1f;
        draw.camera = eye;
        for (int i = 0; i < meshes.Length; i++)
        {
            bool fine = details != null && i >= oak;
            bool leaf = fine && i < shoots;
            if (leaf && !details.Leaves) continue;
            draw.material = !fine ? scatterMaterial : leaf ? details.Leaves : details.Upright;
            // Only the rack supplies a floor-matched surface for the three mounds.
            if (cushionMaterial && i >= FirstCushion && i < FirstCushion + 3) draw.material = cushionMaterial;
            List<Matrix4x4> batch = nearby[i];
            if (refresh)
            {
                batch.Clear();
                // Small litter disappears into the needle texture at a distance.
                // Keep the larger branches and cushions visible farther out.
                float radius = i < 6 ? 10f : 17f;
                if (rack != null) radius = i < 6 ? 7f : 13f;
                if (fine) radius = i == shoots ? 5f : 8f;
                foreach (var matrix in all[i])
                    if ((matrix.GetPosition() - centre).sqrMagnitude < radius * radius)
                    {
                        if (!fine) batch.Add(matrix);
                        else
                        {
                            float t = Vector3.Distance(matrix.GetPosition(), centre) / radius;
                            float fade = Mathf.SmoothStep(1, 0, (t - .7f) / .3f);
                            batch.Add(matrix * Matrix4x4.Scale(Vector3.one * Mathf.Max(.01f, fade)));
                        }
                    }
            }
            // Skip shadow-caster draws for tiny litter. It still receives canopy shade.
            draw.shadowCastingMode = rack != null && (i < 6 || fine) ? ShadowCastingMode.Off : ShadowCastingMode.On;
            // Each non-uniform instance carries both its matrix and inverse.
            const int limit = 500;
            for (int start = 0; start < batch.Count; start += limit)
                Graphics.RenderMeshInstanced(draw, meshes[i], 0, batch, Mathf.Min(limit, batch.Count - start), start);
        }
        if (report && eye.isActiveAndEnabled)
        {
            int aboveGround = 0;
            uint layout = 2166136261;
            foreach (var group in all)
            foreach (var matrix in group)
            {
                Vector3 p = matrix.GetPosition();
                if (p.y > rack.Height(p.x, p.z)) aboveGround++;
                // Compare placement, scale and orientation across player runs.
                for (int k = 0; k < 16; k++)
                    layout = unchecked((layout ^ (uint)System.BitConverter.SingleToInt32Bits(matrix[k])) * 16777619);
            }
            string counts = string.Join(",", System.Array.ConvertAll(nearby, group => group.Count));
            Debug.Log($"CCF_RACK_INSTANCED counts={counts} elevatedPivots={aboveGround} layout={layout:X8}");
            report = false;
        }
        if (refresh) lastCentre = centre;
    }
}
