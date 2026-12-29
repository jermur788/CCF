using System.Collections.Generic;
using System.Linq;
using UnityEditor;
using UnityEngine;

// Give the existing B11 dead stubs the same UV4 collar data as RackBranchMesh.
// The source FBXs stay intact and the player needs no readable copy of the bark.
internal sealed class RackDeadwoodImporter : AssetPostprocessor
{
    void OnPostprocessModel(GameObject model)
    {
        if (!assetPath.StartsWith("Assets/ForestPrototype/Art/SitkaVariationsB11/Models/") ||
            !assetPath.EndsWith(".fbx")) return;
        foreach (var part in model.GetComponentsInChildren<MeshFilter>(true))
            if (part.name == "Trunk") TagStubs(part.sharedMesh);
    }

    static void TagStubs(Mesh mesh)
    {
        // Slot 1 contains the lower stubs (below 10.09 model metres) and, on
        // BrokenTop, the shattered leader (above 14.93 m). Leave the latter untagged.
        if (mesh.subMeshCount < 2 || mesh.HasVertexAttribute(UnityEngine.Rendering.VertexAttribute.TexCoord3))
            return;
        var points = mesh.vertices;
        var faces = mesh.GetTriangles(1);
        var links = new Dictionary<Vector3, Vector3>();
        Vector3 Root(Vector3 p)
        {
            while (links.TryGetValue(p, out var next)) p = next;
            return p;
        }
        void Join(Vector3 a, Vector3 b)
        {
            a = Root(a);
            b = Root(b);
            if (!a.Equals(b)) links[a] = b;
        }

        // Join by position so UV seams and separately shaded caps stay together.
        for (int i = 0; i < faces.Length; i += 3)
        {
            Join(points[faces[i]], points[faces[i + 1]]);
            Join(points[faces[i]], points[faces[i + 2]]);
        }

        // The inner ring is at the stem end. Some small laterals are separate
        // tubes seated on a parent limb. Match their bases to that limb's surface.
        static float Radius(Vector3 p) => new Vector2(p.x, p.z).magnitude;
        var collars = new Dictionary<Vector3, Vector3>();
        foreach (var part in faces.Select(i => points[i]).Where(p => p.y < 12).Distinct().GroupBy(Root))
        {
            float inner = part.Min(Radius);
            var ring = part.Where(p => Radius(p) < inner + .035f).ToArray();
            collars[part.Key] = ring.Aggregate(Vector3.zero, (sum, p) => sum + p) / ring.Length;
        }

        foreach (var (part, collar) in collars)
        {
            if (Radius(collar) < .3f) continue;
            float nearest = .035f;
            Vector3 parent = part;
            for (int i = 0; i < faces.Length; i++)
            {
                Vector3 a = points[faces[i]], b = points[faces[i % 3 == 2 ? i - 2 : i + 1]];
                if (Root(a).Equals(Root(part))) continue;
                float distance = HandleUtility.DistancePointLine(collar, a, b);
                if (distance >= nearest) continue;
                nearest = distance;
                parent = a;
            }
            Join(part, parent);
        }

        var tags = new Vector2[points.Length];
        foreach (int i in faces)
            if (points[i].y < 12) tags[i] = new Vector2(collars[Root(points[i])].y, 1);
        mesh.uv4 = tags;
    }
}
