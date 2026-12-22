using System.Collections.Generic;
using UnityEngine;

// Display only. The stone-faced earth bank and hedge that closes the rack walk,
// made from two 4 m modules whose ends all share one profile. Each side is one
// unbroken run, mitred at 45 degrees into the next, so there is no open end or
// gap to see through. The walls in RackGround do the stopping, not these meshes.
internal static class RackHedge
{
    // Furthest that stone or leaf reaches from the centre line.
    internal const float HalfWidth = 1.35f;
    internal const float ModuleM = 4;
    // The delivered base lies 16 to 17 mm below the soil line.
    internal const float Toe = 1.2f, Skirt = .016f;
    // Inside this line the bank follows the drawn floor. The slope up to the
    // outer foot is hidden within the bank.
    const float FloorFrom = .8f;
    // RackGround draws the pasture beyond the stand flat at this height out to here.
    internal const float PastureHeight = -.03f;
    const int ModulesPerMesh = 3;

    // One side of the stand. Distances run along it from its first corner.
    internal readonly struct Side
    {
        public readonly Vector3 corner, along, inward;
        public readonly float length;
        public Side(Vector3 corner, Vector3 inward, float length)
        {
            this.corner = corner;
            this.inward = inward;
            this.length = length;
            along = Vector3.Cross(Vector3.up, inward);
        }

        // The mitre: a line nearer the wood is shorter at both corners, so that
        // it meets the same line of the next side on the diagonal.
        public Vector3 Point(float distance, float inset) =>
            corner + along * (inset + distance * (length - 2 * inset) / length) + inward * inset;
    }

    internal static Side[] Sides(Rect area) => new[] {
        new Side(new Vector3(area.xMin, 0, area.yMin), Vector3.forward, area.width),
        new Side(new Vector3(area.xMax, 0, area.yMin), Vector3.left, area.height),
        new Side(new Vector3(area.xMax, 0, area.yMax), Vector3.back, area.width),
        new Side(new Vector3(area.xMin, 0, area.yMax), Vector3.right, area.height) };

    public static void Enclose(Rect area, RackRelief relief)
    {
        var parts = Resources.Load<GameObject>("AgedWood/HedgeBank").GetComponentsInChildren<MeshFilter>();
        var materials = parts[0].GetComponent<MeshRenderer>().sharedMaterials;
        var parent = new GameObject("Hedge bank").transform;
        int modules = 0;
        foreach (var side in Sides(area))
            foreach (var (mesh, count) in Build(side, relief, System.Array.ConvertAll(parts, p => p.sharedMesh)))
            {
                var run = new GameObject("Hedge bank run");
                run.transform.SetParent(parent, false);
                run.AddComponent<MeshFilter>().sharedMesh = mesh;
                run.AddComponent<MeshRenderer>().sharedMaterials = materials;
                mesh.UploadMeshData(true);
                modules += count;
            }
        Debug.Log($"CCF_RACK_HEDGE modules={modules} runs={parent.childCount}");
    }

    // The ground under one point of the bank.
    internal static float Ground(Side side, RackRelief relief, float distance, float inset)
    {
        float Floor(float at)
        {
            var p = side.Point(distance, at);
            return relief.Height(p.x, p.z);
        }
        if (inset >= FloorFrom) return Floor(inset);
        return Mathf.Lerp(PastureHeight, Floor(FloorFrom), Mathf.InverseLerp(-FloorFrom, FloorFrom, inset));
    }

    internal static List<(Mesh mesh, int modules)> Build(Side side, RackRelief relief, Mesh[] variants)
    {
        var runs = new List<(Mesh, int)>();
        int count = Mathf.Max(1, Mathf.RoundToInt(side.length / ModuleM));
        float step = side.length / count;
        // The modules are imported with their stone face towards -Z. Turn it inward.
        var turn = Quaternion.LookRotation(-side.inward);
        List<Vector3> points = null, normals = null, from = new(), fromNormals = new();
        List<Vector4> tangents = null, fromTangents = new();
        List<Vector2> uv = null, fromUv = new();
        List<int>[] faces = null;
        var fromFaces = new List<int>();
        int held = 0;

        for (int i = 0; i < count; i++)
        {
            if (points == null)
            {
                (points, normals, tangents, uv) = (new(), new(), new(), new());
                faces = new List<int>[variants[0].subMeshCount];
                for (int part = 0; part < faces.Length; part++) faces[part] = new List<int>();
            }
            var centre = side.Point((i + .5f) * step, 0);
            uint seed = WoodlandSpruce.Variation(System.FormattableString.Invariant($"hedge/{centre.x:F1}/{centre.z:F1}"));
            var source = variants[seed % (uint)variants.Length];
            source.GetVertices(from);
            source.GetNormals(fromNormals);
            source.GetTangents(fromTangents);
            source.GetUVs(0, fromUv);
            int first = points.Count;
            for (int v = 0; v < from.Count; v++)
            {
                // Turned about, a module runs from 4 m back to 0.
                float inset = -from[v].z, distance = (i + 1 - from[v].x / ModuleM) * step;
                var line = side.Point(distance, 0);
                // A real hedge is not trimmed level. Vary only the leaves above the
                // stone, by a noise of the place, so that neighbours still agree.
                float swell = .32f * (Mathf.PerlinNoise(71 + line.x * .19f, 23 + line.z * .19f) - .45f);
                float height = from[v].y + Mathf.Max(0, from[v].y - 1.15f) * swell;
                var place = side.Point(distance, inset);
                points.Add(new Vector3(place.x, height + Ground(side, relief, distance, inset), place.z));
                normals.Add(turn * fromNormals[v]);
                Vector3 tangent = turn * (Vector3)fromTangents[v];
                tangents.Add(new Vector4(tangent.x, tangent.y, tangent.z, fromTangents[v].w));
                uv.Add(fromUv[v]);
            }
            for (int part = 0; part < faces.Length; part++)
            {
                source.GetTriangles(fromFaces, part);
                foreach (int index in fromFaces) faces[part].Add(first + index);
            }
            if (++held < ModulesPerMesh && i < count - 1) continue;

            var mesh = new Mesh { name = "Hedge bank run", subMeshCount = faces.Length };
            if (points.Count > 65535) mesh.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;
            mesh.SetVertices(points);
            mesh.SetNormals(normals);
            mesh.SetTangents(tangents);
            mesh.SetUVs(0, uv);
            for (int part = 0; part < faces.Length; part++) mesh.SetTriangles(faces[part], part);
            runs.Add((mesh, held));
            points = null;
            held = 0;
        }
        return runs;
    }
}
