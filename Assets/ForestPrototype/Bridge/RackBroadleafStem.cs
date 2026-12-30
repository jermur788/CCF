using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Display only. Where the visible trunk of an oak, beech or defective Sitka stands.
// Swept and forked stems leave the soil pivot's axis, and thin young stems
// leave it by more than their own width, so a vertical capsule cannot follow
// them. The tree is aimed at and walked into through a collider made from its
// own visible trunk instead. A young oak's stem continues inside its Crown
// model (oak crowns carry their branches in a bark slot), so the crown's bark
// within reach is aimable too.
public sealed class RackBroadleafStem : MonoBehaviour
{
    // Centre of the main trunk's cross-section (model X and Z) by model height
    // in metres, measured from the bark when the model was imported. Kept as a
    // record of each form's lean; aiming uses the trunk itself.
    public AnimationCurve centreX, centreZ;

    // One GPU read per imported bark surface, shared by every tree of that form.
    internal static readonly Dictionary<(Mesh, int), (Vector3[] points, int[] indices)> surfaces = new();
    readonly List<Mesh> fitted = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache() => surfaces.Clear();

    // A collider on one part (Trunk or Crown) from the bark faces that start
    // below a model height, fitted to the stem as the shader draws them.
    MeshCollider Collider(string part, bool crown, float belowModelY)
    {
        var child = transform.Find(part);
        var filter = child ? child.GetComponent<MeshFilter>() : null;
        if (!filter || !filter.sharedMesh) return null;
        var renderer = filter.GetComponent<Renderer>();
        int slot = crown ? System.Array.FindIndex(renderer.sharedMaterials, m => m && m.name.EndsWith("Bark")) : 0;
        if (slot < 0) return null;
        var key = (filter.sharedMesh, slot);
        if (!surfaces.TryGetValue(key, out var source))
        {
            if (!SystemInfo.supportsAsyncGPUReadback) return null;
            try { source = RackPaintMarks.Read(filter.sharedMesh, slot); }
            catch (System.InvalidOperationException) { return null; }
            surfaces.Add(key, source);
        }

        var style = new MaterialPropertyBlock();
        renderer.GetPropertyBlock(style);
        float fit = style.GetVector("_TreeData").x;
        var points = new List<Vector3>();
        var faces = new List<int>();
        var used = new Dictionary<int, int>();
        int Use(int index)
        {
            if (used.TryGetValue(index, out int at)) return at;
            used.Add(index, points.Count);
            points.Add(RackPaintMarks.FitStem(source.points[index], fit));
            return points.Count - 1;
        }
        var indices = source.indices;
        for (int i = 0; i < indices.Length; i += 3)
        {
            if (Mathf.Min(source.points[indices[i]].y, source.points[indices[i + 1]].y, source.points[indices[i + 2]].y) > belowModelY)
                continue;
            faces.Add(Use(indices[i]));
            faces.Add(Use(indices[i + 1]));
            faces.Add(Use(indices[i + 2]));
        }
        if (faces.Count == 0) return null;
        var mesh = new Mesh { name = "Aimed " + part, indexFormat = IndexFormat.UInt32 };
        mesh.SetVertices(points);
        mesh.SetTriangles(faces, 0);
        fitted.Add(mesh);
        // On a GameObject with a MeshFilter, a new MeshCollider first tries to
        // cook that unreadable imported mesh and logs an error. A plain child
        // in the same place takes only the fitted mesh.
        var holder = new GameObject("Aimed " + part) { layer = child.gameObject.layer };
        holder.transform.SetParent(child, false);
        var collider = holder.AddComponent<MeshCollider>();
        collider.sharedMesh = mesh;
        return collider;
    }

    // Call after WoodlandSpruce.Fit. The whole visible trunk, or null where it
    // cannot be read back from the GPU.
    public MeshCollider TrunkCollider() => Collider("Trunk", false, float.PositiveInfinity);

    // Call after WoodlandSpruce.Fit. The crown's bark up to a height above the
    // soil (in the parent's space), or null if the crown has no bark there.
    public MeshCollider BranchCollider(float reach) => Collider("Crown", true, reach / transform.localScale.y);

    // A swept Sitka's dead branches are fitted to this tree alone.
    internal Mesh CopyForFit(Mesh source)
    {
        var copy = Instantiate(source);
        fitted.Add(copy);
        return copy;
    }

    void OnDestroy()
    {
        foreach (var mesh in fitted)
        {
            if (Application.isPlaying) Destroy(mesh);
            else DestroyImmediate(mesh);
        }
    }
}
