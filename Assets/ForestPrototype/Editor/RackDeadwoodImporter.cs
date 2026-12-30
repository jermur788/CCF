using System.Collections.Generic;
using System.Linq;
using UnityEditor;
using UnityEngine;

// A fixed stub scales with the crown, not with the diameter of a dead limb.
// Keep the original FBXs intact and let the walk fit all lower wood in metres.
internal sealed class RackDeadwoodImporter : AssetPostprocessor
{
    const string Art = "Assets/ForestPrototype/Art/";

    public override uint GetVersion() => 2;

    void OnPostprocessModel(GameObject model)
    {
        bool coarse = assetPath == Art + "SitkaDefects/Models/Sitka_CoarseWolf.fbx";
        if (!coarse && !assetPath.StartsWith(Art + "SitkaVariationsB11/Models/")) return;
        foreach (var part in model.GetComponentsInChildren<MeshFilter>(true))
        {
            if (part.name != "Trunk") continue;
            var mesh = part.sharedMesh;
            if (coarse) KeepRootedBark(mesh);
            else
            {
                // Slot 1 is dead wood, including the shattered leader above
                // 14.93 m on BrokenTop. The bracket shelves are in slot 2.
                var points = mesh.vertices;
                var faces = mesh.GetTriangles(1);
                var leader = new List<int>();
                for (int i = 0; i < faces.Length; i += 3)
                    if (points[faces[i]].y > 12)
                        leader.AddRange(new[] { faces[i], faces[i + 1], faces[i + 2] });
                mesh.SetTriangles(leader, 1);
            }
        }
    }

    // Coarse has just one bark slot. The bole and its eight buttresses
    // touch the ground. All the separate dead tubes start above 3 m.
    static void KeepRootedBark(Mesh mesh)
    {
        var points = mesh.vertices;
        var faces = mesh.GetTriangles(0);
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

        // Join by position across UV seams.
        for (int i = 0; i < faces.Length; i += 3)
        {
            Join(points[faces[i]], points[faces[i + 1]]);
            Join(points[faces[i]], points[faces[i + 2]]);
        }
        var rooted = points.Where(p => p.y < .3f).Select(Root).ToHashSet();
        mesh.SetTriangles(faces.Where(i => rooted.Contains(Root(points[i]))).ToArray(), 0);
    }
}
