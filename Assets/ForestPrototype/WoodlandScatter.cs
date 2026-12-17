using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Batch tiny, non-interactive props by mesh. The seed belongs to this visual
// layer only. No Unity random state or forest simulation stream is consumed.
internal sealed class WoodlandScatter
{
    readonly System.Random random = new System.Random(71203);
    readonly Mesh[] meshes;
    readonly List<Matrix4x4>[] all, nearby;
    RenderParams draw;
    Vector3 lastCentre = Vector3.positiveInfinity;

    public WoodlandScatter(Mesh[] meshes, Material material)
    {
        this.meshes = meshes;
        all = new List<Matrix4x4>[meshes.Length];
        nearby = new List<Matrix4x4>[meshes.Length];
        for (int i = 0; i < meshes.Length; i++)
        {
            all[i] = new List<Matrix4x4>();
            nearby[i] = new List<Matrix4x4>(256);
        }
        draw = new RenderParams(material)
        {
            receiveShadows = true,
            shadowCastingMode = ShadowCastingMode.On,
            lightProbeUsage = LightProbeUsage.Off,
            motionVectorMode = MotionVectorGenerationMode.Camera
        };
    }

    float Unit() => (float)random.NextDouble();

    const int FirstCushion = 8;
    public static int MossMesh(HabitatVegetationSite site) => FirstCushion + (site.CellIndex + site.Plant) % 3;

    public void ClearMoss()
    {
        for (int i = FirstCushion; i < all.Length; i++) all[i].Clear();
        lastCentre = Vector3.positiveInfinity;
    }

    public float AddMoss(HabitatVegetationSite site, Vector3 centre, float verge)
    {
        int mesh = MossMesh(site);
        float size = site.Size * Mathf.Lerp(.40f, 1.02f, Mathf.SmoothStep(0, 1, verge + .65f));
        centre.y -= size * .008f;
        all[mesh].Add(Matrix4x4.TRS(centre, Quaternion.Euler(0, site.Angle * Mathf.Rad2Deg, 0),
            new Vector3(size, size * .86f, size)));
        return size;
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
        if (choice < 25) mesh = random.Next(3);            // cones
        else if (choice < 69) mesh = 3 + random.Next(3);   // twigs
        else if (choice < 72) mesh = 6;                    // litter
        else if (choice < 75) mesh = 7;                    // fallen branch
        else return;

        float yaw = 360f * Unit();
        float size = .78f + .56f * Unit();
        if (verge < -.45f && (mesh >= 6 || Unit() > .1f)) return;
        if (mesh >= 6 && verge < .12f) return;
        if (mesh == 6)
        {
            // Sink the flat rim of the litter clump into the needle bed.
            size *= .74f;
            point.y -= .008f;
        }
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
            List<Matrix4x4> batch = nearby[i];
            if (refresh)
            {
                batch.Clear();
                float radius = i < 6 ? 10f : 17f;
                foreach (var matrix in all[i])
                    if ((matrix.GetPosition() - centre).sqrMagnitude < radius * radius)
                        batch.Add(matrix);
            }
            // Each non-uniform instance carries both its matrix and inverse.
            const int limit = 500;
            for (int start = 0; start < batch.Count; start += limit)
                Graphics.RenderMeshInstanced(draw, meshes[i], 0, batch, Mathf.Min(limit, batch.Count - start), start);
        }
        if (refresh) lastCentre = centre;
    }
}
